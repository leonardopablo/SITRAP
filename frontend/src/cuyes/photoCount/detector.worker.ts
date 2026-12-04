import * as ort from 'onnxruntime-web/wasm'
import { decodeDetections, letterbox } from './detections'
import { inputSize, readPack } from './model'

let session: ort.InferenceSession | undefined
const canvas = new OffscreenCanvas(inputSize, inputSize)
const context = canvas.getContext('2d', { willReadFrequently: true })

async function openSession() {
  if (session) return session
  const [model, wasm] = await readPack()
  if (!model || !wasm) throw new Error('Descarga el paquete de IA antes de usarlo sin conexión.')
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmBinary = await wasm.arrayBuffer()
  const runtime = await ort.InferenceSession.create(await model.arrayBuffer(), { executionProviders: ['wasm'] })
  if (runtime.inputNames.length !== 1 || runtime.outputNames.length !== 1) {
    await runtime.release()
    throw new Error('El modelo debe aceptar solo una imagen y devolver un tensor de detecciones.')
  }
  session = runtime
  return session
}

self.onmessage = async (event: MessageEvent<{ photo?: ImageBitmap; includePossible?: boolean }>) => {
  const photo = event.data.photo
  try {
    if (!context) throw new Error('Este dispositivo no puede preparar la imagen para la IA.')
    const runtime = await openSession()
    const frame = letterbox(photo?.width ?? inputSize, photo?.height ?? inputSize, inputSize)
    const plane = inputSize * inputSize
    const rgb = new Float32Array(plane * 3)
    if (photo) {
      context.fillStyle = '#727272'
      context.fillRect(0, 0, inputSize, inputSize)
      context.drawImage(photo, frame.left, frame.top, frame.scaledWidth, frame.scaledHeight)
      const pixels = context.getImageData(0, 0, inputSize, inputSize).data
      for (let i = 0; i < plane; i++) {
        rgb[i] = pixels[4 * i] / 255
        rgb[plane + i] = pixels[4 * i + 1] / 255
        rgb[2 * plane + i] = pixels[4 * i + 2] / 255
      }
    } else {
      rgb.fill(114 / 255)
    }
    const input = new ort.Tensor('float32', rgb, [1, 3, inputSize, inputSize])
    try {
      const result = await runtime.run({ [runtime.inputNames[0]]: input })
      const output = result[runtime.outputNames[0]]
      try {
        if (!(output.data instanceof Float32Array)) throw new Error('El modelo no devolvió detecciones FP32.')
        const detections = decodeDetections(output.data, output.dims, frame, event.data.includePossible)
        self.postMessage(photo ? { detections } : { ready: true })
      } finally {
        output.dispose()
      }
    } finally {
      input.dispose()
    }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Falló el análisis de la imagen.' })
  } finally {
    photo?.close()
  }
}

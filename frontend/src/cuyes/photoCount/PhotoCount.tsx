import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Button, Notice } from '../../components/ui'
import type { Detection } from './detections'
import { inputSize, isPackReady, markPackReady, packCache, packUrls, readPack } from './model'
import './photo-count.css'

interface Marker {
  id: number
  x: number
  y: number
  detection?: Detection
}

interface Reply {
  ready?: boolean
  detections?: Detection[]
  error?: string
}

function markerFromBox(detection: Detection, id: number): Marker {
  const { x, y, width, height } = detection.box
  return { id, x: x + width / 2, y: y + height / 2, detection }
}

export default function PhotoCount({ online }: { online: boolean }) {
  const [photo, setPhoto] = useState<string>()
  const [markers, setMarkers] = useState<Marker[]>([])
  const [suggested, setSuggested] = useState<number>()
  const [includePossible, setIncludePossible] = useState(false)
  const [cached, setCached] = useState(false)
  const [busy, setBusy] = useState<'download' | 'detect'>()
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const image = useRef<HTMLImageElement>(null)
  const nextId = useRef(0)
  const worker = useRef<Worker | null>(null)
  const active = useRef<AbortController | null>(null)

  useEffect(() => {
    let mounted = true
    if ('caches' in window) {
      void isPackReady().then(ready => { if (mounted) setCached(ready) }).catch(() => {})
    }
    return () => {
      mounted = false
      active.current?.abort()
      worker.current?.terminate()
    }
  }, [])
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo) }, [photo])

  async function run(action: 'download' | 'detect') {
    if (active.current) return
    const request = new AbortController()
    active.current = request
    setBusy(action)
    setMessage('')
    setFailed(false)
    let bitmap: ImageBitmap | undefined
    let timeout: number | undefined
    let checkingDownload = false
    try {
      if (!('caches' in window) || !('Worker' in window) || !('OffscreenCanvas' in window) || !('createImageBitmap' in window)) {
        throw new Error('Este navegador no admite el motor de IA. Puedes contar con marcas manuales.')
      }
      if (action === 'download') {
        const cache = await caches.open(packCache)
        const prepared = await readPack()
        for (const [index, url] of packUrls.entries()) {
          if (prepared[index]) continue
          const response = await fetch(url, { signal: request.signal, cache: 'no-store' })
          if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
            throw new Error('El paquete de IA todavía no está disponible en este servidor.')
          }
          await cache.put(url, response)
        }
      } else {
        const source = image.current
        if (!source?.naturalWidth) throw new Error('Espera a que se cargue la foto.')
        if (source.naturalWidth * source.naturalHeight > 26_000_000) {
          throw new Error('Esta foto es demasiado grande para analizarla aquí. Usa una resolución de cámara menor.')
        }
        const scale = Math.min(1, inputSize / Math.max(source.naturalWidth, source.naturalHeight))
        bitmap = await createImageBitmap(source, {
          resizeWidth: Math.max(1, Math.round(source.naturalWidth * scale)),
          resizeHeight: Math.max(1, Math.round(source.naturalHeight * scale)),
        })
      }
      request.signal.throwIfAborted()
      checkingDownload = action === 'download'
      worker.current ??= new Worker(new URL('./detector.worker.ts', import.meta.url), { type: 'module' })
      const detector = worker.current
      const reply = await new Promise<Reply>((resolve, reject) => {
        timeout = window.setTimeout(() => reject(new Error('La IA tardó demasiado en este dispositivo. Puedes usar el conteo manual.')), 30000)
        const abort = () => reject(new DOMException('Cancelado', 'AbortError'))
        request.signal.addEventListener('abort', abort, { once: true })
        detector.onmessage = (event: MessageEvent<Reply>) => resolve(event.data)
        detector.onerror = (event) => {
          event.preventDefault()
          reject(new Error('No se pudo iniciar la IA en este dispositivo. Puedes usar el conteo manual.'))
        }
        try {
          detector.postMessage({ photo: bitmap, includePossible }, bitmap ? [bitmap] : [])
        } catch (error) {
          reject(error)
        }
      })
      if (reply.error) throw new Error(reply.error)
      if (action === 'download') {
        if (!reply.ready) throw new Error('No se pudo verificar el paquete descargado.')
        await markPackReady()
        setCached(true)
        setMessage('Motor verificado. Ya puedes usar la IA sin conexión en este dispositivo.')
      } else if (reply.detections) {
        setSuggested(reply.detections.length)
        setMarkers(reply.detections.map(detection => markerFromBox(detection, nextId.current++)))
        setMessage('Revisa los recuadros y marca los cuyes que falten. Un resultado de cero no confirma que la poza esté vacía.')
      }
    } catch (error) {
      worker.current?.terminate()
      worker.current = null
      if (!request.signal.aborted) {
        setFailed(true)
        if (action === 'download') {
          setCached(false)
          if (checkingDownload) {
            const ready = await isPackReady().catch(() => false)
            if (!ready) await caches.delete(packCache).catch(() => {})
          }
        } else if ('caches' in window) {
          setCached(await isPackReady().catch(() => false))
        }
        setMessage(error instanceof Error ? error.message : 'No se pudo completar el análisis.')
      }
    } finally {
      window.clearTimeout(timeout)
      bitmap?.close()
      active.current = null
      if (!request.signal.aborted) setBusy(undefined)
    }
  }

  function addMark(event: MouseEvent<HTMLDivElement>) {
    if (busy || !image.current?.naturalWidth || event.detail === 0) return
    const rect = event.currentTarget.getBoundingClientRect()
    const id = nextId.current++
    setMarkers(current => [...current, { id, x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }])
  }

  return <div className="stack cuy-photo-count">
    <p className="help">Toma una foto cenital con toda la poza visible. La foto queda en este dispositivo y el resultado es una referencia: no se guarda ni cambia el inventario.</p>
    <div className="row cuy-photo-actions">
      {!cached && <Button type="button" variant="secondary" disabled={!online || !!busy} busy={busy === 'download'} onClick={() => void run('download')}>Preparar IA sin conexión</Button>}
      {cached && <span className="badge">Paquete de IA en este dispositivo</span>}
    </div>
    {!cached && <p className="help">{online ? 'La descarga inicial del modelo y motor puede superar 60 MB. Después podrás analizar fotos sin red.' : 'Sin paquete de IA disponible. Puedes contar tocando la foto.'}</p>}
    <label>Tomar o elegir foto<input type="file" accept="image/*" capture="environment" disabled={!!busy} onChange={event => {
      const file = event.currentTarget.files?.[0]
      event.currentTarget.value = ''
      if (!file) return
      if (file.size > 18 * 1024 * 1024) {
        setFailed(true); setMessage('La foto supera 18 MB. Elige una foto más pequeña.')
        return
      }
      setPhoto(URL.createObjectURL(file))
      setSuggested(undefined); setMarkers([]); setMessage(''); setFailed(false)
    }} /></label>
    {photo && <>
      {cached && <label className="cuy-photo-option">
        <input type="checkbox" checked={includePossible} disabled={!!busy} onChange={event => setIncludePossible(event.target.checked)} />
        Incluir detecciones dudosas en el próximo análisis
      </label>}
      <div className="cuy-photo-actions row">
        <Button type="button" disabled={!cached || !!busy} busy={busy === 'detect'} onClick={() => void run('detect')}>{markers.length ? 'Volver a analizar y reemplazar marcas' : 'Analizar con IA'}</Button>
        <Button type="button" variant="secondary" disabled={!!busy || !markers.length} onClick={() => setMarkers(current => current.slice(0, -1))}>Quitar última marca</Button>
        <Button type="button" variant="secondary" disabled={!!busy} onClick={() => { setPhoto(undefined); setMarkers([]); setSuggested(undefined); setMessage('') }}>Quitar foto</Button>
      </div>
      <p aria-live="polite"><strong>Total revisado: {markers.length}</strong>{suggested !== undefined ? ` · Sugerencia inicial de la IA: ${suggested}` : ' · Conteo manual'}</p>
      <p className="help">Toca la foto para añadir una marca y una marca numerada para quitarla. Las cajas punteadas son dudosas y pueden marcar otros objetos. Si algún cuy está oculto, comprueba la poza.</p>
      <div className="cuy-photo-overlay" onClick={addMark}>
        <img ref={image} src={photo} alt="Foto de la poza para revisar el conteo" onError={() => {
          setPhoto(undefined); setMarkers([]); setSuggested(undefined)
          setFailed(true); setMessage('No se pudo abrir esta foto. Prueba con una imagen JPG o PNG.')
        }} />
        {markers.map(({ id, x, y, detection }, index) => {
          const box = detection?.box
          return <div key={id}>
            {detection && box && <span className={`cuy-photo-box${detection.score < 0.25 ? ' is-uncertain' : ''}`} aria-hidden="true" style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }} />}
            <button type="button" className="cuy-photo-mark" aria-label={`Quitar marca ${index + 1}`} disabled={!!busy} style={{ left: `${x * 100}%`, top: `${y * 100}%` }} onClick={event => {
              event.stopPropagation()
              setMarkers(current => current.filter(marker => marker.id !== id))
            }}>{index + 1}</button>
          </div>
        })}
      </div>
    </>}
    {message && <Notice tone={failed ? 'warning' : undefined}>{message}</Notice>}
  </div>
}

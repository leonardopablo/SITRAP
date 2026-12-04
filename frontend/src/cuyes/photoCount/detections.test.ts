import { describe, expect, it } from 'vitest'
import { decodeDetections, letterbox } from './detections'

describe('detecciones del conteo por foto', () => {
  it('quita el relleno, suprime duplicados y conserva animales separados', () => {
    const frame = letterbox(1280, 640, 640)
    const data = new Float32Array([
      160, 161, 480, 160, 400,
      240, 240, 320, 30, 360,
      80, 80, 80, 80, 80,
      80, 80, 80, 40, 80,
      .9, .8, .7, .6, .1,
    ])
    expect(decodeDetections(data, [1, 5, 5], frame).map(d => d.box)).toEqual([
      { x: .1875, y: .125, width: .125, height: .25 },
      { x: .6875, y: .375, width: .125, height: .25 },
    ])
  })

  it('rechaza un modelo con una salida incompatible', () => {
    expect(() => decodeDetections(new Float32Array(6), [1, 6, 1], letterbox(640, 640, 640))).toThrow(/formato/)
  })

  it('incluye detecciones dudosas solo si se solicitan', () => {
    const data = new Float32Array([320, 320, 80, 80, .1])
    const frame = letterbox(640, 640, 640)
    expect(decodeDetections(data, [1, 5, 1], frame)).toHaveLength(0)
    expect(decodeDetections(data, [1, 5, 1], frame, true)).toHaveLength(1)
  })
})

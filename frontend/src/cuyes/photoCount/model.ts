import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'

export const inputSize = 640
export const packCache = 'sitrap-cuy-photo-count-v1'
export const modelUrl = '/models/cuyes/worldv2-640-v1.onnx'
export const packUrls = [modelUrl, wasmUrl]
const verifiedUrl = `${wasmUrl}?cuy-pack=${packCache}`

export async function readPack() {
  const cache = await caches.open(packCache)
  return Promise.all(packUrls.map(url => cache.match(url)))
}

export async function isPackReady() {
  const cache = await caches.open(packCache)
  const [verified, ...files] = await Promise.all([verifiedUrl, ...packUrls].map(url => cache.match(url)))
  return !!verified && files.every(Boolean)
}

export async function markPackReady() {
  const cache = await caches.open(packCache)
  await cache.put(verifiedUrl, new Response('verified'))
}

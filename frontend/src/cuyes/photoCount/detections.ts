export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface Detection {
  box: Box
  score: number
}

export function letterbox(width: number, height: number, size: number) {
  const scale = Math.min(size / width, size / height)
  const scaledWidth = Math.round(width * scale)
  const scaledHeight = Math.round(height * scale)
  return {
    scaledWidth, scaledHeight,
    left: Math.floor((size - scaledWidth) / 2),
    top: Math.floor((size - scaledHeight) / 2),
  }
}

function overlap(a: Box, b: Box) {
  const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
  const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
  const intersection = width * height
  return intersection / (a.width * a.height + b.width * b.height - intersection)
}

export function decodeDetections(data: Float32Array, dims: readonly number[], frame: ReturnType<typeof letterbox>, includePossible = false) {
  if (dims.length !== 3 || dims[0] !== 1 || dims[1] !== 5 || data.length !== 5 * dims[2]) {
    throw new Error('El modelo no tiene el formato de detección esperado.')
  }
  const count = dims[2]
  const candidates: Detection[] = []
  const unit = (n: number) => Math.max(0, Math.min(1, n))
  const minimumScore = includePossible ? 0.05 : 0.25
  for (let i = 0; i < count; i++) {
    const score = data[4 * count + i]
    if (!Number.isFinite(score) || score < minimumScore || score > 1) continue
    const x = data[i]
    const y = data[count + i]
    const width = data[2 * count + i]
    const height = data[3 * count + i]
    const left = unit((x - width / 2 - frame.left) / frame.scaledWidth)
    const top = unit((y - height / 2 - frame.top) / frame.scaledHeight)
    const right = unit((x + width / 2 - frame.left) / frame.scaledWidth)
    const bottom = unit((y + height / 2 - frame.top) / frame.scaledHeight)
    if (right > left && bottom > top) candidates.push({ score, box: { x: left, y: top, width: right - left, height: bottom - top } })
  }
  const kept: Detection[] = []
  for (const candidate of candidates.sort((a, b) => b.score - a.score).slice(0, 500)) {
    if (kept.every(other => overlap(candidate.box, other.box) <= 0.55)) kept.push(candidate)
  }
  return kept
}

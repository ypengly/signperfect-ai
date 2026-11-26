/** Small canvas / file helpers. */

export function canvasBounds(c: HTMLCanvasElement, alphaMin = 6) {
  const ctx = c.getContext('2d')!
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height)
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y++) {
    const row = y * width * 4
    for (let x = 0; x < width; x++) {
      if (data[row + x * 4 + 3] > alphaMin) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
}

/** Crop empty margins, add padding (px), optionally flatten on white. */
export function trimCanvas(src: HTMLCanvasElement, padding: number, background: 'transparent' | 'white') {
  const b = canvasBounds(src)
  if (!b) throw new Error('No signature found - draw something first.')
  const p = Math.max(0, Math.round(padding))
  const out = document.createElement('canvas')
  out.width = b.w + p * 2
  out.height = b.h + p * 2
  const ctx = out.getContext('2d')!
  if (background === 'white') {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, out.width, out.height)
  }
  ctx.drawImage(src, b.x, b.y, b.w, b.h, p, p, b.w, b.h)
  return out
}

export const canvasToBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode the image.'))), 'image/png'),
  )

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

export async function dataUrlToBlob(url: string): Promise<Blob> {
  return (await fetch(url)).blob()
}

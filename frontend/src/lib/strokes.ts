/** Stroke model + canvas rendering shared by the drawing canvas and the in-browser engine. */

export interface Pt {
  x: number
  y: number
  /** width factor (pressure or inverse speed), roughly 0.4 .. 1.3 */
  w: number
}

export interface Stroke {
  tool: 'pen' | 'eraser'
  size: number
  pts: Pt[]
}

export interface Frame {
  x: number
  y: number
  w: number
  h: number
}

export const INK = '#0a0a0a'

/** Draw one variable-width stroke (smooth quadratic curves through the sampled points). */
export function drawStroke(
  ctx: CanvasRenderingContext2D,
  s: Stroke,
  scale = 1,
  color = INK,
  ox = 0,
  oy = 0,
): void {
  const pts = s.pts
  if (!pts.length) return
  const erase = s.tool === 'eraser'
  const base = s.size * (erase ? 4 : 1) * scale
  const X = (p: Pt) => (p.x - ox) * scale
  const Y = (p: Pt) => (p.y - oy) * scale

  ctx.save()
  ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over'
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (pts.length === 1) {
    ctx.beginPath()
    ctx.arc(X(pts[0]), Y(pts[0]), Math.max(0.5, (base * pts[0].w) / 2), 0, Math.PI * 2)
    ctx.fill()
  } else {
    let px = X(pts[0])
    let py = Y(pts[0])
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (X(pts[i]) + X(pts[i + 1])) / 2
      const my = (Y(pts[i]) + Y(pts[i + 1])) / 2
      ctx.beginPath()
      ctx.lineWidth = Math.max(0.5, base * pts[i].w)
      ctx.moveTo(px, py)
      ctx.quadraticCurveTo(X(pts[i]), Y(pts[i]), mx, my)
      ctx.stroke()
      px = mx
      py = my
    }
    const last = pts[pts.length - 1]
    ctx.beginPath()
    ctx.lineWidth = Math.max(0.5, base * last.w)
    ctx.moveTo(px, py)
    ctx.lineTo(X(last), Y(last))
    ctx.stroke()
  }
  ctx.restore()
}

export function renderStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  scale = 1,
  color = INK,
  ox = 0,
  oy = 0,
): void {
  for (const s of strokes) drawStroke(ctx, s, scale, color, ox, oy)
}

/** Tight bounds of the pen strokes (no margin), in logical px. */
export function inkBounds(strokes: Stroke[]): Frame | null {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const s of strokes) {
    if (s.tool !== 'pen') continue
    const r = s.size * 0.7
    for (const p of s.pts) {
      minX = Math.min(minX, p.x - r)
      minY = Math.min(minY, p.y - r)
      maxX = Math.max(maxX, p.x + r)
      maxY = Math.max(maxY, p.y + r)
    }
  }
  if (!isFinite(minX)) return null
  return { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) }
}

/** Ink bounds plus a comfortable margin: the shared "frame" of original and beautified image. */
export function computeFrame(strokes: Stroke[]): Frame | null {
  const b = inkBounds(strokes)
  if (!b) return null
  const m = Math.max(16, 0.07 * Math.max(b.w, b.h))
  return { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m }
}

export const scaleForLongSide = (f: Frame, longSide: number) => longSide / Math.max(f.w, f.h)

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

/** Render strokes into a transparent canvas covering `frame` at `scale`. */
export function renderFrame(strokes: Stroke[], frame: Frame, scale: number, color = '#000'): HTMLCanvasElement {
  const c = makeCanvas(frame.w * scale, frame.h * scale)
  renderStrokes(c.getContext('2d')!, strokes, scale, color, frame.x, frame.y)
  return c
}

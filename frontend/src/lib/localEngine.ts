/**
 * In-browser beautifier ("Private" engine).
 *
 * Works on the recorded pen strokes (not pixels): every stroke is resampled,
 * smoothed with an endpoint-preserving Gaussian, tiny accidental marks are
 * dropped, and the stroke is re-rendered with the user's own pressure/speed
 * widths.  Nothing leaves the device.  It is faster but simpler than the
 * server engine (no edge-refinement, no SVG tracing).
 */
import { canvasToBlob, trimCanvas } from './canvasUtils'
import type { Settings } from './presets'
import { Frame, Pt, Stroke, inkBounds, makeCanvas, renderStrokes } from './strokes'

const STEP = 1.5 // px between resampled points

function resample(pts: Pt[], step: number): Pt[] {
  if (pts.length < 2) return pts.map((p) => ({ ...p }))
  const cum = [0]
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
  }
  const total = cum[cum.length - 1]
  if (total < 1e-6) return [{ ...pts[0] }]
  const n = Math.max(2, Math.round(total / step) + 1)
  const out: Pt[] = []
  let j = 0
  for (let k = 0; k < n; k++) {
    const t = (total * k) / (n - 1)
    while (j < cum.length - 2 && cum[j + 1] < t) j++
    const seg = cum[j + 1] - cum[j] || 1
    const f = Math.min(1, Math.max(0, (t - cum[j]) / seg))
    const a = pts[j]
    const b = pts[j + 1]
    out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, w: a.w + (b.w - a.w) * f })
  }
  return out
}

/** Gaussian smoothing; the ends are reflected (point-reflection for positions) so they stay put. */
function gaussian(vals: number[], sigma: number, pointReflect: boolean): number[] {
  const n = vals.length
  if (sigma < 0.3 || n < 3) return vals.slice()
  const r = Math.ceil(sigma * 3)
  const kernel: number[] = []
  let sum = 0
  for (let i = -r; i <= r; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma))
    kernel.push(v)
    sum += v
  }
  const get = (i: number) => {
    if (i < 0) {
      const m = Math.min(-i, n - 1)
      return pointReflect ? 2 * vals[0] - vals[m] : vals[m]
    }
    if (i > n - 1) {
      const m = Math.max(2 * (n - 1) - i, 0)
      return pointReflect ? 2 * vals[n - 1] - vals[m] : vals[m]
    }
    return vals[i]
  }
  const out = new Array<number>(n)
  for (let i = 0; i < n; i++) {
    let acc = 0
    for (let k = -r; k <= r; k++) acc += kernel[k + r] * get(i + k)
    out[i] = acc / sum
  }
  return out
}

function pathLength(pts: Pt[]) {
  let l = 0
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  return l
}

export function smoothStrokes(strokes: Stroke[], s: Settings): Stroke[] {
  const sigma = (0.5 + (s.smoothness / 100) * 9.5) / STEP
  const thicknessMul = 0.4 + s.thickness * 0.012 // 50 -> 1.0
  const consistency = (s.smoothness / 100) * 0.5
  const minLen = (s.noise_removal / 100) * 14
  const out: Stroke[] = []
  for (const st of strokes) {
    if (st.tool === 'eraser') {
      out.push(st)
      continue
    }
    const len = pathLength(st.pts)
    if (len > 0.5 && len < minLen) continue // accidental flick; a plain tap (dot) is kept
    if (st.pts.length < 3) {
      out.push({ ...st, size: st.size * thicknessMul })
      continue
    }
    const rs = resample(st.pts, STEP)
    const xs = gaussian(rs.map((p) => p.x), sigma, true)
    const ys = gaussian(rs.map((p) => p.y), sigma, true)
    const ws = gaussian(rs.map((p) => p.w), sigma * 1.5, false)
    const mean = ws.reduce((a, b) => a + b, 0) / ws.length
    out.push({
      tool: 'pen',
      size: st.size * thicknessMul,
      pts: rs.map((_, i) => ({ x: xs[i], y: ys[i], w: ws[i] * (1 - consistency) + mean * consistency })),
    })
  }
  return out
}

export function inkColor(darkness: number) {
  const g = Math.round(110 * (1 - darkness / 100))
  return `rgb(${g},${g},${g})`
}

/** Render the smoothed signature into a transparent canvas covering `frame` at `scale`. */
export function renderLocal(strokes: Stroke[], s: Settings, frame: Frame, scale: number): HTMLCanvasElement {
  const c = makeCanvas(frame.w * scale, frame.h * scale)
  renderStrokes(c.getContext('2d')!, smoothStrokes(strokes, s), scale, inkColor(s.ink_darkness), frame.x, frame.y)
  return c
}

export async function exportLocal(
  strokes: Stroke[],
  s: Settings,
  frame: Frame,
  o: { scale: number; padding: number; background: 'transparent' | 'white' },
): Promise<Blob> {
  const ink = inkBounds(strokes)
  if (!ink) throw new Error('No signature found - draw something first.')
  let sc = (1000 * o.scale) / Math.max(ink.w, ink.h) // 1x = signature ~1000 px long
  while (frame.w * sc * frame.h * sc > 16e6) sc *= 0.92
  const full = renderLocal(strokes, s, frame, sc)
  return canvasToBlob(trimCanvas(full, o.padding * o.scale, o.background))
}

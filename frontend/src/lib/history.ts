/** "My Designs": opt-in local history. Stored only in this browser's localStorage, never uploaded. */
import type { Stroke } from './strokes'

export interface SavedDesign {
  id: string
  name: string
  createdAt: number
  strokes: Stroke[]
  thumb: string
}

const KEY = 'signperfect.designs.v1'
const MAX = 24

export function loadDesigns(): SavedDesign[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as SavedDesign[]) : []
  } catch {
    return []
  }
}

function persist(list: SavedDesign[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

const round = (strokes: Stroke[]): Stroke[] =>
  strokes.map((s) => ({
    ...s,
    pts: s.pts.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, w: Math.round(p.w * 100) / 100 })),
  }))

export function saveDesign(strokes: Stroke[], thumb: string): SavedDesign[] | null {
  const d: SavedDesign = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: `Signature ${new Date().toLocaleDateString()}`,
    createdAt: Date.now(),
    strokes: round(strokes),
    thumb,
  }
  const list = [d, ...loadDesigns()].slice(0, MAX)
  return persist(list) ? list : null
}

export function deleteDesign(id: string): SavedDesign[] {
  const list = loadDesigns().filter((d) => d.id !== id)
  persist(list)
  return list
}

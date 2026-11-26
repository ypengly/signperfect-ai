import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import { INK, Stroke, drawStroke, makeCanvas, renderStrokes } from '../lib/strokes'

export type Tool = 'pen' | 'eraser'

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const pressureWidth = (p: number) => 0.35 + clamp(p, 0, 1) * 0.95

/**
 * Freehand drawing on a high-DPI canvas using Pointer Events (mouse, touch, pen).
 * - strokes are kept as vector data in CSS px, so undo/redo/resize are lossless
 * - width follows pressure for pens and (inverse) speed for mouse/touch
 * - coalesced events give minimal latency; painting is batched with rAF
 */
export function useSignatureDrawing() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [redoStack, setRedoStack] = useState<Stroke[]>([])
  const [tool, setTool] = useState<Tool>('pen')
  const [size, setSize] = useState(3)

  const strokesRef = useRef<Stroke[]>([])
  const committed = useRef<HTMLCanvasElement | null>(null)
  const scratch = useRef<HTMLCanvasElement | null>(null)
  const active = useRef<Stroke | null>(null)
  const lastPt = useRef<{ x: number; y: number; t: number; w: number } | null>(null)
  const dpr = useRef(1)
  const raf = useRef(0)

  const paint = useCallback(() => {
    const c = canvasRef.current
    if (!c || !committed.current) return
    const ctx = c.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, c.width, c.height)
    const a = active.current
    if (a && a.tool === 'eraser' && scratch.current) {
      const sc = scratch.current.getContext('2d')!
      sc.clearRect(0, 0, scratch.current.width, scratch.current.height)
      sc.drawImage(committed.current, 0, 0)
      drawStroke(sc, a, dpr.current, INK)
      ctx.drawImage(scratch.current, 0, 0)
    } else {
      ctx.drawImage(committed.current, 0, 0)
      if (a) drawStroke(ctx, a, dpr.current, INK)
    }
  }, [])

  const schedulePaint = useCallback(() => {
    if (raf.current) return
    raf.current = requestAnimationFrame(() => {
      raf.current = 0
      paint()
    })
  }, [])

  const rebuild = useCallback(
    (list: Stroke[]) => {
      if (!committed.current) return
      const ctx = committed.current.getContext('2d')!
      ctx.clearRect(0, 0, committed.current.width, committed.current.height)
      renderStrokes(ctx, list, dpr.current, INK)
      paint()
    },
    [paint],
  )

  // size the canvas to its container (device-pixel-ratio aware) and keep it in sync
  useEffect(() => {
    const canvas = canvasRef.current
    const parent = canvas?.parentElement
    if (!canvas || !parent) return
    const resize = () => {
      const r = parent.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) return // hidden
      dpr.current = window.devicePixelRatio || 1
      canvas.width = Math.round(r.width * dpr.current)
      canvas.height = Math.round(r.height * dpr.current)
      committed.current = makeCanvas(canvas.width, canvas.height)
      scratch.current = makeCanvas(canvas.width, canvas.height)
      rebuild(strokesRef.current)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(parent)
    return () => ro.disconnect()
  }, [rebuild])

  const setAll = useCallback(
    (list: Stroke[], redo: Stroke[]) => {
      strokesRef.current = list
      setStrokes(list)
      setRedoStack(redo)
      rebuild(list)
    },
    [rebuild],
  )

  const pos = (e: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  const addPoint = (ev: PointerEvent) => {
    const a = active.current
    const prev = lastPt.current
    if (!a || !prev) return
    const p = pos(ev)
    const d = Math.hypot(p.x - prev.x, p.y - prev.y)
    if (d < 0.6) return
    let w = 1
    if (a.tool === 'pen') {
      const penLike = ev.pointerType === 'pen' && ev.pressure > 0
      const speed = d / Math.max(1, ev.timeStamp - prev.t) // px per ms
      const target = penLike ? pressureWidth(ev.pressure) : clamp(1.25 - speed * 0.55, 0.45, 1.25)
      w = prev.w * (penLike ? 0.5 : 0.7) + target * (penLike ? 0.5 : 0.3)
    }
    a.pts.push({ x: p.x, y: p.y, w })
    lastPt.current = { x: p.x, y: p.y, t: ev.timeStamp, w }
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = pos(e)
    const w = tool === 'eraser' ? 1 : e.pointerType === 'pen' && e.pressure > 0 ? pressureWidth(e.pressure) : 0.9
    active.current = { tool, size, pts: [{ x: p.x, y: p.y, w }] }
    lastPt.current = { x: p.x, y: p.y, t: e.timeStamp, w }
    schedulePaint()
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!active.current) return
    const native = e.nativeEvent
    const batch = native.getCoalescedEvents?.() ?? []
    for (const ev of batch.length ? batch : [native]) addPoint(ev)
    schedulePaint()
  }

  const finish = () => {
    const s = active.current
    if (!s) return
    active.current = null
    lastPt.current = null
    const list = [...strokesRef.current, s]
    strokesRef.current = list
    setStrokes(list)
    setRedoStack([])
    if (committed.current) drawStroke(committed.current.getContext('2d')!, s, dpr.current, INK)
    paint()
  }

  const undo = useCallback(() => {
    const list = strokesRef.current
    if (!list.length) return
    setAll(list.slice(0, -1), [...redoStack, list[list.length - 1]])
  }, [redoStack, setAll])

  const redo = useCallback(() => {
    if (!redoStack.length) return
    setAll([...strokesRef.current, redoStack[redoStack.length - 1]], redoStack.slice(0, -1))
  }, [redoStack, setAll])

  // Clear is undoable: the strokes go onto the redo stack (redo brings them back one by one).
  const clear = useCallback(() => {
    const list = strokesRef.current
    if (!list.length) return
    setAll([], [...list].reverse())
  }, [setAll])

  const loadStrokes = useCallback((list: Stroke[]) => setAll(list, []), [setAll])

  const hasInk = useMemo(() => strokes.some((s) => s.tool === 'pen'), [strokes])

  return {
    canvasRef,
    strokes,
    hasInk,
    canUndo: strokes.length > 0,
    canRedo: redoStack.length > 0,
    undo,
    redo,
    clear,
    loadStrokes,
    tool,
    setTool,
    size,
    setSize,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finish,
      onPointerCancel: finish,
      onContextMenu: (e: ReactMouseEvent) => e.preventDefault(),
    },
  }
}

export type SignatureDrawing = ReturnType<typeof useSignatureDrawing>

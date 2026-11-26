import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent as RPointerEvent } from 'react'
import Icon from './Icons'
import ProcessingOverlay from './ProcessingOverlay'

export interface Img {
  url: string
  w: number
  h: number
}

interface Props {
  original: Img
  result: Img | null
  busy: boolean
  onDownloadOriginal: () => void
}

export default function ComparisonView({ original, result, busy, onDownloadOriginal }: Props) {
  const [mode, setMode] = useState<'slider' | 'side'>('slider')
  const [pos, setPos] = useState(50)
  const [zoom, setZoom] = useState(1)
  const [checker, setChecker] = useState(false)
  const [full, setFull] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === wrapRef.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFull = async () => {
    const el = wrapRef.current
    if (!el) return
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await el.requestFullscreen()
    } catch {
      setFull((f) => !f) // fallback: CSS overlay when the Fullscreen API is unavailable (e.g. iPhone)
    }
  }

  const setFromEvent = useCallback((clientX: number) => {
    const r = stageRef.current?.getBoundingClientRect()
    if (!r) return
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)))
  }, [])

  const onDown = (e: RPointerEvent) => {
    dragging.current = true
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setFromEvent(e.clientX)
  }
  const onMove = (e: RPointerEvent) => dragging.current && setFromEvent(e.clientX)
  const onUp = () => (dragging.current = false)
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') setPos((p) => Math.max(0, p - 3))
    if (e.key === 'ArrowRight') setPos((p) => Math.min(100, p + 3))
  }

  const bg = checker ? 'checker' : 'bg-white'
  const aspect = { aspectRatio: `${original.w} / ${original.h}` }
  const chip = 'rounded-full bg-white/90 px-3 py-1 text-xs font-medium shadow-sm ring-1 ring-neutral-200'

  return (
    <div
      ref={wrapRef}
      className={`card relative flex flex-col overflow-hidden ${full ? 'fixed inset-0 z-50 !rounded-none bg-white' : ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3">
        <div className="flex rounded-full border border-neutral-200 p-0.5" role="group" aria-label="View mode">
          {([
            ['slider', 'slider', 'Slider'],
            ['side', 'columns', 'Side by side'],
          ] as const).map(([m, icon, label]) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${mode === m ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'}`}
            >
              <Icon name={icon} className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button className="btn btn-icon !h-8 !w-8" onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))} disabled={zoom <= 1} aria-label="Zoom out">
            <Icon name="minus" />
          </button>
          <span className="w-10 text-center text-xs tabular-nums text-neutral-500">{Math.round(zoom * 100)}%</span>
          <button className="btn btn-icon !h-8 !w-8" onClick={() => setZoom((z) => Math.min(4, +(z + 0.5).toFixed(1)))} disabled={zoom >= 4} aria-label="Zoom in">
            <Icon name="plus" />
          </button>
          <button className="btn !h-8 !px-3 text-xs" onClick={() => setChecker((c) => !c)} aria-pressed={checker} title="Show the transparent background">
            {checker ? 'White' : 'Transparency'}
          </button>
          <button className="btn btn-icon !h-8 !w-8" onClick={toggleFull} aria-label={full ? 'Exit full screen' : 'Full screen'}>
            <Icon name={full ? 'shrink' : 'expand'} />
          </button>
        </div>
      </div>

      <div className={`relative overflow-auto p-3 sm:p-4 ${full ? 'flex-1' : 'max-h-[62vh]'}`}>
        {busy && <ProcessingOverlay />}
        {!result ? (
          <div className="flex min-h-[220px] items-center justify-center text-sm text-neutral-400">Preparing your result…</div>
        ) : mode === 'slider' ? (
          <div
            ref={stageRef}
            className="relative mx-auto touch-none select-none overflow-hidden rounded-2xl border border-neutral-200"
            style={{ ...aspect, width: `${zoom * 100}%`, maxWidth: zoom === 1 ? `min(100%, ${original.w}px)` : undefined }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <div className={`absolute inset-0 ${bg}`}>
              <img src={original.url} alt="Original signature" className="h-full w-full object-contain" draggable={false} />
            </div>
            <div className={`absolute inset-0 ${bg}`} style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
              <img src={result.url} alt="Beautified signature" className="h-full w-full object-contain" draggable={false} />
            </div>
            <span className={`${chip} absolute left-3 top-3`}>Original</span>
            <span className={`${chip} absolute right-3 top-3`}>Beautified</span>
            <div
              role="slider"
              tabIndex={0}
              aria-label="Before and after position"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pos)}
              onKeyDown={onKey}
              className="absolute inset-y-0 z-10 w-8 -translate-x-1/2 cursor-ew-resize outline-none"
              style={{ left: `${pos}%` }}
            >
              <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-neutral-900" />
              <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-neutral-200 bg-white shadow-soft">
                <Icon name="slider" className="h-4 w-4" />
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto grid gap-3 sm:grid-cols-2" style={{ width: `${zoom * 100}%` }}>
            {[
              ['Original', original.url],
              ['Beautified', result.url],
            ].map(([label, url]) => (
              <div key={label} className={`relative overflow-hidden rounded-2xl border border-neutral-200 ${bg}`} style={aspect}>
                <img src={url} alt={`${label} signature`} className="h-full w-full object-contain" draggable={false} />
                <span className={`${chip} absolute left-3 top-3`}>{label}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-neutral-100 px-4 py-3 text-xs text-neutral-500">
        <span>Drag the handle (or use ← →) to compare.</span>
        <button className="btn !px-3 !py-1.5 text-xs" onClick={onDownloadOriginal}>
          <Icon name="download" className="h-3.5 w-3.5" /> Download original
        </button>
      </div>
    </div>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import BeautifyControls, { Engine } from '../components/BeautifyControls'
import ComparisonView, { Img } from '../components/ComparisonView'
import DesignsModal from '../components/DesignsModal'
import DrawingToolbar from '../components/DrawingToolbar'
import ExportPanel, { ExportRequest } from '../components/ExportPanel'
import Icon from '../components/Icons'
import ProcessingOverlay from '../components/ProcessingOverlay'
import SignatureCanvas from '../components/SignatureCanvas'
import { useSignatureDrawing } from '../hooks/useSignatureDrawing'
import { canvasBounds, canvasToBlob, dataUrlToBlob, downloadBlob, trimCanvas } from '../lib/canvasUtils'
import { SavedDesign, saveDesign } from '../lib/history'
import { exportLocal, renderLocal } from '../lib/localEngine'
import { DEFAULT_SETTINGS, PresetId, Settings, SettingValues, settingsFromPreset } from '../lib/presets'
import { Frame, Stroke, computeFrame, renderFrame, scaleForLongSide } from '../lib/strokes'
import { beautifyServer, checkHealth, exportServer } from '../services/signatureApi'

const PREVIEW_LONG_SIDE = 1600

interface Snapshot {
  strokes: Stroke[]
  frame: Frame
  original: Img
}
interface Result extends Img {
  ms: number
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)))

export default function Home() {
  const drawing = useSignatureDrawing()
  const [phase, setPhase] = useState<'draw' | 'result'>('draw')
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [engine, setEngine] = useState<Engine>('server')
  const [serverOnline, setServerOnline] = useState<boolean | null>(null)
  const [original, setOriginal] = useState<Img | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [designsOpen, setDesignsOpen] = useState(false)
  const [designsKey, setDesignsKey] = useState(0)

  const snap = useRef<Snapshot | null>(null)
  const reqId = useRef(0)
  const abort = useRef<AbortController | null>(null)
  const debounce = useRef<number | undefined>(undefined)

  // ---- backend availability -------------------------------------------------
  const recheck = useCallback(async () => {
    const ok = await checkHealth()
    setServerOnline(ok)
    if (!ok) setEngine('local')
    return ok
  }, [])
  useEffect(() => {
    recheck()
  }, [recheck])

  const flash = (msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice((n) => (n === msg ? null : n)), 3200)
  }

  // ---- processing -------------------------------------------------------------
  const run = useCallback(async (s: Settings, eng: Engine) => {
    const sn = snap.current
    if (!sn) return
    const id = ++reqId.current
    abort.current?.abort()
    const ac = new AbortController()
    abort.current = ac
    setBusy(true)
    setError(null)
    try {
      let res: Result
      if (eng === 'server') {
        const r = await beautifyServer(sn.original.url, s, ac.signal)
        res = { url: r.image, w: r.width, h: r.height, ms: r.processing_ms }
      } else {
        await nextFrame() // let the progress overlay paint first
        const t0 = performance.now()
        const canvas = renderLocal(sn.strokes, s, sn.frame, scaleForLongSide(sn.frame, PREVIEW_LONG_SIDE))
        if (!canvasBounds(canvas)) throw new Error('No signature found - draw something first.')
        res = { url: canvas.toDataURL('image/png'), w: canvas.width, h: canvas.height, ms: Math.round(performance.now() - t0) }
      }
      if (id === reqId.current) setResult(res)
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      if (id === reqId.current) setError((e as Error).message)
    } finally {
      if (id === reqId.current) setBusy(false)
    }
  }, [])

  const handleBeautify = () => {
    const frame = computeFrame(drawing.strokes)
    if (!frame || !drawing.hasInk) return
    const canvas = renderFrame(drawing.strokes, frame, scaleForLongSide(frame, PREVIEW_LONG_SIDE), '#000')
    if (!canvasBounds(canvas)) {
      setError('Nothing is visible on the canvas. Draw your signature first.')
      return
    }
    const orig: Img = { url: canvas.toDataURL('image/png'), w: canvas.width, h: canvas.height }
    snap.current = { strokes: [...drawing.strokes], frame, original: orig }
    setOriginal(orig)
    setResult(null)
    setError(null)
    setPhase('result')
    window.scrollTo({ top: 0, behavior: 'smooth' })
    run(settings, engine)
  }

  const scheduleRun = (s: Settings, eng: Engine) => {
    window.clearTimeout(debounce.current)
    debounce.current = window.setTimeout(() => run(s, eng), 350)
  }

  const onSliderChange = (patch: Partial<SettingValues>) => {
    const s: Settings = { ...settings, ...patch, preset: 'custom' }
    setSettings(s)
    scheduleRun(s, engine)
  }
  const onPreset = (id: PresetId) => {
    window.clearTimeout(debounce.current)
    const s = settingsFromPreset(id)
    setSettings(s)
    run(s, engine)
  }
  const onEngine = (eng: Engine) => {
    if (eng === engine) return
    window.clearTimeout(debounce.current)
    setEngine(eng)
    run(settings, eng)
  }
  const regenerate = () => {
    window.clearTimeout(debounce.current)
    run(settings, engine)
  }

  const backToEditing = () => {
    window.clearTimeout(debounce.current)
    abort.current?.abort()
    reqId.current++
    setBusy(false)
    setError(null)
    setPhase('draw')
  }

  const newSignature = () => {
    backToEditing()
    drawing.clear()
    snap.current = null
    setOriginal(null)
    setResult(null)
    setSettings(DEFAULT_SETTINGS)
  }

  // ---- export -----------------------------------------------------------------
  const handleExport = async (o: ExportRequest) => {
    const sn = snap.current
    if (!sn) return
    setExporting(true)
    setError(null)
    try {
      let blob: Blob
      if (o.format === 'svg' || engine === 'server') {
        blob = await exportServer({ ...o, image: sn.original.url, settings })
      } else {
        blob = await exportLocal(sn.strokes, settings, sn.frame, o)
      }
      downloadBlob(blob, `${o.filename}.${o.format}`)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setExporting(false)
    }
  }

  const quickDownload = () =>
    handleExport({ format: 'png', background: 'transparent', scale: 2, padding: 24, filename: 'my-signature' })

  const downloadOriginal = async () => {
    const sn = snap.current
    if (!sn) return
    const trimmed = trimCanvas(renderFrame(sn.strokes, sn.frame, scaleForLongSide(sn.frame, 2000), '#000'), 24, 'transparent')
    downloadBlob(await canvasToBlob(trimmed), 'my-signature-original.png')
  }

  // ---- My Designs (opt-in, local only) -----------------------------------------
  const saveCurrent = () => {
    const frame = computeFrame(drawing.strokes)
    if (!frame) return
    const thumb = renderFrame(drawing.strokes, frame, scaleForLongSide(frame, 360), '#000').toDataURL('image/png')
    const list = saveDesign(drawing.strokes, thumb)
    setDesignsKey((k) => k + 1)
    flash(list ? 'Saved to My Designs (this browser only).' : 'Could not save: browser storage is full or blocked.')
  }
  const openDesign = (d: SavedDesign) => {
    backToEditing()
    drawing.loadStrokes(d.strokes)
    setDesignsOpen(false)
  }

  // ---- keyboard shortcuts (drawing phase) ------------------------------------------
  useEffect(() => {
    if (phase !== 'draw') return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return
      if (!(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault()
        drawing.undo()
      } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        e.preventDefault()
        drawing.redo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, drawing.undo, drawing.redo])

  useEffect(() => () => window.clearTimeout(debounce.current), [])

  const scrollToExport = () => document.getElementById('export')?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-30 border-b border-neutral-100 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <button onClick={newSignature} className="flex items-center gap-2" aria-label="SignPerfect home">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-900">
              <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round">
                <path d="M6 22c4-9 7-12 8-9s-4 9 0 8 6-5 11-6" />
              </svg>
            </span>
            <span className="text-lg font-semibold tracking-tight">
              SignPerfect<span className="text-neutral-400"> AI</span>
            </span>
          </button>
          <nav className="flex items-center gap-2">
            <button className="btn" onClick={newSignature}>
              <Icon name="plus" /> <span className="hidden sm:inline">New Signature</span>
              <span className="sm:hidden">New</span>
            </button>
            <button className="btn" onClick={() => setDesignsOpen(true)}>
              <Icon name="folder" /> <span className="hidden sm:inline">My Designs</span>
            </button>
            <button className="btn btn-primary" onClick={scrollToExport} disabled={phase !== 'result' || !result}>
              <Icon name="download" /> <span className="hidden sm:inline">Export</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <section className="pb-6 pt-8 text-center sm:pb-8 sm:pt-12">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
            {phase === 'draw' ? 'Create your perfect signature' : 'Your signature, perfected'}
          </h1>
          <p className="mt-3 text-base text-neutral-500 sm:text-lg">
            {phase === 'draw'
              ? "Draw naturally. We'll take care of the details."
              : 'Same handwriting, cleaner lines. Compare, tweak, then download.'}
          </p>
          {serverOnline === false && (
            <p className="mx-auto mt-4 max-w-xl rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-2 text-xs text-neutral-600">
              The backend isn’t reachable, so the private in-browser engine is used. Start the backend for the high-quality engine and SVG export.{' '}
              <button className="underline underline-offset-2" onClick={recheck}>
                Check again
              </button>
            </p>
          )}
        </section>

        {error && (
          <div role="alert" className="mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-300 bg-neutral-50 px-4 py-3 text-sm">
            <span>{error}</span>
            <span className="flex gap-2">
              {phase === 'result' && engine === 'server' && (
                <button className="btn !py-1.5 text-xs" onClick={() => onEngine('local')}>
                  Use in-browser engine
                </button>
              )}
              <button className="btn !py-1.5 text-xs" onClick={() => setError(null)}>
                Dismiss
              </button>
            </span>
          </div>
        )}

        {/* The canvas stays mounted (hidden) so the drawing is never lost while comparing. */}
        <section className={phase === 'draw' ? 'mx-auto max-w-4xl' : 'hidden'}>
          <SignatureCanvas drawing={drawing} />
          <DrawingToolbar
            tool={drawing.tool}
            setTool={drawing.setTool}
            size={drawing.size}
            setSize={drawing.setSize}
            canUndo={drawing.canUndo}
            canRedo={drawing.canRedo}
            onUndo={drawing.undo}
            onRedo={drawing.redo}
            onClear={drawing.clear}
          />
          <div className="mt-8 flex flex-col items-center gap-3">
            <button className="btn btn-primary !px-10 !py-3.5 !text-base" onClick={handleBeautify} disabled={!drawing.hasInk}>
              Beautify Signature
            </button>
            <p className="text-sm text-neutral-400">
              {drawing.hasInk ? 'Your original drawing is always kept.' : 'Draw your signature above to get started.'}
            </p>
            <button className="text-sm text-neutral-500 underline underline-offset-4 hover:text-neutral-900 disabled:opacity-40 disabled:no-underline" onClick={saveCurrent} disabled={!drawing.hasInk}>
              Save to My Designs (this browser only)
            </button>
          </div>
        </section>

        {phase === 'result' && original && (
          <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_370px]">
            <div className="space-y-4">
              <button className="btn" onClick={backToEditing}>
                <Icon name="back" /> Edit drawing
              </button>
              <ComparisonView original={original} result={result} busy={busy} onDownloadOriginal={downloadOriginal} />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-neutral-400">
                  {result ? `Processed in ${(result.ms / 1000).toFixed(1)}s ${engine === 'local' ? 'in your browser' : 'on the backend (not stored)'}.` : ''}
                </p>
                <button className="btn btn-primary" onClick={quickDownload} disabled={!result || exporting}>
                  <Icon name="download" /> Download PNG
                </button>
              </div>
            </div>
            <div className="space-y-6">
              <BeautifyControls
                settings={settings}
                onChange={onSliderChange}
                onPreset={onPreset}
                engine={engine}
                onEngine={onEngine}
                serverOnline={serverOnline}
                onRecheck={recheck}
                onRegenerate={regenerate}
                busy={busy}
              />
              <ExportPanel onExport={handleExport} exporting={exporting} svgAvailable={serverOnline === true} />
            </div>
          </section>
        )}
      </main>

      {exporting && (
        <div className="fixed inset-0 z-40">
          <ProcessingOverlay label="Preparing your download" />
        </div>
      )}
      {notice && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-neutral-900 px-5 py-2.5 text-sm text-white shadow-soft">
          {notice}
        </div>
      )}
      <DesignsModal open={designsOpen} onClose={() => setDesignsOpen(false)} onLoad={openDesign} refreshKey={designsKey} />
    </div>
  )
}

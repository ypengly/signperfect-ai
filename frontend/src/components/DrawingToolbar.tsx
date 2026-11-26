import type { Tool } from '../hooks/useSignatureDrawing'
import Icon from './Icons'

interface Props {
  tool: Tool
  setTool: (t: Tool) => void
  size: number
  setSize: (n: number) => void
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onClear: () => void
}

export default function DrawingToolbar(p: Props) {
  const seg = (active: boolean) =>
    `flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
      active ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'
    }`
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
      <div className="flex rounded-full border border-neutral-200 bg-white p-1" role="group" aria-label="Tool">
        <button className={seg(p.tool === 'pen')} onClick={() => p.setTool('pen')} aria-pressed={p.tool === 'pen'}>
          <Icon name="pen" /> Pen
        </button>
        <button className={seg(p.tool === 'eraser')} onClick={() => p.setTool('eraser')} aria-pressed={p.tool === 'eraser'}>
          <Icon name="eraser" /> Eraser
        </button>
      </div>

      <label className="flex items-center gap-3 rounded-full border border-neutral-200 bg-white px-4 py-2 text-sm text-neutral-600">
        <span className="hidden sm:inline">Thickness</span>
        <input
          type="range"
          min={1}
          max={12}
          step={0.5}
          value={p.size}
          onChange={(e) => p.setSize(Number(e.target.value))}
          className="w-24 sm:w-32"
          aria-label="Pen thickness"
        />
        <span className="flex h-6 w-6 items-center justify-center">
          <span className="rounded-full bg-neutral-900" style={{ width: Math.max(3, p.size * 1.6), height: Math.max(3, p.size * 1.6) }} />
        </span>
      </label>

      <div className="flex items-center gap-2">
        <button className="btn btn-icon" onClick={p.onUndo} disabled={!p.canUndo} title="Undo (Ctrl/Cmd+Z)" aria-label="Undo">
          <Icon name="undo" />
        </button>
        <button className="btn btn-icon" onClick={p.onRedo} disabled={!p.canRedo} title="Redo (Ctrl/Cmd+Shift+Z)" aria-label="Redo">
          <Icon name="redo" />
        </button>
        <button className="btn" onClick={p.onClear} disabled={!p.canUndo} title="Clear the canvas (undo brings it back)">
          <Icon name="trash" /> Clear
        </button>
      </div>
    </div>
  )
}

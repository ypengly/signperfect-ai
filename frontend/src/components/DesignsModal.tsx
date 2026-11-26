import { useEffect, useState } from 'react'
import { SavedDesign, deleteDesign, loadDesigns } from '../lib/history'
import Icon from './Icons'

interface Props {
  open: boolean
  onClose: () => void
  onLoad: (d: SavedDesign) => void
  refreshKey: number
}

export default function DesignsModal({ open, onClose, onLoad, refreshKey }: Props) {
  const [list, setList] = useState<SavedDesign[]>([])
  useEffect(() => {
    if (open) setList(loadDesigns())
  }, [open, refreshKey])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="My Designs"
        className="card max-h-[85vh] w-full max-w-2xl overflow-auto !rounded-b-none p-5 sm:!rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-lg font-semibold">My Designs</h2>
          <button className="btn btn-icon" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <p className="mb-4 text-sm text-neutral-500">Saved only in this browser. Nothing is uploaded and nothing is saved unless you press “Save”.</p>
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-200 py-12 text-center text-sm text-neutral-400">
            No saved designs yet. Draw a signature and press “Save to My Designs”.
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {list.map((d) => (
              <li key={d.id} className="rounded-2xl border border-neutral-200 p-3">
                <div className="flex h-24 items-center justify-center rounded-xl bg-white">
                  <img src={d.thumb} alt={d.name} className="max-h-full max-w-full object-contain" />
                </div>
                <div className="mt-2 text-sm font-medium">{d.name}</div>
                <div className="text-xs text-neutral-400">{new Date(d.createdAt).toLocaleString()}</div>
                <div className="mt-2 flex gap-2">
                  <button className="btn flex-1 !py-1.5 text-xs" onClick={() => onLoad(d)}>
                    Open
                  </button>
                  <button
                    className="btn btn-icon !h-8 !w-8"
                    aria-label={`Delete ${d.name}`}
                    onClick={() => setList(deleteDesign(d.id))}
                  >
                    <Icon name="trash" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

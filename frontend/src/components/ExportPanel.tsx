import { useState } from 'react'
import Icon from './Icons'

export interface ExportRequest {
  format: 'png' | 'svg'
  background: 'transparent' | 'white'
  scale: 1 | 2 | 4
  padding: number
  filename: string
}

type Kind = 'png-transparent' | 'png-white' | 'svg'

interface Props {
  onExport: (o: ExportRequest) => void
  exporting: boolean
  svgAvailable: boolean
}

export default function ExportPanel({ onExport, exporting, svgAvailable }: Props) {
  const [kind, setKind] = useState<Kind>('png-transparent')
  const [scale, setScale] = useState<1 | 2 | 4>(2)
  const [padding, setPadding] = useState(24)
  const [name, setName] = useState('my-signature')

  const kinds: { id: Kind; label: string; disabled?: boolean; note?: string }[] = [
    { id: 'png-transparent', label: 'Transparent PNG' },
    { id: 'png-white', label: 'White background PNG' },
    { id: 'svg', label: 'SVG vector', disabled: !svgAvailable, note: svgAvailable ? undefined : 'needs the backend' },
  ]
  const ext = kind === 'svg' ? 'svg' : 'png'

  const go = () =>
    onExport({
      format: kind === 'svg' ? 'svg' : 'png',
      background: kind === 'png-white' ? 'white' : 'transparent',
      scale,
      padding,
      filename: name.trim().replace(/\.(png|svg)$/i, '') || 'my-signature',
    })

  return (
    <div id="export" className="card space-y-5 p-5">
      <div className="label">Export</div>

      <div className="space-y-2">
        {kinds.map((k) => (
          <label
            key={k.id}
            className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2.5 text-sm ${
              kind === k.id ? 'border-neutral-900' : 'border-neutral-200'
            } ${k.disabled ? 'cursor-not-allowed opacity-40' : ''}`}
          >
            <input type="radio" name="kind" checked={kind === k.id} disabled={k.disabled} onChange={() => setKind(k.id)} />
            <span className="font-medium">{k.label}</span>
            {k.note && <span className="ml-auto text-xs text-neutral-400">{k.note}</span>}
          </label>
        ))}
      </div>

      <div>
        <div className="mb-2 text-sm font-medium">Resolution</div>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Resolution">
          {([
            [1, '1x', '1000 px'],
            [2, '2x', '2000 px'],
            [4, '4x', 'High-res'],
          ] as const).map(([v, label, sub]) => (
            <button
              key={v}
              onClick={() => setScale(v)}
              aria-pressed={scale === v}
              className={`rounded-2xl border py-2 text-sm font-medium ${scale === v ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-200 hover:border-neutral-400'}`}
            >
              {label}
              <div className={`text-[11px] font-normal ${scale === v ? 'text-neutral-300' : 'text-neutral-400'}`}>{kind === 'svg' ? 'scales freely' : sub}</div>
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <div className="flex justify-between text-sm font-medium">
          <span>Padding</span>
          <span className="text-xs tabular-nums text-neutral-500">{padding}px</span>
        </div>
        <input type="range" min={0} max={120} value={padding} onChange={(e) => setPadding(Number(e.target.value))} className="mt-1 w-full" aria-label="Padding" />
      </label>

      <label className="block">
        <div className="mb-1 text-sm font-medium">File name</div>
        <div className="flex items-center rounded-2xl border border-neutral-200 px-3 focus-within:border-neutral-900">
          <input value={name} onChange={(e) => setName(e.target.value)} className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none" aria-label="File name" />
          <span className="text-sm text-neutral-400">.{ext}</span>
        </div>
      </label>

      <button className="btn btn-primary w-full !py-3" onClick={go} disabled={exporting}>
        <Icon name="download" /> {exporting ? 'Preparing…' : `Download ${ext.toUpperCase()}`}
      </button>
    </div>
  )
}

import { PRESETS, PresetId, SLIDERS, Settings, SettingValues } from '../lib/presets'
import Icon from './Icons'

export type Engine = 'server' | 'local'

interface Props {
  settings: Settings
  onChange: (patch: Partial<SettingValues>) => void
  onPreset: (id: PresetId) => void
  engine: Engine
  onEngine: (e: Engine) => void
  serverOnline: boolean | null
  onRecheck: () => void
  onRegenerate: () => void
  busy: boolean
}

export default function BeautifyControls(p: Props) {
  return (
    <div className="card space-y-6 p-5">
      <div>
        <div className="label mb-2">Preset</div>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Presets">
          {(Object.keys(PRESETS) as PresetId[]).map((id) => (
            <button
              key={id}
              onClick={() => p.onPreset(id)}
              aria-pressed={p.settings.preset === id}
              title={PRESETS[id].description}
              className={`rounded-2xl border px-2 py-2.5 text-sm font-medium transition ${
                p.settings.preset === id ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-200 hover:border-neutral-400'
              }`}
            >
              {PRESETS[id].label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-neutral-500">
          {p.settings.preset === 'custom' ? 'Custom settings. Pick a preset to reset the sliders.' : PRESETS[p.settings.preset].description}
          {' '}Your original drawing is never changed.
        </p>
      </div>

      <div className="space-y-4">
        {SLIDERS.map((s) => {
          const disabled = p.engine === 'local' && s.key === 'edge_refinement'
          return (
            <label key={s.key} className={`block ${disabled ? 'opacity-40' : ''}`}>
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium">{s.label}</span>
                <span className="text-xs tabular-nums text-neutral-500">{p.settings[s.key]}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={p.settings[s.key]}
                disabled={disabled}
                onChange={(e) => p.onChange({ [s.key]: Number(e.target.value) })}
                className="mt-1 w-full"
                aria-label={s.label}
              />
              <div className="text-xs text-neutral-400">{disabled ? 'High-quality engine only' : s.hint}</div>
            </label>
          )
        })}
      </div>

      <div>
        <div className="label mb-2">Processing</div>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Engine">
          <button
            onClick={() => p.onEngine('server')}
            disabled={p.serverOnline === false}
            aria-pressed={p.engine === 'server'}
            className={`rounded-2xl border px-3 py-2 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-40 ${
              p.engine === 'server' ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-200 hover:border-neutral-400'
            }`}
          >
            <div className="font-medium">High quality</div>
            <div className={`text-xs ${p.engine === 'server' ? 'text-neutral-300' : 'text-neutral-500'}`}>Server, sub-pixel</div>
          </button>
          <button
            onClick={() => p.onEngine('local')}
            aria-pressed={p.engine === 'local'}
            className={`rounded-2xl border px-3 py-2 text-left text-sm transition ${
              p.engine === 'local' ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-200 hover:border-neutral-400'
            }`}
          >
            <div className="font-medium">Private</div>
            <div className={`text-xs ${p.engine === 'local' ? 'text-neutral-300' : 'text-neutral-500'}`}>In your browser</div>
          </button>
        </div>
        {p.serverOnline === false && (
          <p className="mt-2 text-xs text-neutral-500">
            Backend not reachable.{' '}
            <button className="underline underline-offset-2" onClick={p.onRecheck}>
              Check again
            </button>
          </p>
        )}
      </div>

      <button className="btn w-full" onClick={p.onRegenerate} disabled={p.busy}>
        <Icon name="refresh" /> Regenerate
      </button>
    </div>
  )
}

export type PresetId = 'natural' | 'professional' | 'elegant'

export interface SettingValues {
  smoothness: number
  thickness: number
  edge_refinement: number
  noise_removal: number
  ink_darkness: number
}

export interface Settings extends SettingValues {
  preset: PresetId | 'custom'
}

// Keep in sync with PRESETS in backend/app/services/image_processing.py
export const PRESETS: Record<PresetId, { label: string; description: string; values: SettingValues }> = {
  natural: {
    label: 'Natural',
    description: 'Minimal correction, keeps your original look.',
    values: { smoothness: 25, thickness: 50, edge_refinement: 40, noise_removal: 15, ink_darkness: 85 },
  },
  professional: {
    label: 'Professional',
    description: 'Clean, smooth, balanced handwriting.',
    values: { smoothness: 55, thickness: 50, edge_refinement: 65, noise_removal: 35, ink_darkness: 90 },
  },
  elegant: {
    label: 'Elegant',
    description: 'Refined curves and polished strokes.',
    values: { smoothness: 78, thickness: 44, edge_refinement: 85, noise_removal: 45, ink_darkness: 95 },
  },
}

export const settingsFromPreset = (id: PresetId): Settings => ({ preset: id, ...PRESETS[id].values })
export const DEFAULT_SETTINGS: Settings = settingsFromPreset('professional')

export const SLIDERS: { key: keyof SettingValues; label: string; hint: string }[] = [
  { key: 'smoothness', label: 'Smoothness', hint: 'Removes shake and sharp kinks' },
  { key: 'thickness', label: 'Stroke thickness', hint: '50 keeps your original weight' },
  { key: 'edge_refinement', label: 'Edge refinement', hint: 'Crisper, cleaner edges' },
  { key: 'noise_removal', label: 'Noise removal', hint: 'Drops specks and stray dots' },
  { key: 'ink_darkness', label: 'Ink darkness', hint: 'Lighter pencil to solid black' },
]

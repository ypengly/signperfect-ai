import type { Settings } from '../lib/presets'

const BASE: string = import.meta.env.VITE_API_URL ?? ''

export interface BeautifyResult {
  image: string
  width: number
  height: number
  processing_ms: number
  specks_removed: number
}

export interface ExportOptions {
  image: string
  settings: Settings
  format: 'png' | 'svg'
  background: 'transparent' | 'white'
  scale: 1 | 2 | 4
  padding: number
  filename: string
}

async function fail(res: Response): Promise<never> {
  let msg = `The server returned an error (${res.status}).`
  try {
    const body = await res.json()
    if (typeof body?.detail === 'string') msg = body.detail
    else if (Array.isArray(body?.detail)) msg = 'Invalid settings or image.'
  } catch {
    /* keep default */
  }
  throw new Error(msg)
}

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new Error('Cannot reach the SignPerfect backend. Is it running?')
  }
  if (!res.ok) await fail(res)
  return res
}

export async function checkHealth(): Promise<boolean> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 2500)
  try {
    const res = await fetch(`${BASE}/api/health`, { signal: ctrl.signal })
    return res.ok
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

export async function beautifyServer(image: string, settings: Settings, signal?: AbortSignal): Promise<BeautifyResult> {
  return (await post('/api/signature/beautify', { image, settings }, signal)).json()
}

export async function exportServer(o: ExportOptions): Promise<Blob> {
  return (await post('/api/signature/export', o)).blob()
}

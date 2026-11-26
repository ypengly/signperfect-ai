import { useEffect, useState } from 'react'

const STAGES = ['Removing the background', 'Cleaning up specks', 'Smoothing your strokes', 'Refining the edges', 'Rendering in high resolution']

/** Indeterminate progress: the bar is animated, the stage names follow the real pipeline order. */
export default function ProcessingOverlay({ label = 'Beautifying your signature' }: { label?: string }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((n) => Math.min(n + 1, STAGES.length - 1)), 650)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-white/80 backdrop-blur-sm" role="status" aria-live="polite">
      <svg viewBox="0 0 120 40" className="h-10 w-28" fill="none" stroke="#111" strokeWidth="2.5" strokeLinecap="round">
        <path d="M4 28c10-22 18-26 20-18s-8 20 0 18 14-12 24-14 8 10 18 8 16-10 30-8" strokeDasharray="220" strokeDashoffset="220">
          <animate attributeName="stroke-dashoffset" values="220;0;0;-220" keyTimes="0;0.55;0.7;1" dur="1.8s" repeatCount="indefinite" />
        </path>
      </svg>
      <div className="text-center">
        <div className="text-sm font-medium">{label}</div>
        <div className="mt-0.5 text-xs text-neutral-500">{STAGES[i]}…</div>
      </div>
      <div className="h-1 w-48 overflow-hidden rounded-full bg-neutral-200">
        <div className="h-full w-2/5 rounded-full bg-neutral-900" style={{ animation: 'sp-slide 1.1s ease-in-out infinite' }} />
      </div>
    </div>
  )
}

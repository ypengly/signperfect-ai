import type { SignatureDrawing } from '../hooks/useSignatureDrawing'

export default function SignatureCanvas({ drawing }: { drawing: SignatureDrawing }) {
  const { canvasRef, handlers, strokes } = drawing
  return (
    <div className="card relative h-[46vh] min-h-[250px] w-full overflow-hidden sm:h-[52vh] sm:max-h-[460px]">
      <canvas
        ref={canvasRef}
        aria-label="Signature drawing area"
        className="absolute inset-0 h-full w-full cursor-crosshair touch-none select-none"
        {...handlers}
      />
      {strokes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 px-6 text-center">
          <span className="font-script text-4xl text-neutral-300 sm:text-5xl">Sign here</span>
          <span className="text-sm text-neutral-400">Start drawing with your mouse, finger or stylus</span>
        </div>
      )}
    </div>
  )
}

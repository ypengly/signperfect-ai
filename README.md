# SignPerfect AI - Automatic Signature Beautifier

Draw your signature on a blank canvas. SignPerfect cleans it up - smoother curves, no shake, no specks,
crisp transparent PNG / SVG - while keeping **your** handwriting. It never re-draws or invents letters:
every output pixel comes from the outline of what you drew.

```
signperfect-ai/
├── frontend/   React + TypeScript + Vite + Tailwind (canvas, compare view, controls, export)
├── backend/    FastAPI + OpenCV + NumPy + Pillow (beautification engine)
├── tests/      pytest suite (engine + API)
└── README.md
```

## Quick start

Requirements: Python 3.10+, Node 18+.

```bash
# 1) backend  (http://127.0.0.1:8000, docs at /docs)
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload

# 2) frontend (http://localhost:5173) - in a second terminal
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and start drawing - no registration.
The dev server proxies `/api` to the backend (`VITE_BACKEND` overrides the target).

**Single-process / production:** `npm run build` in `frontend/`, then run uvicorn from `backend/`.
If `frontend/dist` exists the backend serves it at `/`, so one command serves the whole app.

### Tests

```bash
pip install -r backend/requirements.txt
pytest tests            # engine tests + API tests
```

## How to use

1. Draw with mouse, touchpad, finger or stylus (pressure is used when the pen reports it).
   Tools: pen, eraser, thickness, undo / redo (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z), clear (undoable).
2. Press **Beautify Signature**. The default preset is **Professional**.
3. Compare with the before/after slider (or side by side), zoom, full screen, toggle a checkerboard to see transparency.
4. Switch **Natural / Professional / Elegant** or fine-tune the five sliders
   (smoothness, stroke thickness, edge refinement, noise removal, ink darkness). **Regenerate** re-runs processing.
   Your original drawing is never modified - you can go back with **Edit drawing**.
5. Export: transparent PNG, white-background PNG, SVG; 1x / 2x / 4x; adjustable padding; file name (default `my-signature.png`).
   The signature is cropped tightly, the aspect ratio is preserved, and 2x/4x are re-rendered (not upscaled) so edges stay clean.

## Two processing engines

|                      | High quality (server) | Private (in-browser)             |
| -------------------- | --------------------- | -------------------------------- |
| Works on             | the rendered image    | the recorded pen strokes         |
| Where                | FastAPI backend       | your device only                 |
| Edge refinement, SVG | yes                   | no (SVG still needs the backend) |
| Needs backend        | yes                   | no                               |

If the backend is not running the app falls back to the private engine automatically.

## The beautification algorithm (backend)

`backend/app/services/image_processing.py`

1. **Background removal** - ink map from the alpha channel (canvas export) or from luminance contrast
   (uploaded white-paper images); result is a real transparent background.
2. **Noise removal** - connected components: specks smaller than a small threshold are dropped and pin-holes are filled.
   The threshold is intentionally conservative so i-dots and full stops survive.
3. **Stroke smoothing** - every ink outline is traced, resampled by arc length and **low-pass filtered in the
   frequency domain** (`stroke_smoothing.py`). Hand shake and pixel stair-steps disappear, while large loops and
   flourishes pass through at full strength (no shrinking, unlike a Gaussian blur). Cut-off scales with _Smoothness_.
4. **Stroke enhancement** - the smoothed outlines are rendered on a 2x supersampled canvas with sub-pixel anti-aliasing;
   _Stroke thickness_ grows / shrinks strokes by up to ±40 % of their measured width (50 = unchanged).
5. **Image enhancement** - an edge-crispness curve (_Edge refinement_), _Ink darkness_, and a transparent RGBA result.
   Everything is resolution independent, so the 4x export is re-processed at 4x rather than scaled.
6. **SVG** - the final alpha is traced and each contour is converted to a smooth cubic-Bezier path (even-odd fill).

## API

| Method | Path                      | Purpose                                                                     |
| ------ | ------------------------- | --------------------------------------------------------------------------- | ------------------------- | --- | ------------------------------ |
| GET    | `/api/health`             | liveness                                                                    |
| GET    | `/api/signature/presets`  | preset values                                                               |
| POST   | `/api/signature/beautify` | `{image, settings}` -> transparent PNG data URL (same framing as the input) |
| POST   | `/api/signature/export`   | `{image, settings, format: png                                              | svg, background, scale: 1 | 2   | 4, padding, filename}` -> file |

`image` is a PNG/JPEG/WebP data URL or raw base64. Invalid images, empty drawings and out-of-range settings return HTTP 422
with a readable `detail`.

## Privacy

- Images are processed **in memory** and discarded when the request ends. The server writes nothing to disk, stores nothing,
  and sends `Cache-Control: no-store`. (There are no temporary files to clean up.)
- Nothing is saved unless you press **Save to My Designs**; that history lives in your browser's localStorage only.
- The **Private** engine never contacts a server.

## Notes and limits

- Images up to 40 MP are accepted; the work canvas is capped at 16 MP.
- Noise removal removes small specks, not larger accidental marks; use the eraser for those.
- The in-browser engine ignores _Edge refinement_ (the slider is disabled there) and cannot produce SVG.
- Config: `SIGNPERFECT_CORS` (comma-separated origins), `SIGNPERFECT_DIST` (frontend build folder), `VITE_API_URL` (frontend API base).

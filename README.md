# ✍️ SignPerfect AI — Automatic Signature Beautifier

<div align="center">

![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![OpenCV](https://img.shields.io/badge/OpenCV-5C3EE8?style=for-the-badge&logo=opencv&logoColor=white)
![NumPy](https://img.shields.io/badge/NumPy-013243?style=for-the-badge&logo=numpy&logoColor=white)
![Pillow](https://img.shields.io/badge/Pillow-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Privacy](https://img.shields.io/badge/Privacy-In_Memory_Only-22C55E?style=for-the-badge)

**Draw your signature. Get a cleaner version — still yours.**

*Smoother curves · No shake · No specks · Crisp transparent PNG / SVG*

[🚀 Quick Start](#-quick-start) • [🎮 How to Use](#-how-to-use) • [🧠 The Algorithm](#-the-beautification-algorithm-backend) • [🔒 Privacy](#-privacy) • [📡 API](#-api)

</div>

---

## 📖 Overview

**SignPerfect AI** is an **automatic signature beautifier**.

**Draw your signature on a blank canvas.** SignPerfect cleans it up — **smoother curves, no shake, no specks, crisp transparent PNG / SVG** — **while keeping YOUR handwriting.**

### Core Idea

> **It never re-draws or invents letters.**
>
> **Every output pixel comes from the outline of what you drew.**

### The Flow

```mermaid
flowchart LR
    Draw["✍️ Draw<br/>pen · eraser<br/>undo/redo · clear"] --> Beautify["✨ Beautify<br/>preset or sliders"]
    Beautify --> Compare["👁️ Compare<br/>before/after slider<br/>side-by-side"]
    Compare --> Adjust["🎛️ Adjust<br/>Natural · Professional · Elegant<br/>5 sliders · regenerate"]
    Adjust --> Export["📤 Export<br/>PNG · SVG<br/>1x · 2x · 4x"]
    Export --> Save["💾 Save to My Designs<br/><em>localStorage</em>"]

    style Draw fill:#61DAFB,color:#000
    style Beautify fill:#8B5CF6,color:#fff
    style Compare fill:#FFB454,color:#000
    style Adjust fill:#FF6B6B,color:#fff
    style Export fill:#22C55E,color:#fff
    style Save fill:#0f3460,color:#fff
```

---

## 🛠️ Stack

<div align="center">

| Layer | Technology |
|:-----:|-----------|
| **Frontend** | **React + TypeScript + Vite + Tailwind** *(canvas, compare view, controls, export)* |
| **Backend** | **FastAPI + OpenCV + NumPy + Pillow** *(beautification engine)* |
| **Tests** | **pytest suite** *(engine + API)* |

</div>

### 📂 Project Structure

```
signperfect-ai/
├── frontend/   React + TypeScript + Vite + Tailwind
│               (canvas, compare view, controls, export)
├── backend/    FastAPI + OpenCV + NumPy + Pillow
│               (beautification engine)
├── tests/      pytest suite (engine + API)
└── README.md
```

---

## 🚀 Quick Start

### Requirements

- **Python 3.10+**
- **Node 18+**

### 1. Start the Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

**Backend runs at `http://127.0.0.1:8000`** — **docs at `/docs`**.

### 2. Start the Frontend *(Second Terminal)*

```bash
cd frontend
npm install
npm run dev
```

**Frontend runs at `http://localhost:5173`.**

> ✅ **Open http://localhost:5173 and start drawing — no registration.**
>
> **The dev server proxies `/api` to the backend** *(`VITE_BACKEND` overrides the target)*.

### 🚢 Single-Process / Production

1. **Run `npm run build` in `frontend/`**
2. **Then run uvicorn from `backend/`**

> 💡 **If `frontend/dist` exists, the backend serves it at `/`** — **so one command serves the whole app.**

### 🧪 Tests

```bash
pip install -r backend/requirements.txt
pytest tests            # engine tests + API tests
```

---

## 🎮 How to Use

### 1. ✍️ Draw

**Draw with mouse, touchpad, finger, or stylus** *(pressure is used when the pen reports it)*.

**Tools:**

<div align="center">

| Tool | Notes |
|:----:|-------|
| **Pen** | With thickness control |
| **Eraser** | Remove marks |
| **Undo / Redo** | **`Ctrl/Cmd+Z` · `Ctrl/Cmd+Shift+Z`** |
| **Clear** | **Undoable** |

</div>

### 2. ✨ Press Beautify Signature

**The default preset is Professional.**

### 3. 👁️ Compare

- **Before/after slider**
- **Side by side**
- **Zoom**
- **Full screen**
- **Toggle a checkerboard** to see transparency

### 4. 🎛️ Adjust

<div align="center">

| Preset | Fine-Tune |
|:------:|-----------|
| **Natural** | **Five sliders:** smoothness · stroke thickness · edge refinement · noise removal · ink darkness |
| **Professional** | *(default)* |
| **Elegant** | |

</div>

> 💡 **Regenerate re-runs processing** · **your original drawing is never modified** · **go back with Edit drawing**

### 5. 📤 Export

<div align="center">

| Format | Options |
|:------:|---------|
| **PNG** | **Transparent** or **white background** |
| **SVG** | **Pure vector** |
| **Scale** | **1x · 2x · 4x** |
| **Padding** | **Adjustable** |
| **Filename** | **Default `my-signature.png`** |

</div>

> ✅ **The signature is cropped tightly, the aspect ratio is preserved, and 2x/4x are re-rendered (not upscaled) so edges stay clean.**

---

## 🧠 Two Processing Engines

<div align="center">

| | **High Quality** *(Server)* | **Private** *(In-Browser)* |
|:---:|:---:|:---:|
| **Works on** | **The rendered image** | **The recorded pen strokes** |
| **Where** | **FastAPI backend** | **Your device only** |
| **Edge refinement, SVG** | ✅ **Yes** | ❌ **No** *(SVG still needs the backend)* |
| **Needs backend** | ✅ **Yes** | ❌ **No** |

</div>

> ✅ **If the backend is not running, the app falls back to the private engine automatically.**

---

## 🎨 The Beautification Algorithm *(Backend)*

> **Source:** `backend/app/services/image_processing.py`

### 1. 🎯 Background Removal

**Ink map from:**

- **The alpha channel** *(canvas export)*
- **Or luminance contrast** *(uploaded white-paper images)*

**Result:** A **real transparent background**.

### 2. 🧹 Noise Removal

**Connected components:**

- **Specks smaller than a small threshold are dropped**
- **Pin-holes are filled**

> 💡 **The threshold is intentionally conservative so i-dots and full stops survive.**

### 3. 〰️ Stroke Smoothing

**How it works:**

1. **Every ink outline is traced**
2. **Resampled by arc length**
3. **Low-pass filtered in the frequency domain** *(`stroke_smoothing.py`)*

**Result:**

- **Hand shake and pixel stair-steps disappear**
- **Large loops and flourishes pass through at full strength** *(no shrinking, unlike a Gaussian blur)*
- **The cutoff scales with *Smoothness***

### 4. ✏️ Stroke Enhancement

**How it works:**

- **Smoothed outlines are rendered on a 2x supersampled canvas** with **sub-pixel anti-aliasing**
- ***Stroke thickness* grows or shrinks strokes by up to ±40% of their measured width** *(50 = unchanged)*

### 5. 🖼️ Image Enhancement

<div align="center">

| Step | Effect |
|:----:|--------|
| **Edge-crispness curve** | ***Edge refinement*** |
| ***Ink darkness*** | Adjusts ink opacity |
| **Transparent RGBA result** | Final output |

</div>

> ✅ **Everything is resolution-independent** — **so the 4x export is re-processed at 4x rather than scaled.**

### 6. 🧩 SVG

**The final alpha is traced** — **and each contour is converted to a smooth cubic-Bezier path** *(even-odd fill)*.

### The Pipeline

```mermaid
flowchart LR
    Input["🎨 Input<br/>alpha or luminance"] --> Bg["1. Background<br/>removal"]
    Bg --> Noise["2. Noise<br/>removal"]
    Noise --> Smooth["3. Stroke<br/>smoothing"]
    Smooth --> Enhance["4. Stroke<br/>enhancement"]
    Enhance --> Final["5. Image<br/>enhancement"]
    Final --> PNG["🖼️ Transparent PNG"]
    Final --> SVG["🧩 SVG<br/><em>traced to Bezier</em>"]

    style Input fill:#61DAFB,color:#000
    style Bg fill:#8B5CF6,color:#fff
    style Noise fill:#FFB454,color:#000
    style Smooth fill:#FF6B6B,color:#fff
    style Enhance fill:#22C55E,color:#fff
    style Final fill:#0EA5E9,color:#fff
    style PNG fill:#0f3460,color:#fff
    style SVG fill:#FFD700,color:#000
```

---

## 📡 API

<div align="center">

| Method | Path | Purpose |
|:------:|------|---------|
| **GET** | **`/api/health`** | Liveness |
| **GET** | **`/api/signature/presets`** | Preset values |
| **POST** | **`/api/signature/beautify`** | **`{image, settings}` → transparent PNG data URL** *(same framing as the input)* |
| **POST** | **`/api/signature/export`** | **`{image, settings, format: png \| svg, background, scale: 1 \| 2 \| 4, padding, filename}` → file** |

</div>

### 📥 Input Format

> **`image` is a PNG / JPEG / WebP data URL or raw base64.**

### ⚠️ Error Handling

> **Invalid images, empty drawings, and out-of-range settings return HTTP 422 with a readable `detail`.**

---

## 🔒 Privacy

<div align="center">

| Guarantee | Details |
|:---------:|---------|
| **🧠 In-memory processing** | **Images are processed IN MEMORY and discarded when the request ends** |
| **💾 Nothing to disk** | **The server writes nothing to disk, stores nothing, and sends `Cache-Control: no-store`** |
| **🧹 No temp files** | **There are no temporary files to clean up** |
| **📚 Nothing saved unless you say so** | **"Save to My Designs" history lives in your browser's localStorage only** |
| **🛡️ Private engine = zero network** | **The Private engine NEVER contacts a server** |

</div>

---

## ⚠️ Notes and Limits

<div align="center">

| Limit | Details |
|:-----:|---------|
| **📐 Max image size** | **Up to 40 MP accepted** — **the work canvas is capped at 16 MP** |
| **🧹 Noise removal scope** | **Removes small specks, not larger accidental marks** — **use the eraser for those** |
| **🖥️ In-browser engine limitations** | **Ignores *Edge refinement*** *(the slider is disabled there)* — **and cannot produce SVG** |
| **⚙️ Config** | **`SIGNPERFECT_CORS`** *(comma-separated origins)* · **`SIGNPERFECT_DIST`** *(frontend build folder)* · **`VITE_API_URL`** *(frontend API base)* |

</div>

---

## 🗺️ Roadmap

### ✅ Current

- [x] React + TypeScript + Vite + Tailwind frontend with canvas drawing
- [x] FastAPI + OpenCV + NumPy + Pillow backend
- [x] pytest suite covering engine and API
- [x] Draw with mouse, touchpad, finger, or stylus
- [x] Pressure support when the pen reports it
- [x] Pen, eraser, thickness controls
- [x] Undo / redo with keyboard shortcuts
- [x] Undoable clear
- [x] Beautify with default Professional preset
- [x] Before/after slider comparison
- [x] Side-by-side comparison
- [x] Zoom and full-screen views
- [x] Checkerboard transparency toggle
- [x] Three presets — Natural, Professional, Elegant
- [x] Five fine-tune sliders — smoothness, stroke thickness, edge refinement, noise removal, ink darkness
- [x] Regenerate without losing the original
- [x] Edit drawing to go back
- [x] Transparent PNG export
- [x] White-background PNG export
- [x] SVG export
- [x] 1x, 2x, and 4x scale options
- [x] Adjustable padding
- [x] Configurable filename with sensible default
- [x] Tight cropping with preserved aspect ratio
- [x] 2x and 4x are re-rendered, not upscaled
- [x] **Two processing engines** — high quality server and private in-browser
- [x] **Automatic fallback** to the private engine when the backend is unavailable
- [x] **Background removal** from alpha or luminance contrast
- [x] **Noise removal** via connected components with conservative thresholds
- [x] **Stroke smoothing** via arc-length resampling and frequency-domain low-pass filtering
- [x] **Stroke enhancement** via 2x supersampled rendering with sub-pixel anti-aliasing
- [x] **Stroke thickness** adjustment up to ±40% of measured width
- [x] **Image enhancement** with edge-crispness curve and ink darkness
- [x] **Resolution-independent processing** — 4x export is re-processed at 4x
- [x] **SVG generation** via alpha tracing and cubic-Bezier contour conversion
- [x] **Full REST API** with health, presets, beautify, and export endpoints
- [x] **Readable 422 errors** for invalid images, empty drawings, and out-of-range settings
- [x] **In-memory processing** with `Cache-Control: no-store`
- [x] **No disk writes** — no temp files to clean up
- [x] **localStorage-only history** for saved designs
- [x] **Single-process production mode** — backend serves the built frontend from `/`
- [x] **Configurable CORS**, **frontend dist path**, and **frontend API base**

### 🔜 Future Ideas

- [ ] **Additional presets** beyond the current three
- [ ] **More fine-tune sliders** — texture, ink bleed, stylization
- [ ] **Pressure-based line weight** — beyond the current stroke thickness
- [ ] **Brush variety** — calligraphy, fountain pen, pencil
- [ ] **Batch processing** — beautify many signatures at once
- [ ] **Style transfer** — **optional**, clearly labeled as generative
- [ ] **Localized UI** — bilingual labels
- [ ] **PWA support** — install and run offline
- [ ] **Export to more formats** — EPS, PDF
- [ ] **Signature verification hints** — what makes a signature memorable

---

## 🤝 Contributing

Contributions are welcome. Please:

1. Fork the repository
2. **Never invent pixels** — every output pixel must come from the drawn outline
3. **Never re-draw letters** — the user's handwriting is the source of truth
4. **Keep processing in memory** — no disk writes, no temp files
5. **Keep the private engine server-free** — it must never contact a server
6. **Preserve the fallback** — the app must work without a backend
7. **Keep exports resolution-independent** — 4x should be re-processed, not upscaled
8. **Preserve readable 422 errors** — never return a stack trace
9. **Add tests for any pipeline change** — the engine has a pytest suite
10. Submit a Pull Request

### Guidelines

- **Never claim AI where filters are running** — be honest about the pipeline
- **Never upload images to a third party** — only the configured backend
- **Never break the `Cache-Control: no-store` guarantee**
- **Never write temp files** — processing is in-memory by design
- **Never present a stub as a feature**

---

## 📜 License

MIT — see [LICENSE](LICENSE) for details.

---

## 🙏 Acknowledgments

- **OpenCV** — for the image processing that makes strokes clean
- **NumPy** — for the frequency-domain math behind stroke smoothing
- **FastAPI** — for a backend that stays out of the way
- **Every person who's ever wanted their signature to look as confident as they feel** — this one's for you

---

<div align="center">

### ✍️ DRAW. BEAUTIFY. EXPORT.

**Draw your signature. Get a cleaner version — still yours.**

**Never re-drawn. Never invented. Every pixel from your outline.**

<br>

> 🔒 **Processed in memory. Nothing saved to disk. Nothing stored anywhere.**

<br>

⭐ If SignPerfect cleaned up your signature, consider giving it a star.

<br>

[⬆ Back to Top](#️-signperfect-ai--automatic-signature-beautifier)

</div>

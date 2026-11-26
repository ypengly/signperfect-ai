"""PNG / SVG export: tight crop, adjustable padding, 1x/2x/4x, transparent or white."""
from __future__ import annotations

import io

import numpy as np
from PIL import Image

from .image_processing import Settings, beautify, vectorize

BASE_SIZE = 1000  # 1x = the signature is 1000 px on its longest side
SVG_WORK_SIZE = 1500


def trim_and_pad(rgba: np.ndarray, padding: int, background: str = "transparent") -> np.ndarray:
    """Crop away empty margins, add ``padding`` px, optionally flatten onto white."""
    ys, xs = np.where(rgba[..., 3] > 6)
    if len(xs) == 0:
        raise ValueError("Empty image")
    rgba = rgba[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    p = max(0, int(padding))
    ink_rgb = rgba[np.unravel_index(rgba[..., 3].argmax(), rgba.shape[:2])][:3]
    if p:
        rgba = np.pad(rgba, ((p, p), (p, p), (0, 0)))
    if background == "white":
        a = rgba[..., 3:4].astype(np.float32) / 255.0
        rgb = rgba[..., :3].astype(np.float32) * a + 255.0 * (1.0 - a)
        out = np.empty_like(rgba)
        out[..., :3] = np.round(rgb).astype(np.uint8)
        out[..., 3] = 255
        return out
    rgba = rgba.copy()
    rgba[rgba[..., 3] == 0, :3] = ink_rgb  # clean edges when the PNG is resized later
    return rgba


def encode_png(rgba: np.ndarray, dpi: int = 144) -> bytes:
    buf = io.BytesIO()
    Image.fromarray(rgba, "RGBA").save(buf, format="PNG", dpi=(dpi, dpi), compress_level=6)
    return buf.getvalue()


def export_png(
    bgra: np.ndarray, settings: Settings, *, background: str = "transparent", scale: int = 2, padding: int = 24
) -> bytes:
    rgba, _ = beautify(bgra, settings, ink_long_side=BASE_SIZE * scale, crop_to_ink=True)
    return encode_png(trim_and_pad(rgba, padding * scale, background), dpi=72 * scale)


def export_svg(
    bgra: np.ndarray, settings: Settings, *, background: str = "transparent", scale: int = 2, padding: int = 24
) -> str:
    rgba, _ = beautify(bgra, settings, ink_long_side=SVG_WORK_SIZE, crop_to_ink=True)
    paths, (x0, y0, x1, y1) = vectorize(rgba)
    k = BASE_SIZE * scale / SVG_WORK_SIZE  # output px per working unit
    pad = padding * scale / k
    vx, vy = x0 - pad, y0 - pad
    vw, vh = (x1 - x0) + 2 * pad, (y1 - y0) + 2 * pad
    r, g, b = (int(v) for v in rgba[np.unravel_index(rgba[..., 3].argmax(), rgba.shape[:2])][:3])
    bg = f'<rect x="{vx:.2f}" y="{vy:.2f}" width="{vw:.2f}" height="{vh:.2f}" fill="#fff"/>' if background == "white" else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{vw * k:.0f}" height="{vh * k:.0f}" '
        f'viewBox="{vx:.2f} {vy:.2f} {vw:.2f} {vh:.2f}">{bg}'
        f'<path fill="#{r:02x}{g:02x}{b:02x}" fill-rule="evenodd" d="{"".join(paths)}"/></svg>'
    )

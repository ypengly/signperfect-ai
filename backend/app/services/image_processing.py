"""Signature beautification engine.

Pipeline (entirely in memory - nothing is ever written to disk):

 A. Background removal  - ink map from the alpha channel or luminance contrast
 B. Noise removal       - drop specks, fill pin-holes (connected components)
 C. Stroke smoothing    - ink outlines are traced and low-pass filtered (no shrink)
 D. Stroke enhancement  - optional uniform weight change, sub-pixel anti-aliased
                          rendering on a 2x supersampled canvas
 E. Image enhancement   - edge crispness curve, ink darkness, transparent RGBA

The signature is never re-drawn or re-generated: every output pixel comes from
the outline of what the user drew, only cleaned up.
"""
from __future__ import annotations

import math
import time
from dataclasses import dataclass, field

import cv2
import numpy as np

from .stroke_smoothing import bezier_path, decimate_closed, smooth_contour

MAX_INPUT_PIXELS = 40_000_000
MAX_WORK_PIXELS = 16_000_000
SUPERSAMPLE_LIMIT = 9_000_000


class InvalidImageError(ValueError):
    """The uploaded bytes are not a usable image."""


class EmptySignatureError(ValueError):
    """The image contains no (or almost no) ink."""


@dataclass(frozen=True)
class Settings:
    smoothness: float = 55
    thickness: float = 50  # 50 = keep the original stroke weight
    edge_refinement: float = 65
    noise_removal: float = 35
    ink_darkness: float = 90


PRESETS: dict[str, Settings] = {
    "natural": Settings(smoothness=25, thickness=50, edge_refinement=40, noise_removal=15, ink_darkness=85),
    "professional": Settings(smoothness=55, thickness=50, edge_refinement=65, noise_removal=35, ink_darkness=90),
    "elegant": Settings(smoothness=78, thickness=44, edge_refinement=85, noise_removal=45, ink_darkness=95),
}


@dataclass
class Stats:
    specks_removed: int = 0
    contours: int = 0
    mean_stroke_width: float = 0.0
    scale: float = 1.0
    elapsed_ms: int = 0
    notes: list[str] = field(default_factory=list)


# --------------------------------------------------------------------------- #
# decoding / ink extraction
# --------------------------------------------------------------------------- #
def decode_image(data: bytes) -> np.ndarray:
    """Decode PNG/JPEG/WebP bytes to an 8-bit BGRA array."""
    if not data:
        raise InvalidImageError("The image is empty.")
    arr = np.frombuffer(data, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_UNCHANGED)
    if img is None:
        raise InvalidImageError("The file is not a readable image (use PNG, JPEG or WebP).")
    if img.dtype == np.uint16:
        img = (img // 257).astype(np.uint8)
    elif img.dtype != np.uint8:
        img = cv2.normalize(img, None, 0, 255, cv2.NORM_MINMAX).astype(np.uint8)
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGRA)
    elif img.shape[2] == 3:
        img = cv2.cvtColor(img, cv2.COLOR_BGR2BGRA)
    elif img.shape[2] != 4:
        raise InvalidImageError("Unsupported number of image channels.")
    h, w = img.shape[:2]
    if h < 8 or w < 8:
        raise InvalidImageError("The image is too small.")
    if h * w > MAX_INPUT_PIXELS:
        raise InvalidImageError("The image is too large (max 40 megapixels).")
    return img


def extract_ink(bgra: np.ndarray) -> np.ndarray:
    """Step A - background removal: float32 ink map in [0, 1]."""
    alpha = bgra[..., 3].astype(np.float32) / 255.0
    if float(alpha.min()) < 0.9:  # transparent canvas: ink == alpha
        return alpha
    gray = cv2.cvtColor(bgra[..., :3], cv2.COLOR_BGR2GRAY).astype(np.float32)
    border = np.concatenate([gray[0], gray[-1], gray[:, 0], gray[:, -1]])
    bg = float(np.median(border))
    if bg >= 110:  # dark ink on light paper
        span = bg - float(np.percentile(gray, 0.3))
        if span < 25:
            return np.zeros_like(gray)
        return np.clip((bg - gray) / span, 0.0, 1.0)
    span = float(np.percentile(gray, 99.7)) - bg  # light ink on a dark background
    if span < 25:
        return np.zeros_like(gray)
    return np.clip((gray - bg) / span, 0.0, 1.0)


# --------------------------------------------------------------------------- #
# step B - noise removal
# --------------------------------------------------------------------------- #
def remove_noise(mask: np.ndarray, amount: float, u: float) -> tuple[np.ndarray, int]:
    """Remove tiny accidental marks and fill pin-holes.

    ``u`` is the number of pixels per 1/1000 of the long side (resolution independent).
    """
    if amount <= 0:
        return mask, 0
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    if n <= 1:
        return mask, 0
    areas = stats[1:, cv2.CC_STAT_AREA].astype(np.float64)
    frac = amount / 100.0
    # Deliberately small: legitimate i-dots and full stops must survive.
    thresh = max(frac * 0.0012 * areas.sum(), frac * 10.0 * u * u)
    drop = areas < thresh
    drop[int(areas.argmax())] = False
    out = np.concatenate([[False], ~drop])[labels]
    # fill pin-holes inside the ink
    inv = (~out).astype(np.uint8)
    _, lab2, st2, _ = cv2.connectedComponentsWithStats(inv, connectivity=4)
    small = st2[:, cv2.CC_STAT_AREA] < max(frac * 6.0 * u * u, 1.0)
    small[0] = False
    small[lab2[0, 0]] = False  # the outside background (image is zero-padded)
    out = out | small[lab2]
    return out, int(drop.sum())


# --------------------------------------------------------------------------- #
# core pipeline
# --------------------------------------------------------------------------- #
def _contour_depths(hierarchy: np.ndarray) -> list[int]:
    parents = hierarchy[0][:, 3]
    depths = []
    for i in range(len(parents)):
        d, p = 0, int(parents[i])
        while p != -1:
            d += 1
            p = int(parents[p])
        depths.append(d)
    return depths


def _fixed(pts: np.ndarray, ss: int) -> np.ndarray:
    """float px (pixel-centre convention) -> OpenCV 4-bit fixed point on the SS grid."""
    return np.round((pts * ss + (ss - 1) / 2.0) * 16.0).astype(np.int32).reshape(-1, 1, 2)


def beautify(
    bgra: np.ndarray,
    settings: Settings,
    *,
    long_side: int | None = 1600,
    ink_long_side: int | None = None,
    crop_to_ink: bool = False,
) -> tuple[np.ndarray, Stats]:
    """Beautify a signature. Returns (RGBA uint8 array, stats).

    long_side      output frame's longest side in px (preview use).
    ink_long_side  alternatively: make the signature itself this long (export use).
    crop_to_ink    crop the frame to the signature plus a small margin.
    Without crop_to_ink the output has exactly the framing of the input.
    """
    t0 = time.perf_counter()
    ink = extract_ink(bgra)
    h0, w0 = ink.shape
    strong = ink >= 0.5
    if strong.sum() < 20:
        raise EmptySignatureError("No signature found - draw something first.")

    ys, xs = np.where(strong)
    bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    if crop_to_ink:
        m = int(max(4, 0.04 * max(bx1 - bx0, by1 - by0)))
        ink = ink[max(0, by0 - m) : min(h0, by1 + m), max(0, bx0 - m) : min(w0, bx1 + m)]
    h, w = ink.shape

    if ink_long_side:
        scale = ink_long_side / max(bx1 - bx0, by1 - by0, 1)
    else:
        scale = (long_side or 1600) / max(h, w)
    scale = min(scale, 8.0)
    while (h * scale) * (w * scale) > MAX_WORK_PIXELS:
        scale *= 0.92
    nw, nh = max(8, int(round(w * scale))), max(8, int(round(h * scale)))
    ink = cv2.resize(ink, (nw, nh), interpolation=cv2.INTER_CUBIC if scale > 1 else cv2.INTER_AREA)
    ink = np.clip(ink, 0.0, 1.0)
    u = max(nw, nh) / 1000.0
    pad = int(round(24 * u))
    ink = np.pad(ink, pad)
    H, W = ink.shape

    # B. noise
    mask, removed = remove_noise(ink >= 0.5, settings.noise_removal, u)
    stats = Stats(specks_removed=removed, scale=float(scale))

    # C. outlines
    contours, hierarchy = cv2.findContours(mask.astype(np.uint8) * 255, cv2.RETR_TREE, cv2.CHAIN_APPROX_NONE)
    stats.contours = len(contours)
    if not contours or hierarchy is None:
        raise EmptySignatureError("No signature found - draw something first.")
    depths = _contour_depths(hierarchy)

    area = float(mask.sum())
    perim = sum(cv2.arcLength(c, True) for c in contours)
    mean_w = 2.0 * area / max(perim, 1.0)
    stats.mean_stroke_width = mean_w / scale

    wavelength = (4.0 + 26.0 * settings.smoothness / 100.0 + 4.0 * settings.edge_refinement / 100.0) * u
    smooth = [smooth_contour(c.reshape(-1, 2).astype(np.float64), wavelength) for c in contours]

    # D. render on a supersampled canvas (sub-pixel anti-aliasing)
    ss = 2 if H * W <= SUPERSAMPLE_LIMIT else 1
    canvas = np.zeros((H * ss, W * ss), np.uint8)
    order = sorted(range(len(smooth)), key=lambda i: depths[i])
    for i in order:
        if len(smooth[i]) >= 3:
            cv2.fillPoly(
                canvas, [_fixed(smooth[i], ss)], 255 if depths[i] % 2 == 0 else 0, lineType=cv2.LINE_AA, shift=4
            )

    # Contour points sit on boundary-pixel centres, so +0.5 px restores the true edge.
    # The thickness slider adds/removes up to 40 % of the stroke width per side.
    delta = (settings.thickness - 50.0) / 50.0 * 0.4 * mean_w + 0.5
    if abs(delta) > 0.05:
        band = max(1, int(round(2.0 * abs(delta) * ss)))
        colour = 255 if delta > 0 else 0
        for i in order:
            if len(smooth[i]) >= 3:
                cv2.polylines(
                    canvas, [_fixed(smooth[i], ss)], True, colour, thickness=band, lineType=cv2.LINE_AA, shift=4
                )

    alpha = cv2.resize(canvas, (W, H), interpolation=cv2.INTER_AREA) if ss > 1 else canvas
    a = alpha.astype(np.float32) / 255.0

    # E. edge crispness + ink colour
    gain = 1.0 + 1.5 * settings.edge_refinement / 100.0
    a = np.clip((a - 0.5) * gain + 0.5, 0.0, 1.0)
    d = settings.ink_darkness / 100.0
    a *= 0.75 + 0.25 * d
    grey = int(round(110 * (1.0 - d)))

    rgba = np.empty((H, W, 4), np.uint8)
    rgba[..., :3] = grey
    rgba[..., 3] = np.round(a * 255).astype(np.uint8)
    rgba = rgba[pad : H - pad, pad : W - pad]
    stats.elapsed_ms = int((time.perf_counter() - t0) * 1000)
    return np.ascontiguousarray(rgba), stats


# --------------------------------------------------------------------------- #
# vectorisation (SVG)
# --------------------------------------------------------------------------- #
def vectorize(rgba: np.ndarray) -> tuple[list[str], tuple[float, float, float, float]]:
    """Trace the alpha channel into smooth Bezier outlines.

    Returns (path_data_list, (min_x, min_y, max_x, max_y)).
    """
    alpha = np.pad(rgba[..., 3], 2)
    mask = (alpha >= 128).astype(np.uint8) * 255
    contours, _ = cv2.findContours(mask, cv2.RETR_TREE, cv2.CHAIN_APPROX_NONE)
    paths: list[str] = []
    mins = np.array([math.inf, math.inf])
    maxs = np.array([-math.inf, -math.inf])
    scale = max(alpha.shape) / 1000.0
    for c in contours:
        if len(c) < 8 or cv2.contourArea(c) < 1.5 * scale * scale:
            continue
        pts = c.reshape(-1, 2).astype(np.float64) - 2.0  # remove padding
        pts = smooth_contour(pts, 5.0 * scale)
        pts = decimate_closed(pts, max(1.5, 1.8 * scale))
        d = bezier_path(pts)
        if d:
            paths.append(d)
            mins = np.minimum(mins, pts.min(axis=0))
            maxs = np.maximum(maxs, pts.max(axis=0))
    if not paths:
        raise EmptySignatureError("Nothing to vectorise.")
    return paths, (float(mins[0]), float(mins[1]), float(maxs[0]), float(maxs[1]))

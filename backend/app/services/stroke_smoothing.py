"""Curve-smoothing helpers used by the beautification engine.

Signatures are processed as closed *contours* (the outline of every ink blob).
Smoothing is a frequency-domain low-pass filter applied to each contour:

* wiggles shorter than a cut-off wavelength (hand shake, pixel stair-steps)
  are removed,
* everything longer than that passes through at full strength, so large
  loops and flourishes do NOT shrink the way they do with a plain Gaussian
  blur or moving average.  That is what keeps the result recognisably the
  user's own handwriting.
"""
from __future__ import annotations

import numpy as np


def resample_closed(points: np.ndarray, step: float = 1.0) -> np.ndarray:
    """Resample a closed polyline at (roughly) uniform arc-length spacing."""
    pts = np.asarray(points, dtype=np.float64).reshape(-1, 2)
    if len(pts) < 2:
        return pts
    closed = np.vstack([pts, pts[:1]])
    seg = np.hypot(*np.diff(closed, axis=0).T)
    cum = np.concatenate([[0.0], np.cumsum(seg)])
    total = cum[-1]
    if total < 1e-6:
        return pts[:1]
    n = max(int(round(total / step)), 8)
    t = np.linspace(0.0, total, n, endpoint=False)
    return np.column_stack([np.interp(t, cum, closed[:, 0]), np.interp(t, cum, closed[:, 1])])


def lowpass_closed(points: np.ndarray, wavelength: float, min_harmonics: float = 2.5) -> np.ndarray:
    """Low-pass filter a uniformly sampled closed curve.

    ``wavelength`` is the cut-off in sample units (pixels when the curve was
    resampled with ``step=1``).  The response is a flat-top super-Gaussian
    (0.5 at the cut-off) so large shapes pass through untouched.
    ``min_harmonics`` keeps tiny contours (dots) round instead of letting
    them collapse to a point.
    """
    pts = np.asarray(points, dtype=np.float64)
    n = len(pts)
    if n < 8:
        return pts
    z = np.fft.fft(pts[:, 0] + 1j * pts[:, 1])
    k = np.abs(np.fft.fftfreq(n, d=1.0 / n))
    kc = max(n / max(wavelength, 1e-6), min_harmonics)
    response = 2.0 ** (-((k / kc) ** 4))
    out = np.fft.ifft(z * response)
    return np.column_stack([out.real, out.imag])


def smooth_contour(points: np.ndarray, wavelength: float) -> np.ndarray:
    """Resample + low-pass a closed contour. Very short contours are returned as-is."""
    pts = np.asarray(points, dtype=np.float64).reshape(-1, 2)
    if len(pts) < 6:
        return pts
    res = resample_closed(pts, 1.0)
    if len(res) < 8:
        return res
    return lowpass_closed(res, wavelength)


def decimate_closed(points: np.ndarray, step: float = 2.0) -> np.ndarray:
    """Thin out a densely sampled closed curve (compact SVG paths)."""
    pts = np.asarray(points, dtype=np.float64)
    if len(pts) < 12:
        return pts
    return resample_closed(pts, step)


def bezier_path(points: np.ndarray, precision: int = 2) -> str:
    """Closed Catmull-Rom spline -> SVG cubic-Bezier path data."""
    p = np.asarray(points, dtype=np.float64)
    n = len(p)
    if n < 3:
        return ""

    def f(v: float) -> str:
        s = f"{v:.{precision}f}"
        return s.rstrip("0").rstrip(".") if "." in s else s

    parts = [f"M{f(p[0, 0])} {f(p[0, 1])}"]
    for i in range(n):
        p0, p1, p2, p3 = p[(i - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]
        c1 = p1 + (p2 - p0) / 6.0
        c2 = p2 - (p3 - p1) / 6.0
        parts.append(f"C{f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p2[0])} {f(p2[1])}")
    parts.append("Z")
    return "".join(parts)

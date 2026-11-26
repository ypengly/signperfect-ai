"""Engine tests: run with `pytest tests` from the project root."""
import io

import cv2
import numpy as np
import pytest
from PIL import Image

from app.services import export_service
from app.services.image_processing import (
    PRESETS,
    EmptySignatureError,
    InvalidImageError,
    Settings,
    beautify,
    decode_image,
    vectorize,
)
from app.services.stroke_smoothing import bezier_path, lowpass_closed, resample_closed


def make_signature(width=900, height=360, shaky=True, specks=True, seed=3) -> np.ndarray:
    """Synthetic signature: wavy line + a loop + an i-dot, drawn with hand shake. BGRA, transparent."""
    rng = np.random.default_rng(seed)
    img = np.zeros((height, width, 4), np.uint8)
    t = np.linspace(0, 1, 400)
    x = 60 + t * (width - 120)
    y = height / 2 + 70 * np.sin(t * 9) * (1 - 0.4 * t)
    if shaky:
        x = x + rng.normal(0, 1.4, t.size)
        y = y + rng.normal(0, 1.4, t.size)
    pts = np.column_stack([x, y]).astype(np.int32).reshape(-1, 1, 2)
    cv2.polylines(img, [pts], False, (0, 0, 0, 255), 6, cv2.LINE_AA)
    cv2.circle(img, (width - 90, 80), 7, (0, 0, 0, 255), -1, cv2.LINE_AA)  # i-dot
    if specks:
        for _ in range(12):
            cv2.circle(img, (int(rng.integers(20, width - 20)), int(rng.integers(300, 350))), 1, (0, 0, 0, 255), -1)
    return img


def png_bytes(bgra: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", bgra)
    assert ok
    return buf.tobytes()


def edge_roughness(alpha: np.ndarray) -> float:
    """Perimeter / area ratio of the thresholded mask: jagged edges => larger."""
    m = (alpha >= 128).astype(np.uint8)
    cs, _ = cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    return sum(len(c) for c in cs) / max(m.sum(), 1)


def test_output_is_transparent_and_keeps_framing():
    src = make_signature()
    rgba, stats = beautify(src, PRESETS["professional"], long_side=1200)
    assert rgba.shape[2] == 4
    assert abs(rgba.shape[1] / rgba.shape[0] - src.shape[1] / src.shape[0]) < 0.01
    assert rgba[..., 3].min() == 0 and rgba[..., 3].max() > 200
    assert rgba[0, 0, 3] == 0  # corners are really transparent


def test_noise_is_removed_but_i_dot_survives():
    src = make_signature()
    rgba, stats = beautify(src, Settings(noise_removal=60), long_side=900)
    assert stats.specks_removed >= 8
    s = rgba.shape[1] / src.shape[1]
    dot = rgba[int(80 * s) - 4 : int(80 * s) + 4, int((900 - 90) * s) - 4 : int((900 - 90) * s) + 4, 3]
    assert dot.max() > 200


def test_edges_become_smoother():
    src = make_signature()
    raw = cv2.resize(src[..., 3], None, fx=1.3, fy=1.3, interpolation=cv2.INTER_CUBIC)
    rgba, _ = beautify(src, PRESETS["professional"], long_side=raw.shape[1])
    assert edge_roughness(rgba[..., 3]) < edge_roughness(raw) * 0.97


def test_stroke_weight_is_preserved_by_default():
    src = make_signature(shaky=False, specks=False)
    rgba, _ = beautify(src, Settings(thickness=50), long_side=src.shape[1])
    before = (src[..., 3] >= 128).sum()
    after = (rgba[..., 3] >= 128).sum()
    assert 0.85 < after / before < 1.15


def test_thickness_slider_changes_weight_monotonically():
    src = make_signature(shaky=False, specks=False)
    areas = [
        (beautify(src, Settings(thickness=t), long_side=900)[0][..., 3] >= 128).sum() for t in (10, 50, 90)
    ]
    assert areas[0] < areas[1] < areas[2]


def test_ink_darkness_changes_colour():
    src = make_signature()
    light, _ = beautify(src, Settings(ink_darkness=10), long_side=600)
    dark, _ = beautify(src, Settings(ink_darkness=100), long_side=600)
    assert light[..., :3].max() > 60 and dark[..., :3].max() == 0


def test_white_background_jpeg_style_input():
    src = make_signature()
    white = np.full(src.shape, 255, np.uint8)
    a = src[..., 3:4] / 255.0
    white[..., :3] = (255 * (1 - a)).astype(np.uint8)  # black ink on white, no alpha
    rgba, _ = beautify(decode_image(png_bytes(white)), PRESETS["natural"], long_side=900)
    assert rgba[..., 3].max() > 200 and rgba[0, 0, 3] == 0


def test_invalid_and_empty_inputs():
    with pytest.raises(InvalidImageError):
        decode_image(b"definitely not an image")
    with pytest.raises(InvalidImageError):
        decode_image(b"")
    blank = np.zeros((200, 300, 4), np.uint8)
    with pytest.raises(EmptySignatureError):
        beautify(blank, PRESETS["professional"])


def test_export_png_transparent_cropped_padded_scaled():
    src = make_signature()
    data = export_service.export_png(src, PRESETS["professional"], scale=1, padding=20)
    img = Image.open(io.BytesIO(data))
    assert img.mode == "RGBA"
    arr = np.array(img)
    assert arr[0, 0, 3] == 0  # transparent
    ys, xs = np.where(arr[..., 3] > 6)
    assert 18 <= xs.min() <= 22 and 18 <= ys.min() <= 22  # padding ~20 px
    assert abs(max(arr.shape[:2]) - (1000 + 40)) < 40  # 1x -> ~1000 px signature + padding
    big = Image.open(io.BytesIO(export_service.export_png(src, PRESETS["natural"], scale=2, padding=20)))
    assert max(big.size) > max(img.size) * 1.8
    assert abs(big.size[0] / big.size[1] - img.size[0] / img.size[1]) < 0.05  # aspect preserved


def test_export_white_background_is_opaque():
    src = make_signature()
    img = np.array(Image.open(io.BytesIO(export_service.export_png(src, PRESETS["natural"], background="white", scale=1))))
    assert img[..., 3].min() == 255 and tuple(img[0, 0, :3]) == (255, 255, 255)


def test_svg_export_is_valid_vector():
    src = make_signature()
    svg = export_service.export_svg(src, PRESETS["professional"], scale=2, padding=10)
    assert svg.startswith("<svg") and "<path" in svg and "viewBox" in svg and "C" in svg
    import xml.dom.minidom as minidom

    minidom.parseString(svg)  # well-formed XML


def test_vectorize_returns_bounds():
    rgba, _ = beautify(make_signature(), PRESETS["professional"], long_side=800)
    paths, (x0, y0, x1, y1) = vectorize(rgba)
    assert paths and x1 > x0 and y1 > y0


def test_lowpass_does_not_shrink_large_circle_but_removes_jitter():
    th = np.linspace(0, 2 * np.pi, 400, endpoint=False)
    rng = np.random.default_rng(0)
    clean = np.column_stack([50 * np.cos(th), 50 * np.sin(th)])
    noisy = clean + rng.normal(0, 1.0, clean.shape)
    out = lowpass_closed(resample_closed(noisy, 0.8), wavelength=20)
    radii = np.hypot(out[:, 0], out[:, 1])
    assert abs(radii.mean() - 50) < 0.6  # no shrinkage
    assert radii.std() < np.hypot(noisy[:, 0], noisy[:, 1]).std() * 0.5  # jitter reduced


def test_bezier_path_format():
    d = bezier_path(np.array([[0, 0], [10, 0], [10, 10], [0, 10]], float))
    assert d.startswith("M0 0") and d.endswith("Z") and d.count("C") == 4

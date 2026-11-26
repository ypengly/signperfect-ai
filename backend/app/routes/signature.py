from __future__ import annotations

import base64
import binascii
import re

import numpy as np
from fastapi import APIRouter, HTTPException, Response

from ..schemas.signature import BeautifyRequest, BeautifyResponse, BeautifySettings, ExportRequest, PresetInfo
from ..services import export_service
from ..services.image_processing import (
    PRESETS,
    EmptySignatureError,
    InvalidImageError,
    beautify,
    decode_image,
)

router = APIRouter(prefix="/api/signature", tags=["signature"])

MAX_BASE64_CHARS = 20_000_000
PREVIEW_LONG_SIDE = 1600

PRESET_TEXT = {
    "natural": ("Natural", "Minimal correction - keeps the original look."),
    "professional": ("Professional", "Clean, smooth, balanced handwriting."),
    "elegant": ("Elegant", "Refined curves and polished strokes."),
}


def _load_image(data_url: str) -> np.ndarray:
    m = re.match(r"^data:[^;,]+;base64,", data_url)
    payload = data_url[m.end() :] if m else data_url
    if len(payload) > MAX_BASE64_CHARS:
        raise HTTPException(413, "The image is too large.")
    try:
        raw = base64.b64decode(payload, validate=False)
    except (binascii.Error, ValueError):
        raise HTTPException(422, "The image data is not valid base64.")
    try:
        return decode_image(raw)
    except InvalidImageError as exc:
        raise HTTPException(422, str(exc))


@router.get("/presets", response_model=list[PresetInfo])
def presets() -> list[PresetInfo]:
    return [
        PresetInfo(
            id=key,
            label=PRESET_TEXT[key][0],
            description=PRESET_TEXT[key][1],
            settings=BeautifySettings(preset=key, **vars(s)),
        )
        for key, s in PRESETS.items()
    ]


# Plain `def` endpoints: FastAPI runs them in a worker thread, so the CPU-bound
# processing never blocks the event loop.
@router.post("/beautify", response_model=BeautifyResponse)
def beautify_signature(req: BeautifyRequest) -> BeautifyResponse:
    bgra = _load_image(req.image)
    try:
        rgba, stats = beautify(bgra, req.settings.to_engine(), long_side=PREVIEW_LONG_SIDE)
    except EmptySignatureError as exc:
        raise HTTPException(422, str(exc))
    png = export_service.encode_png(rgba, dpi=144)
    return BeautifyResponse(
        image="data:image/png;base64," + base64.b64encode(png).decode("ascii"),
        width=rgba.shape[1],
        height=rgba.shape[0],
        processing_ms=stats.elapsed_ms,
        specks_removed=stats.specks_removed,
    )


@router.post("/export")
def export_signature(req: ExportRequest) -> Response:
    bgra = _load_image(req.image)
    name = re.sub(r"[^A-Za-z0-9._-]+", "-", req.filename).strip("-.") or "my-signature"
    settings = req.settings.to_engine()
    try:
        if req.format == "svg":
            svg = export_service.export_svg(
                bgra, settings, background=req.background, scale=req.scale, padding=req.padding
            )
            body, media, ext = svg.encode("utf-8"), "image/svg+xml", "svg"
        else:
            body = export_service.export_png(
                bgra, settings, background=req.background, scale=req.scale, padding=req.padding
            )
            media, ext = "image/png", "png"
    except EmptySignatureError as exc:
        raise HTTPException(422, str(exc))
    return Response(content=body, media_type=media, headers={"Content-Disposition": f'attachment; filename="{name}.{ext}"'})

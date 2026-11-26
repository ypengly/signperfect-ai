"""API tests (need fastapi + httpx installed)."""
import base64

import pytest

pytest.importorskip("fastapi")
pytest.importorskip("httpx")
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from test_engine import make_signature, png_bytes  # noqa: E402

client = TestClient(app)


def data_url() -> str:
    return "data:image/png;base64," + base64.b64encode(png_bytes(make_signature())).decode()


def test_health_and_presets():
    assert client.get("/api/health").json() == {"status": "ok"}
    presets = client.get("/api/signature/presets").json()
    assert [p["id"] for p in presets] == ["natural", "professional", "elegant"]


def test_beautify_roundtrip_and_no_store_header():
    r = client.post("/api/signature/beautify", json={"image": data_url()})
    assert r.status_code == 200
    body = r.json()
    assert body["image"].startswith("data:image/png;base64,") and body["width"] > 0
    assert r.headers["cache-control"] == "no-store"


def test_invalid_image_is_422():
    r = client.post("/api/signature/beautify", json={"image": "data:image/png;base64,AAAA"})
    assert r.status_code == 422 and "detail" in r.json()


def test_slider_out_of_range_is_422():
    r = client.post("/api/signature/beautify", json={"image": data_url(), "settings": {"smoothness": 500}})
    assert r.status_code == 422


def test_export_png_and_svg():
    png = client.post("/api/signature/export", json={"image": data_url(), "scale": 1, "format": "png"})
    assert png.status_code == 200 and png.headers["content-type"] == "image/png"
    assert 'filename="my-signature.png"' in png.headers["content-disposition"]
    svg = client.post("/api/signature/export", json={"image": data_url(), "format": "svg", "filename": "a b/c"})
    assert svg.status_code == 200 and svg.text.startswith("<svg")
    assert 'filename="a-b-c.svg"' in svg.headers["content-disposition"]

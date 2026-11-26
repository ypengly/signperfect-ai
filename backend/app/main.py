"""SignPerfect AI - FastAPI application.

Privacy: images are processed in memory and discarded when the request ends.
Nothing is written to disk, logged or stored, and responses are never cached.
"""
from __future__ import annotations

import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .routes import signature

app = FastAPI(title="SignPerfect AI", version="1.0.0")

origins = os.getenv("SIGNPERFECT_CORS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


@app.middleware("http")
async def no_store(request: Request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


app.include_router(signature.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# Optional: serve the production frontend build (npm run build) from the same process.
_dist = Path(os.getenv("SIGNPERFECT_DIST", Path(__file__).resolve().parents[2] / "frontend" / "dist"))
if _dist.is_dir():
    app.mount("/", StaticFiles(directory=_dist, html=True), name="frontend")

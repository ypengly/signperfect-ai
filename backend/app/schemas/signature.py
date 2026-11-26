from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from ..services.image_processing import Settings

Preset = Literal["natural", "professional", "elegant", "custom"]


class BeautifySettings(BaseModel):
    preset: Preset = "professional"
    smoothness: int = Field(55, ge=0, le=100)
    thickness: int = Field(50, ge=0, le=100, description="50 keeps the original stroke weight")
    edge_refinement: int = Field(65, ge=0, le=100)
    noise_removal: int = Field(35, ge=0, le=100)
    ink_darkness: int = Field(90, ge=0, le=100)

    def to_engine(self) -> Settings:
        return Settings(
            smoothness=self.smoothness,
            thickness=self.thickness,
            edge_refinement=self.edge_refinement,
            noise_removal=self.noise_removal,
            ink_darkness=self.ink_darkness,
        )


class BeautifyRequest(BaseModel):
    image: str = Field(..., description="PNG/JPEG/WebP as a data URL or raw base64")
    settings: BeautifySettings = Field(default_factory=BeautifySettings)


class BeautifyResponse(BaseModel):
    image: str = Field(..., description="Transparent PNG data URL with the same framing as the input")
    width: int
    height: int
    processing_ms: int
    specks_removed: int


class ExportRequest(BeautifyRequest):
    format: Literal["png", "svg"] = "png"
    background: Literal["transparent", "white"] = "transparent"
    scale: Literal[1, 2, 4] = 2
    padding: int = Field(24, ge=0, le=200, description="px at 1x")
    filename: str = "my-signature"


class PresetInfo(BaseModel):
    id: str
    label: str
    description: str
    settings: BeautifySettings

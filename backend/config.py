"""Application configuration loaded from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    db_path: Path
    cors_origins: list[str]
    cache_ttl_seconds: int
    static_dir: Path


def get_settings() -> Settings:
    raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:8000")
    origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
    return Settings(
        db_path=Path(os.getenv("DB_PATH", "data/sales.db")),
        cors_origins=origins or ["*"],
        cache_ttl_seconds=int(os.getenv("CACHE_TTL_SECONDS", "300")),
        static_dir=Path(os.getenv("STATIC_DIR", "frontend/dist")),
    )

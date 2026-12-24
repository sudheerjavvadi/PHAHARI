"""Typed settings for PRAHARI M5 Core Backend."""

from __future__ import annotations

from dataclasses import dataclass, field
import os
from pathlib import Path
from typing import Literal

CORE_ROOT = Path(__file__).resolve().parent.parent.parent
REPO_BACKEND_ROOT = CORE_ROOT.parent
CONTRACTS_DIR = REPO_BACKEND_ROOT / "contracts" / "m5" / "v1"
M4_ENGINE_DIR = REPO_BACKEND_ROOT / "detection-engine"


@dataclass(frozen=True)
class Settings:
    env: Literal["demo", "supabase"] = "demo"
    host: str = "127.0.0.1"
    port: int = 8000
    detector_mode: Literal["demo", "cybercore_m4"] = "cybercore_m4"
    sync_enabled: bool = False  # Sync off by default; explicit opt-in required
    sqlite_path: Path = field(default_factory=lambda: CORE_ROOT / ".local_demo.sqlite3")
    max_body_bytes: int = 65_536
    rate_limit_per_min: int = 120
    supabase_url: str | None = None
    supabase_publishable_key: str | None = None
    supabase_jwt_issuer: str | None = None
    supabase_jwt_audience: str = "authenticated"
    m4_engine_dir: Path = M4_ENGINE_DIR
    contracts_dir: Path = CONTRACTS_DIR

    def validate_startup(self) -> None:
        if self.env == "demo" and (self.supabase_url or self.supabase_publishable_key):
            raise RuntimeError("Startup refused: demo mode must not mix with hosted Supabase configuration.")
        if self.env == "supabase" and (not self.supabase_url or not self.supabase_publishable_key or not self.supabase_jwt_issuer):
            raise RuntimeError("Startup refused: supabase mode requires SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_JWT_ISSUER.")

    @classmethod
    def from_env(cls) -> Settings:
        env_val = os.getenv("PRAHARI_ENV", "demo")
        det_val = os.getenv("PRAHARI_DETECTOR_MODE", "cybercore_m4")
        sync_val = os.getenv("PRAHARI_SYNC_ENABLED", "false").lower() in ("1", "true", "yes")
        sqlite_raw = os.getenv("PRAHARI_SQLITE_PATH")
        return cls(
            env=env_val,  # type: ignore[arg-type]
            host=os.getenv("PRAHARI_HOST", "127.0.0.1"),
            port=int(os.getenv("PRAHARI_PORT", "8000")),
            detector_mode=det_val,  # type: ignore[arg-type]
            sync_enabled=sync_val,
            sqlite_path=Path(sqlite_raw) if sqlite_raw else CORE_ROOT / ".local_demo.sqlite3",
            max_body_bytes=int(os.getenv("PRAHARI_MAX_BODY_BYTES", "65536")),
            rate_limit_per_min=int(os.getenv("PRAHARI_RATE_LIMIT_PER_MIN", "120")),
            supabase_url=os.getenv("SUPABASE_URL") or None,
            supabase_publishable_key=os.getenv("SUPABASE_PUBLISHABLE_KEY") or None,
            supabase_jwt_issuer=os.getenv("SUPABASE_JWT_ISSUER") or None,
            supabase_jwt_audience=os.getenv("SUPABASE_JWT_AUDIENCE", "authenticated"),
        )

"""FastAPI application factory for PRAHARI M5 Core Backend."""

from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError

from prahari_api.auth import AuthVerifier, DemoAuthVerifier
from prahari_api.detector import CyberCoreM4Adapter, DemoDetectorAdapter
from prahari_api.routes import _ApiError, router
from prahari_api.security import SecurityGuardMiddleware, SlidingWindowRateLimiter, redacted_error
from prahari_api.settings import Settings
from prahari_api.storage import SQLiteSyncStore


def create_app(
    settings: Settings | None = None,
    auth_verifier: AuthVerifier | None = None,
) -> FastAPI:
    cfg = settings or Settings.from_env()
    cfg.validate_startup()

    app = FastAPI(
        title="PRAHARI M5 Core Backend",
        version="0.1.0",
        docs_url="/docs",
        redoc_url=None,
    )

    demo_detector = DemoDetectorAdapter(cfg.contracts_dir)
    m4_detector = CyberCoreM4Adapter(cfg.contracts_dir, cfg.m4_engine_dir)
    active_detector = m4_detector if cfg.detector_mode == "cybercore_m4" else demo_detector

    app.state.settings = cfg
    app.state.auth_verifier = auth_verifier or DemoAuthVerifier()
    app.state.demo_detector = demo_detector
    app.state.m4_detector = m4_detector
    app.state.detector = active_detector
    app.state.store = SQLiteSyncStore(cfg.sqlite_path)

    limiter = SlidingWindowRateLimiter(cfg.rate_limit_per_min)
    app.add_middleware(SecurityGuardMiddleware, max_body_bytes=cfg.max_body_bytes, rate_limiter=limiter)

    @app.exception_handler(RequestValidationError)
    async def _validation_exc_handler(request: Request, exc: RequestValidationError):
        _ = exc  # never echo payloads in validation errors
        req_id = getattr(request.state, "request_id", "unknown")
        return redacted_error(422, "validation_error", req_id)

    @app.exception_handler(_ApiError)
    async def _api_exc_handler(request: Request, exc: _ApiError):
        req_id = getattr(request.state, "request_id", "unknown")
        return redacted_error(exc.status_code, exc.code, req_id)

    app.include_router(router)
    return app

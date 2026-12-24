"""API routes for PRAHARI M5 Core Backend."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, Request

from prahari_api.auth import AuthenticatedCaller, AuthVerifier
from prahari_api.detector import DetectorAdapter, DetectorUnavailableError, UnknownFixtureError
from prahari_api.schemas import (
    AssessmentRequest,
    AssessmentResponse,
    CapabilitiesResponse,
    ClearSyncRequest,
    ClearSyncResponse,
    HealthResponse,
    PullChangesRequest,
    PullChangesResponse,
    PushEventRequest,
    PushEventResponse,
    PushPreferencesRequest,
    PushPreferencesResponse,
    RegisterDeviceRequest,
    RegisterDeviceResponse,
)
from prahari_api.security import redacted_error
from prahari_api.storage import ConflictError, SQLiteSyncStore

router = APIRouter()


class _ApiError(Exception):
    def __init__(self, status_code: int, code: str) -> None:
        self.status_code = status_code
        self.code = code


def _get_caller(request: Request, authorization: str | None = Header(default=None)) -> AuthenticatedCaller:
    verifier: AuthVerifier = request.app.state.auth_verifier
    caller = verifier.verify_bearer_token(authorization)
    if caller is None:
        raise _ApiError(401, "unauthorized")
    return caller


def _require_sync_enabled(request: Request) -> None:
    if not request.app.state.settings.sync_enabled:
        raise _ApiError(403, "sync_disabled")


@router.get("/healthz", response_model=HealthResponse)
def healthz() -> HealthResponse:
    return HealthResponse(status="ok")


@router.get("/readyz", response_model=HealthResponse)
def readyz(request: Request):
    detector: DetectorAdapter = request.app.state.detector
    if not detector.is_ready():
        req_id = getattr(request.state, "request_id", "unknown")
        return redacted_error(503, "detector_not_ready", req_id)
    return HealthResponse(status="ready")


@router.get("/v1/capabilities", response_model=CapabilitiesResponse)
def capabilities(request: Request) -> CapabilitiesResponse:
    settings = request.app.state.settings
    detector: DetectorAdapter = request.app.state.detector
    return CapabilitiesResponse(
        detector_mode=detector.mode,  # type: ignore[arg-type]
        sync_available=settings.sync_enabled,
    )


@router.post("/v1/assessments", response_model=AssessmentResponse)
def assess(
    body: AssessmentRequest,
    request: Request,
    caller: AuthenticatedCaller = Depends(_get_caller),
):
    _ = caller  # authenticated caller required
    detector: DetectorAdapter = request.app.state.detector
    if body.mode == "demo":
        detector = request.app.state.demo_detector
    elif body.mode == "cybercore_m4":
        detector = request.app.state.m4_detector

    try:
        return detector.assess_fixture(body.fixture_id)
    except UnknownFixtureError:
        raise _ApiError(422, "unknown_fixture_id")
    except DetectorUnavailableError:
        raise _ApiError(503, "detector_unavailable")


@router.post("/v1/sync/register", response_model=RegisterDeviceResponse)
def sync_register(
    body: RegisterDeviceRequest,
    request: Request,
    caller: AuthenticatedCaller = Depends(_get_caller),
):
    _require_sync_enabled(request)
    store: SQLiteSyncStore = request.app.state.store
    return store.register_device(caller.user_id, body)


@router.post("/v1/sync/events", response_model=PushEventResponse)
def sync_push_event(
    body: PushEventRequest,
    request: Request,
    caller: AuthenticatedCaller = Depends(_get_caller),
):
    _require_sync_enabled(request)
    if not body.sync_opted_in:
        raise _ApiError(403, "sync_opt_in_required")
    store: SQLiteSyncStore = request.app.state.store
    try:
        return store.push_event(caller.user_id, body)
    except ConflictError as exc:
        raise _ApiError(409, str(exc))


@router.post("/v1/sync/preferences", response_model=PushPreferencesResponse)
def sync_push_preferences(
    body: PushPreferencesRequest,
    request: Request,
    caller: AuthenticatedCaller = Depends(_get_caller),
):
    _require_sync_enabled(request)
    if not body.sync_opted_in:
        raise _ApiError(403, "sync_opt_in_required")
    store: SQLiteSyncStore = request.app.state.store
    try:
        return store.push_preferences(caller.user_id, body)
    except ConflictError as exc:
        raise _ApiError(409, str(exc))


@router.post("/v1/sync/pull", response_model=PullChangesResponse)
def sync_pull(
    body: PullChangesRequest,
    request: Request,
    caller: AuthenticatedCaller = Depends(_get_caller),
):
    _require_sync_enabled(request)
    store: SQLiteSyncStore = request.app.state.store
    try:
        return store.pull_changes(caller.user_id, body)
    except ConflictError as exc:
        raise _ApiError(409, str(exc))


@router.post("/v1/sync/clear", response_model=ClearSyncResponse)
def sync_clear(
    body: ClearSyncRequest,
    request: Request,
    caller: AuthenticatedCaller = Depends(_get_caller),
):
    _require_sync_enabled(request)
    _ = body.confirm_clear
    store: SQLiteSyncStore = request.app.state.store
    return store.clear_synced_demo_data(caller.user_id)

"""Strict Pydantic v2 request/response schemas for M5 v1."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

CONTRACT_VERSION = "m5.v1"

Channel = Literal["sms", "email", "call"]
RiskLevel = Literal["high", "suspicious", "low_observed_risk", "inconclusive"]
AnalysisStatus = Literal["complete", "partial", "failed", "unavailable"]
ContentAvailability = Literal["preview_only", "metadata_only", "unavailable", "restricted"]
ConsentStatus = Literal["unset", "accepted", "declined", "revoked"]
RetentionPreference = Literal["session_only", "keep_7_days", "keep_30_days"]


class HealthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["ok", "ready", "not_ready"]
    contract_version: Literal["m5.v1"] = CONTRACT_VERSION


class CapabilitiesResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    contract_version: Literal["m5.v1"] = CONTRACT_VERSION
    detector_mode: Literal["demo", "cybercore_m4"]
    sync_available: bool


class AssessmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    fixture_id: str = Field(..., pattern=r"^[a-z0-9_-]{3,64}$")
    mode: Literal["demo", "cybercore_m4"] | None = None


class FindingDTO(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str
    plugin: str
    status: Literal["ok", "skipped", "timeout", "error", "unavailable"]
    explanation: str


class AssessmentResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    contract_version: Literal["m5.v1"] = CONTRACT_VERSION
    fixture_id: str
    detector_mode: Literal["demo", "cybercore_m4"]
    id: str
    channel: Channel
    source_alias: str
    captured_at: str
    category: str
    risk: RiskLevel
    score: int | None = Field(default=None, ge=0, le=100)
    analysis_status: AnalysisStatus
    content_availability: ContentAvailability
    findings: list[FindingDTO]
    unavailable_checks: list[str]
    recommended_action: str
    rule_version: str
    model_version: str | None = None
    is_demo: bool
    privacy_redacted: Literal[True] = True


class RegisterDeviceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    device_id: str = Field(..., pattern=r"^[A-Za-z0-9_-]{3,64}$")
    platform: Literal["android", "web", "test"]
    app_version: str = Field(..., min_length=1, max_length=32)


class RegisterDeviceResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    contract_version: Literal["m5.v1"] = CONTRACT_VERSION
    device_id: str
    cursor_epoch: int


class PushEventRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    op_id: str = Field(..., pattern=r"^[A-Za-z0-9_-]{3,64}$")
    device_id: str = Field(..., pattern=r"^[A-Za-z0-9_-]{3,64}$")
    event_id: str = Field(..., pattern=r"^[A-Za-z0-9_-]{1,64}$")
    fixture_id: str = Field(..., pattern=r"^[a-z0-9_-]{3,64}$")
    deleted: bool = False
    sync_opted_in: bool = False


class PushEventResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    contract_version: Literal["m5.v1"] = CONTRACT_VERSION
    op_id: str
    seq: int
    cursor_epoch: int
    replayed: bool


class ChannelPausedMap(BaseModel):
    model_config = ConfigDict(extra="forbid")
    sms: bool
    email: bool
    call: bool


class PushPreferencesRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    op_id: str = Field(..., pattern=r"^[A-Za-z0-9_-]{3,64}$")
    device_id: str = Field(..., pattern=r"^[A-Za-z0-9_-]{3,64}$")
    consent_status: ConsentStatus
    consent_updated_at: str | None = None
    channel_paused: ChannelPausedMap
    retention_preference: RetentionPreference
    sync_opted_in: bool = False


class PushPreferencesResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    contract_version: Literal["m5.v1"] = CONTRACT_VERSION
    op_id: str
    seq: int
    cursor_epoch: int
    replayed: bool


class PullChangesRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    device_id: str = Field(..., pattern=r"^[A-Za-z0-9_-]{3,64}$")
    since_seq: int = Field(..., ge=0)
    limit: int = Field(default=25, ge=1, le=100)
    cursor_epoch: int | None = Field(default=None, ge=1)


class SyncChangeItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    seq: int
    kind: Literal["event", "tombstone", "preferences"]
    event_id: str | None = None
    fixture_id: str | None = None
    deleted: bool = False
    preferences: dict | None = None
    updated_at: str


class PullChangesResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    contract_version: Literal["m5.v1"] = CONTRACT_VERSION
    items: list[SyncChangeItem]
    next_seq: int
    has_more: bool
    cursor_epoch: int


class ClearSyncRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirm_clear: Literal[True]


class ClearSyncResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    contract_version: Literal["m5.v1"] = CONTRACT_VERSION
    cleared_events: int
    cursor_epoch: int

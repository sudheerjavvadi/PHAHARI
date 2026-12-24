"""Versioned input/output and artifact schemas for PRAHARI M4 CyberCore."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

from cybercore.config import MAX_SUBJECT_LENGTH, MAX_TEXT_LENGTH, SCHEMA_VERSION

Channel = Literal["sms", "email", "call"]
RiskLevel = Literal["high", "suspicious", "low_observed_risk", "inconclusive"]
EventCategory = Literal[
    "banking",
    "payments",
    "delivery",
    "lottery",
    "job",
    "utility",
    "authority",
    "invoice",
    "promotion",
    "personal",
    "authentication",
    "unknown",
]
AnalysisStatus = Literal["complete", "partial", "failed", "unavailable"]
ContentAvailability = Literal["preview_only", "metadata_only", "unavailable", "restricted"]
FindingStatus = Literal["ok", "skipped", "timeout", "error", "unavailable"]
LocaleProfile = Literal["IN", "US", "GB", "OTHER"]


class CallMetadata(BaseModel):
    model_config = ConfigDict(extra="forbid")

    direction: Literal["incoming", "outgoing", "missed", "unknown"] = "unknown"
    duration_seconds: int | None = Field(default=None, ge=0)
    is_known_contact: bool | None = None
    country_code: str | None = Field(default=None, max_length=8)
    user_reported_context: str | None = Field(default=None, max_length=1000)


class AssessmentInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schema_version: Literal["1.0.0"] = SCHEMA_VERSION
    event_id: str = Field(..., min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    channel: Channel
    captured_at: str | None = None
    source_alias: str | None = Field(default=None, max_length=128)
    text: str | None = Field(default=None, max_length=MAX_TEXT_LENGTH)
    subject: str | None = Field(default=None, max_length=MAX_SUBJECT_LENGTH)
    sender_id: str | None = Field(default=None, max_length=128)
    email_headers: dict[str, str] | None = None
    call_metadata: CallMetadata | None = None
    locale_profile: LocaleProfile = "IN"
    user_paused: bool = False
    enable_ml: bool = True

    @field_validator("event_id")
    @classmethod
    def _strip_event_id(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("event_id must be non-empty")
        return stripped


class Finding(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(..., min_length=1)
    plugin: str = Field(..., min_length=1)
    status: FindingStatus
    explanation: str = Field(..., min_length=1)


class AssessmentOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schema_version: Literal["1.0.0"] = SCHEMA_VERSION
    id: str = Field(..., min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    channel: Channel
    source_alias: str = Field(..., min_length=1, max_length=128)
    captured_at: str
    category: EventCategory
    risk: RiskLevel
    score: int | None = Field(default=None, ge=0, le=100)
    analysis_status: AnalysisStatus
    content_availability: ContentAvailability
    findings: list[Finding]
    unavailable_checks: list[str]
    limitations: list[str]
    recommended_action: str = Field(..., min_length=1)
    rule_version: str = Field(..., min_length=1)
    model_version: str | None = None
    ml_used: bool
    ml_raw_margin: float | None = None
    is_demo: Literal[False] = False
    privacy_redacted: Literal[True] = True

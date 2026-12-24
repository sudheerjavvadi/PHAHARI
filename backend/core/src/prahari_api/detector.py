"""Detector adapter interface with Demo and CyberCore M4 implementations."""

from __future__ import annotations

import json
from pathlib import Path
import sys
from typing import Protocol

from prahari_api.schemas import AssessmentResponse, FindingDTO


class DetectorUnavailableError(RuntimeError):
    """Raised when real M4 engine is requested but unavailable."""


class UnknownFixtureError(KeyError):
    """Raised when a requested synthetic fixture_id is not in the approved catalog."""


class DetectorAdapter(Protocol):
    mode: str

    def is_ready(self) -> bool:
        ...

    def assess_fixture(self, fixture_id: str) -> AssessmentResponse:
        ...


def load_synthetic_catalog(contracts_dir: Path) -> dict[str, dict]:
    fixtures_path = contracts_dir / "fixtures.v1.json"
    data = json.loads(fixtures_path.read_text(encoding="utf-8"))
    return dict(data["synthetic_fixtures"])


class DemoDetectorAdapter:
    """Deterministic synthetic fixture responder (clearly marked is_demo=True)."""

    mode = "demo"

    def __init__(self, contracts_dir: Path) -> None:
        self._catalog = load_synthetic_catalog(contracts_dir)

    def is_ready(self) -> bool:
        return len(self._catalog) > 0

    def assess_fixture(self, fixture_id: str) -> AssessmentResponse:
        fx = self._catalog.get(fixture_id)
        if fx is None:
            raise UnknownFixtureError(fixture_id)

        channel = fx["channel"]
        is_high = fixture_id == "demo-sms-001"
        is_call = channel == "call"
        return AssessmentResponse(
            fixture_id=fixture_id,
            detector_mode="demo",
            id=fx["event_id"],
            channel=channel,
            source_alias=f"Demo {channel.upper()} fixture",
            captured_at=fx["captured_at"],
            category="authentication" if is_high else ("unknown" if is_call else "banking"),
            risk="inconclusive" if is_call else ("high" if is_high else "low_observed_risk"),
            score=None if is_call else (85 if is_high else 5),
            analysis_status="partial" if is_call else "complete",
            content_availability="metadata_only" if is_call else "preview_only",
            findings=[
                FindingDTO(
                    code="DEMO_FIXTURE_RESULT",
                    plugin="prahari.demo_adapter",
                    status="ok",
                    explanation="Synthetic demo fixture assessment result.",
                )
            ],
            unavailable_checks=["live_audio_call_screening"] if is_call else [],
            recommended_action="Demo fixture only — verify real communications independently.",
            rule_version="demo-v1.0.0",
            model_version=None,
            is_demo=True,
            privacy_redacted=True,
        )


class CyberCoreM4Adapter:
    """Adapter invoking the local M4 CyberCore engine on approved synthetic fixtures."""

    mode = "cybercore_m4"

    def __init__(self, contracts_dir: Path, m4_engine_dir: Path) -> None:
        self._catalog = load_synthetic_catalog(contracts_dir)
        self._m4_dir = m4_engine_dir
        self._engine = None
        self._input_cls = None

        if self._m4_dir.exists():
            if str(self._m4_dir) not in sys.path:
                sys.path.insert(0, str(self._m4_dir))
            try:
                from cybercore.engine import CyberCoreEngine  # type: ignore[import-not-found]
                from cybercore.schemas import AssessmentInput  # type: ignore[import-not-found]

                self._engine = CyberCoreEngine()
                self._input_cls = AssessmentInput
            except Exception:
                self._engine = None

    def is_ready(self) -> bool:
        return self._engine is not None and len(self._catalog) > 0

    def assess_fixture(self, fixture_id: str) -> AssessmentResponse:
        fx = self._catalog.get(fixture_id)
        if fx is None:
            raise UnknownFixtureError(fixture_id)
        if self._engine is None or self._input_cls is None:
            raise DetectorUnavailableError("CyberCore M4 engine is not available")

        payload = {
            "schema_version": "1.0.0",
            "event_id": fx["event_id"],
            "channel": fx["channel"],
            "captured_at": fx.get("captured_at"),
            "sender_id": fx.get("sender_id"),
            "subject": fx.get("subject"),
            "text": fx.get("text"),
            "call_metadata": fx.get("call_metadata"),
            "locale_profile": fx.get("locale_profile", "IN"),
            "enable_ml": True,
        }
        inp = self._input_cls.model_validate(payload)
        out = self._engine.assess(inp)

        return AssessmentResponse(
            fixture_id=fixture_id,
            detector_mode="cybercore_m4",
            id=out.id,
            channel=out.channel,
            source_alias=out.source_alias,
            captured_at=out.captured_at,
            category=out.category,
            risk=out.risk,
            score=out.score,
            analysis_status=out.analysis_status,
            content_availability=out.content_availability,
            findings=[
                FindingDTO(
                    code=f.code,
                    plugin=f.plugin,
                    status=f.status,
                    explanation=f.explanation,
                )
                for f in out.findings
            ],
            unavailable_checks=list(out.unavailable_checks),
            recommended_action=out.recommended_action,
            rule_version=out.rule_version,
            model_version=out.model_version,
            is_demo=False,
            privacy_redacted=True,
        )

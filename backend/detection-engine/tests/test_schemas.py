from __future__ import annotations

import json
from pathlib import Path
import pytest
from pydantic import ValidationError

from cybercore.schemas import AssessmentInput, AssessmentOutput

ENGINE_ROOT = Path(__file__).resolve().parent.parent


def test_valid_assessment_input_roundtrip() -> None:
    inp = AssessmentInput(
        event_id="evt_001",
        channel="sms",
        text="Hello world",
        locale_profile="IN",
    )
    assert inp.schema_version == "1.0.0"
    assert inp.event_id == "evt_001"


def test_invalid_event_id_rejected() -> None:
    with pytest.raises(ValidationError):
        AssessmentInput(event_id="bad id with spaces!", channel="sms", text="hi")


def test_extra_fields_forbidden() -> None:
    with pytest.raises(ValidationError):
        AssessmentInput(event_id="evt_1", channel="sms", unknown_field="nope")  # type: ignore[call-arg]


def test_golden_fixtures_validate_against_schema() -> None:
    raw = json.loads((ENGINE_ROOT / "contracts" / "golden_fixtures.v1.json").read_text(encoding="utf-8"))
    assert raw["schema_version"] == "1.0.0"
    assert len(raw["fixtures"]) >= 12
    for fx in raw["fixtures"]:
        AssessmentInput.model_validate(fx["input"])

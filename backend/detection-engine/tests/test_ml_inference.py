from __future__ import annotations

import json
from pathlib import Path
import tempfile
import pytest

from cybercore.config import DEFAULT_SMS_MODEL_PATH, DEFAULT_URL_MODEL_PATH
from cybercore.engine import CyberCoreEngine
from cybercore.ml_inference import LinearModelArtifact
from cybercore.schemas import AssessmentInput

ENGINE_ROOT = Path(__file__).resolve().parent.parent


def test_default_artifacts_load_and_score() -> None:
    sms = LinearModelArtifact.from_file(DEFAULT_SMS_MODEL_PATH)
    url = LinearModelArtifact.from_file(DEFAULT_URL_MODEL_PATH)
    assert sms.schema_version == "1.0.0"
    assert url.schema_version == "1.0.0"
    res = sms.score_text("Free entry in 2 a wkly comp to win FA Cup final tkts")
    assert 0.0 <= res.probability <= 1.0


def test_corrupt_checksum_rejected() -> None:
    data = json.loads(DEFAULT_SMS_MODEL_PATH.read_text(encoding="utf-8"))
    data["intercept"] = float(data["intercept"]) + 1.0  # tamper without updating sha256
    with tempfile.TemporaryDirectory(dir=str(ENGINE_ROOT)) as td:
        bad_path = Path(td) / "tampered.json"
        bad_path.write_text(json.dumps(data), encoding="utf-8")
        with pytest.raises(ValueError, match="checksum mismatch"):
            LinearModelArtifact.from_file(bad_path)


def test_missing_model_falls_back_to_rules_visibly() -> None:
    missing = ENGINE_ROOT / "artifacts" / "does_not_exist.json"
    engine = CyberCoreEngine(sms_model_path=missing, url_model_path=missing)
    out = engine.assess(
        AssessmentInput(
            event_id="fallback1",
            channel="sms",
            text="Send your OTP now to avoid account block",
            enable_ml=True,
        )
    )
    assert out.ml_used is False
    assert "ml_text_classifier" in out.unavailable_checks
    assert out.risk == "high"
    assert out.score is not None and out.score >= 60

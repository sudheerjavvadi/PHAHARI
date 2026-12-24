"""Configuration and pinned constants for PRAHARI M4 CyberCore."""

from __future__ import annotations

from pathlib import Path

SCHEMA_VERSION = "1.0.0"
ENGINE_VERSION = "1.0.0"
RULE_VERSION = "cybercore-m4-v1.0.0"

PACKAGE_ROOT = Path(__file__).resolve().parent.parent
ARTIFACTS_DIR = PACKAGE_ROOT / "artifacts"
DEFAULT_SMS_MODEL_PATH = ARTIFACTS_DIR / "sms_linear_v1.json"
DEFAULT_URL_MODEL_PATH = ARTIFACTS_DIR / "url_linear_v1.json"

MAX_TEXT_LENGTH = 10_000
MAX_SUBJECT_LENGTH = 512
MAX_ARTIFACT_BYTES = 25 * 1024 * 1024  # 25 MiB hard cap for compact linear artifacts

# Score bands aligned with PRAHARI M1-M3 domain/models.ts
SCORE_HIGH_MIN = 60
SCORE_SUSPICIOUS_MIN = 20
SCORE_MAX = 100


def risk_from_score(score: int | None) -> str:
    """Map rule/hybrid score (0-100 or None) to M1-M3 RiskLevel."""
    if score is None:
        return "inconclusive"
    if score >= SCORE_HIGH_MIN:
        return "high"
    if score >= SCORE_SUSPICIOUS_MIN:
        return "suspicious"
    return "low_observed_risk"

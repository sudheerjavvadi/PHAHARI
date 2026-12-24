"""Deterministic property-based & fuzz tests (zero native DLL dependencies)."""

from __future__ import annotations

import random

from cybercore.engine import CyberCoreEngine
from cybercore.privacy import redact_for_training_and_inference
from cybercore.schemas import AssessmentInput
from cybercore.text_norm import normalize_text


def test_engine_never_crashes_and_bounds_score_on_fuzzed_inputs() -> None:
    rng = random.Random(42)
    engine = CyberCoreEngine()
    alphabet = "abcXYZ0123456789 \t\n\u200b\u202e:/?=&@#₹$!.-_"

    for i in range(50):
        length = rng.randint(0, 300)
        text = "".join(rng.choice(alphabet) for _ in range(length))
        channel = rng.choice(["sms", "email", "call"])
        inp = AssessmentInput(
            event_id=f"fuzz_{i}",
            channel=channel,  # type: ignore[arg-type]
            text=text,
            locale_profile=rng.choice(["IN", "US", "GB", "OTHER"]),  # type: ignore[arg-type]
        )
        out = engine.assess(inp)
        assert out.is_demo is False
        assert out.privacy_redacted is True
        if out.score is not None:
            assert 0 <= out.score <= 100
        assert out.risk in ("high", "suspicious", "low_observed_risk", "inconclusive")


def test_redaction_and_normalization_idempotent() -> None:
    samples = [
        "Send OTP 123456 to +919876543210",
        "Pay alice@okicici Rs. 2500 at https://example.com/a?token=xyz",
        "  \u200bHello\u202e   WORLD  ",
    ]
    for s in samples:
        once = normalize_text(redact_for_training_and_inference(s))
        twice = normalize_text(redact_for_training_and_inference(once))
        assert once == twice

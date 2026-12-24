from __future__ import annotations

from cybercore.rules import evaluate_rules
from cybercore.schemas import AssessmentInput


def test_genuine_otp_warning_not_flagged_as_harvest() -> None:
    inp = AssessmentInput(
        event_id="r1",
        channel="sms",
        text="Your OTP is 123456. Never share your OTP with anyone. Bank never asks for OTP.",
    )
    res = evaluate_rules(inp)
    codes = {f.code for f in res.findings}
    assert "GENUINE_OTP_ADVISORY" in codes
    assert "OTP_OR_PIN_HARVESTING" not in codes
    assert res.rule_score is not None and res.rule_score < 20


def test_otp_harvest_flagged_high() -> None:
    inp = AssessmentInput(
        event_id="r2",
        channel="sms",
        text="Send your OTP now to avoid account suspension within 2 hours.",
    )
    res = evaluate_rules(inp)
    codes = {f.code for f in res.findings}
    assert "OTP_OR_PIN_HARVESTING" in codes
    assert "COERCION_URGENCY_THREAT" in codes
    assert res.rule_score is not None and res.rule_score >= 60


def test_country_and_unfamiliar_number_carry_no_verdict() -> None:
    inp = AssessmentInput(
        event_id="r3",
        channel="sms",
        sender_id="+442079460958",
        text="Hi, let us meet at 4pm.",
        locale_profile="IN",
    )
    res = evaluate_rules(inp)
    assert res.rule_score == 0

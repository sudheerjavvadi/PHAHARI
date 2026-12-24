from __future__ import annotations

from cybercore.privacy import (
    contains_raw_canary,
    redact_for_alias,
    redact_for_training_and_inference,
)


def test_redact_for_training_and_inference_masks_all_pii() -> None:
    raw = (
        "Hi testuser@example.com, send OTP 839201 to +91-9876543210 or pay "
        "alice@okaxis Rs. 5,000 via https://evil.example/cb?token=supersecret123&uid=999 "
        "card 4532 1234 5678 9012"
    )
    redacted = redact_for_training_and_inference(raw)
    canaries = [
        "testuser@example.com",
        "839201",
        "9876543210",
        "alice@okaxis",
        "supersecret123",
        "4532 1234 5678 9012",
    ]
    assert contains_raw_canary(redacted, canaries) == []
    assert "<EMAIL>" in redacted
    assert "<OTP_CODE>" in redacted
    assert "<PHONE>" in redacted
    assert "<UPI_ID>" in redacted
    assert "<REDACTED_QUERY>" in redacted
    assert "<CARD_NUM>" in redacted


def test_redact_for_alias_hides_phone_and_email_local_part() -> None:
    assert redact_for_alias("+919876543210", "sms") == "Number ending 3210"
    assert redact_for_alias("attacker@phish.example", "email") == "Sender at phish.example"
    assert redact_for_alias("VM-HDFCBK", "sms") == "VM-HDFCBK"
    assert redact_for_alias(None, "call") == "Unknown CALL sender"

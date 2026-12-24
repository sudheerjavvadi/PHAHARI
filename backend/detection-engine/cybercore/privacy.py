"""Privacy-preserving transforms applied identically in training and inference.

Ensures no raw message, OTP, payment ID, phone number, email, credential,
or tokenized URL query leaks into model features, outputs, logs, or artifacts.
"""

from __future__ import annotations

import re

# Order matters: more specific patterns before generic digit/phone patterns.
_URL_TOKEN_RE = re.compile(
    r"(https?://[^\s/?#]+(?:/[^\s?#]*)?)(\?[^\s#]*)?(#[^\s]*)?",
    re.IGNORECASE,
)
_EMAIL_RE = re.compile(
    r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b"
)
_UPI_ID_RE = re.compile(
    r"\b[A-Za-z0-9.\-_]{2,64}@(?:ok[a-z]+|ybl|ibl|axl|paytm|upi|sbi|hdfcbank|icici|kotak|axisbank|apl|fbl)\b",
    re.IGNORECASE,
)
_CARD_LIKE_RE = re.compile(r"\b(?:\d[ \-]?){13,19}\b")
_OTP_CONTEXT_RE = re.compile(
    r"(?i)\b(otp|one[\s\-]?time[\s\-]?pass(?:word|code)?|verification\s+code|pin|cvv|mpin)\s*(?:is|:|-|=)?\s*([0-9]{4,8})\b"
)
_STANDALONE_OTP_RE = re.compile(r"(?<!\d)(\d{4,8})(?!\d)")
_PHONE_RE = re.compile(
    r"(?:(?:\+|00)\d{1,3}[\s\-.]?)?(?:\(?\d{3,5}\)?[\s\-.]?){2,3}\d{3,5}"
)
_SECRET_KV_RE = re.compile(
    r"(?i)\b(token|auth|session|key|secret|password|passwd|pwd|bearer|code)=([^\s&;,]+)"
)
_AMOUNT_RE = re.compile(
    r"(?i)(?:rs\.?|inr|₹|\$|usd|£|gbp)\s*\d[\d,]*(?:\.\d{1,2})?"
)


def redact_url_query(url_match: re.Match[str]) -> str:
    base = url_match.group(1)
    query = url_match.group(2)
    if query:
        return f"{base}?<REDACTED_QUERY>"
    return base


def redact_for_training_and_inference(text: str) -> str:
    """Apply deterministic privacy transforms identical in training and inference.

    Replaces PII/secrets with typed structural placeholders so ML models learn
    structural patterns (e.g. <OTP_CODE>, <PHONE>, <URL>, <UPI_ID>) without
    memorizing personal identifiers.
    """
    if not text:
        return ""

    out = _URL_TOKEN_RE.sub(redact_url_query, text)
    out = _SECRET_KV_RE.sub(lambda m: f"{m.group(1)}=<REDACTED_SECRET>", out)
    out = _UPI_ID_RE.sub("<UPI_ID>", out)
    out = _EMAIL_RE.sub("<EMAIL>", out)
    out = _CARD_LIKE_RE.sub("<CARD_NUM>", out)
    out = _OTP_CONTEXT_RE.sub(lambda m: f"{m.group(1)} <OTP_CODE>", out)
    out = _PHONE_RE.sub("<PHONE>", out)
    out = _AMOUNT_RE.sub("<AMOUNT>", out)
    out = _STANDALONE_OTP_RE.sub("<NUM_CODE>", out)
    return out


def redact_for_alias(sender_id: str | None, channel: str) -> str:
    """Produce a safe, non-PII source alias for Persistence / UI."""
    if not sender_id or not sender_id.strip():
        return f"Unknown {channel.upper()} sender"
    s = sender_id.strip()
    if "@" in s:
        _, domain = s.rsplit("@", 1)
        return f"Sender at {domain[:48]}"
    digits = re.sub(r"\D", "", s)
    if len(digits) >= 7:
        return f"Number ending {digits[-4:]}"
    # Alphanumeric short sender header (e.g. VK-HDFCBK) is non-PII template ID
    cleaned = re.sub(r"[^A-Za-z0-9_\- ]", "", s)[:32]
    return cleaned or f"Unknown {channel.upper()} sender"


def contains_raw_canary(output_text: str, canaries: list[str]) -> list[str]:
    """Return any canary strings found verbatim in output_text (case-insensitive)."""
    lowered = output_text.lower()
    return [c for c in canaries if c and c.lower() in lowered]

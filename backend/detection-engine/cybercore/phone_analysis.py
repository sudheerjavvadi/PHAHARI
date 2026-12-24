"""Offline phone number and sender-ID analysis using libphonenumber.

Country, language, and unfamiliar numbers alone NEVER carry a risk verdict.
"""

from __future__ import annotations

from dataclasses import dataclass
import re

import phonenumbers


@dataclass(frozen=True)
class SenderAnalysis:
    kind: str  # "alphanumeric_header" | "phone_number" | "email_address" | "unknown"
    is_valid_number: bool | None
    region_code: str | None
    is_short_code_like: bool
    limitations: tuple[str, ...]


_ALPHA_HEADER_RE = re.compile(r"^(?:[A-Za-z]{2}-)?[A-Za-z0-9]{3,11}$")


def analyze_sender_offline(
    sender_id: str | None,
    locale_profile: str = "IN",
) -> SenderAnalysis:
    if not sender_id or not sender_id.strip():
        return SenderAnalysis(
            kind="unknown",
            is_valid_number=None,
            region_code=None,
            is_short_code_like=False,
            limitations=("Sender identity was not provided.",),
        )

    s = sender_id.strip()
    if "@" in s:
        return SenderAnalysis(
            kind="email_address",
            is_valid_number=None,
            region_code=None,
            is_short_code_like=False,
            limitations=(),
        )

    if _ALPHA_HEADER_RE.match(s) and any(c.isalpha() for c in s):
        return SenderAnalysis(
            kind="alphanumeric_header",
            is_valid_number=None,
            region_code=None,
            is_short_code_like=True,
            limitations=(),
        )

    default_region = locale_profile if locale_profile in ("IN", "US", "GB") else "IN"
    try:
        parsed = phonenumbers.parse(s, default_region)
        valid = phonenumbers.is_valid_number(parsed)
        region = phonenumbers.region_code_for_number(parsed)
        digits_only = re.sub(r"\D", "", s)
        return SenderAnalysis(
            kind="phone_number",
            is_valid_number=valid,
            region_code=region,
            is_short_code_like=len(digits_only) <= 6,
            limitations=() if valid else ("Phone number format could not be validated offline.",),
        )
    except phonenumbers.NumberParseException:
        return SenderAnalysis(
            kind="unknown",
            is_valid_number=False,
            region_code=None,
            is_short_code_like=False,
            limitations=("Sender format could not be parsed offline.",),
        )

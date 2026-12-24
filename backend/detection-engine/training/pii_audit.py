"""Audit exported model vocabularies for accidental PII or secret leakage."""

from __future__ import annotations

import re

_PII_TOKEN_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("email_like", re.compile(r"[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}", re.I)),
    ("long_digit_run", re.compile(r"\d{7,}")),
    ("otp_digit_word", re.compile(r"^w:\d{4,6}$")),
]


def audit_vocabulary_for_pii(vocabulary: dict[str, int]) -> list[str]:
    """Return any suspicious tokens in vocabulary that resemble raw PII."""
    flagged: list[str] = []
    for token in vocabulary:
        for label, pat in _PII_TOKEN_PATTERNS:
            if pat.search(token):
                flagged.append(f"{label}:{token}")
                break
    return flagged

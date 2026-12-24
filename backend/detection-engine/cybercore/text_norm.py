"""Pinned Unicode normalization, TR39 confusable checks, and tokenization.

Shared specification across Python, TypeScript, and Kotlin for offline parity.
"""

from __future__ import annotations

import re
import unicodedata

# Zero-width, bidi override, and invisible format characters
_INVISIBLE_CHARS_RE = re.compile(
    r"[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]"
)
_WHITESPACE_RE = re.compile(r"\s+")

# Pinned word token regex (must match TS & Kotlin adapters exactly)
WORD_TOKEN_RE = re.compile(r"[a-z0-9_<>]{2,}", re.ASCII)

# Minimal high-impact confusable map (Cyrillic/Greek/Fullwidth -> Latin) for TR39 checks
_CONFUSABLE_MAP: dict[str, str] = {
    "\u0430": "a", "\u0435": "e", "\u043e": "o", "\u0440": "p", "\u0441": "c",
    "\u0443": "y", "\u0445": "x", "\u0456": "i", "\u0458": "j", "\u04bb": "h",
    "\u0410": "A", "\u0412": "B", "\u0415": "E", "\u041a": "K", "\u041c": "M",
    "\u041d": "H", "\u041e": "O", "\u0420": "P", "\u0421": "C", "\u0422": "T",
    "\u0425": "X", "\u03b1": "a", "\u03bf": "o", "\u03c1": "p", "\u03b5": "e",
}


def strip_invisible(text: str) -> str:
    return _INVISIBLE_CHARS_RE.sub("", text)


def normalize_text(text: str, lowercase: bool = True, collapse_whitespace: bool = True) -> str:
    """Pinned normalization: NFKC -> strip invisible -> optional lower -> collapse whitespace."""
    out = unicodedata.normalize("NFKC", text)
    out = strip_invisible(out)
    if lowercase:
        out = out.lower()
    if collapse_whitespace:
        out = _WHITESPACE_RE.sub(" ", out).strip()
    return out


def has_mixed_script_confusables(text: str) -> bool:
    """Detect mixed Latin + Cyrillic/Greek homoglyph spoofing in domains or tokens."""
    has_latin = False
    has_confusable_non_latin = False
    for ch in text:
        if ch in _CONFUSABLE_MAP:
            has_confusable_non_latin = True
        elif ("a" <= ch <= "z") or ("A" <= ch <= "Z"):
            has_latin = True
        if has_latin and has_confusable_non_latin:
            return True
    return False


def confusable_skeleton(text: str) -> str:
    """Map common Cyrillic/Greek confusables to ASCII Latin skeleton."""
    norm = unicodedata.normalize("NFKC", text)
    return "".join(_CONFUSABLE_MAP.get(ch, ch) for ch in norm)


def detect_script_profile(text: str) -> dict[str, bool]:
    """Detect presence of Latin, Devanagari (Hindi), Telugu, and other scripts."""
    has_latin = False
    has_devanagari = False
    has_telugu = False
    has_other_non_ascii = False
    for ch in text:
        cp = ord(ch)
        if ("a" <= ch <= "z") or ("A" <= ch <= "Z"):
            has_latin = True
        elif 0x0900 <= cp <= 0x097F:
            has_devanagari = True
        elif 0x0C00 <= cp <= 0x0C7F:
            has_telugu = True
        elif cp > 127 and not ch.isspace():
            has_other_non_ascii = True
    return {
        "latin": has_latin,
        "devanagari": has_devanagari,
        "telugu": has_telugu,
        "other_non_ascii": has_other_non_ascii,
    }


def extract_ngrams(
    text: str,
    word_ngram_range: tuple[int, int] = (1, 2),
    char_ngram_range: tuple[int, int] = (3, 5),
) -> list[str]:
    """Deterministic word + char_wb n-gram extractor matching scikit-learn parity."""
    features: list[str] = []

    # Word n-grams
    words = WORD_TOKEN_RE.findall(text)
    w_min, w_max = word_ngram_range
    for n in range(w_min, w_max + 1):
        for i in range(len(words) - n + 1):
            features.append("w:" + " ".join(words[i : i + n]))

    # Character word-boundary n-grams (matches TfidfVectorizer analyzer='char_wb')
    c_min, c_max = char_ngram_range
    for word in text.split(" "):
        if not word:
            continue
        padded = f" {word} "
        plen = len(padded)
        for n in range(c_min, c_max + 1):
            if plen < n:
                continue
            for i in range(plen - n + 1):
                features.append("c:" + padded[i : i + n])

    return features

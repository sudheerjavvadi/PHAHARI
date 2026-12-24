"""Export linear TF-IDF + Platt-calibrated models to pure JSON with SHA-256."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

from training.pii_audit import audit_vocabulary_for_pii


def export_linear_artifact(
    *,
    output_path: Path,
    model_id: str,
    model_version: str,
    task: str,
    word_ngram_range: tuple[int, int],
    char_ngram_range: tuple[int, int],
    vocabulary: dict[str, int],
    idf: list[float],
    weights: list[float],
    intercept: float,
    threshold: float,
    platt_a: float,
    platt_b: float,
    classes: tuple[str, str] = ("ham", "spam"),
    positive_class: str = "spam",
) -> dict[str, Any]:
    flagged = audit_vocabulary_for_pii(vocabulary)
    if flagged:
        raise ValueError(f"Vocabulary PII audit failed on {len(flagged)} tokens: {flagged[:5]}")

    payload: dict[str, Any] = {
        "schema_version": "1.0.0",
        "model_id": model_id,
        "model_version": model_version,
        "task": task,
        "normalization": {
            "unicode_form": "NFKC",
            "lowercase": True,
            "collapse_whitespace": True,
            "privacy_redact": True,
        },
        "tokenization": {
            "word_ngram_range": [word_ngram_range[0], word_ngram_range[1]],
            "char_ngram_range": [char_ngram_range[0], char_ngram_range[1]],
            "word_pattern": r"[a-z0-9_<>]{2,}",
            "sublinear_tf": True,
            "norm": "l2",
        },
        "vocabulary": vocabulary,
        "idf": [round(float(x), 8) for x in idf],
        "weights": [round(float(x), 8) for x in weights],
        "intercept": round(float(intercept), 8),
        "classes": [classes[0], classes[1]],
        "positive_class": positive_class,
        "threshold": round(float(threshold), 6),
        "calibrator": {
            "platt_a": round(float(platt_a), 8),
            "platt_b": round(float(platt_b), 8),
        },
    }

    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    payload["sha256"] = hashlib.sha256(canonical).hexdigest()

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(payload, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    return payload

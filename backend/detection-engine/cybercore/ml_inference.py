"""Data-only linear TF-IDF + Platt-calibrated offline inference.

Loads JSON-only artifacts (no pickle/joblib), verifies SHA-256 checksum and
finite numeric bounds, and uses pinned normalization & tokenization for parity
with TypeScript and Kotlin adapters.
"""

from __future__ import annotations

from dataclasses import dataclass
import hashlib
import json
import math
from pathlib import Path
from typing import Any

from cybercore.config import MAX_ARTIFACT_BYTES
from cybercore.privacy import redact_for_training_and_inference
from cybercore.text_norm import extract_ngrams, normalize_text


@dataclass(frozen=True)
class MLScoreResult:
    model_id: str
    model_version: str
    raw_margin: float
    probability: float
    predicted_positive: bool


class LinearModelArtifact:
    """Validated, immutable in-memory linear TF-IDF model."""

    def __init__(self, data: dict[str, Any]) -> None:
        if data.get("schema_version") != "1.0.0":
            raise ValueError("Unsupported model artifact schema_version")

        self.schema_version = str(data["schema_version"])
        self.model_id = str(data["model_id"])
        self.model_version = str(data["model_version"])
        self.task = str(data["task"])

        norm_cfg = data["normalization"]
        if norm_cfg.get("unicode_form") != "NFKC":
            raise ValueError("Unsupported unicode_form; expected NFKC")
        self.lowercase = bool(norm_cfg["lowercase"])
        self.collapse_whitespace = bool(norm_cfg["collapse_whitespace"])
        self.privacy_redact = bool(norm_cfg["privacy_redact"])

        tok_cfg = data["tokenization"]
        self.word_ngram_range = (int(tok_cfg["word_ngram_range"][0]), int(tok_cfg["word_ngram_range"][1]))
        self.char_ngram_range = (int(tok_cfg["char_ngram_range"][0]), int(tok_cfg["char_ngram_range"][1]))
        self.sublinear_tf = bool(tok_cfg["sublinear_tf"])
        self.norm = str(tok_cfg["norm"])
        if self.norm not in ("l2", "none"):
            raise ValueError("Unsupported vector norm")

        vocab = data["vocabulary"]
        idf = data["idf"]
        weights = data["weights"]
        if not isinstance(vocab, dict) or not isinstance(idf, list) or not isinstance(weights, list):
            raise ValueError("Invalid vocabulary/idf/weights structure")
        if len(idf) == 0 or len(idf) != len(weights):
            raise ValueError("idf and weights length mismatch")

        self.vocabulary: dict[str, int] = {}
        for k, v in vocab.items():
            idx = int(v)
            if idx < 0 or idx >= len(idf):
                raise ValueError(f"Vocabulary index out of range for token {k!r}")
            self.vocabulary[str(k)] = idx

        self.idf = [float(x) for x in idf]
        self.weights = [float(x) for x in weights]
        self.intercept = float(data["intercept"])
        self.threshold = float(data["threshold"])

        cal = data["calibrator"]
        self.platt_a = float(cal["platt_a"])
        self.platt_b = float(cal["platt_b"])

        # Finite-number guard
        all_scalars = [self.intercept, self.threshold, self.platt_a, self.platt_b]
        if not all(math.isfinite(x) for x in all_scalars):
            raise ValueError("Non-finite scalar in model artifact")
        if not all(math.isfinite(x) for x in self.idf) or not all(math.isfinite(x) for x in self.weights):
            raise ValueError("Non-finite vector value in model artifact")

        # Verify canonical payload checksum (sha256 over artifact without 'sha256' key)
        expected_sha = str(data.get("sha256", ""))
        payload_for_hash = {k: v for k, v in data.items() if k != "sha256"}
        canonical = json.dumps(payload_for_hash, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
        actual_sha = hashlib.sha256(canonical).hexdigest()
        if expected_sha != actual_sha:
            raise ValueError(f"Artifact checksum mismatch: expected {expected_sha}, got {actual_sha}")

    @classmethod
    def from_file(cls, path: Path) -> LinearModelArtifact:
        if not path.exists() or not path.is_file():
            raise FileNotFoundError(f"Model artifact not found: {path}")
        size = path.stat().st_size
        if size <= 0 or size > MAX_ARTIFACT_BYTES:
            raise ValueError(f"Model artifact size {size} exceeds bounds (1..{MAX_ARTIFACT_BYTES})")
        raw = path.read_text(encoding="utf-8")
        data = json.loads(raw)
        return cls(data)

    def score_text(self, text: str) -> MLScoreResult:
        prepared = redact_for_training_and_inference(text) if self.privacy_redact else text
        normed = normalize_text(
            prepared,
            lowercase=self.lowercase,
            collapse_whitespace=self.collapse_whitespace,
        )
        tokens = extract_ngrams(
            normed,
            word_ngram_range=self.word_ngram_range,
            char_ngram_range=self.char_ngram_range,
        )

        counts: dict[int, int] = {}
        for tok in tokens:
            idx = self.vocabulary.get(tok)
            if idx is not None:
                counts[idx] = counts.get(idx, 0) + 1

        if not counts:
            margin = self.intercept
        else:
            vec: dict[int, float] = {}
            sq_sum = 0.0
            for idx, cnt in counts.items():
                tf = (1.0 + math.log(cnt)) if self.sublinear_tf else float(cnt)
                val = tf * self.idf[idx]
                vec[idx] = val
                sq_sum += val * val

            inv_norm = (1.0 / math.sqrt(sq_sum)) if (self.norm == "l2" and sq_sum > 0.0) else 1.0
            dot = 0.0
            for idx, val in vec.items():
                dot += (val * inv_norm) * self.weights[idx]
            margin = dot + self.intercept

        logit = self.platt_a * margin + self.platt_b
        # Numerically stable sigmoid
        if logit >= 0:
            z = math.exp(-logit)
            prob = 1.0 / (1.0 + z)
        else:
            z = math.exp(logit)
            prob = z / (1.0 + z)

        return MLScoreResult(
            model_id=self.model_id,
            model_version=self.model_version,
            raw_margin=round(margin, 6),
            probability=round(prob, 6),
            predicted_positive=prob >= self.threshold,
        )

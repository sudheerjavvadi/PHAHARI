# PRAHARI M4 — CyberCore Offline Detection Engine

Independent offline detection engine, ML training pipeline, CLI, versioned M5 contracts, and Android parity inference adapters (TypeScript & Kotlin) in `backend/detection-engine/`.

## Quick Start

```bash
# Run CLI (single JSON on stdin, no input echo)
echo '{"schema_version":"1.0.0","event_id":"evt_1","channel":"sms","text":"Send your OTP now to avoid account block"}' | python -m cybercore

# Run tests (22/22)
python -m pytest -v

# Run latency & size benchmarks
python benchmarks/run_benchmarks.py
```

## Validated Results (Actual Run)
- **Pytest suite:** `22 passed` in `1.40s` (schemas, privacy redaction, rules, ML checksum/fallback, CLI no-echo, Python-vs-TypeScript parity on 13 golden fixtures, security canary checks, and fuzz properties).
- **SMS ML (`sms_linear_v1.json`, `LinearSVC` + Platt):** `290,454` bytes, Accuracy `0.9870`, PR-AUC `0.9831`, Brier `0.0111`, FPR `0.0045`, F1 (spam) `0.9519` on template-grouped leakage-free test split (`771` rows).
- **URL ML (`url_linear_v1.json`, `LogisticRegression` + Platt):** `215,966` bytes, Accuracy `0.9971`, PR-AUC `0.9988`, Brier `0.0033`, FPR `0.0000`, F1 (phishing) `0.9972` on domain-grouped leakage-free test split (`5,887` rows).
- **Latency (100 samples after warmup):** Cold load `20.04 ms`, p50 `0.134 ms`, p95 `0.313 ms` (target `<= 200 ms`), RSS `42.03 MB`.
- **PII Audit:** `0` flagged tokens in exported vocabularies; `0` raw canaries leaked in outputs or CLI errors.

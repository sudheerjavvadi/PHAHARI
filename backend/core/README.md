# PRAHARI M5 — Core FastAPI Backend

Optional FastAPI backend for PRAHARI (`127.0.0.1` loopback in demo mode) with frozen `m5.v1` contracts (`../contracts/m5/v1/`), CyberCore M4 adapter (`../detection-engine/`), and disposable SQLite sync simulation.

## Commands

```bash
# Self-test (synthetic assessment + clean exit)
python scripts/demo.py

# Serve locally on 127.0.0.1:8000 (docs at http://127.0.0.1:8000/docs)
python scripts/demo.py --serve

# Run M5 test suite (includes live HTTP + TypeScript transport E2E)
python -m pytest -v

# Run route benchmarks (100 samples/route)
python scripts/benchmark.py
```

## M4 Swap & Rollback
- Set `PRAHARI_DETECTOR_MODE=cybercore_m4` (default) to use `backend/detection-engine`, or `PRAHARI_DETECTOR_MODE=demo` to fall back to deterministic synthetic fixtures.
- Set `PRAHARI_SYNC_ENABLED=false` (default) to disable all `/v1/sync/*` endpoints (`403 sync_disabled`).
- Android M1–M3 remains 100% offline and independent of M5.

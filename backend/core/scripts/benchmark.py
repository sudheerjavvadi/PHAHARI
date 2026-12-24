"""M5 HTTP route benchmarks (100 requests per route after warmup, demo vs cybercore_m4)."""

from __future__ import annotations

import json
from pathlib import Path
import sys
import tempfile
import time

from fastapi.testclient import TestClient
import psutil

CORE_ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = CORE_ROOT / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from prahari_api.app import create_app
from prahari_api.auth import DemoAuthVerifier
from prahari_api.settings import Settings


def _pct(vals: list[float], p: float) -> float:
    idx = min(len(vals) - 1, int(round((p / 100.0) * (len(vals) - 1))))
    return round(vals[idx], 3)


def _bench_route(fn, n: int = 100) -> dict:
    for _ in range(10):
        fn()
    times: list[float] = []
    errors = 0
    for _ in range(n):
        t0 = time.perf_counter()
        ok = fn()
        times.append((time.perf_counter() - t0) * 1000.0)
        if not ok:
            errors += 1
    times.sort()
    return {"samples": n, "errors": errors, "p50_ms": _pct(times, 50), "p95_ms": _pct(times, 95)}


def main() -> int:
    proc = psutil.Process()
    with tempfile.TemporaryDirectory(dir=str(CORE_ROOT)) as td:
        auth = DemoAuthVerifier()
        settings = Settings(
            env="demo",
            detector_mode="cybercore_m4",
            sync_enabled=True,
            rate_limit_per_min=10_000,
            sqlite_path=Path(td) / "bench.sqlite3",
        )
        app = create_app(settings=settings, auth_verifier=auth)
        headers = {"Authorization": f"Bearer {auth.token_a}"}
        try:
            with TestClient(app) as client:
                results = {
                    "get_healthz": _bench_route(lambda: client.get("/healthz").status_code == 200),
                    "get_capabilities": _bench_route(lambda: client.get("/v1/capabilities").status_code == 200),
                    "post_assessments_demo": _bench_route(
                        lambda: client.post("/v1/assessments", headers=headers, json={"fixture_id": "demo-sms-001", "mode": "demo"}).status_code == 200
                    ),
                    "post_assessments_m4": _bench_route(
                        lambda: client.post("/v1/assessments", headers=headers, json={"fixture_id": "demo-sms-001", "mode": "cybercore_m4"}).status_code == 200
                    ),
                    "post_sync_pull": _bench_route(
                        lambda: client.post("/v1/sync/pull", headers=headers, json={"device_id": "dev_bench", "since_seq": 0, "limit": 25}).status_code == 200
                    ),
                }
        finally:
            app.state.store.close()

    report = {
        "concurrency": 1,
        "peak_rss_mb": round(proc.memory_info().rss / (1024 * 1024), 2),
        "routes": results,
    }
    out_path = CORE_ROOT / "benchmark_results.json"
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

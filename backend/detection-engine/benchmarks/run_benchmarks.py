"""Latency, memory, and artifact size benchmarks for PRAHARI M4 CyberCore."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import sys
import time

import psutil

ENGINE_ROOT = Path(__file__).resolve().parent.parent
if str(ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(ENGINE_ROOT))

from cybercore.config import DEFAULT_SMS_MODEL_PATH, DEFAULT_URL_MODEL_PATH
from cybercore.engine import CyberCoreEngine
from cybercore.schemas import AssessmentInput


def _percentile(sorted_vals: list[float], pct: float) -> float:
    idx = min(len(sorted_vals) - 1, int(round((pct / 100.0) * (len(sorted_vals) - 1))))
    return sorted_vals[idx]


def main() -> int:
    proc = psutil.Process()
    t0 = time.perf_counter()
    engine = CyberCoreEngine()
    cold_load_ms = (time.perf_counter() - t0) * 1000.0

    samples = [
        AssessmentInput(
            event_id=f"bench_{i}",
            channel="sms" if i % 2 == 0 else "email",
            sender_id="+919876543210",
            text=(
                "Urgent KYC expired! Verify at https://sbi-kyc-update.xyz/login?token=abc "
                "or send your OTP now to avoid block."
                if i % 3 == 0
                else "Hi, confirming our project sync tomorrow at 10 AM."
            ),
            locale_profile="IN",
        )
        for i in range(100)
    ]

    # Warmup
    for s in samples[:10]:
        engine.assess(s)

    latencies_ms: list[float] = []
    for s in samples:
        st = time.perf_counter()
        engine.assess(s)
        latencies_ms.append((time.perf_counter() - st) * 1000.0)

    latencies_ms.sort()
    rss_mb = proc.memory_info().rss / (1024 * 1024)

    artifacts = {}
    for p in (DEFAULT_SMS_MODEL_PATH, DEFAULT_URL_MODEL_PATH):
        artifacts[p.name] = {
            "bytes": p.stat().st_size,
            "sha256": hashlib.sha256(p.read_bytes()).hexdigest(),
        }

    report = {
        "cold_load_ms": round(cold_load_ms, 2),
        "samples": len(samples),
        "p50_ms": round(_percentile(latencies_ms, 50), 3),
        "p95_ms": round(_percentile(latencies_ms, 95), 3),
        "p99_ms": round(_percentile(latencies_ms, 99), 3),
        "target_p95_ms": 200.0,
        "p95_pass": _percentile(latencies_ms, 95) <= 200.0,
        "process_rss_mb": round(rss_mb, 2),
        "artifacts": artifacts,
    }
    out_path = ENGINE_ROOT / "benchmarks" / "benchmark_results.json"
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

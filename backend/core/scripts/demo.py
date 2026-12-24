"""Beginner launch & self-test script for PRAHARI M5 Core Backend.

Usage:
  python scripts/demo.py          # Runs synthetic self-test and exits cleanly
  python scripts/demo.py --serve  # Starts loopback server on 127.0.0.1:8000
"""

from __future__ import annotations

import argparse
from pathlib import Path
import sys
import tempfile

from fastapi.testclient import TestClient
import uvicorn

CORE_ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = CORE_ROOT / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from prahari_api.app import create_app
from prahari_api.auth import DemoAuthVerifier
from prahari_api.settings import Settings


def run_self_test() -> int:
    with tempfile.TemporaryDirectory(dir=str(CORE_ROOT)) as td:
        auth = DemoAuthVerifier()
        settings = Settings(
            env="demo",
            detector_mode="cybercore_m4",
            sync_enabled=True,
            sqlite_path=Path(td) / "demo_selftest.sqlite3",
        )
        app = create_app(settings=settings, auth_verifier=auth)
        try:
            with TestClient(app) as client:
                cap = client.get("/v1/capabilities")
                assert cap.status_code == 200, cap.text
                res = client.post(
                    "/v1/assessments",
                    headers={"Authorization": f"Bearer {auth.token_a}"},
                    json={"fixture_id": "demo-sms-001"},
                )
                assert res.status_code == 200, res.text
                body = res.json()
                print("PRAHARI M5 self-test PASSED")
                print(f"  Docs URL (when served): http://127.0.0.1:8000/docs")
                print(f"  Example request: POST /v1/assessments {{\"fixture_id\":\"demo-sms-001\"}}")
                print(f"  Observed mode: {body['detector_mode']} | risk={body['risk']} | score={body['score']} | is_demo={body['is_demo']}")
        finally:
            app.state.store.close()
    return 0


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--serve", action="store_true", help="Serve demo API on 127.0.0.1:8000")
    args = parser.parse_args()

    if not args.serve:
        return run_self_test()

    auth = DemoAuthVerifier()
    settings = Settings(env="demo", detector_mode="cybercore_m4", sync_enabled=True)
    app = create_app(settings=settings, auth_verifier=auth)
    print("PRAHARI M5 Core Backend listening on http://127.0.0.1:8000")
    print("Local docs URL: http://127.0.0.1:8000/docs")
    print("Press Ctrl+C to stop.")
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

from __future__ import annotations

import json
from pathlib import Path
import sys
import tempfile

from fastapi.testclient import TestClient
import pytest

CORE_ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = CORE_ROOT / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from prahari_api.app import create_app
from prahari_api.auth import DemoAuthVerifier
from prahari_api.settings import CONTRACTS_DIR, Settings


def test_startup_refuses_mixed_demo_and_supabase_config() -> None:
    cfg = Settings(env="demo", supabase_url="https://example.supabase.co")
    with pytest.raises(RuntimeError, match="must not mix"):
        cfg.validate_startup()


def test_health_capabilities_assessments_and_security_guards() -> None:
    with tempfile.TemporaryDirectory(dir=str(CORE_ROOT)) as td:
        auth = DemoAuthVerifier()
        cfg = Settings(
            env="demo",
            detector_mode="cybercore_m4",
            sync_enabled=True,
            max_body_bytes=512,
            rate_limit_per_min=50,
            sqlite_path=Path(td) / "test.sqlite3",
        )
        app = create_app(settings=cfg, auth_verifier=auth)
        headers_a = {"Authorization": f"Bearer {auth.token_a}"}
        try:
            with TestClient(app) as client:
                assert client.get("/healthz").json()["status"] == "ok"
                assert client.get("/readyz").json()["status"] == "ready"
                cap = client.get("/v1/capabilities").json()
                assert cap["contract_version"] == "m5.v1"
                assert cap["detector_mode"] == "cybercore_m4"

                # 401 without auth
                assert client.post("/v1/assessments", json={"fixture_id": "demo-sms-001"}).status_code == 401

                # Real M4 mode
                r_m4 = client.post("/v1/assessments", headers=headers_a, json={"fixture_id": "demo-sms-001"})
                assert r_m4.status_code == 200
                b_m4 = r_m4.json()
                assert b_m4["detector_mode"] == "cybercore_m4"
                assert b_m4["risk"] == "high"
                assert b_m4["is_demo"] is False
                assert b_m4["privacy_redacted"] is True

                # Demo mode
                r_demo = client.post("/v1/assessments", headers=headers_a, json={"fixture_id": "demo-sms-001", "mode": "demo"})
                assert r_demo.status_code == 200
                assert r_demo.json()["is_demo"] is True

                # Reject arbitrary text / extra fields without echoing canary
                canary = "RAW_SECRET_CANARY_9911"
                r_bad = client.post(
                    "/v1/assessments",
                    headers=headers_a,
                    json={"fixture_id": "demo-sms-001", "text": canary},
                )
                assert r_bad.status_code == 422
                assert canary not in r_bad.text

                # 415 non-JSON
                assert client.post("/v1/assessments", headers={**headers_a, "Content-Type": "text/plain"}, content="hi").status_code == 415

                # 413 oversize body
                oversize = json.dumps({"fixture_id": "demo-sms-001", "pad": "x" * 600})
                assert client.post("/v1/assessments", headers={**headers_a, "Content-Type": "application/json"}, content=oversize).status_code == 413

                # Export OpenAPI v1 contract and verify paths
                openapi = app.openapi()
                (CONTRACTS_DIR / "openapi.v1.json").write_text(json.dumps(openapi, indent=2), encoding="utf-8")
                assert "/v1/assessments" in openapi["paths"]
                assert "/v1/sync/pull" in openapi["paths"]
        finally:
            app.state.store.close()


def test_missing_m4_engine_returns_503() -> None:
    with tempfile.TemporaryDirectory(dir=str(CORE_ROOT)) as td:
        auth = DemoAuthVerifier()
        cfg = Settings(
            env="demo",
            detector_mode="cybercore_m4",
            m4_engine_dir=Path(td) / "missing_m4",
            sqlite_path=Path(td) / "test503.sqlite3",
        )
        # Force unavailable by removing cybercore from sys.modules temporarily if cached
        cached = {k: sys.modules.pop(k) for k in list(sys.modules) if k == "cybercore" or k.startswith("cybercore.")}
        try:
            app = create_app(settings=cfg, auth_verifier=auth)
            with TestClient(app) as client:
                assert client.get("/readyz").status_code == 503
                res = client.post(
                    "/v1/assessments",
                    headers={"Authorization": f"Bearer {auth.token_a}"},
                    json={"fixture_id": "demo-sms-001"},
                )
                assert res.status_code == 503
            app.state.store.close()
        finally:
            sys.modules.update(cached)

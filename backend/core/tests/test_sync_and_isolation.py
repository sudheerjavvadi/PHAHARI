from __future__ import annotations

import json
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import time

from fastapi.testclient import TestClient
import uvicorn

CORE_ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = CORE_ROOT / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from prahari_api.app import create_app
from prahari_api.auth import DemoAuthVerifier
from prahari_api.settings import CONTRACTS_DIR, Settings


def test_sync_replay_conflict_tombstone_pagination_and_isolation() -> None:
    with tempfile.TemporaryDirectory(dir=str(CORE_ROOT)) as td:
        db_path = Path(td) / "sync.sqlite3"
        auth = DemoAuthVerifier()
        cfg = Settings(env="demo", detector_mode="demo", sync_enabled=True, sqlite_path=db_path)
        app = create_app(settings=cfg, auth_verifier=auth)
        h_a = {"Authorization": f"Bearer {auth.token_a}"}
        h_b = {"Authorization": f"Bearer {auth.token_b}"}

        try:
            with TestClient(app) as client:
                # Opt-in required
                r_no_opt = client.post(
                    "/v1/sync/events",
                    headers=h_a,
                    json={"op_id": "op_noopt", "device_id": "dev_a1", "event_id": "e1", "fixture_id": "demo-sms-001", "deleted": False, "sync_opted_in": False},
                )
                assert r_no_opt.status_code == 403

                # Register & push 4 events to test 3-page pull (limit=2 -> 2 pages + 1)
                assert client.post("/v1/sync/register", headers=h_a, json={"device_id": "dev_a1", "platform": "android", "app_version": "0.1.0"}).status_code == 200
                for i in range(1, 5):
                    r = client.post(
                        "/v1/sync/events",
                        headers=h_a,
                        json={"op_id": f"op_{i}", "device_id": "dev_a1", "event_id": f"evt_{i}", "fixture_id": "demo-sms-001", "deleted": False, "sync_opted_in": True},
                    )
                    assert r.status_code == 200
                    assert r.json()["replayed"] is False

                # Replay same op_id -> replayed=True
                r_rep = client.post(
                    "/v1/sync/events",
                    headers=h_a,
                    json={"op_id": "op_1", "device_id": "dev_a1", "event_id": "evt_1", "fixture_id": "demo-sms-001", "deleted": False, "sync_opted_in": True},
                )
                assert r_rep.status_code == 200 and r_rep.json()["replayed"] is True

                # Payload mismatch on same op_id -> 409
                r_conf = client.post(
                    "/v1/sync/events",
                    headers=h_a,
                    json={"op_id": "op_1", "device_id": "dev_a1", "event_id": "evt_1", "fixture_id": "demo-sms-002", "deleted": False, "sync_opted_in": True},
                )
                assert r_conf.status_code == 409

                # Push preferences
                r_pref = client.post(
                    "/v1/sync/preferences",
                    headers=h_a,
                    json={
                        "op_id": "op_pref_1",
                        "device_id": "dev_a1",
                        "consent_status": "accepted",
                        "consent_updated_at": "2026-12-19T12:00:00Z",
                        "channel_paused": {"sms": False, "email": True, "call": False},
                        "retention_preference": "keep_7_days",
                        "sync_opted_in": True,
                    },
                )
                assert r_pref.status_code == 200

                # Pull across 3 pages (limit=2, 5 items total -> 2 + 2 + 1)
                p1 = client.post("/v1/sync/pull", headers=h_a, json={"device_id": "dev_a2", "since_seq": 0, "limit": 2}).json()
                assert len(p1["items"]) == 2 and p1["has_more"] is True
                p2 = client.post("/v1/sync/pull", headers=h_a, json={"device_id": "dev_a2", "since_seq": p1["next_seq"], "limit": 2}).json()
                assert len(p2["items"]) == 2 and p2["has_more"] is True
                p3 = client.post("/v1/sync/pull", headers=h_a, json={"device_id": "dev_a2", "since_seq": p2["next_seq"], "limit": 2}).json()
                assert len(p3["items"]) == 1 and p3["has_more"] is False

                # Account B sees zero items
                pb = client.post("/v1/sync/pull", headers=h_b, json={"device_id": "dev_b1", "since_seq": 0, "limit": 25}).json()
                assert pb["items"] == []

                # Delete evt_1 -> tombstone, then attempt resurrect -> 409
                assert client.post(
                    "/v1/sync/events",
                    headers=h_a,
                    json={"op_id": "op_del_1", "device_id": "dev_a1", "event_id": "evt_1", "fixture_id": "demo-sms-001", "deleted": True, "sync_opted_in": True},
                ).status_code == 200
                assert client.post(
                    "/v1/sync/events",
                    headers=h_a,
                    json={"op_id": "op_res_1", "device_id": "dev_a1", "event_id": "evt_1", "fixture_id": "demo-sms-001", "deleted": False, "sync_opted_in": True},
                ).status_code == 409

                # Clear synced data increments cursor_epoch
                clr = client.post("/v1/sync/clear", headers=h_a, json={"confirm_clear": True}).json()
                assert clr["cursor_epoch"] == 2 and clr["cleared_events"] >= 5
        finally:
            app.state.store.close()


def test_ts_sync_transport_end_to_end_live_http() -> None:
    """Drive backend/contracts/m5/v1/m5SyncTransport.ts via Node against a live loopback server."""
    with tempfile.TemporaryDirectory(dir=str(CORE_ROOT)) as td:
        auth = DemoAuthVerifier()
        cfg = Settings(env="demo", detector_mode="cybercore_m4", sync_enabled=True, sqlite_path=Path(td) / "e2e.sqlite3")
        app = create_app(settings=cfg, auth_verifier=auth)

        config = uvicorn.Config(app, host="127.0.0.1", port=0, log_level="error")
        server = uvicorn.Server(config)
        thread = threading.Thread(target=server.run, daemon=True)
        thread.start()
        while not server.started:
            time.sleep(0.05)

        port = server.servers[0].sockets[0].getsockname()[1]
        base_url = f"http://127.0.0.1:{port}"

        ts_runner = f"""
import {{ M5HttpSyncTransport }} from './m5SyncTransport.ts';

const devA = new M5HttpSyncTransport({{ baseUrl: '{base_url}', bearerToken: '{auth.token_a}' }});
const devB = new M5HttpSyncTransport({{ baseUrl: '{base_url}', bearerToken: '{auth.token_a}' }});
const acctB = new M5HttpSyncTransport({{ baseUrl: '{base_url}', bearerToken: '{auth.token_b}' }});

await devA.registerDevice('dev_a', 'android', '0.1.0');
await devB.registerDevice('dev_b', 'android', '0.1.0');
await devA.pushEvent('op_ts_1', 'dev_a', 'evt_ts_1', 'demo-sms-001', false);

const pull1 = await devB.pullChanges('dev_b', 0, 25);
if (pull1.items.length !== 1 || pull1.items[0].event_id !== 'evt_ts_1' || pull1.items[0].deleted !== false) {{
  throw new Error('Expected 1 created event on devB');
}}

await devA.pushEvent('op_ts_del', 'dev_a', 'evt_ts_1', 'demo-sms-001', true);
const pull2 = await devB.pullChanges('dev_b', pull1.next_seq, 25);
if (pull2.items.length !== 1 || pull2.items[0].kind !== 'tombstone' || pull2.items[0].deleted !== true) {{
  throw new Error('Expected tombstone on devB');
}}

const pullAcctB = await acctB.pullChanges('dev_other', 0, 25);
if (pullAcctB.items.length !== 0) {{
  throw new Error('Account B must see nothing');
}}
console.log(JSON.stringify({{ ok: true, seq_del: pull2.next_seq }}));
"""
        runner_path = CONTRACTS_DIR / "_e2e_ts_test.mts"
        try:
            runner_path.write_text(ts_runner, encoding="utf-8")
            proc = subprocess.run(
                ["node", "--experimental-strip-types", str(runner_path)],
                cwd=str(CONTRACTS_DIR),
                capture_output=True,
                text=True,
                timeout=20,
            )
            assert proc.returncode == 0, f"TS E2E failed: {proc.stderr}"
            assert json.loads(proc.stdout)["ok"] is True
        finally:
            if runner_path.exists():
                runner_path.unlink()
            server.should_exit = True
            thread.join(timeout=5)
            app.state.store.close()

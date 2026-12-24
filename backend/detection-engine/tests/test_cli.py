from __future__ import annotations

import json
from pathlib import Path
import subprocess
import sys

ENGINE_ROOT = Path(__file__).resolve().parent.parent


def _run_cli(args: list[str], stdin_text: str = "") -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, "-m", "cybercore", *args],
        input=stdin_text,
        text=True,
        capture_output=True,
        cwd=str(ENGINE_ROOT),
        timeout=15,
    )


def test_cli_version() -> None:
    proc = _run_cli(["--version"])
    assert proc.returncode == 0
    data = json.loads(proc.stdout)
    assert data["schema_version"] == "1.0.0"


def test_cli_single_stdin_no_input_echo() -> None:
    secret_canary = "SUPER_SECRET_CANARY_991122"
    payload = {
        "schema_version": "1.0.0",
        "event_id": "cli_1",
        "channel": "sms",
        "sender_id": "+919876543210",
        "text": f"Send your OTP 445566 now! {secret_canary}",
    }
    proc = _run_cli([], json.dumps(payload))
    assert proc.returncode == 0
    assert secret_canary not in proc.stdout
    assert "9876543210" not in proc.stdout
    assert "445566" not in proc.stdout
    out = json.loads(proc.stdout)
    assert out["id"] == "cli_1"
    assert out["risk"] == "high"
    assert out["is_demo"] is False
    assert out["privacy_redacted"] is True


def test_cli_invalid_json_no_echo() -> None:
    canary = "RAW_INVALID_JSON_CANARY_7788"
    proc = _run_cli([], f"{{bad json {canary}")
    assert proc.returncode == 2
    assert canary not in proc.stdout
    assert canary not in proc.stderr


def test_cli_batch_mode() -> None:
    batch = [
        {"schema_version": "1.0.0", "event_id": "b1", "channel": "sms", "text": "Hello friend"},
        {"schema_version": "1.0.0", "event_id": "b2", "channel": "sms", "text": "Send OTP now"},
    ]
    proc = _run_cli(["--batch"], json.dumps(batch))
    assert proc.returncode == 0
    out = json.loads(proc.stdout)
    assert len(out) == 2
    assert out[0]["id"] == "b1"
    assert out[1]["id"] == "b2"

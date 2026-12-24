from __future__ import annotations

import ast
import json
from pathlib import Path
import re

from cybercore.config import DEFAULT_SMS_MODEL_PATH, DEFAULT_URL_MODEL_PATH
from cybercore.engine import CyberCoreEngine
from cybercore.privacy import contains_raw_canary
from cybercore.schemas import AssessmentInput
from training.pii_audit import audit_vocabulary_for_pii

ENGINE_ROOT = Path(__file__).resolve().parent.parent


def test_exported_model_vocabularies_contain_zero_pii() -> None:
    for path in (DEFAULT_SMS_MODEL_PATH, DEFAULT_URL_MODEL_PATH):
        data = json.loads(path.read_text(encoding="utf-8"))
        flagged = audit_vocabulary_for_pii(data["vocabulary"])
        assert flagged == [], f"{path.name} flagged PII tokens: {flagged}"


def test_engine_never_leaks_canaries_in_output() -> None:
    engine = CyberCoreEngine()
    canaries = [
        "9876543210",
        "victim.person@example.com",
        "victim@okicici",
        "994411",
        "tok_secret_98765",
        "4532 1234 5678 9012",
    ]
    inp = AssessmentInput(
        event_id="sec_canary_1",
        channel="email",
        sender_id="victim.person@example.com",
        subject="Action needed for 4532 1234 5678 9012",
        text=(
            "Send OTP 994411 to 9876543210 or pay victim@okicici via "
            "https://evil.example/auth?token=tok_secret_98765"
        ),
    )
    out_json = engine.assess(inp).model_dump_json()
    leaked = contains_raw_canary(out_json, canaries)
    assert leaked == [], f"Canaries leaked in output: {leaked}"


def test_runtime_has_no_unsafe_deserialization_or_network_calls() -> None:
    """Static AST/regex security check over runtime cybercore/ and android_adapter/."""
    forbidden_imports = {"pickle", "joblib", "marshal", "requests", "urllib.request", "http.client", "socket", "subprocess"}
    forbidden_calls = {"eval", "exec"}
    for py_file in (ENGINE_ROOT / "cybercore").glob("*.py"):
        tree = ast.parse(py_file.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    assert alias.name not in forbidden_imports, f"{py_file.name} imports {alias.name}"
            elif isinstance(node, ast.ImportFrom):
                mod = node.module or ""
                assert mod not in forbidden_imports, f"{py_file.name} imports from {mod}"
            elif isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
                assert node.func.id not in forbidden_calls, f"{py_file.name} calls {node.func.id}"

    # Ensure TS/Kotlin adapters contain no fetch() or hardcoded secrets
    secret_re = re.compile(r"(?:sk_live|AIza[0-9A-Za-z\-_]{20,}|ghp_[0-9A-Za-z]{20,})")
    for adapter_file in (ENGINE_ROOT / "android_adapter").rglob("*"):
        if adapter_file.is_file():
            content = adapter_file.read_text(encoding="utf-8")
            assert "fetch(" not in content, f"{adapter_file.name} must not call fetch()"
            assert not secret_re.search(content), f"{adapter_file.name} matched secret pattern"

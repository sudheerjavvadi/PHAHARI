"""CLI entrypoint for `python -m cybercore`.

Reads JSON from stdin (single object or JSON array with --batch),
runs offline assessment, and prints sanitized AssessmentOutput JSON with NO input echo.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys

from cybercore.config import DEFAULT_SMS_MODEL_PATH, DEFAULT_URL_MODEL_PATH, ENGINE_VERSION, RULE_VERSION, SCHEMA_VERSION
from cybercore.engine import CyberCoreEngine
from cybercore.schemas import AssessmentInput

MAX_STDIN_BYTES = 1_048_576  # 1 MiB


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="cybercore",
        description="PRAHARI M4 CyberCore offline detection CLI (stdin JSON -> stdout JSON, no input echo).",
    )
    parser.add_argument("--batch", action="store_true", help="Read a JSON array of inputs from stdin.")
    parser.add_argument("--no-ml", action="store_true", help="Disable ML inference and run rules-only fallback.")
    parser.add_argument("--sms-model", type=Path, default=DEFAULT_SMS_MODEL_PATH, help="Path to SMS linear model JSON.")
    parser.add_argument("--url-model", type=Path, default=DEFAULT_URL_MODEL_PATH, help="Path to URL linear model JSON.")
    parser.add_argument("--version", action="store_true", help="Print engine/schema/rule versions and exit.")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if args.version:
        print(json.dumps({
            "engine_version": ENGINE_VERSION,
            "schema_version": SCHEMA_VERSION,
            "rule_version": RULE_VERSION,
        }))
        return 0

    raw = sys.stdin.read(MAX_STDIN_BYTES + 1)
    if len(raw.encode("utf-8")) > MAX_STDIN_BYTES:
        print(json.dumps({"error": "stdin_exceeds_limit", "max_bytes": MAX_STDIN_BYTES}), file=sys.stderr)
        return 2
    if not raw.strip():
        print(json.dumps({"error": "empty_stdin"}), file=sys.stderr)
        return 2

    try:
        payload = json.loads(raw)
    except json.JSONDecodeError:
        # Never echo raw input on parse failure
        print(json.dumps({"error": "invalid_json"}), file=sys.stderr)
        return 2

    sms_path = None if args.no_ml else args.sms_model
    url_path = None if args.no_ml else args.url_model
    engine = CyberCoreEngine(sms_model_path=sms_path, url_model_path=url_path)

    if args.batch:
        if not isinstance(payload, list):
            print(json.dumps({"error": "expected_json_array"}), file=sys.stderr)
            return 2
        results = []
        for item in payload:
            try:
                inp = AssessmentInput.model_validate(item)
                if args.no_ml:
                    inp = inp.model_copy(update={"enable_ml": False})
                results.append(engine.assess(inp).model_dump())
            except Exception as exc:
                results.append({"error": "validation_error", "detail": type(exc).__name__})
        print(json.dumps(results, ensure_ascii=False))
        return 0

    try:
        inp = AssessmentInput.model_validate(payload)
        if args.no_ml:
            inp = inp.model_copy(update={"enable_ml": False})
    except Exception as exc:
        print(json.dumps({"error": "validation_error", "detail": type(exc).__name__}), file=sys.stderr)
        return 2

    out = engine.assess(inp)
    print(json.dumps(out.model_dump(), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

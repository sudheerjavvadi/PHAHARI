from __future__ import annotations

import json
from pathlib import Path
import subprocess

from cybercore.config import DEFAULT_SMS_MODEL_PATH, DEFAULT_URL_MODEL_PATH
from cybercore.engine import CyberCoreEngine
from cybercore.privacy import contains_raw_canary
from cybercore.schemas import AssessmentInput

ENGINE_ROOT = Path(__file__).resolve().parent.parent


def test_golden_fixtures_python_and_ml_sensitivity() -> None:
    raw = json.loads((ENGINE_ROOT / "contracts" / "golden_fixtures.v1.json").read_text(encoding="utf-8"))
    engine = CyberCoreEngine()

    for fx in raw["fixtures"]:
        inp = AssessmentInput.model_validate(fx["input"])
        out = engine.assess(inp)
        exp = fx["expected"]

        assert out.risk in exp["risk_in"], f"{fx['id']}: got risk={out.risk}"
        if "exact_score" in exp:
            assert out.score == exp["exact_score"], f"{fx['id']}: got score={out.score}"
        if "min_score" in exp:
            assert out.score is not None and out.score >= exp["min_score"], f"{fx['id']}: score={out.score}"
        if "max_score" in exp:
            assert out.score is not None and out.score <= exp["max_score"], f"{fx['id']}: score={out.score}"

        codes = {f.code for f in out.findings}
        for req_code in exp.get("required_finding_codes", []):
            assert req_code in codes, f"{fx['id']}: missing finding {req_code}"
        for req_unavail in exp.get("required_unavailable_checks", []):
            assert req_unavail in out.unavailable_checks, f"{fx['id']}: missing unavailable {req_unavail}"

        out_json = out.model_dump_json()
        canaries = exp.get("canaries_forbidden", [])
        assert contains_raw_canary(out_json, canaries) == [], f"{fx['id']}: canary leaked"

        if exp.get("ml_sensitive"):
            no_ml_out = engine.assess(inp.model_copy(update={"enable_ml": False}))
            assert out.ml_used is True
            assert no_ml_out.ml_used is False
            assert out.score != no_ml_out.score, f"{fx['id']}: ML-sensitive fixture did not change when ML disabled"


def test_python_vs_typescript_android_adapter_parity() -> None:
    """Execute Node.js on android_adapter/ts/cybercoreInference.ts and verify exact parity."""
    raw = json.loads((ENGINE_ROOT / "contracts" / "golden_fixtures.v1.json").read_text(encoding="utf-8"))
    tol = float(raw["score_tolerance"])
    engine = CyberCoreEngine()

    node_script = """
import fs from 'node:fs';
import {
  assessOfflineTS,
  scoreLinearArtifact,
  validateLinearArtifact,
} from './cybercoreInference.ts';

const smsRaw = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const urlRaw = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const fixtures = JSON.parse(fs.readFileSync(process.argv[4], 'utf8')).fixtures;

const smsModel = validateLinearArtifact(smsRaw);
const urlModel = validateLinearArtifact(urlRaw);
if (!smsModel || !urlModel) {
  console.error('Artifact validation failed in TS');
  process.exit(1);
}

const results = fixtures.map((fx) => {
  const out = assessOfflineTS(fx.input, smsModel, urlModel);
  const ml = fx.input.text ? scoreLinearArtifact(smsModel, fx.input.text) : null;
  return { id: fx.id, out, ml };
});
console.log(JSON.stringify(results));
"""
    runner_path = ENGINE_ROOT / "android_adapter" / "ts" / "_parity_check.mts"
    try:
        runner_path.write_text(node_script, encoding="utf-8")
        proc = subprocess.run(
            [
                "node",
                "--experimental-strip-types",
                str(runner_path),
                str(DEFAULT_SMS_MODEL_PATH),
                str(DEFAULT_URL_MODEL_PATH),
                str(ENGINE_ROOT / "contracts" / "golden_fixtures.v1.json"),
            ],
            cwd=str(ENGINE_ROOT),
            capture_output=True,
            text=True,
            timeout=20,
        )
        assert proc.returncode == 0, f"Node parity runner failed: {proc.stderr}"
        ts_results = {item["id"]: item for item in json.loads(proc.stdout)}

        for fx in raw["fixtures"]:
            fid = fx["id"]
            inp = AssessmentInput.model_validate(fx["input"])
            py_out = engine.assess(inp)
            ts_item = ts_results[fid]
            ts_out = ts_item["out"]

            # Exact ML raw margin & probability parity
            if inp.text and engine.sms_model is not None:
                py_ml = engine.sms_model.score_text(inp.text)
                ts_ml = ts_item["ml"]
                assert abs(py_ml.raw_margin - ts_ml["raw_margin"]) <= tol, f"{fid}: margin mismatch {py_ml.raw_margin} vs {ts_ml['raw_margin']}"
                assert abs(py_ml.probability - ts_ml["probability"]) <= tol, f"{fid}: prob mismatch {py_ml.probability} vs {ts_ml['probability']}"

            assert py_out.risk == ts_out["risk"], f"{fid}: risk mismatch py={py_out.risk} ts={ts_out['risk']}"
            assert py_out.score == ts_out["score"], f"{fid}: score mismatch py={py_out.score} ts={ts_out['score']}"
            assert py_out.ml_used == ts_out["ml_used"], f"{fid}: ml_used mismatch"
    finally:
        if runner_path.exists():
            runner_path.unlink()

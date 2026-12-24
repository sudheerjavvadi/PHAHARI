# M4 Integration Instructions (For M5 Backend & M1–M3 Mobile)

## 1. M5 (FastAPI) Integration
- Import `CyberCoreEngine`, `AssessmentInput`, `AssessmentOutput` directly from `cybercore`, or invoke `python -m cybercore` via stdin/stdout JSON.
- Validate payloads against `contracts/assessment_input.schema.json` and `contracts/assessment_output.schema.json` (`schema_version: "1.0.0"`).
- Verify integration using `contracts/golden_fixtures.v1.json` (`13` fixtures covering OTP harvest vs genuine advisory, deceptive URLs, IDN confusables, call metadata-only, missing email headers, paused channel, and ML sensitivity).
- Outputs have `is_demo: false` and `privacy_redacted: true`. Raw message text, OTPs, phones, emails, UPI IDs, and tokenized URL queries are never returned.

## 2. M1–M3 (React Native / Android) Offline Integration
- **TypeScript (`android_adapter/ts/`):** Import `assessOfflineTS`, `validateLinearArtifact`, and `scoreLinearArtifact` from `cybercoreInference.ts`. Bundle `artifacts/sms_linear_v1.json` (`290 KB`) and `artifacts/url_linear_v1.json` (`216 KB`) as read-only JSON assets.
- **Kotlin (`android_adapter/kotlin/`):** Use `CyberCoreInference.scoreText` with `LinearModelArtifact` for native Android scoring.
- **Mapping to M1–M3 `ThreatEvent`:** `CyberCoreOutput` fields (`id`, `channel`, `source_alias`, `captured_at`, `category`, `risk`, `score`, `analysis_status`, `content_availability`, `findings`, `unavailable_checks`, `recommended_action`, `rule_version`, `is_demo`) map 1:1 through `data/mappers/eventApiMapper.ts` (`mapRawPayloadToThreatEvent`).
- **Fallback:** If model JSON is missing or fails validation, pass `null` to `assessOfflineTS` to fall back cleanly to deterministic rules (`ml_used: false`, `ml_text_classifier` in `unavailable_checks`).

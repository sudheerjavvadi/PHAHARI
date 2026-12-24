"""PRAHARI M4 CyberCore orchestration engine."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

from cybercore.config import (
    DEFAULT_SMS_MODEL_PATH,
    DEFAULT_URL_MODEL_PATH,
    RULE_VERSION,
    SCHEMA_VERSION,
    risk_from_score,
)
from cybercore.ml_inference import LinearModelArtifact
from cybercore.phone_analysis import analyze_sender_offline
from cybercore.privacy import redact_for_alias
from cybercore.rules import evaluate_rules
from cybercore.schemas import AssessmentInput, AssessmentOutput, ContentAvailability, Finding
from cybercore.url_analysis import extract_urls


def _recommended_action(risk: str, channel: str) -> str:
    if risk == "high":
        return (
            "Do not reply, tap links, share OTPs/PINs, or install remote-access apps. "
            "Verify directly using an official app or trusted helpline."
        )
    if risk == "suspicious":
        return (
            f"Treat this {channel} with caution. Independently verify the sender before taking action or opening links."
        )
    if risk == "low_observed_risk":
        return (
            "No strong scam indicators were observed offline. Stay cautious with unexpected requests."
        )
    return "Insufficient evidence to assess risk offline. Review carefully before acting."


class CyberCoreEngine:
    """Offline detection engine combining deterministic rules and compact ML models."""

    def __init__(
        self,
        sms_model_path: Path | None = DEFAULT_SMS_MODEL_PATH,
        url_model_path: Path | None = DEFAULT_URL_MODEL_PATH,
    ) -> None:
        self.sms_model: LinearModelArtifact | None = None
        self.url_model: LinearModelArtifact | None = None
        self.model_load_errors: list[str] = []

        if sms_model_path is not None:
            try:
                self.sms_model = LinearModelArtifact.from_file(sms_model_path)
            except Exception as exc:
                self.model_load_errors.append(f"sms_model_unavailable: {type(exc).__name__}")

        if url_model_path is not None:
            try:
                self.url_model = LinearModelArtifact.from_file(url_model_path)
            except Exception as exc:
                self.model_load_errors.append(f"url_model_unavailable: {type(exc).__name__}")

    def assess(self, inp: AssessmentInput) -> AssessmentOutput:
        captured_at = inp.captured_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        safe_alias = redact_for_alias(inp.source_alias or inp.sender_id, inp.channel)

        content_availability: ContentAvailability = (
            "metadata_only" if inp.channel == "call" else ("preview_only" if (inp.text or inp.subject) else "unavailable")
        )

        if inp.user_paused:
            return AssessmentOutput(
                schema_version=SCHEMA_VERSION,
                id=inp.event_id,
                channel=inp.channel,
                source_alias=safe_alias,
                captured_at=captured_at,
                category="unknown",
                risk="inconclusive",
                score=None,
                analysis_status="unavailable",
                content_availability=content_availability,
                findings=[
                    Finding(
                        code="CHANNEL_PAUSED_BY_USER",
                        plugin="cybercore.engine",
                        status="skipped",
                        explanation="Channel analysis is paused by user preference.",
                    )
                ],
                unavailable_checks=["all_checks_paused"],
                limitations=["User paused analysis for this channel."],
                recommended_action=_recommended_action("inconclusive", inp.channel),
                rule_version=RULE_VERSION,
                model_version=None,
                ml_used=False,
                ml_raw_margin=None,
                is_demo=False,
                privacy_redacted=True,
            )

        rule_eval = evaluate_rules(inp)
        sender_eval = analyze_sender_offline(inp.sender_id, inp.locale_profile)

        findings = list(rule_eval.findings)
        unavailable_checks = list(rule_eval.unavailable_checks)
        limitations = list(rule_eval.limitations)
        for lim in sender_eval.limitations:
            if lim not in limitations:
                limitations.append(lim)

        if rule_eval.rule_score is None:
            return AssessmentOutput(
                schema_version=SCHEMA_VERSION,
                id=inp.event_id,
                channel=inp.channel,
                source_alias=safe_alias,
                captured_at=captured_at,
                category=rule_eval.category,
                risk="inconclusive",
                score=None,
                analysis_status="partial" if unavailable_checks else "complete",
                content_availability=content_availability,
                findings=findings,
                unavailable_checks=unavailable_checks,
                limitations=limitations,
                recommended_action=_recommended_action("inconclusive", inp.channel),
                rule_version=RULE_VERSION,
                model_version=None,
                ml_used=False,
                ml_raw_margin=None,
                is_demo=False,
                privacy_redacted=True,
            )

        combined_score = rule_eval.rule_score
        ml_used = False
        model_version: str | None = None
        ml_raw_margin: float | None = None

        text_for_ml = " ".join(
            p for p in (inp.subject, inp.text, inp.call_metadata.user_reported_context if inp.call_metadata else None) if p
        ).strip()

        if inp.enable_ml:
            if self.sms_model is not None and text_for_ml:
                ml_res = self.sms_model.score_text(text_for_ml)
                ml_used = True
                model_version = ml_res.model_version
                ml_raw_margin = ml_res.raw_margin
                if ml_res.predicted_positive:
                    # Spam alone cannot prove fraud: cap ML-only boost at suspicious band unless strong fraud rules exist
                    ml_boost = int(round(ml_res.probability * 38))
                    if rule_eval.has_strong_fraud_signal:
                        combined_score = min(100, combined_score + ml_boost)
                    else:
                        combined_score = min(55, max(combined_score, ml_boost))
                    findings.append(
                        Finding(
                            code="ML_SPAM_RISK_SIGNAL",
                            plugin="cybercore.ml_inference",
                            status="ok",
                            explanation="Offline text classifier observed spam/promotional or unsolicited message patterns.",
                        )
                    )
            elif self.sms_model is None:
                unavailable_checks.append("ml_text_classifier")
                limitations.append("Offline ML text model unavailable; fell back to deterministic rules.")

            # URL ML check on extracted URLs
            urls = extract_urls(text_for_ml)
            if urls and self.url_model is not None:
                max_url_prob = 0.0
                for u in urls[:5]:
                    u_res = self.url_model.score_text(u)
                    max_url_prob = max(max_url_prob, u_res.probability)
                    if not ml_used:
                        ml_used = True
                        model_version = u_res.model_version
                        ml_raw_margin = u_res.raw_margin
                if max_url_prob >= self.url_model.threshold:
                    combined_score = min(100, combined_score + int(round(max_url_prob * 30)))
                    findings.append(
                        Finding(
                            code="ML_URL_PHISHING_SIGNAL",
                            plugin="cybercore.ml_inference",
                            status="ok",
                            explanation="Offline URL classifier flagged lexical/structural phishing patterns in an embedded link.",
                        )
                    )
            elif urls and self.url_model is None:
                unavailable_checks.append("ml_url_classifier")

        risk = risk_from_score(combined_score)
        analysis_status = "partial" if unavailable_checks else "complete"

        return AssessmentOutput(
            schema_version=SCHEMA_VERSION,
            id=inp.event_id,
            channel=inp.channel,
            source_alias=safe_alias,
            captured_at=captured_at,
            category=rule_eval.category,
            risk=risk,  # type: ignore[arg-type]
            score=combined_score,
            analysis_status=analysis_status,
            content_availability=content_availability,
            findings=findings,
            unavailable_checks=unavailable_checks,
            limitations=limitations,
            recommended_action=_recommended_action(risk, inp.channel),
            rule_version=RULE_VERSION,
            model_version=model_version,
            ml_used=ml_used,
            ml_raw_margin=ml_raw_margin,
            is_demo=False,
            privacy_redacted=True,
        )


def assess_event(payload: dict) -> dict:
    """Convenience function for library callers."""
    engine = CyberCoreEngine()
    inp = AssessmentInput.model_validate(payload)
    return engine.assess(inp).model_dump()

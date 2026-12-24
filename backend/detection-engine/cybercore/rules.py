"""Original offline detection rules derived from NCSC/Ofcom/CERT-In/RBI/FTC guidance.

Key design invariants:
- Distinguishes genuine OTP warnings ("Never share your OTP") from OTP harvesting ("Send/Share your OTP now").
- Deduplicates correlated evidence within the same rule family.
- Country, language, and unfamiliar numbers alone never trigger a risk verdict.
- Unsupported languages, missing email headers, and call metadata-only inputs record explicit limitations.
"""

from __future__ import annotations

from dataclasses import dataclass
import re

from cybercore.schemas import AssessmentInput, EventCategory, Finding
from cybercore.text_norm import detect_script_profile, normalize_text
from cybercore.url_analysis import analyze_url_offline, extract_urls


@dataclass(frozen=True)
class RuleEvaluation:
    rule_score: int | None
    category: EventCategory
    findings: list[Finding]
    unavailable_checks: list[str]
    limitations: list[str]
    has_strong_fraud_signal: bool


# --- Pattern families ---
# Genuine OTP protective advisory (should NOT be flagged as OTP theft)
_GENUINE_OTP_ADVISORY_RE = re.compile(
    r"(?i)\b(?:never|do\s+not|don'?t)\s+(?:share|disclose|forward|tell)\b.{0,40}\b(?:otp|pin|cvv|mpin|password|code)\b"
    r"|\b(?:otp|pin|cvv)\b.{0,30}\b(?:never|do\s+not|don'?t)\s+share\b"
    r"|\bbank\s+never\s+asks\s+for\s+(?:otp|pin|password)\b"
)

# Active OTP / credential harvesting
_OTP_HARVEST_RE = re.compile(
    r"(?i)\b(?:send|share|provide|enter|verify|confirm|tell|reply\s+with|forward)\s+(?:me\s+)?(?:your\s+)?(?:the\s+)?(?:otp|one[\s\-]?time[\s\-]?password|mpin|cvv|atm\s*pin|upi\s*pin)\b"
    r"|\b(?:otp|pin|cvv)\s+(?:now|immediately|to\s+complete|to\s+verify|to\s+avoid|bhejo|bhejein|cheppandi|pampandi)\b"
)

# Coercion / urgency / account suspension threats
_COERCION_URGENCY_RE = re.compile(
    r"(?i)\b(?:account\s+(?:will\s+be\s+)?(?:block(?:ed)?|suspend(?:ed)?|frozen|closed|deactivated)|"
    r"kyc\s+(?:expired|suspended|pending|update\s+immediately)|"
    r"pan\s+card\s+(?:blocked|suspended)|"
    r"electricity\s+(?:will\s+be\s+)?disconnected|"
    r"legal\s+action|arrest\s+warrant|police\s+case|cbi|cyber\s+crime\s+notice|"
    r"within\s+(?:\d+\s*(?:hours?|hrs?|minutes?|mins?)|today)|"
    r"turant|abhi\s+verify|ventane)\b"
)

# Reward / lottery / job bait
_BAIT_RE = re.compile(
    r"(?i)\b(?:congratulations|you\s+(?:have\s+)?won|prize\s+money|lottery|jackpot|"
    r"cashback\s+claimed|free\s+gift|part[\s\-]?time\s+job|earn\s+(?:rs\.?|inr|\$)?\s*\d+\s*daily|"
    r"work\s+from\s+home\s+offer)\b"
)

# Remote access / screen share coercion
_REMOTE_ACCESS_RE = re.compile(
    r"(?i)\b(?:anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|share\s+your\s+screen|download\s+support\s+app)\b"
)

# Payment / UPI / refund lure
_PAYMENT_LURE_RE = re.compile(
    r"(?i)\b(?:approve\s+(?:the\s+)?(?:upi|collect|payment)\s+request|enter\s+(?:upi\s+)?pin\s+to\s+receive|"
    r"scan\s+qr\s+to\s+receive|refund\s+pending|claim\s+refund)\b"
)

# Impersonation cues
_IMPERSONATION_RE = re.compile(
    r"(?i)\b(?:rbi|reserve\s+bank|income\s+tax|irs|hmrc|customs|trai|uidai|aadhaar|"
    r"hdfc\s+desk|sbi\s+kyc|fedex\s+parcel|india\s+post|dhl\s+customs)\b"
)

# Category keywords
_CATEGORY_KEYWORDS: list[tuple[EventCategory, re.Pattern[str]]] = [
    ("authentication", re.compile(r"(?i)\b(?:otp|verification\s+code|2fa|login\s+code|mpin)\b")),
    ("banking", re.compile(r"(?i)\b(?:bank|kyc|account|debit|credit\s+card|atm|pan\s+card|ifsc)\b")),
    ("payments", re.compile(r"(?i)\b(?:upi|paytm|phonepe|gpay|refund|wallet|transfer|collect\s+request)\b")),
    ("delivery", re.compile(r"(?i)\b(?:parcel|package|delivery|courier|customs|fedex|dhl|india\s+post|usps)\b")),
    ("utility", re.compile(r"(?i)\b(?:electricity|power\s+bill|water\s+bill|gas\s+connection|broadband)\b")),
    ("authority", re.compile(r"(?i)\b(?:police|cbi|court|warrant|tax|irs|hmrc|trai|rbi|uidai|aadhaar)\b")),
    ("lottery", re.compile(r"(?i)\b(?:lottery|prize|won|jackpot|lucky\s+draw)\b")),
    ("job", re.compile(r"(?i)\b(?:job\s+offer|part[\s\-]?time|earn\s+daily|work\s+from\s+home|recruitment)\b")),
    ("invoice", re.compile(r"(?i)\b(?:invoice|receipt|billing\s+statement|order\s+#)\b")),
    ("promotion", re.compile(r"(?i)\b(?:sale|discount|offer|promo|coupon|subscribe)\b")),
]


def infer_category(text: str, channel: str) -> EventCategory:
    if not text.strip():
        return "unknown"
    for cat, pattern in _CATEGORY_KEYWORDS:
        if pattern.search(text):
            return cat
    if channel == "call":
        return "unknown"
    return "personal"


def evaluate_rules(inp: AssessmentInput) -> RuleEvaluation:
    """Run deterministic offline rules and return deduplicated findings & rule score."""
    findings: list[Finding] = []
    unavailable_checks: list[str] = []
    limitations: list[str] = []
    family_scores: dict[str, int] = {}

    combined_parts: list[str] = []
    if inp.subject:
        combined_parts.append(inp.subject)
    if inp.text:
        combined_parts.append(inp.text)
    if inp.call_metadata and inp.call_metadata.user_reported_context:
        combined_parts.append(inp.call_metadata.user_reported_context)

    raw_combined = " ".join(combined_parts).strip()
    norm_text = normalize_text(raw_combined, lowercase=True, collapse_whitespace=True)

    # Channel-specific availability & limitations
    if inp.channel == "email" and not inp.email_headers:
        unavailable_checks.append("email_header_spf_dkim_dmarc")
        limitations.append("Email authentication headers (SPF/DKIM/DMARC) were not provided.")

    if inp.channel == "call":
        unavailable_checks.append("live_audio_call_screening")
        limitations.append("Call assessment uses metadata and user-reported context only; no audio is recorded.")

    if not raw_combined:
        limitations.append("No message text or call context was provided for content analysis.")
        return RuleEvaluation(
            rule_score=None,
            category="unknown",
            findings=[
                Finding(
                    code="INSUFFICIENT_CONTENT",
                    plugin="cybercore.rules",
                    status="unavailable",
                    explanation="Insufficient text or context to assess content risk offline.",
                )
            ],
            unavailable_checks=unavailable_checks,
            limitations=limitations,
            has_strong_fraud_signal=False,
        )

    # Script / language limitation notice (non-punitive)
    scripts = detect_script_profile(raw_combined)
    if scripts["other_non_ascii"]:
        limitations.append("Message contains scripts outside primary IN/US English, Hindi, and Telugu profiles.")

    # 1. URL / Deceptive Link analysis (deduplicated by signal code)
    urls = extract_urls(raw_combined)
    seen_url_codes: set[str] = set()
    url_family_max = 0
    for url in urls[:10]:
        for sig in analyze_url_offline(url):
            if sig.code not in seen_url_codes:
                seen_url_codes.add(sig.code)
                findings.append(
                    Finding(
                        code=sig.code,
                        plugin="cybercore.url_analysis",
                        status="ok",
                        explanation=sig.explanation,
                    )
                )
            url_family_max = max(url_family_max, sig.weight)
    if url_family_max > 0:
        family_scores["url"] = min(45, url_family_max + (5 * max(0, len(seen_url_codes) - 1)))

    # 2. OTP request vs genuine OTP warning
    is_genuine_otp_advisory = bool(_GENUINE_OTP_ADVISORY_RE.search(norm_text))
    text_without_advisory = _GENUINE_OTP_ADVISORY_RE.sub(" ", norm_text) if is_genuine_otp_advisory else norm_text
    is_otp_harvest = bool(_OTP_HARVEST_RE.search(text_without_advisory))

    if is_genuine_otp_advisory and not is_otp_harvest:
        findings.append(
            Finding(
                code="GENUINE_OTP_ADVISORY",
                plugin="cybercore.rules.otp",
                status="ok",
                explanation="Message advises not to share an OTP or PIN, consistent with legitimate security warnings.",
            )
        )
    elif is_otp_harvest:
        family_scores["otp_harvest"] = 50
        findings.append(
            Finding(
                code="OTP_OR_PIN_HARVESTING",
                plugin="cybercore.rules.otp",
                status="ok",
                explanation="Message asks the recipient to send, share, or enter an OTP, PIN, or CVV.",
            )
        )

    # 3. Remote access / screen-share coercion
    if _REMOTE_ACCESS_RE.search(norm_text):
        family_scores["remote_access"] = 55
        findings.append(
            Finding(
                code="REMOTE_ACCESS_APP_COERCION",
                plugin="cybercore.rules.coercion",
                status="ok",
                explanation="Mentions remote-access or screen-sharing tools commonly abused in support/bank scams.",
            )
        )

    # 4. Payment / UPI collect / refund lure
    if _PAYMENT_LURE_RE.search(norm_text):
        family_scores["payment_lure"] = 45
        findings.append(
            Finding(
                code="PAYMENT_OR_UPI_LURE",
                plugin="cybercore.rules.payments",
                status="ok",
                explanation="Requests PIN entry, QR scan, or collect approval to 'receive' money or a refund.",
            )
        )

    # 5. Coercion / urgency / suspension threat
    if _COERCION_URGENCY_RE.search(norm_text):
        family_scores["coercion"] = 30
        findings.append(
            Finding(
                code="COERCION_URGENCY_THREAT",
                plugin="cybercore.rules.coercion",
                status="ok",
                explanation="Uses urgent account suspension, disconnection, or legal-action threats to pressure action.",
            )
        )

    # 6. Impersonation cues
    if _IMPERSONATION_RE.search(norm_text) and (url_family_max > 0 or is_otp_harvest or "coercion" in family_scores):
        family_scores["impersonation"] = 20
        findings.append(
            Finding(
                code="INSTITUTION_IMPERSONATION_CUE",
                plugin="cybercore.rules.impersonation",
                status="ok",
                explanation="Combines institutional/brand references with unverified links, urgency, or credential requests.",
            )
        )

    # 7. Reward / lottery / job bait
    if _BAIT_RE.search(norm_text):
        family_scores["bait"] = 28
        findings.append(
            Finding(
                code="REWARD_OR_JOB_BAIT",
                plugin="cybercore.rules.bait",
                status="ok",
                explanation="Contains unsolicited prize, lottery, or guaranteed daily-income job claims.",
            )
        )

    if not findings:
        findings.append(
            Finding(
                code="NO_HIGH_RISK_RULE_MATCH",
                plugin="cybercore.rules",
                status="ok",
                explanation="No known deceptive link, OTP-harvesting, or coercion rule patterns matched offline.",
            )
        )

    total_score = min(100, sum(family_scores.values()))
    has_strong_fraud = (
        "otp_harvest" in family_scores
        or "remote_access" in family_scores
        or "payment_lure" in family_scores
        or family_scores.get("url", 0) >= 35
        or total_score >= 60
    )

    category = infer_category(norm_text, inp.channel)
    return RuleEvaluation(
        rule_score=total_score,
        category=category,
        findings=findings,
        unavailable_checks=unavailable_checks,
        limitations=limitations,
        has_strong_fraud_signal=has_strong_fraud,
    )

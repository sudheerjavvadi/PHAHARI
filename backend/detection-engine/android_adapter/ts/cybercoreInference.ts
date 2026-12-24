/**
 * PRAHARI M4 CyberCore — TypeScript Offline Inference Adapter
 *
 * Implements bit-for-bit parity with Python `cybercore` for:
 * - Privacy redaction
 * - NFKC normalization + invisible character stripping
 * - Word + char_wb n-gram extraction
 * - Sublinear TF-IDF + L2 normalization + linear dot + Platt sigmoid
 * - Deterministic offline rules & fallback when ML artifact is missing/corrupt
 */

import type {
  CyberCoreInput,
  CyberCoreOutput,
  EventCategory,
  Finding,
  LinearModelArtifact,
  MLScoreResult,
  RiskLevel,
} from './cybercoreTypes.ts';

export const RULE_VERSION = 'cybercore-m4-v1.0.0';

const INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g;
const WHITESPACE_RE = /\s+/g;
const WORD_TOKEN_RE = /[a-z0-9_<>]{2,}/g;

const URL_TOKEN_RE = /(https?:\/\/[^\s/?#]+(?:\/[^\s?#]*)?)(\?[^\s#]*)?(#[^\s]*)?/gi;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const UPI_ID_RE =
  /\b[A-Za-z0-9.\-_]{2,64}@(?:ok[a-z]+|ybl|ibl|axl|paytm|upi|sbi|hdfcbank|icici|kotak|axisbank|apl|fbl)\b/gi;
const CARD_LIKE_RE = /\b(?:\d[ -]?){13,19}\b/g;
const OTP_CONTEXT_RE =
  /\b(otp|one[\s-]?time[\s-]?pass(?:word|code)?|verification\s+code|pin|cvv|mpin)\s*(?:is|:|-|=)?\s*([0-9]{4,8})\b/gi;
const PHONE_RE = /(?:(?:\+|00)\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?){2,3}\d{3,5}/g;
const SECRET_KV_RE = /\b(token|auth|session|key|secret|password|passwd|pwd|bearer|code)=([^\s&;,]+)/gi;
const AMOUNT_RE = /(?:rs\.?|inr|₹|\$|usd|£|gbp)\s*\d[\d,]*(?:\.\d{1,2})?/gi;
const STANDALONE_NUM_RE = /(?<!\d)\d{4,8}(?!\d)/g;

export function redactForInference(text: string): string {
  if (!text) return '';
  let out = text.replace(URL_TOKEN_RE, (_m, base: string, query?: string) =>
    query ? `${base}?<REDACTED_QUERY>` : base,
  );
  out = out.replace(SECRET_KV_RE, (_m, k: string) => `${k}=<REDACTED_SECRET>`);
  out = out.replace(UPI_ID_RE, '<UPI_ID>');
  out = out.replace(EMAIL_RE, '<EMAIL>');
  out = out.replace(CARD_LIKE_RE, '<CARD_NUM>');
  out = out.replace(OTP_CONTEXT_RE, (_m, label: string) => `${label} <OTP_CODE>`);
  out = out.replace(PHONE_RE, '<PHONE>');
  out = out.replace(AMOUNT_RE, '<AMOUNT>');
  out = out.replace(STANDALONE_NUM_RE, '<NUM_CODE>');
  return out;
}

export function normalizeText(
  text: string,
  lowercase = true,
  collapseWhitespace = true,
): string {
  let out = text.normalize('NFKC').replace(INVISIBLE_RE, '');
  if (lowercase) out = out.toLowerCase();
  if (collapseWhitespace) out = out.replace(WHITESPACE_RE, ' ').trim();
  return out;
}

export function extractNgrams(
  text: string,
  wordRange: readonly [number, number] = [1, 2],
  charRange: readonly [number, number] = [3, 5],
): string[] {
  const features: string[] = [];
  const words = text.match(WORD_TOKEN_RE) ?? [];
  for (let n = wordRange[0]; n <= wordRange[1]; n++) {
    for (let i = 0; i <= words.length - n; i++) {
      features.push('w:' + words.slice(i, i + n).join(' '));
    }
  }
  for (const word of text.split(' ')) {
    if (!word) continue;
    const padded = ` ${word} `;
    for (let n = charRange[0]; n <= charRange[1]; n++) {
      if (padded.length < n) continue;
      for (let i = 0; i <= padded.length - n; i++) {
        features.push('c:' + padded.slice(i, i + n));
      }
    }
  }
  return features;
}

export function validateLinearArtifact(raw: unknown): LinearModelArtifact | null {
  if (!raw || typeof raw !== 'object') return null;
  const a = raw as Partial<LinearModelArtifact>;
  if (a.schema_version !== '1.0.0') return null;
  if (!a.vocabulary || !Array.isArray(a.idf) || !Array.isArray(a.weights)) return null;
  if (a.idf.length === 0 || a.idf.length !== a.weights.length) return null;
  if (
    !Number.isFinite(a.intercept) ||
    !Number.isFinite(a.threshold) ||
    !a.calibrator ||
    !Number.isFinite(a.calibrator.platt_a) ||
    !Number.isFinite(a.calibrator.platt_b)
  ) {
    return null;
  }
  for (let i = 0; i < a.idf.length; i++) {
    if (!Number.isFinite(a.idf[i]) || !Number.isFinite(a.weights[i])) return null;
  }
  return a as LinearModelArtifact;
}

export function scoreLinearArtifact(
  artifact: LinearModelArtifact,
  text: string,
): MLScoreResult {
  const prepared = artifact.normalization.privacy_redact
    ? redactForInference(text)
    : text;
  const normed = normalizeText(
    prepared,
    artifact.normalization.lowercase,
    artifact.normalization.collapse_whitespace,
  );
  const tokens = extractNgrams(
    normed,
    artifact.tokenization.word_ngram_range,
    artifact.tokenization.char_ngram_range,
  );

  const counts = new Map<number, number>();
  for (const tok of tokens) {
    const idx = artifact.vocabulary[tok];
    if (idx !== undefined) {
      counts.set(idx, (counts.get(idx) ?? 0) + 1);
    }
  }

  let margin = artifact.intercept;
  if (counts.size > 0) {
    const vec = new Map<number, number>();
    let sqSum = 0;
    for (const [idx, cnt] of counts.entries()) {
      const tf = artifact.tokenization.sublinear_tf ? 1 + Math.log(cnt) : cnt;
      const val = tf * artifact.idf[idx];
      vec.set(idx, val);
      sqSum += val * val;
    }
    const invNorm =
      artifact.tokenization.norm === 'l2' && sqSum > 0
        ? 1 / Math.sqrt(sqSum)
        : 1;
    let dot = 0;
    for (const [idx, val] of vec.entries()) {
      dot += val * invNorm * artifact.weights[idx];
    }
    margin = dot + artifact.intercept;
  }

  const logit = artifact.calibrator.platt_a * margin + artifact.calibrator.platt_b;
  const prob =
    logit >= 0
      ? 1 / (1 + Math.exp(-logit))
      : Math.exp(logit) / (1 + Math.exp(logit));

  return {
    model_id: artifact.model_id,
    model_version: artifact.model_version,
    raw_margin: Number(margin.toFixed(6)),
    probability: Number(prob.toFixed(6)),
    predicted_positive: prob >= artifact.threshold,
  };
}

function riskFromScore(score: number | null): RiskLevel {
  if (score === null) return 'inconclusive';
  if (score >= 60) return 'high';
  if (score >= 20) return 'suspicious';
  return 'low_observed_risk';
}

function safeAlias(senderId: string | null | undefined, channel: string): string {
  if (!senderId || !senderId.trim()) return `Unknown ${channel.toUpperCase()} sender`;
  const s = senderId.trim();
  if (s.includes('@')) {
    const domain = s.split('@').pop() ?? '';
    return `Sender at ${domain.slice(0, 48)}`;
  }
  const digits = s.replace(/\D/g, '');
  if (digits.length >= 7) return `Number ending ${digits.slice(-4)}`;
  return s.replace(/[^A-Za-z0-9_\- ]/g, '').slice(0, 32) || `Unknown ${channel.toUpperCase()} sender`;
}

const GENUINE_OTP_RE =
  /\b(?:never|do\s+not|don'?t)\s+(?:share|disclose|forward|tell)\b.{0,40}\b(?:otp|pin|cvv|mpin|password|code)\b/i;
const OTP_HARVEST_RE =
  /\b(?:send|share|provide|enter|verify|confirm|tell|reply\s+with|forward)\s+(?:me\s+)?(?:your\s+)?(?:the\s+)?(?:otp|one[\s-]?time[\s-]?password|mpin|cvv|atm\s*pin|upi\s*pin)\b|\b(?:otp|pin|cvv)\s+(?:now|immediately|to\s+complete|to\s+verify|to\s+avoid|bhejo|bhejein|cheppandi|pampandi)\b/i;
const COERCION_RE =
  /\b(?:account\s+(?:will\s+be\s+)?(?:block(?:ed)?|suspend(?:ed)?|frozen|closed|deactivated)|kyc\s+(?:expired|suspended|pending|update\s+immediately)|electricity\s+(?:will\s+be\s+)?disconnected|legal\s+action|arrest\s+warrant|turant|abhi\s+verify|ventane)\b/i;
const REMOTE_ACCESS_RE =
  /\b(?:anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|share\s+your\s+screen)\b/i;
const PAYMENT_LURE_RE =
  /\b(?:approve\s+(?:the\s+)?(?:upi|collect|payment)\s+request|enter\s+(?:upi\s+)?pin\s+to\s+receive|scan\s+qr\s+to\s+receive|claim\s+refund)\b/i;
const IMPERSONATION_RE =
  /\b(?:rbi|reserve\s+bank|income\s+tax|irs|hmrc|customs|trai|uidai|aadhaar|hdfc\s+desk|sbi\s+kyc|fedex\s+parcel|india\s+post|dhl\s+customs)\b/i;
const BAIT_RE =
  /\b(?:congratulations|you\s+(?:have\s+)?won|prize\s+money|lottery|jackpot|cashback\s+claimed|free\s+gift|part[\s-]?time\s+job|earn\s+(?:rs\.?|inr|\$)?\s*\d+\s*daily|work\s+from\s+home\s+offer)\b/i;
const URL_RE = /(?:https?:\/\/|www\.)[^\s<>"'\])]+/gi;
const SHORTENER_DOMAINS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly',
  'rb.gy', 'cutt.ly', 'shorturl.at', 'tiny.cc', 'rebrand.ly', 's.id',
]);
const RISKY_TLDS = new Set([
  'tk', 'ml', 'ga', 'cf', 'gq', 'xyz', 'top', 'club', 'icu', 'buzz',
  'work', 'click', 'link', 'cam', 'cfd', 'sbs',
]);
const PROTECTED_BRANDS: Readonly<Record<string, readonly string[]>> = {
  sbi: ['sbi.co.in', 'onlinesbi.sbi', 'onlinesbi.com'],
  hdfc: ['hdfcbank.com', 'hdfcbank.net'],
  icici: ['icicibank.com'],
  axis: ['axisbank.com'],
  paytm: ['paytm.com', 'paytmbank.com'],
  phonepe: ['phonepe.com'],
  npci: ['npci.org.in'],
  uidai: ['uidai.gov.in'],
  irctc: ['irctc.co.in'],
  paypal: ['paypal.com'],
};
const CONFUSABLE_RE = /[\u0400-\u04FF\u0370-\u03FF]/;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

function analyzeUrlsTS(urls: readonly string[]): {
  urlFindings: Finding[];
  urlFamilyScore: number;
} {
  const seenCodes = new Set<string>();
  const urlFindings: Finding[] = [];
  let maxWeight = 0;

  const pushSig = (code: string, explanation: string, weight: number): void => {
    if (!seenCodes.has(code)) {
      seenCodes.add(code);
      urlFindings.push({
        code,
        plugin: 'cybercore.url_analysis',
        status: 'ok',
        explanation,
      });
    }
    if (weight > maxWeight) maxWeight = weight;
  };

  for (const rawUrl of urls.slice(0, 10)) {
    const candidate = rawUrl.includes('://') ? rawUrl : `http://${rawUrl}`;
    let parsed: URL;
    try {
      parsed = new URL(candidate);
    } catch {
      pushSig('URL_MALFORMED', 'Malformed URL syntax detected.', 20);
      continue;
    }
    const host = parsed.hostname.toLowerCase();
    if (!host) continue;

    if (parsed.username || parsed.password || rawUrl.includes('@')) {
      pushSig('URL_USERINFO_TRICK', "URL contains '@' userinfo syntax often used to obscure the true destination host.", 35);
    }
    if (IPV4_RE.test(host) || host.startsWith('[')) {
      pushSig('URL_IP_LITERAL', 'Link points directly to a numeric IP address rather than a registered domain.', 35);
      continue;
    }
    const parts = host.split('.');
    const regDomain = parts.length >= 2 ? parts.slice(-2).join('.') : host;
    const tld = parts.length >= 2 ? parts[parts.length - 1] : '';

    if (CONFUSABLE_RE.test(rawUrl) || host.includes('xn--')) {
      pushSig('URL_IDN_CONFUSABLE', 'Link uses punycode or mixed-script lookalike characters in the domain.', 40);
    }
    if (SHORTENER_DOMAINS.has(regDomain)) {
      pushSig('URL_SHORTENER', 'Link uses a URL shortener, hiding the final destination offline.', 20);
    }
    if (RISKY_TLDS.has(tld)) {
      pushSig('URL_RISKY_TLD', `Domain uses a high-abuse top-level domain (.${tld}).`, 18);
    }
    if (parts.length - 1 >= 3) {
      pushSig('URL_EXCESSIVE_SUBDOMAINS', 'Domain has excessive subdomain nesting, a common phishing obfuscation pattern.', 15);
    }
    for (const [brand, official] of Object.entries(PROTECTED_BRANDS)) {
      if (host.includes(brand) && !official.includes(regDomain) && !regDomain.endsWith('.example')) {
        pushSig('URL_BRAND_LOOKALIKE', `Domain references '${brand}' but is not an official ${brand} domain.`, 40);
        break;
      }
    }
    if (
      parsed.protocol === 'http:' &&
      /(login|verify|kyc|otp|bank|pay|update)/i.test(parsed.pathname + parsed.search)
    ) {
      pushSig('URL_INSECURE_CREDENTIAL_PATH', 'Unencrypted HTTP link contains credential or payment verification keywords.', 20);
    }
  }

  const urlFamilyScore =
    maxWeight > 0 ? Math.min(45, maxWeight + 5 * Math.max(0, seenCodes.size - 1)) : 0;
  return { urlFindings, urlFamilyScore };
}

export function assessOfflineTS(
  input: CyberCoreInput,
  smsModel: LinearModelArtifact | null,
  urlModel: LinearModelArtifact | null,
): CyberCoreOutput {
  const capturedAt = input.captured_at ?? new Date().toISOString();
  const alias = safeAlias(input.source_alias ?? input.sender_id, input.channel);
  const contentAvailability =
    input.channel === 'call'
      ? 'metadata_only'
      : input.text || input.subject
        ? 'preview_only'
        : 'unavailable';

  if (input.user_paused) {
    return {
      schema_version: '1.0.0',
      id: input.event_id,
      channel: input.channel,
      source_alias: alias,
      captured_at: capturedAt,
      category: 'unknown',
      risk: 'inconclusive',
      score: null,
      analysis_status: 'unavailable',
      content_availability: contentAvailability,
      findings: [
        {
          code: 'CHANNEL_PAUSED_BY_USER',
          plugin: 'cybercore.engine',
          status: 'skipped',
          explanation: 'Channel analysis is paused by user preference.',
        },
      ],
      unavailable_checks: ['all_checks_paused'],
      limitations: ['User paused analysis for this channel.'],
      recommended_action: 'Insufficient evidence to assess risk offline. Review carefully before acting.',
      rule_version: RULE_VERSION,
      model_version: null,
      ml_used: false,
      ml_raw_margin: null,
      is_demo: false,
      privacy_redacted: true,
    };
  }

  const combined = [
    input.subject ?? '',
    input.text ?? '',
    input.call_metadata?.user_reported_context ?? '',
  ]
    .join(' ')
    .trim();

  const unavailableChecks: string[] = [];
  const limitations: string[] = [];
  if (input.channel === 'email' && !input.email_headers) {
    unavailableChecks.push('email_header_spf_dkim_dmarc');
    limitations.push('Email authentication headers (SPF/DKIM/DMARC) were not provided.');
  }
  if (input.channel === 'call') {
    unavailableChecks.push('live_audio_call_screening');
    limitations.push('Call assessment uses metadata and user-reported context only; no audio is recorded.');
  }

  if (!combined) {
    limitations.push('No message text or call context was provided for content analysis.');
    return {
      schema_version: '1.0.0',
      id: input.event_id,
      channel: input.channel,
      source_alias: alias,
      captured_at: capturedAt,
      category: 'unknown',
      risk: 'inconclusive',
      score: null,
      analysis_status: unavailableChecks.length > 0 ? 'partial' : 'complete',
      content_availability: contentAvailability,
      findings: [
        {
          code: 'INSUFFICIENT_CONTENT',
          plugin: 'cybercore.rules',
          status: 'unavailable',
          explanation: 'Insufficient text or context to assess content risk offline.',
        },
      ],
      unavailable_checks: unavailableChecks,
      limitations,
      recommended_action: 'Insufficient evidence to assess risk offline. Review carefully before acting.',
      rule_version: RULE_VERSION,
      model_version: null,
      ml_used: false,
      ml_raw_margin: null,
      is_demo: false,
      privacy_redacted: true,
    };
  }

  const normText = normalizeText(combined, true, true);
  const findings: Finding[] = [];
  let ruleScore = 0;
  let hasStrongFraud = false;

  const extractedUrls = combined.match(URL_RE) ?? [];
  const { urlFindings, urlFamilyScore } = analyzeUrlsTS(extractedUrls);
  if (urlFamilyScore > 0) {
    findings.push(...urlFindings);
    ruleScore += urlFamilyScore;
    if (urlFamilyScore >= 35) hasStrongFraud = true;
  }

  const genuineOtp = GENUINE_OTP_RE.test(normText);
  const textWithoutAdvisory = genuineOtp ? normText.replace(GENUINE_OTP_RE, ' ') : normText;
  const harvestOtp = OTP_HARVEST_RE.test(textWithoutAdvisory);
  if (genuineOtp && !harvestOtp) {
    findings.push({
      code: 'GENUINE_OTP_ADVISORY',
      plugin: 'cybercore.rules.otp',
      status: 'ok',
      explanation: 'Message advises not to share an OTP or PIN, consistent with legitimate security warnings.',
    });
  } else if (harvestOtp) {
    ruleScore += 50;
    hasStrongFraud = true;
    findings.push({
      code: 'OTP_OR_PIN_HARVESTING',
      plugin: 'cybercore.rules.otp',
      status: 'ok',
      explanation: 'Message asks the recipient to send, share, or enter an OTP, PIN, or CVV.',
    });
  }

  if (REMOTE_ACCESS_RE.test(normText)) {
    ruleScore += 55;
    hasStrongFraud = true;
    findings.push({
      code: 'REMOTE_ACCESS_APP_COERCION',
      plugin: 'cybercore.rules.coercion',
      status: 'ok',
      explanation: 'Mentions remote-access or screen-sharing tools commonly abused in support/bank scams.',
    });
  }
  if (PAYMENT_LURE_RE.test(normText)) {
    ruleScore += 45;
    hasStrongFraud = true;
    findings.push({
      code: 'PAYMENT_OR_UPI_LURE',
      plugin: 'cybercore.rules.payments',
      status: 'ok',
      explanation: "Requests PIN entry, QR scan, or collect approval to 'receive' money or a refund.",
    });
  }
  let hasCoercion = false;
  if (COERCION_RE.test(normText)) {
    ruleScore += 30;
    hasCoercion = true;
    findings.push({
      code: 'COERCION_URGENCY_THREAT',
      plugin: 'cybercore.rules.coercion',
      status: 'ok',
      explanation: 'Uses urgent account suspension, disconnection, or legal-action threats to pressure action.',
    });
  }
  if (IMPERSONATION_RE.test(normText) && (urlFamilyScore > 0 || harvestOtp || hasCoercion)) {
    ruleScore += 20;
    findings.push({
      code: 'INSTITUTION_IMPERSONATION_CUE',
      plugin: 'cybercore.rules.impersonation',
      status: 'ok',
      explanation: 'Combines institutional/brand references with unverified links, urgency, or credential requests.',
    });
  }
  if (BAIT_RE.test(normText)) {
    ruleScore += 28;
    findings.push({
      code: 'REWARD_OR_JOB_BAIT',
      plugin: 'cybercore.rules.bait',
      status: 'ok',
      explanation: 'Contains unsolicited prize, lottery, or guaranteed daily-income job claims.',
    });
  }

  ruleScore = Math.min(100, ruleScore);
  let combinedScore = ruleScore;
  let mlUsed = false;
  let modelVersion: string | null = null;
  let mlRawMargin: number | null = null;

  if (input.enable_ml !== false) {
    if (smsModel) {
      const mlRes = scoreLinearArtifact(smsModel, combined);
      mlUsed = true;
      modelVersion = mlRes.model_version;
      mlRawMargin = mlRes.raw_margin;
      if (mlRes.predicted_positive) {
        const mlBoost = Math.round(mlRes.probability * 38);
        combinedScore = hasStrongFraud
          ? Math.min(100, combinedScore + mlBoost)
          : Math.min(55, Math.max(combinedScore, mlBoost));
        findings.push({
          code: 'ML_SPAM_RISK_SIGNAL',
          plugin: 'cybercore.ml_inference',
          status: 'ok',
          explanation: 'Offline text classifier observed spam/promotional or unsolicited message patterns.',
        });
      }
    } else {
      unavailableChecks.push('ml_text_classifier');
      limitations.push('Offline ML text model unavailable; fell back to deterministic rules.');
    }

    const urls = combined.match(URL_RE) ?? [];
    if (urls.length > 0 && urlModel) {
      let maxUrlProb = 0;
      for (const u of urls.slice(0, 5)) {
        const uRes = scoreLinearArtifact(urlModel, u);
        if (uRes.probability > maxUrlProb) maxUrlProb = uRes.probability;
        if (!mlUsed) {
          mlUsed = true;
          modelVersion = uRes.model_version;
          mlRawMargin = uRes.raw_margin;
        }
      }
      if (maxUrlProb >= urlModel.threshold) {
        combinedScore = Math.min(100, combinedScore + Math.round(maxUrlProb * 30));
        findings.push({
          code: 'ML_URL_PHISHING_SIGNAL',
          plugin: 'cybercore.ml_inference',
          status: 'ok',
          explanation: 'Offline URL classifier flagged lexical/structural phishing patterns in an embedded link.',
        });
      }
    }
  }

  if (findings.length === 0) {
    findings.push({
      code: 'NO_HIGH_RISK_RULE_MATCH',
      plugin: 'cybercore.rules',
      status: 'ok',
      explanation: 'No known deceptive link, OTP-harvesting, or coercion rule patterns matched offline.',
    });
  }

  const risk = riskFromScore(combinedScore);
  const category: EventCategory = /\botp|verification\s+code|mpin\b/i.test(normText)
    ? 'authentication'
    : /\bbank|kyc|account\b/i.test(normText)
      ? 'banking'
      : /\bupi|paytm|refund\b/i.test(normText)
        ? 'payments'
        : 'unknown';

  return {
    schema_version: '1.0.0',
    id: input.event_id,
    channel: input.channel,
    source_alias: alias,
    captured_at: capturedAt,
    category,
    risk,
    score: combinedScore,
    analysis_status: unavailableChecks.length > 0 ? 'partial' : 'complete',
    content_availability: contentAvailability,
    findings,
    unavailable_checks: unavailableChecks,
    limitations,
    recommended_action:
      risk === 'high'
        ? 'Do not reply, tap links, share OTPs/PINs, or install remote-access apps. Verify directly using an official app or trusted helpline.'
        : risk === 'suspicious'
          ? `Treat this ${input.channel} with caution. Independently verify the sender before taking action or opening links.`
          : 'No strong scam indicators were observed offline. Stay cautious with unexpected requests.',
    rule_version: RULE_VERSION,
    model_version: modelVersion,
    ml_used: mlUsed,
    ml_raw_margin: mlRawMargin,
    is_demo: false,
    privacy_redacted: true,
  };
}

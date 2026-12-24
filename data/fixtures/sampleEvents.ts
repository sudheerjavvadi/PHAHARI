import { type ThreatEvent } from '../../domain/models';

const RULE_VERSION = 'demo-rules-1.4.0';

/**
 * 17 deterministic synthetic sample events.
 * 16 fall within the 7-day window ending 2026-12-19T12:00:00Z; evt-016 is older.
 * Uses fictional aliases, `.example` domains, and reserved UK drama numbers (07700 900xxx).
 */
export const SAMPLE_EVENTS: readonly ThreatEvent[] = [
  {
    id: 'evt-001',
    channel: 'sms',
    sourceAlias: 'SwiftPost Alerts',
    capturedAt: '2026-12-19T10:15:00Z',
    category: 'delivery',
    risk: 'suspicious',
    score: 48,
    analysisStatus: 'complete',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'FEE_PROMPT',
        plugin: 'urgency_phrases',
        status: 'ok',
        explanation: 'Preview mentions a small redelivery fee payable today.',
      },
      {
        code: 'UNRECOGNISED_DOMAIN',
        plugin: 'domain_format',
        status: 'ok',
        explanation: 'Contains inert text parcel-check.example rather than a verified sender domain.',
      },
      {
        code: 'REPUTATION_LOOKUP',
        plugin: 'remote_reputation',
        status: 'unavailable',
        explanation: 'Remote checks are disabled in this frontend demo.',
      },
    ],
    unavailableChecks: ['Live sender verification', 'Remote domain reputation'],
    recommendedAction:
      'Do not follow the link in the message. Open the courier’s official app or check your order confirmation directly.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-002',
    channel: 'sms',
    sourceAlias: 'MetroBank-Alert',
    capturedAt: '2026-12-19T09:40:00Z',
    category: 'banking',
    risk: 'high',
    score: 86,
    analysisStatus: 'complete',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'ONE_TIME_CODE_REQUEST',
        plugin: 'credential_signals',
        status: 'ok',
        explanation: 'Preview asks the reader to share a one-time security code to cancel a payment.',
      },
      {
        code: 'URGENT_LOCK_THREAT',
        plugin: 'urgency_phrases',
        status: 'ok',
        explanation: 'Claims the account will be suspended within 15 minutes without immediate reply.',
      },
      {
        code: 'CALLBACK_NUMBER_MISMATCH',
        plugin: 'number_pattern',
        status: 'ok',
        explanation: 'References inert mobile format 07700 900321 instead of an official bank number.',
      },
    ],
    unavailableChecks: ['Bank caller ID registry', 'Remote threat feed'],
    recommendedAction:
      'Never read or send a one-time passcode. Contact your bank using the number printed on the back of your card.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-003',
    channel: 'sms',
    sourceAlias: 'Alder Clinic',
    capturedAt: '2026-12-18T16:20:00Z',
    category: 'personal',
    risk: 'low_observed_risk',
    score: 8,
    analysisStatus: 'complete',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'NO_PAYMENT_REQUEST',
        plugin: 'credential_signals',
        status: 'ok',
        explanation: 'No request for money, passwords or security codes observed in preview.',
      },
      {
        code: 'ROUTINE_REMINDER',
        plugin: 'urgency_phrases',
        status: 'ok',
        explanation: 'Reads as a routine appointment reminder without pressure wording.',
      },
    ],
    unavailableChecks: ['Clinic directory attestation'],
    recommendedAction:
      'No immediate warning signals observed. If unsure, confirm your appointment directly with the clinic reception.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-004',
    channel: 'email',
    sourceAlias: 'noreply@notice.example',
    capturedAt: '2026-12-18T14:05:00Z',
    category: 'unknown',
    risk: 'inconclusive',
    score: null,
    analysisStatus: 'unavailable',
    contentAvailability: 'unavailable',
    findings: [
      {
        code: 'BODY_UNAVAILABLE',
        plugin: 'preview_reader',
        status: 'unavailable',
        explanation: 'Message preview could not be read in this demo, so content rules did not run.',
      },
      {
        code: 'HEADER_CHECK',
        plugin: 'email_header',
        status: 'skipped',
        explanation: 'Skipped because full email headers are outside demo scope.',
      },
    ],
    unavailableChecks: ['Message preview text', 'SPF/DKIM authentication headers'],
    recommendedAction:
      'Treat unavailable previews cautiously. Do not reply or open attachments unless you expected this email.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-005',
    channel: 'sms',
    sourceAlias: 'PrizeDesk-UK',
    capturedAt: '2026-12-18T08:30:00Z',
    category: 'lottery',
    risk: 'high',
    score: 79,
    analysisStatus: 'complete',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'UNSOLICITED_PRIZE',
        plugin: 'lure_patterns',
        status: 'ok',
        explanation: 'Claims the recipient won a large cash prize without referencing a known entry.',
      },
      {
        code: 'CLAIM_FEE_INDICATOR',
        plugin: 'credential_signals',
        status: 'ok',
        explanation: 'Mentions a processing fee and personal details required to release winnings.',
      },
    ],
    unavailableChecks: ['Sender registration lookup'],
    recommendedAction:
      'Ignore unsolicited prize claims and never pay a fee to collect a reward. Verify independently if you entered a draw.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-006',
    channel: 'email',
    sourceAlias: 'billing@gridpower.example',
    capturedAt: '2026-12-17T19:10:00Z',
    category: 'utility',
    risk: 'suspicious',
    score: 41,
    analysisStatus: 'partial',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'OVERDUE_TONE',
        plugin: 'urgency_phrases',
        status: 'ok',
        explanation: 'Mentions an overdue energy balance with a short deadline.',
      },
      {
        code: 'HEADER_CHECK',
        plugin: 'email_header',
        status: 'unavailable',
        explanation: 'Email authentication headers are unavailable in demo mode.',
      },
    ],
    unavailableChecks: ['Email DKIM/SPF validation', 'Official supplier billing feed'],
    recommendedAction:
      'Log in directly through your energy supplier’s official website or paper bill rather than replying to this preview.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-007',
    channel: 'sms',
    sourceAlias: 'TaxNotice-Info',
    capturedAt: '2026-12-17T11:45:00Z',
    category: 'authority',
    risk: 'high',
    score: 74,
    analysisStatus: 'complete',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'AUTHORITY_IMPERSONATION_PATTERN',
        plugin: 'lure_patterns',
        status: 'ok',
        explanation: 'Uses official-sounding penalty phrasing while pointing to inert refund-form.example.',
      },
      {
        code: 'PRESSURE_DEADLINE',
        plugin: 'urgency_phrases',
        status: 'ok',
        explanation: 'Threatens immediate legal action unless payment details are submitted today.',
      },
    ],
    unavailableChecks: ['Official government sender registry'],
    recommendedAction:
      'Pause and do not submit personal or bank details. Check your tax account independently via the official portal.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-008',
    channel: 'email',
    sourceAlias: 'talent@remote-hire.example',
    capturedAt: '2026-12-16T17:00:00Z',
    category: 'job',
    risk: 'suspicious',
    score: 37,
    analysisStatus: 'complete',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'HIGH_PAY_MINIMAL_HOURS',
        plugin: 'lure_patterns',
        status: 'ok',
        explanation: 'Advertises unusually high daily pay for vague part-time tasks.',
      },
      {
        code: 'EXTERNAL_CHAT_MOVE',
        plugin: 'contact_channel_shift',
        status: 'ok',
        explanation: 'Asks to continue the conversation on a separate messaging app.',
      },
    ],
    unavailableChecks: ['Company registration check'],
    recommendedAction:
      'Research the employer independently and never pay upfront for training, equipment or onboarding.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-009',
    channel: 'email',
    sourceAlias: 'accounts@northsupply.example',
    capturedAt: '2026-12-16T09:15:00Z',
    category: 'invoice',
    risk: 'suspicious',
    score: 52,
    analysisStatus: 'partial',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'UPDATED_BANK_DETAILS',
        plugin: 'credential_signals',
        status: 'ok',
        explanation: 'Preview claims bank transfer details have changed for an existing invoice.',
      },
      {
        code: 'ATTACHMENT_SCAN',
        plugin: 'attachment_check',
        status: 'skipped',
        explanation: 'Attachment inspection is not supported in this frontend demo.',
      },
    ],
    unavailableChecks: ['Attachment safety scan', 'Email sender authentication'],
    recommendedAction:
      'Confirm any change of bank details by calling the supplier using a previously trusted phone number.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-010',
    channel: 'email',
    sourceAlias: 'offers@bookshop.example',
    capturedAt: '2026-12-15T15:30:00Z',
    category: 'promotion',
    risk: 'low_observed_risk',
    score: 12,
    analysisStatus: 'complete',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'MARKETING_FORMAT',
        plugin: 'lure_patterns',
        status: 'ok',
        explanation: 'Appears to be a standard seasonal catalogue promotion with no urgent account demand.',
      },
    ],
    unavailableChecks: ['Mailing list subscription verification'],
    recommendedAction:
      'No strong warning signals seen. Visit the store directly if you wish to browse offers.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-011',
    channel: 'email',
    sourceAlias: 'security@cloudmail.example',
    capturedAt: '2026-12-15T07:55:00Z',
    category: 'authentication',
    risk: 'low_observed_risk',
    score: 14,
    analysisStatus: 'complete',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'NO_CODE_HARVEST',
        plugin: 'credential_signals',
        status: 'ok',
        explanation: 'Informational sign-in notice that does not ask you to share a code or password.',
      },
    ],
    unavailableChecks: ['SPF/DKIM authentication headers'],
    recommendedAction:
      'If you did not sign in recently, open your account settings directly (not from the email) and review active devices.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-012',
    channel: 'sms',
    sourceAlias: 'PayAlert-Demo',
    capturedAt: '2026-12-14T21:10:00Z',
    category: 'payments',
    risk: 'inconclusive',
    score: null,
    analysisStatus: 'failed',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'RULE_TIMEOUT',
        plugin: 'urgency_phrases',
        status: 'timeout',
        explanation: 'Simulated rule plugin timed out before finishing checks.',
      },
      {
        code: 'PATTERN_ERROR',
        plugin: 'credential_signals',
        status: 'error',
        explanation: 'Simulated check returned an error; this record must not be treated as low risk.',
      },
    ],
    unavailableChecks: ['Completed urgency rule check', 'Completed credential signal check'],
    recommendedAction:
      'Analysis did not finish. Verify any payment request directly inside your official payment app.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-013',
    channel: 'call',
    sourceAlias: 'Withheld number',
    capturedAt: '2026-12-14T14:25:00Z',
    category: 'unknown',
    risk: 'inconclusive',
    score: null,
    analysisStatus: 'partial',
    contentAvailability: 'metadata_only',
    findings: [
      {
        code: 'NO_CALLER_METADATA',
        plugin: 'call_metadata',
        status: 'unavailable',
        explanation: 'Caller number was withheld. PRAHARI never guesses identity from metadata alone.',
      },
    ],
    unavailableChecks: ['Caller identity verification', 'Call audio analysis (out of scope)'],
    recommendedAction:
      'Let unexpected withheld calls go to voicemail. Genuine organisations leave clear instructions without demanding codes.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-014',
    channel: 'call',
    sourceAlias: '07700 900412',
    capturedAt: '2026-12-13T18:40:00Z',
    category: 'authority',
    risk: 'high',
    score: 81,
    analysisStatus: 'complete',
    contentAvailability: 'metadata_only',
    findings: [
      {
        code: 'REPEAT_URGENT_CALL_PATTERN',
        plugin: 'call_metadata',
        status: 'ok',
        explanation: 'Demo call metadata matches rapid repeat attempts claiming official urgency.',
      },
      {
        code: 'IDENTITY_NOT_VERIFIED',
        plugin: 'call_metadata',
        status: 'unavailable',
        explanation: 'Caller identity cannot be confirmed from demo call metadata alone.',
      },
    ],
    unavailableChecks: ['Carrier STIR/SHAKEN attestation', 'Official agency verification'],
    recommendedAction:
      'Hang up calmly if pressured to act or transfer funds. Call the organisation back using a number from an official source.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-015',
    channel: 'call',
    sourceAlias: '07700 900108',
    capturedAt: '2026-12-13T10:05:00Z',
    category: 'personal',
    risk: 'low_observed_risk',
    score: 5,
    analysisStatus: 'complete',
    contentAvailability: 'metadata_only',
    findings: [
      {
        code: 'SAVED_CONTACT_DEMO_FLAG',
        plugin: 'call_metadata',
        status: 'ok',
        explanation: 'Sample metadata indicates a familiar reserved demo number with no repeat-pressure pattern.',
      },
    ],
    unavailableChecks: ['Real device contacts (not accessed)'],
    recommendedAction:
      'No warning signals observed in sample metadata. Remember that phone numbers can occasionally be spoofed.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-016',
    channel: 'email',
    sourceAlias: 'receipts@market.example',
    capturedAt: '2026-11-28T13:00:00Z',
    category: 'payments',
    risk: 'low_observed_risk',
    score: 11,
    analysisStatus: 'complete',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'HISTORICAL_RECEIPT',
        plugin: 'lure_patterns',
        status: 'ok',
        explanation: 'Older sample receipt outside the 7-day summary window with no urgency language.',
      },
    ],
    unavailableChecks: ['Card issuer reconciliation'],
    recommendedAction:
      'Compare the amount with your bank statement if you do not recognise the purchase.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
  {
    id: 'evt-017',
    channel: 'sms',
    sourceAlias: 'SwiftPost Alerts',
    capturedAt: '2026-12-12T15:50:00Z',
    category: 'delivery',
    risk: 'suspicious',
    score: 44,
    analysisStatus: 'complete',
    contentAvailability: 'preview_only',
    findings: [
      {
        code: 'DUPLICATE_ALIAS_NOTICE',
        plugin: 'sender_pattern',
        status: 'ok',
        explanation: 'Uses the same sender alias as another parcel fee sample record with slightly different wording.',
      },
      {
        code: 'FEE_PROMPT',
        plugin: 'urgency_phrases',
        status: 'ok',
        explanation: 'Prompts for address confirmation and payment via inert parcel-fee.example.',
      },
    ],
    unavailableChecks: ['Live carrier sender verification'],
    recommendedAction:
      'Do not rely on sender names alone because aliases can be imitated. Check tracking directly with the retailer.',
    ruleVersion: RULE_VERSION,
    isDemo: true,
  },
];

/**
 * Deterministic generator used solely by unit tests and optional P2 profiling.
 * Never loaded automatically into the default 17-event demo view.
 */
export function generateSyntheticEvents(count: number): ThreatEvent[] {
  const baseMs = Date.parse('2026-12-19T12:00:00Z');
  const results: ThreatEvent[] = [];
  for (let i = 0; i < count; i += 1) {
    const template = SAMPLE_EVENTS[i % SAMPLE_EVENTS.length];
    const timestamp = new Date(baseMs - i * 18 * 60 * 1000).toISOString();
    results.push({
      ...template,
      id: `perf-${String(i + 1).padStart(4, '0')}`,
      sourceAlias: `${template.sourceAlias} #${i + 1}`,
      capturedAt: timestamp,
    });
  }
  return results;
}

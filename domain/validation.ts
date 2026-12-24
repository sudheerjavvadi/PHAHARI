import {
  type AnalysisStatus,
  CHANNELS,
  type Channel,
  type ContentAvailability,
  EVENT_CATEGORIES,
  type EventCategory,
  type Finding,
  type FindingStatus,
  RISK_LEVELS,
  type RiskLevel,
  type ThreatEvent,
} from './models';

const ANALYSIS_STATUSES: readonly AnalysisStatus[] = [
  'complete',
  'partial',
  'failed',
  'unavailable',
];

const CONTENT_AVAILABILITIES: readonly ContentAvailability[] = [
  'preview_only',
  'metadata_only',
  'unavailable',
  'restricted',
];

const FINDING_STATUSES: readonly FindingStatus[] = [
  'ok',
  'skipped',
  'timeout',
  'error',
  'unavailable',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function isChannel(value: unknown): value is Channel {
  return typeof value === 'string' && (CHANNELS as readonly string[]).includes(value);
}

export function isRiskLevel(value: unknown): value is RiskLevel {
  return typeof value === 'string' && (RISK_LEVELS as readonly string[]).includes(value);
}

export function isEventCategory(value: unknown): value is EventCategory {
  return (
    typeof value === 'string' &&
    (EVENT_CATEGORIES as readonly string[]).includes(value)
  );
}

export function validateFinding(input: unknown): Finding | null {
  if (!isRecord(input)) {
    return null;
  }
  if (
    !isNonEmptyString(input.code) ||
    !isNonEmptyString(input.plugin) ||
    typeof input.status !== 'string' ||
    !(FINDING_STATUSES as readonly string[]).includes(input.status) ||
    !isNonEmptyString(input.explanation)
  ) {
    return null;
  }
  return {
    code: input.code,
    plugin: input.plugin,
    status: input.status as FindingStatus,
    explanation: input.explanation,
  };
}

export function validateThreatEvent(input: unknown): ThreatEvent | null {
  if (!isRecord(input)) {
    return null;
  }
  if (
    !isNonEmptyString(input.id) ||
    !isChannel(input.channel) ||
    !isNonEmptyString(input.sourceAlias) ||
    typeof input.capturedAt !== 'string' ||
    !isEventCategory(input.category) ||
    !isRiskLevel(input.risk) ||
    typeof input.analysisStatus !== 'string' ||
    !(ANALYSIS_STATUSES as readonly string[]).includes(input.analysisStatus) ||
    typeof input.contentAvailability !== 'string' ||
    !(CONTENT_AVAILABILITIES as readonly string[]).includes(
      input.contentAvailability,
    ) ||
    !Array.isArray(input.findings) ||
    !isStringArray(input.unavailableChecks) ||
    !isNonEmptyString(input.recommendedAction) ||
    !isNonEmptyString(input.ruleVersion) ||
    input.isDemo !== true
  ) {
    return null;
  }

  let validatedScore: number | null = null;
  if (input.score === null) {
    validatedScore = null;
  } else if (
    typeof input.score === 'number' &&
    Number.isFinite(input.score) &&
    input.score >= 0 &&
    input.score <= 100
  ) {
    validatedScore = Math.round(input.score);
  } else {
    return null;
  }

  const findings: Finding[] = [];
  for (const item of input.findings) {
    const validated = validateFinding(item);
    if (!validated) {
      return null;
    }
    findings.push(validated);
  }

  return {
    id: input.id.trim(),
    channel: input.channel,
    sourceAlias: input.sourceAlias.trim(),
    capturedAt: input.capturedAt,
    category: input.category,
    risk: input.risk,
    score: validatedScore,
    analysisStatus: input.analysisStatus as AnalysisStatus,
    contentAvailability: input.contentAvailability as ContentAvailability,
    findings,
    unavailableChecks: input.unavailableChecks,
    recommendedAction: input.recommendedAction,
    ruleVersion: input.ruleVersion,
    isDemo: true,
  };
}

/** Opaque ID check used at route boundaries so unexpected navigation params fail safely. */
export function isSafeEventId(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 64 && /^[A-Za-z0-9_-]+$/.test(trimmed);
}

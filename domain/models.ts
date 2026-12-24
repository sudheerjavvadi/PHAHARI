export type Channel = 'sms' | 'email' | 'call';

export type RiskLevel =
  | 'high'
  | 'suspicious'
  | 'low_observed_risk'
  | 'inconclusive';

export type EventCategory =
  | 'banking'
  | 'payments'
  | 'delivery'
  | 'lottery'
  | 'job'
  | 'utility'
  | 'authority'
  | 'invoice'
  | 'promotion'
  | 'personal'
  | 'authentication'
  | 'unknown';

export type AnalysisStatus = 'complete' | 'partial' | 'failed' | 'unavailable';

export type ContentAvailability =
  | 'preview_only'
  | 'metadata_only'
  | 'unavailable'
  | 'restricted';

export type FindingStatus =
  | 'ok'
  | 'skipped'
  | 'timeout'
  | 'error'
  | 'unavailable';

export interface Finding {
  readonly code: string;
  readonly plugin: string;
  readonly status: FindingStatus;
  readonly explanation: string;
}

export interface ThreatEvent {
  readonly id: string;
  readonly channel: Channel;
  readonly sourceAlias: string;
  /** UTC ISO 8601 timestamp string. Invalid strings are handled safely by UI formatters. */
  readonly capturedAt: string;
  readonly category: EventCategory;
  readonly risk: RiskLevel;
  /** Rule-engine score 0–100, or null when evidence is insufficient. Never a probability. */
  readonly score: number | null;
  readonly analysisStatus: AnalysisStatus;
  readonly contentAvailability: ContentAvailability;
  readonly findings: readonly Finding[];
  readonly unavailableChecks: readonly string[];
  readonly recommendedAction: string;
  readonly ruleVersion: string;
  readonly isDemo: true;
}

export type SortOrder = 'newest' | 'oldest' | 'risk_desc';

export type DateRangeFilter = 'all' | '7d' | '30d';

export interface EventFilters {
  readonly search?: string;
  readonly channel?: Channel | 'all';
  readonly risk?: RiskLevel | 'all';
  readonly category?: EventCategory | 'all';
  readonly dateRange?: DateRangeFilter;
}

export interface EventQuery {
  readonly filters: EventFilters;
  readonly sort: SortOrder;
  readonly cursor?: string | null;
  readonly limit?: number;
}

export interface EventPage {
  readonly items: readonly ThreatEvent[];
  readonly nextCursor: string | null;
  readonly total: number;
  /** Total count across the entire sample dataset before search/filter criteria. */
  readonly fullScopeTotal: number;
  /** Date window reference used for derived scope summaries. */
  readonly referenceTimeIso: string;
}

export type AppErrorCode =
  | 'not_found'
  | 'unavailable'
  | 'timeout'
  | 'invalid_data'
  | 'unknown';

export interface AppError {
  readonly code: AppErrorCode;
  readonly message: string;
  readonly retryable: boolean;
}

export type Result<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: AppError };

export type CapabilityStatus =
  | 'unavailable_in_demo'
  | 'conditional_unavailable'
  | 'unsupported';

export interface ChannelCapability {
  readonly channel: Channel;
  readonly role: 'core' | 'secondary' | 'conditional';
  /** Real OS/runtime monitoring capability. Always unavailable in this frontend demo. */
  readonly actualCapability: CapabilityStatus;
  /** User's simulated demo permission selection. Separate from actual capability. */
  readonly simulatedPermission: 'not_set' | 'granted' | 'denied' | 'revoked';
  /** User preference to pause sample alerts/review for this channel. Separate from actual capability. */
  readonly userPaused: boolean;
  readonly summary: string;
  readonly limitation: string;
}

export type ConsentStatus = 'unset' | 'accepted' | 'declined' | 'revoked';

export type DemoPermissionChoice = 'not_set' | 'granted' | 'denied' | 'revoked';

export type RetentionPreference = 'session_only' | 'keep_7_days' | 'keep_30_days';

export interface UserPreferences {
  readonly consentStatus: ConsentStatus;
  readonly consentUpdatedAt: string | null;
  readonly demoModeExplored: boolean;
  readonly simulatedPermissions: Readonly<Record<Channel, DemoPermissionChoice>>;
  readonly channelPaused: Readonly<Record<Channel, boolean>>;
  readonly retentionPreference: RetentionPreference;
  readonly remoteChecksEnabled: false;
  readonly themeMode: 'system' | 'light' | 'dark';
  readonly simplifiedGuidance: boolean;
  readonly largeTextAssist: boolean;
}

export interface AssessmentRequest {
  readonly eventId: string;
  readonly channel: Channel;
  readonly ruleVersion: string;
}

export interface AssessmentResult {
  readonly status: 'unavailable';
  readonly reason: string;
}

export const CHANNELS: readonly Channel[] = ['sms', 'email', 'call'] as const;

export const RISK_LEVELS: readonly RiskLevel[] = [
  'high',
  'suspicious',
  'low_observed_risk',
  'inconclusive',
] as const;

export const EVENT_CATEGORIES: readonly EventCategory[] = [
  'banking',
  'payments',
  'delivery',
  'lottery',
  'job',
  'utility',
  'authority',
  'invoice',
  'promotion',
  'personal',
  'authentication',
  'unknown',
] as const;

export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;
export const MAX_SEARCH_LENGTH = 100;

/** Reference clock anchored to the deterministic sample dataset window (19 Dec 2026 12:00 UTC). */
export const DEMO_REFERENCE_TIME_ISO = '2026-12-19T12:00:00Z';

/** Score band helper for rule-score documentation only; UI never overrides preclassified risk. */
export function describeScoreBand(score: number | null): string {
  if (score === null || Number.isNaN(score)) {
    return 'Insufficient evidence';
  }
  if (score >= 60 && score <= 100) {
    return '60–100 (high rule score band)';
  }
  if (score >= 20 && score <= 59) {
    return '20–59 (suspicious rule score band)';
  }
  if (score >= 0 && score <= 19) {
    return '0–19 (low observed rule score band)';
  }
  return 'Out-of-range score';
}

export function createAppError(
  code: AppErrorCode,
  message: string,
  retryable: boolean,
): AppError {
  return { code, message, retryable };
}

export function isRiskElevated(risk: RiskLevel): boolean {
  return risk === 'high' || risk === 'suspicious';
}

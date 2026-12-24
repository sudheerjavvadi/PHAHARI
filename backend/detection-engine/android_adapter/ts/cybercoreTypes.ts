/**
 * PRAHARI M4 CyberCore — TypeScript Offline Inference Types
 * Aligned with domain/models.ts (M1-M3) and contracts/assessment_output.schema.json.
 */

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

export type FindingStatus = 'ok' | 'skipped' | 'timeout' | 'error' | 'unavailable';

export interface Finding {
  readonly code: string;
  readonly plugin: string;
  readonly status: FindingStatus;
  readonly explanation: string;
}

export interface LinearModelArtifact {
  readonly schema_version: '1.0.0';
  readonly model_id: string;
  readonly model_version: string;
  readonly task: 'sms_spam_risk' | 'url_phishing_risk';
  readonly normalization: {
    readonly unicode_form: 'NFKC';
    readonly lowercase: boolean;
    readonly collapse_whitespace: boolean;
    readonly privacy_redact: boolean;
  };
  readonly tokenization: {
    readonly word_ngram_range: readonly [number, number];
    readonly char_ngram_range: readonly [number, number];
    readonly word_pattern: string;
    readonly sublinear_tf: boolean;
    readonly norm: 'l2' | 'none';
  };
  readonly vocabulary: Readonly<Record<string, number>>;
  readonly idf: readonly number[];
  readonly weights: readonly number[];
  readonly intercept: number;
  readonly classes: readonly [string, string];
  readonly positive_class: string;
  readonly threshold: number;
  readonly calibrator: {
    readonly platt_a: number;
    readonly platt_b: number;
  };
  readonly sha256: string;
}

export interface MLScoreResult {
  readonly model_id: string;
  readonly model_version: string;
  readonly raw_margin: number;
  readonly probability: number;
  readonly predicted_positive: boolean;
}

export interface CyberCoreInput {
  readonly schema_version: '1.0.0';
  readonly event_id: string;
  readonly channel: Channel;
  readonly captured_at?: string | null;
  readonly source_alias?: string | null;
  readonly text?: string | null;
  readonly subject?: string | null;
  readonly sender_id?: string | null;
  readonly email_headers?: Readonly<Record<string, string>> | null;
  readonly call_metadata?: {
    readonly direction?: 'incoming' | 'outgoing' | 'missed' | 'unknown';
    readonly duration_seconds?: number | null;
    readonly is_known_contact?: boolean | null;
    readonly country_code?: string | null;
    readonly user_reported_context?: string | null;
  } | null;
  readonly locale_profile?: 'IN' | 'US' | 'GB' | 'OTHER';
  readonly user_paused?: boolean;
  readonly enable_ml?: boolean;
}

export interface CyberCoreOutput {
  readonly schema_version: '1.0.0';
  readonly id: string;
  readonly channel: Channel;
  readonly source_alias: string;
  readonly captured_at: string;
  readonly category: EventCategory;
  readonly risk: RiskLevel;
  readonly score: number | null;
  readonly analysis_status: AnalysisStatus;
  readonly content_availability: ContentAvailability;
  readonly findings: readonly Finding[];
  readonly unavailable_checks: readonly string[];
  readonly limitations: readonly string[];
  readonly recommended_action: string;
  readonly rule_version: string;
  readonly model_version: string | null;
  readonly ml_used: boolean;
  readonly ml_raw_margin: number | null;
  readonly is_demo: false;
  readonly privacy_redacted: true;
}

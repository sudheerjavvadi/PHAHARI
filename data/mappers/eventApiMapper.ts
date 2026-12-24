import { type ThreatEvent } from '../../domain/models';
import { validateThreatEvent } from '../../domain/validation';

/**
 * Single boundary mapper between a future SQLite / FastAPI payload and the
 * authoritative domain `ThreatEvent` model. No invented endpoints or auth.
 */
export interface RawEventPayload {
  id: unknown;
  channel: unknown;
  source_alias?: unknown;
  sourceAlias?: unknown;
  captured_at?: unknown;
  capturedAt?: unknown;
  category: unknown;
  risk: unknown;
  score: unknown;
  analysis_status?: unknown;
  analysisStatus?: unknown;
  content_availability?: unknown;
  contentAvailability?: unknown;
  findings: unknown;
  unavailable_checks?: unknown;
  unavailableChecks?: unknown;
  recommended_action?: unknown;
  recommendedAction?: unknown;
  rule_version?: unknown;
  ruleVersion?: unknown;
  is_demo?: unknown;
  isDemo?: unknown;
}

export function mapRawPayloadToThreatEvent(
  payload: RawEventPayload,
): ThreatEvent | null {
  return validateThreatEvent({
    id: payload.id,
    channel: payload.channel,
    sourceAlias: payload.sourceAlias ?? payload.source_alias,
    capturedAt: payload.capturedAt ?? payload.captured_at,
    category: payload.category,
    risk: payload.risk,
    score: payload.score,
    analysisStatus: payload.analysisStatus ?? payload.analysis_status,
    contentAvailability:
      payload.contentAvailability ?? payload.content_availability,
    findings: payload.findings,
    unavailableChecks: payload.unavailableChecks ?? payload.unavailable_checks,
    recommendedAction: payload.recommendedAction ?? payload.recommended_action,
    ruleVersion: payload.ruleVersion ?? payload.rule_version,
    isDemo: payload.isDemo ?? payload.is_demo ?? false,
  });
}

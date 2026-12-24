import {
  type AssessmentRequest,
  type AssessmentResult,
  type ChannelCapability,
  type EventPage,
  type EventQuery,
  type Result,
  type ThreatEvent,
  type UserPreferences,
} from './models';

export interface EventRepository {
  list(query: EventQuery): Promise<Result<EventPage>>;
  getById(id: string): Promise<Result<ThreatEvent>>;
  deleteById(id: string): Promise<Result<{ readonly deletedId: string }>>;
  clearAll(): Promise<Result<{ readonly clearedCount: number }>>;
}

export interface CapabilityProvider {
  getCapabilities(): Promise<Result<readonly ChannelCapability[]>>;
}

export interface PreferencesRepository {
  load(): Promise<Result<UserPreferences>>;
  save(next: UserPreferences): Promise<Result<UserPreferences>>;
  reset(): Promise<Result<UserPreferences>>;
}

/**
 * Future seam for optional remote rule/model assessment.
 * Always unavailable in the frontend demo — zero network requests are made.
 */
export interface AssessmentProvider {
  assess(request: AssessmentRequest): Promise<Result<AssessmentResult>>;
}

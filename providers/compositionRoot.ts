import { DemoCapabilityProvider } from '../data/adapters/demoCapabilityProvider';
import { InMemoryEventRepository } from '../data/adapters/inMemoryEventRepository';
import { InMemoryPreferencesRepository } from '../data/adapters/inMemoryPreferencesRepository';
import { UnavailableAssessmentProvider } from '../data/adapters/unavailableAssessmentProvider';
import { SAMPLE_EVENTS } from '../data/fixtures/sampleEvents';
import { DEMO_REFERENCE_TIME_ISO, type ThreatEvent } from '../domain/models';
import {
  type AssessmentProvider,
  type CapabilityProvider,
  type EventRepository,
  type PreferencesRepository,
} from '../domain/repositories';

export interface AppDependencies {
  readonly eventRepository: EventRepository;
  readonly capabilityProvider: CapabilityProvider;
  readonly preferencesRepository: PreferencesRepository;
  readonly assessmentProvider: AssessmentProvider;
}

export function createDemoDependencies(
  initialEvents: readonly ThreatEvent[] = SAMPLE_EVENTS,
): AppDependencies {
  return {
    eventRepository: new InMemoryEventRepository({
      initialEvents,
      referenceTimeIso: DEMO_REFERENCE_TIME_ISO,
    }),
    capabilityProvider: new DemoCapabilityProvider(),
    preferencesRepository: new InMemoryPreferencesRepository(),
    assessmentProvider: new UnavailableAssessmentProvider(),
  };
}

let activeDependencies: AppDependencies | null = null;

/** Single composition root used by providers and tests. */
export function getAppDependencies(): AppDependencies {
  if (!activeDependencies) {
    activeDependencies = createDemoDependencies();
  }
  return activeDependencies;
}

/** Test-only injection helper to swap repositories deterministically. */
export function setAppDependencies(next: AppDependencies): void {
  activeDependencies = next;
}

import { InMemoryEventRepository } from '../data/adapters/inMemoryEventRepository';
import {
  SAMPLE_EVENTS,
  generateSyntheticEvents,
} from '../data/fixtures/sampleEvents';
import {
  createAppError,
  type EventPage,
  type EventQuery,
  type Result,
} from '../domain/models';
import { type EventRepository } from '../domain/repositories';
import {
  createDemoDependencies,
  setAppDependencies,
} from '../providers/compositionRoot';
import { usePrahariStore } from '../stores/usePrahariStore';

describe('usePrahariStore state, races, and consent boundaries', () => {
  beforeEach(() => {
    setAppDependencies(createDemoDependencies(SAMPLE_EVENTS));
    usePrahariStore.getState().resetStoreForTests();
  });

  it('hydrates summary counts and keeps consent, simulated permissions, and pause separate from actual capability', async () => {
    await usePrahariStore.getState().hydrate();
    const initial = usePrahariStore.getState();

    expect(initial.summaryTotal).toBe(17);
    expect(initial.summaryRecentElevated.length).toBeLessThanOrEqual(3);
    expect(
      initial.capabilities.every(
        (cap) => cap.actualCapability !== ('available' as never),
      ),
    ).toBe(true);

    await initial.setConsent('accepted');
    await initial.setSimulatedPermission('sms', 'granted');
    await initial.toggleChannelPaused('sms');

    const after = usePrahariStore.getState();
    expect(after.preferences.consentStatus).toBe('accepted');
    expect(after.preferences.simulatedPermissions.sms).toBe('granted');
    expect(after.preferences.channelPaused.sms).toBe(true);
    expect(after.preferences.remoteChecksEnabled).toBe(false);

    await after.setConsent('revoked');
    const revoked = usePrahariStore.getState();
    expect(revoked.preferences.consentStatus).toBe('revoked');
    expect(revoked.preferences.simulatedPermissions.sms).toBe('revoked');
    expect(revoked.preferences.simulatedPermissions.email).toBe('revoked');
    expect(revoked.preferences.simulatedPermissions.call).toBe('revoked');
  });

  it('supports explore demo without consent', async () => {
    await usePrahariStore.getState().hydrate();
    await usePrahariStore.getState().exploreDemoWithoutConsent();

    const state = usePrahariStore.getState();
    expect(state.onboardingComplete).toBe(true);
    expect(state.preferences.demoModeExplored).toBe(true);
    expect(state.preferences.consentStatus).toBe('unset');
  });

  it('rejects stale out-of-order async list responses', async () => {
    let resolveSlow!: (value: Result<EventPage>) => void;
    let callCount = 0;

    const slowFirstRepo: EventRepository = {
      async list(_query: EventQuery): Promise<Result<EventPage>> {
        callCount += 1;
        if (callCount === 1) {
          return new Promise((resolve) => {
            resolveSlow = resolve;
          });
        }
        return {
          ok: true,
          data: {
            items: [SAMPLE_EVENTS[1]],
            nextCursor: null,
            total: 1,
            fullScopeTotal: 17,
            referenceTimeIso: '2026-12-19T12:00:00Z',
          },
        };
      },
      async getById() {
        return { ok: false, error: createAppError('not_found', 'none', false) };
      },
      async deleteById() {
        return { ok: false, error: createAppError('not_found', 'none', false) };
      },
      async clearAll() {
        return { ok: true, data: { clearedCount: 0 } };
      },
    };

    const deps = createDemoDependencies();
    setAppDependencies({ ...deps, eventRepository: slowFirstRepo });

    const first = usePrahariStore.getState().loadEvents({ reset: true });
    const second = usePrahariStore.getState().loadEvents({ reset: true });
    await second;

    // Resolve the slower, earlier request AFTER the newer one finished.
    resolveSlow({
      ok: true,
      data: {
        items: [SAMPLE_EVENTS[0], SAMPLE_EVENTS[2]],
        nextCursor: null,
        total: 2,
        fullScopeTotal: 17,
        referenceTimeIso: '2026-12-19T12:00:00Z',
      },
    });
    await first;

    expect(usePrahariStore.getState().events.map((e) => e.id)).toEqual([
      'evt-002',
    ]);
  });

  it('preserves existing list rows when a subsequent refresh fails', async () => {
    const repo = new InMemoryEventRepository({ initialEvents: SAMPLE_EVENTS });
    const deps = createDemoDependencies();
    setAppDependencies({ ...deps, eventRepository: repo });

    await usePrahariStore.getState().hydrate();
    expect(usePrahariStore.getState().events).toHaveLength(17);

    repo.setNextFailure(
      createAppError('timeout', 'Sample read timed out.', true),
    );
    await usePrahariStore.getState().loadEvents({ reset: true });

    const afterError = usePrahariStore.getState();
    expect(afterError.events).toHaveLength(17);
    expect(afterError.listError?.code).toBe('timeout');
  });

  it('paginates and deduplicates overlapping cursor pages safely', async () => {
    const large = generateSyntheticEvents(40);
    setAppDependencies(createDemoDependencies(large));

    await usePrahariStore.getState().hydrate();
    expect(usePrahariStore.getState().events).toHaveLength(25);
    expect(usePrahariStore.getState().nextCursor).not.toBeNull();

    await usePrahariStore.getState().loadMoreEvents();
    const afterMore = usePrahariStore.getState();
    expect(afterMore.events).toHaveLength(40);
    expect(new Set(afterMore.events.map((e) => e.id)).size).toBe(40);
    expect(afterMore.nextCursor).toBeNull();
  });

  it('refreshes summary and full-scope count after delete and clear', async () => {
    await usePrahariStore.getState().hydrate();
    const deleted = await usePrahariStore.getState().deleteEvent('evt-002');
    expect(deleted).toBe(true);
    expect(usePrahariStore.getState().summaryTotal).toBe(16);
    expect(usePrahariStore.getState().fullScopeTotal).toBe(16);

    const cleared = await usePrahariStore.getState().clearAllEvents();
    expect(cleared).toBe(true);
    expect(usePrahariStore.getState().summaryTotal).toBe(0);
    expect(usePrahariStore.getState().events).toHaveLength(0);
  });
});

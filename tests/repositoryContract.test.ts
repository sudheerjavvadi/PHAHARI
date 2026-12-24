import { InMemoryEventRepository } from '../data/adapters/inMemoryEventRepository';
import { UnavailableAssessmentProvider } from '../data/adapters/unavailableAssessmentProvider';
import {
  SAMPLE_EVENTS,
  generateSyntheticEvents,
} from '../data/fixtures/sampleEvents';
import { mapRawPayloadToThreatEvent } from '../data/mappers/eventApiMapper';
import {
  DEMO_REFERENCE_TIME_ISO,
  createAppError,
  describeScoreBand,
  type ThreatEvent,
} from '../domain/models';
import { validateThreatEvent } from '../domain/validation';
import { defangInertText, formatEventDate } from '../utils/format';

describe('Sample fixture integrity & domain contracts', () => {
  it('contains 17 deterministic events with 16 in the 7-day window to 19 Dec 2026 12:00 UTC', async () => {
    const repo = new InMemoryEventRepository({
      initialEvents: SAMPLE_EVENTS,
      referenceTimeIso: DEMO_REFERENCE_TIME_ISO,
    });
    const all = await repo.list({ filters: {}, sort: 'newest', limit: 100 });
    expect(all.ok).toBe(true);
    if (!all.ok) return;
    expect(all.data.fullScopeTotal).toBe(17);

    const last7d = await repo.list({
      filters: { dateRange: '7d' },
      sort: 'newest',
      limit: 100,
    });
    expect(last7d.ok).toBe(true);
    if (!last7d.ok) return;
    expect(last7d.data.total).toBe(16);
    expect(last7d.data.fullScopeTotal).toBe(17);

    const evt2 = await repo.getById('evt-002');
    expect(evt2.ok).toBe(true);
    if (evt2.ok) {
      expect(evt2.data.risk).toBe('high');
      expect(evt2.data.category).toBe('banking');
    }

    const channels = new Set(all.data.items.map((e) => e.channel));
    expect(channels).toEqual(new Set(['sms', 'email', 'call']));

    const risks = new Set(all.data.items.map((e) => e.risk));
    expect(risks).toEqual(
      new Set(['high', 'suspicious', 'low_observed_risk', 'inconclusive']),
    );
  });

  it('keeps score bands aligned with preclassified demo risk', () => {
    for (const event of SAMPLE_EVENTS) {
      expect(event.isDemo).toBe(true);
      expect(validateThreatEvent(event)).not.toBeNull();
      if (event.risk === 'high') {
        expect(event.score).not.toBeNull();
        expect(event.score ?? 0).toBeGreaterThanOrEqual(60);
      } else if (event.risk === 'suspicious') {
        expect(event.score).not.toBeNull();
        expect(event.score ?? 0).toBeGreaterThanOrEqual(20);
        expect(event.score ?? 0).toBeLessThanOrEqual(59);
      } else if (event.risk === 'low_observed_risk') {
        expect(event.score).not.toBeNull();
        expect(event.score ?? 0).toBeLessThanOrEqual(19);
      } else {
        expect(event.score).toBeNull();
      }
    }
    expect(describeScoreBand(null)).toBe('Insufficient evidence');
    expect(describeScoreBand(86)).toContain('60–100');
  });

  it('handles search, channel, risk, sort, duplicates, and malformed dates safely', async () => {
    const edgeEvents: ThreatEvent[] = [
      {
        ...SAMPLE_EVENTS[0],
        id: 'dup-1',
        sourceAlias: 'A very long sender alias '.repeat(6).trim(),
        capturedAt: 'not-a-real-date',
      },
      {
        ...SAMPLE_EVENTS[1],
        id: 'dup-1', // duplicate ID must be deduped
      },
      ...SAMPLE_EVENTS.slice(0, 3),
    ];

    const repo = new InMemoryEventRepository({ initialEvents: edgeEvents });
    const list = await repo.list({ filters: {}, sort: 'risk_desc', limit: 25 });
    expect(list.ok).toBe(true);
    if (!list.ok) return;
    expect(list.data.fullScopeTotal).toBe(4);
    expect(list.data.items[0].risk).toBe('high');
    expect(formatEventDate('not-a-real-date')).toBe('Date unavailable');
    expect(defangInertText('visit parcel-check.example')).toContain('[.]example');

    const searchByCategory = await repo.list({
      filters: { search: 'banking' },
      sort: 'newest',
    });
    expect(searchByCategory.ok).toBe(true);
    if (searchByCategory.ok) {
      expect(searchByCategory.data.items.map((e) => e.id)).toEqual(['evt-002']);
    }
  });

  it('paginates 500 synthetic events with cursor and enforces max page size 100', async () => {
    const large = generateSyntheticEvents(500);
    const repo = new InMemoryEventRepository({ initialEvents: large });

    const page1 = await repo.list({ filters: {}, sort: 'newest', limit: 250 });
    expect(page1.ok).toBe(true);
    if (!page1.ok) return;
    expect(page1.data.items).toHaveLength(100);
    expect(page1.data.fullScopeTotal).toBe(500);
    expect(page1.data.nextCursor).not.toBeNull();

    const page2 = await repo.list({
      filters: {},
      sort: 'newest',
      cursor: page1.data.nextCursor,
      limit: 100,
    });
    expect(page2.ok).toBe(true);
    if (!page2.ok) return;
    expect(page2.data.items).toHaveLength(100);
    const overlap = page1.data.items.filter((a) =>
      page2.data.items.some((b) => b.id === a.id),
    );
    expect(overlap).toHaveLength(0);
  });

  it('returns typed errors for invalid ID, invalid cursor, missing record, and injected failures', async () => {
    const repo = new InMemoryEventRepository({ initialEvents: SAMPLE_EVENTS });

    const badId = await repo.getById('../etc/passwd');
    expect(badId.ok).toBe(false);
    if (!badId.ok) expect(badId.error.code).toBe('invalid_data');

    const missing = await repo.getById('evt-999');
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error.code).toBe('not_found');

    const badCursor = await repo.list({
      filters: {},
      sort: 'newest',
      cursor: 'corrupt',
    });
    expect(badCursor.ok).toBe(false);
    if (!badCursor.ok) expect(badCursor.error.code).toBe('invalid_data');

    const errorCodes = [
      'not_found',
      'unavailable',
      'timeout',
      'invalid_data',
      'unknown',
    ] as const;
    for (const code of errorCodes) {
      repo.setNextFailure(createAppError(code, `Simulated ${code}`, code === 'timeout'));
      const failed = await repo.list({ filters: {}, sort: 'newest' });
      expect(failed.ok).toBe(false);
      if (!failed.ok) {
        expect(failed.error.code).toBe(code);
      }
    }
  });

  it('supports delete and clear mutations cleanly and handles empty datasets', async () => {
    const repo = new InMemoryEventRepository({ initialEvents: SAMPLE_EVENTS });
    const del = await repo.deleteById('evt-001');
    expect(del.ok).toBe(true);
    const afterDel = await repo.list({ filters: {}, sort: 'newest' });
    expect(afterDel.ok && afterDel.data.fullScopeTotal).toBe(16);

    const cleared = await repo.clearAll();
    expect(cleared.ok && cleared.data.clearedCount).toBe(16);
    const empty = await repo.list({ filters: {}, sort: 'newest' });
    expect(empty.ok && empty.data.items.length).toBe(0);
    expect(empty.ok && empty.data.fullScopeTotal).toBe(0);
  });

  it('maps future snake_case API payloads and rejects invalid payloads', async () => {
    const mapped = mapRawPayloadToThreatEvent({
      id: 'api-001',
      channel: 'sms',
      source_alias: 'Demo Sender',
      captured_at: '2026-12-19T11:00:00Z',
      category: 'delivery',
      risk: 'suspicious',
      score: 40,
      analysis_status: 'complete',
      content_availability: 'preview_only',
      findings: [],
      unavailable_checks: [],
      recommended_action: 'Verify independently.',
      rule_version: 'future-1.0',
      is_demo: true,
    });
    expect(mapped?.id).toBe('api-001');

    const invalid = mapRawPayloadToThreatEvent({
      id: '',
      channel: 'pigeon',
      category: 'unknown',
      risk: 'high',
      score: 999,
      findings: [],
    });
    expect(invalid).toBeNull();

    const assessment = new UnavailableAssessmentProvider();
    const res = await assessment.assess({
      eventId: 'evt-002',
      channel: 'sms',
      ruleVersion: 'demo-rules-1.4.0',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('unavailable');
  });
});

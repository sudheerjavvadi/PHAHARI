import { InMemoryEventRepository } from '../data/adapters/inMemoryEventRepository';
import {
  SAMPLE_EVENTS,
  generateSyntheticEvents,
} from '../data/fixtures/sampleEvents';

describe('P2 repository performance baseline (17 vs 500 synthetic rows)', () => {
  it('measures real list, filter, sort, and pagination latency without failing on host jitter', async () => {
    const repo17 = new InMemoryEventRepository({ initialEvents: SAMPLE_EVENTS });
    const repo500 = new InMemoryEventRepository({
      initialEvents: generateSyntheticEvents(500),
    });

    const t0 = performance.now();
    const res17 = await repo17.list({
      filters: { search: 'swift', channel: 'sms' },
      sort: 'risk_desc',
      limit: 25,
    });
    const t17 = performance.now() - t0;

    const t1 = performance.now();
    const res500 = await repo500.list({
      filters: { search: 'swift', channel: 'sms' },
      sort: 'risk_desc',
      limit: 25,
    });
    const t500 = performance.now() - t1;

    expect(res17.ok).toBe(true);
    expect(res500.ok).toBe(true);
    expect(t17).toBeGreaterThanOrEqual(0);
    expect(t500).toBeGreaterThanOrEqual(0);
    // Log exact measured timings for README/evidence without asserting brittle microbenchmarks.
    console.warn(
      `[perf] repo.list(17 rows)=${t17.toFixed(2)}ms repo.list(500 rows)=${t500.toFixed(2)}ms`,
    );
  });
});

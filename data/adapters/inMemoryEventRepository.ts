import {
  DEFAULT_PAGE_SIZE,
  DEMO_REFERENCE_TIME_ISO,
  MAX_PAGE_SIZE,
  MAX_SEARCH_LENGTH,
  type AppError,
  type EventPage,
  type EventQuery,
  type Result,
  type RiskLevel,
  type SortOrder,
  type ThreatEvent,
  createAppError,
} from '../../domain/models';
import { type EventRepository } from '../../domain/repositories';
import { isSafeEventId, validateThreatEvent } from '../../domain/validation';
import { strings } from '../../i18n/enGB';
import { parseIsoTimestamp } from '../../utils/format';

const RISK_RANK: Record<RiskLevel, number> = {
  high: 4,
  suspicious: 3,
  inconclusive: 2,
  low_observed_risk: 1,
};

function compareEvents(a: ThreatEvent, b: ThreatEvent, sort: SortOrder): number {
  const timeA = parseIsoTimestamp(a.capturedAt) ?? -Infinity;
  const timeB = parseIsoTimestamp(b.capturedAt) ?? -Infinity;

  if (sort === 'oldest') {
    if (timeA !== timeB) {
      return timeA - timeB;
    }
    return a.id.localeCompare(b.id);
  }

  if (sort === 'risk_desc') {
    const rankDiff = RISK_RANK[b.risk] - RISK_RANK[a.risk];
    if (rankDiff !== 0) {
      return rankDiff;
    }
    if (timeA !== timeB) {
      return timeB - timeA;
    }
    return b.id.localeCompare(a.id);
  }

  // Default: newest first, tie-break deterministically by ID descending
  if (timeA !== timeB) {
    return timeB - timeA;
  }
  return b.id.localeCompare(a.id);
}

function encodeCursor(offset: number): string {
  return `off:${offset}`;
}

function decodeCursor(cursor: string | null | undefined): number | null {
  if (!cursor) {
    return 0;
  }
  const match = /^off:(\d+)$/.exec(cursor);
  if (!match) {
    return null;
  }
  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

export interface InMemoryEventRepositoryOptions {
  readonly initialEvents: readonly ThreatEvent[];
  readonly referenceTimeIso?: string;
  /** Optional simulated delay in milliseconds (0 by default for crisp tests/UI). */
  readonly simulatedDelayMs?: number;
  /** Optional injected failure hook for deterministic error/timeout/retry tests. */
  readonly failNextWith?: AppError | null;
}

export class InMemoryEventRepository implements EventRepository {
  private events: ThreatEvent[];
  private readonly referenceTimeIso: string;
  private readonly simulatedDelayMs: number;
  private pendingFailure: AppError | null;

  constructor(options: InMemoryEventRepositoryOptions) {
    this.referenceTimeIso = options.referenceTimeIso ?? DEMO_REFERENCE_TIME_ISO;
    this.simulatedDelayMs = options.simulatedDelayMs ?? 0;
    this.pendingFailure = options.failNextWith ?? null;
    this.events = this.validateAndDedupe(options.initialEvents);
  }

  private validateAndDedupe(raw: readonly ThreatEvent[]): ThreatEvent[] {
    const seen = new Set<string>();
    const valid: ThreatEvent[] = [];
    for (const candidate of raw) {
      const checked = validateThreatEvent(candidate);
      if (!checked || seen.has(checked.id)) {
        continue;
      }
      seen.add(checked.id);
      valid.push(checked);
    }
    return valid;
  }

  private async maybeDelay(): Promise<void> {
    if (this.simulatedDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.simulatedDelayMs));
    }
  }

  private consumeFailure(): AppError | null {
    if (!this.pendingFailure) {
      return null;
    }
    const err = this.pendingFailure;
    this.pendingFailure = null;
    return err;
  }

  /** Test helper to inject a one-shot typed error without exposing internals to UI views. */
  setNextFailure(error: AppError | null): void {
    this.pendingFailure = error;
  }

  async list(query: EventQuery): Promise<Result<EventPage>> {
    await this.maybeDelay();
    const injected = this.consumeFailure();
    if (injected) {
      return { ok: false, error: injected };
    }

    const offset = decodeCursor(query.cursor);
    if (offset === null) {
      return {
        ok: false,
        error: createAppError(
          'invalid_data',
          'The page cursor could not be read.',
          false,
        ),
      };
    }

    const rawLimit = query.limit ?? DEFAULT_PAGE_SIZE;
    const limit = Math.max(1, Math.min(MAX_PAGE_SIZE, Math.floor(rawLimit)));
    const rawSearch = (query.filters.search ?? '').slice(0, MAX_SEARCH_LENGTH);
    const search = rawSearch.trim().toLowerCase();
    const refMs = parseIsoTimestamp(this.referenceTimeIso) ?? Date.now();

    const filtered = this.events.filter((event) => {
      if (query.filters.channel && query.filters.channel !== 'all') {
        if (event.channel !== query.filters.channel) {
          return false;
        }
      }
      if (query.filters.risk && query.filters.risk !== 'all') {
        if (event.risk !== query.filters.risk) {
          return false;
        }
      }
      if (query.filters.category && query.filters.category !== 'all') {
        if (event.category !== query.filters.category) {
          return false;
        }
      }
      if (query.filters.dateRange && query.filters.dateRange !== 'all') {
        const eventMs = parseIsoTimestamp(event.capturedAt);
        if (eventMs === null) {
          return false;
        }
        const days = query.filters.dateRange === '7d' ? 7 : 30;
        const windowStart = refMs - days * 24 * 60 * 60 * 1000;
        if (eventMs < windowStart || eventMs > refMs) {
          return false;
        }
      }
      if (search.length > 0) {
        const categoryLabel = strings.category[event.category].toLowerCase();
        const aliasMatch = event.sourceAlias.toLowerCase().includes(search);
        const categoryKeyMatch = event.category.toLowerCase().includes(search);
        const categoryLabelMatch = categoryLabel.includes(search);
        if (!aliasMatch && !categoryKeyMatch && !categoryLabelMatch) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => compareEvents(a, b, query.sort));
    const slice = sorted.slice(offset, offset + limit);
    const nextOffset = offset + slice.length;
    const nextCursor = nextOffset < sorted.length ? encodeCursor(nextOffset) : null;

    return {
      ok: true,
      data: {
        items: slice,
        nextCursor,
        total: sorted.length,
        fullScopeTotal: this.events.length,
        referenceTimeIso: this.referenceTimeIso,
      },
    };
  }

  async getById(id: string): Promise<Result<ThreatEvent>> {
    await this.maybeDelay();
    const injected = this.consumeFailure();
    if (injected) {
      return { ok: false, error: injected };
    }
    if (!isSafeEventId(id)) {
      return {
        ok: false,
        error: createAppError(
          'invalid_data',
          'That event ID format is not valid.',
          false,
        ),
      };
    }
    const found = this.events.find((event) => event.id === id.trim());
    if (!found) {
      return {
        ok: false,
        error: createAppError(
          'not_found',
          'This sample event could not be found in the current demo history.',
          false,
        ),
      };
    }
    return { ok: true, data: found };
  }

  async deleteById(id: string): Promise<Result<{ readonly deletedId: string }>> {
    await this.maybeDelay();
    const injected = this.consumeFailure();
    if (injected) {
      return { ok: false, error: injected };
    }
    if (!isSafeEventId(id)) {
      return {
        ok: false,
        error: createAppError(
          'invalid_data',
          'That event ID format is not valid.',
          false,
        ),
      };
    }
    const index = this.events.findIndex((event) => event.id === id.trim());
    if (index === -1) {
      return {
        ok: false,
        error: createAppError(
          'not_found',
          'This sample event was already removed.',
          false,
        ),
      };
    }
    this.events = [
      ...this.events.slice(0, index),
      ...this.events.slice(index + 1),
    ];
    return { ok: true, data: { deletedId: id.trim() } };
  }

  async clearAll(): Promise<Result<{ readonly clearedCount: number }>> {
    await this.maybeDelay();
    const injected = this.consumeFailure();
    if (injected) {
      return { ok: false, error: injected };
    }
    const clearedCount = this.events.length;
    this.events = [];
    return { ok: true, data: { clearedCount } };
  }
}

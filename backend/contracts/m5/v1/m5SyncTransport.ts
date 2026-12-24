/**
 * Opt-in M5 HTTP Sync & Assessment Transport (for M1-M3 integration without wiring default app).
 */

export interface M5TransportConfig {
  readonly baseUrl: string;
  readonly bearerToken: string;
}

export interface M5PullResponse {
  readonly contract_version: 'm5.v1';
  readonly items: readonly {
    readonly seq: number;
    readonly kind: 'event' | 'tombstone' | 'preferences';
    readonly event_id: string | null;
    readonly fixture_id: string | null;
    readonly deleted: boolean;
    readonly preferences: Record<string, unknown> | null;
    readonly updated_at: string;
  }[];
  readonly next_seq: number;
  readonly has_more: boolean;
  readonly cursor_epoch: number;
}

export class M5HttpSyncTransport {
  private readonly baseUrl: string;
  private readonly bearerToken: string;

  constructor(config: M5TransportConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.bearerToken = config.bearerToken;
  }

  private async postJson<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.bearerToken}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error_code?: string };
      throw new Error(`M5 HTTP ${res.status}: ${err.error_code ?? 'unknown'}`);
    }
    return (await res.json()) as T;
  }

  async registerDevice(deviceId: string, platform: 'android' | 'web' | 'test', appVersion: string) {
    return this.postJson<{ cursor_epoch: number }>('/v1/sync/register', {
      device_id: deviceId,
      platform,
      app_version: appVersion,
    });
  }

  async pushEvent(opId: string, deviceId: string, eventId: string, fixtureId: string, deleted: boolean) {
    return this.postJson<{ seq: number; replayed: boolean; cursor_epoch: number }>('/v1/sync/events', {
      op_id: opId,
      device_id: deviceId,
      event_id: eventId,
      fixture_id: fixtureId,
      deleted,
      sync_opted_in: true,
    });
  }

  async pullChanges(deviceId: string, sinceSeq: number, limit = 25, cursorEpoch?: number) {
    return this.postJson<M5PullResponse>('/v1/sync/pull', {
      device_id: deviceId,
      since_seq: sinceSeq,
      limit,
      ...(cursorEpoch !== undefined ? { cursor_epoch: cursorEpoch } : {}),
    });
  }

  async clearSyncedDemoData() {
    return this.postJson<{ cleared_events: number; cursor_epoch: number }>('/v1/sync/clear', {
      confirm_clear: true,
    });
  }
}

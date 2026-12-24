import { type Result, type UserPreferences } from '../../domain/models';
import { type PreferencesRepository } from '../../domain/repositories';

export const DEFAULT_PREFERENCES: UserPreferences = {
  consentStatus: 'unset',
  consentUpdatedAt: null,
  demoModeExplored: false,
  simulatedPermissions: {
    sms: 'not_set',
    email: 'not_set',
    call: 'not_set',
  },
  channelPaused: {
    sms: false,
    email: false,
    call: false,
  },
  retentionPreference: 'session_only',
  remoteChecksEnabled: false,
  themeMode: 'system',
  simplifiedGuidance: false,
  largeTextAssist: false,
};

/**
 * In-memory preferences store for demo lifecycle transparency.
 * Resets on full app process restart (never persists sensitive data).
 */
export class InMemoryPreferencesRepository implements PreferencesRepository {
  private current: UserPreferences;

  constructor(initial: UserPreferences = DEFAULT_PREFERENCES) {
    this.current = initial;
  }

  async load(): Promise<Result<UserPreferences>> {
    return { ok: true, data: this.current };
  }

  async save(next: UserPreferences): Promise<Result<UserPreferences>> {
    this.current = {
      ...next,
      // Enforce demo boundary: remote checks remain disabled in this build.
      remoteChecksEnabled: false,
    };
    return { ok: true, data: this.current };
  }

  async reset(): Promise<Result<UserPreferences>> {
    this.current = DEFAULT_PREFERENCES;
    return { ok: true, data: this.current };
  }
}

import { create } from 'zustand';

import {
  DEFAULT_PAGE_SIZE,
  DEMO_REFERENCE_TIME_ISO,
  type AppError,
  type Channel,
  type ChannelCapability,
  type ConsentStatus,
  type DateRangeFilter,
  type DemoPermissionChoice,
  type EventFilters,
  type RetentionPreference,
  type RiskLevel,
  type SortOrder,
  type ThreatEvent,
  type UserPreferences,
} from '../domain/models';
import { getAppDependencies } from '../providers/compositionRoot';

export const DEFAULT_FILTERS: EventFilters = {
  search: '',
  channel: 'all',
  risk: 'all',
  category: 'all',
  dateRange: 'all',
};

const INITIAL_PREFERENCES: UserPreferences = {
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

// Module-level monotonic request counter to reject stale async responses safely.
let listRequestSeq = 0;
let summaryRequestSeq = 0;

function mergeUniqueById(
  existing: readonly ThreatEvent[],
  incoming: readonly ThreatEvent[],
): ThreatEvent[] {
  const seen = new Set<string>(existing.map((e) => e.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export interface PrahariStoreState {
  hydrated: boolean;
  onboardingComplete: boolean;
  sampleAlertDismissed: boolean;

  preferences: UserPreferences;
  capabilities: readonly ChannelCapability[];

  // Activity list state (filtered, paginated)
  events: readonly ThreatEvent[];
  total: number;
  fullScopeTotal: number;
  nextCursor: string | null;
  referenceTimeIso: string;
  filters: EventFilters;
  sort: SortOrder;
  isLoadingList: boolean;
  isLoadingMore: boolean;
  listError: AppError | null;

  // Derived Home summary snapshot (full dataset, independent of Activity filters)
  summaryEvents: readonly ThreatEvent[];
  summaryTotal: number;
  summaryRecentElevated: readonly ThreatEvent[];
  summaryCountsByChannel: Readonly<Record<Channel, number>>;
  summaryDateTimestamps: readonly string[];
  summaryError: AppError | null;
  isLoadingSummary: boolean;

  // Mutation feedback
  lastMutationError: AppError | null;
  isMutating: boolean;

  // Actions
  hydrate: () => Promise<void>;
  refreshSummary: () => Promise<void>;
  loadEvents: (options?: { reset?: boolean }) => Promise<void>;
  loadMoreEvents: () => Promise<void>;

  setSearch: (search: string) => void;
  setChannelFilter: (channel: Channel | 'all') => void;
  setRiskFilter: (risk: RiskLevel | 'all') => void;
  setDateRangeFilter: (dateRange: DateRangeFilter) => void;
  setSort: (sort: SortOrder) => void;
  resetFilters: () => void;

  deleteEvent: (id: string) => Promise<boolean>;
  clearAllEvents: () => Promise<boolean>;
  clearMutationError: () => void;

  setConsent: (status: ConsentStatus) => Promise<void>;
  exploreDemoWithoutConsent: () => Promise<void>;
  completeOnboarding: () => void;
  setSimulatedPermission: (
    channel: Channel,
    choice: DemoPermissionChoice,
  ) => Promise<void>;
  toggleChannelPaused: (channel: Channel) => Promise<void>;
  setRetentionPreference: (pref: RetentionPreference) => Promise<void>;
  setThemeMode: (mode: 'system' | 'light' | 'dark') => Promise<void>;
  setSimplifiedGuidance: (enabled: boolean) => Promise<void>;
  setLargeTextAssist: (enabled: boolean) => Promise<void>;
  dismissSampleAlert: () => void;

  /** Test helper to reset store cleanly between unit/component tests. */
  resetStoreForTests: () => void;
}

function buildChannelCounts(
  items: readonly ThreatEvent[],
): Record<Channel, number> {
  const counts: Record<Channel, number> = { sms: 0, email: 0, call: 0 };
  for (const item of items) {
    counts[item.channel] += 1;
  }
  return counts;
}

export const usePrahariStore = create<PrahariStoreState>((set, get) => ({
  hydrated: false,
  onboardingComplete: false,
  sampleAlertDismissed: false,

  preferences: INITIAL_PREFERENCES,
  capabilities: [],

  events: [],
  total: 0,
  fullScopeTotal: 0,
  nextCursor: null,
  referenceTimeIso: DEMO_REFERENCE_TIME_ISO,
  filters: DEFAULT_FILTERS,
  sort: 'newest',
  isLoadingList: false,
  isLoadingMore: false,
  listError: null,

  summaryEvents: [],
  summaryTotal: 0,
  summaryRecentElevated: [],
  summaryCountsByChannel: { sms: 0, email: 0, call: 0 },
  summaryDateTimestamps: [],
  summaryError: null,
  isLoadingSummary: false,

  lastMutationError: null,
  isMutating: false,

  async hydrate() {
    const deps = getAppDependencies();
    const [prefRes, capRes] = await Promise.all([
      deps.preferencesRepository.load(),
      deps.capabilityProvider.getCapabilities(),
    ]);

    set({
      preferences: prefRes.ok ? prefRes.data : INITIAL_PREFERENCES,
      capabilities: capRes.ok ? capRes.data : [],
      hydrated: true,
    });

    await Promise.all([get().refreshSummary(), get().loadEvents({ reset: true })]);
  },

  async refreshSummary() {
    const reqId = ++summaryRequestSeq;
    set({ isLoadingSummary: true, summaryError: null });
    const deps = getAppDependencies();
    const res = await deps.eventRepository.list({
      filters: DEFAULT_FILTERS,
      sort: 'newest',
      cursor: null,
      limit: 100,
    });

    if (reqId !== summaryRequestSeq) {
      return;
    }
    if (!res.ok) {
      set({ isLoadingSummary: false, summaryError: res.error });
      return;
    }

    const items = res.data.items;
    const recentElevated = items
      .filter((event) => event.risk === 'high' || event.risk === 'suspicious')
      .slice(0, 3);

    set({
      summaryEvents: items,
      summaryTotal: res.data.fullScopeTotal,
      summaryRecentElevated: recentElevated,
      summaryCountsByChannel: buildChannelCounts(items),
      summaryDateTimestamps: items.map((event) => event.capturedAt),
      referenceTimeIso: res.data.referenceTimeIso,
      isLoadingSummary: false,
      summaryError: null,
    });
  },

  async loadEvents(options) {
    const reset = options?.reset ?? true;
    const state = get();
    if (!reset && state.isLoadingMore) {
      return;
    }

    const reqId = ++listRequestSeq;
    if (reset) {
      set({ isLoadingList: true, listError: null, isLoadingMore: false });
    } else {
      set({ isLoadingMore: true, listError: null });
    }

    const deps = getAppDependencies();
    const res = await deps.eventRepository.list({
      filters: state.filters,
      sort: state.sort,
      cursor: reset ? null : state.nextCursor,
      limit: DEFAULT_PAGE_SIZE,
    });

    // Reject stale response if a newer query or mutation started meanwhile.
    if (reqId !== listRequestSeq) {
      return;
    }

    if (!res.ok) {
      // Preserve existing rows on failure so users do not lose visible context.
      set({
        isLoadingList: false,
        isLoadingMore: false,
        listError: res.error,
      });
      return;
    }

    set((prev) => ({
      events: reset
        ? res.data.items
        : mergeUniqueById(prev.events, res.data.items),
      total: res.data.total,
      fullScopeTotal: res.data.fullScopeTotal,
      nextCursor: res.data.nextCursor,
      referenceTimeIso: res.data.referenceTimeIso,
      isLoadingList: false,
      isLoadingMore: false,
      listError: null,
    }));
  },

  async loadMoreEvents() {
    const state = get();
    if (!state.nextCursor || state.isLoadingList || state.isLoadingMore) {
      return;
    }
    await get().loadEvents({ reset: false });
  },

  setSearch(search) {
    set((prev) => ({
      filters: { ...prev.filters, search },
      nextCursor: null,
    }));
    void get().loadEvents({ reset: true });
  },

  setChannelFilter(channel) {
    set((prev) => ({
      filters: { ...prev.filters, channel },
      nextCursor: null,
    }));
    void get().loadEvents({ reset: true });
  },

  setRiskFilter(risk) {
    set((prev) => ({
      filters: { ...prev.filters, risk },
      nextCursor: null,
    }));
    void get().loadEvents({ reset: true });
  },

  setDateRangeFilter(dateRange) {
    set((prev) => ({
      filters: { ...prev.filters, dateRange },
      nextCursor: null,
    }));
    void get().loadEvents({ reset: true });
  },

  setSort(sort) {
    set({ sort, nextCursor: null });
    void get().loadEvents({ reset: true });
  },

  resetFilters() {
    set({ filters: DEFAULT_FILTERS, sort: 'newest', nextCursor: null });
    void get().loadEvents({ reset: true });
  },

  async deleteEvent(id) {
    set({ isMutating: true, lastMutationError: null });
    const deps = getAppDependencies();
    const res = await deps.eventRepository.deleteById(id);
    if (!res.ok) {
      set({ isMutating: false, lastMutationError: res.error });
      return false;
    }
    set({ isMutating: false, lastMutationError: null, nextCursor: null });
    await Promise.all([get().refreshSummary(), get().loadEvents({ reset: true })]);
    return true;
  },

  async clearAllEvents() {
    set({ isMutating: true, lastMutationError: null });
    const deps = getAppDependencies();
    const res = await deps.eventRepository.clearAll();
    if (!res.ok) {
      set({ isMutating: false, lastMutationError: res.error });
      return false;
    }
    set({ isMutating: false, lastMutationError: null, nextCursor: null });
    await Promise.all([get().refreshSummary(), get().loadEvents({ reset: true })]);
    return true;
  },

  clearMutationError() {
    set({ lastMutationError: null });
  },

  async setConsent(status) {
    const prev = get().preferences;
    const nextPermissions =
      status === 'revoked' || status === 'declined'
        ? {
            sms: status === 'revoked' ? 'revoked' : 'not_set',
            email: status === 'revoked' ? 'revoked' : 'not_set',
            call: status === 'revoked' ? 'revoked' : 'not_set',
          }
        : prev.simulatedPermissions;

    const next: UserPreferences = {
      ...prev,
      consentStatus: status,
      consentUpdatedAt: new Date().toISOString(),
      simulatedPermissions: nextPermissions as Record<
        Channel,
        DemoPermissionChoice
      >,
    };
    const deps = getAppDependencies();
    const res = await deps.preferencesRepository.save(next);
    if (res.ok) {
      set({ preferences: res.data });
    }
  },

  async exploreDemoWithoutConsent() {
    const prev = get().preferences;
    const next: UserPreferences = {
      ...prev,
      demoModeExplored: true,
    };
    const deps = getAppDependencies();
    const res = await deps.preferencesRepository.save(next);
    if (res.ok) {
      set({ preferences: res.data, onboardingComplete: true });
    } else {
      set({ onboardingComplete: true });
    }
  },

  completeOnboarding() {
    set({ onboardingComplete: true });
  },

  async setSimulatedPermission(channel, choice) {
    const prev = get().preferences;
    const next: UserPreferences = {
      ...prev,
      simulatedPermissions: {
        ...prev.simulatedPermissions,
        [channel]: choice,
      },
    };
    const deps = getAppDependencies();
    const res = await deps.preferencesRepository.save(next);
    if (res.ok) {
      set({ preferences: res.data });
    }
  },

  async toggleChannelPaused(channel) {
    const prev = get().preferences;
    const next: UserPreferences = {
      ...prev,
      channelPaused: {
        ...prev.channelPaused,
        [channel]: !prev.channelPaused[channel],
      },
    };
    const deps = getAppDependencies();
    const res = await deps.preferencesRepository.save(next);
    if (res.ok) {
      set({ preferences: res.data });
    }
  },

  async setRetentionPreference(pref) {
    const prev = get().preferences;
    const next: UserPreferences = {
      ...prev,
      retentionPreference: pref,
    };
    const deps = getAppDependencies();
    const res = await deps.preferencesRepository.save(next);
    if (res.ok) {
      set({ preferences: res.data });
    }
  },

  async setThemeMode(mode) {
    const prev = get().preferences;
    const next: UserPreferences = {
      ...prev,
      themeMode: mode,
    };
    const deps = getAppDependencies();
    const res = await deps.preferencesRepository.save(next);
    if (res.ok) {
      set({ preferences: res.data });
    }
  },

  async setSimplifiedGuidance(enabled) {
    const prev = get().preferences;
    const next: UserPreferences = {
      ...prev,
      simplifiedGuidance: enabled,
    };
    const deps = getAppDependencies();
    const res = await deps.preferencesRepository.save(next);
    if (res.ok) {
      set({ preferences: res.data });
    }
  },

  async setLargeTextAssist(enabled) {
    const prev = get().preferences;
    const next: UserPreferences = {
      ...prev,
      largeTextAssist: enabled,
    };
    const deps = getAppDependencies();
    const res = await deps.preferencesRepository.save(next);
    if (res.ok) {
      set({ preferences: res.data });
    }
  },

  dismissSampleAlert() {
    set({ sampleAlertDismissed: true });
  },

  resetStoreForTests() {
    listRequestSeq += 1;
    summaryRequestSeq += 1;
    set({
      hydrated: false,
      onboardingComplete: false,
      sampleAlertDismissed: false,
      preferences: INITIAL_PREFERENCES,
      capabilities: [],
      events: [],
      total: 0,
      fullScopeTotal: 0,
      nextCursor: null,
      referenceTimeIso: DEMO_REFERENCE_TIME_ISO,
      filters: DEFAULT_FILTERS,
      sort: 'newest',
      isLoadingList: false,
      isLoadingMore: false,
      listError: null,
      summaryEvents: [],
      summaryTotal: 0,
      summaryRecentElevated: [],
      summaryCountsByChannel: { sms: 0, email: 0, call: 0 },
      summaryDateTimestamps: [],
      summaryError: null,
      isLoadingSummary: false,
      lastMutationError: null,
      isMutating: false,
    });
  },
}));

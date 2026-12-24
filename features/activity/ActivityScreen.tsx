import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DangerButton, SecondaryButton } from '../../components/Buttons';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DemoBanner } from '../../components/DemoBanner';
import { EventRow } from '../../components/EventRow';
import { FilterChips, type FilterChipOption } from '../../components/FilterChips';
import { StateView } from '../../components/StateView';
import {
  type Channel,
  type DateRangeFilter,
  MAX_SEARCH_LENGTH,
  type RiskLevel,
  type SortOrder,
  type ThreatEvent,
} from '../../domain/models';
import { strings } from '../../i18n/enGB';
import { useAppTheme } from '../../providers/AppProvider';
import { usePrahariStore } from '../../stores/usePrahariStore';
import { layout, radius, spacing, typography } from '../../theme/tokens';

const CHANNEL_OPTIONS: readonly FilterChipOption<Channel | 'all'>[] = [
  { value: 'all', label: 'All', testID: 'filter-channel-all' },
  { value: 'sms', label: 'SMS', testID: 'filter-channel-sms' },
  { value: 'email', label: 'Email', testID: 'filter-channel-email' },
  { value: 'call', label: 'Calls', testID: 'filter-channel-call' },
];

const RISK_OPTIONS: readonly FilterChipOption<RiskLevel | 'all'>[] = [
  { value: 'all', label: 'All', testID: 'filter-risk-all' },
  { value: 'high', label: 'High risk', testID: 'filter-risk-high' },
  { value: 'suspicious', label: 'Suspicious', testID: 'filter-risk-suspicious' },
  {
    value: 'low_observed_risk',
    label: 'Low observed',
    testID: 'filter-risk-low_observed_risk',
  },
  {
    value: 'inconclusive',
    label: 'Inconclusive',
    testID: 'filter-risk-inconclusive',
  },
];

const DATE_OPTIONS: readonly FilterChipOption<DateRangeFilter>[] = [
  { value: 'all', label: 'All dates', testID: 'filter-date-all' },
  { value: '7d', label: 'Last 7 days', testID: 'filter-date-7d' },
  { value: '30d', label: 'Last 30 days', testID: 'filter-date-30d' },
];

const SORT_OPTIONS: readonly FilterChipOption<SortOrder>[] = [
  { value: 'newest', label: 'Newest', testID: 'sort-newest' },
  { value: 'oldest', label: 'Oldest', testID: 'sort-oldest' },
  { value: 'risk_desc', label: 'Highest risk', testID: 'sort-risk_desc' },
];

export function ActivityScreen() {
  const { colors } = useAppTheme();
  const events = usePrahariStore((state) => state.events);
  const total = usePrahariStore((state) => state.total);
  const fullScopeTotal = usePrahariStore((state) => state.fullScopeTotal);
  const nextCursor = usePrahariStore((state) => state.nextCursor);
  const filters = usePrahariStore((state) => state.filters);
  const sort = usePrahariStore((state) => state.sort);
  const isLoadingList = usePrahariStore((state) => state.isLoadingList);
  const isLoadingMore = usePrahariStore((state) => state.isLoadingMore);
  const listError = usePrahariStore((state) => state.listError);
  const isMutating = usePrahariStore((state) => state.isMutating);
  const lastMutationError = usePrahariStore((state) => state.lastMutationError);

  const setSearch = usePrahariStore((state) => state.setSearch);
  const setChannelFilter = usePrahariStore((state) => state.setChannelFilter);
  const setRiskFilter = usePrahariStore((state) => state.setRiskFilter);
  const setDateRangeFilter = usePrahariStore((state) => state.setDateRangeFilter);
  const setSort = usePrahariStore((state) => state.setSort);
  const resetFilters = usePrahariStore((state) => state.resetFilters);
  const loadEvents = usePrahariStore((state) => state.loadEvents);
  const loadMoreEvents = usePrahariStore((state) => state.loadMoreEvents);
  const deleteEvent = usePrahariStore((state) => state.deleteEvent);
  const clearAllEvents = usePrahariStore((state) => state.clearAllEvents);
  const clearMutationError = usePrahariStore((state) => state.clearMutationError);

  const [pendingDelete, setPendingDelete] = useState<ThreatEvent | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const hasActiveFilters = useMemo(
    () =>
      (filters.search ?? '').trim().length > 0 ||
      filters.channel !== 'all' ||
      filters.risk !== 'all' ||
      filters.dateRange !== 'all' ||
      sort !== 'newest',
    [filters, sort],
  );

  const handleConfirmDelete = async () => {
    if (!pendingDelete) {
      return;
    }
    const ok = await deleteEvent(pendingDelete.id);
    if (ok) {
      setPendingDelete(null);
    }
  };

  const handleConfirmClearAll = async () => {
    const ok = await clearAllEvents();
    if (ok) {
      setConfirmClearOpen(false);
    }
  };

  const listHeader = (
    <View style={styles.headerBlock}>
      <Text
        accessibilityRole="header"
        style={[styles.pageTitle, { color: colors.text }]}
        maxFontSizeMultiplier={1.8}
      >
        {strings.activity.title}
      </Text>

      <DemoBanner compact />

      <View
        style={[
          styles.searchBox,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Ionicons
          name="search-outline"
          size={20}
          color={colors.secondary}
          accessible={false}
        />
        <TextInput
          testID="activity-search-input"
          value={filters.search ?? ''}
          onChangeText={setSearch}
          placeholder={strings.activity.searchPlaceholder}
          placeholderTextColor={colors.secondary}
          accessibilityLabel={strings.activity.searchLabel}
          maxLength={MAX_SEARCH_LENGTH}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.searchInput, { color: colors.text }]}
          maxFontSizeMultiplier={1.8}
        />
        {(filters.search ?? '').length > 0 ? (
          <Pressable
            testID="activity-search-clear"
            accessibilityRole="button"
            accessibilityLabel="Clear search text"
            onPress={() => setSearch('')}
            style={styles.clearIconBtn}
          >
            <Ionicons
              name="close-circle"
              size={20}
              color={colors.secondary}
              accessible={false}
            />
          </Pressable>
        ) : null}
      </View>

      <FilterChips
        label="Channel"
        options={CHANNEL_OPTIONS}
        selected={filters.channel ?? 'all'}
        onSelect={setChannelFilter}
      />
      <FilterChips
        label="Risk"
        options={RISK_OPTIONS}
        selected={filters.risk ?? 'all'}
        onSelect={setRiskFilter}
      />
      <FilterChips
        label="Date range"
        options={DATE_OPTIONS}
        selected={filters.dateRange ?? 'all'}
        onSelect={setDateRangeFilter}
      />
      <FilterChips
        label={strings.activity.sortLabel}
        options={SORT_OPTIONS}
        selected={sort}
        onSelect={setSort}
      />

      <View style={styles.toolbarRow}>
        <Text
          testID="activity-count"
          style={[styles.countText, { color: colors.secondary }]}
          maxFontSizeMultiplier={1.8}
        >
          Showing {events.length} of {total}
          {total !== fullScopeTotal ? ` (${fullScopeTotal} total)` : ' sample'}
        </Text>
        <View style={styles.toolbarButtons}>
          {hasActiveFilters ? (
            <SecondaryButton
              label={strings.activity.resetFilters}
              onPress={resetFilters}
              testID="activity-reset-filters"
            />
          ) : null}
          {fullScopeTotal > 0 ? (
            <DangerButton
              label={strings.activity.clearAll}
              onPress={() => setConfirmClearOpen(true)}
              testID="activity-clear-all"
            />
          ) : null}
        </View>
      </View>

      {lastMutationError ? (
        <View
          testID="activity-mutation-error"
          accessibilityRole="alert"
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.dangerBg,
              borderColor: colors.dangerBorder,
            },
          ]}
        >
          <Text style={[styles.errorText, { color: colors.dangerText }]}>
            {lastMutationError.message}
          </Text>
          <Pressable
            onPress={clearMutationError}
            accessibilityRole="button"
            accessibilityLabel="Dismiss error"
            style={styles.dismissBtn}
          >
            <Text style={[styles.dismissText, { color: colors.dangerText }]}>
              Dismiss
            </Text>
          </Pressable>
        </View>
      ) : null}

      {listError && events.length > 0 ? (
        <View
          testID="activity-list-error-inline"
          accessibilityRole="alert"
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.dangerBg,
              borderColor: colors.dangerBorder,
            },
          ]}
        >
          <Text style={[styles.errorText, { color: colors.dangerText }]}>
            {listError.message}
          </Text>
          <SecondaryButton
            label={strings.activity.retry}
            onPress={() => {
              void loadEvents({ reset: true });
            }}
            testID="activity-retry-inline"
          />
        </View>
      ) : null}
    </View>
  );

  const listEmpty = () => {
    if (isLoadingList) {
      return (
        <StateView
          kind="loading"
          title="Loading sample activity"
          testID="activity-loading"
        />
      );
    }
    if (listError) {
      return (
        <StateView
          kind="error"
          title={strings.activity.errorTitle}
          body={listError.message}
          actionLabel={strings.activity.retry}
          onAction={() => {
            void loadEvents({ reset: true });
          }}
          testID="activity-error"
        />
      );
    }
    if (fullScopeTotal === 0) {
      return (
        <StateView
          kind="empty"
          title={strings.activity.emptyTitle}
          body={strings.activity.emptyBody}
          testID="activity-empty-history"
        />
      );
    }
    return (
      <StateView
        kind="empty"
        title={strings.activity.noMatchesTitle}
        body={strings.activity.noMatchesBody}
        actionLabel={strings.activity.resetFilters}
        onAction={resetFilters}
        testID="activity-no-matches"
      />
    );
  };

  const listFooter = () => {
    if (isLoadingMore) {
      return (
        <View style={styles.footerPad}>
          <ActivityIndicator color={colors.primary} size="small" />
        </View>
      );
    }
    if (nextCursor) {
      return (
        <View style={styles.footerPad}>
          <SecondaryButton
            label={strings.activity.loadMore}
            onPress={() => {
              void loadMoreEvents();
            }}
            testID="activity-load-more"
          />
        </View>
      );
    }
    return <View style={styles.footerEndSpace} />;
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.bg }]}
      edges={['top', 'left', 'right']}
    >
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FlatList
          testID="activity-list"
          data={events}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={listEmpty}
          ListFooterComponent={listFooter}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (nextCursor && !isLoadingMore && !isLoadingList) {
              void loadMoreEvents();
            }
          }}
          renderItem={({ item }) => (
            <EventRow
              event={item}
              onPress={(selected) => router.push(`/event/${selected.id}`)}
              onDelete={(selected) => setPendingDelete(selected)}
            />
          )}
        />
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={pendingDelete !== null}
        title={strings.activity.deleteOneTitle}
        message={strings.activity.deleteOneMessage}
        confirmLabel={strings.activity.deleteOneConfirm}
        cancelLabel={strings.activity.cancel}
        busy={isMutating}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          void handleConfirmDelete();
        }}
        testID="confirm-delete-one"
      />

      <ConfirmDialog
        visible={confirmClearOpen}
        title={strings.activity.clearAllTitle}
        message={strings.activity.clearAllMessage}
        confirmLabel={strings.activity.clearAllConfirm}
        cancelLabel={strings.activity.cancel}
        busy={isMutating}
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          void handleConfirmClearAll();
        }}
        testID="confirm-clear-all"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  headerBlock: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  pageTitle: {
    ...typography.heading,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    ...typography.body,
  },
  clearIconBtn: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.sm,
  },
  toolbarRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  countText: {
    ...typography.bodySm,
    fontWeight: '600',
  },
  toolbarButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  errorText: {
    ...typography.bodySm,
  },
  dismissBtn: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  dismissText: {
    ...typography.bodySm,
    fontWeight: '700',
  },
  footerPad: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  footerEndSpace: {
    height: spacing.xxl,
  },
});

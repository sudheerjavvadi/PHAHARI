import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '../../components/BrandMark';
import { SecondaryButton, TextButton } from '../../components/Buttons';
import { ChannelRow } from '../../components/ChannelRow';
import { DemoBanner } from '../../components/DemoBanner';
import { EventRow } from '../../components/EventRow';
import { SectionHeader } from '../../components/SectionHeader';
import { StateView } from '../../components/StateView';
import { strings } from '../../i18n/enGB';
import { useAppTheme } from '../../providers/AppProvider';
import { usePrahariStore } from '../../stores/usePrahariStore';
import { layout, radius, spacing, typography } from '../../theme/tokens';
import { formatDateScopeLabel } from '../../utils/format';

export function HomeScreen() {
  const { colors } = useAppTheme();
  const preferences = usePrahariStore((state) => state.preferences);
  const capabilities = usePrahariStore((state) => state.capabilities);
  const summaryTotal = usePrahariStore((state) => state.summaryTotal);
  const summaryRecentElevated = usePrahariStore(
    (state) => state.summaryRecentElevated,
  );
  const summaryCountsByChannel = usePrahariStore(
    (state) => state.summaryCountsByChannel,
  );
  const summaryDateTimestamps = usePrahariStore(
    (state) => state.summaryDateTimestamps,
  );
  const isLoadingSummary = usePrahariStore((state) => state.isLoadingSummary);
  const summaryError = usePrahariStore((state) => state.summaryError);
  const refreshSummary = usePrahariStore((state) => state.refreshSummary);
  const sampleAlertDismissed = usePrahariStore(
    (state) => state.sampleAlertDismissed,
  );
  const dismissSampleAlert = usePrahariStore(
    (state) => state.dismissSampleAlert,
  );

  const dateScope = formatDateScopeLabel(summaryDateTimestamps);
  const elevatedCount = summaryRecentElevated.length;
  const isLimitedConsent =
    preferences.consentStatus === 'declined' ||
    preferences.consentStatus === 'revoked';

  const hasBankAlert = summaryRecentElevated.some((e) => e.id === 'evt-002');

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.bg }]}
      edges={['top', 'left', 'right']}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inner}>
          <View style={styles.header}>
            <BrandMark size={36} />
            <View style={styles.headerText}>
              <Text
                accessibilityRole="header"
                style={[styles.brandTitle, { color: colors.text }]}
                maxFontSizeMultiplier={1.6}
              >
                {strings.appName}
              </Text>
              <Text
                style={[styles.brandSub, { color: colors.secondary }]}
                maxFontSizeMultiplier={1.5}
              >
                {strings.home.title}
              </Text>
            </View>
          </View>

          <DemoBanner />

          {isLimitedConsent ? (
            <View
              testID="home-limited-banner"
              style={[
                styles.notice,
                {
                  backgroundColor: colors.risk.inconclusive.background,
                  borderColor: colors.risk.inconclusive.border,
                },
              ]}
            >
              <Ionicons
                name="information-circle-outline"
                size={20}
                color={colors.risk.inconclusive.foreground}
                accessible={false}
              />
              <Text
                style={[
                  styles.noticeText,
                  { color: colors.risk.inconclusive.foreground },
                ]}
                maxFontSizeMultiplier={1.8}
              >
                {strings.home.limitedModeBanner}
              </Text>
            </View>
          ) : null}

          <View
            style={[
              styles.statusBlock,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.statusHeader}>
              <Ionicons
                name="eye-off-outline"
                size={20}
                color={colors.primary}
                accessible={false}
              />
              <Text
                style={[styles.statusTitle, { color: colors.text }]}
                maxFontSizeMultiplier={1.8}
              >
                {strings.home.monitoringUnavailableTitle}
              </Text>
            </View>
            <Text
              style={[styles.statusBody, { color: colors.secondary }]}
              maxFontSizeMultiplier={1.8}
            >
              {strings.home.monitoringUnavailableBody}
            </Text>
            <View
              style={[styles.scopeRow, { borderTopColor: colors.divider }]}
            >
              <View style={styles.statCell}>
                <Text
                  testID="home-sample-count"
                  style={[styles.statNumber, { color: colors.text }]}
                  maxFontSizeMultiplier={1.6}
                >
                  {summaryTotal}
                </Text>
                <Text
                  style={[styles.statLabel, { color: colors.secondary }]}
                  maxFontSizeMultiplier={1.6}
                >
                  Sample records
                </Text>
              </View>
              <View style={styles.statCell}>
                <Text
                  style={[styles.statDate, { color: colors.text }]}
                  maxFontSizeMultiplier={1.6}
                >
                  {dateScope}
                </Text>
                <Text
                  style={[styles.statLabel, { color: colors.secondary }]}
                  maxFontSizeMultiplier={1.6}
                >
                  Observed window
                </Text>
              </View>
            </View>
          </View>

          {hasBankAlert && !sampleAlertDismissed ? (
            <View
              testID="home-sample-alert"
              style={[
                styles.alertBlock,
                {
                  backgroundColor: colors.risk.high.background,
                  borderColor: colors.risk.high.border,
                },
              ]}
            >
              <View style={styles.statusHeader}>
                <Ionicons
                  name="alert-circle-outline"
                  size={20}
                  color={colors.risk.high.foreground}
                  accessible={false}
                />
                <Text
                  style={[
                    styles.statusTitle,
                    { color: colors.risk.high.foreground },
                  ]}
                  maxFontSizeMultiplier={1.8}
                >
                  {strings.home.sampleAlertTitle}
                </Text>
              </View>
              <Text
                style={[styles.alertBody, { color: colors.text }]}
                maxFontSizeMultiplier={1.8}
              >
                {strings.home.sampleAlertBody}
              </Text>
              <View style={styles.alertActions}>
                <SecondaryButton
                  label={strings.home.reviewDetails}
                  onPress={() => router.push('/event/evt-002')}
                  testID="home-alert-review"
                />
                <TextButton
                  label={strings.home.dismiss}
                  onPress={dismissSampleAlert}
                  testID="home-alert-dismiss"
                />
              </View>
            </View>
          ) : null}

          <SectionHeader
            title={strings.home.recentHeading}
            actionLabel={strings.home.viewAllActivity}
            onAction={() => router.push('/(tabs)/activity')}
            actionTestID="home-view-all-activity"
          />

          {isLoadingSummary && summaryTotal === 0 ? (
            <StateView
              kind="loading"
              title="Loading sample summary"
              testID="home-loading"
            />
          ) : summaryError ? (
            <StateView
              kind="error"
              title="Could not load sample overview"
              body={summaryError.message}
              actionLabel="Try again"
              onAction={() => {
                void refreshSummary();
              }}
              testID="home-error"
            />
          ) : elevatedCount === 0 ? (
            <View
              style={[
                styles.sectionList,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <StateView
                kind="empty"
                title={strings.home.recentEmpty}
                actionLabel={strings.home.viewAllActivity}
                onAction={() => router.push('/(tabs)/activity')}
                testID="home-recent-empty"
              />
            </View>
          ) : (
            <View
              style={[
                styles.sectionList,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {summaryRecentElevated.map((event) => (
                <EventRow
                  key={event.id}
                  event={event}
                  testID={`home-event-${event.id}`}
                  onPress={(selected) => router.push(`/event/${selected.id}`)}
                />
              ))}
            </View>
          )}

          <SectionHeader title={strings.home.channelsHeading} />
          <View
            style={[
              styles.sectionList,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {capabilities.map((cap) => (
              <ChannelRow
                key={cap.channel}
                capability={cap}
                eventCount={summaryCountsByChannel[cap.channel]}
                simulatedPermission={preferences.simulatedPermissions[cap.channel]}
                userPaused={preferences.channelPaused[cap.channel]}
                onPress={() => router.push(`/channel/${cap.channel}`)}
                testID={`home-channel-${cap.channel}`}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
  },
  brandTitle: {
    ...typography.title,
    letterSpacing: 1.4,
  },
  brandSub: {
    ...typography.caption,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  noticeText: {
    ...typography.bodySm,
    flex: 1,
  },
  statusBlock: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statusTitle: {
    ...typography.bodyMedium,
    flex: 1,
  },
  statusBody: {
    ...typography.bodySm,
  },
  scopeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
    marginTop: spacing.xs,
  },
  statCell: {
    minWidth: 110,
    justifyContent: 'flex-end',
    gap: 2,
  },
  statNumber: {
    ...typography.heading,
  },
  statDate: {
    ...typography.bodyMedium,
  },
  statLabel: {
    ...typography.caption,
  },
  alertBlock: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  alertBody: {
    ...typography.bodySm,
  },
  alertActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  sectionList: {
    borderWidth: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
});

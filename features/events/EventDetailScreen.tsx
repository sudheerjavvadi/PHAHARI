import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DangerButton, SecondaryButton } from '../../components/Buttons';
import { CategoryLabel } from '../../components/CategoryLabel';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DemoBanner } from '../../components/DemoBanner';
import { RiskBadge } from '../../components/RiskBadge';
import { SectionHeader } from '../../components/SectionHeader';
import { StateView } from '../../components/StateView';
import {
  describeScoreBand,
  type AppError,
  type FindingStatus,
  type ThreatEvent,
} from '../../domain/models';
import { isSafeEventId } from '../../domain/validation';
import { strings } from '../../i18n/enGB';
import { useAppTheme } from '../../providers/AppProvider';
import { getAppDependencies } from '../../providers/compositionRoot';
import { usePrahariStore } from '../../stores/usePrahariStore';
import { layout, radius, spacing, typography } from '../../theme/tokens';
import { defangInertText, formatEventDate } from '../../utils/format';

const FINDING_ICON: Record<FindingStatus, keyof typeof Ionicons.glyphMap> = {
  ok: 'checkmark-circle-outline',
  skipped: 'remove-circle-outline',
  timeout: 'time-outline',
  error: 'close-circle-outline',
  unavailable: 'help-circle-outline',
};

export interface EventDetailScreenProps {
  readonly eventId: string | undefined;
}

export function EventDetailScreen({ eventId }: EventDetailScreenProps) {
  const { colors, simplifiedGuidance } = useAppTheme();
  const deleteEvent = usePrahariStore((state) => state.deleteEvent);
  const isMutating = usePrahariStore((state) => state.isMutating);

  const [loading, setLoading] = useState(true);
  const [event, setEvent] = useState<ThreatEvent | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!eventId || !isSafeEventId(eventId)) {
        setEvent(null);
        setError({
          code: 'invalid_data',
          message: strings.detail.notFoundBody,
          retryable: false,
        });
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      const res = await getAppDependencies().eventRepository.getById(eventId);
      if (!active) {
        return;
      }
      if (res.ok) {
        setEvent(res.data);
        setError(null);
      } else {
        setEvent(null);
        setError(res.error);
      }
      setLoading(false);
    };

    void load();
    return () => {
      active = false;
    };
  }, [eventId]);

  const handleConfirmDelete = async () => {
    if (!event) {
      return;
    }
    const ok = await deleteEvent(event.id);
    if (ok) {
      setConfirmOpen(false);
      router.back();
    }
  };

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.safe, { backgroundColor: colors.bg }]}
        edges={['bottom', 'left', 'right']}
      >
        <StateView
          kind="loading"
          title="Loading event details"
          testID="detail-loading"
        />
      </SafeAreaView>
    );
  }

  if (!event || error) {
    return (
      <SafeAreaView
        style={[styles.safe, { backgroundColor: colors.bg }]}
        edges={['bottom', 'left', 'right']}
      >
        <View style={styles.errorWrap}>
          <DemoBanner compact />
          <StateView
            kind="unavailable"
            title={strings.detail.notFoundTitle}
            body={error?.message ?? strings.detail.notFoundBody}
            actionLabel={strings.detail.backToActivity}
            onAction={() => router.replace('/(tabs)/activity')}
            testID="detail-not-found"
          />
        </View>
      </SafeAreaView>
    );
  }

  const displayAlias = defangInertText(event.sourceAlias);

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.bg }]}
      edges={['bottom', 'left', 'right']}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inner}>
          <DemoBanner compact />

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <RiskBadge risk={event.risk} testID="detail-risk-badge" />

            <Text
              accessibilityRole="header"
              style={[styles.alias, { color: colors.text }]}
              maxFontSizeMultiplier={1.8}
            >
              {displayAlias}
            </Text>

            <CategoryLabel category={event.category} channel={event.channel} />

            <Text
              style={[styles.meta, { color: colors.secondary }]}
              maxFontSizeMultiplier={1.8}
            >
              {formatEventDate(event.capturedAt)}
            </Text>

            <Text
              style={[styles.helpText, { color: colors.text }]}
              maxFontSizeMultiplier={1.8}
            >
              {strings.riskHelp[event.risk]}
            </Text>

            <View
              style={[styles.metaGrid, { borderTopColor: colors.divider }]}
            >
              <MetaItem
                label={strings.detail.scoreLabel}
                value={
                  event.score === null
                    ? strings.detail.scoreUnavailable
                    : `${event.score} / 100 · ${describeScoreBand(event.score)}`
                }
                testID="detail-score"
              />
              <MetaItem
                label="Analysis status"
                value={strings.analysisStatus[event.analysisStatus]}
              />
              <MetaItem
                label="Content availability"
                value={strings.contentAvailability[event.contentAvailability]}
              />
              <MetaItem
                label={strings.detail.ruleVersionLabel}
                value={event.ruleVersion}
              />
              <MetaItem label="Event ID" value={event.id} />
            </View>
          </View>

          <View
            style={[
              styles.actionCard,
              {
                backgroundColor: colors.primaryTint,
                borderColor: colors.bannerBorder,
              },
            ]}
          >
            <Text
              style={[styles.actionHeading, { color: colors.primary }]}
              maxFontSizeMultiplier={1.8}
            >
              {strings.detail.recommendedActionHeading}
            </Text>
            <Text
              style={[styles.actionBody, { color: colors.text }]}
              maxFontSizeMultiplier={1.9}
            >
              {simplifiedGuidance
                ? event.recommendedAction.split('.')[0] + '.'
                : event.recommendedAction}
            </Text>
          </View>

          <Text
            style={[styles.inertNote, { color: colors.secondary }]}
            maxFontSizeMultiplier={1.7}
          >
            {strings.detail.inertNote}
          </Text>

          <SectionHeader title={strings.detail.evidenceHeading} />
          <View
            style={[
              styles.listCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {event.findings.length === 0 ? (
              <View style={styles.findingRow}>
                <Text
                  style={[styles.findingBody, { color: colors.secondary }]}
                  maxFontSizeMultiplier={1.8}
                >
                  No individual findings were recorded for this sample event.
                </Text>
              </View>
            ) : (
              event.findings.map((finding, index) => (
                <View
                  key={`${finding.code}-${index}`}
                  style={[
                    styles.findingRow,
                    index < event.findings.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.divider,
                    },
                  ]}
                >
                  <Ionicons
                    name={FINDING_ICON[finding.status]}
                    size={20}
                    color={
                      finding.status === 'ok'
                        ? colors.primary
                        : colors.secondary
                    }
                    accessible={false}
                  />
                  <View style={styles.findingText}>
                    <Text
                      style={[styles.findingTitle, { color: colors.text }]}
                      maxFontSizeMultiplier={1.8}
                    >
                      {finding.code} · {strings.findingStatus[finding.status]}
                    </Text>
                    <Text
                      style={[styles.findingBody, { color: colors.secondary }]}
                      maxFontSizeMultiplier={1.8}
                    >
                      {defangInertText(finding.explanation)}
                    </Text>
                    <Text
                      style={[styles.pluginText, { color: colors.secondary }]}
                      maxFontSizeMultiplier={1.6}
                    >
                      Plugin: {finding.plugin}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          {event.unavailableChecks.length > 0 ? (
            <>
              <SectionHeader title={strings.detail.unavailableChecksHeading} />
              <View
                style={[
                  styles.listCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                {event.unavailableChecks.map((check, index) => (
                  <View
                    key={check}
                    style={[
                      styles.findingRow,
                      index < event.unavailableChecks.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: colors.divider,
                      },
                    ]}
                  >
                    <Ionicons
                      name="remove-circle-outline"
                      size={18}
                      color={colors.secondary}
                      accessible={false}
                    />
                    <Text
                      style={[styles.findingBody, { color: colors.text }]}
                      maxFontSizeMultiplier={1.8}
                    >
                      {check}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          <View style={styles.bottomActions}>
            <DangerButton
              label={strings.detail.deleteCta}
              onPress={() => setConfirmOpen(true)}
              fullWidth
              testID="detail-delete"
            />
            <SecondaryButton
              label="Back"
              onPress={() => router.back()}
              fullWidth
              testID="detail-back"
            />
          </View>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={confirmOpen}
        title={strings.activity.deleteOneTitle}
        message={strings.activity.deleteOneMessage}
        confirmLabel={strings.activity.deleteOneConfirm}
        cancelLabel={strings.activity.cancel}
        busy={isMutating}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          void handleConfirmDelete();
        }}
        testID="confirm-delete-detail"
      />
    </SafeAreaView>
  );
}

function MetaItem({
  label,
  value,
  testID,
}: {
  readonly label: string;
  readonly value: string;
  readonly testID?: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.metaItem}>
      <Text
        style={[styles.metaLabel, { color: colors.secondary }]}
        maxFontSizeMultiplier={1.6}
      >
        {label}
      </Text>
      <Text
        testID={testID}
        style={[styles.metaValue, { color: colors.text }]}
        maxFontSizeMultiplier={1.8}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  errorWrap: {
    padding: spacing.lg,
    gap: spacing.lg,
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
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  alias: {
    ...typography.heading,
  },
  meta: {
    ...typography.caption,
  },
  helpText: {
    ...typography.bodySm,
  },
  metaGrid: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
    marginTop: spacing.xs,
    gap: spacing.sm,
  },
  metaItem: {
    gap: 2,
  },
  metaLabel: {
    ...typography.caption,
  },
  metaValue: {
    ...typography.bodySm,
    fontWeight: '600',
  },
  actionCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  actionHeading: {
    ...typography.bodyMedium,
  },
  actionBody: {
    ...typography.body,
  },
  inertNote: {
    ...typography.caption,
  },
  listCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  findingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
  },
  findingText: {
    flex: 1,
    gap: 2,
  },
  findingTitle: {
    ...typography.bodySm,
    fontWeight: '700',
  },
  findingBody: {
    ...typography.bodySm,
    flex: 1,
  },
  pluginText: {
    ...typography.caption,
  },
  bottomActions: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});

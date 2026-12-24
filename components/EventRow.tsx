import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { type ThreatEvent } from '../domain/models';
import { strings } from '../i18n/enGB';
import { useAppTheme } from '../providers/AppProvider';
import { layout, spacing, typography } from '../theme/tokens';
import { defangInertText, formatEventDate } from '../utils/format';
import { CategoryLabel } from './CategoryLabel';
import { RiskBadge } from './RiskBadge';

export interface EventRowProps {
  readonly event: ThreatEvent;
  readonly onPress: (event: ThreatEvent) => void;
  readonly onDelete?: (event: ThreatEvent) => void;
  readonly testID?: string;
}

export function EventRow({ event, onPress, onDelete, testID }: EventRowProps) {
  const { colors } = useAppTheme();
  const displayAlias = defangInertText(event.sourceAlias);
  const formattedDate = formatEventDate(event.capturedAt);
  const summaryLabel = `${displayAlias}, ${strings.channel[event.channel]}, ${strings.category[event.category]}, ${strings.risk[event.risk]}, ${formattedDate}`;

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: colors.surface,
          borderBottomColor: colors.divider,
        },
      ]}
    >
      <Pressable
        testID={testID ?? `event-row-${event.id}`}
        accessibilityRole="button"
        accessibilityLabel={summaryLabel}
        accessibilityHint="Opens event details and explanation"
        onPress={() => onPress(event)}
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: pressed ? colors.primaryTint : colors.surface },
        ]}
      >
        <View style={styles.main}>
          <View style={styles.topLine}>
            <Text
              style={[styles.alias, { color: colors.text }]}
              maxFontSizeMultiplier={2}
            >
              {displayAlias}
            </Text>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.secondary}
              accessible={false}
            />
          </View>

          <View style={styles.metaRow}>
            <RiskBadge risk={event.risk} testID={`event-risk-${event.id}`} />
            <CategoryLabel category={event.category} channel={event.channel} />
          </View>

          <Text
            style={[styles.date, { color: colors.secondary }]}
            maxFontSizeMultiplier={1.8}
          >
            {formattedDate}
            {event.analysisStatus !== 'complete'
              ? ` · ${strings.analysisStatus[event.analysisStatus]}`
              : ''}
          </Text>
        </View>
      </Pressable>

      {onDelete ? (
        <Pressable
          testID={`event-delete-${event.id}`}
          accessibilityRole="button"
          accessibilityLabel={`Delete demo record ${displayAlias}`}
          onPress={() => onDelete(event)}
          style={({ pressed }) => [
            styles.deleteButton,
            {
              borderLeftColor: colors.divider,
              backgroundColor: pressed ? colors.dangerBg : colors.surface,
            },
          ]}
        >
          <Ionicons
            name="trash-outline"
            size={20}
            color={colors.dangerText}
            accessible={false}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  main: {
    gap: spacing.xs,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  alias: {
    ...typography.bodyMedium,
    flex: 1,
    flexShrink: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  date: {
    ...typography.caption,
  },
  deleteButton: {
    width: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
});

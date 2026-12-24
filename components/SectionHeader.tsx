import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../providers/AppProvider';
import { layout, spacing, typography } from '../theme/tokens';

export interface SectionHeaderProps {
  readonly title: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly actionTestID?: string;
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
  actionTestID,
}: SectionHeaderProps) {
  const { colors } = useAppTheme();

  return (
    <View style={styles.row}>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: colors.text }]}
        maxFontSizeMultiplier={1.8}
      >
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          testID={actionTestID}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onAction}
          style={styles.actionButton}
        >
          <Text
            style={[styles.action, { color: colors.primary }]}
            maxFontSizeMultiplier={1.8}
          >
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xs,
  },
  title: {
    ...typography.title,
    flexShrink: 1,
  },
  actionButton: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  action: {
    ...typography.bodySm,
    fontWeight: '600',
  },
});

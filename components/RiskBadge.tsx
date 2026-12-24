import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { type RiskLevel } from '../domain/models';
import { strings } from '../i18n/enGB';
import { useAppTheme } from '../providers/AppProvider';
import { radius, spacing, typography } from '../theme/tokens';

const RISK_ICON: Record<RiskLevel, keyof typeof Ionicons.glyphMap> = {
  high: 'alert-circle-outline',
  suspicious: 'warning-outline',
  low_observed_risk: 'checkmark-circle-outline',
  inconclusive: 'help-circle-outline',
};

export interface RiskBadgeProps {
  readonly risk: RiskLevel;
  readonly testID?: string;
}

/** Always pairs icon + plain-English label + contrast-checked colour. */
export function RiskBadge({ risk, testID }: RiskBadgeProps) {
  const { colors } = useAppTheme();
  const token = colors.risk[risk];
  const label = strings.risk[risk];

  return (
    <View
      testID={testID ?? `risk-badge-${risk}`}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Risk: ${label}`}
      style={[
        styles.badge,
        {
          backgroundColor: token.background,
          borderColor: token.border,
        },
      ]}
    >
      <Ionicons
        name={RISK_ICON[risk]}
        size={16}
        color={token.foreground}
        accessible={false}
      />
      <Text
        style={[styles.label, { color: token.foreground }]}
        maxFontSizeMultiplier={2}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  label: {
    ...typography.caption,
    fontWeight: '700',
  },
});

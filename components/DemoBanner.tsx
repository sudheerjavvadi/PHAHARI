import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { strings } from '../i18n/enGB';
import { useAppTheme } from '../providers/AppProvider';
import { radius, spacing, typography } from '../theme/tokens';

export interface DemoBannerProps {
  readonly compact?: boolean;
  readonly testID?: string;
}

/** Persistent visible label displayed on every screen that presents sample records. */
export function DemoBanner({ compact = false, testID = 'demo-banner' }: DemoBannerProps) {
  const { colors } = useAppTheme();

  return (
    <View
      testID={testID}
      accessibilityRole="text"
      accessibilityLabel={`${strings.demoBanner}. ${compact ? '' : strings.demoBannerSub}`}
      style={[
        styles.container,
        {
          backgroundColor: colors.bannerBg,
          borderColor: colors.bannerBorder,
        },
      ]}
    >
      <Ionicons
        name="flask-outline"
        size={18}
        color={colors.bannerText}
        accessible={false}
      />
      <View style={styles.textWrap}>
        <Text
          style={[styles.title, { color: colors.bannerText }]}
          maxFontSizeMultiplier={2}
        >
          {strings.demoBanner}
        </Text>
        {compact ? null : (
          <Text
            style={[styles.sub, { color: colors.secondary }]}
            maxFontSizeMultiplier={1.8}
          >
            {strings.demoBannerSub}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.caption,
    fontWeight: '700',
  },
  sub: {
    ...typography.caption,
  },
});

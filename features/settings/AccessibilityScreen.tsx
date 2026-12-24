import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DemoBanner } from '../../components/DemoBanner';
import { FilterChips, type FilterChipOption } from '../../components/FilterChips';
import { SettingRow } from '../../components/SettingRow';
import { useAppTheme } from '../../providers/AppProvider';
import { usePrahariStore } from '../../stores/usePrahariStore';
import { type ThemeMode, layout, radius, spacing, typography } from '../../theme/tokens';

const THEME_OPTIONS: readonly FilterChipOption<ThemeMode>[] = [
  { value: 'system', label: 'System', testID: 'theme-system' },
  { value: 'light', label: 'Light', testID: 'theme-light' },
  { value: 'dark', label: 'Dark', testID: 'theme-dark' },
];

export function AccessibilityScreen() {
  const { colors, reduceMotion } = useAppTheme();
  const themeMode = usePrahariStore((state) => state.preferences.themeMode);
  const simplifiedGuidance = usePrahariStore(
    (state) => state.preferences.simplifiedGuidance,
  );
  const largeTextAssist = usePrahariStore(
    (state) => state.preferences.largeTextAssist,
  );
  const setThemeMode = usePrahariStore((state) => state.setThemeMode);
  const setSimplifiedGuidance = usePrahariStore(
    (state) => state.setSimplifiedGuidance,
  );
  const setLargeTextAssist = usePrahariStore(
    (state) => state.setLargeTextAssist,
  );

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
              styles.box,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <FilterChips
              label="Appearance theme"
              options={THEME_OPTIONS}
              selected={themeMode}
              onSelect={(value) => {
                void setThemeMode(value);
              }}
            />
            <Text
              style={[styles.note, { color: colors.secondary }]}
              maxFontSizeMultiplier={1.7}
            >
              Light and dark palettes are contrast-checked for readable text and clear risk badges.
            </Text>
          </View>

          <View
            style={[
              styles.list,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <SettingRow
              icon="reader-outline"
              title="Simplified guidance"
              subtitle="Shortens recommended next steps on Event details to one calm sentence."
              rightElement={
                <Switch
                  testID="toggle-simplified-guidance"
                  value={simplifiedGuidance}
                  onValueChange={(val) => {
                    void setSimplifiedGuidance(val);
                  }}
                  accessibilityLabel="Simplified guidance"
                />
              }
            />
            <SettingRow
              icon="text-outline"
              title="Large text reminder"
              subtitle="PRAHARI follows your Android font size setting up to 200% scaling without clipping."
              rightElement={
                <Switch
                  testID="toggle-large-text-assist"
                  value={largeTextAssist}
                  onValueChange={(val) => {
                    void setLargeTextAssist(val);
                  }}
                  accessibilityLabel="Large text reminder"
                />
              }
            />
            <SettingRow
              icon="speedometer-outline"
              title="Reduced motion"
              value={
                reduceMotion
                  ? 'Enabled by system setting'
                  : 'Following system setting (standard)'
              }
            />
          </View>

          <Text
            style={[styles.note, { color: colors.secondary }]}
            maxFontSizeMultiplier={1.7}
          >
            Tip: You can increase display text size in Android Settings → Display → Font size and test TalkBack under Android Settings → Accessibility.
          </Text>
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
  box: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  list: {
    borderWidth: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  note: {
    ...typography.caption,
  },
});

import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '../../components/BrandMark';
import { DemoBanner } from '../../components/DemoBanner';
import { SettingRow } from '../../components/SettingRow';
import { strings } from '../../i18n/enGB';
import { useAppTheme } from '../../providers/AppProvider';
import { layout, radius, spacing, typography } from '../../theme/tokens';

export function AboutScreen() {
  const { colors } = useAppTheme();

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
          <BrandMark size={48} showWordmark />
          <DemoBanner compact />

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <SettingRow
              icon="code-slash-outline"
              title={strings.about.versionLabel}
              value={strings.about.versionValue}
            />
            <SettingRow
              icon="globe-outline"
              title="Language & region"
              value={strings.localeNote}
            />
          </View>

          <View
            style={[
              styles.box,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text
              accessibilityRole="header"
              style={[styles.heading, { color: colors.text }]}
              maxFontSizeMultiplier={1.8}
            >
              {strings.about.purposeTitle}
            </Text>
            <Text
              style={[styles.body, { color: colors.secondary }]}
              maxFontSizeMultiplier={1.8}
            >
              {strings.about.purposeBody}
            </Text>
          </View>

          <View
            style={[
              styles.box,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text
              accessibilityRole="header"
              style={[styles.heading, { color: colors.text }]}
              maxFontSizeMultiplier={1.8}
            >
              {strings.about.limitsTitle}
            </Text>
            {strings.about.limits.map((limit) => (
              <View key={limit} style={styles.limitRow}>
                <Ionicons
                  name="information-circle-outline"
                  size={18}
                  color={colors.primary}
                  accessible={false}
                />
                <Text
                  style={[styles.body, styles.flexText, { color: colors.text }]}
                  maxFontSizeMultiplier={1.8}
                >
                  {limit}
                </Text>
              </View>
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
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  box: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  heading: {
    ...typography.title,
  },
  body: {
    ...typography.bodySm,
  },
  limitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  flexText: {
    flex: 1,
  },
});

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '../../components/BrandMark';
import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { DemoBanner } from '../../components/DemoBanner';
import { strings } from '../../i18n/enGB';
import { useAppTheme } from '../../providers/AppProvider';
import { usePrahariStore } from '../../stores/usePrahariStore';
import { layout, spacing, typography } from '../../theme/tokens';

export function WelcomeScreen() {
  const { colors } = useAppTheme();
  const exploreDemoWithoutConsent = usePrahariStore(
    (state) => state.exploreDemoWithoutConsent,
  );

  const handleContinue = () => {
    router.push('/privacy');
  };

  const handleExploreDemo = async () => {
    await exploreDemoWithoutConsent();
    router.replace('/(tabs)/home');
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.bg }]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inner}>
          <BrandMark size={56} showWordmark />

          <DemoBanner compact />

          <View style={styles.heroBlock}>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.text }]}
              maxFontSizeMultiplier={1.8}
            >
              {strings.welcome.title}
            </Text>
            <Text
              style={[styles.body, { color: colors.secondary }]}
              maxFontSizeMultiplier={1.8}
            >
              {strings.welcome.body}
            </Text>
          </View>

          <View
            style={[
              styles.bulletList,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {[
              strings.welcome.bullet1,
              strings.welcome.bullet2,
              strings.welcome.bullet3,
            ].map((item) => (
              <View key={item} style={styles.bulletRow}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={20}
                  color={colors.primary}
                  accessible={false}
                />
                <Text
                  style={[styles.bulletText, { color: colors.text }]}
                  maxFontSizeMultiplier={1.8}
                >
                  {item}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.actions}>
            <PrimaryButton
              label={strings.welcome.continueCta}
              onPress={handleContinue}
              fullWidth
              testID="welcome-continue"
            />
            <SecondaryButton
              label={strings.welcome.exploreDemoCta}
              onPress={() => {
                void handleExploreDemo();
              }}
              fullWidth
              testID="welcome-explore-demo"
            />
            <Text
              style={[styles.localeNote, { color: colors.secondary }]}
              maxFontSizeMultiplier={1.5}
            >
              {strings.localeNote}
            </Text>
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
    flexGrow: 1,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    gap: spacing.xl,
  },
  heroBlock: {
    gap: spacing.sm,
  },
  title: {
    ...typography.heading,
  },
  body: {
    ...typography.body,
  },
  bulletList: {
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.lg,
    gap: spacing.md,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  bulletText: {
    ...typography.bodySm,
    flex: 1,
  },
  actions: {
    gap: spacing.sm,
  },
  localeNote: {
    ...typography.caption,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
});

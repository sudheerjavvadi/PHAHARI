import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { DemoBanner } from '../../components/DemoBanner';
import { strings } from '../../i18n/enGB';
import { useAppTheme } from '../../providers/AppProvider';
import { usePrahariStore } from '../../stores/usePrahariStore';
import { layout, spacing, typography } from '../../theme/tokens';

export function PrivacyScreen() {
  const { colors } = useAppTheme();
  const setConsent = usePrahariStore((state) => state.setConsent);
  const completeOnboarding = usePrahariStore(
    (state) => state.completeOnboarding,
  );

  const handleAccept = async () => {
    await setConsent('accepted');
    router.push('/permissions');
  };

  const handleDecline = async () => {
    await setConsent('declined');
    completeOnboarding();
    router.replace('/(tabs)/home');
  };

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

          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
            maxFontSizeMultiplier={1.8}
          >
            {strings.privacy.title}
          </Text>
          <Text
            style={[styles.intro, { color: colors.secondary }]}
            maxFontSizeMultiplier={1.8}
          >
            {strings.privacy.intro}
          </Text>

          <View
            style={[
              styles.list,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {strings.privacy.items.map((item, idx) => (
              <View
                key={item.title}
                style={[
                  styles.item,
                  idx < strings.privacy.items.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.divider,
                  },
                ]}
              >
                <Ionicons
                  name="shield-outline"
                  size={20}
                  color={colors.primary}
                  accessible={false}
                />
                <View style={styles.itemText}>
                  <Text
                    style={[styles.itemTitle, { color: colors.text }]}
                    maxFontSizeMultiplier={1.8}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={[styles.itemBody, { color: colors.secondary }]}
                    maxFontSizeMultiplier={1.8}
                  >
                    {item.body}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          <Text
            style={[styles.footerNote, { color: colors.secondary }]}
            maxFontSizeMultiplier={1.7}
          >
            {strings.privacy.footerNote}
          </Text>

          <View style={styles.actions}>
            <PrimaryButton
              label={strings.privacy.acceptCta}
              onPress={() => {
                void handleAccept();
              }}
              fullWidth
              testID="privacy-accept"
            />
            <SecondaryButton
              label={strings.privacy.declineCta}
              onPress={() => {
                void handleDecline();
              }}
              fullWidth
              testID="privacy-decline"
            />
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
    gap: spacing.lg,
  },
  title: {
    ...typography.heading,
  },
  intro: {
    ...typography.body,
  },
  list: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
  },
  itemText: {
    flex: 1,
    gap: 2,
  },
  itemTitle: {
    ...typography.bodyMedium,
  },
  itemBody: {
    ...typography.bodySm,
  },
  footerNote: {
    ...typography.caption,
  },
  actions: {
    gap: spacing.sm,
  },
});

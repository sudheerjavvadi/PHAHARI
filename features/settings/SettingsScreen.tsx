import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DemoBanner } from '../../components/DemoBanner';
import { SettingRow } from '../../components/SettingRow';
import { strings } from '../../i18n/enGB';
import { useAppTheme } from '../../providers/AppProvider';
import { usePrahariStore } from '../../stores/usePrahariStore';
import { layout, radius, spacing, typography } from '../../theme/tokens';

const CONSENT_LABEL = {
  unset: 'Not reviewed yet',
  accepted: 'Accepted (demo)',
  declined: 'Declined',
  revoked: 'Revoked',
} as const;

export function SettingsScreen() {
  const { colors } = useAppTheme();
  const consentStatus = usePrahariStore(
    (state) => state.preferences.consentStatus,
  );
  const themeMode = usePrahariStore((state) => state.preferences.themeMode);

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
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
            maxFontSizeMultiplier={1.8}
          >
            {strings.settings.title}
          </Text>

          <DemoBanner compact />

          <View
            style={[
              styles.group,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <SettingRow
              icon="lock-closed-outline"
              title={strings.settings.dataPrivacy}
              subtitle={strings.settings.dataPrivacySub}
              value={`Consent: ${CONSENT_LABEL[consentStatus]}`}
              onPress={() => router.push('/settings/data-privacy')}
              testID="settings-data-privacy"
            />
            <SettingRow
              icon="toggle-outline"
              title={strings.settings.permissions}
              subtitle={strings.settings.permissionsSub}
              onPress={() => router.push('/permissions?from=settings')}
              testID="settings-permissions"
            />
            <SettingRow
              icon="accessibility-outline"
              title={strings.settings.accessibility}
              subtitle={strings.settings.accessibilitySub}
              value={`Theme: ${themeMode}`}
              onPress={() => router.push('/settings/accessibility')}
              testID="settings-accessibility"
            />
            <SettingRow
              icon="information-circle-outline"
              title={strings.settings.about}
              subtitle={strings.settings.aboutSub}
              onPress={() => router.push('/settings/about')}
              testID="settings-about"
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
    gap: spacing.md,
  },
  title: {
    ...typography.heading,
  },
  group: {
    borderWidth: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
});

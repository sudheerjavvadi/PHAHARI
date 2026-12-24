import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DangerButton, PrimaryButton } from '../../components/Buttons';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DemoBanner } from '../../components/DemoBanner';
import { FilterChips, type FilterChipOption } from '../../components/FilterChips';
import { SettingRow } from '../../components/SettingRow';
import { type RetentionPreference } from '../../domain/models';
import { strings } from '../../i18n/enGB';
import { useAppTheme } from '../../providers/AppProvider';
import { usePrahariStore } from '../../stores/usePrahariStore';
import { layout, radius, spacing, typography } from '../../theme/tokens';

const RETENTION_OPTIONS: readonly FilterChipOption<RetentionPreference>[] = [
  { value: 'session_only', label: 'Session only', testID: 'retention-session' },
  { value: 'keep_7_days', label: '7 days (pref)', testID: 'retention-7d' },
  { value: 'keep_30_days', label: '30 days (pref)', testID: 'retention-30d' },
];

const CONSENT_LABEL = {
  unset: 'Not reviewed yet',
  accepted: 'Accepted (demo)',
  declined: 'Declined',
  revoked: 'Revoked',
} as const;

export function DataPrivacyScreen() {
  const { colors } = useAppTheme();
  const consentStatus = usePrahariStore(
    (state) => state.preferences.consentStatus,
  );
  const retentionPreference = usePrahariStore(
    (state) => state.preferences.retentionPreference,
  );
  const fullScopeTotal = usePrahariStore((state) => state.fullScopeTotal);
  const setConsent = usePrahariStore((state) => state.setConsent);
  const setRetentionPreference = usePrahariStore(
    (state) => state.setRetentionPreference,
  );

  const [confirmRevoke, setConfirmRevoke] = useState(false);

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
            <SettingRow
              icon="document-text-outline"
              title="Consent status"
              value={CONSENT_LABEL[consentStatus]}
              testID="privacy-consent-status"
            />
            <SettingRow
              icon="cloud-offline-outline"
              title={strings.settings.remoteChecksTitle}
              value={strings.settings.remoteChecksValue}
              subtitle="No requests are sent to any server."
            />
            <SettingRow
              icon="layers-outline"
              title="Current demo history"
              value={`${fullScopeTotal} synthetic records in memory`}
            />
          </View>

          {consentStatus === 'accepted' ? (
            <DangerButton
              label={strings.settings.revokeConsentCta}
              onPress={() => setConfirmRevoke(true)}
              fullWidth
              testID="privacy-revoke-btn"
            />
          ) : (
            <PrimaryButton
              label={strings.settings.grantConsentCta}
              onPress={() => {
                void setConsent('accepted');
              }}
              fullWidth
              testID="privacy-accept-again-btn"
            />
          )}

          <View
            style={[
              styles.box,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text
              style={[styles.boxTitle, { color: colors.text }]}
              maxFontSizeMultiplier={1.8}
            >
              {strings.settings.lifecycleTitle}
            </Text>
            <Text
              style={[styles.boxBody, { color: colors.secondary }]}
              maxFontSizeMultiplier={1.8}
            >
              {strings.settings.lifecycleBody}
            </Text>
          </View>

          <View
            style={[
              styles.box,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <FilterChips
              label={strings.settings.retentionHeading}
              options={RETENTION_OPTIONS}
              selected={retentionPreference}
              onSelect={(value) => {
                void setRetentionPreference(value);
              }}
            />
            <Text
              style={[styles.boxBody, { color: colors.secondary }]}
              maxFontSizeMultiplier={1.7}
            >
              {strings.settings.retentionNote}
            </Text>
          </View>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={confirmRevoke}
        title={strings.settings.revokeConfirmTitle}
        message={strings.settings.revokeConfirmMessage}
        confirmLabel={strings.settings.revokeConsentCta}
        cancelLabel={strings.activity.cancel}
        onCancel={() => setConfirmRevoke(false)}
        onConfirm={() => {
          void setConsent('revoked').then(() => setConfirmRevoke(false));
        }}
        testID="confirm-revoke-consent"
      />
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
  boxTitle: {
    ...typography.bodyMedium,
  },
  boxBody: {
    ...typography.bodySm,
  },
});

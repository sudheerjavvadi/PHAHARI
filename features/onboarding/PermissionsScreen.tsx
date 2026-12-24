import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton, SecondaryButton } from '../../components/Buttons';
import { DemoBanner } from '../../components/DemoBanner';
import { type Channel, type DemoPermissionChoice } from '../../domain/models';
import { strings } from '../../i18n/enGB';
import { useAppTheme } from '../../providers/AppProvider';
import { usePrahariStore } from '../../stores/usePrahariStore';
import { layout, spacing, typography } from '../../theme/tokens';

const CHOICE_LABEL: Record<DemoPermissionChoice, string> = {
  not_set: 'Not set',
  granted: 'Simulated granted',
  denied: 'Denied',
  revoked: 'Revoked',
};

export interface PermissionsScreenProps {
  /** When opened from Settings, shows a Done/Back button rather than replacing Home. */
  readonly fromSettings?: boolean;
}

export function PermissionsScreen({
  fromSettings = false,
}: PermissionsScreenProps) {
  const { colors } = useAppTheme();
  const capabilities = usePrahariStore((state) => state.capabilities);
  const simulatedPermissions = usePrahariStore(
    (state) => state.preferences.simulatedPermissions,
  );
  const setSimulatedPermission = usePrahariStore(
    (state) => state.setSimulatedPermission,
  );
  const completeOnboarding = usePrahariStore(
    (state) => state.completeOnboarding,
  );

  const handleFinish = () => {
    if (fromSettings) {
      router.back();
      return;
    }
    completeOnboarding();
    router.replace('/(tabs)/home');
  };

  const renderChannelControls = (channel: Channel) => {
    const choice = simulatedPermissions[channel];
    return (
      <View style={styles.buttonRow}>
        <SecondaryButton
          label={strings.permissions.grant}
          onPress={() => {
            void setSimulatedPermission(channel, 'granted');
          }}
          disabled={choice === 'granted'}
          testID={`perm-grant-${channel}`}
          style={styles.flexBtn}
        />
        <SecondaryButton
          label={strings.permissions.deny}
          onPress={() => {
            void setSimulatedPermission(channel, 'denied');
          }}
          disabled={choice === 'denied'}
          testID={`perm-deny-${channel}`}
          style={styles.flexBtn}
        />
        <SecondaryButton
          label={strings.permissions.revoke}
          onPress={() => {
            void setSimulatedPermission(channel, 'revoked');
          }}
          disabled={choice === 'revoked'}
          testID={`perm-revoke-${channel}`}
          style={styles.flexBtn}
        />
      </View>
    );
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
            {strings.permissions.title}
          </Text>
          <Text
            style={[styles.intro, { color: colors.secondary }]}
            maxFontSizeMultiplier={1.8}
          >
            {strings.permissions.intro}
          </Text>

          <View
            style={[
              styles.list,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {capabilities.map((cap, idx) => (
              <View
                key={cap.channel}
                style={[
                  styles.item,
                  idx < capabilities.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.divider,
                  },
                ]}
              >
                <Text
                  style={[styles.channelTitle, { color: colors.text }]}
                  maxFontSizeMultiplier={1.8}
                >
                  {strings.channel[cap.channel]} ·{' '}
                  {strings.channelRole[cap.role]}
                </Text>
                <Text
                  style={[styles.meta, { color: colors.secondary }]}
                  maxFontSizeMultiplier={1.8}
                >
                  {strings.permissions.actualLabel}
                </Text>
                <Text
                  testID={`perm-status-${cap.channel}`}
                  style={[styles.status, { color: colors.primary }]}
                  maxFontSizeMultiplier={1.8}
                >
                  {strings.permissions.statusPrefix}{' '}
                  {CHOICE_LABEL[simulatedPermissions[cap.channel]]}
                </Text>
                <Text
                  style={[styles.limit, { color: colors.secondary }]}
                  maxFontSizeMultiplier={1.7}
                >
                  {cap.limitation}
                </Text>
                {renderChannelControls(cap.channel)}
              </View>
            ))}
          </View>

          <PrimaryButton
            label={fromSettings ? 'Done' : strings.permissions.continueCta}
            onPress={handleFinish}
            fullWidth
            testID="permissions-done"
          />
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
    padding: spacing.lg,
    gap: spacing.xs,
  },
  channelTitle: {
    ...typography.bodyMedium,
  },
  meta: {
    ...typography.caption,
    fontWeight: '600',
  },
  status: {
    ...typography.bodySm,
    fontWeight: '600',
  },
  limit: {
    ...typography.caption,
    marginBottom: spacing.xs,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  flexBtn: {
    flexGrow: 1,
    minWidth: 96,
  },
});

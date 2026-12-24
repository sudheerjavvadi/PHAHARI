import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SecondaryButton } from '../../components/Buttons';
import { DemoBanner } from '../../components/DemoBanner';
import { type DemoPermissionChoice } from '../../domain/models';
import { strings } from '../../i18n/enGB';
import { useAppTheme } from '../../providers/AppProvider';
import { usePrahariStore } from '../../stores/usePrahariStore';
import { layout, radius, spacing, typography } from '../../theme/tokens';

const PERMISSION_LABEL: Record<DemoPermissionChoice, string> = {
  not_set: 'Not set',
  granted: 'Simulated granted',
  denied: 'Denied',
  revoked: 'Revoked',
};

export function ProtectionScreen() {
  const { colors } = useAppTheme();
  const capabilities = usePrahariStore((state) => state.capabilities);
  const channelPaused = usePrahariStore(
    (state) => state.preferences.channelPaused,
  );
  const simulatedPermissions = usePrahariStore(
    (state) => state.preferences.simulatedPermissions,
  );
  const summaryCountsByChannel = usePrahariStore(
    (state) => state.summaryCountsByChannel,
  );
  const toggleChannelPaused = usePrahariStore(
    (state) => state.toggleChannelPaused,
  );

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
            {strings.protection.title}
          </Text>

          <DemoBanner compact />

          <Text
            style={[styles.intro, { color: colors.secondary }]}
            maxFontSizeMultiplier={1.8}
          >
            {strings.protection.intro}
          </Text>

          <View
            style={[
              styles.noticeBox,
              {
                backgroundColor: colors.bannerBg,
                borderColor: colors.bannerBorder,
              },
            ]}
          >
            <Text
              style={[styles.noticeText, { color: colors.bannerText }]}
              maxFontSizeMultiplier={1.8}
            >
              {strings.protection.actualStatusNote}
            </Text>
          </View>

          <View
            style={[
              styles.list,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {capabilities.map((cap, idx) => {
              const paused = channelPaused[cap.channel];
              return (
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
                  <View style={styles.itemHeader}>
                    <Text
                      style={[styles.channelTitle, { color: colors.text }]}
                      maxFontSizeMultiplier={1.8}
                    >
                      {strings.channel[cap.channel]}
                    </Text>
                    <Text
                      style={[styles.roleTag, { color: colors.secondary }]}
                      maxFontSizeMultiplier={1.6}
                    >
                      {strings.channelRole[cap.role]}
                    </Text>
                  </View>

                  <Text
                    style={[styles.meta, { color: colors.secondary }]}
                    maxFontSizeMultiplier={1.8}
                  >
                    Actual capability: Unavailable in demo ·{' '}
                    {summaryCountsByChannel[cap.channel]} sample records
                  </Text>
                  <Text
                    style={[styles.meta, { color: colors.secondary }]}
                    maxFontSizeMultiplier={1.8}
                  >
                    Simulated permission:{' '}
                    {PERMISSION_LABEL[simulatedPermissions[cap.channel]]}
                  </Text>
                  <Text
                    testID={`protection-pref-${cap.channel}`}
                    style={[styles.prefStatus, { color: colors.primary }]}
                    maxFontSizeMultiplier={1.8}
                  >
                    {paused
                      ? strings.protection.pausedLabel
                      : strings.protection.activeLabel}
                  </Text>
                  <Text
                    style={[styles.limit, { color: colors.secondary }]}
                    maxFontSizeMultiplier={1.7}
                  >
                    {cap.limitation}
                  </Text>

                  <View style={styles.btnRow}>
                    <SecondaryButton
                      label={
                        paused
                          ? strings.protection.resumeCta
                          : strings.protection.pauseCta
                      }
                      onPress={() => {
                        void toggleChannelPaused(cap.channel);
                      }}
                      testID={`protection-toggle-${cap.channel}`}
                      style={styles.flexBtn}
                    />
                    <SecondaryButton
                      label={strings.protection.openChannelList}
                      onPress={() => router.push(`/channel/${cap.channel}`)}
                      testID={`protection-open-${cap.channel}`}
                      style={styles.flexBtn}
                    />
                  </View>
                </View>
              );
            })}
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
  intro: {
    ...typography.body,
  },
  noticeBox: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  noticeText: {
    ...typography.bodySm,
  },
  list: {
    borderWidth: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  item: {
    padding: spacing.lg,
    gap: spacing.xs,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  channelTitle: {
    ...typography.title,
  },
  roleTag: {
    ...typography.caption,
    fontWeight: '600',
  },
  meta: {
    ...typography.caption,
  },
  prefStatus: {
    ...typography.bodySm,
    fontWeight: '700',
    marginTop: 2,
  },
  limit: {
    ...typography.caption,
    marginBottom: spacing.xs,
  },
  btnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  flexBtn: {
    flexGrow: 1,
    minWidth: 140,
  },
});

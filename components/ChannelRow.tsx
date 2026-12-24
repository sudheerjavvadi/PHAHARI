import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { type Channel, type ChannelCapability, type DemoPermissionChoice } from '../domain/models';
import { strings } from '../i18n/enGB';
import { useAppTheme } from '../providers/AppProvider';
import { layout, radius, spacing, typography } from '../theme/tokens';

const CHANNEL_ICON: Record<Channel, keyof typeof Ionicons.glyphMap> = {
  sms: 'chatbubble-ellipses-outline',
  email: 'mail-outline',
  call: 'call-outline',
};

const PERMISSION_LABEL: Record<DemoPermissionChoice, string> = {
  not_set: 'Not set',
  granted: 'Simulated granted',
  denied: 'Denied',
  revoked: 'Revoked',
};

export interface ChannelRowProps {
  readonly capability: ChannelCapability;
  readonly eventCount: number;
  readonly simulatedPermission: DemoPermissionChoice;
  readonly userPaused: boolean;
  readonly onPress?: () => void;
  readonly testID?: string;
}

export function ChannelRow({
  capability,
  eventCount,
  simulatedPermission,
  userPaused,
  onPress,
  testID,
}: ChannelRowProps) {
  const { colors } = useAppTheme();
  const title = strings.channel[capability.channel];

  return (
    <Pressable
      testID={testID ?? `channel-row-${capability.channel}`}
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${title}, ${strings.channelRole[capability.role]}, ${eventCount} sample records. Actual capability unavailable in demo. Simulated permission: ${PERMISSION_LABEL[simulatedPermission]}. ${userPaused ? 'Paused preference.' : 'Active preference.'}`}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed && onPress ? colors.primaryTint : colors.surface,
          borderBottomColor: colors.divider,
        },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: colors.primaryTint }]}>
        <Ionicons
          name={CHANNEL_ICON[capability.channel]}
          size={20}
          color={colors.primary}
          accessible={false}
        />
      </View>

      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text
            style={[styles.title, { color: colors.text }]}
            maxFontSizeMultiplier={2}
          >
            {title}
          </Text>
          <Text
            style={[styles.count, { color: colors.secondary }]}
            maxFontSizeMultiplier={1.8}
          >
            {eventCount} sample
          </Text>
        </View>

        <Text
          style={[styles.role, { color: colors.secondary }]}
          maxFontSizeMultiplier={1.8}
        >
          {strings.channelRole[capability.role]} · Unavailable in demo
        </Text>

        <Text
          style={[styles.meta, { color: colors.secondary }]}
          maxFontSizeMultiplier={1.7}
        >
          Simulated: {PERMISSION_LABEL[simulatedPermission]} · Preference:{' '}
          {userPaused ? 'Paused' : 'Ready'}
        </Text>
      </View>

      {onPress ? (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={colors.secondary}
          accessible={false}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  title: {
    ...typography.bodyMedium,
  },
  count: {
    ...typography.caption,
  },
  role: {
    ...typography.caption,
  },
  meta: {
    ...typography.caption,
  },
});

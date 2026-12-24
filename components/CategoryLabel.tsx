import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { type Channel, type EventCategory } from '../domain/models';
import { strings } from '../i18n/enGB';
import { useAppTheme } from '../providers/AppProvider';
import { spacing, typography } from '../theme/tokens';

const CHANNEL_ICON: Record<Channel, keyof typeof Ionicons.glyphMap> = {
  sms: 'chatbubble-ellipses-outline',
  email: 'mail-outline',
  call: 'call-outline',
};

export interface CategoryLabelProps {
  readonly category: EventCategory;
  readonly channel?: Channel;
}

export function CategoryLabel({ category, channel }: CategoryLabelProps) {
  const { colors } = useAppTheme();

  return (
    <View style={styles.row}>
      {channel ? (
        <Ionicons
          name={CHANNEL_ICON[channel]}
          size={15}
          color={colors.secondary}
          accessible={false}
        />
      ) : null}
      <Text
        style={[styles.text, { color: colors.secondary }]}
        maxFontSizeMultiplier={2}
      >
        {channel
          ? `${strings.channel[channel]} · ${strings.category[category]}`
          : strings.category[category]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 1,
  },
  text: {
    ...typography.caption,
    flexShrink: 1,
  },
});

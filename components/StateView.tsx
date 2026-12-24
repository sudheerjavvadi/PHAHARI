import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../providers/AppProvider';
import { spacing, typography } from '../theme/tokens';
import { SecondaryButton } from './Buttons';

export interface StateViewProps {
  readonly kind: 'loading' | 'empty' | 'error' | 'unavailable';
  readonly title: string;
  readonly body?: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly testID?: string;
}

const ICON_BY_KIND: Record<
  Exclude<StateViewProps['kind'], 'loading'>,
  keyof typeof Ionicons.glyphMap
> = {
  empty: 'file-tray-outline',
  error: 'alert-circle-outline',
  unavailable: 'information-circle-outline',
};

export function StateView({
  kind,
  title,
  body,
  actionLabel,
  onAction,
  testID,
}: StateViewProps) {
  const { colors } = useAppTheme();

  return (
    <View
      testID={testID ?? `state-${kind}`}
      style={styles.container}
      accessibilityRole={kind === 'error' ? 'alert' : undefined}
    >
      {kind === 'loading' ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          accessibilityLabel={title}
        />
      ) : (
        <Ionicons
          name={ICON_BY_KIND[kind]}
          size={36}
          color={kind === 'error' ? colors.dangerText : colors.secondary}
          accessible={false}
        />
      )}
      <Text
        style={[styles.title, { color: colors.text }]}
        maxFontSizeMultiplier={1.8}
      >
        {title}
      </Text>
      {body ? (
        <Text
          style={[styles.body, { color: colors.secondary }]}
          maxFontSizeMultiplier={1.8}
        >
          {body}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <SecondaryButton
          label={actionLabel}
          onPress={onAction}
          testID={testID ? `${testID}-action` : undefined}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  title: {
    ...typography.title,
    textAlign: 'center',
  },
  body: {
    ...typography.bodySm,
    textAlign: 'center',
    maxWidth: 340,
  },
});

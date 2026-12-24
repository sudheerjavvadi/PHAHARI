import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type ViewStyle,
} from 'react-native';

import { useAppTheme } from '../providers/AppProvider';
import { layout, radius, spacing, typography } from '../theme/tokens';

export interface ButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
  readonly loading?: boolean;
  readonly testID?: string;
  readonly accessibilityLabel?: string;
  readonly style?: ViewStyle;
  readonly fullWidth?: boolean;
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  testID,
  accessibilityLabel,
  style,
  fullWidth = false,
}: ButtonProps) {
  const { colors } = useAppTheme();
  const isDisabled = disabled || loading;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        fullWidth && styles.fullWidth,
        {
          backgroundColor: colors.primary,
          opacity: isDisabled ? 0.55 : pressed ? 0.86 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.onPrimary} size="small" />
      ) : (
        <Text
          style={[styles.label, { color: colors.onPrimary }]}
          maxFontSizeMultiplier={2}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  testID,
  accessibilityLabel,
  style,
  fullWidth = false,
}: ButtonProps) {
  const { colors } = useAppTheme();
  const isDisabled = disabled || loading;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles.outlined,
        fullWidth && styles.fullWidth,
        {
          backgroundColor: pressed ? colors.primaryTint : colors.surface,
          borderColor: colors.border,
          opacity: isDisabled ? 0.55 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.primary} size="small" />
      ) : (
        <Text
          style={[styles.label, { color: colors.text }]}
          maxFontSizeMultiplier={2}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function DangerButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  testID,
  accessibilityLabel,
  style,
  fullWidth = false,
}: ButtonProps) {
  const { colors } = useAppTheme();
  const isDisabled = disabled || loading;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles.outlined,
        fullWidth && styles.fullWidth,
        {
          backgroundColor: colors.dangerBg,
          borderColor: colors.dangerBorder,
          opacity: isDisabled ? 0.55 : pressed ? 0.82 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.dangerText} size="small" />
      ) : (
        <Text
          style={[styles.label, { color: colors.dangerText }]}
          maxFontSizeMultiplier={2}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function TextButton({
  label,
  onPress,
  disabled = false,
  testID,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.textButton,
        { opacity: disabled ? 0.5 : pressed ? 0.7 : 1 },
        style,
      ]}
    >
      <Text
        style={[styles.textButtonLabel, { color: colors.primary }]}
        maxFontSizeMultiplier={2}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlined: {
    borderWidth: 1,
  },
  fullWidth: {
    width: '100%',
  },
  label: {
    ...typography.bodyMedium,
    textAlign: 'center',
  },
  textButton: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textButtonLabel: {
    ...typography.bodyMedium,
    textAlign: 'center',
  },
});

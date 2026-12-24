import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../providers/AppProvider';
import { layout, spacing, typography } from '../theme/tokens';

export interface SettingRowProps {
  readonly icon?: keyof typeof Ionicons.glyphMap;
  readonly title: string;
  readonly subtitle?: string;
  readonly value?: string;
  readonly onPress?: () => void;
  readonly rightElement?: React.ReactNode;
  readonly testID?: string;
}

export function SettingRow({
  icon,
  title,
  subtitle,
  value,
  onPress,
  rightElement,
  testID,
}: SettingRowProps) {
  const { colors } = useAppTheme();

  const content = (
    <View style={styles.inner}>
      {icon ? (
        <Ionicons
          name={icon}
          size={22}
          color={colors.primary}
          accessible={false}
          style={styles.icon}
        />
      ) : null}
      <View style={styles.textWrap}>
        <Text
          style={[styles.title, { color: colors.text }]}
          maxFontSizeMultiplier={2}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[styles.subtitle, { color: colors.secondary }]}
            maxFontSizeMultiplier={1.8}
          >
            {subtitle}
          </Text>
        ) : null}
        {value ? (
          <Text
            style={[styles.value, { color: colors.primary }]}
            maxFontSizeMultiplier={1.8}
          >
            {value}
          </Text>
        ) : null}
      </View>
      {rightElement ?? (
        onPress ? (
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.secondary}
            accessible={false}
          />
        ) : null
      )}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${title}${subtitle ? `, ${subtitle}` : ''}${value ? `, ${value}` : ''}`}
        onPress={onPress}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: pressed ? colors.primaryTint : colors.surface,
            borderBottomColor: colors.divider,
          },
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View
      testID={testID}
      style={[
        styles.row,
        {
          backgroundColor: colors.surface,
          borderBottomColor: colors.divider,
        },
      ]}
    >
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  icon: {
    width: 24,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.bodyMedium,
  },
  subtitle: {
    ...typography.caption,
  },
  value: {
    ...typography.caption,
    fontWeight: '600',
    marginTop: 2,
  },
});

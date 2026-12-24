import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../providers/AppProvider';
import { layout, radius, spacing, typography } from '../theme/tokens';

export interface FilterChipOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly testID?: string;
}

export interface FilterChipsProps<T extends string> {
  readonly label: string;
  readonly options: readonly FilterChipOption<T>[];
  readonly selected: T;
  readonly onSelect: (value: T) => void;
}

export function FilterChips<T extends string>({
  label,
  options,
  selected,
  onSelect,
}: FilterChipsProps<T>) {
  const { colors } = useAppTheme();

  return (
    <View style={styles.group}>
      <Text
        style={[styles.groupLabel, { color: colors.secondary }]}
        maxFontSizeMultiplier={1.8}
      >
        {label}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {options.map((option) => {
          const isSelected = option.value === selected;
          return (
            <Pressable
              key={option.value}
              testID={option.testID}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${option.label}`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelect(option.value)}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: isSelected
                    ? colors.primary
                    : pressed
                      ? colors.primaryTint
                      : colors.surface,
                  borderColor: isSelected ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipLabel,
                  { color: isSelected ? colors.onPrimary : colors.text },
                ]}
                maxFontSizeMultiplier={1.8}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.xs,
  },
  groupLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  scrollContent: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipLabel: {
    ...typography.bodySm,
    fontWeight: '600',
  },
});

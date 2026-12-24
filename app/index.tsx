import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { BrandMark } from '../components/BrandMark';
import { useAppTheme } from '../providers/AppProvider';
import { usePrahariStore } from '../stores/usePrahariStore';
import { spacing } from '../theme/tokens';

/**
 * Branded splash/boot screen that auto-routes to Welcome on fresh launch
 * or directly to Home once onboarding has completed in this session.
 */
export default function SplashRoute() {
  const { colors } = useAppTheme();
  const hydrated = usePrahariStore((state) => state.hydrated);
  const onboardingComplete = usePrahariStore(
    (state) => state.onboardingComplete,
  );

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    const timer = setTimeout(() => {
      if (onboardingComplete) {
        router.replace('/(tabs)/home');
      } else {
        router.replace('/welcome');
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [hydrated, onboardingComplete]);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <BrandMark size={84} />
      <ActivityIndicator
        size="small"
        color={colors.primary}
        accessibilityLabel="Starting PRAHARI"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
  },
});

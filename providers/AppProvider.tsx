import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';

import { usePrahariStore } from '../stores/usePrahariStore';
import { type ColorPalette, darkPalette, lightPalette } from '../theme/tokens';

interface ThemeContextValue {
  readonly colors: ColorPalette;
  readonly isDark: boolean;
  readonly reduceMotion: boolean;
  readonly largeTextAssist: boolean;
  readonly simplifiedGuidance: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: lightPalette,
  isDark: false,
  reduceMotion: false,
  largeTextAssist: false,
  simplifiedGuidance: false,
});

export function useAppTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function AppProvider({ children }: { readonly children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const hydrated = usePrahariStore((state) => state.hydrated);
  const hydrate = usePrahariStore((state) => state.hydrate);
  const themeMode = usePrahariStore((state) => state.preferences.themeMode);
  const largeTextAssist = usePrahariStore(
    (state) => state.preferences.largeTextAssist,
  );
  const simplifiedGuidance = usePrahariStore(
    (state) => state.preferences.simplifiedGuidance,
  );

  const [reduceMotion, setReduceMotion] = React.useState(false);

  useEffect(() => {
    if (!hydrated) {
      void hydrate();
    }
  }, [hydrated, hydrate]);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) {
          setReduceMotion(enabled);
        }
      })
      .catch(() => {
        if (active) {
          setReduceMotion(false);
        }
      });
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => setReduceMotion(enabled),
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const isDark =
    themeMode === 'dark'
      ? true
      : themeMode === 'light'
        ? false
        : systemScheme === 'dark';

  const value = useMemo<ThemeContextValue>(
    () => ({
      colors: isDark ? darkPalette : lightPalette,
      isDark,
      reduceMotion,
      largeTextAssist,
      simplifiedGuidance,
    }),
    [isDark, reduceMotion, largeTextAssist, simplifiedGuidance],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

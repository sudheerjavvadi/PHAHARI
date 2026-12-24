import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { strings } from '../i18n/enGB';
import { AppProvider, useAppTheme } from '../providers/AppProvider';
import { usePrahariStore } from '../stores/usePrahariStore';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore if splash screen was already hidden in fast reload / test env.
});

function RootNavigator() {
  const { colors, isDark, reduceMotion } = useAppTheme();
  const hydrated = usePrahariStore((state) => state.hydrated);

  useEffect(() => {
    if (hydrated) {
      void SplashScreen.hideAsync().catch(() => {
        // Ignore non-fatal splash hide errors.
      });
    }
  }, [hydrated]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.bg },
          animation: reduceMotion ? 'none' : 'default',
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
        <Stack.Screen
          name="privacy"
          options={{ title: 'Privacy' }}
        />
        <Stack.Screen
          name="permissions"
          options={{ title: 'Permissions' }}
        />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="event/[id]"
          options={{ title: strings.detail.title }}
        />
        <Stack.Screen
          name="channel/[channel]"
          options={{ title: 'Channel events' }}
        />
        <Stack.Screen
          name="settings/data-privacy"
          options={{ title: strings.settings.dataPrivacy }}
        />
        <Stack.Screen
          name="settings/accessibility"
          options={{ title: strings.settings.accessibility }}
        />
        <Stack.Screen
          name="settings/about"
          options={{ title: strings.settings.about }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

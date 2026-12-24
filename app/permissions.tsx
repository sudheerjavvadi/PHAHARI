import { useLocalSearchParams } from 'expo-router';

import { PermissionsScreen } from '../features/onboarding/PermissionsScreen';

export default function PermissionsRoute() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <PermissionsScreen fromSettings={from === 'settings'} />;
}

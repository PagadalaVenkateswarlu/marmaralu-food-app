import { Stack } from 'expo-router';

import { AppProviders } from '../src/auth/app-providers';
import { AuthGate } from '../src/auth/auth-gate';

export default function RootLayout() {
  return (
    <AppProviders>
      <AuthGate>
        <Stack screenOptions={{ headerShown: false }} />
      </AuthGate>
    </AppProviders>
  );
}

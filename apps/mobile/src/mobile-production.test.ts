import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

test('Expo mobile app keeps LiveKit native plugin and custom development build', () => {
  const appJson = JSON.parse(
    readFileSync('app.json', 'utf8'),
  ) as {
    expo: {
      plugins: string[];
      scheme: string;
      ios: { bundleIdentifier: string };
      android: { package: string };
    };
  };
  assert.equal(appJson.expo.scheme, 'sri-lakshmi-mudi-mill');
  assert.equal(appJson.expo.plugins.includes('@livekit/react-native-expo-plugin'), true);
  assert.equal(appJson.expo.ios.bundleIdentifier, 'com.placeholder.maramaralu');
  assert.equal(appJson.expo.android.package, 'com.placeholder.maramaralu');
});

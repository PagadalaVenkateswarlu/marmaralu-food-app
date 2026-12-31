import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const appDir = resolve(process.cwd(), '../mobile');

describe('Expo mobile production configuration', () => {
  it('uses documented placeholder bundle/package IDs and includes native call permissions', () => {
    const appJson = JSON.parse(
      readFileSync(resolve(appDir, 'app.json'), 'utf8'),
    ) as {
      expo: {
        ios: { bundleIdentifier: string; infoPlist: Record<string, string> };
        android: { package: string; permissions: string[] };
      };
    };

    expect(appJson.expo.ios.bundleIdentifier).toBe('com.placeholder.maramaralu');
    expect(appJson.expo.android.package).toBe('com.placeholder.maramaralu');
    expect(appJson.expo.ios.infoPlist.NSCameraUsageDescription).toContain('call');
    expect(appJson.expo.ios.infoPlist.NSMicrophoneUsageDescription).toContain('voice');
    expect(appJson.expo.android.permissions).toContain('android.permission.CAMERA');
    expect(appJson.expo.android.permissions).toContain('android.permission.RECORD_AUDIO');
  });

  it('defines development, preview and production EAS profiles', () => {
    const easJson = JSON.parse(
      readFileSync(resolve(appDir, 'eas.json'), 'utf8'),
    ) as {
      build: Record<string, unknown>;
      submit: Record<string, unknown>;
    };
    expect(easJson.build.development).toBeDefined();
    expect(easJson.build.preview).toBeDefined();
    expect(easJson.build.production).toBeDefined();
    expect(easJson.submit.production).toBeDefined();
  });
});

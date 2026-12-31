# Expo mobile production readiness

## Placeholder identifiers

The repository intentionally uses placeholders until the owner approves final
store identities:

- iOS bundle identifier: `com.placeholder.maramaralu`
- Android application ID: `com.placeholder.maramaralu`
- App Store Connect app ID: `PLACEHOLDER_APP_STORE_CONNECT_APP_ID`
- Android/iOS app icons and splash are placeholder brand assets.

Do not change either ID or submit a store binary until the owner supplies final
values. Keep the placeholder IDs in development/preview builds only.

## Required accounts and credentials

Apple:

- Apple Developer Program membership.
- App Store Connect app record and bundle ID matching the final iOS identifier.
- Distribution certificate and provisioning profile, preferably managed by EAS.
- Apple Team ID and App Store Connect app ID.
- iOS privacy declarations and store review test account.

Google:

- Google Play Console account.
- Final Android application ID matching `com.placeholder.maramaralu` or the
  approved replacement.
- Play App Signing upload/signing credentials, preferably managed by EAS.
- Internal testing track and store listing assets.

No Apple, Google, LiveKit or Supabase secret is stored in source or app.json.

## Permissions

- Camera and microphone are requested only for live calls or voice recording.
- Notifications are requested only after the user enables push delivery.
- Photo library permission is not enabled until attachment upload is actually
  implemented in a native screen.
- LiveKit native modules require an Expo development build. Expo Go is not a
  supported runtime.

## EAS profiles

- `development`: development client, internal, APK/Debug for iterative native work.
- `preview`: internal testing APK/iOS Release build.
- `production`: signed app bundle/AAB and iOS release build with auto-increment.

## Exact commands

Local mobile development:

```sh
corepack pnpm install
corepack pnpm dev:mobile
```

Development builds:

```sh
corepack pnpm dlx eas-cli@latest login
corepack pnpm dlx eas-cli@latest build --platform android --profile development --local
corepack pnpm dlx eas-cli@latest build --platform ios --profile development --local
```

Internal testing builds:

```sh
corepack pnpm dlx eas-cli@latest build --platform android --profile preview
corepack pnpm dlx eas-cli@latest build --platform ios --profile preview
```

Production builds:

```sh
corepack pnpm dlx eas-cli@latest build --platform android --profile production
corepack pnpm dlx eas-cli@latest build --platform ios --profile production
```

Store submission after review of the production artifacts:

```sh
corepack pnpm dlx eas-cli@latest submit --platform android --profile production
corepack pnpm dlx eas-cli@latest submit --platform ios --profile production
```

No submit command is evidence of publication. Google and Apple must complete
store review and the app must be explicitly marked published only afterward.

## Android/iOS verification limitations

Android builds require JDK/Android SDK or EAS managed build infrastructure.
Play Signing, AAB upload and permission declarations must be tested on a device.

iOS builds require macOS/EAS infrastructure, Apple signing credentials and a
physical or TestFlight device. Expo Go cannot load LiveKit native modules.
Apple may require privacy questionnaire and microphone/camera purpose strings
before approval.

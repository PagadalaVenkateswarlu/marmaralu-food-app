# LiveKit calls

## LiveKit Cloud setup

1. Create a LiveKit Cloud project and a dedicated API key pair.
2. Set `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` and `LIVEKIT_WS_URL` as Supabase
   Edge Function secrets. Never add these values to web/mobile environment
   variables or database rows.
3. Deploy `issue-livekit-token`. The function validates the authenticated
   Supabase user and call/conversation participation before returning a short-lived
   room token.
4. Use the room name `call:<callId>` and do not grant recording or egress.

## Web

Install the LiveKit web SDK packages already declared in `apps/web`. Request
camera/microphone permission only after an explicit call or acceptance action.
Call metadata remains in Supabase; LiveKit room media is not recorded.

## React Native

LiveKit React Native requires a native development build. It uses
`@livekit/react-native-expo-plugin` and native modules; it is not supported in
Expo Go. Configure iOS microphone/camera usage descriptions and Android
record-audio/camera permissions before submitting binaries.

## Incoming-call delivery

Incoming call intents are written as durable in-app notifications and can later
be mirrored to push/deep-link payloads. Deep links must open a call acceptance
screen that revalidates the call state and conversation participant server-side.

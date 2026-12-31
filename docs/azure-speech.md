# Azure AI Speech voice messages

## Resource setup

Create or reuse an Azure AI Speech resource. Confirm real Telugu (`te-IN`),
English (`en-US`) and Hindi (`hi-IN`) speech recognition support in the
selected region before enabling production voice messages.

Set these names as Supabase Edge Function secrets only:

- `AZURE_SPEECH_KEY`
- `AZURE_SPEECH_REGION`
- `AZURE_TRANSLATOR_ENDPOINT`
- `AZURE_TRANSLATOR_KEY`
- `AZURE_TRANSLATOR_REGION`

Do not expose these values in web/mobile bundles or migration SQL.

## Processing

`process-voice-messages` downloads a private original audio object, transcribes
it through Azure Speech, stores the original transcript separately, creates
recipient-language translations, and optionally synthesizes translated MP3
audio. Secrets are used only server-side.

## Recording and retention

- Recordings start only after a direct user action.
- Browser/mobile clients request microphone permission and explain why.
- Uploads are limited to 10 MB and 120 seconds.
- Allowed formats are WebM, MP3, MP4/M4A, AAC, WAV and Ogg.
- Objects and metadata remain private to conversation participants.
- The default retention period is 30 days; the sender or owner can delete a
  voice message before retention expiry.

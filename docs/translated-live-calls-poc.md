# Two-person translated LiveKit call POC

## API verification

Official Azure documentation confirms real-time speech translation and real-time
speech-to-text support. Azure's language support table lists `te-IN`, `en-US`
and `hi-IN` for real-time transcription. The exact speech-translation target
language and voice matrix varies by Azure region/resource; production enablement
requires a live credential test for each spoken/listening pair.

LiveKit's Agents SDK is the appropriate trusted media worker: it joins a room,
subscribes to participant audio tracks, runs speech/STT/translation/TTS, and
publishes receiver-specific translated audio and data-channel subtitles.

## Proof-of-concept architecture

1. Two participants join an ordinary LiveKit call room.
2. Each participant chooses spoken and listening languages, audio preference,
   and captions in `translated_call_participants`.
3. A deployed LiveKit Agents worker subscribes to each speaker's track
   separately. No raw call audio is stored.
4. The worker uses Azure Speech/Translator provider adapters, reconnect/backoff,
   per-call timeout, backpressure and cleanup.
5. It publishes translated audio for a receiver, not to every participant.
6. Translated subtitles use LiveKit data messages. The receiving UI can mute
   translated/original audio and turn captions on/off.

The stable non-translated call path remains unchanged. The POC is disabled
unless `LIVE_TRANSLATED_CALL_POC_ENABLED=true`.

## Current fallback and limitations

The database control plane and provider health worker are implemented, but media
capture is not performed by the Supabase Edge runtime. A LiveKit Agents Python
or Node deployment is required to consume audio tracks and publish translated
audio. Until the Azure agent credential test confirms `te-IN` streaming
direction and target voice support, the POC reports `delayed` or `unavailable`
and falls back to original audio/captions only. This is preferable to fabricating
universal coverage.

No call audio or transcript content is retained in Supabase. Usage rows store
provider, duration, character count, status and error code only.

## Worker reliability requirements

- Reconnect the agent/room worker and provider streams.
- Use one pipeline per participant and one backpressure queue per receiver.
- Apply a per-call timeout and disconnect cleanup.
- Publish captions at an uncertain/delayed label after provider delay.
- Never publish original and translated audio simultaneously in translated mode.
- Preserve the original video track.

## Manual two-device test

1. Create an accepted call between two real devices.
2. Set one participant to Telugu/English and the other to English/Telugu.
3. Enable captions and translated audio.
4. Confirm original voice remains muted and only receiver-targeted translation
   is played.
5. Switch to original audio and verify translated subtitles remain separate.
6. Disconnect/reconnect and confirm worker state, captions and call controls
   recover.
7. Run with provider mock disabled, Azure unconfigured and Azure credentials
   unavailable to verify delayed/unavailable labels.

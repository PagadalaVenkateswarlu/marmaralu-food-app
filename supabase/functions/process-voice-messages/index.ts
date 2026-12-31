// Server-only Azure Speech/Translator worker for recorded voice messages.
import { createClient } from 'npm:@supabase/supabase-js@2';

type VoiceLocale = 'te' | 'en' | 'hi';
type VoiceRow = {
  id: string;
  shop_id: string;
  conversation_id: string;
  sender_id: string;
  original_language: VoiceLocale;
  original_audio_path: string;
  mime_type: string;
  attempt_count: number;
};

const speechLocale = {
  te: 'te-IN',
  en: 'en-US',
  hi: 'hi-IN',
} as const;

const synthesisVoice = {
  te: 'te-IN-ShrutiNeural',
  en: 'en-US-AvaNeural',
  hi: 'hi-IN-SwaraNeural',
} as const;

Deno.serve(async () => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response('Voice server configuration is missing.', { status: 500 });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const now = new Date();
  const expired = await admin
    .from('voice_messages')
    .select('id, original_audio_path')
    .or(
      `retention_expires_at.lte.${now.toISOString()},status.eq.deleted`,
    );
  if (!expired.error) {
    for (const voice of expired.data ?? []) {
      await admin.storage.from('voice-messages').remove([voice.original_audio_path]);
      await admin
        .from('voice_messages')
        .update({
          status: 'deleted',
          deleted_at: now.toISOString(),
          updated_at: now.toISOString(),
        })
        .eq('id', voice.id);
    }
  }

  const { data: pending, error: fetchError } = await admin
    .from('voice_messages')
    .select(
      'id, shop_id, conversation_id, sender_id, original_language, original_audio_path, mime_type, attempt_count',
    )
    .eq('status', 'processing')
    .lte('next_attempt_at', now.toISOString())
    .limit(10);
  if (fetchError) {
    return new Response(fetchError.message, { status: 500 });
  }

  const speechKey = Deno.env.get('AZURE_SPEECH_KEY');
  const speechRegion = Deno.env.get('AZURE_SPEECH_REGION');
  const translatorEndpoint = Deno.env.get('AZURE_TRANSLATOR_ENDPOINT');
  const translatorKey = Deno.env.get('AZURE_TRANSLATOR_KEY');
  const translatorRegion = Deno.env.get('AZURE_TRANSLATOR_REGION');

  let processed = 0;
  for (const voice of (pending ?? []) as VoiceRow[]) {
    await admin
      .from('voice_messages')
      .update({
        status: 'processing',
        attempt_count: voice.attempt_count + 1,
        updated_at: now.toISOString(),
      })
      .eq('id', voice.id);

    if (!speechKey || !speechRegion) {
      await admin
        .from('voice_messages')
        .update({
          status: 'failed',
          error_code: 'provider_not_configured',
          error_message: 'Speech provider is not configured.',
          updated_at: now.toISOString(),
        })
        .eq('id', voice.id);
      processed++;
      continue;
    }

    const download = await admin.storage
      .from('voice-messages')
      .download(voice.original_audio_path);
    if (download.error) {
      await admin
        .from('voice_messages')
        .update({
          status: 'failed',
          error_code: 'audio_unavailable',
          error_message: 'Private audio could not be downloaded.',
          updated_at: now.toISOString(),
        })
        .eq('id', voice.id);
      processed++;
      continue;
    }

    try {
      const audioBytes = await download.data.arrayBuffer();
      const sttUrl =
        `https://${speechRegion}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1`
        + `?language=${encodeURIComponent(speechLocale[voice.original_language])}`
        + '&format=detailed';
      const sttResponse = await fetch(sttUrl, {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': speechKey,
          'Ocp-Apim-Subscription-Region': speechRegion,
          'Content-Type': voice.mime_type,
          'Accept': 'application/json',
        },
        body: audioBytes,
      });
      if (!sttResponse.ok) {
        throw new Error(`Speech transcription returned HTTP ${sttResponse.status}.`);
      }
      const stt = await sttResponse.json() as {
        RecognitionStatus?: string;
        DisplayText?: string;
      };
      if (stt.RecognitionStatus !== 'Success' || !stt.DisplayText?.trim()) {
        throw new Error('Speech transcription returned no usable text.');
      }
      const originalTranscript = stt.DisplayText.trim();

      await admin
        .from('voice_messages')
        .update({
          original_transcript: originalTranscript,
          updated_at: now.toISOString(),
        })
        .eq('id', voice.id);

      const { data: targets } = await admin
        .from('voice_transcripts')
        .select('id, target_language')
        .eq('voice_message_id', voice.id)
        .in('status', ['pending', 'failed']);

      for (const target of targets ?? []) {
        await admin
          .from('voice_transcripts')
          .update({ status: 'processing', updated_at: now.toISOString() })
          .eq('id', target.id);

        if (
          target.target_language === voice.original_language
          || !['te', 'en', 'hi'].includes(target.target_language)
          || !translatorEndpoint
          || !translatorKey
        ) {
          await admin
            .from('voice_transcripts')
            .update({
              status: 'failed',
              error_code: 'translation_unavailable',
              error_message: 'Translation provider or language is unavailable.',
              updated_at: now.toISOString(),
            })
            .eq('id', target.id);
          continue;
        }

        try {
          const translateResponse = await fetch(
            `${translatorEndpoint.replace(/\/$/, '')}/translator/text/v3.0/translate?api-version=3.0&from=${voice.original_language}&to=${target.target_language}`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Ocp-Apim-Subscription-Key': translatorKey,
                ...(translatorRegion
                  ? { 'Ocp-Apim-Subscription-Region': translatorRegion }
                  : {}),
              },
              body: JSON.stringify([{ text: originalTranscript }]),
            },
          );
          if (!translateResponse.ok) {
            throw new Error(`Azure translation returned HTTP ${translateResponse.status}.`);
          }
          const translated = await translateResponse.json() as Array<{
            translations: Array<{ text: string }>;
          }>;
          const translatedText = translated[0]?.translations?.[0]?.text?.trim();
          if (!translatedText) throw new Error('Azure translation returned no text.');

          let translatedAudioPath: string | null = null;
          try {
            const ssml =
              `<speak version="1.0" xml:lang="${target.target_language === 'te' ? 'te-IN' : target.target_language === 'hi' ? 'hi-IN' : 'en-US'}"><voice name="${synthesisVoice[target.target_language as VoiceLocale]}"><prosody rate="0%">${translatedText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</prosody></voice></speak>`;
            const ttsResponse = await fetch(
              `https://${speechRegion}.tts.speech.microsoft.com/cognitiveservices/v1`,
              {
                method: 'POST',
                headers: {
                  'Ocp-Apim-Subscription-Key': speechKey,
                  'Ocp-Apim-Subscription-Region': speechRegion,
                  'Content-Type': 'application/ssml+xml',
                  'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
                },
                body: ssml,
              },
            );
            if (ttsResponse.ok) {
              translatedAudioPath =
                `${voice.shop_id}/${voice.conversation_id}/${voice.id}/translated-${target.target_language}.mp3`;
              const audio = await ttsResponse.arrayBuffer();
              await admin.storage
                .from('voice-messages')
                .upload(
                  translatedAudioPath,
                  new Uint8Array(audio),
                  { contentType: 'audio/mpeg', upsert: true },
                );
            }
          } catch {
            // Text transcript remains available; synthesized audio is optional.
          }

          await admin
            .from('voice_transcripts')
            .update({
              status: 'ready',
              translated_text: translatedText,
              translated_audio_path: translatedAudioPath,
              provider: 'azure-speech',
              model: 'azure-translator-3.0',
              error_code: null,
              error_message: null,
              updated_at: now.toISOString(),
            })
            .eq('id', target.id);
        } catch (error) {
          await admin
            .from('voice_transcripts')
            .update({
              status: 'failed',
              error_code: 'translation_failed',
              error_message: error instanceof Error ? error.message.slice(0, 500) : 'Translation failed.',
              updated_at: now.toISOString(),
            })
            .eq('id', target.id);
        }
      }

      await admin
        .from('voice_messages')
        .update({
          status: 'ready',
          error_code: null,
          error_message: null,
          updated_at: now.toISOString(),
        })
        .eq('id', voice.id);
    } catch (error) {
      const retryable = voice.attempt_count + 1 < 10;
      await admin
        .from('voice_messages')
        .update({
          status: retryable ? 'processing' : 'failed',
          error_code: 'transcription_failed',
          error_message: error instanceof Error ? error.message.slice(0, 500) : 'Transcription failed.',
          next_attempt_at: retryable
            ? new Date(Date.now() + 60000 * (2 ** voice.attempt_count)).toISOString()
            : now.toISOString(),
          updated_at: now.toISOString(),
        })
        .eq('id', voice.id);
    }
    processed++;
  }

  return new Response(JSON.stringify({ processed }), {
    headers: { 'Content-Type': 'application/json' },
  });
});

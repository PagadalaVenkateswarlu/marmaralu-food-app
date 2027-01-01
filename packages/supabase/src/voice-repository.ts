import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types.ts';

const Identifier = z.string().uuid();
type LanguageCode = 'te' | 'en' | 'hi' | 'ta' | 'kn' | 'ml' | 'or' | 'bn';
const VoiceLocale = z.enum(['te', 'en', 'hi']);
const VoiceMime = z.enum([
  'audio/webm',
  'audio/mpeg',
  'audio/mp4',
  'audio/aac',
  'audio/wav',
  'audio/ogg',
]);

export interface VoiceMessageView {
  id: string;
  conversationId: string;
  senderId: string;
  originalLanguage: LanguageCode;
  originalAudioPath: string;
  mimeType: string;
  sizeBytes: number;
  durationMs: number;
  status: 'uploading' | 'processing' | 'ready' | 'failed' | 'deleted';
  originalTranscript: string | null;
  errorCode: string | null;
  retentionExpiresAt: string;
  createdAt: string;
  transcripts: Array<{
    targetLanguage: LanguageCode;
    status: 'pending' | 'processing' | 'ready' | 'failed';
    translatedText: string | null;
    translatedAudioPath: string | null;
  }>;
}

export async function createAndUploadVoiceMessage(
  client: SupabaseClient<Database>,
  input: {
    conversationId: string;
    originalLanguage: z.infer<typeof VoiceLocale>;
    mimeType: z.infer<typeof VoiceMime>;
    sizeBytes: number;
    durationMs: number;
    file: Blob | ArrayBuffer;
  },
): Promise<{ voiceId: string; storagePath: string }> {
  const valid = z
    .object({
      conversationId: Identifier,
      originalLanguage: VoiceLocale,
      mimeType: VoiceMime,
      sizeBytes: z.number().int().min(1).max(10485760),
      durationMs: z.number().int().min(1).max(120000),
    })
    .parse(input);

  const { data, error } = await client.rpc('create_voice_message_upload', {
    p_conversation_id: valid.conversationId,
    p_original_language: valid.originalLanguage,
    p_mime_type: valid.mimeType,
    p_size_bytes: valid.sizeBytes,
    p_duration_ms: valid.durationMs,
    p_idempotency_key: crypto.randomUUID(),
  });
  if (error) throw error;

  const parsed = z
    .object({
      voiceId: Identifier,
      storagePath: z.string().trim().min(1).max(512),
    })
    .parse(data);

  const { data: signed, error: signedError } =
    await client.storage.from('voice-messages').createSignedUploadUrl(parsed.storagePath);
  if (signedError) throw signedError;

  const { error: uploadError } = await client.storage
    .from('voice-messages')
    .uploadToSignedUrl(parsed.storagePath, signed.token, input.file, {
      contentType: valid.mimeType,
      upsert: false,
    });
  if (uploadError) throw uploadError;

  const { error: completeError } = await client.rpc('complete_voice_message_upload', {
    p_voice_id: parsed.voiceId,
  });
  if (completeError) throw completeError;

  return parsed;
}

export async function deleteVoiceMessage(
  client: SupabaseClient<Database>,
  voiceId: string,
): Promise<void> {
  const { error } = await client.rpc('delete_voice_message', {
    p_voice_id: Identifier.parse(voiceId),
  });
  if (error) throw error;
}

export async function getVoiceMessages(
  client: SupabaseClient<Database>,
  conversationId: string,
): Promise<VoiceMessageView[]> {
  const validId = Identifier.parse(conversationId);
  const [{ data: voices, error: voiceError }, { data: transcripts, error: transcriptError }] =
    await Promise.all([
      client
        .from('voice_messages')
        .select(
          'id, conversation_id, sender_id, original_language, original_audio_path, mime_type, size_bytes, duration_ms, status, original_transcript, error_code, retention_expires_at, created_at',
        )
        .eq('conversation_id', validId)
        .neq('status', 'deleted')
        .order('created_at', { ascending: true }),
      client
        .from('voice_transcripts')
        .select(
          'voice_message_id, target_language, status, translated_text, translated_audio_path',
        )
        .eq('conversation_id', validId),
    ]);
  if (voiceError) throw voiceError;
  if (transcriptError) throw transcriptError;

  const grouped = new Map<string, VoiceMessageView['transcripts']>();
  for (const transcript of transcripts ?? []) {
    const current = grouped.get(transcript.voice_message_id) ?? [];
    current.push({
      targetLanguage: transcript.target_language,
      status: transcript.status,
      translatedText: transcript.translated_text,
      translatedAudioPath: transcript.translated_audio_path,
    });
    grouped.set(transcript.voice_message_id, current);
  }

  return (voices ?? []).map((voice) => ({
    id: voice.id,
    conversationId: voice.conversation_id,
    senderId: voice.sender_id,
    originalLanguage: voice.original_language,
    originalAudioPath: voice.original_audio_path,
    mimeType: voice.mime_type,
    sizeBytes: voice.size_bytes,
    durationMs: voice.duration_ms,
    status: voice.status,
    originalTranscript: voice.original_transcript,
    errorCode: voice.error_code,
    retentionExpiresAt: voice.retention_expires_at,
    createdAt: voice.created_at,
    transcripts: grouped.get(voice.id) ?? [],
  }));
}

export async function createVoiceSignedUrl(
  client: SupabaseClient<Database>,
  storagePath: string,
  expiresSeconds = 3600,
): Promise<string> {
  const valid = z
    .object({
      storagePath: z.string().trim().min(1).max(512),
      expiresSeconds: z.number().int().min(60).max(3600),
    })
    .parse({ storagePath, expiresSeconds });
  const { data, error } = await client.storage
    .from('voice-messages')
    .createSignedUrl(valid.storagePath, valid.expiresSeconds);
  if (error) throw error;
  if (!data?.signedUrl) throw new Error('Voice signed URL was not returned.');
  return data.signedUrl;
}

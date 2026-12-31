import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types.ts';

const Identifier = z.string().uuid();

export interface CallSessionView {
  id: string;
  conversationId: string;
  callerId: string;
  calleeId: string;
  kind: 'audio' | 'video';
  status: 'created' | 'ringing' | 'accepted' | 'rejected' | 'missed' | 'ended' | 'cancelled';
  outcome: 'accepted' | 'rejected' | 'missed' | 'ended' | 'cancelled' | null;
  startedAt: string | null;
  endedAt: string | null;
  durationSeconds: number | null;
  recordingEnabled: boolean;
}

export function isTerminalCallStatus(
  status: CallSessionView['status'],
): boolean {
  return status === 'rejected'
    || status === 'missed'
    || status === 'ended'
    || status === 'cancelled';
}

export async function createCallSession(
  client: SupabaseClient<Database>,
  conversationId: string,
  kind: 'audio' | 'video',
  idempotencyKey?: string,
): Promise<string> {
  const valid = z
    .object({
      conversationId: Identifier,
      kind: z.enum(['audio', 'video']),
      idempotencyKey: z.string().uuid().optional(),
    })
    .parse({ conversationId, kind, idempotencyKey });
  const { data, error } = await client.rpc('create_call_session', {
    p_conversation_id: valid.conversationId,
    p_kind: valid.kind,
    p_idempotency_key: valid.idempotencyKey ?? crypto.randomUUID(),
  });
  if (error) throw error;
  return Identifier.parse(data);
}

export async function updateCallSession(
  client: SupabaseClient<Database>,
  callId: string,
  action: 'accept' | 'reject' | 'miss' | 'cancel' | 'end',
): Promise<CallSessionView['status']> {
  const valid = z
    .object({
      callId: Identifier,
      action: z.enum(['accept', 'reject', 'miss', 'cancel', 'end']),
    })
    .parse({ callId, action });
  const { data, error } = await client.rpc('update_call_session', {
    p_call_id: valid.callId,
    p_action: valid.action,
  });
  if (error) throw error;
  return z.enum(['created', 'ringing', 'accepted', 'rejected', 'missed', 'ended', 'cancelled']).parse(data);
}

export async function getCallSessions(
  client: SupabaseClient<Database>,
  conversationId: string,
): Promise<CallSessionView[]> {
  const validId = Identifier.parse(conversationId);
  const { data, error } = await client
    .from('call_sessions')
    .select(
      'id, conversation_id, caller_id, callee_id, kind, status, outcome, started_at, ended_at, duration_seconds, recording_enabled',
    )
    .eq('conversation_id', validId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    conversationId: row.conversation_id,
    callerId: row.caller_id,
    calleeId: row.callee_id,
    kind: row.kind,
    status: row.status,
    outcome: row.outcome,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    durationSeconds: row.duration_seconds,
    recordingEnabled: row.recording_enabled,
  }));
}

export async function issueLiveKitToken(
  client: SupabaseClient<Database>,
  conversationId: string,
  callId: string,
): Promise<{ url: string; token: string }> {
  const valid = z
    .object({
      conversationId: Identifier,
      callId: Identifier,
    })
    .parse({ conversationId, callId });
  const { data, error } = await client.functions.invoke('issue-livekit-token', {
    body: valid,
  });
  if (error) throw error;
  return z
    .object({
      url: z.string().url(),
      token: z.string().trim().min(1),
    })
    .parse(data);
}

export async function configureTranslatedCall(
  client: SupabaseClient<Database>,
  input: {
    callId: string;
    spokenLanguage: 'te-IN' | 'en-US' | 'hi-IN';
    listeningLanguage: 'te-IN' | 'en-US' | 'hi-IN';
    audioMode: 'original' | 'translated';
    captionsEnabled: boolean;
  },
): Promise<string> {
  const valid = z
    .object({
      callId: Identifier,
      spokenLanguage: z.enum(['te-IN', 'en-US', 'hi-IN']),
      listeningLanguage: z.enum(['te-IN', 'en-US', 'hi-IN']),
      audioMode: z.enum(['original', 'translated']),
      captionsEnabled: z.boolean(),
    })
    .parse(input);
  const { data, error } = await client.rpc('configure_translated_call', {
    p_call_id: valid.callId,
    p_spoken_language: valid.spokenLanguage,
    p_listening_language: valid.listeningLanguage,
    p_audio_mode: valid.audioMode,
    p_captions_enabled: valid.captionsEnabled,
  });
  if (error) throw error;
  return Identifier.parse(data);
}

export async function getTranslatedCallStatus(
  client: SupabaseClient<Database>,
  callId: string,
): Promise<{
  status: 'disabled' | 'starting' | 'active' | 'delayed' | 'unavailable' | 'ended';
  provider: string | null;
} | null> {
  const validId = Identifier.parse(callId);
  const { data, error } = await client
    .from('translated_call_sessions')
    .select('status, provider')
    .eq('call_id', validId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return z
    .object({
      status: z.enum(['disabled', 'starting', 'active', 'delayed', 'unavailable', 'ended']),
      provider: z.string().nullable(),
    })
    .parse(data);
}

// Feature-gated control plane for the translated-call POC.
// Live media capture is implemented by a LiveKit Agents deployment, not this Edge function.
import { createClient } from 'npm:@supabase/supabase-js@2';

type Locale = 'te-IN' | 'en-US' | 'hi-IN';

interface TranslatedCallRow {
  id: string;
  call_id: string;
  provider: string | null;
}

const supportedLocales = new Set<Locale>(['te-IN', 'en-US', 'hi-IN']);

Deno.serve(async () => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response('Translated-call server configuration is missing.', { status: 500 });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const pocEnabled = Deno.env.get('LIVE_TRANSLATED_CALL_POC_ENABLED') === 'true';
  const mode = Deno.env.get('TRANSLATED_CALL_POC_MODE') ?? 'disabled';
  const azureConfigured = Boolean(
    Deno.env.get('AZURE_SPEECH_KEY')
    && Deno.env.get('AZURE_SPEECH_REGION')
    && Deno.env.get('AZURE_TRANSLATOR_KEY')
  );

  const { data: rows, error } = await admin
    .from('translated_call_sessions')
    .select('id, call_id, provider')
    .eq('status', 'starting')
    .limit(25);
  if (error) return new Response(error.message, { status: 500 });

  let processed = 0;
  for (const row of (rows ?? []) as TranslatedCallRow[]) {
    let status: 'active' | 'delayed' | 'unavailable' = 'unavailable';
    let provider = 'none';
    let errorCode: string | null = 'provider_not_configured';

    if (pocEnabled && mode === 'mock') {
      status = 'active';
      provider = 'mock-speech';
      errorCode = null;
    } else if (pocEnabled && mode === 'azure' && azureConfigured) {
      status = 'active';
      provider = 'azure-speech-poc';
      errorCode = null;
    } else if (pocEnabled) {
      status = 'delayed';
      provider = 'azure-speech-poc';
      errorCode = 'provider_delayed';
    }

    await admin
      .from('translated_call_sessions')
      .update({
        status,
        provider,
        updated_at: new Date().toISOString(),
      })
      .eq('id', row.id);

    const { data: participants } = await admin
      .from('translated_call_participants')
      .select('user_id, spoken_language, listening_language')
      .eq('translated_call_id', row.id);

    for (const participant of participants ?? []) {
      if (
        !supportedLocales.has(participant.spoken_language as Locale)
        || !supportedLocales.has(participant.listening_language as Locale)
      ) {
        continue;
      }
      await admin.from('translated_call_usage').insert({
        translated_call_id: row.id,
        call_id: row.call_id,
        participant_id: participant.user_id,
        provider,
        duration_seconds: 0,
        character_count: 0,
        status: status === 'active' ? 'started' : 'delayed',
        error_code: errorCode,
      });
    }
    processed++;
  }

  return new Response(JSON.stringify({ processed }), {
    headers: { 'Content-Type': 'application/json' },
  });
});

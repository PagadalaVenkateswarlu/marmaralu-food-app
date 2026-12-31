// Server-only Azure translation worker. Browser/mobile clients never receive credentials.
import { createClient } from 'npm:@supabase/supabase-js@2';

type Locale = 'te' | 'en' | 'hi';
type TranslationRow = {
  id: string;
  message_id: string;
  conversation_id: string;
  shop_id: string;
  source_language: Locale;
  target_language: Locale;
  attempt_count: number;
  next_attempt_at: string;
};

const supported = new Set<Locale>(['te', 'en', 'hi']);

function protectedValues(text: string): string[] {
  const values: string[] = [];
  const patterns = [
    /https?:\/\/[^\s]+/giu,
    /\bORD-[A-Z0-Z0-9-]+\b/giu,
    /\+\d{8,15}\b/gu,
    /(?:₹|Rs\.?|INR)\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?/giu,
    /\b\d{4}-\d{2}-\d{2}\b/gu,
    /\b\d+(?:[.,]\d+)*\b/gu,
  ];
  let remaining = text;
  for (const pattern of patterns) {
    remaining = remaining.replace(pattern, (value) => {
      values.push(value);
      return `\uE000${values.length - 1}\uE001`;
    });
  }
  return values;
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function structuredToken(index: number): string {
  let value = index;
  let letters = '';
  do {
    letters = String.fromCharCode(65 + (value % 26)) + letters;
    value = Math.floor(value / 26) - 1;
  } while (value >= 0);
  return `[[STRUCTURED_${letters}]]`;
}

Deno.serve(async () => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response('Translation server configuration is missing.', { status: 500 });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: pending, error: fetchError } = await admin
    .from('message_translations')
    .select(
      'id, message_id, conversation_id, shop_id, source_language, target_language, attempt_count, next_attempt_at',
    )
    .eq('status', 'pending')
    .lte('next_attempt_at', new Date().toISOString())
    .order('created_at', { ascending: true })
    .limit(10);

  if (fetchError) {
    return new Response(fetchError.message, { status: 500 });
  }

  let processed = 0;
  for (const row of (pending ?? []) as TranslationRow[]) {
    await admin
      .from('message_translations')
      .update({
        status: 'processing',
        attempt_count: row.attempt_count + 1,
      })
      .eq('id', row.id)
      .eq('status', 'pending');

    const { data: message } = await admin
      .from('chat_messages')
      .select('original_text')
      .eq('id', row.message_id)
      .maybeSingle();
    if (!message?.original_text) {
      await admin
        .from('message_translations')
        .update({
          status: 'failed',
          error_code: 'original_missing',
          error_message: 'Original message was not available.',
          completed_at: new Date().toISOString(),
        })
        .eq('id', row.id);
      processed++;
      continue;
    }

    if (
      !supported.has(row.source_language)
      || !supported.has(row.target_language)
      || row.source_language === row.target_language
      || message.original_text.length > 10000
    ) {
      await admin
        .from('message_translations')
        .update({
          status: 'failed',
          error_code: 'invalid_target',
          error_message: 'Translation language or length is not supported.',
          completed_at: new Date().toISOString(),
        })
        .eq('id', row.id);
      await admin.from('translation_usage').insert({
        provider: 'azure',
        source_language: row.source_language,
        target_language: row.target_language,
        character_count: message.original_text.length,
        status: 'skipped',
        error_code: 'invalid_target',
      });
      processed++;
      continue;
    }

    const hash = await sha256(
      `${row.source_language}:${row.target_language}:${message.original_text}`,
    );
    const { data: cached } = await admin
      .from('translation_cache')
      .select('translated_text, provider, model')
      .eq('content_hash', hash)
      .eq('source_language', row.source_language)
      .eq('target_language', row.target_language)
      .maybeSingle();

    if (cached) {
      await admin
        .from('message_translations')
        .update({
          status: 'completed',
          content_hash: hash,
          translated_text: cached.translated_text,
          provider: cached.provider,
          model: cached.model,
          error_code: null,
          error_message: null,
          completed_at: new Date().toISOString(),
        })
        .eq('id', row.id);
      await admin.from('translation_usage').insert({
        provider: cached.provider,
        source_language: row.source_language,
        target_language: row.target_language,
        character_count: message.original_text.length,
        status: 'cached',
      });
      processed++;
      continue;
    }

    const endpoint = Deno.env.get('AZURE_TRANSLATOR_ENDPOINT');
    const key = Deno.env.get('AZURE_TRANSLATOR_KEY');
    const region = Deno.env.get('AZURE_TRANSLATOR_REGION');
    const apiVersion = Deno.env.get('AZURE_TRANSLATOR_API_VERSION') ?? '3.0';
    if (!endpoint || !key) {
      await admin
        .from('message_translations')
        .update({
          status: 'failed',
          content_hash: hash,
          error_code: 'provider_not_configured',
          error_message: 'Translation provider is not configured.',
          completed_at: new Date().toISOString(),
        })
        .eq('id', row.id);
      await admin.from('translation_usage').insert({
        provider: 'azure',
        source_language: row.source_language,
        target_language: row.target_language,
        character_count: message.original_text.length,
        status: 'failed',
        error_code: 'provider_not_configured',
      });
      processed++;
      continue;
    }

    const placeholders: string[] = [];
    let protectedText = message.original_text;
    const patterns = [
      /https?:\/\/[^\s]+/giu,
      /\bORD-[A-Z0-Z0-9-]+\b/giu,
      /\+\d{8,15}\b/gu,
      /(?:₹|Rs\.?|INR)\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?/giu,
      /\b\d{4}-\d{2}-\d{2}\b/gu,
      /\b\d+(?:[.,]\d+)*\b/gu,
    ];
    for (const pattern of patterns) {
      protectedText = protectedText.replace(pattern, (value) => {
        placeholders.push(value);
        return structuredToken(placeholders.length - 1);
      });
    }

    try {
      const response = await fetch(
        `${endpoint.replace(/\/$/, '')}/translator/text/v3.0/translate?api-version=${encodeURIComponent(apiVersion)}&from=${row.source_language}&to=${row.target_language}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Ocp-Apim-Subscription-Key': key,
            ...(region ? { 'Ocp-Apim-Subscription-Region': region } : {}),
            'X-ClientTraceId': crypto.randomUUID(),
          },
          body: JSON.stringify([{ text: protectedText }]),
        },
      );
      if (!response.ok) {
        throw new Error(`Azure translation returned HTTP ${response.status}.`);
      }
      const result = await response.json() as Array<{ translations: Array<{ text: string }> }>;
      let translated = result[0]?.translations?.[0]?.text?.trim();
      if (!translated) throw new Error('Azure translation returned no text.');

      placeholders.forEach((value, index) => {
        translated = translated.replaceAll(structuredToken(index), value);
      });

      const before = protectedValues(message.original_text);
      const after = protectedValues(translated);
      if (
        before.length !== after.length
        || before.some((value, index) => after[index] !== value)
      ) {
        throw new Error('Translated structured values did not preserve their values.');
      }

      await admin.from('translation_cache').upsert({
        content_hash: hash,
        source_language: row.source_language,
        target_language: row.target_language,
        translated_text: translated,
        provider: 'azure',
        model: `azure-translator-${apiVersion}`,
      }, { onConflict: 'content_hash,source_language,target_language' });

      await admin
        .from('message_translations')
        .update({
          status: 'completed',
          content_hash: hash,
          translated_text: translated,
          provider: 'azure',
          model: `azure-translator-${apiVersion}`,
          error_code: null,
          error_message: null,
          completed_at: new Date().toISOString(),
        })
        .eq('id', row.id);
      await admin.from('translation_usage').insert({
        provider: 'azure',
        source_language: row.source_language,
        target_language: row.target_language,
        character_count: message.original_text.length,
        status: 'completed',
      });
    } catch (error) {
      const safeError = error instanceof Error ? error.message : 'Translation failed.';
      const code = safeError.includes('HTTP')
        ? 'provider_error'
        : 'translation_validation_failed';
      const retryable = row.attempt_count + 1 < 10;
      await admin
        .from('message_translations')
        .update({
          status: retryable ? 'pending' : 'failed',
          content_hash: hash,
          error_code: code,
          error_message: safeError.slice(0, 500),
          next_attempt_at: retryable
            ? new Date(Date.now() + 60000 * (2 ** row.attempt_count)).toISOString()
            : new Date().toISOString(),
          completed_at: retryable ? null : new Date().toISOString(),
        })
        .eq('id', row.id);
      await admin.from('translation_usage').insert({
        provider: 'azure',
        source_language: row.source_language,
        target_language: row.target_language,
        character_count: message.original_text.length,
        status: 'failed',
        error_code: code,
      });
    }
    processed++;
  }

  return new Response(JSON.stringify({ processed }), {
    headers: { 'Content-Type': 'application/json' },
  });
});

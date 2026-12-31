// LiveKit API secrets remain server-only in this Edge Function.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { AccessToken } from 'npm:livekit-server-sdk@2';

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return new Response('Method not allowed.', { status: 405 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const livekitKey = Deno.env.get('LIVEKIT_API_KEY');
  const livekitSecret = Deno.env.get('LIVEKIT_API_SECRET');
  const livekitUrl = Deno.env.get('LIVEKIT_WS_URL');
  if (!supabaseUrl || !publishableKey || !serviceRoleKey || !livekitKey || !livekitSecret || !livekitUrl) {
    return new Response('LiveKit server configuration is missing.', { status: 500 });
  }

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return new Response('Authentication is required.', { status: 401 });
  }

  const userClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) {
    return new Response('Authentication is invalid.', { status: 401 });
  }
  const userId = authData.user.id;

  let body: { conversationId?: string; callId?: string };
  try {
    body = await request.json() as { conversationId?: string; callId?: string };
  } catch {
    return new Response('Invalid request body.', { status: 400 });
  }
  if (!body.conversationId || !body.callId) {
    return new Response('conversationId and callId are required.', { status: 400 });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const [{ data: call, error: callError }, { data: participant, error: participantError }] =
    await Promise.all([
      admin
        .from('call_sessions')
        .select('id, conversation_id, caller_id, callee_id, status')
        .eq('id', body.callId)
        .eq('conversation_id', body.conversationId)
        .maybeSingle(),
      admin
        .from('conversation_participants')
        .select('id')
        .eq('conversation_id', body.conversationId)
        .eq('user_id', userId)
        .is('left_at', null)
        .maybeSingle(),
    ]);
  if (callError || participantError) {
    return new Response('Call authorization could not be verified.', { status: 500 });
  }
  if (!call || !participant) {
    return new Response('Call or conversation participant was not found.', { status: 403 });
  }
  if (call.caller_id !== userId && call.callee_id !== userId) {
    return new Response('User is not a call participant.', { status: 403 });
  }
  if (call.status === 'rejected' || call.status === 'missed' || call.status === 'ended' || call.status === 'cancelled') {
    return new Response('Call is no longer active.', { status: 409 });
  }

  const { data: allowed, error: rateError } = await admin.rpc(
    'consume_abuse_limit',
    {
      p_action_type: 'call_token',
      p_subject_type: 'user',
      p_subject_key: userId,
      p_window_seconds: 60,
      p_max_hits: 20,
    },
  );
  if (rateError || allowed !== true) {
    return new Response('Call token rate limit exceeded.', { status: 429 });
  }

  const token = new AccessToken(livekitKey, livekitSecret, {
    identity: userId,
    ttl: '10m',
  });
  token.addGrant({
    roomJoin: true,
    room: `call:${body.callId}`,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  return new Response(JSON.stringify({
    url: livekitUrl,
    token: await token.toJwt(),
  }), {
    headers: { 'Content-Type': 'application/json' },
  });
});

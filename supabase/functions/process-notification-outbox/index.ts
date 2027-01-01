// Supabase Edge runtime entry point. Provider secrets must be environment variables.
import { createClient } from 'npm:@supabase/supabase-js@2';

type Locale = 'te' | 'en' | 'hi' | 'or' | 'bn';

interface OutboxRow {
  id: string;
  shop_id: string;
  recipient_user_id: string | null;
  event_type: string;
  payload: Record<string, unknown>;
  channel: 'push' | 'sms' | 'whatsapp';
  attempt_count: number;
  max_attempts: number;
}

const templates: Record<Locale, Record<string, { title: string; body: string }>> = {
  te: {
    order_requested_staff: {
      title: 'కొత్త ఆర్డర్ వచ్చింది',
      body: 'కస్టమర్ మరియు ఆర్డర్ వివరాలను పరిశీలించండి.',
    },
    order_requested: { title: 'ఆర్డర్ స్వీకరించబడింది', body: 'మీ ఆర్డర్ సమీక్షలో ఉంది.' },
    order_status_accepted: { title: 'ఆర్డర్ ఆమోదించబడింది', body: 'మీ ఆర్డర్ అంగీకరించబడింది.' },
    order_status_rejected: { title: 'ఆర్డర్ నిరాకరించబడింది', body: 'దుకాణం మీ ఆర్డర్‌ను నిరాకరించింది.' },
    order_status_preparing: { title: 'ఆర్డర్ తయారవుతోంది', body: 'మీ ఆర్డర్ తయారీలో ఉంది.' },
    order_status_ready: { title: 'ఆర్డర్ సిద్ధంగా ఉంది', body: 'మీ ఆర్డర్ తీసుకోవడానికి సిద్ధంగా ఉంది.' },
    order_status_cancelled: { title: 'ఆర్డర్ రద్దయ్యింది', body: 'మీ ఆర్డర్ రద్దు చేయబడింది.' },
    order_status_collected: { title: 'ఆర్డర్ పూర్తయ్యింది', body: 'మీ ఆర్డర్ తీసుకోబడింది.' },
    payment_received: { title: 'చెల్లింపు నమోదుైంది', body: 'మీ చెల్లింపు నమోదు చేయబడింది.' },
    low_stock: { title: 'స్టాక్ తక్కువగా ఉంది', body: 'ఒక వస్తువులో స్టాక్ తక్కువగా ఉంది.' },
  },
  en: {
    order_requested_staff: {
      title: 'New order received',
      body: 'Review the customer and order details.',
    },
    order_requested: { title: 'Order received', body: 'Your order is awaiting review.' },
    order_status_accepted: { title: 'Order accepted', body: 'Your order was accepted.' },
    order_status_rejected: { title: 'Order rejected', body: 'The shop rejected your order.' },
    order_status_preparing: { title: 'Preparing order', body: 'Your order is being prepared.' },
    order_status_ready: { title: 'Order ready', body: 'Your order is ready for pickup.' },
    order_status_cancelled: { title: 'Order cancelled', body: 'Your order was cancelled.' },
    order_status_collected: { title: 'Order collected', body: 'Your order was collected.' },
    payment_received: { title: 'Payment recorded', body: 'Your payment was recorded.' },
    low_stock: { title: 'Low stock', body: 'A product is running low.' },
  },
  hi: {
    order_requested_staff: {
      title: 'नया ऑर्डर मिला',
      body: 'ग्राहक और ऑर्डर की जानकारी देखें।',
    },
    order_requested: { title: 'ऑर्डर मिला', body: 'आपके ऑर्डर की समीक्षा हो रही है।' },
    order_status_accepted: { title: 'ऑर्डर स्वीकार हुआ', body: 'आपका ऑर्डर स्वीकार किया गया।' },
    order_status_rejected: { title: 'ऑर्डर अस्वीकार हुआ', body: 'दुकान ने आपका ऑर्डर अस्वीकार किया।' },
    order_status_preparing: { title: 'ऑर्डर तैयार हो रहा है', body: 'आपका ऑर्डर तैयार किया जा रहा है।' },
    order_status_ready: { title: 'ऑर्डर तैयार है', body: 'आपका ऑर्डर लेने के लिए तैयार है।' },
    order_status_cancelled: { title: 'ऑर्डर रद्द हुआ', body: 'आपका ऑर्डर रद्द किया गया।' },
    order_status_collected: { title: 'ऑर्डर पूरा हुआ', body: 'आपका ऑर्डर ले लिया गया।' },
    payment_received: { title: 'भुगतान दर्ज हुआ', body: 'आपका भुगतान दर्ज किया गया।' },
    low_stock: { title: 'कम स्टॉक', body: 'एक वस्तु का स्टॉक कम है।' },
  },
  or: {
    order_requested_staff: {
      title: 'ନୂଆ ଅର୍ଡର ଆସିଛି',
      body: 'ଗ୍ରାହକ ଓ ଅର୍ଡର ବିବରଣୀ ଯାଞ୍ଚ କରନ୍ତୁ।',
    },
    order_requested: { title: 'ଅର୍ଡର ମିଳିଛି', body: 'ଆପଣଙ୍କ ଅର୍ଡରର ସମୀକ୍ଷା ଚାଲିଛି।' },
    order_status_accepted: { title: 'ଅର୍ଡର ଗ୍ରହଣ ହୋଇଛି', body: 'ଆପଣଙ୍କ ଅର୍ଡର ଗ୍ରହଣ କରାଯାଇଛି।' },
    order_status_rejected: { title: 'ଅର୍ଡର ଅଗ୍ରାହ୍ୟ ହୋଇଛି', body: 'ଦୋକାନ ଆପଣଙ୍କ ଅର୍ଡର ଅଗ୍ରାହ୍ୟ କରିଛି।' },
    order_status_preparing: { title: 'ଅର୍ଡର ପ୍ରସ୍ତୁତ ହେଉଛି', body: 'ଆପଣଙ୍କ ଅର୍ଡର ପ୍ରସ୍ତୁତ କରାଯାଉଛି।' },
    order_status_ready: { title: 'ଅର୍ଡର ପ୍ରସ୍ତୁତ', body: 'ଆପଣଙ୍କ ଅର୍ଡର ପିକଅପ୍ ପାଇଁ ପ୍ରସ୍ତୁତ।' },
    order_status_cancelled: { title: 'ଅର୍ଡର ବାତିଲ୍', body: 'ଆପଣଙ୍କ ଅର୍ଡର ବାତିଲ୍ ହୋଇଛି।' },
    order_status_collected: { title: 'ଅର୍ଡର ନିଆଯାଇଛି', body: 'ଆପଣଙ୍କ ଅର୍ଡର ନିଆଯାଇଛି।' },
    payment_received: { title: 'ଦେୟ ରେକର୍ଡ ହୋଇଛି', body: 'ଆପଣଙ୍କ ଦେୟ ରେକର୍ଡ ହୋଇଛି।' },
    low_stock: { title: 'ଷ୍ଟକ୍ କମ୍', body: 'ଗୋଟିଏ ଉତ୍ପାଦର ଷ୍ଟକ୍ କମ୍ ଅଛି।' },
  },
  bn: {
    order_requested_staff: {
      title: 'নতুন অর্ডার এসেছে',
      body: 'গ্রাহক ও অর্ডারের বিবরণ দেখুন।',
    },
    order_requested: { title: 'অর্ডার পাওয়া গেছে', body: 'আপনার অর্ডার পর্যালোচনার অপেক্ষায় আছে।' },
    order_status_accepted: { title: 'অর্ডার গ্রহণ করা হয়েছে', body: 'আপনার অর্ডার গ্রহণ করা হয়েছে।' },
    order_status_rejected: { title: 'অর্ডার প্রত্যাখ্যান করা হয়েছে', body: 'দোকান আপনার অর্ডার প্রত্যাখ্যান করেছে।' },
    order_status_preparing: { title: 'অর্ডার তৈরি হচ্ছে', body: 'আপনার অর্ডার তৈরি করা হচ্ছে।' },
    order_status_ready: { title: 'অর্ডার প্রস্তুত', body: 'আপনার অর্ডার পিকআপের জন্য প্রস্তুত।' },
    order_status_cancelled: { title: 'অর্ডার বাতিল', body: 'আপনার অর্ডার বাতিল করা হয়েছে।' },
    order_status_collected: { title: 'অর্ডার নিয়ে যাওয়া হয়েছে', body: 'আপনার অর্ডার নিয়ে যাওয়া হয়েছে।' },
    payment_received: { title: 'পেমেন্ট নথিভুক্ত হয়েছে', body: 'আপনার পেমেন্ট নথিভুক্ত হয়েছে।' },
    low_stock: { title: 'স্টক কম', body: 'একটি পণ্যের স্টক কমে এসেছে।' },
  },
};

Deno.serve(async () => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response('Server notification configuration is missing.', { status: 500 });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: rows, error: fetchError } = await admin
    .from('notification_outbox')
    .select(
      'id, shop_id, recipient_user_id, event_type, payload, channel, attempt_count, max_attempts',
    )
    .eq('status', 'pending')
    .lte('next_attempt_at', new Date().toISOString())
    .order('created_at', { ascending: true })
    .limit(25);

  if (fetchError) {
    return new Response(fetchError.message, { status: 500 });
  }

  let processed = 0;
  for (const row of (rows ?? []) as OutboxRow[]) {
    await admin
      .from('notification_outbox')
      .update({ status: 'processing', updated_at: new Date().toISOString() })
      .eq('id', row.id)
      .eq('status', 'pending');

    if (!row.recipient_user_id) {
      await admin.rpc('complete_notification_attempt', {
        p_outbox_id: row.id,
        p_success: false,
        p_error: 'Notification recipient is missing.',
      });
      continue;
    }

    const { data: profile } = await admin
      .from('user_profiles')
      .select('preferred_language')
      .eq('id', row.recipient_user_id)
      .maybeSingle();
    const locale: Locale =
      profile?.preferred_language === 'en' ||
      profile?.preferred_language === 'hi' ||
      profile?.preferred_language === 'or' ||
      profile?.preferred_language === 'bn'
        ? profile.preferred_language
        : 'te';
    const templateEventType =
      row.event_type === 'order_requested' ? 'order_requested_staff' : row.event_type;
    const template = templates[locale][templateEventType] ?? templates[locale].order_requested;

    if (row.channel === 'sms') {
      await admin.rpc('complete_notification_attempt', {
        p_outbox_id: row.id,
        p_success: false,
        p_error: 'SMS provider is not configured.',
      });
      processed++;
      continue;
    }
    if (row.channel === 'whatsapp') {
      await admin.rpc('complete_notification_attempt', {
        p_outbox_id: row.id,
        p_success: false,
        p_error: 'WhatsApp provider is not configured.',
      });
      processed++;
      continue;
    }

    const { data: tokens } = await admin
      .from('device_push_tokens')
      .select('token')
      .eq('shop_id', row.shop_id)
      .eq('user_id', row.recipient_user_id)
      .is('revoked_at', null);

    if (!tokens?.length) {
      await admin.rpc('complete_notification_attempt', {
        p_outbox_id: row.id,
        p_success: false,
        p_error: 'No active push token.',
      });
      processed++;
      continue;
    }

    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          tokens.map((entry) => ({
            to: entry.token,
            title: template.title,
            body: template.body,
            sound: 'default',
            data: {
              eventType: row.event_type,
              entityId: row.payload.orderId ?? row.payload.productId ?? null,
              ...(row.payload.orderId ? { entityTable: 'orders' } : {}),
            },
          })),
        ),
      });
      if (!response.ok) {
        throw new Error(`Expo push returned HTTP ${response.status}.`);
      }
      await admin.rpc('complete_notification_attempt', {
        p_outbox_id: row.id,
        p_success: true,
        p_error: null,
      });
    } catch (error) {
      await admin.rpc('complete_notification_attempt', {
        p_outbox_id: row.id,
        p_success: false,
        p_error: error instanceof Error ? error.message : 'Push delivery failed.',
      });
    }
    processed++;
  }

  return new Response(JSON.stringify({ processed }), {
    headers: { 'Content-Type': 'application/json' },
  });
});

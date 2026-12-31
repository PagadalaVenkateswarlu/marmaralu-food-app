export type NotificationChannel = 'push' | 'sms' | 'whatsapp';
export type NotificationLocale = 'te' | 'en' | 'hi';

export interface NotificationTemplate {
  title: string;
  body: string;
}

export interface NotificationProviderAdapter {
  channel: NotificationChannel;
  send(input: {
    recipient: string;
    template: NotificationTemplate;
  }): Promise<{ delivered: boolean; providerMessageId?: string; error?: string }>;
}

const templates: Record<
  NotificationLocale,
  Record<string, NotificationTemplate>
> = {
  te: {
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
};

export function resolveNotificationTemplate(
  locale: NotificationLocale,
  eventType: string,
): NotificationTemplate {
  return templates[locale][eventType] ?? templates[locale].order_requested;
}

export function createDisabledSmsAdapter(): NotificationProviderAdapter {
  return {
    channel: 'sms',
    async send() {
      return { delivered: false, error: 'SMS provider is not configured.' };
    },
  };
}

export function createDisabledWhatsAppAdapter(): NotificationProviderAdapter {
  return {
    channel: 'whatsapp',
    async send() {
      return { delivered: false, error: 'WhatsApp provider is not configured.' };
    },
  };
}

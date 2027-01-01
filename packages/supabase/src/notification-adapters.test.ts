import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createDisabledSmsAdapter,
  createDisabledWhatsAppAdapter,
  resolveNotificationTemplate,
} from './notification-adapters.ts';

test('notification templates resolve reviewed launch-locale text', () => {
  assert.equal(
    resolveNotificationTemplate('en', 'order_requested_staff').title,
    'New order received',
  );
  assert.equal(
    resolveNotificationTemplate('te', 'order_status_ready').body,
    'మీ ఆర్డర్ తీసుకోవడానికి సిద్ధంగా ఉంది.',
  );
  assert.equal(resolveNotificationTemplate('en', 'payment_received').title, 'Payment recorded');
  assert.equal(resolveNotificationTemplate('hi', 'low_stock').title, 'कम स्टॉक');
  assert.equal(resolveNotificationTemplate('or', 'order_status_ready').title, 'ଅର୍ଡର ପ୍ରସ୍ତୁତ');
  assert.equal(resolveNotificationTemplate('bn', 'order_status_ready').title, 'অর্ডার প্রস্তুত');
});

test('SMS and WhatsApp adapters remain explicit no-op providers', async () => {
  const template = resolveNotificationTemplate('en', 'order_requested');
  const sms = await createDisabledSmsAdapter().send({
    recipient: '+919876543210',
    template,
  });
  const whatsapp = await createDisabledWhatsAppAdapter().send({
    recipient: '+919876543210',
    template,
  });

  assert.equal(sms.delivered, false);
  assert.match(sms.error ?? '', /not configured/u);
  assert.equal(whatsapp.delivered, false);
  assert.match(whatsapp.error ?? '', /not configured/u);
});

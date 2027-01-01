# Notification providers

## Delivery model

Business events insert durable rows in `notification_outbox` in the same
database transaction where possible. The `process-notification-outbox`
Supabase Edge Function claims pending rows, renders reviewed Telugu, English
or Hindi templates, sends through one provider adapter, and records
success or retry/dead-letter state.

Push previews contain only event type and order/product identity; they never
contain amount, phone number or address.

## Order alerts

Order requests create private in-app alerts for the customer and for active
owners/staff authorized to view orders. Staff alerts include the customer
name, phone, optional email, order items, pickup window, total and customer
note. Customer alerts contain only their order identity and lifecycle status.
The initial staff alert is committed after the order items so its summary is
complete.

Customers receive in-app updates when an order is accepted or ready. Push
delivery additionally requires a registered device token and the scheduled
outbox worker. Staff can tap the phone number in an order alert to call the
customer; automated calls are not enabled because no voice provider and
customer call-consent flow are configured.

## Expo push

1. Create an Expo/EAS project and configure native push credentials.
2. Add notification permissions and Android notification channels.
3. Build an actual iOS/Android binary for device token registration.
4. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as Edge secrets.
5. Schedule or invoke `process-notification-outbox` every minute.

The mobile app requests permission, obtains an Expo token and registers/removes
it through authenticated RPCs.

## SMS

Before enabling SMS:

- Choose and approve a provider account.
- Configure API credentials and sender number as Edge secrets.
- Implement signed requests and provider response validation.
- Configure account opt-in settings.
- Test success, invalid number and provider outage behavior.

The current SMS adapter is explicitly disabled and does not send messages.

## WhatsApp

Before enabling WhatsApp:

- Complete business and phone-number verification with an approved provider.
- Submit and receive approval for every notification template.
- Configure provider credentials and phone-number ID as Edge secrets.
- Implement server-side template parameter mapping.
- Verify and process signed webhook payloads separately.
- Configure opt-out and 24-hour conversation rules.

The current WhatsApp adapter is explicitly disabled and does not send messages.

## Retry and dead-letter behavior

The worker uses backoff, maximum attempts and `pending`, `processing`, `sent`
and `failed` states. Repeated provider attempts retain the outbox idempotency
key. Active device tokens are filtered by shop and recipient.

# Testing strategy

## Unit and domain tests

Run:

```sh
corepack pnpm test
```

Critical domain coverage includes schemas, phone/profile validation, canonical
unit conversion, integer-paise estimates, order transitions, report date
boundaries, CSV formula escaping, call states and voice guidance fallback.

## Database integration tests

Run against local/disposable Supabase only:

```sh
corepack pnpm dlx supabase@latest start
corepack pnpm dlx supabase@latest migration up
corepack pnpm test:database
corepack pnpm dlx supabase@latest stop
```

The pgTAP suite covers stock reservation/collection/cancellation, payment
totals, RLS cross-shop/customer isolation, staff/owner permissions, realtime
duplicate delivery, translation retention, voice storage and call authorization.

Never run SQL tests against production. CI starts a disposable local Supabase
stack and applies only checked-in migrations.

## Web acceptance tests

```sh
corepack pnpm test:e2e
```

The default suite verifies public catalogue loading, private order deep-link
authentication fallback and sign-in page availability. Full authenticated owner,
customer and order lifecycle acceptance is opt-in:

```sh
E2E_CUSTOMER_EMAIL=...
E2E_CUSTOMER_PASSWORD=...
E2E_OWNER_EMAIL=...
E2E_OWNER_PASSWORD=...
corepack pnpm test:e2e
```

Use deterministic local/test Supabase users and no OTP bypass. Real SMS delivery
is not assumed. Playwright must use a disposable test database.

Acceptance coverage:

- sign-in and role routing,
- browse and product detail,
- request order and confirmation,
- owner accept/prepare/ready/collect,
- customer tracking,
- private deep-link redirect.

## Mobile tests

Run:

```sh
corepack pnpm --filter @maramaralu/mobile test
```

Mobile tests cover configuration and role/navigation boundaries where practical.
Ordering UI uses the same typed repository/RPC contracts as web.

## Realtime and translation

- Realtime tests use pgTAP and stable payload-key unit tests.
- Translation provider tests are mocks; they verify source retention, target
  routing, numeric/order-ID/date protection and provider failures.
- LiveKit token tests verify JWT participation and terminal call denial.
- Real-time translated audio is not considered verified until a two-device
  manual test passes with real Azure credentials.

## Manual call test

Follow `docs/translated-live-calls-poc.md` with two real devices and no media
recording. Record provider, delay, disconnect/reconnect, original/translated
audio, captions and unsubscribe behavior in the test evidence log.

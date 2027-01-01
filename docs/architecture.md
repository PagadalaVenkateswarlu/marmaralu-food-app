# Maramaralu Business Suite — Architecture

The initial store instance is **Sri Lakshmi Mudi Mill**. Maramaralu Business
Suite is the platform name: publish one shared customer app where customers
select a store, while each owner and staff member uses the web dashboard for
their authorized shops. The pilot default shop UUID is only a selection
fallback, not a multi-business boundary.

## Product surfaces

- **Customer website:** browse products, request orders, select pickup date/time, track order status and communicate with the shop.
- **Customer mobile app:** the same core customer experience on Android and iOS.
- **Owner/staff dashboard:** manage products, stock, orders, customers, payments, expenses, reports and communications. The web dashboard must remain usable in a phone browser.
- **Maramaralu Connect:** multilingual text chat and voice messages; translated one-to-one audio/video calls are a later capability.

## Monorepo layout

```text
apps/
  web/                 Next.js App Router customer site and owner/staff dashboard
  mobile/              Expo + React Native + Expo Router customer app
packages/
  domain/              Shared types, Zod schemas, enums, rules and formatters
  i18n/                Shared locale dictionaries and language metadata
  supabase/            Generated DB types and separated web/native client helpers
supabase/
  migrations/          Versioned schema, policy and database-function changes
docs/
```

Use pnpm workspaces. Keep domain code platform-independent; do not import React, DOM, Node-only or React Native APIs into `packages/domain`.

## System responsibilities and data flow

Supabase PostgreSQL is the single source of truth for products, inventory, customers, orders, payments, expenses and communication records. Both frontends authenticate with Supabase Auth and use the same database policies and secure backend operations. RLS is the authorization boundary for client-accessible records; sensitive state transitions use transactional database functions/RPCs so stock and order changes cannot partially apply.

Customer order requests are created through the shared `create_customer_order` RPC. It derives the customer from the authenticated verified phone, rechecks pickup scheduling and current product rules, calculates integer-paise totals in PostgreSQL, and creates `requested` orders without reserving inventory. Both clients use the same idempotency key when retrying a draft submission.

The web and mobile applications share domain validation and business types. Frontends collect and validate input, then call authorized Supabase operations. Realtime may update views after committed changes, but is not a substitute for authorization or transactional writes. Store uploaded media in Supabase Storage with access policies and narrowly scoped paths.

External provider credentials and privileged database access stay on trusted server-side code, such as Supabase Edge Functions or server-only web handlers. Translation, speech and LiveKit token issuance should pass through provider adapters on the server. Keep original message content and provider/language-tagged translations separately. A future payment integration must verify webhooks server-side and handle retries idempotently.

## Security and data conventions

- Enable and test RLS for every table exposed through Supabase APIs; define access by customer, staff and owner roles.
- Never ship service-role, Azure, LiveKit secret or payment credentials to clients. Commit placeholders only in `.env.example`.
- Validate all untrusted inputs with shared Zod schemas or equivalent server-side validation.
- Use integer paise for money; UTC `timestamptz` for instants; date-only pickup dates and separate pickup windows. Display business-local time in `Asia/Kolkata`.
- Use a canonical stock unit per product and explicit validated conversions.
- Make sensitive order, inventory and payment transitions atomic and idempotent where retries are possible.
- Keep audio/video recording disabled unless a future feature obtains explicit consent and discloses speech-processing providers.

## Deployment targets

- **Web:** deploy `apps/web` to Vercel, with server-only environment variables configured in the deployment environment.
- **Mobile:** build and submit Android/iOS binaries with Expo EAS; configure platform credentials through EAS secrets/credentials rather than source control.
- **Backend:** manage Supabase schema through checked-in migrations; deploy Edge Functions and configure secrets in Supabase. Apply database changes through the project's migration workflow.
- **Real-time calls (later):** use LiveKit for media transport and server-issued credentials; keep provider secrets and token generation off clients.
- **Speech/translation (later):** use Azure AI Translator/Speech through server-side adapters, with provider-specific configuration isolated from the frontends.

## Delivery order

Establish the workspace and shared domain/i18n foundations first. Then implement the core catalog, order, inventory and owner workflows with tested RLS and transactional database operations. Add multilingual chat and voice messages after the core ordering flow is reliable. Treat translated live calls as a separate later release; WhatsApp, push notifications and payment providers are optional integrations.

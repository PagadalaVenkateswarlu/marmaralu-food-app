# Maramaralu Business Suite — Copilot Instructions

## Product and architecture

Build a Telugu-first customer ordering website and Android/iOS app, an owner/staff dashboard usable on desktop and phone browsers, and a later multilingual communications module. The initial store instance is Sri Lakshmi Mudi Mill; Maramaralu Business Suite is the platform name. Use a pnpm monorepo:

- `apps/web`: Next.js App Router and TypeScript for customer and owner/staff experiences.
- `apps/mobile`: Expo, React Native, Expo Router and TypeScript for Android and iOS.
- `packages/domain`: platform-independent domain types, Zod schemas, business rules and formatters.
- `packages/i18n`: shared locale dictionaries and language metadata.
- `packages/supabase`: generated database types and appropriately separated web/native client helpers.
- `supabase/migrations`: checked-in, versioned SQL migrations.

Supabase PostgreSQL is the source of truth. Web and mobile clients must use the same database constraints, policies and secure backend operations; do not duplicate business rules in the frontends. Target Vercel for web hosting and Expo EAS for mobile builds. Treat LiveKit and Azure AI Translator/Speech integrations as later server-mediated features. WhatsApp, push notifications and payment integrations are optional future work.

## Implementation rules

- Use strict TypeScript. Avoid `any`; use `unknown` and validate data at system boundaries.
- Follow installed framework versions and official documentation. Do not invent APIs or upgrade packages blindly; check peer dependency compatibility before adding dependencies.
- Keep components small, typed and accessible. Put reusable business logic in `packages/domain` or focused service modules.
- Validate external input with Zod, including forms, route parameters, Edge Function payloads, webhook payloads and environment variables.
- Provide clear loading, empty, success, error and retry states. Do not leave interactive controls inert.
- Do not use hardcoded demo metrics or fake orders in production screens. Clearly separate seed/demo data from production data.
- Keep business secrets out of browser and mobile bundles. Supabase publishable/anon keys may be client-side only when RLS is correctly configured. Service-role keys, Azure keys, LiveKit API secrets and payment secrets must remain server-side.
- Enable RLS on every table exposed through the Supabase API. Write and test policies for every role and operation; UI visibility is not an authorization boundary.
- Make sensitive state changes (including accepting orders, reserving/releasing stock, collecting orders and posting payments) atomic database operations, preferably transactional Postgres functions/RPCs. Never implement these as sequences of independent browser updates.
- Make retryable operations idempotent, especially payment webhooks, order acceptance, stock movement creation and notifications.
- Store money as integer paise, not floating-point rupees. Format rupees only in the presentation layer.
- Store timestamps as UTC `timestamptz`. Store pickup day as a date and pickup window separately. Display local time using `Asia/Kolkata`; do not rely on the visitor device timezone for business reporting.
- Store inventory in a canonical base unit (for example, grams for weight products and pieces for countable products). Convert pack sizes through explicit, validated conversion factors; never mix kg and grams in stock arithmetic.
- Preserve original user messages when translating. Store translations separately with language and provider metadata; never silently replace the original.
- For translated order communications, render structured quantities, dates, prices and order numbers from trusted database fields. Do not rely on translated prose for commercial amounts.
- Keep audio/video recording off by default. Obtain explicit consent before recording and disclose external speech-processing providers.
- Test business rules, authorization and failure cases, not only happy-path UI snapshots.
- Do not suppress TypeScript, ESLint, SQL or test failures to make a build pass. Report unresolved failures and environment limitations accurately.
- Add concise comments only when they clarify non-obvious intent.
- Update `.env.example`, documentation and tests when adding configuration or a feature. Never put real credentials in examples.

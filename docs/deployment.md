# Production deployment checklist

## Current local state

- Supabase CLI is authenticated and linked to project ref
  `ufddlsojjgjmbpjizbjc` (environment reported by CLI as production).
- Remote migration history currently reports no migrations applied. The complete
  checked-in migration set is pending.
- Vercel CLI is not authenticated in this environment. No Vercel project was
  linked or deployed.
- The workspace build, lint, typecheck and tests pass locally.

Do not apply migrations or deploy customer-facing production until a staging
project, production approval and real environment variables are confirmed.

## Local Supabase

```sh
corepack pnpm dlx supabase@latest start
corepack pnpm dlx supabase@latest migration list
corepack pnpm dlx supabase@latest db reset
corepack pnpm dlx supabase@latest test db supabase/tests
```

Never edit the production database manually. Every schema change is a forward
SQL migration committed to Git.

## Remote migration workflow

List pending migrations:

```sh
corepack pnpm dlx supabase@latest migration list --remote=YOUR_PROJECT_REF
```

Preview:

```sh
corepack pnpm dlx supabase@latest db push --remote=YOUR_PROJECT_REF --password 'YOUR_DB_PASSWORD' --dry-run
```

Apply:

```sh
corepack pnpm dlx supabase@latest db push --remote=YOUR_PROJECT_REF --password 'YOUR_DB_PASSWORD' --yes
```

The GitHub Actions workflow `Supabase migrations` requires the
`SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD`
secrets, plus a GitHub Environment with manual approval for production.

## Vercel setup

```sh
corepack pnpm dlx vercel@latest login
corepack pnpm dlx vercel@latest link
corepack pnpm dlx vercel@latest env add NEXT_PUBLIC_SUPABASE_URL production
corepack pnpm dlx vercel@latest env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY production
corepack pnpm dlx vercel@latest env add NEXT_PUBLIC_DEFAULT_SHOP_ID production
corepack pnpm dlx vercel@latest --prod
```

Set environment-specific values in Vercel Project Settings:

- Production: production Supabase URL/publishable key and production shop UUID.
- Preview: a separate staging Supabase project or preview database. Never reuse
  production customer data.
- Disable real SMS/push/WhatsApp/LiveKit providers in preview unless the preview
  environment is intentionally isolated and provider sandbox credentials exist.

Do not commit a `.env`, service-role key, LiveKit secret or provider key.

## Supabase Auth and domain configuration

In Supabase Auth settings:

- Set Site URL to the production HTTPS web origin.
- Add exact local, Vercel preview and production redirect URLs.
- Configure phone/SMS only with an approved provider.
- Configure email SMTP and recovery redirect URLs.
- OAuth providers, if enabled later, require exact callback URLs.
- CORS is controlled by Supabase allowed origins where required; do not use
  wildcard settings for privileged operations.
- Add and verify required Storage buckets:
  `expense-receipts`, `chat-attachments`, `voice-messages`.
- Keep public buckets off unless a public storefront asset requires one.

## Domain and HTTPS

- Add the Vercel production domain and configure DNS.
- Require HTTPS; redirect `http://` and legacy hostnames to the canonical HTTPS
  host.
- Add Apple Universal Link and Android App Links association files under
  `/.well-known/` using `docs/pwa-deep-links.md`.

## GitHub Actions

Pull requests run lint, typecheck, unit tests and the Next.js production build.
Supabase migrations run only through manual workflow dispatch and explicit
production approval. Vercel may deploy from an approved GitHub integration or
after `vercel login`.

## Rollback

Web:

- Redeploy the last known-good Vercel deployment from the Vercel dashboard or
  CLI; do not manually edit production environment variables during rollback.

Database:

- Prefer a forward-fix migration with transaction-safe SQL.
- Restore only from a verified Supabase backup for a catastrophic failure.
- Never run `supabase db reset --remote`, manual schema edits or destructive
  production SQL. Stop writes and roll forward if a migration is partially
  applied.

# Production deployment checklist

## Deployment status

As of 2027-01-01, the owner reports that a Supabase project exists and the
first web version is deployed to Vercel. This workspace has not independently
verified the live deployment, project settings, environment variables or
remote migration history because no production URL or read-only dashboard
access was provided. The deployment statuses in
[`release-audit-32.md`](./release-audit-32.md) are an older snapshot, not a
current live audit.

Before the next production release, verify the latest successful Vercel
deployment and commit, production domain and environment-variable assignments,
and Supabase's applied migration history. Never expose environment-variable
values or secrets in screenshots or chat. Apply newer migrations only through
the staging-first workflow below and after explicit production approval.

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
secrets, plus GitHub Environments named exactly `staging` and `production`.
Reuse the setup if it is already present; do not create duplicate projects or
secrets. Store the same three secret names separately inside each environment,
with each environment's own project ref and database password. A project-level
secret shared by both runs can accidentally point a staging run at production.
The access token may be reused only if it is authorized for both projects;
prefer least-privilege access. Configure required reviewers/manual approval on
the `production` environment.

Important: the current workflow runs `migration list`, then `db push
--dry-run`, then applies with `--yes` in the same job. Production's environment
approval happens before those commands, not between dry-run and apply. Do not
dispatch it for production until the remote migration ledger has been
reconciled and the exact migration set is known to be safe.

## Vercel setup

1. Import this repository as a Vercel project and set **Root Directory** to
   `apps/web`. Enable **Include source files outside of the Root Directory** so
   the build can read the shared `packages/*` workspace packages.
2. Keep the detected Next.js framework and automatic output directory. Set the
   install command to `corepack pnpm install --frozen-lockfile` and the build
   command to `corepack pnpm exec next build`. Use Node.js 24.x (24.3 or newer)
   and the repository's pnpm 10.34.11 package manager.
3. Reuse the existing Vercel project if it is already connected to this
   repository; normally do not create a second Vercel project for Production.
   Confirm **Root Directory** is `apps/web` and **Include source files outside
   of the Root Directory** is enabled. In that project's **Settings →
   Environment Variables**, assign the required names to Development, Preview
   and Production scopes. Preview values must target a separate staging
   Supabase project; Production values target production. Do not point Preview
   at production customer data.

Required:

| Variable                               | Value                                                         |
| -------------------------------------- | ------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase **Project URL** (HTTPS)                              |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase **Publishable key** beginning with `sb_publishable_` |

Optional first-pilot fallback:

| Variable                      | Value                           |
| ----------------------------- | ------------------------------- |
| `NEXT_PUBLIC_DEFAULT_SHOP_ID` | Public UUID of the initial shop |

These public values are read by the shared client/server setup used by the
sign-in page and authenticated pages; there are no per-page Supabase keys.
Only the publishable key belongs in `NEXT_PUBLIC_*`. Never add a service-role
key, database password, OAuth client secret, SMTP password, or SMS-provider
secret to the Vercel web project.

Then connect the production domain, deploy to Preview first, verify sign-in,
sign-up, callback and protected pages, and only then promote a production
deployment:

```sh
corepack pnpm dlx vercel@latest login
# Run from the monorepo root, then select this repository's web project.
corepack pnpm dlx vercel@latest link
corepack pnpm dlx vercel@latest env add NEXT_PUBLIC_SUPABASE_URL production
corepack pnpm dlx vercel@latest env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY production
corepack pnpm dlx vercel@latest --prod
```

Repeat `env add` for Preview and Development with the appropriate project
values, or enter values in the dashboard. Add `NEXT_PUBLIC_DEFAULT_SHOP_ID`
only if a first-pilot fallback is desired; it is not required now that
customers select a store.
Redeploy after changing environment variables because Next.js public values
are embedded at build time.

Do not commit a `.env`, service-role key, LiveKit secret or provider key.

## Supabase Auth and domain configuration

In Supabase Auth settings:

- Set Site URL to the production HTTPS web origin.
- Add the exact local, Vercel Preview, production and custom-domain redirect
  URLs used by the app, including `/auth/callback`. The app also uses
  `/auth/callback?next=/auth/update-password` for password recovery; the
  callback validates `next` as a local path before redirecting.
- Configure phone/SMS only with an approved provider.
- Configure email SMTP and recovery redirect URLs.
- Google, Facebook and X OAuth require provider credentials in Supabase Auth,
  the Supabase project's `/auth/v1/callback` registered with each provider,
  and the app's `/auth/callback` allowlisted for post-login redirects. Never
  put provider secrets in `NEXT_PUBLIC_*` variables.
- CORS is controlled by Supabase allowed origins where required; do not use
  wildcard settings for privileged operations.
- Add and verify required Storage buckets:
  `expense-receipts`, `chat-attachments`, `voice-messages`.
- Keep public buckets off unless a public storefront asset requires one.

For this app's real sign-in/sign-up flow:

1. In **Authentication → Sign In / Providers**, enable Phone and configure a
   production SMS provider and OTP template. Customer sign-in creates or
   verifies a Supabase phone account; test real delivery and rate limits with
   a staging project before launch.
2. Enable Email and Password. Configure a verified SMTP sender and confirmation
   and password-recovery templates so their links return to
   `https://YOUR_DOMAIN/auth/callback`. The recovery link then continues to
   `/auth/update-password`.
3. If enabling Google, Facebook or X, create OAuth credentials with that
   provider. Register
   `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback` as the provider's
   redirect URI; put the client ID/secret in Supabase Auth's provider settings.
   Add the app's production and preview `/auth/callback` URLs to Supabase's
   redirect allowlist.
4. Customer profiles must verify their phone during onboarding. Public email
   or social sign-up creates only an ordinary account: it does **not** grant
   staff/owner access. Assign staff membership and permissions using a trusted
   owner/admin workflow after migrations are applied.
5. Apply and verify the checked-in Supabase migrations in a staging project
   first. Store selection uses the public store directory; the optional
   default shop UUID is only a pilot fallback. RLS and database
   membership/permissions protect every signed-in page; frontend visibility
   is not authorization. Follow
   [`multi-tenant-onboarding.md`](./multi-tenant-onboarding.md) for owner
   approval, staff invitations and the shared customer app release.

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

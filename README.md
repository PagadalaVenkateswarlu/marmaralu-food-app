# Maramaralu Business Suite

Telugu-first customer ordering website and Android/iOS app, with owner/staff
workspaces for catalogue, inventory, order fulfilment, payments, customers and
reports. The initial shop is **Sri Lakshmi Mudi Mill**.

## Requirements

- Node.js `22.13+` or `24.3+` (or `26+`), matching the Expo SDK-supported Node release lines.
- Corepack, included with supported Node distributions.
- pnpm `10.34.11`, pinned in the root `package.json`.

## Install

```sh
corepack pnpm install
```

Corepack reads the pinned pnpm version from the root `package.json`. Alternatively, run `corepack pnpm install:workspace`. The install command is provided by pnpm itself; it is not shadowed by a custom `install` lifecycle script.

## Run locally

Start the local Supabase stack and load the local-only sample shop, catalogue,
prices and inventory. `db reset` replaces the local database contents.

```sh
corepack pnpm dlx supabase@latest start
corepack pnpm dlx supabase@latest db reset

# Customer website and owner/staff workspaces
corepack pnpm dev:web

# Expo app
corepack pnpm dev:mobile
```

For local apps, copy `apps/web/.env.example` to `apps/web/.env.local` and
`apps/mobile/.env.example` to `apps/mobile/.env.local`. Set the public Supabase
URL to `http://127.0.0.1:54321`, copy the local `PUBLISHABLE_KEY` from
`corepack pnpm dlx supabase@latest status -o env`, and use the local seed shop
UUID `11111111-1111-4111-8111-111111111111` for the relevant
`*_DEFAULT_SHOP_ID`. The seed file is for local development only and is not a
production catalogue. Never commit `.env.local` or privileged credentials.

The web and mobile clients validate configuration at startup. Production
credentials must be configured separately in the hosting/build environments;
the default shop UUID is optional and only provides a first-pilot fallback.
Do not copy local Supabase values into production.
Multi-business staging migrations, owner approval, staff invitation, per-shop
configuration and the shared app release checklist are documented in
[`docs/multi-tenant-onboarding.md`](docs/multi-tenant-onboarding.md).
The homepage's editorial serving photos are illustrative, not product or
packaging photos; see their license and attribution at
`apps/web/public/images/storefront/ATTRIBUTION.txt`. Add shop-approved product
photos to the production catalogue before launch.

## Quality checks

```sh
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm format:check
```

The repository includes core customer and owner/staff workflows, database
migrations and authorization tests. Passing local checks does not make the
system production-ready by itself: real Auth/Storage/provider configuration,
store identities/signing, staging migration rehearsal, backups/restore testing,
and authenticated end-to-end testing are still required. See the
[release audit](docs/release-audit-32.md) and
[deployment checklist](docs/deployment.md) before any production rollout.

## Workspace map

- `apps/web`: Next.js App Router customer website and responsive owner/staff dashboard.
- `apps/mobile`: Expo, React Native and Expo Router app for Android and iOS.
- `packages/domain`: shared platform-independent domain package.
- `packages/i18n`: shared locale package.
- `packages/supabase`: shared Supabase package boundary.
- `supabase/migrations`: checked-in schema, RLS and database migrations.
- `supabase/seeds/dev_seed.sql`: local-only sample shop and catalogue data.
- `docs`: product architecture and project instructions.

Supabase/PostgreSQL remains the single source of truth. Implement shared business rules and secure state transitions in database policies/functions or trusted server-side code, not as duplicated frontend logic.

See [Supabase integration](docs/supabase-integration.md) for client setup,
environment variables, repository boundaries and generated database types.

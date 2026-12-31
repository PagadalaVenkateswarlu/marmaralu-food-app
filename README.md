# Maramaralu Business Suite

Monorepo foundation for the Telugu-first customer ordering website and mobile app, owner/staff dashboard, and future communications features.

Initial store configured for the starter screens: **Sri Lakshmi Mudi Mill**.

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

```sh
# Customer website and owner dashboard starter
corepack pnpm dev:web

# Expo app (choose a platform in Expo CLI, or add --android / --ios)
corepack pnpm dev:mobile
```

The starter screens do not create Supabase clients until a feature uses them.
Client initialization validates the required public variables and fails with a
descriptive error if they are missing or invalid. Copy `apps/web/.env.example`
or `apps/mobile/.env.example` to the corresponding `.env.local` and replace
the placeholders with values from the Supabase project's Connect dialog before
using an authenticated feature. Do not commit real credentials.

## Quality checks

```sh
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm format:check
```

The starter screens do not yet implement production business workflows. The
root test script runs the shared domain, i18n, Supabase helper and web component
tests.

## Workspace map

- `apps/web`: Next.js App Router customer website and responsive owner/staff dashboard.
- `apps/mobile`: Expo, React Native and Expo Router app for Android and iOS.
- `packages/domain`: shared platform-independent domain package.
- `packages/i18n`: shared locale package.
- `packages/supabase`: shared Supabase package boundary.
- `supabase/migrations`: checked-in schema, RLS and future database migrations.
- `docs`: product architecture and project instructions.

Supabase/PostgreSQL remains the single source of truth. Implement shared business rules and secure state transitions in database policies/functions or trusted server-side code, not as duplicated frontend logic.

See [Supabase integration](docs/supabase-integration.md) for client setup,
environment variables, repository boundaries and generated database types.

# Supabase migrations

Add every database change as a versioned SQL migration. The initial schema is
`20261231090000_initial_schema.sql`; role grants and RLS policies are in
`20261231093700_rls_policies.sql`.

The initial schema enables RLS with no policies. The policy migration adds
least-privilege table grants and role-specific policies. Review
`docs/rls-permissions.md` for the table/action matrix and required negative
authorization tests. Do not treat policy documentation as executed test
results.

`supabase/config.jsonc` is initialized. The CLI is run ephemerally with
`corepack pnpm dlx supabase@latest`. Start Docker Desktop before validating
migrations against the local stack:

```sh
corepack pnpm dlx supabase@latest start
corepack pnpm dlx supabase@latest db reset
corepack pnpm dlx supabase@latest db lint --schema public --fail-on warning
```

Run the order transition and stock lifecycle tests independently with:

```sh
corepack pnpm dlx supabase@latest test db supabase/tests/order_state_machine.sql
```

`db reset` applies checked-in migrations to the local database. Exercise the
customer, staff, owner and cross-shop negative cases in
`docs/rls-permissions.md` using authenticated test clients; do not use
`service_role` for authorization assertions. Do not run `db reset` against
production.

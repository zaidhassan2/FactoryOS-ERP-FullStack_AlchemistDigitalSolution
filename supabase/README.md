# FactoryOS Database (PostgreSQL / Supabase)

This folder contains the production PostgreSQL schema and demo seed for FactoryOS. The backend server in [`../backend`](../backend) is the only service that connects to the database; browsers never talk to Supabase/PostgREST directly.

## Files

- `schema.sql` — all 17 domain/auth/support tables, constraints, indexes, `updated_at` triggers, immutable stock/audit triggers, and deny-all Row Level Security. It is idempotent and can be re-run safely.
- `seed.sql` — generated demo dataset (15 active accounts, departments, lines, SKUs, inventory, production orders, work logs, QC inspections, material requests, line issues, attendance, audit history). Passwords are stored only as bcrypt hashes.

## Apply in Supabase

1. Open your Supabase project's **SQL Editor**.
2. Paste and run the contents of `schema.sql` first, or run it with `psql`:

   ```bash
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/schema.sql
   ```

3. Paste and run `seed.sql` second, or:

   ```bash
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/seed.sql
   ```

`schema.sql` is safe to run again. `seed.sql` starts with a `TRUNCATE` of the demo tables inside a transaction, so re-running it resets the demo dataset and removes any non-seeded records in those tables. Only run `seed.sql` on development, staging, or a fresh demo database — never on production data.

The checked-in `seed.sql` was generated for the local demo accounts documented in [`../docs/DEMO_ACCOUNTS.md`](../docs/DEMO_ACCOUNTS.md). **Rotate the demo credentials before any production or shared deployment.** Either generate a new seed with a strong secret (below) or change passwords after loading; do not use the demo password for production accounts.

## Regenerating the seed

`seed.sql` contains bcrypt hashes only, never plaintext passwords. The generator reads `SEED_DEMO_PASSWORD` from the environment, hashes the password with bcryptjs (cost 12) for each account, and writes `supabase/seed.sql`:

```bash
cd backend
npm install
SEED_DEMO_PASSWORD='choose-a-long-unique-seed-password' npm run generate:seed
```

Requirements for `SEED_DEMO_PASSWORD`: at least 10 characters and non-empty. Use a secret manager or a temporary shell variable in deployment automation; never commit a real password or `.env` file.

## Security model

- **Row Level Security** is enabled with **no policies** on every table (deny-all for `anon` and `authenticated`). The schema also revokes privileges from Supabase's `anon` and `authenticated` roles when they exist.
- The backend connects directly with a trusted PostgreSQL role through the server-only `DATABASE_URL` environment variable. Use a Supabase connection string/pooler URL appropriate for the backend host (see [`../backend/README.md`](../backend/README.md)).
- Never expose `DATABASE_URL`, Supabase service-role keys, or direct database credentials to the frontend or any `NEXT_PUBLIC_*` variable. The Next.js app only proxies `/api/*` to the backend.
- `stock_movements` and `audit_logs` are protected by database triggers that reject `UPDATE` and `DELETE`; treat them as append-only/immutable ledgers.
- A clearly marked **DEV ONLY** commented block at the top of `schema.sql` drops all FactoryOS objects. Do not run it against production.

## Local PostgreSQL (optional)

If you do not use Supabase locally, point `DATABASE_URL` at any PostgreSQL 14+ database with `pgcrypto` available and apply the same two files in order:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/schema.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/seed.sql
```

Set `DATABASE_SSL=false` for a plain local PostgreSQL server or `DATABASE_SSL=true` when the provider requires SSL (for example Supabase-hosted connections).

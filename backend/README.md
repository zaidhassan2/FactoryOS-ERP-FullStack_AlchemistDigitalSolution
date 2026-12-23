# FactoryOS Backend

Real Express + TypeScript API backed by PostgreSQL. This replaces the frontend mock adapter and is deployed separately from the Next.js frontend.

## Requirements

- Node.js 20+
- PostgreSQL 14+ database with the schema applied (`supabase/schema.sql`, then optionally `supabase/seed.sql`)

## Local setup

```bash
cd backend
cp .env.example .env
# edit .env with your local DATABASE_URL and a strong CSRF_SECRET
npm install
npm run dev
```

The server listens on `PORT` (default `4000`) and exposes routes directly at the root, such as `/auth/login` and `/production-orders`. The frontend's Next.js rewrite proxies `/api/:path*` to `${BACKEND_URL}/:path*`.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | yes | Server-only PostgreSQL connection string (direct or pooled). Never expose to browsers. |
| `DATABASE_SSL` | no | Set `true` when the database requires TLS; `sslmode=require` in `DATABASE_URL` also enables SSL. |
| `DATABASE_POOL_MAX` | no | Max pg pool connections per server instance (default `5`). |
| `PORT` | no | HTTP port for local/server runs (default `4000`). Vercel manages its own port. |
| `FRONTEND_ORIGIN` | yes in production | Comma-separated allowed browser origins for CORS, e.g. `https://app.example.com,http://localhost:3000`. Requests from other origins get `403`. |
| `CSRF_SECRET` | yes in production | Strong random secret used to sign pre-login CSRF tokens. If unset, a process-random fallback is used (tokens do not survive restarts/instances). |
| `PLANT_TIME_ZONE` | no | Plant timezone for date-only logic (default `Asia/Karachi`). |
| `SEED_DEMO_PASSWORD` | only for seed generation | Read by `npm run generate:seed`; never needed at runtime and should not be set in production. |

See `.env.example` for placeholder values. `.env` and `.env.*` are ignored by git; only `.env.example` belongs in the repository.

## Scripts

```bash
npm run dev             # tsx watch src/server.ts
npm run build           # compile to dist/ with strict TypeScript
npm start               # run dist/src/server.js
npm run typecheck       # tsc --noEmit
npm run generate:seed   # regenerate ../supabase/seed.sql from SEED_DEMO_PASSWORD
npm run lint            # eslint (typescript-eslint recommended)
npm run format          # prettier --write src/scripts/api
```

## Verification scripts

Both scripts require a running backend (`npm run dev`) and a seeded database:

```bash
# Full lifecycle + auth/RBAC/error-envelope smoke test (42 checks)
BASE_URL=http://localhost:4000 DEMO_PASSWORD='...' npx tsx scripts/smoke.ts

# Route x role authorization matrix (283 checks)
BASE_URL=http://localhost:4000 DEMO_PASSWORD='...' npx tsx scripts/rbac-matrix.ts
```

`DEMO_PASSWORD` is the seeded demo password (see `docs/DEMO_ACCOUNTS.md`). The smoke test mutates data (creates an order, submits output, changes and restores a worker password, creates/deactivates a temp user), so re-run `supabase/seed.sql` afterwards for a clean slate. `GET /health` returns `{ "status": "ok", "db": "up" }` or `503 { "status": "degraded" }`.

## Deploying to Vercel

Deploy the backend as its own Vercel project with root directory `backend`.

- `vercel.json` rewrites every path to `api/index.ts`, which exports the Express app.
- Build command: `npm run build`; Vercel detects the Node.js runtime and `api/index.ts` serverless entrypoint.
- Set the production environment variables in the Vercel dashboard: `DATABASE_URL`, `DATABASE_SSL=true` (if required), `FRONTEND_ORIGIN` (your exact frontend origin), `CSRF_SECRET`, and optionally `PLANT_TIME_ZONE`/`DATABASE_POOL_MAX`.
- Use a Supabase pooled/transaction connection string where appropriate for serverless. Keep the database URL and any Supabase service keys server-side only.
- Set the frontend project's server-only `BACKEND_URL` to this project's URL and `NEXT_PUBLIC_USE_MOCKS=false`.

## Authentication and security behavior

- **Session cookie**: `factoryos_session=<random 32-byte token>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800` (8 hours). Only a SHA-256 token hash is stored in `sessions`; raw session tokens are never stored in the database.
- **CSRF**: `GET /auth/csrf` and `GET /auth/session` return a token. Every `POST`/`PUT`/`PATCH`/`DELETE` must send it in `X-CSRF-Token` (including logout and password change); missing/invalid tokens return `403 CSRF_INVALID`. Pre-login tokens are HMAC-signed; authenticated tokens are per-session. The frontend keeps tokens in memory only and retries once after `CSRF_INVALID`.
- **Login throttling**: after 5 failed attempts for the same normalized email within 15 minutes, login returns `429 RATE_LIMITED` with `Too many attempts. Try again in a few minutes.` Failed attempts are recorded in `login_attempts` and surfaced in `GET /admin/summary`.
- **Forced password change**: admin-created and password-reset accounts have `must_change_password=true`. While true, `/auth/session`, `/auth/csrf`, `/auth/logout`, and `/auth/change-password` remain usable, but every business endpoint returns `403 FORBIDDEN` until the password is changed. The frontend routes the user to `/account?force=1`.
- **Password storage**: bcryptjs cost 12. Passwords, hashes, and raw session tokens are never returned by user/admin APIs, never written to audit details, and never logged. Admin-created/reset temporary passwords are returned once in the creation/reset response only.
- **Database access**: all SQL is parameterized. Every business request runs in a `SERIALIZABLE` transaction (with retry on serialization failure) and persists changed rows atomically. The schema has deny-all RLS with no policies; only the backend's `DATABASE_URL` role reads/writes data.
- **CORS**: only `FRONTEND_ORIGIN` origins are allowed, with credentials and `X-CSRF-Token`; disallowed origins receive `403`. `OPTIONS` preflight returns `204`.
- **No mock/dev endpoints**: `/dev/*` mock controls are frontend-development-only and are not present in this backend. Production requires `NEXT_PUBLIC_USE_MOCKS=false`.

## Database schema and demo data

Apply [`../supabase/schema.sql`](../supabase/schema.sql), then [`../supabase/seed.sql`](../supabase/seed.sql). See [`../supabase/README.md`](../supabase/README.md) for SQL Editor steps, seed regeneration, RLS notes, and the warning to rotate demo credentials before production.

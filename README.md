# FactoryOS

FactoryOS is a role-based factory operations app with a Next.js frontend in [`frontend/`](frontend/), an Express/TypeScript API in [`backend/`](backend/), and a PostgreSQL/Supabase schema in [`supabase/`](supabase/).

## Architecture

- **`frontend/`** — Next.js App Router UI. All API calls go to the same-origin `/api/*` proxy, which rewrites to the server-only `BACKEND_URL`. The browser never connects to PostgreSQL or Supabase directly.
- **`backend/`** — real Express API deployed separately on Vercel (root directory `backend`). Handles auth sessions, CSRF, login rate limiting, role scoping, validation, audit logging, and all business rules against `DATABASE_URL`.
- **`supabase/`** — production PostgreSQL schema (`schema.sql`) and generated demo seed (`seed.sql`). Every table has deny-all Row Level Security with no policies; only the backend database role accesses data.

## Run locally (real backend)

### 1. Database

Apply the schema and demo seed to PostgreSQL or Supabase in this order:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/schema.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/seed.sql
```

Or paste each file into the Supabase SQL Editor (`schema.sql` first, then `seed.sql`). See [`supabase/README.md`](supabase/README.md) for setup, seed regeneration, security notes, and the warning to rotate demo credentials before production.

### 2. Backend

```bash
cd backend
cp .env.example .env
# set DATABASE_URL, DATABASE_SSL, FRONTEND_ORIGIN=http://localhost:3000, and a strong CSRF_SECRET
npm install
npm run dev
```

The backend listens on `http://localhost:4000` by default. See [`backend/README.md`](backend/README.md) for environment variables, Vercel deployment, and security behavior.

### 3. Frontend

In a second terminal:

```bash
cd frontend
cp .env.example .env.local
# defaults: BACKEND_URL=http://localhost:4000 and NEXT_PUBLIC_USE_MOCKS=false
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Sign in with an account from [`docs/DEMO_ACCOUNTS.md`](docs/DEMO_ACCOUNTS.md).

To run only the UI against the development-only mock adapter, set `NEXT_PUBLIC_USE_MOCKS=true` in `frontend/.env.local` during `npm run dev`. Mock mode is rejected in production builds and must not be used with the real backend.

## Demo login

The checked-in demo seed contains these 15 active accounts. All use the shared demo password below. **Rotate all demo credentials before any production or shared deployment.**

| Role | Name | Work email | Demo password |
| --- | --- | --- | --- |
| Admin / CEO | Ayesha Siddiqui | `ceo@factoryos.pk` | `FactoryOS#2026` |
| Plant Manager | Tariq Mahmood | `plant.manager@factoryos.pk` | `FactoryOS#2026` |
| Department Head | Fatima Noor | `fabrication.head@factoryos.pk` | `FactoryOS#2026` |
| Department Head | Bilal Ahmed | `assembly.head@factoryos.pk` | `FactoryOS#2026` |
| Line Supervisor | Imran Qureshi | `supervisor.fab@factoryos.pk` | `FactoryOS#2026` |
| Line Supervisor | Sana Javed | `supervisor.asm@factoryos.pk` | `FactoryOS#2026` |
| QC Inspector | Nadia Hussain | `qc.inspector@factoryos.pk` | `FactoryOS#2026` |
| Inventory Manager | Usman Ali | `inventory.manager@factoryos.pk` | `FactoryOS#2026` |
| Worker | Rashid Mehmood | `worker.fab1@factoryos.pk` | `FactoryOS#2026` |
| Worker | Hassan Raza | `worker.fab2@factoryos.pk` | `FactoryOS#2026` |
| Worker | Zainab Iqbal | `worker.asm1@factoryos.pk` | `FactoryOS#2026` |
| Worker | Ali Hamza | `worker.asm2@factoryos.pk` | `FactoryOS#2026` |
| Worker | Mariam Shah | `worker.pkg1@factoryos.pk` | `FactoryOS#2026` |
| Worker | Danish Karim | `worker.pkg2@factoryos.pk` | `FactoryOS#2026` |
| Worker | Sohail Abbas | `worker.pkg3@factoryos.pk` | `FactoryOS#2026` |

Production accounts must use separately generated credentials supplied through the deployment's secret mechanism; production seed passwords are never committed. Admin-created and password-reset accounts receive a one-time temporary password that must be changed at first sign-in. The complete account reference is in [`docs/DEMO_ACCOUNTS.md`](docs/DEMO_ACCOUNTS.md).

## Screenshots and documentation

Screenshots are placeholders in this pass (no real images added). Capture the checklist in [`docs/DEMO_ACCOUNTS.md`](docs/DEMO_ACCOUNTS.md) / [`docs/FRONTEND_HANDOFF.md`](docs/FRONTEND_HANDOFF.md):

- `![Worker dashboard placeholder](docs/screenshots/worker-dashboard.png)` — _replace path with final screenshot_
- `![QC or Inventory placeholder](docs/screenshots/qc-inventory.png)` — _replace path with final screenshot_
- `![Department Head or Plant Manager placeholder](docs/screenshots/department-plant.png)` — _replace path with final screenshot_
- `![CEO/Admin placeholder](docs/screenshots/admin.png)` — _replace path with final screenshot_

Documentation:

- [`backend/README.md`](backend/README.md) — local setup, environment variables, Vercel deployment, auth/security behavior.
- [`supabase/README.md`](supabase/README.md) — apply schema/seed, regenerate seed, RLS and credential-rotation warnings.
- [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) — frontend/backend endpoint contract, shapes, validation, error codes.
- [`docs/DEMO_ACCOUNTS.md`](docs/DEMO_ACCOUNTS.md) — all 15 seeded accounts, demo password, production warning.
- [`docs/FRONTEND_HANDOFF.md`](docs/FRONTEND_HANDOFF.md) — route × role matrix, page/endpoint inventory, proxy/cookie/CSRF design, verification checklist.
- [`docs/IMAGE_SLOTS.md`](docs/IMAGE_SLOTS.md) — image-slot file names, locations, and aspect ratios.

## Environment

Frontend variables (see [`frontend/.env.example`](frontend/.env.example)):

- `BACKEND_URL` — server-only origin of the backend API (for example `http://localhost:4000` or `https://api.example.com`). Used by the Next.js `/api/*` proxy and middleware session checks. Required for production builds when mocks are disabled.
- `NEXT_PUBLIC_USE_MOCKS` — `false` for real backend integration (the default in `.env.example`); `true` only for frontend-only development mock mode.

Never put backend secrets, `DATABASE_URL`, Supabase service keys, or CSRF secrets in `NEXT_PUBLIC_*` variables or any client bundle. The frontend does not connect to Supabase directly.

## Build for production

Frontend:

```bash
cd frontend
BACKEND_URL=https://api.example.com NEXT_PUBLIC_USE_MOCKS=false npm run build
npm start
```

Backend: deploy [`backend/`](backend/) as a separate Vercel project (root directory `backend`) with `DATABASE_URL`, `FRONTEND_ORIGIN`, and `CSRF_SECRET` configured in the project environment.

## Optional custom 3D model

Place a GLB file at `frontend/public/models/factory.glb` to override the procedural isometric factory scene.

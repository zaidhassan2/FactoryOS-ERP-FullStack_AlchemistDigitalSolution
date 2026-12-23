# FactoryOS

The Next.js frontend lives inside the `frontend/` folder.

## Run locally

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Frontend

Role-based factory operations app: public landing, login/account, production orders, line supervisor, worker, QC inspector, inventory manager, department head, plant manager, and admin/CEO areas (`/admin`, `/admin/users`, `/admin/organization`, `/admin/audit`). The UI uses the cream/glass/black-pill design system, shared DataTable/Tabs/FilterBar/Modal/Drawer/ConfirmDialog components, URL-persisted list filters, lazy charts/landing 3D/print views, accessible dialogs/tables/forms/reduced-motion support, and no real images (approved `ImageSlot` placeholders only).

### Live URL

_Add the deployed frontend URL here (placeholder — not deployed in this pass)._ Example: `https://factoryos.example.com`

### Demo login

- **Local mock mode:** use any active seeded account from [`docs/DEMO_ACCOUNTS.md`](docs/DEMO_ACCOUNTS.md). All 15 seeded accounts (including 7 workers) are active and use the demo password `FactoryOS#2026`.
- **Production:** credentials are issued separately by the deployment and are **never committed**; admin-created/reset accounts receive a one-time temporary password that must be changed at first sign-in. Replace this placeholder with the approved production demo login if one is provisioned: `TBD`.
- Development-only login page disclosure shows one active account per role when `NEXT_PUBLIC_USE_MOCKS=true`; it is hidden in production.

### Screenshots

Screenshots are placeholders in this pass (no real images added). Capture the checklist in [`docs/DEMO_ACCOUNTS.md`](docs/DEMO_ACCOUNTS.md) / [`docs/FRONTEND_HANDOFF.md`](docs/FRONTEND_HANDOFF.md): Worker, QC/Inventory, Department Head/Plant Manager, and CEO/Admin (4+ images), plus an optional 360px mobile shot.

- `![Worker dashboard placeholder](docs/screenshots/worker-dashboard.png)` — _replace path with final screenshot_
- `![QC or Inventory placeholder](docs/screenshots/qc-inventory.png)` — _replace path with final screenshot_
- `![Department Head or Plant Manager placeholder](docs/screenshots/department-plant.png)` — _replace path with final screenshot_
- `![CEO/Admin placeholder](docs/screenshots/admin.png)` — _replace path with final screenshot_

### Frontend documentation

- [`docs/FRONTEND_HANDOFF.md`](docs/FRONTEND_HANDOFF.md) — route × role matrix, page/endpoint inventory, backend rules checklist, env/proxy/cookie/CSRF contracts, verification commands, route sizes, known gaps, screenshot checklist.
- [`docs/DEMO_ACCOUNTS.md`](docs/DEMO_ACCOUNTS.md) — all 15 seeded accounts, demo password, production password warning, screenshot checklist.
- [`docs/IMAGE_SLOTS.md`](docs/IMAGE_SLOTS.md) — every image slot with exact drop-in PNG file name, location, aspect ratio, and instructions.
- [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) — frontend-to-backend contract.
- [`PROGRESS.md`](PROGRESS.md) — phase-by-phase implementation log.

## Environment

Only two variables are used by the frontend (see [`frontend/.env.example`](frontend/.env.example)):

- `BACKEND_URL` — server-only origin of the backend API (e.g. `https://api.example.com`). Used for the same-origin `/api/*` proxy and middleware session checks. Required for production builds when mocks are disabled.
- `NEXT_PUBLIC_USE_MOCKS` — set to `true` to use the stateful mock adapter in local development. Mock mode is ignored in production builds, and a production build with mocks enabled fails at build time. Development mock state is stored in browser `localStorage`; the mock session cookie (`factoryos_mock_session`) is development-only and absent from production `.next/static`.

Never put secrets in `NEXT_PUBLIC_*` variables. The real session cookie is first-party through the `/api` proxy; the backend still enforces strict CORS for the frontend origin and keeps `SameSite=Lax`, `HttpOnly`, `Secure`. CSRF tokens stay in memory and are sent as `X-CSRF-Token` on mutations with one retry on `CSRF_INVALID`. See `docs/FRONTEND_HANDOFF.md` for the full auth/cookie/CSRF proxy design.

## Build for production

```bash
cd frontend
BACKEND_URL=https://api.example.com npm run build
npm start
```

## Optional custom 3D model

Place a GLB file at `frontend/public/models/factory.glb` to override the procedural isometric factory scene.

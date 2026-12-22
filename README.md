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

## Environment

Only two variables are used by the frontend (see `frontend/.env.example`):

- `BACKEND_URL` — server-only origin of the backend API (e.g. `https://api.example.com`). Used for the same-origin `/api/*` proxy and middleware session checks. Required for production builds when mocks are disabled.
- `NEXT_PUBLIC_USE_MOCKS` — set to `true` to use the stateful mock adapter in local development. Mock mode is ignored in production builds, and a production build with mocks enabled fails at build time.

Never put secrets in `NEXT_PUBLIC_*` variables. The session cookie is first-party through the `/api` proxy; the backend still enforces strict CORS for the frontend origin and keeps `SameSite=Lax`, `HttpOnly`, `Secure`.

## Build for production

```bash
cd frontend
BACKEND_URL=https://api.example.com npm run build
npm start
```

## Optional custom 3D model

Place a GLB file at `frontend/public/models/factory.glb` to override the procedural isometric factory scene.

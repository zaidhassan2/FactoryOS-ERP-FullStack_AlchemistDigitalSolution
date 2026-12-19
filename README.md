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

Only two public variables are used by the frontend (see `frontend/.env.example`):

- `NEXT_PUBLIC_API_URL` — base URL of the backend API (default `http://localhost:4000`).
- `NEXT_PUBLIC_USE_MOCKS` — set to `true` to use the stateful mock adapter in local development. Mock mode is ignored in production builds, and a production build with mocks enabled fails at build time.

Never put secrets in `NEXT_PUBLIC_*` variables.

## Build for production

```bash
cd frontend
npm run build
npm start
```

## Optional custom 3D model

Place a GLB file at `frontend/public/models/factory.glb` to override the procedural isometric factory scene.

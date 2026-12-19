# FactoryOS

The Next.js frontend lives inside the `front end/` folder.

## Run locally

```bash
cd "front end"
npm install --legacy-peer-deps
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Build for production

```bash
cd "front end"
npm run build
npm start
```

## Optional custom 3D model

Place a GLB file at `front end/public/models/factory.glb` to override the procedural isometric factory scene.

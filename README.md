# NAZAR (`eyewear-platform`) Blueprint

## System Overview
NAZAR is a Next.js App Router + TypeScript eyewear platform focused on millimeter-accurate temple-arm size matching (`A □ DBL - T`), PostgreSQL catalog persistence via Drizzle ORM, and client-side fit-profile state via Zustand. Server routes query PostgreSQL when `DATABASE_URL` is configured and fall back to the typed seed catalog when `DATABASE_URL` is unset, while optical scoring and ranking run identically on both server API endpoints and client catalog views.

## Local Interface & Invariants
- `[package.json:name]` / `[package.json:scripts]`: Private package `eyewear-platform` v`0.1.0` exposing `dev` (`next dev --turbopack`), `build` (`next build`), `start` (`next start`), `typecheck` (`tsc --noEmit`), `test` (`bun test`), `db:generate` (`drizzle-kit generate`), `db:push` (`drizzle-kit push`), `db:seed` (`bun run src/lib/db/seed.ts`), and `setup:mediapipe`.
- `[drizzle.config.ts:default]`: Configures Drizzle Kit with `schema: "./src/lib/db/schema.ts"`, `out: "./drizzle"`, `dialect: "postgresql"`, and `dbCredentials.url` defaulting to `process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/eyewear"`.
- `[next.config.ts:nextConfig]`: Sets `images.unoptimized = true`.
- `[postcss.config.mjs:config]`: Enables `"@tailwindcss/postcss": {}`.

## Subdirectories & System Boundaries
- `src`: [./src/README.md](./src/README.md) — Full source tree index grouping App Router, UI components, domain libraries, and stores.
  - `src/app`: [./src/app/README.md](./src/app/README.md) — Root shell (`RootLayout`), landing page (`/`), `/catalog`, `/frames/[slug]`, `/scan`, `/admin`, and `POST /api/frames/match`.
  - `src/components`: [./src/components/README.md](./src/components/README.md) — Client catalog grid, millimeter comparison view, SVG frame silhouettes, `/scan` analyzer (`./src/components/scan/README.md`), 1:1 Virtual Try-On (`./src/components/try-on/README.md`), and temple-arm parser UI.
  - `src/lib`: [./src/lib/README.md](./src/lib/README.md) — PostgreSQL persistence (`./src/lib/db/README.md`), optical parsing/fit-scoring/face-shape geometry (`./src/lib/optical/README.md`), and MediaPipe vision/pose gates (`./src/lib/vision/README.md`).
  - `src/stores`: [./src/stores/README.md](./src/stores/README.md) — Browser-persisted Zustand store (`useFitProfileStore`) synchronized with optical parser validation and face-shape results.

## Global Invariants
- `[src/lib/optical/parser.ts:OPTICAL_BOUNDS]`: Temple-arm triplets must satisfy integer bounds `lensWidth` `38..65`, `bridgeWidth` `12..26`, and `templeLength` `120..160` mm before entering `useFitProfileStore` or `POST /api/frames/match`.
- `[src/lib/optical/fit-score.ts:WEIGHTS]`: Fit scoring uses fixed weights (`totalWidthMm: 0.35`, `bridgeWidthMm: 0.3`, `lensWidthMm: 0.2`, `templeLengthMm: 0.15`) across both server matching (`POST /api/frames/match`) and client catalog/detail ranking.
- `[src/lib/optical/fit-score.ts:MULTIFOCAL_MIN_LENS_HEIGHT_MM]`: Progressive/multifocal compatibility requires `lensHeightMm >= 32` mm.
- `[src/lib/db/index.ts:getDb]`: Database access returns `null` when `DATABASE_URL` is unset, causing `getAllFrames` to return `{ frames: SEED_FRAMES, source: "seed-fallback" }` and `getFrameBySlug` to return `{ frame: SEED_FRAMES.find(...) ?? null, source: "seed-fallback" }`.

## Global Side Effects
- `[src/lib/db/index.ts:getDb]`: Initializes a module-level `postgres-js` connection pool (`max: 5`) when `DATABASE_URL` is configured.
- `[src/stores/fit-profile.ts:useFitProfileStore]`: Persists and rehydrates user reference measurements in browser storage under key `"eyewear-fit-profile-v1"`.
- `[src/app/api/frames/match/route.ts:POST]`: Reads request JSON and queries catalog frames via `getAllFrames()`.

## System Verification
- Run: `bun test`
- Run: `bun run typecheck`

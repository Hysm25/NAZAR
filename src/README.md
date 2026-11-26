# src

## Overview
Application source tree for the NAZAR (`eyewear-platform`) Next.js App Router storefront, client optical matching UI, Drizzle PostgreSQL persistence, pure optical scoring domain logic, and Zustand client state.

## Subdirectories & Boundaries
- `app`: [./app/README.md](./app/README.md) — Next.js App Router layouts, storefront/admin pages (`/`, `/catalog`, `/frames/[slug]`, `/scan`, `/admin`), and `POST /api/frames/match` route handler.
- `components`: [./components/README.md](./components/README.md) — Client UI components for catalog exploration, millimeter breakdowns, SVG frame silhouettes, and temple-arm input.
- `lib`: [./lib/README.md](./lib/README.md) — Drizzle PostgreSQL schema/queries with seed fallback (`db`) and pure optical parsing/scoring logic (`optical`).
- `stores`: [./stores/README.md](./stores/README.md) — Persisted client Zustand fit-profile store (`useFitProfileStore`).

# `src/app`

## Overview
Next.js App Router root package for OptiFit. Defines the global HTML document shell, sticky navigation header, home landing page (`/`), and child route segments for catalog browsing, dynamic frame detail views, face scanning, warehouse admin preview, and fit-matching API endpoints.

## Interface
- `metadata` `[layout.tsx:metadata]` — Exported Next.js `Metadata` configuration setting the page `title` (`"OptiFit | Millimeter-Accurate Eyewear & Face Shape Store"`) and `description`.
- `RootLayout({ children })` `[layout.tsx:RootLayout]` — Default exported root layout component rendering `<html lang="en">`, sticky header navigation (`/`, `/catalog`, `/scan`, `/admin`, `<HeaderFitBadge />`), and `<main>{children}</main>`.
- `HomePage()` `[page.tsx:HomePage]` — Default exported Server Component for `/` rendering the hero section, links to `/catalog` and `/scan`, `<TempleDiagramInput />` inside `#size-matcher`, and feature highlight cards.
- Subdirectories:
  - `admin`: [./admin/README.md](./admin/README.md) — Admin & Home Warehouse Dashboard (`/admin`)
  - `api`: [./api/README.md](./api/README.md) — HTTP API route handlers (`/api/frames/match`)
  - `catalog`: [./catalog/README.md](./catalog/README.md) — Eyewear catalog explorer (`/catalog`)
  - `frames`: [./frames/README.md](./frames/README.md) — Dynamic frame detail pages (`/frames/[slug]`)
  - `scan`: [./scan/README.md](./scan/README.md) — Camera Face Shape Scanner placeholder (`/scan`)

## Invariants
- `[layout.tsx:RootLayout]` All routes under `src/app` share the `<html lang="en">` shell, sticky header links (`/`, `/catalog`, `/scan`, `/admin`), and `<HeaderFitBadge />`.
- `[page.tsx:HomePage]` Renders `<TempleDiagramInput />` within the `#size-matcher` container without performing server-side catalog queries.

## Side Effects
- `[layout.tsx:RootLayout]` Imports `./globals.css` global stylesheet into the root App Router bundle.
- `[page.tsx:HomePage]` None (pure JSX presentation delegating client interactivity to `<TempleDiagramInput />`).

## Verification
- Run: `bun test && bun run typecheck`

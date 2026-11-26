# `src/app/catalog`

## Overview
Next.js App Router page for `/catalog`. Loads all eyewear frames on the server and passes them to `<CatalogExplorer />` for client-side filtering and millimeter fit-score ranking.

## Interface
- `dynamic` `[page.tsx:dynamic]` — Exported Next.js route segment configuration set to `"force-dynamic"`.
- `CatalogPage()` `[page.tsx:CatalogPage]` — Default exported async Server Component rendering the catalog heading and `<CatalogExplorer frames={frames} dataSource={source} />`.

## Invariants
- `[page.tsx:dynamic]` Route rendering is forced dynamic (`"force-dynamic"`) so catalog frames and `dataSource` reflect live backend state on each request.

## Side Effects
- `[page.tsx:CatalogPage]` Queries all frames and data source metadata via `getAllFrames()` (reads PostgreSQL when configured, or falls back to in-memory seed data).

## Verification
- Run: `bun test && bun run typecheck`

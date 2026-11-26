# `src/app/admin`

## Overview
Next.js App Router page for `/admin` (Phase 4 Preview). Displays an operational snapshot of home warehouse stock, bin locations, and low-stock SKU alerts across all eyewear variants.

## Interface
- `dynamic` `[page.tsx:dynamic]` — Exported Next.js route segment configuration set to `"force-dynamic"`.
- `AdminOverviewPage()` `[page.tsx:AdminOverviewPage]` — Default exported async Server Component rendering the Admin & Home Warehouse Dashboard with SKU counts, low-stock alerts, and the bin stock snapshot table.

## Invariants
- `[page.tsx:dynamic]` Route rendering is forced dynamic (`"force-dynamic"`) so stock figures are computed on every request.
- `[page.tsx:AdminOverviewPage]` Available quantity for each variant is computed as `v.stockQty - v.reservedQty`, and low-stock alert counts/amber highlighting apply whenever available quantity is `<= 2`.

## Side Effects
- `[page.tsx:AdminOverviewPage]` Queries all frames and variants via `getAllFrames()` (reads PostgreSQL when configured, or falls back to in-memory seed data).

## Verification
- Run: `bun test && bun run typecheck`

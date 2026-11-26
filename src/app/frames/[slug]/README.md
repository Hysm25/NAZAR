# `src/app/frames/[slug]`

## Overview
Dynamic Next.js App Router page for `/frames/[slug]`. Resolves a frame record by URL slug on the server and renders the interactive frame detail view with an optional preselected variant SKU.

## Interface
- `dynamic` `[page.tsx:dynamic]` — Exported Next.js route segment configuration set to `"force-dynamic"`.
- `FrameDetailPage({ params, searchParams })` `[page.tsx:FrameDetailPage]` — Default exported async Server Component accepting `params: Promise<{ slug: string }>` and `searchParams: Promise<{ variant?: string }>`, rendering `<FrameDetailClient frame={frame} initialVariantSku={variant} />`.

## Invariants
- `[page.tsx:dynamic]` Route rendering is forced dynamic (`"force-dynamic"`) rather than statically cached.
- `[page.tsx:FrameDetailPage]` If `getFrameBySlug(slug)` returns `frame: null`, invokes `notFound()` and never passes a null frame to `FrameDetailClient`.

## Side Effects
- `[page.tsx:FrameDetailPage]` Queries frame catalog data by slug via `getFrameBySlug(slug)` (reads PostgreSQL when configured, or falls back to in-memory seed data) and invokes Next.js `notFound()` when no matching frame exists.

## Verification
- Run: `bun test && bun run typecheck`

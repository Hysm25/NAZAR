# Catalog Components (`src/components/catalog`)

## Overview
Client and presentational UI components for browsing, filtering, ranking, and inspecting eyewear frames with millimeter-level fit breakdowns and vector frame silhouettes.

## Interface
- `[CatalogExplorer.tsx:CatalogExplorer]` (`"use client"`, `[CatalogExplorer.tsx:"use client"]`): Exported client component (`{ frames: FrameRecord[]; dataSource: "postgres" | "seed-fallback" }`) rendering the catalog controls, inline size editor toggle (`TempleDiagramInput`), shape filter pills, and ranked frame grid.
- `[FrameDetailClient.tsx:FrameDetailClient]` (`"use client"`, `[FrameDetailClient.tsx:"use client"]`): Exported client component (`{ frame: FrameRecord; initialVariantSku?: string }`) rendering a Studio / 1:1 Try-On view toggle (`VirtualTryOnCanvas`), variant selector, live fit score badge, millimeter comparison table, and progressive-lens height compatibility indicator.
- `[FrameIllustration.tsx:FrameIllustration]`: Exported pure SVG component (`{ shape: FrameShape; colorHex: string; className?: string; mode?: "preview" | "vto" }`, defaulting `className` to `"h-28 w-full"` and `mode` to `"preview"`) rendering `width="260" height="90"` silhouette previews for all `FrameShape` values without external image assets.

## Invariants
- `[CatalogExplorer.tsx:CatalogExplorer]`: Calls `rankCatalogByFit(filteredFrames, userReference, detectedFaceShape)`. When `userReference` and `hidePoorFit` are active, excludes frames with `(item.fit?.score ?? 0) < 75`; when `detectedFaceShape` and `filterByFaceShape` are active, excludes frames where `!item.faceMatch`; empty-state `"Reset filters"` clears `shapeFilter`, `hidePoorFit`, and `filterByFaceShape`.
- `[CatalogExplorer.tsx:CatalogExplorer]`: Available variant inventory is derived as `bestVariant.stockQty - bestVariant.reservedQty`, and progressive-lens warnings trigger when `fit && !fit.multifocalCompatible` (`lensHeightMm < 32`).
- `[FrameDetailClient.tsx:FrameDetailClient]`: `selectedSku` initializes to `initialVariantSku` only if a matching SKU exists in `frame.variants`, falling back to `frame.variants[0]?.sku`; renders `null` if `selectedVariant` is undefined.
- `[FrameDetailClient.tsx:FrameDetailClient]`: `computeFitScore(userReference, frame, selectedVariant)` runs only when both `userReference` and `selectedVariant` are present; lens height (`lensHeightMm >= 32`) governs `"Progressive OK"` vs `"Single-vision"` status.
- `[FrameIllustration.tsx:FrameIllustration]`: Renders an accessible inline `<svg role="img">` covering `"round"`, `"oval"`, `"aviator"`, `"cat_eye"`, `"geometric"`, `"browline"`, `"square"`, and `"rectangular"` silhouettes with no external network asset dependencies.

## Side Effects
- `[CatalogExplorer.tsx:CatalogExplorer]`: Mutates Zustand fit-profile store state (`hidePoorFit`, `filterByFaceShape`) via `setHidePoorFit(...)` and `setFilterByFaceShape(...)`, mounts `TempleDiagramInput` inline when `showEditor` is true, and performs client-side navigation via Next.js `<Link>` to `/frames/${frame.slug}?variant=...` and `/scan`.
- `[FrameDetailClient.tsx:FrameDetailClient]`: Performs client-side navigation via Next.js `<Link>` to `/catalog` and `/#size-matcher`.

## Verification
- Run: `bun test && bun run typecheck`

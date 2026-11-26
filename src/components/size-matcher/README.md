# Size Matcher Components (`src/components/size-matcher`)

## Overview
Client components that capture a user's reference eyewear temple-arm measurements (`lensWidthMm`, `bridgeWidthMm`, `templeLengthMm`), material hint, and multifocal preference into the shared fit-profile store and surface active fit status in the header.

## Interface
- `[HeaderFitBadge.tsx:HeaderFitBadge]` (`"use client"`, `[HeaderFitBadge.tsx:"use client"]`): Exported client component reading `userReference` from `useFitProfileStore` to render either a `"Set Size"` prompt link or the active `lensWidthMm□bridgeWidthMm-templeLengthMm` badge.
- `[TempleDiagramInput.tsx:TempleDiagramInput]` (`"use client"`, `[TempleDiagramInput.tsx:"use client"]`): Exported client component (`{ redirectOnSubmit?: boolean; onApplied?: () => void }`, `redirectOnSubmit` defaulting to `true`) providing a temple-arm SVG guide, text input, material selector, progressive-lens checkbox, and quick-test presets.

## Invariants
- `[HeaderFitBadge.tsx:HeaderFitBadge]`: Routes to `/#size-matcher` when `userReference` is unset and to `/catalog` when `userReference` is present.
- `[TempleDiagramInput.tsx:TempleDiagramInput]`: `handleSubmit` calls `setReferenceFromInput(input, material, multifocal)` and only clears `error`, invokes `onApplied?.()`, and navigates via `router.push("/catalog")` (when `redirectOnSubmit` is `true`) if `res.ok` is `true`; otherwise sets `error` to `res.error`.
- `[TempleDiagramInput.tsx:TempleDiagramInput]`: `applyPreset` updates local `input`/`material` state, calls `setReferenceFromInput(code, mat, multifocal)`, and invokes `onApplied?.()` only when `res.ok` is `true` without triggering `router.push("/catalog")`.

## Side Effects
- `[HeaderFitBadge.tsx:HeaderFitBadge]`: Performs client-side navigation via Next.js `<Link>` to `/#size-matcher` or `/catalog`.
- `[TempleDiagramInput.tsx:TempleDiagramInput]`: Mutates Zustand fit-profile store state (`userReference`, `rawTempleInput`, `materialHint`, `requiresMultifocal`, `hidePoorFit`) via `setReferenceFromInput(...)` and `clearReference()`, and triggers client-side navigation via `router.push("/catalog")` on valid form submission when `redirectOnSubmit` is `true`.

## Verification
- Run: `bun test && bun run typecheck`

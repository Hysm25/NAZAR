# Stores

## Overview
Client-side Zustand state management layer for the eyewear platform. Currently provides persistent user fit-profile state (`useFitProfileStore`), storing parsed temple-code frame references, material and multifocal preferences, poor-fit filtering toggles, and detected face shape across browser sessions.

## Interface
- `[fit-profile.ts:sanitizePdMm]` — Exported helper clamping/validating Pupillary Distance to `[45, 80]` mm rounded to `0.1` mm, or returning `null` for out-of-range/non-finite inputs.
- `[fit-profile.ts:useFitProfileStore]` — Exported Zustand client store hook (`"use client"`) created with `create<FitProfileState>()(persist(...))` under the persistence key `"eyewear-fit-profile-v1"`.
- `[fit-profile.ts:FitProfileState]` — Store state and action surface:
  - State fields: `rawTempleInput: string` (default `""`), `materialHint: FrameMaterial` (default `"acetate"`), `requiresMultifocal: boolean` (default `false`), `userReference: UserFrameReference | null` (default `null`), `hidePoorFit: boolean` (default `false`), `detectedFaceShape: FaceShape | null` (default `null`), `faceShapeAnalysis: FaceShapeAnalysis | null` (default `null`), `estimatedPdMm: number | null` (default `null`), `filterByFaceShape: boolean` (default `false`).
  - `setReferenceFromInput(rawInput: string, materialHint?: FrameMaterial, requiresMultifocal?: boolean): { ok: true } | { ok: false; error: string }` — Parses `rawInput` via `parseTempleCode` (`@/lib/optical/parser`) and updates the stored reference if valid.
  - `setHidePoorFit(hide: boolean): void` — Updates `hidePoorFit`.
  - `setRequiresMultifocal(enabled: boolean): void` — Updates `requiresMultifocal` and mirrors the flag onto `userReference` when present.
  - `setDetectedFaceShape(shape: FaceShape | null): void` — Updates `detectedFaceShape`.
  - `setFaceShapeResult(analysis: FaceShapeAnalysis, pdMm?: number | null): void` — Sets `detectedFaceShape`, `faceShapeAnalysis`, and updates `estimatedPdMm` (via `sanitizePdMm`) when `pdMm !== undefined`.
  - `setEstimatedPdMm(pdMm: number | null): void` — Updates `estimatedPdMm` via `sanitizePdMm`.
  - `setFilterByFaceShape(filter: boolean): void` — Updates `filterByFaceShape`.
  - `clearFaceShape(): void` — Resets `detectedFaceShape`, `faceShapeAnalysis`, `estimatedPdMm`, and `filterByFaceShape`.
  - `clearReference(): void` — Clears `rawTempleInput`, `userReference`, and `hidePoorFit`.

## Invariants
- `[fit-profile.ts:setReferenceFromInput]` — Store state (`rawTempleInput`, `materialHint`, `requiresMultifocal`, `userReference`) is only mutated when `parseTempleCode` returns `{ ok: true }`; invalid input leaves existing state intact and returns `{ ok: false, error }`.
- `[fit-profile.ts:setReferenceFromInput]` — Omitted `materialHint` or `requiresMultifocal` arguments fall back via nullish coalescing (`??`) to the current store values rather than resetting to defaults.
- `[fit-profile.ts:setRequiresMultifocal]` — When `userReference` is non-null, `userReference.requiresMultifocal` is kept synchronized with the top-level `requiresMultifocal` state field; when `userReference` is `null`, it remains `null`.
- `[fit-profile.ts:clearReference]` — Resets `rawTempleInput` (`""`), `userReference` (`null`), and `hidePoorFit` (`false`), while preserving `materialHint`, `requiresMultifocal`, and `detectedFaceShape`.

## Side Effects
- `[fit-profile.ts:useFitProfileStore]` — Persists and rehydrates store state in browser storage via Zustand `persist` middleware under the key `"eyewear-fit-profile-v1"`.
- `[fit-profile.ts:FitProfileState]` — Store actions (`setReferenceFromInput`, `setHidePoorFit`, `setRequiresMultifocal`, `setDetectedFaceShape`, `clearReference`) mutate in-memory Zustand store state via `set(...)`.

## Verification
- Run: `bun test && bun run typecheck`

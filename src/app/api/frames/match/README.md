# `src/app/api/frames/match`

## Overview
Next.js App Router API route handler for `POST /api/frames/match`. Parses a user's eyewear temple-arm code and optical hints, queries the frame catalog, and returns catalog frames ranked by millimeter fit score.

## Interface
- `POST(req: Request)` `[route.ts:POST]` — Handles `POST` requests with JSON payload `{ templeCode, materialHint?, requiresMultifocal?, minScore? }` and returns JSON `{ source, userReference, count, results }` (HTTP `200`), `{ error }` or `{ error, details }` (HTTP `400`), or `{ error }` (HTTP `422`).
- `MatchRequestSchema` `[route.ts:MatchRequestSchema]` — Internal Zod validation schema for the request body (`templeCode`: string min 3; `materialHint`: `"acetate" | "metal" | "titanium" | "mixed"`, default `"acetate"`; `requiresMultifocal`: boolean, default `false`; `minScore`: number `0..100`, default `0`).

## Invariants
- `[route.ts:POST]` Request body must be valid JSON; invalid JSON returns HTTP `400` with `{ error: "Invalid JSON body." }`.
- `[route.ts:MatchRequestSchema]` Input parameters must pass `MatchRequestSchema.safeParse`; invalid fields return HTTP `400` with flattened Zod error details.
- `[route.ts:POST]` `parseTempleCode` must succeed (`parsedCode.ok === true`); invalid temple codes fail fast with HTTP `422` before catalog lookup or ranking.
- `[route.ts:POST]` Returned `results` are filtered so every item satisfies `(item.fit?.score ?? 0) >= parsedBody.data.minScore`.

## Side Effects
- `[route.ts:POST]` Consumes the incoming `Request` JSON stream via `req.json()`.
- `[route.ts:POST]` Queries catalog frames via `getAllFrames()` (reads PostgreSQL when configured, or falls back to in-memory seed data).

## Verification
- Run: `bun test && bun run typecheck`

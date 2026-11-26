# Optical Fit Engine (`src/lib/optical`)

## Overview
Pure optical domain types, temple-code parsing with material-aware frame width estimation, and weighted fit similarity scoring for ranking eyewear catalog variants.

## Interface
- `[types.ts:FrameShape]` — Exported union type: `"rectangular" | "square" | "round" | "oval" | "aviator" | "cat_eye" | "browline" | "geometric"`.
- `[types.ts:FrameMaterial]` — Exported union type: `"acetate" | "metal" | "titanium" | "mixed"`.
- `[types.ts:FaceShape]` — Exported union type: `"oval" | "round" | "square" | "heart" | "diamond" | "oblong"`.
- `[types.ts:PaymentMethod]` — Exported union type: `"cod" | "instapay" | "vodafone_cash"`.
- `[types.ts:OrderStatus]` — Exported union type: `"pending_payment_review" | "confirmed" | "packed" | "shipped" | "delivered" | "cancelled" | "returned"`.
- `[types.ts:UserFrameReference]` — Exported interface defining `lensWidthMm`, `bridgeWidthMm`, `templeLengthMm`, `totalWidthMm`, optional `materialHint`, and optional `requiresMultifocal`.
- `[types.ts:FrameVariantRecord]` — Exported interface defining variant SKU, pricing, inventory (`stockQty`, `reservedQty`, `binLocation`), optical dimensions, try-on anchor/span ratios, and asset URLs.
- `[types.ts:FrameRecord]` — Exported interface defining frame metadata, `shape`, `material`, `hasAdjustableNosePads`, `hasSpringHinges`, `recommendedFaceShapes`, and `variants`.
- `[types.ts:FitTier]` — Exported union type: `"exact" | "comfortable" | "poor"`.
- `[types.ts:DimensionDelta]` — Exported interface defining `key` (`"totalWidthMm" | "bridgeWidthMm" | "lensWidthMm" | "templeLengthMm"`), `label`, `userValue`, `frameValue`, and `diffMm`.
- `[types.ts:FitScoreResult]` — Exported interface defining `score`, `tier`, `multifocalCompatible`, and `deltas`.
- `[types.ts:NormalizedLandmark]` / `[types.ts:PoseAngles]` / `[types.ts:FaceGeometryRatios]` / `[types.ts:FaceShapeScore]` / `[types.ts:FaceShapeAnalysis]` / `[types.ts:FaceShapeRecommendationGuide]` / `[types.ts:FACE_SHAPE_RECOMMENDATIONS]` — Exported facial geometry, analysis output, and per-shape frame recommendation guide types/constants.
- `[face-shape.ts:averageLandmarks]` — Exported function `(frames: NormalizedLandmark[][]) => NormalizedLandmark[]`.
- `[face-shape.ts:extractFaceMeasurements]` — Exported function `(landmarks: NormalizedLandmark[], aspectRatio?: number) => FaceGeometryRatios`.
- `[face-shape.ts:classifyFaceShape]` — Exported function `(landmarks: NormalizedLandmark[], aspectRatio?: number, source?: "camera" | "photo" | "quiz") => FaceShapeAnalysis`.
- `[face-shape.ts:estimatePdFromIris]` — Exported function `(landmarks: NormalizedLandmark[], aspectRatio?: number) => number | null`.
- `[fit-score.ts:computeFitScore]` — Exported function `(userRef: UserFrameReference, frame: Pick<FrameRecord, "hasAdjustableNosePads" | "hasSpringHinges">, variant: FrameVariantRecord) => FitScoreResult`.
- `[fit-score.ts:RankedFrameItem]` — Exported interface `{ frame: FrameRecord; bestVariant: FrameVariantRecord; fit: FitScoreResult | null; faceMatch: boolean }`.
- `[fit-score.ts:rankCatalogByFit]` — Exported function `(frames: FrameRecord[], userRef: UserFrameReference | null, detectedFaceShape?: FaceShape | null) => RankedFrameItem[]`.
- `[parser.ts:OPTICAL_BOUNDS]` — Exported readonly constant object defining `lensWidth`, `bridgeWidth`, and `templeLength` min/max millimeter bounds.
- `[parser.ts:ParseTempleCodeResult]` — Exported discriminated union `{ ok: true; data: UserFrameReference } | { ok: false; error: string }`.
- `[parser.ts:estimateTotalFrameWidth]` — Exported function `(lensWidthMm: number, bridgeWidthMm: number, materialHint?: FrameMaterial) => number`.
- `[parser.ts:parseTempleCode]` — Exported function `(rawInput: string, options?: { materialHint?: FrameMaterial; requiresMultifocal?: boolean; explicitTotalWidthMm?: number }) => ParseTempleCodeResult`.

## Invariants
- `[fit-score.ts:WEIGHTS]` — Fit dimension weights are `totalWidthMm: 0.35`, `bridgeWidthMm: 0.3`, `lensWidthMm: 0.2`, `templeLengthMm: 0.15`.
- `[fit-score.ts:BASE_TOLERANCE]` — Base tolerances in mm are `totalWidthMm: 6`, `bridgeWidthMm: 3`, `lensWidthMm: 4`, `templeLengthMm: 10`.
- `[fit-score.ts:MULTIFOCAL_MIN_LENS_HEIGHT_MM]` — Minimum `lensHeightMm` required when `userRef.requiresMultifocal` is truthy is `32` mm.
- `[fit-score.ts:computePenalty]` — Returns `0` when `effectiveDiff <= 0`, otherwise `Math.min(1, Math.pow(effectiveDiff / tolerance, 1.5))`.
- `[fit-score.ts:resolveTier]` — Maps `score >= 90` to `"exact"`, `score >= 75` to `"comfortable"`, and `< 75` to `"poor"`.
- `[fit-score.ts:computeFitScore]` — Spring hinges (`frame.hasSpringHinges`) add `+2` mm to `totalWidthTolerance` (`8` mm) only when `totalWidthDiff > 0`; adjustable nose pads (`frame.hasAdjustableNosePads`) add `+2` mm to `bridgeTolerance` (`5` mm); final `score` is clamped and rounded to an integer in `[0, 100]`; `multifocalCompatible` is `variant.lensHeightMm >= 32` when `userRef.requiresMultifocal` is truthy, else `true`.
- `[fit-score.ts:rankCatalogByFit]` — Excludes frames with `variants.length === 0`; selects candidate variants with `stockQty - reservedQty > 0` or falls back to all `frame.variants`; sets `faceMatch` from `frame.recommendedFaceShapes.includes(detectedFaceShape)`; when `userRef` is `null`, prioritizes `faceMatch === true` if `detectedFaceShape` is set; when `userRef` is non-null, sorts `multifocalCompatible === true` before `false`, descending by `fit.score`, then `faceMatch`.
- `[face-shape.ts:extractFaceMeasurements]` / `[face-shape.ts:classifyFaceShape]` / `[face-shape.ts:estimatePdFromIris]` — Reject non-finite `aspectRatio <= 0` and non-finite or degenerate landmark spans (`cheekboneWidth`, `foreheadWidth`, `faceLength`), scale `x *= aspectRatio` prior to distance/angle math, extend `#10` upward by `0.25 * |#10 - #9|`, shift prototype distances by `minDistSq` to prevent exponential underflow, and bound `estimatePdFromIris` (`11.7` mm iris calibration on landmarks `468-477`) to `[45, 80]` mm.
- `[parser.ts:OPTICAL_BOUNDS]` — Valid integer ranges (mm) are `lensWidth: 38..65`, `bridgeWidth: 12..26`, `templeLength: 120..160`.
- `[parser.ts:MATERIAL_ENDPIECE_OFFSET_MM]` — Endpiece offsets (mm) are `titanium: 8`, `metal: 10`, `mixed: 12`, `acetate: 14`.
- `[parser.ts:estimateTotalFrameWidth]` — Defaults `materialHint` to `"acetate"` (`14` mm offset), falls back to `8` mm for unmapped keys, and returns `Math.round(2 * lensWidthMm + bridgeWidthMm + offset)`.
- `[parser.ts:inRange]` — Requires `Number.isInteger(value) && value >= bounds.min && value <= bounds.max`.
- `[parser.ts:parseTempleCode]` — Trims `rawInput` and rejects empty strings; extracts digit tokens via `/\d+/g`, requires at least `3` tokens, parses base-10 integers, accepts the first consecutive 3-number sliding window matching `OPTICAL_BOUNDS`, defaults `materialHint` to `"acetate"` and `requiresMultifocal` to `false`, and computes `totalWidthMm` via `options?.explicitTotalWidthMm ?? estimateTotalFrameWidth(lensWidthMm, bridgeWidthMm, materialHint)`.

## Side Effects
- None

## Verification
- Run: `bun test && bun run typecheck`

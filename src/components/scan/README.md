# Scan Components (`src/components/scan`)

## Overview
Client-side facial scan interface supporting live webcam 12-frame capture, downscaled portrait photo upload, and a 3-question visual quiz fallback.

## Interface
- `[FaceScannerClient.tsx:FaceScannerClient]` (`"use client"`, `[FaceScannerClient.tsx:"use client"]`): Exported client component rendering the mode switcher (`"camera" | "photo" | "quiz"`), live framing oval/guidance overlay, editable PD input (`45..80` mm), and saved face-shape recommendation card.

## Invariants
- `[FaceScannerClient.tsx:FaceScannerClient]`: Tracks camera sessions via a monotonic `attemptIdRef` so unmounts, tab hides (`visibilitychange`), mode switches, or newer `startCamera` calls stop resolved `MediaStream` tracks immediately and reset `isProcessing` to `false`.
- `[FaceScannerClient.tsx:FaceScannerClient]`: Video capture deduplicates frames via `v.readyState >= 2 && v.currentTime !== lastVideoTimeRef.current`, passes monotonic `performance.now()` timestamps to `detectForVideo`, resets the `12`-frame buffer immediately when `evaluateQualityGate` fails mid-capture, and wraps RAF detection in `try/catch` to release tracks on error.
- `[FaceScannerClient.tsx:FaceScannerClient]`: Photo upload scales images to max `1280` px on an offscreen canvas and always revokes `URL.createObjectURL` in `finally`; Quick Quiz submission preserves any existing `estimatedPdMm` by calling `setFaceShapeResult(analysis)` without `null`.

## Side Effects
- `[FaceScannerClient.tsx:FaceScannerClient]`: Requests webcam access via `navigator.mediaDevices.getUserMedia`, loads MediaPipe `FaceLandmarker` via `getFaceLandmarker`, reads uploaded image files via `URL.createObjectURL`, and mutates `useFitProfileStore` (`setFaceShapeResult`, `setEstimatedPdMm`, `clearFaceShape`).

## Verification
- Run: `bun test && bun run typecheck`

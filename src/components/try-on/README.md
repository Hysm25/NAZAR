# Try-On Components (`src/components/try-on`)

## Overview
Client-side 1:1 true-to-scale Virtual Try-On overlay supporting live webcam tracking, portrait photo upload, and side-by-side frame snapshot comparisons.

## Interface
- `[VirtualTryOnCanvas.tsx:VirtualTryOnCanvas]` (`"use client"`, `[VirtualTryOnCanvas.tsx:"use client"]`): Exported client component (`{ frameName: string; frameShape: FrameShape; variant: FrameVariantRecord }`) rendering the aspect-locked media stage, real-time 2.5D perspective-transformed eyewear overlay, scale/fit badge, and snapshot comparison grid (`max 4`).

## Invariants
- `[VirtualTryOnCanvas.tsx:VirtualTryOnCanvas]`: Uses unified `attemptIdRef` + `mountedRef` + `photoPreviewUrlRef` across both camera and photo flows so mode switches (`camera` <-> `photo`), unmounts, or tab hides (`visibilitychange`) stop `MediaStream` tracks, cancel `requestAnimationFrame`, clear stale `tracked` overlays, and revoke unused `ObjectURL`s without clobbering newer requests.
- `[VirtualTryOnCanvas.tsx:VirtualTryOnCanvas]`: Locks the stage container CSS `aspectRatio` to `tracked.mediaWidth / tracked.mediaHeight` and tracks rendered stage dimensions via `ResizeObserver` so `computePixelsPerMm` and `computeVtoTransform` align pixel-for-pixel.
- `[VirtualTryOnCanvas.tsx:VirtualTryOnCanvas]`: Renders external `variant.frontOverlayUrl` images with `crossOrigin="anonymous"` and defaults to `<FrameIllustration mode="vto" />` so snapshot canvas exports do not taint or fail serialization.

## Side Effects
- `[VirtualTryOnCanvas.tsx:VirtualTryOnCanvas]`: Requests camera access via `navigator.mediaDevices.getUserMedia`, loads MediaPipe `FaceLandmarker` via `getFaceLandmarker`, reads `estimatedPdMm` from `useFitProfileStore`, creates/revokes `ObjectURL`s, and exports snapshot JPEG data URLs in component state.

## Verification
- Run: `bun test && bun run typecheck`

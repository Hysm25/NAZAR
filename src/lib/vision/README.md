# Vision Modules (`src/lib/vision`)

## Overview
Client-side MediaPipe FaceLandmarker initialization and real-time pose, framing, and lighting quality gates for `/scan`.

## Interface
- `[mediapipe.ts:VisionRunningMode]` — Exported union type `"VIDEO" | "IMAGE"`.
- `[mediapipe.ts:getFaceLandmarker]` (`"use client"`, `[mediapipe.ts:"use client"]`): Exported async function `(runningMode: VisionRunningMode) => Promise<FaceLandmarker>` loading self-hosted WASM from `/mediapipe/wasm` and `/mediapipe/face_landmarker.task`.
- `[pose-gate.ts:CAMERA_POSE_LIMITS]` — Exported readonly threshold constants for live webcam capture (`maxYawDeg: 8`, `maxPitchDeg: 8`, `maxRollDeg: 5`, `minBoxHeightRatio: 0.35`, `maxBoxHeightRatio: 0.65`, `minLuminance: 45`).
- `[pose-gate.ts:PHOTO_POSE_LIMITS]` — Exported readonly threshold constants for static portrait uploads (`warnAngleDeg: 15`, `minBoxHeightRatio: 0.15`, `maxBoxHeightRatio: 0.92`, `minLuminance: 25`).
- `[pose-gate.ts:QualityGateReason]` / `[pose-gate.ts:QualityGateResult]` — Exported quality gate status union and evaluation result interface.
- `[pose-gate.ts:extractEulerFromMatrix]` — Exported function `(matrixData: ArrayLike<number> | null | undefined) => PoseAngles | null`.
- `[pose-gate.ts:computeFaceBoxHeightRatio]` — Exported function `(landmarks: NormalizedLandmark[]) => number`.
- `[pose-gate.ts:evaluateQualityGate]` — Exported function `(input: EvaluateQualityGateInput) => QualityGateResult`.

## Invariants
- `[mediapipe.ts:getFaceLandmarker]`: Caches separate `FaceLandmarker` promises per `runningMode` (`"VIDEO"` vs `"IMAGE"`) configured with `numFaces: 2` and `outputFacialTransformationMatrixes: true`; falls back from `"GPU"` to `"CPU"` delegate and deletes failed cache entries on error.
- `[pose-gate.ts:extractEulerFromMatrix]`: Requires `matrixData.length >= 16` with all finite numbers (`m[col * 4 + row]` column-major layout) and normalizes `-0` to `0`.
- `[pose-gate.ts:evaluateQualityGate]`: Rejects `faceCount === 0` (`"no_face"`) and `faceCount > 1` (`"multiple_faces"`). Live `"camera"` mode fails closed when `pose` is null (`"missing_pose"`) and enforces yaw/pitch/roll, box height, and luminance thresholds; `"photo"` mode relaxes framing (`0.15..0.92`), enforces `"too_close"` above `0.92`, and emits non-blocking `warningMessage` above `15°`.

## Side Effects
- `[mediapipe.ts:getFaceLandmarker]`: Dynamically imports `@mediapipe/tasks-vision` in the browser, fetches `/mediapipe/wasm/*` and `/mediapipe/face_landmarker.task`, and mutates module-level `instanceCache`.

## Verification
- Run: `bun test && bun run typecheck`

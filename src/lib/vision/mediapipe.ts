"use client";

import type { FaceLandmarker } from "@mediapipe/tasks-vision";

export type VisionRunningMode = "VIDEO" | "IMAGE";

const WASM_BASE_PATH = "/mediapipe/wasm";
const MODEL_ASSET_PATH = "/mediapipe/face_landmarker.task";

const instanceCache: Partial<Record<VisionRunningMode, Promise<FaceLandmarker>>> = {};

async function createFaceLandmarkerForMode(
  runningMode: VisionRunningMode
): Promise<FaceLandmarker> {
  const vision = await import("@mediapipe/tasks-vision");
  const filesetResolver = await vision.FilesetResolver.forVisionTasks(WASM_BASE_PATH);

  return vision.FaceLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath: MODEL_ASSET_PATH,
      delegate: "GPU",
    },
    runningMode,
    numFaces: 2,
    minFaceDetectionConfidence: 0.55,
    minFacePresenceConfidence: 0.55,
    minTrackingConfidence: 0.55,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: true,
  });
}

/**
 * Lazily creates and caches a dedicated FaceLandmarker instance per running mode
 * ("VIDEO" vs "IMAGE") so webcam RAF loops and static photo uploads never collide.
 * Resets cached promise on failure so subsequent retries can recover cleanly.
 */
export async function getFaceLandmarker(
  runningMode: VisionRunningMode
): Promise<FaceLandmarker> {
  const existing = instanceCache[runningMode];
  if (existing) return existing;

  const pending = createFaceLandmarkerForMode(runningMode).catch(async (gpuErr) => {
    // Fallback to CPU delegate if WebGL delegate fails on restricted mobile GPUs
    try {
      const vision = await import("@mediapipe/tasks-vision");
      const filesetResolver = await vision.FilesetResolver.forVisionTasks(WASM_BASE_PATH);
      return await vision.FaceLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath: MODEL_ASSET_PATH,
          delegate: "CPU",
        },
        runningMode,
        numFaces: 2,
        minFaceDetectionConfidence: 0.55,
        minFacePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: true,
      });
    } catch {
      delete instanceCache[runningMode];
      throw gpuErr;
    }
  });

  instanceCache[runningMode] = pending;
  return pending;
}

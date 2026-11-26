import type { NormalizedLandmark, PoseAngles } from "@/lib/optical/types";

export const CAMERA_POSE_LIMITS = {
  maxYawDeg: 8,
  maxPitchDeg: 8,
  maxRollDeg: 5,
  minBoxHeightRatio: 0.35,
  maxBoxHeightRatio: 0.65,
  minLuminance: 45,
} as const;

export const PHOTO_POSE_LIMITS = {
  warnAngleDeg: 15,
  minBoxHeightRatio: 0.15,
  maxBoxHeightRatio: 0.92,
  minLuminance: 25,
} as const;

export type QualityGateReason =
  | "ok"
  | "no_face"
  | "multiple_faces"
  | "too_far"
  | "too_close"
  | "low_light"
  | "missing_pose"
  | "pose_yaw"
  | "pose_pitch"
  | "pose_roll";

export interface QualityGateResult {
  ok: boolean;
  reason: QualityGateReason;
  guidanceMessage: string;
  warningMessage: string | null;
  pose: PoseAngles | null;
  faceBoxHeightRatio: number;
}

function toRoundedDeg(rad: number): number {
  const deg = Math.round(((rad * 180) / Math.PI) * 10) / 10;
  return Object.is(deg, -0) ? 0 : deg;
}

/**
 * Extracts Euler angles (degrees) from MediaPipe's 4x4 column-major
 * facialTransformationMatrixes buffer (`m[col * 4 + row]`).
 * Returns null if the buffer is missing, shorter than 16 elements, or non-finite.
 */
export function extractEulerFromMatrix(
  matrixData: ArrayLike<number> | null | undefined
): PoseAngles | null {
  if (!matrixData || matrixData.length < 16) return null;

  for (let i = 0; i < 16; i++) {
    if (!Number.isFinite(matrixData[i])) return null;
  }

  // Column-major 3x3 rotation block
  const r00 = matrixData[0];
  const r10 = matrixData[1];
  const r20 = matrixData[2];
  const r21 = matrixData[6];
  const r22 = matrixData[10];
  const r11 = matrixData[5];
  const r01 = matrixData[4];

  const sy = Math.hypot(r00, r10);
  const singular = sy < 1e-6;

  let pitchRad: number;
  let yawRad: number;
  let rollRad: number;

  if (!singular) {
    pitchRad = Math.atan2(r21, r22);
    yawRad = Math.atan2(-r20, sy);
    rollRad = Math.atan2(r10, r00);
  } else {
    pitchRad = Math.atan2(-r01, r11);
    yawRad = Math.atan2(-r20, sy);
    rollRad = 0;
  }

  return {
    pitchDeg: toRoundedDeg(pitchRad),
    yawDeg: toRoundedDeg(yawRad),
    rollDeg: toRoundedDeg(rollRad),
  };
}

export function computeFaceBoxHeightRatio(
  landmarks: NormalizedLandmark[]
): number {
  if (landmarks.length === 0) return 0;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const lm of landmarks) {
    if (lm.y < minY) minY = lm.y;
    if (lm.y > maxY) maxY = lm.y;
  }
  return Math.max(0, maxY - minY);
}

export interface EvaluateQualityGateInput {
  landmarks: NormalizedLandmark[];
  faceCount?: number;
  matrixData?: ArrayLike<number> | null;
  meanLuminance?: number;
  mode?: "camera" | "photo";
}

/**
 * Evaluates whether a detected face satisfies pose, framing distance, and lighting
 * constraints before landmark averaging or shape classification.
 */
export function evaluateQualityGate(
  input: EvaluateQualityGateInput
): QualityGateResult {
  const mode = input.mode ?? "camera";
  const faceCount = input.faceCount ?? (input.landmarks.length > 0 ? 1 : 0);

  if (faceCount === 0 || input.landmarks.length === 0) {
    return {
      ok: false,
      reason: "no_face",
      guidanceMessage: "No face detected. Center your face inside the oval.",
      warningMessage: null,
      pose: null,
      faceBoxHeightRatio: 0,
    };
  }

  if (faceCount > 1) {
    return {
      ok: false,
      reason: "multiple_faces",
      guidanceMessage:
        "Multiple faces detected. Ensure only your face is in frame.",
      warningMessage: null,
      pose: null,
      faceBoxHeightRatio: 0,
    };
  }

  const faceBoxHeightRatio = computeFaceBoxHeightRatio(input.landmarks);
  const pose = extractEulerFromMatrix(input.matrixData);

  if (mode === "photo") {
    if (faceBoxHeightRatio < PHOTO_POSE_LIMITS.minBoxHeightRatio) {
      return {
        ok: false,
        reason: "too_far",
        guidanceMessage:
          "Face is too small in this photo. Upload a closer portrait.",
        warningMessage: null,
        pose,
        faceBoxHeightRatio,
      };
    }

    if (faceBoxHeightRatio > PHOTO_POSE_LIMITS.maxBoxHeightRatio) {
      return {
        ok: false,
        reason: "too_close",
        guidanceMessage:
          "Face is too close/cropped in this photo. Upload a portrait with full jawline and forehead.",
        warningMessage: null,
        pose,
        faceBoxHeightRatio,
      };
    }

    if (
      input.meanLuminance !== undefined &&
      input.meanLuminance < PHOTO_POSE_LIMITS.minLuminance
    ) {
      return {
        ok: false,
        reason: "low_light",
        guidanceMessage:
          "Photo is too dark for reliable landmarks. Use a brighter photo.",
        warningMessage: null,
        pose,
        faceBoxHeightRatio,
      };
    }

    const angled =
      pose !== null &&
      (Math.abs(pose.yawDeg) > PHOTO_POSE_LIMITS.warnAngleDeg ||
        Math.abs(pose.pitchDeg) > PHOTO_POSE_LIMITS.warnAngleDeg ||
        Math.abs(pose.rollDeg) > PHOTO_POSE_LIMITS.warnAngleDeg);

    return {
      ok: true,
      reason: "ok",
      guidanceMessage: "Photo ready.",
      warningMessage: angled
        ? "Photo appears slightly angled; results may be approximate."
        : null,
      pose,
      faceBoxHeightRatio,
    };
  }

  // Camera live mode checks
  if (
    input.meanLuminance !== undefined &&
    input.meanLuminance < CAMERA_POSE_LIMITS.minLuminance
  ) {
    return {
      ok: false,
      reason: "low_light",
      guidanceMessage: "Lighting is too dim. Move toward softer front lighting.",
      warningMessage: null,
      pose,
      faceBoxHeightRatio,
    };
  }

  if (faceBoxHeightRatio < CAMERA_POSE_LIMITS.minBoxHeightRatio) {
    return {
      ok: false,
      reason: "too_far",
      guidanceMessage: "Move closer so your face fills the oval.",
      warningMessage: null,
      pose,
      faceBoxHeightRatio,
    };
  }

  if (faceBoxHeightRatio > CAMERA_POSE_LIMITS.maxBoxHeightRatio) {
    return {
      ok: false,
      reason: "too_close",
      guidanceMessage: "Move slightly back from the camera.",
      warningMessage: null,
      pose,
      faceBoxHeightRatio,
    };
  }

  // Fail closed when head-pose transformation matrix is unavailable in live camera mode
  if (!pose) {
    return {
      ok: false,
      reason: "missing_pose",
      guidanceMessage: "Hold steady while stabilizing head pose...",
      warningMessage: null,
      pose: null,
      faceBoxHeightRatio,
    };
  }

  if (Math.abs(pose.yawDeg) >= CAMERA_POSE_LIMITS.maxYawDeg) {
    return {
      ok: false,
      reason: "pose_yaw",
      guidanceMessage:
        pose.yawDeg > 0
          ? "Turn your head slightly right to look straight."
          : "Turn your head slightly left to look straight.",
      warningMessage: null,
      pose,
      faceBoxHeightRatio,
    };
  }

  if (Math.abs(pose.pitchDeg) >= CAMERA_POSE_LIMITS.maxPitchDeg) {
    return {
      ok: false,
      reason: "pose_pitch",
      guidanceMessage:
        pose.pitchDeg > 0
          ? "Lower your chin slightly."
          : "Raise your chin slightly.",
      warningMessage: null,
      pose,
      faceBoxHeightRatio,
    };
  }

  if (Math.abs(pose.rollDeg) >= CAMERA_POSE_LIMITS.maxRollDeg) {
    return {
      ok: false,
      reason: "pose_roll",
      guidanceMessage: "Keep your head level.",
      warningMessage: null,
      pose,
      faceBoxHeightRatio,
    };
  }

  return {
    ok: true,
    reason: "ok",
    guidanceMessage: "Hold still — capturing facial landmarks...",
    warningMessage: null,
    pose,
    faceBoxHeightRatio,
  };
}

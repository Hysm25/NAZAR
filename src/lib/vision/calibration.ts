import type { FrameVariantRecord, NormalizedLandmark, PoseAngles } from "@/lib/optical/types";
import { extractEulerFromMatrix } from "./pose-gate";

const ADULT_IRIS_DIAMETER_MM = 11.7;
const FALLBACK_CHEEK_WIDTH_MM = 136;

const IDX = {
  NASAL_BRIDGE: 168,
  CHEEK_LEFT: 234,
  CHEEK_RIGHT: 454,
  LEFT_IRIS_CENTER: 468,
  LEFT_IRIS_RIGHT: 469,
  LEFT_IRIS_TOP: 470,
  LEFT_IRIS_LEFT: 471,
  LEFT_IRIS_BOTTOM: 472,
  RIGHT_IRIS_CENTER: 473,
  RIGHT_IRIS_RIGHT: 474,
  RIGHT_IRIS_TOP: 475,
  RIGHT_IRIS_LEFT: 476,
  RIGHT_IRIS_BOTTOM: 477,
} as const;

export type CalibrationSource = "pd" | "iris" | "estimated-face";

export interface ScaleCalibrationResult {
  pxPerMm: number;
  source: CalibrationSource;
  cheekWidthMm: number | null;
}

export interface ComputePixelsPerMmInput {
  landmarks: NormalizedLandmark[];
  frameWidth: number;
  frameHeight: number;
  knownPdMm?: number | null;
}

function isFiniteLandmark(
  lm: NormalizedLandmark | undefined
): lm is NormalizedLandmark {
  return (
    lm !== undefined &&
    Number.isFinite(lm.x) &&
    Number.isFinite(lm.y)
  );
}

function pixelDist(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  frameWidth: number,
  frameHeight: number
): number {
  return Math.hypot((b.x - a.x) * frameWidth, (b.y - a.y) * frameHeight);
}

/**
 * Computes physical scale (`pxPerMm`) for a displayed video or image frame.
 * Priority:
 * 1. Verified/saved Pupillary Distance (PD in mm) between iris centers #468 and #473.
 * 2. Average adult iris diameter (11.7 mm) across landmarks 468-477.
 * 3. Cheekbone span fallback (~136 mm) when iris landmarks are absent.
 */
export function computePixelsPerMm(
  input: ComputePixelsPerMmInput
): ScaleCalibrationResult | null {
  const { landmarks, frameWidth, frameHeight, knownPdMm } = input;
  if (
    !Number.isFinite(frameWidth) ||
    !Number.isFinite(frameHeight) ||
    frameWidth <= 0 ||
    frameHeight <= 0
  ) {
    return null;
  }

  const cheekL = landmarks[IDX.CHEEK_LEFT];
  const cheekR = landmarks[IDX.CHEEK_RIGHT];
  const cheekSpanPx =
    isFiniteLandmark(cheekL) && isFiniteLandmark(cheekR)
      ? pixelDist(cheekL, cheekR, frameWidth, frameHeight)
      : 0;

  let pxPerMm: number | null = null;
  let source: CalibrationSource = "estimated-face";

  const lCenter = landmarks[IDX.LEFT_IRIS_CENTER];
  const rCenter = landmarks[IDX.RIGHT_IRIS_CENTER];
  const lRight = landmarks[IDX.LEFT_IRIS_RIGHT];
  const lTop = landmarks[IDX.LEFT_IRIS_TOP];
  const lLeft = landmarks[IDX.LEFT_IRIS_LEFT];
  const lBottom = landmarks[IDX.LEFT_IRIS_BOTTOM];
  const rRight = landmarks[IDX.RIGHT_IRIS_RIGHT];
  const rTop = landmarks[IDX.RIGHT_IRIS_TOP];
  const rLeft = landmarks[IDX.RIGHT_IRIS_LEFT];
  const rBottom = landmarks[IDX.RIGHT_IRIS_BOTTOM];

  if (
    landmarks.length >= 478 &&
    isFiniteLandmark(lCenter) &&
    isFiniteLandmark(rCenter)
  ) {
    const pdSpanPx = pixelDist(lCenter, rCenter, frameWidth, frameHeight);

    if (
      knownPdMm !== null &&
      knownPdMm !== undefined &&
      Number.isFinite(knownPdMm) &&
      knownPdMm >= 45 &&
      knownPdMm <= 80 &&
      pdSpanPx > 5
    ) {
      pxPerMm = pdSpanPx / knownPdMm;
      source = "pd";
    } else if (
      isFiniteLandmark(lRight) &&
      isFiniteLandmark(lLeft) &&
      isFiniteLandmark(lTop) &&
      isFiniteLandmark(lBottom) &&
      isFiniteLandmark(rRight) &&
      isFiniteLandmark(rLeft) &&
      isFiniteLandmark(rTop) &&
      isFiniteLandmark(rBottom)
    ) {
      const lDiam =
        (pixelDist(lRight, lLeft, frameWidth, frameHeight) +
          pixelDist(lTop, lBottom, frameWidth, frameHeight)) /
        2;
      const rDiam =
        (pixelDist(rRight, rLeft, frameWidth, frameHeight) +
          pixelDist(rTop, rBottom, frameWidth, frameHeight)) /
        2;
      const avgIrisPx = (lDiam + rDiam) / 2;
      if (Number.isFinite(avgIrisPx) && avgIrisPx > 1) {
        pxPerMm = avgIrisPx / ADULT_IRIS_DIAMETER_MM;
        source = "iris";
      }
    }
  }

  if (pxPerMm === null && cheekSpanPx > 10) {
    pxPerMm = cheekSpanPx / FALLBACK_CHEEK_WIDTH_MM;
    source = "estimated-face";
  }

  if (pxPerMm === null || !Number.isFinite(pxPerMm) || pxPerMm <= 0) {
    return null;
  }

  const cheekWidthMm =
    cheekSpanPx > 10 ? Math.round((cheekSpanPx / pxPerMm) * 10) / 10 : null;

  return {
    pxPerMm,
    source,
    cheekWidthMm,
  };
}

export interface VtoOverlayTransform {
  /** Bridge center X in displayed container coordinates (px) */
  anchorXPx: number;
  /** Bridge center Y in displayed container coordinates (px) */
  anchorYPx: number;
  /** Physical frame front width rendered at 1:1 scale (px) */
  frameWidthPx: number;
  /** Full asset box width accounting for transparent margins (px) */
  assetBoxWidthPx: number;
  /** Bridge vertical anchor ratio within the overlay box (0..1) */
  bridgeAnchorRatioY: number;
  /** Euler rotation angles in display coordinate space */
  pose: PoseAngles;
  /** Width difference vs detected cheekbone width (positive = wider than face) */
  widthDeltaVsFaceMm: number | null;
  widthFitNote: string | null;
}

export interface ComputeVtoTransformInput {
  landmarks: NormalizedLandmark[];
  matrixData?: ArrayLike<number> | null;
  frameWidth: number;
  frameHeight: number;
  pxPerMm: number;
  cheekWidthMm?: number | null;
  variant: Pick<
    FrameVariantRecord,
    "totalWidthMm" | "bridgeAnchorRatioY" | "assetFrameSpanRatio" | "frontOverlayUrl"
  >;
  mirrored?: boolean;
}

// Built-in VTO SVG frame front spans x=26..234 out of 260 viewBox (~0.80)
const DEFAULT_SVG_SPAN_RATIO = 0.8;

/**
 * Computes exact pixel placement, 1:1 physical width, and 3D rotation angles
 * for rendering an eyewear frame overlay over a detected face.
 */
export function computeVtoTransform(
  input: ComputeVtoTransformInput
): VtoOverlayTransform | null {
  const {
    landmarks,
    matrixData,
    frameWidth,
    frameHeight,
    pxPerMm,
    cheekWidthMm,
    variant,
    mirrored = true,
  } = input;

  const bridge = landmarks[IDX.NASAL_BRIDGE];
  if (
    !isFiniteLandmark(bridge) ||
    !Number.isFinite(frameWidth) ||
    frameWidth <= 0 ||
    !Number.isFinite(frameHeight) ||
    frameHeight <= 0 ||
    !Number.isFinite(pxPerMm) ||
    pxPerMm <= 0 ||
    !Number.isFinite(variant.totalWidthMm) ||
    variant.totalWidthMm <= 0
  ) {
    return null;
  }

  const rawXPx = bridge.x * frameWidth;
  const anchorXPx = mirrored ? frameWidth - rawXPx : rawXPx;
  const anchorYPx = bridge.y * frameHeight;

  const frameWidthPx = variant.totalWidthMm * pxPerMm;
  const rawSpanRatio = Number.isFinite(variant.assetFrameSpanRatio)
    ? variant.assetFrameSpanRatio
    : 0.9;
  const spanRatio = variant.frontOverlayUrl
    ? Math.max(0.2, Math.min(1, rawSpanRatio))
    : DEFAULT_SVG_SPAN_RATIO;
  const assetBoxWidthPx = frameWidthPx / spanRatio;
  const bridgeAnchorRatioY = Number.isFinite(variant.bridgeAnchorRatioY)
    ? Math.max(0, Math.min(1, variant.bridgeAnchorRatioY))
    : 0.35;

  const rawPose = extractEulerFromMatrix(matrixData) ?? {
    pitchDeg: 0,
    yawDeg: 0,
    rollDeg: 0,
  };

  // Flip yaw and roll when the webcam feed is horizontally mirrored
  const pose: PoseAngles = mirrored
    ? {
        pitchDeg: rawPose.pitchDeg,
        yawDeg: rawPose.yawDeg === 0 ? 0 : -rawPose.yawDeg,
        rollDeg: rawPose.rollDeg === 0 ? 0 : -rawPose.rollDeg,
      }
    : rawPose;

  let widthDeltaVsFaceMm: number | null = null;
  let widthFitNote: string | null = null;

  if (cheekWidthMm !== null && cheekWidthMm !== undefined && cheekWidthMm > 0) {
    widthDeltaVsFaceMm = Math.round((variant.totalWidthMm - cheekWidthMm) * 10) / 10;
    if (widthDeltaVsFaceMm > 8) {
      widthFitNote = `Wide fit (+${widthDeltaVsFaceMm}mm wider than cheekbones)`;
    } else if (widthDeltaVsFaceMm < -8) {
      widthFitNote = `Narrow fit (${widthDeltaVsFaceMm}mm narrower than cheekbones)`;
    } else {
      widthFitNote = "Proportional 1:1 width match";
    }
  }

  return {
    anchorXPx,
    anchorYPx,
    frameWidthPx,
    assetBoxWidthPx,
    bridgeAnchorRatioY,
    pose,
    widthDeltaVsFaceMm,
    widthFitNote,
  };
}

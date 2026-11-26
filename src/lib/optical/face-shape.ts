import type {
  FaceGeometryRatios,
  FaceShape,
  FaceShapeAnalysis,
  FaceShapeScore,
  NormalizedLandmark,
} from "./types";

const ADULT_IRIS_DIAMETER_MM = 11.7;
const PD_MIN_MM = 45;
const PD_MAX_MM = 80;

// MediaPipe FaceMesh landmark indices
const IDX = {
  FOREHEAD_TOP: 10,
  GLABELLA: 9,
  CHIN_BOTTOM: 152,
  FOREHEAD_LEFT: 54,
  FOREHEAD_RIGHT: 284,
  CHEEK_LEFT: 234,
  CHEEK_RIGHT: 454,
  JAW_LEFT: 172,
  JAW_RIGHT: 397,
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

interface Point2D {
  x: number;
  y: number;
}

function toIsotropic(lm: NormalizedLandmark, aspectRatio: number): Point2D {
  return { x: lm.x * aspectRatio, y: lm.y };
}

function dist2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Computes interior angle (in degrees) at vertex `b` formed by segments b->a and b->c.
 */
function angleDeg(a: Point2D, b: Point2D, c: Point2D): number {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const mag1 = Math.hypot(v1x, v1y);
  const mag2 = Math.hypot(v2x, v2y);
  if (mag1 === 0 || mag2 === 0) return 180;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (mag1 * mag2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function requireLandmark(
  landmarks: NormalizedLandmark[],
  index: number
): NormalizedLandmark {
  const lm = landmarks[index];
  if (!lm || !Number.isFinite(lm.x) || !Number.isFinite(lm.y)) {
    throw new Error(`Missing or non-finite facial landmark at index ${index}.`);
  }
  return lm;
}

/**
 * Averages multiple captured landmark frames element-wise to reduce per-frame jitter.
 */
export function averageLandmarks(
  frames: NormalizedLandmark[][]
): NormalizedLandmark[] {
  if (frames.length === 0) {
    throw new Error("Cannot average an empty landmark frame list.");
  }
  const expectedLen = frames[0].length;
  if (expectedLen === 0) {
    throw new Error("Landmark frame contains zero landmarks.");
  }
  for (const frame of frames) {
    if (frame.length !== expectedLen) {
      throw new Error(
        `Inconsistent landmark count across frames (expected ${expectedLen}, got ${frame.length}).`
      );
    }
  }

  const count = frames.length;
  const averaged: NormalizedLandmark[] = new Array(expectedLen);
  for (let i = 0; i < expectedLen; i++) {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let f = 0; f < count; f++) {
      sx += frames[f][i].x;
      sy += frames[f][i].y;
      sz += frames[f][i].z ?? 0;
    }
    averaged[i] = {
      x: sx / count,
      y: sy / count,
      z: sz / count,
    };
  }
  return averaged;
}

/**
 * Extracts aspect-ratio-normalized facial proportion ratios from 468/478 landmarks.
 * Multiplying `x` by `aspectRatio` (frameWidth / frameHeight) prevents non-square
 * cameras (16:9 desktop, 9:16 mobile) from skewing horizontal vs vertical geometry.
 */
export function extractFaceMeasurements(
  landmarks: NormalizedLandmark[],
  aspectRatio = 1
): FaceGeometryRatios {
  if (!Number.isFinite(aspectRatio) || aspectRatio <= 0) {
    throw new Error(`Invalid aspectRatio: ${aspectRatio}`);
  }

  const foreheadTop = toIsotropic(requireLandmark(landmarks, IDX.FOREHEAD_TOP), aspectRatio);
  const glabella = toIsotropic(requireLandmark(landmarks, IDX.GLABELLA), aspectRatio);
  const chin = toIsotropic(requireLandmark(landmarks, IDX.CHIN_BOTTOM), aspectRatio);
  const foreheadL = toIsotropic(requireLandmark(landmarks, IDX.FOREHEAD_LEFT), aspectRatio);
  const foreheadR = toIsotropic(requireLandmark(landmarks, IDX.FOREHEAD_RIGHT), aspectRatio);
  const cheekL = toIsotropic(requireLandmark(landmarks, IDX.CHEEK_LEFT), aspectRatio);
  const cheekR = toIsotropic(requireLandmark(landmarks, IDX.CHEEK_RIGHT), aspectRatio);
  const jawL = toIsotropic(requireLandmark(landmarks, IDX.JAW_LEFT), aspectRatio);
  const jawR = toIsotropic(requireLandmark(landmarks, IDX.JAW_RIGHT), aspectRatio);

  // MediaPipe #10 sits below the true hairline; extend upward along #9 -> #10 by 0.25x.
  const trichionEst: Point2D = {
    x: foreheadTop.x + 0.25 * (foreheadTop.x - glabella.x),
    y: foreheadTop.y + 0.25 * (foreheadTop.y - glabella.y),
  };

  const foreheadWidth = dist2D(foreheadL, foreheadR);
  const cheekboneWidth = dist2D(cheekL, cheekR);
  const jawWidth = dist2D(jawL, jawR);
  const faceLength = dist2D(trichionEst, chin);

  if (
    !Number.isFinite(cheekboneWidth) ||
    cheekboneWidth <= 1e-6 ||
    !Number.isFinite(foreheadWidth) ||
    foreheadWidth <= 1e-6 ||
    !Number.isFinite(faceLength) ||
    faceLength <= 1e-6
  ) {
    throw new Error(
      "Degenerate or non-finite facial landmark span (cheekbone/forehead/length)."
    );
  }

  const leftGonial = angleDeg(cheekL, jawL, chin);
  const rightGonial = angleDeg(cheekR, jawR, chin);

  return {
    lengthToCheek: faceLength / cheekboneWidth,
    foreheadToCheek: foreheadWidth / cheekboneWidth,
    jawToCheek: jawWidth / cheekboneWidth,
    jawToForehead: jawWidth / foreheadWidth,
    gonialAngleDeg: (leftGonial + rightGonial) / 2,
    chinAngleDeg: angleDeg(jawL, chin, jawR),
  };
}

interface ShapePrototype {
  shape: FaceShape;
  lengthToCheek: number;
  foreheadToCheek: number;
  jawToCheek: number;
  jawToForehead: number;
  gonialAngleDeg: number;
}

const SHAPE_PROTOTYPES: ShapePrototype[] = [
  {
    shape: "oval",
    lengthToCheek: 1.4,
    foreheadToCheek: 0.88,
    jawToCheek: 0.78,
    jawToForehead: 0.89,
    gonialAngleDeg: 138,
  },
  {
    shape: "round",
    lengthToCheek: 1.13,
    foreheadToCheek: 0.86,
    jawToCheek: 0.79,
    jawToForehead: 0.92,
    gonialAngleDeg: 148,
  },
  {
    shape: "square",
    lengthToCheek: 1.16,
    foreheadToCheek: 0.94,
    jawToCheek: 0.92,
    jawToForehead: 0.98,
    gonialAngleDeg: 122,
  },
  {
    shape: "heart",
    lengthToCheek: 1.32,
    foreheadToCheek: 0.98,
    jawToCheek: 0.68,
    jawToForehead: 0.69,
    gonialAngleDeg: 142,
  },
  {
    shape: "diamond",
    lengthToCheek: 1.36,
    foreheadToCheek: 0.79,
    jawToCheek: 0.72,
    jawToForehead: 0.91,
    gonialAngleDeg: 138,
  },
  {
    shape: "oblong",
    lengthToCheek: 1.62,
    foreheadToCheek: 0.92,
    jawToCheek: 0.89,
    jawToForehead: 0.97,
    gonialAngleDeg: 132,
  },
];

// Feature scales used so each geometric dimension contributes comparably to prototype distance
const FEATURE_SCALES = {
  lengthToCheek: 0.14,
  foreheadToCheek: 0.08,
  jawToCheek: 0.09,
  jawToForehead: 0.11,
  gonialAngleDeg: 12,
} as const;

function buildReasoning(primary: FaceShape, ratios: FaceGeometryRatios): string {
  const lRatio = ratios.lengthToCheek.toFixed(2);
  switch (primary) {
    case "oval":
      return `Balanced length-to-width ratio (${lRatio}) with gently tapered cheekbones and jawline.`;
    case "round":
      return `Compact facial length (${lRatio}x cheekbone width) with soft, curved jaw contours.`;
    case "square":
      return `Even forehead, cheekbone, and jaw widths with a defined jaw angle (${Math.round(
        ratios.gonialAngleDeg
      )}°).`;
    case "heart":
      return `Broader upper forehead tapering toward a narrower chin (jaw-to-forehead ${ratios.jawToForehead.toFixed(
        2
      )}).`;
    case "diamond":
      return `Cheekbones form the widest facial span with narrower forehead and jawline.`;
    case "oblong":
      return `Elongated facial proportions (${lRatio}x width) with balanced horizontal thirds.`;
  }
}

/**
 * Classifies face shape via soft Gaussian distance against 6 canonical facial prototypes.
 */
export function classifyFaceShape(
  landmarks: NormalizedLandmark[],
  aspectRatio = 1,
  source: FaceShapeAnalysis["source"] = "camera"
): FaceShapeAnalysis {
  const ratios = extractFaceMeasurements(landmarks, aspectRatio);

  const distances = SHAPE_PROTOTYPES.map((proto) => {
    const dLen = (ratios.lengthToCheek - proto.lengthToCheek) / FEATURE_SCALES.lengthToCheek;
    const dFore = (ratios.foreheadToCheek - proto.foreheadToCheek) / FEATURE_SCALES.foreheadToCheek;
    const dJaw = (ratios.jawToCheek - proto.jawToCheek) / FEATURE_SCALES.jawToCheek;
    const dTaper = (ratios.jawToForehead - proto.jawToForehead) / FEATURE_SCALES.jawToForehead;
    const dAngle = (ratios.gonialAngleDeg - proto.gonialAngleDeg) / FEATURE_SCALES.gonialAngleDeg;

    const distSq =
      1.35 * dLen * dLen +
      dFore * dFore +
      1.15 * dJaw * dJaw +
      1.15 * dTaper * dTaper +
      dAngle * dAngle;

    return {
      shape: proto.shape,
      distSq,
    };
  });

  // Shift by minDistSq so extreme inputs never underflow all prototypes to 0
  const minDistSq = Math.min(...distances.map((d) => d.distSq));
  const rawScores = distances.map((d) => ({
    shape: d.shape,
    weight: Math.exp(-0.5 * (d.distSq - minDistSq)),
  }));

  const sumWeight = rawScores.reduce((acc, s) => acc + s.weight, 0) || 1;
  const sorted: FaceShapeScore[] = rawScores
    .map((s) => ({
      shape: s.shape,
      probability: Math.round((s.weight / sumWeight) * 100) / 100,
    }))
    .sort((a, b) => b.probability - a.probability);

  const primary = sorted[0];
  const secondary = sorted[1] ?? sorted[0];

  return {
    primary: primary.shape,
    secondary: secondary.shape,
    confidence: primary.probability,
    secondaryConfidence: secondary.probability,
    scores: sorted,
    ratios,
    reasoning: buildReasoning(primary.shape, ratios),
    source,
  };
}

/**
 * Estimates Pupillary Distance (PD) in mm from MediaPipe iris landmarks (468-477),
 * calibrated using average adult iris diameter (11.7 mm) in aspect-ratio-corrected space.
 */
export function estimatePdFromIris(
  landmarks: NormalizedLandmark[],
  aspectRatio = 1
): number | null {
  if (
    landmarks.length < 478 ||
    !Number.isFinite(aspectRatio) ||
    aspectRatio <= 0
  ) {
    return null;
  }

  const lCenter = toIsotropic(landmarks[IDX.LEFT_IRIS_CENTER], aspectRatio);
  const lRight = toIsotropic(landmarks[IDX.LEFT_IRIS_RIGHT], aspectRatio);
  const lTop = toIsotropic(landmarks[IDX.LEFT_IRIS_TOP], aspectRatio);
  const lLeft = toIsotropic(landmarks[IDX.LEFT_IRIS_LEFT], aspectRatio);
  const lBottom = toIsotropic(landmarks[IDX.LEFT_IRIS_BOTTOM], aspectRatio);

  const rCenter = toIsotropic(landmarks[IDX.RIGHT_IRIS_CENTER], aspectRatio);
  const rRight = toIsotropic(landmarks[IDX.RIGHT_IRIS_RIGHT], aspectRatio);
  const rTop = toIsotropic(landmarks[IDX.RIGHT_IRIS_TOP], aspectRatio);
  const rLeft = toIsotropic(landmarks[IDX.RIGHT_IRIS_LEFT], aspectRatio);
  const rBottom = toIsotropic(landmarks[IDX.RIGHT_IRIS_BOTTOM], aspectRatio);

  const leftDiameter = (dist2D(lRight, lLeft) + dist2D(lTop, lBottom)) / 2;
  const rightDiameter = (dist2D(rRight, rLeft) + dist2D(rTop, rBottom)) / 2;
  const avgIrisDiameter = (leftDiameter + rightDiameter) / 2;

  if (!Number.isFinite(avgIrisDiameter) || avgIrisDiameter <= 1e-5) {
    return null;
  }

  const unitsPerMm = avgIrisDiameter / ADULT_IRIS_DIAMETER_MM;
  const pdMm = dist2D(lCenter, rCenter) / unitsPerMm;

  if (!Number.isFinite(pdMm) || pdMm < PD_MIN_MM || pdMm > PD_MAX_MM) {
    return null;
  }

  return Math.round(pdMm * 10) / 10;
}

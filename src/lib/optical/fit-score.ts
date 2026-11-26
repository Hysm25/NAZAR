import type {
  DimensionDelta,
  FaceShape,
  FitScoreResult,
  FitTier,
  FrameRecord,
  FrameVariantRecord,
  UserFrameReference,
} from "./types";

const WEIGHTS = {
  totalWidthMm: 0.35,
  bridgeWidthMm: 0.3,
  lensWidthMm: 0.2,
  templeLengthMm: 0.15,
} as const;

const BASE_TOLERANCE = {
  totalWidthMm: 6,
  bridgeWidthMm: 3,
  lensWidthMm: 4,
  templeLengthMm: 10,
} as const;

const MULTIFOCAL_MIN_LENS_HEIGHT_MM = 32;

function computePenalty(effectiveDiff: number, tolerance: number): number {
  if (effectiveDiff <= 0) return 0;
  return Math.min(1, Math.pow(effectiveDiff / tolerance, 1.5));
}

function resolveTier(score: number): FitTier {
  if (score >= 90) return "exact";
  if (score >= 75) return "comfortable";
  return "poor";
}

/**
 * Computes a weighted Fit Similarity Score (0-100) between a user's reference frame
 * and a candidate catalog frame variant, accounting for nose pads & spring hinges.
 */
export function computeFitScore(
  userRef: UserFrameReference,
  frame: Pick<FrameRecord, "hasAdjustableNosePads" | "hasSpringHinges">,
  variant: FrameVariantRecord
): FitScoreResult {
  const totalWidthDiff = variant.totalWidthMm - userRef.totalWidthMm;
  const bridgeDiff = variant.bridgeWidthMm - userRef.bridgeWidthMm;
  const lensDiff = variant.lensWidthMm - userRef.lensWidthMm;
  const templeDiff = variant.templeLengthMm - userRef.templeLengthMm;

  // Spring hinges allow +2mm extra upward frame width comfort without temple pinching
  const totalWidthTolerance =
    frame.hasSpringHinges && totalWidthDiff > 0
      ? BASE_TOLERANCE.totalWidthMm + 2
      : BASE_TOLERANCE.totalWidthMm;

  // Adjustable silicone nose pads forgive +/-2mm bridge variance vs rigid acetate bridges
  const bridgeTolerance = frame.hasAdjustableNosePads
    ? BASE_TOLERANCE.bridgeWidthMm + 2
    : BASE_TOLERANCE.bridgeWidthMm;

  const weightedPenalty =
    WEIGHTS.totalWidthMm *
      computePenalty(Math.abs(totalWidthDiff), totalWidthTolerance) +
    WEIGHTS.bridgeWidthMm *
      computePenalty(Math.abs(bridgeDiff), bridgeTolerance) +
    WEIGHTS.lensWidthMm *
      computePenalty(Math.abs(lensDiff), BASE_TOLERANCE.lensWidthMm) +
    WEIGHTS.templeLengthMm *
      computePenalty(Math.abs(templeDiff), BASE_TOLERANCE.templeLengthMm);

  const rawScore = Math.max(0, Math.min(100, Math.round((1 - weightedPenalty) * 100)));
  const multifocalCompatible = userRef.requiresMultifocal
    ? variant.lensHeightMm >= MULTIFOCAL_MIN_LENS_HEIGHT_MM
    : true;

  const deltas: DimensionDelta[] = [
    {
      key: "totalWidthMm",
      label: "Total Width",
      userValue: userRef.totalWidthMm,
      frameValue: variant.totalWidthMm,
      diffMm: totalWidthDiff,
    },
    {
      key: "bridgeWidthMm",
      label: "Bridge (DBL)",
      userValue: userRef.bridgeWidthMm,
      frameValue: variant.bridgeWidthMm,
      diffMm: bridgeDiff,
    },
    {
      key: "lensWidthMm",
      label: "Lens Width (A)",
      userValue: userRef.lensWidthMm,
      frameValue: variant.lensWidthMm,
      diffMm: lensDiff,
    },
    {
      key: "templeLengthMm",
      label: "Temple (T)",
      userValue: userRef.templeLengthMm,
      frameValue: variant.templeLengthMm,
      diffMm: templeDiff,
    },
  ];

  return {
    score: rawScore,
    tier: resolveTier(rawScore),
    multifocalCompatible,
    deltas,
  };
}

export interface RankedFrameItem {
  frame: FrameRecord;
  bestVariant: FrameVariantRecord;
  fit: FitScoreResult | null;
  faceMatch: boolean;
}

/**
 * Selects each frame's highest-scoring available variant for the user's profile
 * and sorts the catalog descending by Fit Score (falling back to face-shape match
 * priority when no frame size reference is set).
 */
export function rankCatalogByFit(
  frames: FrameRecord[],
  userRef: UserFrameReference | null,
  detectedFaceShape: FaceShape | null = null
): RankedFrameItem[] {
  const ranked = frames
    .filter((f) => f.variants.length > 0)
    .map((frame): RankedFrameItem => {
      const availableVariants = frame.variants.filter(
        (v) => v.stockQty - v.reservedQty > 0
      );
      const pool = availableVariants.length > 0 ? availableVariants : frame.variants;
      const faceMatch = detectedFaceShape
        ? frame.recommendedFaceShapes.includes(detectedFaceShape)
        : false;

      if (!userRef) {
        return {
          frame,
          bestVariant: pool[0],
          fit: null,
          faceMatch,
        };
      }

      let bestVariant = pool[0];
      let bestFit = computeFitScore(userRef, frame, bestVariant);

      for (let i = 1; i < pool.length; i++) {
        const candidate = pool[i];
        const candidateFit = computeFitScore(userRef, frame, candidate);
        if (candidateFit.score > bestFit.score) {
          bestVariant = candidate;
          bestFit = candidateFit;
        }
      }

      return {
        frame,
        bestVariant,
        fit: bestFit,
        faceMatch,
      };
    });

  if (!userRef) {
    if (!detectedFaceShape) return ranked;
    return ranked.sort((a, b) => Number(b.faceMatch) - Number(a.faceMatch));
  }

  return ranked.sort((a, b) => {
    const compatA = a.fit?.multifocalCompatible ? 1 : 0;
    const compatB = b.fit?.multifocalCompatible ? 1 : 0;
    if (compatA !== compatB) return compatB - compatA;
    const scoreDiff = (b.fit?.score ?? 0) - (a.fit?.score ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    return Number(b.faceMatch) - Number(a.faceMatch);
  });
}

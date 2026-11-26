export type FrameShape =
  | "rectangular"
  | "square"
  | "round"
  | "oval"
  | "aviator"
  | "cat_eye"
  | "browline"
  | "geometric";

export type FrameMaterial = "acetate" | "metal" | "titanium" | "mixed";

export type FaceShape =
  | "oval"
  | "round"
  | "square"
  | "heart"
  | "diamond"
  | "oblong";

export type PaymentMethod = "cod" | "instapay" | "vodafone_cash";

export type OrderStatus =
  | "pending_payment_review"
  | "confirmed"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

export interface NormalizedLandmark {
  x: number;
  y: number;
  z?: number;
}

export interface PoseAngles {
  pitchDeg: number;
  yawDeg: number;
  rollDeg: number;
}

export interface FaceGeometryRatios {
  lengthToCheek: number;
  foreheadToCheek: number;
  jawToCheek: number;
  jawToForehead: number;
  gonialAngleDeg: number;
  chinAngleDeg: number;
}

export interface FaceShapeScore {
  shape: FaceShape;
  probability: number;
}

export interface FaceShapeAnalysis {
  primary: FaceShape;
  secondary: FaceShape;
  confidence: number;
  secondaryConfidence: number;
  scores: FaceShapeScore[];
  ratios: FaceGeometryRatios;
  reasoning: string;
  source: "camera" | "photo" | "quiz";
}

export interface FaceShapeRecommendationGuide {
  label: string;
  recommendedFrames: FrameShape[];
  summary: string;
}

export const FACE_SHAPE_RECOMMENDATIONS: Record<
  FaceShape,
  FaceShapeRecommendationGuide
> = {
  oval: {
    label: "Oval",
    recommendedFrames: ["rectangular", "square", "aviator", "geometric", "round"],
    summary:
      "Balanced facial thirds and softly tapered jaw allow almost any proportional silhouette.",
  },
  round: {
    label: "Round",
    recommendedFrames: ["rectangular", "square", "browline", "cat_eye", "geometric"],
    summary:
      "Angular bridges and crisp horizontal lines add definition and lengthen softer curves.",
  },
  square: {
    label: "Square",
    recommendedFrames: ["round", "oval", "aviator", "cat_eye"],
    summary:
      "Curved lenses and slim metal rims soften a strong jawline and balanced forehead-to-jaw width.",
  },
  heart: {
    label: "Heart",
    recommendedFrames: ["aviator", "round", "oval", "cat_eye"],
    summary:
      "Lighter rims and bottom-balanced silhouettes offset a wider forehead and narrower chin.",
  },
  diamond: {
    label: "Diamond",
    recommendedFrames: ["cat_eye", "oval", "browline", "round"],
    summary:
      "Upswept or softly rounded tops highlight high cheekbones while balancing narrower temples and jaw.",
  },
  oblong: {
    label: "Oblong",
    recommendedFrames: ["square", "aviator", "browline", "round"],
    summary:
      "Taller lens heights and bold bridges add horizontal balance to longer facial proportions.",
  },
};

export interface UserFrameReference {
  /** Lens width A in mm (38-65) */
  lensWidthMm: number;
  /** Bridge width DBL in mm (12-26) */
  bridgeWidthMm: number;
  /** Temple length T in mm (120-160) */
  templeLengthMm: number;
  /** Explicit or estimated hinge-to-hinge Total Frame Width in mm */
  totalWidthMm: number;
  /** Optional material hint used when estimating totalWidthMm */
  materialHint?: FrameMaterial;
  /** Whether the user wears progressive/multifocal lenses (requires >= 32mm lens height) */
  requiresMultifocal?: boolean;
}

export interface FrameVariantRecord {
  id: string;
  frameId: string;
  sku: string;
  colorName: string;
  colorHex: string;
  priceEgp: number;
  stockQty: number;
  reservedQty: number;
  binLocation: string;
  lensWidthMm: number;
  bridgeWidthMm: number;
  templeLengthMm: number;
  lensHeightMm: number;
  totalWidthMm: number;
  bridgeAnchorRatioY: number;
  assetFrameSpanRatio: number;
  frontOverlayUrl: string | null;
  model3dUrl: string | null;
}

export interface FrameRecord {
  id: string;
  slug: string;
  name: string;
  brand: string;
  shape: FrameShape;
  material: FrameMaterial;
  description: string;
  hasAdjustableNosePads: boolean;
  hasSpringHinges: boolean;
  recommendedFaceShapes: FaceShape[];
  variants: FrameVariantRecord[];
}

export type FitTier = "exact" | "comfortable" | "poor";

export interface DimensionDelta {
  key: "totalWidthMm" | "bridgeWidthMm" | "lensWidthMm" | "templeLengthMm";
  label: string;
  userValue: number;
  frameValue: number;
  diffMm: number;
}

export interface FitScoreResult {
  score: number;
  tier: FitTier;
  multifocalCompatible: boolean;
  deltas: DimensionDelta[];
}

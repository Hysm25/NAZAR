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

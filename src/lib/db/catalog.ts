import { eq } from "drizzle-orm";
import type { FrameRecord, FrameVariantRecord } from "@/lib/optical/types";
import { getDb } from "./index";
import { frames, frameVariants } from "./schema";
import { SEED_FRAMES } from "./seed-data";

export interface CatalogResult {
  frames: FrameRecord[];
  source: "postgres" | "seed-fallback";
}

/**
 * Fetches all frames with variants from PostgreSQL when DATABASE_URL is configured.
 * Uses local seed catalog only when DATABASE_URL is unset so development works without a DB server.
 */
export async function getAllFrames(): Promise<CatalogResult> {
  const db = getDb();
  if (!db) {
    return { frames: SEED_FRAMES, source: "seed-fallback" };
  }

  const frameRows = await db.select().from(frames);
  const variantRows = await db.select().from(frameVariants);

  const variantsByFrameId = new Map<string, FrameVariantRecord[]>();
  for (const v of variantRows) {
    const list = variantsByFrameId.get(v.frameId) ?? [];
    list.push({
      id: v.id,
      frameId: v.frameId,
      sku: v.sku,
      colorName: v.colorName,
      colorHex: v.colorHex,
      priceEgp: v.priceEgp,
      stockQty: v.stockQty,
      reservedQty: v.reservedQty,
      binLocation: v.binLocation,
      lensWidthMm: v.lensWidthMm,
      bridgeWidthMm: v.bridgeWidthMm,
      templeLengthMm: v.templeLengthMm,
      lensHeightMm: v.lensHeightMm,
      totalWidthMm: v.totalWidthMm,
      bridgeAnchorRatioY: v.bridgeAnchorRatioY,
      assetFrameSpanRatio: v.assetFrameSpanRatio,
      frontOverlayUrl: v.frontOverlayUrl,
      model3dUrl: v.model3dUrl,
    });
    variantsByFrameId.set(v.frameId, list);
  }

  return {
    source: "postgres",
    frames: frameRows.map((f) => ({
      id: f.id,
      slug: f.slug,
      name: f.name,
      brand: f.brand,
      shape: f.shape,
      material: f.material,
      description: f.description,
      hasAdjustableNosePads: f.hasAdjustableNosePads,
      hasSpringHinges: f.hasSpringHinges,
      recommendedFaceShapes: f.recommendedFaceShapes,
      variants: variantsByFrameId.get(f.id) ?? [],
    })),
  };
}

export async function getFrameBySlug(
  slug: string
): Promise<{ frame: FrameRecord | null; source: "postgres" | "seed-fallback" }> {
  const db = getDb();
  if (!db) {
    return {
      frame: SEED_FRAMES.find((f) => f.slug === slug) ?? null,
      source: "seed-fallback",
    };
  }

  const [f] = await db.select().from(frames).where(eq(frames.slug, slug));
  if (!f) return { frame: null, source: "postgres" };

  const variantRows = await db
    .select()
    .from(frameVariants)
    .where(eq(frameVariants.frameId, f.id));

  return {
    source: "postgres",
    frame: {
      id: f.id,
      slug: f.slug,
      name: f.name,
      brand: f.brand,
      shape: f.shape,
      material: f.material,
      description: f.description,
      hasAdjustableNosePads: f.hasAdjustableNosePads,
      hasSpringHinges: f.hasSpringHinges,
      recommendedFaceShapes: f.recommendedFaceShapes,
      variants: variantRows,
    },
  };
}

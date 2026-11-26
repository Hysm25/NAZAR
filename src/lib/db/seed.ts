import { getDb } from "./index";
import { frames, frameVariants } from "./schema";
import { SEED_FRAMES } from "./seed-data";

async function main() {
  const db = getDb();
  if (!db) {
    console.error(
      "DATABASE_URL is not set. Copy .env.example to .env and provide a PostgreSQL URL."
    );
    process.exit(1);
  }

  console.log(`Seeding ${SEED_FRAMES.length} eyewear frames...`);

  for (const frame of SEED_FRAMES) {
    await db
      .insert(frames)
      .values({
        id: frame.id,
        slug: frame.slug,
        name: frame.name,
        brand: frame.brand,
        shape: frame.shape,
        material: frame.material,
        description: frame.description,
        hasAdjustableNosePads: frame.hasAdjustableNosePads,
        hasSpringHinges: frame.hasSpringHinges,
        recommendedFaceShapes: frame.recommendedFaceShapes,
      })
      .onConflictDoUpdate({
        target: frames.slug,
        set: {
          name: frame.name,
          brand: frame.brand,
          shape: frame.shape,
          material: frame.material,
          description: frame.description,
          hasAdjustableNosePads: frame.hasAdjustableNosePads,
          hasSpringHinges: frame.hasSpringHinges,
          recommendedFaceShapes: frame.recommendedFaceShapes,
          updatedAt: new Date(),
        },
      });

    for (const variant of frame.variants) {
      await db
        .insert(frameVariants)
        .values({
          id: variant.id,
          frameId: frame.id,
          sku: variant.sku,
          colorName: variant.colorName,
          colorHex: variant.colorHex,
          priceEgp: variant.priceEgp,
          stockQty: variant.stockQty,
          reservedQty: variant.reservedQty,
          binLocation: variant.binLocation,
          lensWidthMm: variant.lensWidthMm,
          bridgeWidthMm: variant.bridgeWidthMm,
          templeLengthMm: variant.templeLengthMm,
          lensHeightMm: variant.lensHeightMm,
          totalWidthMm: variant.totalWidthMm,
          bridgeAnchorRatioY: variant.bridgeAnchorRatioY,
          assetFrameSpanRatio: variant.assetFrameSpanRatio,
          frontOverlayUrl: variant.frontOverlayUrl,
          model3dUrl: variant.model3dUrl,
        })
        .onConflictDoUpdate({
          target: frameVariants.sku,
          set: {
            colorName: variant.colorName,
            colorHex: variant.colorHex,
            priceEgp: variant.priceEgp,
            binLocation: variant.binLocation,
            lensWidthMm: variant.lensWidthMm,
            bridgeWidthMm: variant.bridgeWidthMm,
            templeLengthMm: variant.templeLengthMm,
            lensHeightMm: variant.lensHeightMm,
            totalWidthMm: variant.totalWidthMm,
          },
        });
    }
  }

  console.log("Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to seed database:", err);
  process.exit(1);
});

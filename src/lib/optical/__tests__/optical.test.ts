import { describe, expect, test } from "bun:test";
import { SEED_FRAMES } from "@/lib/db/seed-data";
import { computeFitScore, rankCatalogByFit } from "../fit-score";
import { estimateTotalFrameWidth, parseTempleCode } from "../parser";
import type { FrameRecord, FrameVariantRecord, UserFrameReference } from "../types";

describe("parseTempleCode", () => {
  test("parses standard space, dash, box, and slash formats", () => {
    for (const input of ["52 18 140", "52-18-140", "52□18-140", "52/18/140"]) {
      const res = parseTempleCode(input);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data.lensWidthMm).toBe(52);
        expect(res.data.bridgeWidthMm).toBe(18);
        expect(res.data.templeLengthMm).toBe(140);
        expect(res.data.totalWidthMm).toBe(136);
      }
    }
  });

  test("extracts optical triplet when preceded by brand/color codes", () => {
    const res = parseTempleCode("RB5154 2000 51□21 145", {
      materialHint: "mixed",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.lensWidthMm).toBe(51);
      expect(res.data.bridgeWidthMm).toBe(21);
      expect(res.data.templeLengthMm).toBe(145);
      expect(res.data.totalWidthMm).toBe(
        estimateTotalFrameWidth(51, 21, "mixed")
      );
    }
  });

  test("rejects incomplete or out-of-range inputs", () => {
    expect(parseTempleCode("").ok).toBe(false);
    expect(parseTempleCode("52-18").ok).toBe(false);
    expect(parseTempleCode("99-18-140").ok).toBe(false);
    expect(parseTempleCode("52-18-210").ok).toBe(false);
  });
});

describe("computeFitScore", () => {
  const baseUser: UserFrameReference = {
    lensWidthMm: 52,
    bridgeWidthMm: 18,
    templeLengthMm: 140,
    totalWidthMm: 136,
    materialHint: "acetate",
    requiresMultifocal: false,
  };

  const baseFrame: Pick<FrameRecord, "hasAdjustableNosePads" | "hasSpringHinges"> = {
    hasAdjustableNosePads: false,
    hasSpringHinges: false,
  };

  const exactVariant: FrameVariantRecord = {
    id: "v1",
    frameId: "f1",
    sku: "SKU-1",
    colorName: "Black",
    colorHex: "#000",
    priceEgp: 1500,
    stockQty: 5,
    reservedQty: 0,
    binLocation: "Rack-A / Box-01",
    lensWidthMm: 52,
    bridgeWidthMm: 18,
    templeLengthMm: 140,
    lensHeightMm: 38,
    totalWidthMm: 136,
    bridgeAnchorRatioY: 0.35,
    assetFrameSpanRatio: 0.9,
    frontOverlayUrl: null,
    model3dUrl: null,
  };

  test("scores 100 and exact tier for identical measurements", () => {
    const result = computeFitScore(baseUser, baseFrame, exactVariant);
    expect(result.score).toBe(100);
    expect(result.tier).toBe("exact");
    expect(result.multifocalCompatible).toBe(true);
    expect(result.deltas.every((d) => d.diffMm === 0)).toBe(true);
  });

  test("adjustable nose pads soften bridge mismatch penalty", () => {
    const bridgeMismatch = { ...exactVariant, bridgeWidthMm: 21 };
    const rigid = computeFitScore(baseUser, baseFrame, bridgeMismatch);
    const padded = computeFitScore(
      baseUser,
      { ...baseFrame, hasAdjustableNosePads: true },
      bridgeMismatch
    );
    expect(padded.score).toBeGreaterThan(rigid.score);
  });

  test("spring hinges soften positive total width mismatch", () => {
    const widerVariant = { ...exactVariant, totalWidthMm: 141 };
    const rigid = computeFitScore(baseUser, baseFrame, widerVariant);
    const sprung = computeFitScore(
      baseUser,
      { ...baseFrame, hasSpringHinges: true },
      widerVariant
    );
    expect(sprung.score).toBeGreaterThan(rigid.score);
  });

  test("flags shallow lens heights when user requires multifocal lenses", () => {
    const shallowVariant = { ...exactVariant, lensHeightMm: 28 };
    const res = computeFitScore(
      { ...baseUser, requiresMultifocal: true },
      baseFrame,
      shallowVariant
    );
    expect(res.multifocalCompatible).toBe(false);
  });
});

describe("rankCatalogByFit", () => {
  test("ranks Cairo Architect 52-18-140 first for matching 52-18-140 user input", () => {
    const parsed = parseTempleCode("52-18-140", { materialHint: "acetate" });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const ranked = rankCatalogByFit(SEED_FRAMES, parsed.data);
    expect(ranked[0].frame.slug).toBe("cairo-architect-acetate");
    expect(ranked[0].bestVariant.sku).toBe("NO-CA-BLK-52");
    expect((ranked[0].fit?.score ?? 0) >= 90).toBe(true);
  });
});

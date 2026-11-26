import { describe, expect, test } from "bun:test";
import type { FrameVariantRecord, NormalizedLandmark } from "@/lib/optical/types";
import { computePixelsPerMm, computeVtoTransform } from "../calibration";

function buildCalibrationLandmarks(
  frameW: number,
  frameH: number,
  cheekPx = 280,
  pdPx = 126,
  irisDiamPx = 23.4
): NormalizedLandmark[] {
  const lms: NormalizedLandmark[] = Array.from({ length: 478 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
  }));

  lms[168] = { x: 0.5, y: 0.44, z: 0 }; // nasal bridge
  lms[234] = { x: 0.5 - cheekPx / (2 * frameW), y: 0.5, z: 0 };
  lms[454] = { x: 0.5 + cheekPx / (2 * frameW), y: 0.5, z: 0 };

  const halfPdNorm = pdPx / (2 * frameW);
  const rX = irisDiamPx / (2 * frameW);
  const rY = irisDiamPx / (2 * frameH);

  lms[468] = { x: 0.5 - halfPdNorm, y: 0.44, z: 0 };
  lms[469] = { x: 0.5 - halfPdNorm + rX, y: 0.44, z: 0 };
  lms[470] = { x: 0.5 - halfPdNorm, y: 0.44 - rY, z: 0 };
  lms[471] = { x: 0.5 - halfPdNorm - rX, y: 0.44, z: 0 };
  lms[472] = { x: 0.5 - halfPdNorm, y: 0.44 + rY, z: 0 };

  lms[473] = { x: 0.5 + halfPdNorm, y: 0.44, z: 0 };
  lms[474] = { x: 0.5 + halfPdNorm + rX, y: 0.44, z: 0 };
  lms[475] = { x: 0.5 + halfPdNorm, y: 0.44 - rY, z: 0 };
  lms[476] = { x: 0.5 + halfPdNorm - rX, y: 0.44, z: 0 };
  lms[477] = { x: 0.5 + halfPdNorm, y: 0.44 + rY, z: 0 };

  return lms;
}

const makeVariant = (totalWidthMm: number): FrameVariantRecord => ({
  id: "v-1",
  frameId: "f-1",
  sku: `SKU-${totalWidthMm}`,
  colorName: "Black",
  colorHex: "#18181b",
  priceEgp: 1500,
  stockQty: 5,
  reservedQty: 0,
  binLocation: "Rack-A / Box-01",
  lensWidthMm: 52,
  bridgeWidthMm: 18,
  templeLengthMm: 140,
  lensHeightMm: 38,
  totalWidthMm,
  bridgeAnchorRatioY: 0.35,
  assetFrameSpanRatio: 0.9,
  frontOverlayUrl: null,
  model3dUrl: null,
});

describe("computePixelsPerMm", () => {
  test("prefers knownPdMm when valid, else falls back to 11.7mm iris calibration", () => {
    const lms = buildCalibrationLandmarks(1280, 720, 280, 126, 23.4);

    // 126 px / 63 mm = 2.0 px/mm
    const pdCalib = computePixelsPerMm({
      landmarks: lms,
      frameWidth: 1280,
      frameHeight: 720,
      knownPdMm: 63,
    });
    expect(pdCalib?.source).toBe("pd");
    expect(pdCalib?.pxPerMm).toBeCloseTo(2.0, 2);
    expect(pdCalib?.cheekWidthMm).toBeCloseTo(140, 1);

    // 23.4 px / 11.7 mm = 2.0 px/mm
    const irisCalib = computePixelsPerMm({
      landmarks: lms,
      frameWidth: 1280,
      frameHeight: 720,
      knownPdMm: null,
    });
    expect(irisCalib?.source).toBe("iris");
    expect(irisCalib?.pxPerMm).toBeCloseTo(2.0, 2);
  });

  test("falls back to cheek width when iris landmarks are absent", () => {
    const lms = buildCalibrationLandmarks(720, 1280, 272).slice(0, 468);
    const fallback = computePixelsPerMm({
      landmarks: lms,
      frameWidth: 720,
      frameHeight: 1280,
    });
    expect(fallback?.source).toBe("estimated-face");
    expect(fallback?.pxPerMm).toBeCloseTo(2.0, 2);
  });

  test("falls back from invalid knownPdMm (<45, >80, NaN) to iris and returns null on invalid dims or sparse landmarks", () => {
    const lms = buildCalibrationLandmarks(1280, 720, 280, 126, 23.4);

    for (const badPd of [40, 85, Number.NaN]) {
      const res = computePixelsPerMm({
        landmarks: lms,
        frameWidth: 1280,
        frameHeight: 720,
        knownPdMm: badPd,
      });
      expect(res?.source).toBe("iris");
    }

    expect(
      computePixelsPerMm({ landmarks: lms, frameWidth: 0, frameHeight: 720 })
    ).toBeNull();
    expect(
      computePixelsPerMm({
        landmarks: lms,
        frameWidth: 1280,
        frameHeight: Number.NaN,
      })
    ).toBeNull();
    expect(
      computePixelsPerMm({ landmarks: [], frameWidth: 1280, frameHeight: 720 })
    ).toBeNull();

    // Sparse array with undefined iris entry falls back safely without throwing
    const sparse = [...lms];
    // @ts-expect-error intentional sparse hole test
    sparse[470] = undefined;
    const sparseRes = computePixelsPerMm({
      landmarks: sparse,
      frameWidth: 1280,
      frameHeight: 720,
    });
    expect(sparseRes?.source).toBe("estimated-face");
  });
});

describe("computeVtoTransform", () => {
  test("scales rendered frameWidthPx proportionally to totalWidthMm (128mm vs 146mm)", () => {
    const lms = buildCalibrationLandmarks(1280, 720, 272); // cheek = 136mm at 2 px/mm
    const narrow = computeVtoTransform({
      landmarks: lms,
      frameWidth: 1280,
      frameHeight: 720,
      pxPerMm: 2,
      cheekWidthMm: 136,
      variant: makeVariant(128),
    });
    const wide = computeVtoTransform({
      landmarks: lms,
      frameWidth: 1280,
      frameHeight: 720,
      pxPerMm: 2,
      cheekWidthMm: 136,
      variant: makeVariant(146),
    });

    expect(narrow?.frameWidthPx).toBe(256);
    expect(wide?.frameWidthPx).toBe(292);
    expect((wide?.frameWidthPx ?? 0) / (narrow?.frameWidthPx ?? 1)).toBeCloseTo(
      146 / 128,
      5
    );
    expect(narrow?.widthFitNote).toContain("Proportional");
    expect(wide?.widthFitNote).toContain("Wide fit");
  });

  test("mirrors anchorXPx and yaw/roll signs when webcam is mirrored", () => {
    const lms = buildCalibrationLandmarks(1000, 500);
    lms[168] = { x: 0.4, y: 0.5, z: 0 };

    const rad = (10 * Math.PI) / 180;
    const ry = [
      Math.cos(rad), 0, -Math.sin(rad), 0,
      0, 1, 0, 0,
      Math.sin(rad), 0, Math.cos(rad), 0,
      0, 0, 0, 1,
    ];

    const mirrored = computeVtoTransform({
      landmarks: lms,
      matrixData: ry,
      frameWidth: 1000,
      frameHeight: 500,
      pxPerMm: 2,
      variant: makeVariant(136),
      mirrored: true,
    });
    const unmirrored = computeVtoTransform({
      landmarks: lms,
      matrixData: ry,
      frameWidth: 1000,
      frameHeight: 500,
      pxPerMm: 2,
      variant: makeVariant(136),
      mirrored: false,
    });

    expect(mirrored?.anchorXPx).toBe(600);
    expect(unmirrored?.anchorXPx).toBe(400);
    expect(mirrored?.pose.yawDeg).toBe(-(unmirrored?.pose.yawDeg ?? 0));
  });

  test("handles rollDeg mirroring, narrow fit notes, frontOverlayUrl span clamping, and invalid inputs", () => {
    const lms = buildCalibrationLandmarks(1000, 500);
    const rad = (6 * Math.PI) / 180;
    const rz = [
      Math.cos(rad), Math.sin(rad), 0, 0,
      -Math.sin(rad), Math.cos(rad), 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1,
    ];

    const narrowMirrored = computeVtoTransform({
      landmarks: lms,
      matrixData: rz,
      frameWidth: 1000,
      frameHeight: 500,
      pxPerMm: 2,
      cheekWidthMm: 145,
      variant: {
        ...makeVariant(128),
        frontOverlayUrl: "https://cdn.example.com/frame.png",
        assetFrameSpanRatio: 0.05, // clamped up to 0.2
      },
      mirrored: true,
    });
    expect(narrowMirrored?.pose.rollDeg).toBeCloseTo(-6, 1);
    expect(narrowMirrored?.widthFitNote).toContain("Narrow fit");
    expect(narrowMirrored?.assetBoxWidthPx).toBeCloseTo(256 / 0.2, 4);

    // Null matrixData defaults pose to zero
    const noMatrix = computeVtoTransform({
      landmarks: lms,
      matrixData: null,
      frameWidth: 1000,
      frameHeight: 500,
      pxPerMm: 2,
      variant: {
        ...makeVariant(136),
        frontOverlayUrl: "https://cdn.example.com/frame.png",
        assetFrameSpanRatio: Number.NaN, // falls back to 0.9
      },
    });
    expect(noMatrix?.pose).toEqual({ pitchDeg: 0, yawDeg: 0, rollDeg: 0 });
    expect(noMatrix?.assetBoxWidthPx).toBeCloseTo(272 / 0.9, 4);

    // Invalid bounds return null instead of NaN
    expect(
      computeVtoTransform({
        landmarks: lms,
        frameWidth: 0,
        frameHeight: 500,
        pxPerMm: 2,
        variant: makeVariant(136),
      })
    ).toBeNull();
    expect(
      computeVtoTransform({
        landmarks: lms,
        frameWidth: 1000,
        frameHeight: 500,
        pxPerMm: Number.NaN,
        variant: makeVariant(136),
      })
    ).toBeNull();
  });
});

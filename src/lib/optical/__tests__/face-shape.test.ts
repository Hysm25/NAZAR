import { describe, expect, test } from "bun:test";
import { SEED_FRAMES } from "@/lib/db/seed-data";
import {
  averageLandmarks,
  classifyFaceShape,
  estimatePdFromIris,
  extractFaceMeasurements,
} from "../face-shape";
import { parseTempleCode } from "../parser";
import { rankCatalogByFit } from "../fit-score";
import type { FaceShape, NormalizedLandmark } from "../types";
import {
  evaluateQualityGate,
  extractEulerFromMatrix,
} from "@/lib/vision/pose-gate";
import { sanitizePdMm } from "@/stores/fit-profile";

interface FaceFixtureSpec {
  cheekHalfW: number;
  foreheadHalfW: number;
  jawHalfW: number;
  /** Visible #10 -> #152 distance; trichion extension adds 0.25 * (glabella->#10) */
  topY: number;
  glabellaY: number;
  chinY: number;
  jawY: number;
}

/**
 * Builds a synthetic 478-landmark frontal face fixture centered at (0.5, 0.5).
 */
function buildFaceFixture(spec: FaceFixtureSpec): NormalizedLandmark[] {
  const landmarks: NormalizedLandmark[] = Array.from({ length: 478 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
  }));

  landmarks[10] = { x: 0.5, y: spec.topY, z: 0 };
  landmarks[9] = { x: 0.5, y: spec.glabellaY, z: 0 };
  landmarks[152] = { x: 0.5, y: spec.chinY, z: 0 };

  landmarks[54] = { x: 0.5 - spec.foreheadHalfW, y: spec.topY + 0.04, z: 0 };
  landmarks[284] = { x: 0.5 + spec.foreheadHalfW, y: spec.topY + 0.04, z: 0 };

  landmarks[234] = { x: 0.5 - spec.cheekHalfW, y: 0.5, z: 0 };
  landmarks[454] = { x: 0.5 + spec.cheekHalfW, y: 0.5, z: 0 };

  landmarks[172] = { x: 0.5 - spec.jawHalfW, y: spec.jawY, z: 0 };
  landmarks[397] = { x: 0.5 + spec.jawHalfW, y: spec.jawY, z: 0 };

  // Iris landmarks matching ~63mm PD and 11.7mm iris diameter
  // Total cheek width ~140mm -> 0.34 units => ~0.00243 units/mm
  const irisRadius = (11.7 / 2) * 0.00243;
  const halfPd = (63 / 2) * 0.00243;
  const eyeY = 0.44;

  landmarks[468] = { x: 0.5 - halfPd, y: eyeY, z: 0 };
  landmarks[469] = { x: 0.5 - halfPd + irisRadius, y: eyeY, z: 0 };
  landmarks[470] = { x: 0.5 - halfPd, y: eyeY - irisRadius, z: 0 };
  landmarks[471] = { x: 0.5 - halfPd - irisRadius, y: eyeY, z: 0 };
  landmarks[472] = { x: 0.5 - halfPd, y: eyeY + irisRadius, z: 0 };

  landmarks[473] = { x: 0.5 + halfPd, y: eyeY, z: 0 };
  landmarks[474] = { x: 0.5 + halfPd + irisRadius, y: eyeY, z: 0 };
  landmarks[475] = { x: 0.5 + halfPd, y: eyeY - irisRadius, z: 0 };
  landmarks[476] = { x: 0.5 + halfPd - irisRadius, y: eyeY, z: 0 };
  landmarks[477] = { x: 0.5 + halfPd, y: eyeY + irisRadius, z: 0 };

  return landmarks;
}

/**
 * Re-projects a 1:1 isotropic fixture onto a frame of given aspectRatio
 * (e.g. 16/9 desktop or 9/16 mobile) by inversely scaling X coordinates around 0.5.
 */
function projectToAspectRatio(
  landmarks: NormalizedLandmark[],
  aspectRatio: number
): NormalizedLandmark[] {
  return landmarks.map((lm) => ({
    x: 0.5 + (lm.x - 0.5) / aspectRatio,
    y: lm.y,
    z: lm.z,
  }));
}

const SHAPE_FIXTURES: Record<FaceShape, FaceFixtureSpec> = {
  oval: {
    cheekHalfW: 0.17,
    foreheadHalfW: 0.15,
    jawHalfW: 0.132,
    topY: 0.30,
    glabellaY: 0.42,
    chinY: 0.745,
    jawY: 0.65,
  },
  round: {
    cheekHalfW: 0.2,
    foreheadHalfW: 0.172,
    jawHalfW: 0.158,
    topY: 0.31,
    glabellaY: 0.41,
    chinY: 0.73,
    jawY: 0.65,
  },
  square: {
    cheekHalfW: 0.19,
    foreheadHalfW: 0.18,
    jawHalfW: 0.176,
    topY: 0.31,
    glabellaY: 0.41,
    chinY: 0.73,
    jawY: 0.695,
  },
  heart: {
    cheekHalfW: 0.18,
    foreheadHalfW: 0.178,
    jawHalfW: 0.122,
    topY: 0.3,
    glabellaY: 0.41,
    chinY: 0.745,
    jawY: 0.64,
  },
  diamond: {
    cheekHalfW: 0.19,
    foreheadHalfW: 0.148,
    jawHalfW: 0.136,
    topY: 0.3,
    glabellaY: 0.41,
    chinY: 0.75,
    jawY: 0.65,
  },
  oblong: {
    cheekHalfW: 0.155,
    foreheadHalfW: 0.143,
    jawHalfW: 0.138,
    topY: 0.26,
    glabellaY: 0.38,
    chinY: 0.73,
    jawY: 0.67,
  },
};

describe("classifyFaceShape", () => {
  for (const [expectedShape, spec] of Object.entries(SHAPE_FIXTURES) as Array<
    [FaceShape, FaceFixtureSpec]
  >) {
    test(`correctly classifies synthetic ${expectedShape} face`, () => {
      const fixture = buildFaceFixture(spec);
      const result = classifyFaceShape(fixture, 1);
      expect(result.primary).toBe(expectedShape);
      expect(result.confidence).toBeGreaterThan(0.35);
      expect(result.scores).toHaveLength(6);
    });
  }

  test("preserves ratios, shape classification, and iris PD across 16:9 and 9:16 projections", () => {
    const baseSquare = buildFaceFixture(SHAPE_FIXTURES.square);
    const baseRatios = extractFaceMeasurements(baseSquare, 1);
    const basePd = estimatePdFromIris(baseSquare, 1);
    expect(basePd).toBeCloseTo(63, 0);

    for (const aspect of [16 / 9, 9 / 16]) {
      const projected = projectToAspectRatio(baseSquare, aspect);
      const ratios = extractFaceMeasurements(projected, aspect);
      const classified = classifyFaceShape(projected, aspect);
      const pd = estimatePdFromIris(projected, aspect);

      expect(ratios.lengthToCheek).toBeCloseTo(baseRatios.lengthToCheek, 5);
      expect(ratios.jawToCheek).toBeCloseTo(baseRatios.jawToCheek, 5);
      expect(ratios.gonialAngleDeg).toBeCloseTo(baseRatios.gonialAngleDeg, 4);
      expect(classified.primary).toBe("square");
      expect(pd).toBeCloseTo(basePd ?? 0, 1);
    }
  });
});

describe("averageLandmarks & estimatePdFromIris", () => {
  test("averages multiple frames and rejects mismatched counts", () => {
    const a = buildFaceFixture(SHAPE_FIXTURES.oval);
    const b = a.map((lm) => ({ x: lm.x + 0.02, y: lm.y - 0.02, z: 0 }));
    const avg = averageLandmarks([a, b]);
    expect(avg[10].x).toBeCloseTo(a[10].x + 0.01, 6);
    expect(avg[10].y).toBeCloseTo(a[10].y - 0.01, 6);

    expect(() => averageLandmarks([])).toThrow();
    expect(() => averageLandmarks([a, a.slice(0, 10)])).toThrow();
  });

  test("returns null PD when iris landmarks are missing or degenerate", () => {
    expect(estimatePdFromIris(buildFaceFixture(SHAPE_FIXTURES.oval).slice(0, 468), 1)).toBeNull();
    const zeroIris = buildFaceFixture(SHAPE_FIXTURES.oval);
    for (let i = 468; i <= 477; i++) {
      zeroIris[i] = { x: 0.5, y: 0.44, z: 0 };
    }
    expect(estimatePdFromIris(zeroIris, 1)).toBeNull();
  });
});

describe("pose-gate", () => {
  // Column-major 4x4 identity matrix
  const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

  function rotationYMatrix(deg: number): number[] {
    const rad = (deg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    // Column-major Ry
    return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  }

  test("extracts Euler angles and enforces camera pose/distance/faceCount bounds", () => {
    expect(extractEulerFromMatrix(IDENTITY)).toEqual({
      pitchDeg: 0,
      yawDeg: 0,
      rollDeg: 0,
    });
    expect(extractEulerFromMatrix([1, 2, 3])).toBeNull();

    const fixture = buildFaceFixture(SHAPE_FIXTURES.oval); // height 0.445 in [0.35, 0.65]
    const okGate = evaluateQualityGate({
      landmarks: fixture,
      faceCount: 1,
      matrixData: IDENTITY,
      meanLuminance: 110,
      mode: "camera",
    });
    expect(okGate.ok).toBe(true);

    const multiFace = evaluateQualityGate({
      landmarks: fixture,
      faceCount: 2,
      matrixData: IDENTITY,
      mode: "camera",
    });
    expect(multiFace.ok).toBe(false);
    expect(multiFace.reason).toBe("multiple_faces");

    const yawed = evaluateQualityGate({
      landmarks: fixture,
      faceCount: 1,
      matrixData: rotationYMatrix(14),
      meanLuminance: 110,
      mode: "camera",
    });
    expect(yawed.ok).toBe(false);
    expect(yawed.reason).toBe("pose_yaw");

    // Static photo mode allows relaxed framing and warns instead of blocking on mild angle
    const smallPhotoFixture = fixture.map((lm) => ({
      x: 0.5 + (lm.x - 0.5) * 0.5,
      y: 0.5 + (lm.y - 0.5) * 0.5,
      z: 0,
    }));
    const photoGate = evaluateQualityGate({
      landmarks: smallPhotoFixture,
      faceCount: 1,
      matrixData: rotationYMatrix(18),
      meanLuminance: 100,
      mode: "photo",
    });
    expect(photoGate.ok).toBe(true);
    expect(photoGate.warningMessage).not.toBeNull();

    // Additional quality-gate & matrix boundary coverage
    expect(evaluateQualityGate({ landmarks: [], faceCount: 0, mode: "camera" }).reason).toBe("no_face");
    expect(
      evaluateQualityGate({
        landmarks: fixture,
        faceCount: 1,
        matrixData: IDENTITY,
        meanLuminance: 20,
        mode: "camera",
      }).reason
    ).toBe("low_light");
    expect(
      evaluateQualityGate({
        landmarks: smallPhotoFixture,
        faceCount: 1,
        matrixData: IDENTITY,
        meanLuminance: 100,
        mode: "camera",
      }).reason
    ).toBe("too_far");
    const zoomedFixture = fixture.map((lm) => ({
      x: lm.x,
      y: 0.5 + (lm.y - 0.5) * 2.2,
      z: 0,
    }));
    expect(
      evaluateQualityGate({
        landmarks: zoomedFixture,
        faceCount: 1,
        matrixData: IDENTITY,
        meanLuminance: 100,
        mode: "camera",
      }).reason
    ).toBe("too_close");
    expect(
      evaluateQualityGate({
        landmarks: zoomedFixture,
        faceCount: 1,
        matrixData: IDENTITY,
        meanLuminance: 100,
        mode: "photo",
      }).reason
    ).toBe("too_close");
    expect(
      evaluateQualityGate({
        landmarks: fixture,
        faceCount: 1,
        matrixData: null,
        meanLuminance: 100,
        mode: "camera",
      }).reason
    ).toBe("missing_pose");

    // Non-finite and gimbal-lock singular matrices
    expect(extractEulerFromMatrix([Number.NaN, ...IDENTITY.slice(1)])).toBeNull();
    const gimbalLock90 = rotationYMatrix(90);
    const singularEuler = extractEulerFromMatrix(gimbalLock90);
    expect(singularEuler).not.toBeNull();
    expect(Math.abs(singularEuler?.yawDeg ?? 0)).toBeCloseTo(90, 0);
  });
});

describe("non-finite landmarks, extreme prototypes & PD sanitization", () => {
  test("rejects NaN landmarks and invalid aspectRatio", () => {
    const bad = buildFaceFixture(SHAPE_FIXTURES.oval);
    bad[234] = { x: Number.NaN, y: 0.5, z: 0 };
    expect(() => extractFaceMeasurements(bad, 1)).toThrow();
    expect(() => extractFaceMeasurements(buildFaceFixture(SHAPE_FIXTURES.oval), 0)).toThrow();
  });

  test("does not default extreme elongated faces to oval via underflow", () => {
    const extremeLong = buildFaceFixture({
      ...SHAPE_FIXTURES.oblong,
      topY: 0.05,
      glabellaY: 0.25,
      chinY: 0.95,
      cheekHalfW: 0.08,
      foreheadHalfW: 0.075,
      jawHalfW: 0.072,
    });
    expect(classifyFaceShape(extremeLong, 1).primary).toBe("oblong");
  });

  test("validates PD bounds cleanly", () => {
    expect(sanitizePdMm(63.44)).toBe(63.4);
    expect(sanitizePdMm(44.9)).toBeNull();
    expect(sanitizePdMm(80.1)).toBeNull();
    expect(sanitizePdMm(Number.NaN)).toBeNull();
    expect(sanitizePdMm(null)).toBeNull();
  });
});

describe("rankCatalogByFit with face shape", () => {
  test("prioritizes face-shape matches when no user frame reference is set", () => {
    const ranked = rankCatalogByFit(SEED_FRAMES, null, "square");
    expect(ranked[0].faceMatch).toBe(true);
    expect(ranked[0].frame.recommendedFaceShapes).toContain("square");
  });

  test("sets faceMatch flag accurately when user frame reference is also present", () => {
    const parsed = parseTempleCode("52-18-140", { materialHint: "acetate" });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const ranked = rankCatalogByFit(SEED_FRAMES, parsed.data, "square");
    for (const item of ranked) {
      expect(item.faceMatch).toBe(
        item.frame.recommendedFaceShapes.includes("square")
      );
    }
  });
});

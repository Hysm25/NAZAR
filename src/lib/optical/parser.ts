import type { FrameMaterial, UserFrameReference } from "./types";

const MATERIAL_ENDPIECE_OFFSET_MM: Record<FrameMaterial, number> = {
  titanium: 8,
  metal: 10,
  mixed: 12,
  acetate: 14,
};

export const OPTICAL_BOUNDS = {
  lensWidth: { min: 38, max: 65 },
  bridgeWidth: { min: 12, max: 26 },
  templeLength: { min: 120, max: 160 },
} as const;

export type ParseTempleCodeResult =
  | {
      ok: true;
      data: UserFrameReference;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Estimates hinge-to-hinge Total Frame Width (TFW) in mm from lens width (A),
 * bridge width (DBL), and frame material rim/endpiece allowance.
 */
export function estimateTotalFrameWidth(
  lensWidthMm: number,
  bridgeWidthMm: number,
  materialHint: FrameMaterial = "acetate"
): number {
  const offset = MATERIAL_ENDPIECE_OFFSET_MM[materialHint] ?? 8;
  return Math.round(2 * lensWidthMm + bridgeWidthMm + offset);
}

function inRange(value: number, bounds: { min: number; max: number }): boolean {
  return Number.isInteger(value) && value >= bounds.min && value <= bounds.max;
}

/**
 * Parses temple-arm optical codes in common variations:
 * - "52 18 140"
 * - "52-18-140"
 * - "52□18-140"
 * - "52/18/140"
 * - "RB5154 2000 51□21 145" (extracts the optical triplet ignoring model/color codes)
 */
export function parseTempleCode(
  rawInput: string,
  options?: {
    materialHint?: FrameMaterial;
    requiresMultifocal?: boolean;
    explicitTotalWidthMm?: number;
  }
): ParseTempleCodeResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: "Enter the 3 numbers printed on your temple arm (e.g. 52-18-140).",
    };
  }

  // Extract standalone integer groups so brand tokens like "RB5154" don't merge into measurements,
  // while keeping pure digit sequences from "52□18-140" or "52/18/140".
  const tokens = trimmed.match(/\d+/g);
  if (!tokens || tokens.length < 3) {
    return {
      ok: false,
      error:
        "Could not find 3 measurement numbers. Expected format like 52 □ 18 - 140.",
    };
  }

  const numbers = tokens.map((t) => Number.parseInt(t, 10));

  // Scan sliding window of 3 consecutive numbers to ignore leading model/color codes (e.g. RB5154 2000)
  for (let i = 0; i <= numbers.length - 3; i++) {
    const lensWidthMm = numbers[i];
    const bridgeWidthMm = numbers[i + 1];
    const templeLengthMm = numbers[i + 2];

    if (
      inRange(lensWidthMm, OPTICAL_BOUNDS.lensWidth) &&
      inRange(bridgeWidthMm, OPTICAL_BOUNDS.bridgeWidth) &&
      inRange(templeLengthMm, OPTICAL_BOUNDS.templeLength)
    ) {
      const materialHint = options?.materialHint ?? "acetate";
      const totalWidthMm =
        options?.explicitTotalWidthMm ??
        estimateTotalFrameWidth(lensWidthMm, bridgeWidthMm, materialHint);

      return {
        ok: true,
        data: {
          lensWidthMm,
          bridgeWidthMm,
          templeLengthMm,
          totalWidthMm,
          materialHint,
          requiresMultifocal: options?.requiresMultifocal ?? false,
        },
      };
    }
  }

  return {
    ok: false,
    error: `Numbers outside standard eyewear ranges (Lens ${OPTICAL_BOUNDS.lensWidth.min}-${OPTICAL_BOUNDS.lensWidth.max}mm, Bridge ${OPTICAL_BOUNDS.bridgeWidth.min}-${OPTICAL_BOUNDS.bridgeWidth.max}mm, Temple ${OPTICAL_BOUNDS.templeLength.min}-${OPTICAL_BOUNDS.templeLength.max}mm).`,
  };
}

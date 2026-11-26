"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { parseTempleCode } from "@/lib/optical/parser";
import type {
  FaceShape,
  FaceShapeAnalysis,
  FrameMaterial,
  UserFrameReference,
} from "@/lib/optical/types";

const PD_MIN_MM = 45;
const PD_MAX_MM = 80;

export function sanitizePdMm(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }
  if (value < PD_MIN_MM || value > PD_MAX_MM) {
    return null;
  }
  return Math.round(value * 10) / 10;
}

interface FitProfileState {
  rawTempleInput: string;
  materialHint: FrameMaterial;
  requiresMultifocal: boolean;
  userReference: UserFrameReference | null;
  hidePoorFit: boolean;
  detectedFaceShape: FaceShape | null;
  faceShapeAnalysis: FaceShapeAnalysis | null;
  estimatedPdMm: number | null;
  filterByFaceShape: boolean;
  setReferenceFromInput: (
    rawInput: string,
    materialHint?: FrameMaterial,
    requiresMultifocal?: boolean
  ) => { ok: true } | { ok: false; error: string };
  setHidePoorFit: (hide: boolean) => void;
  setRequiresMultifocal: (enabled: boolean) => void;
  setDetectedFaceShape: (shape: FaceShape | null) => void;
  setFaceShapeResult: (
    analysis: FaceShapeAnalysis,
    pdMm?: number | null
  ) => void;
  setEstimatedPdMm: (pdMm: number | null) => void;
  setFilterByFaceShape: (filter: boolean) => void;
  clearFaceShape: () => void;
  clearReference: () => void;
}

export const useFitProfileStore = create<FitProfileState>()(
  persist(
    (set, get) => ({
      rawTempleInput: "",
      materialHint: "acetate",
      requiresMultifocal: false,
      userReference: null,
      hidePoorFit: false,
      detectedFaceShape: null,
      faceShapeAnalysis: null,
      estimatedPdMm: null,
      filterByFaceShape: false,

      setReferenceFromInput: (rawInput, materialHint, requiresMultifocal) => {
        const nextMaterial = materialHint ?? get().materialHint;
        const nextMultifocal = requiresMultifocal ?? get().requiresMultifocal;
        const parsed = parseTempleCode(rawInput, {
          materialHint: nextMaterial,
          requiresMultifocal: nextMultifocal,
        });

        if (!parsed.ok) {
          return { ok: false, error: parsed.error };
        }

        set({
          rawTempleInput: rawInput,
          materialHint: nextMaterial,
          requiresMultifocal: nextMultifocal,
          userReference: parsed.data,
        });

        return { ok: true };
      },

      setHidePoorFit: (hidePoorFit) => set({ hidePoorFit }),

      setRequiresMultifocal: (requiresMultifocal) => {
        const current = get().userReference;
        set({
          requiresMultifocal,
          userReference: current
            ? { ...current, requiresMultifocal }
            : null,
        });
      },

      setDetectedFaceShape: (detectedFaceShape) => set({ detectedFaceShape }),

      setFaceShapeResult: (analysis, pdMm) =>
        set({
          detectedFaceShape: analysis.primary,
          faceShapeAnalysis: analysis,
          estimatedPdMm:
            pdMm !== undefined ? sanitizePdMm(pdMm) : get().estimatedPdMm,
        }),

      setEstimatedPdMm: (pdMm) => set({ estimatedPdMm: sanitizePdMm(pdMm) }),

      setFilterByFaceShape: (filterByFaceShape) => set({ filterByFaceShape }),

      clearFaceShape: () =>
        set({
          detectedFaceShape: null,
          faceShapeAnalysis: null,
          estimatedPdMm: null,
          filterByFaceShape: false,
        }),

      clearReference: () =>
        set({
          rawTempleInput: "",
          userReference: null,
          hidePoorFit: false,
        }),
    }),
    {
      name: "eyewear-fit-profile-v1",
    }
  )
);

"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { parseTempleCode } from "@/lib/optical/parser";
import type {
  FaceShape,
  FrameMaterial,
  UserFrameReference,
} from "@/lib/optical/types";

interface FitProfileState {
  rawTempleInput: string;
  materialHint: FrameMaterial;
  requiresMultifocal: boolean;
  userReference: UserFrameReference | null;
  hidePoorFit: boolean;
  detectedFaceShape: FaceShape | null;
  setReferenceFromInput: (
    rawInput: string,
    materialHint?: FrameMaterial,
    requiresMultifocal?: boolean
  ) => { ok: true } | { ok: false; error: string };
  setHidePoorFit: (hide: boolean) => void;
  setRequiresMultifocal: (enabled: boolean) => void;
  setDetectedFaceShape: (shape: FaceShape | null) => void;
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

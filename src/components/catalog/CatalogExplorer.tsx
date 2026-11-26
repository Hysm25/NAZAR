"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Filter,
  ScanFace,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { rankCatalogByFit } from "@/lib/optical/fit-score";
import {
  FACE_SHAPE_RECOMMENDATIONS,
  type FitTier,
  type FrameRecord,
  type FrameShape,
} from "@/lib/optical/types";
import { useFitProfileStore } from "@/stores/fit-profile";
import { TempleDiagramInput } from "@/components/size-matcher/TempleDiagramInput";
import { FrameIllustration } from "./FrameIllustration";

const SHAPE_FILTERS: Array<{ value: FrameShape | "all"; label: string }> = [
  { value: "all", label: "All Shapes" },
  { value: "rectangular", label: "Rectangular" },
  { value: "square", label: "Square" },
  { value: "round", label: "Round" },
  { value: "oval", label: "Oval" },
  { value: "browline", label: "Browline" },
  { value: "aviator", label: "Aviator" },
  { value: "cat_eye", label: "Cat-Eye" },
  { value: "geometric", label: "Geometric" },
];

function fitBadgeClasses(tier: FitTier): string {
  switch (tier) {
    case "exact":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "comfortable":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "poor":
      return "bg-zinc-100 text-zinc-600 border-zinc-200";
  }
}

interface CatalogExplorerProps {
  frames: FrameRecord[];
  dataSource: "postgres" | "seed-fallback";
}

export function CatalogExplorer({ frames, dataSource }: CatalogExplorerProps) {
  const {
    userReference,
    hidePoorFit,
    setHidePoorFit,
    detectedFaceShape,
    faceShapeAnalysis,
    filterByFaceShape,
    setFilterByFaceShape,
  } = useFitProfileStore();
  const [shapeFilter, setShapeFilter] = useState<FrameShape | "all">("all");
  const [showEditor, setShowEditor] = useState(false);

  const rankedItems = useMemo(() => {
    const filteredFrames =
      shapeFilter === "all"
        ? frames
        : frames.filter((f) => f.shape === shapeFilter);

    let ranked = rankCatalogByFit(
      filteredFrames,
      userReference,
      detectedFaceShape
    );

    if (userReference && hidePoorFit) {
      ranked = ranked.filter((item) => (item.fit?.score ?? 0) >= 75);
    }

    if (detectedFaceShape && filterByFaceShape) {
      ranked = ranked.filter((item) => item.faceMatch);
    }

    return ranked;
  }, [
    frames,
    shapeFilter,
    userReference,
    hidePoorFit,
    detectedFaceShape,
    filterByFaceShape,
  ]);

  const shapeLabel = detectedFaceShape
    ? FACE_SHAPE_RECOMMENDATIONS[detectedFaceShape].label
    : null;

  return (
    <div className="space-y-6">
      {/* Profile Status & Controls */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          {userReference ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                <Check className="h-3.5 w-3.5" />
                Size Active
              </span>
              <span className="text-sm font-semibold text-zinc-900">
                Matching{" "}
                <code className="font-mono">
                  {userReference.lensWidthMm}□{userReference.bridgeWidthMm}-
                  {userReference.templeLengthMm}
                </code>{" "}
                (~{userReference.totalWidthMm}mm wide)
              </span>
            </div>
          ) : (
            <p className="text-sm text-zinc-600">
              No reference size set yet. Add your temple-arm numbers to rank
              frames by millimeter Fit Score.
            </p>
          )}

          {shapeLabel ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-violet-900">
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 font-semibold text-violet-800">
                <ScanFace className="h-3.5 w-3.5" />
                {shapeLabel} Face
                {faceShapeAnalysis
                  ? ` (${Math.round(faceShapeAnalysis.confidence * 100)}%)`
                  : ""}
              </span>
              <Link href="/scan" className="font-medium underline">
                Rescan
              </Link>
            </div>
          ) : (
            <p className="text-xs text-zinc-500">
              Want style matches?{" "}
              <Link
                href="/scan"
                className="font-semibold text-violet-700 hover:underline"
              >
                Scan your face shape →
              </Link>
            </p>
          )}

          <p className="text-xs text-zinc-400">
            Catalog source:{" "}
            {dataSource === "postgres"
              ? "PostgreSQL (Live)"
              : "Seed Preview (set DATABASE_URL for live PostgreSQL)"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {userReference && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
              <input
                type="checkbox"
                checked={hidePoorFit}
                onChange={(e) => setHidePoorFit(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-zinc-300 text-emerald-600"
              />
              <span>Hide poor fits (&lt;75%)</span>
            </label>
          )}

          {shapeLabel && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-violet-200 bg-violet-50/60 px-3 py-1.5 text-xs font-medium text-violet-900 hover:bg-violet-50">
              <input
                type="checkbox"
                checked={filterByFaceShape}
                onChange={(e) => setFilterByFaceShape(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-violet-300 text-violet-600"
              />
              <span>Recommended for {shapeLabel}</span>
            </label>
          )}

          <button
            type="button"
            onClick={() => setShowEditor((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{userReference ? "Edit My Size" : "Enter My Size"}</span>
          </button>
        </div>
      </div>

      {showEditor && (
        <TempleDiagramInput
          redirectOnSubmit={false}
          onApplied={() => setShowEditor(false)}
        />
      )}

      {/* Shape Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <Filter className="h-4 w-4 shrink-0 text-zinc-400" />
        {SHAPE_FILTERS.map((item) => {
          const active = shapeFilter === item.value;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => setShapeFilter(item.value)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-zinc-950 text-white"
                  : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Product Grid */}
      {rankedItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-sm font-medium text-zinc-700">
            No frames match the current filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setShapeFilter("all");
              setHidePoorFit(false);
              setFilterByFaceShape(false);
            }}
            className="mt-3 text-xs font-semibold text-emerald-700 hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {rankedItems.map(({ frame, bestVariant, fit, faceMatch }) => {
            const availableQty = bestVariant.stockQty - bestVariant.reservedQty;
            return (
              <Link
                key={frame.id}
                href={`/frames/${frame.slug}?variant=${encodeURIComponent(
                  bestVariant.sku
                )}`}
                className="group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-400 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                        {frame.brand} · {frame.material}
                      </p>
                      <h3 className="mt-0.5 text-base font-bold text-zinc-950 group-hover:text-emerald-700">
                        {frame.name}
                      </h3>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      {fit && (
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold ${fitBadgeClasses(
                            fit.tier
                          )}`}
                        >
                          {fit.score}% Fit
                        </span>
                      )}
                      {faceMatch && shapeLabel && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-800">
                          <Sparkles className="h-2.5 w-2.5" />
                          For {shapeLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="my-4 rounded-xl bg-zinc-50 p-4">
                    <FrameIllustration
                      shape={frame.shape}
                      colorHex={bestVariant.colorHex}
                    />
                  </div>

                  {fit && !fit.multifocalCompatible && (
                    <div className="mb-3 flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Lens height {bestVariant.lensHeightMm}mm (&lt;32mm for
                        progressives)
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 text-[11px] text-zinc-600">
                    <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono">
                      {bestVariant.lensWidthMm}□{bestVariant.bridgeWidthMm}-
                      {bestVariant.templeLengthMm}
                    </span>
                    <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono">
                      Width {bestVariant.totalWidthMm}mm
                    </span>
                    <span className="rounded bg-zinc-100 px-2 py-0.5 capitalize">
                      {frame.shape.replace("_", "-")}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
                  <div>
                    <span className="text-base font-bold text-zinc-950">
                      {bestVariant.priceEgp.toLocaleString()} EGP
                    </span>
                    <p className="text-[11px] text-zinc-500">
                      {availableQty > 0
                        ? `${availableQty} in stock (${bestVariant.colorName})`
                        : "Out of stock"}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700 group-hover:underline">
                    Compare mm →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

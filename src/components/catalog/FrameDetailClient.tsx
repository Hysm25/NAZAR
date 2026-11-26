"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Glasses,
  PackageCheck,
  Ruler,
} from "lucide-react";
import { computeFitScore } from "@/lib/optical/fit-score";
import type { FrameRecord } from "@/lib/optical/types";
import { useFitProfileStore } from "@/stores/fit-profile";
import { VirtualTryOnCanvas } from "@/components/try-on/VirtualTryOnCanvas";
import { FrameIllustration } from "./FrameIllustration";

interface FrameDetailClientProps {
  frame: FrameRecord;
  initialVariantSku?: string;
}

function formatDiff(diffMm: number): string {
  if (diffMm === 0) return "Exact match";
  return diffMm > 0 ? `+${diffMm} mm` : `${diffMm} mm`;
}

export function FrameDetailClient({
  frame,
  initialVariantSku,
}: FrameDetailClientProps) {
  const userReference = useFitProfileStore((s) => s.userReference);
  const [viewMode, setViewMode] = useState<"studio" | "vto">("studio");
  const [selectedSku, setSelectedSku] = useState(
    initialVariantSku &&
      frame.variants.some((v) => v.sku === initialVariantSku)
      ? initialVariantSku
      : frame.variants[0]?.sku
  );

  const selectedVariant =
    frame.variants.find((v) => v.sku === selectedSku) ?? frame.variants[0];

  const fit = useMemo(() => {
    if (!userReference || !selectedVariant) return null;
    return computeFitScore(userReference, frame, selectedVariant);
  }, [userReference, frame, selectedVariant]);

  if (!selectedVariant) return null;

  const availableQty = selectedVariant.stockQty - selectedVariant.reservedQty;

  return (
    <div className="space-y-8">
      <Link
        href="/catalog"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-950"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Catalog</span>
      </Link>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Preview / 1:1 Virtual Try-On Card */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-zinc-500">
            <span className="uppercase tracking-wider">{frame.brand}</span>
            <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode("studio")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  viewMode === "studio"
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                <Glasses className="h-3.5 w-3.5" />
                <span>Studio</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("vto")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  viewMode === "vto"
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>1:1 Try-On</span>
              </button>
            </div>
            <span className="font-mono">SKU: {selectedVariant.sku}</span>
          </div>

          {viewMode === "studio" ? (
            <div className="my-10 flex items-center justify-center rounded-xl bg-zinc-50 p-10">
              <FrameIllustration
                shape={frame.shape}
                colorHex={selectedVariant.colorHex}
                className="h-36 w-full"
              />
            </div>
          ) : (
            <div className="my-6">
              <VirtualTryOnCanvas
                frameName={frame.name}
                frameShape={frame.shape}
                variant={selectedVariant}
              />
            </div>
          )}

          <div className="flex flex-wrap gap-2 text-xs text-zinc-600">
            <span className="rounded-full bg-zinc-100 px-3 py-1 capitalize">
              Shape: {frame.shape.replace("_", "-")}
            </span>
            <span className="rounded-full bg-zinc-100 px-3 py-1 capitalize">
              Material: {frame.material}
            </span>
            {frame.hasAdjustableNosePads && (
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
                Adjustable Nose Pads
              </span>
            )}
            {frame.hasSpringHinges && (
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
                Spring Hinges
              </span>
            )}
          </div>
        </div>

        {/* Details + Millimeter Comparison */}
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-zinc-950">{frame.name}</h1>
            <p className="mt-2 text-sm text-zinc-600">{frame.description}</p>
            <div className="mt-4 flex items-baseline gap-3">
              <span className="text-2xl font-bold text-zinc-950">
                {selectedVariant.priceEgp.toLocaleString()} EGP
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <PackageCheck className="h-3.5 w-3.5" />
                {availableQty > 0
                  ? `${availableQty} available · Ships via Bosta`
                  : "Currently out of stock"}
              </span>
            </div>
          </div>

          {/* Variant Selector */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Color &amp; Size Variant
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {frame.variants.map((variant) => {
                const active = variant.sku === selectedVariant.sku;
                return (
                  <button
                    key={variant.sku}
                    type="button"
                    onClick={() => setSelectedSku(variant.sku)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? "border-zinc-950 bg-zinc-950 text-white"
                        : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/40"
                      style={{ backgroundColor: variant.colorHex }}
                    />
                    <span>{variant.colorName}</span>
                    <span className="font-mono opacity-80">
                      ({variant.lensWidthMm}□{variant.bridgeWidthMm})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Millimeter Comparison Table */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-950">
                <Ruler className="h-4 w-4 text-emerald-600" />
                <span>Millimeter Fit Breakdown</span>
              </h2>
              {fit ? (
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                    fit.tier === "exact"
                      ? "bg-emerald-100 text-emerald-800"
                      : fit.tier === "comfortable"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-zinc-100 text-zinc-700"
                  }`}
                >
                  {fit.score}% Match
                </span>
              ) : (
                <Link
                  href="/#size-matcher"
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Enter your size to compare →
                </Link>
              )}
            </div>

            {fit && !fit.multifocalCompatible && (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Lens height is {selectedVariant.lensHeightMm}mm; progressive
                  lenses generally need at least 32mm.
                </span>
              </div>
            )}

            <div className="mt-4 overflow-hidden rounded-xl border border-zinc-100">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 text-zinc-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Dimension</th>
                    <th className="px-3 py-2 font-semibold">This Frame</th>
                    <th className="px-3 py-2 font-semibold">Your Frame</th>
                    <th className="px-3 py-2 font-semibold">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {fit ? (
                    fit.deltas.map((d) => (
                      <tr key={d.key}>
                        <td className="px-3 py-2.5 font-medium text-zinc-800">
                          {d.label}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-zinc-900">
                          {d.frameValue} mm
                        </td>
                        <td className="px-3 py-2.5 font-mono text-zinc-500">
                          {d.userValue} mm
                        </td>
                        <td
                          className={`px-3 py-2.5 font-mono font-semibold ${
                            Math.abs(d.diffMm) <= 1
                              ? "text-emerald-700"
                              : Math.abs(d.diffMm) <= 3
                                ? "text-amber-700"
                                : "text-rose-700"
                          }`}
                        >
                          {formatDiff(d.diffMm)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <>
                      <tr>
                        <td className="px-3 py-2.5 font-medium">Total Width</td>
                        <td className="px-3 py-2.5 font-mono">
                          {selectedVariant.totalWidthMm} mm
                        </td>
                        <td className="px-3 py-2.5 text-zinc-400">—</td>
                        <td className="px-3 py-2.5 text-zinc-400">—</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2.5 font-medium">Bridge (DBL)</td>
                        <td className="px-3 py-2.5 font-mono">
                          {selectedVariant.bridgeWidthMm} mm
                        </td>
                        <td className="px-3 py-2.5 text-zinc-400">—</td>
                        <td className="px-3 py-2.5 text-zinc-400">—</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2.5 font-medium">Lens Width (A)</td>
                        <td className="px-3 py-2.5 font-mono">
                          {selectedVariant.lensWidthMm} mm
                        </td>
                        <td className="px-3 py-2.5 text-zinc-400">—</td>
                        <td className="px-3 py-2.5 text-zinc-400">—</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2.5 font-medium">Temple (T)</td>
                        <td className="px-3 py-2.5 font-mono">
                          {selectedVariant.templeLengthMm} mm
                        </td>
                        <td className="px-3 py-2.5 text-zinc-400">—</td>
                        <td className="px-3 py-2.5 text-zinc-400">—</td>
                      </tr>
                    </>
                  )}
                  <tr>
                    <td className="px-3 py-2.5 font-medium text-zinc-800">
                      Lens Height (B)
                    </td>
                    <td className="px-3 py-2.5 font-mono text-zinc-900">
                      {selectedVariant.lensHeightMm} mm
                    </td>
                    <td className="px-3 py-2.5 text-zinc-400">—</td>
                    <td className="px-3 py-2.5 text-zinc-500">
                      {selectedVariant.lensHeightMm >= 32
                        ? "Progressive OK"
                        : "Single-vision"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                Recommended for:{" "}
                <strong className="capitalize text-zinc-800">
                  {frame.recommendedFaceShapes.join(", ")}
                </strong>{" "}
                faces
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

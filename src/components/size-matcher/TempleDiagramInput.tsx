"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, RotateCcw, Sparkles } from "lucide-react";
import type { FrameMaterial } from "@/lib/optical/types";
import { useFitProfileStore } from "@/stores/fit-profile";

const PRESETS = [
  { label: "Narrow (48□20-142)", code: "48 20 142", material: "titanium" as const },
  { label: "Medium (52□18-140)", code: "52 18 140", material: "acetate" as const },
  { label: "Wide (55□17-148)", code: "55 17 148", material: "acetate" as const },
];

interface TempleDiagramInputProps {
  redirectOnSubmit?: boolean;
  onApplied?: () => void;
}

export function TempleDiagramInput({
  redirectOnSubmit = true,
  onApplied,
}: TempleDiagramInputProps) {
  const router = useRouter();
  const {
    rawTempleInput,
    materialHint,
    requiresMultifocal,
    userReference,
    setReferenceFromInput,
    clearReference,
  } = useFitProfileStore();

  const [input, setInput] = useState(rawTempleInput || "");
  const [material, setMaterial] = useState<FrameMaterial>(materialHint);
  const [multifocal, setMultifocal] = useState(requiresMultifocal);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = setReferenceFromInput(input, material, multifocal);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError(null);
    onApplied?.();
    if (redirectOnSubmit) {
      router.push("/catalog");
    }
  }

  function applyPreset(code: string, mat: FrameMaterial) {
    setInput(code);
    setMaterial(mat);
    const res = setReferenceFromInput(code, mat, multifocal);
    if (res.ok) {
      setError(null);
      onApplied?.();
    }
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
            Millimeter Fit Engine
          </span>
          <h2 className="mt-2 text-xl font-bold text-zinc-950">
            Match Your Current Glasses
          </h2>
          <p className="mt-1 text-sm text-zinc-600">
            Look inside your glasses arm and enter the 3 printed numbers (e.g.{" "}
            <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs text-zinc-800">
              52 □ 18 - 140
            </code>
            ).
          </p>
        </div>

        {userReference && (
          <button
            type="button"
            onClick={() => {
              clearReference();
              setInput("");
              setError(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Temple-Arm Anatomy Diagram */}
      <div className="mb-5 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
        <svg
          viewBox="0 0 460 76"
          className="h-16 w-full"
          role="img"
          aria-label="Glasses temple arm measurement guide"
        >
          <path
            d="M 18 38 L 350 38 Q 410 38 436 60"
            fill="none"
            stroke="#18181b"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <rect x="64" y="26" width="160" height="24" rx="6" fill="#27272a" />
          <text
            x="92"
            y="43"
            fill="#34d399"
            fontSize="14"
            fontFamily="monospace"
            fontWeight="700"
          >
            52
          </text>
          <text x="118" y="43" fill="#a1a1aa" fontSize="13" fontFamily="monospace">
            □
          </text>
          <text
            x="136"
            y="43"
            fill="#fbbf24"
            fontSize="14"
            fontFamily="monospace"
            fontWeight="700"
          >
            18
          </text>
          <text x="160" y="43" fill="#a1a1aa" fontSize="13" fontFamily="monospace">
            -
          </text>
          <text
            x="174"
            y="43"
            fill="#60a5fa"
            fontSize="14"
            fontFamily="monospace"
            fontWeight="700"
          >
            140
          </text>
          <text x="80" y="16" fill="#059669" fontSize="10" fontWeight="600">
            Lens (A)
          </text>
          <text x="128" y="16" fill="#d97706" fontSize="10" fontWeight="600">
            Bridge
          </text>
          <text x="174" y="16" fill="#2563eb" fontSize="10" fontWeight="600">
            Temple
          </text>
        </svg>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="temple-code-input"
            className="block text-xs font-semibold uppercase tracking-wider text-zinc-500"
          >
            Temple Arm Code
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <input
              id="temple-code-input"
              type="text"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. 52 18 140 or RB5154 51□21 145"
              className="flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 font-mono text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800"
            >
              <span>Find My Fit</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          {error && (
            <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="material-hint"
              className="text-xs font-medium text-zinc-600"
            >
              Your Frame Material:
            </label>
            <select
              id="material-hint"
              value={material}
              onChange={(e) => setMaterial(e.target.value as FrameMaterial)}
              className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 focus:outline-none"
            >
              <option value="acetate">Acetate / Plastic</option>
              <option value="metal">Metal</option>
              <option value="titanium">Thin Titanium</option>
              <option value="mixed">Mixed / Browline</option>
            </select>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700">
            <input
              type="checkbox"
              checked={multifocal}
              onChange={(e) => setMultifocal(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-600"
            />
            <span>Progressive / Multifocal lenses</span>
          </label>
        </div>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs text-zinc-500">Quick test:</span>
        {PRESETS.map((preset) => (
          <button
            key={preset.code}
            type="button"
            onClick={() => applyPreset(preset.code, preset.material)}
            className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {userReference && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            Active profile:{" "}
            <strong>
              {userReference.lensWidthMm}□{userReference.bridgeWidthMm}-
              {userReference.templeLengthMm}
            </strong>{" "}
            · Est. Total Width{" "}
            <strong>{userReference.totalWidthMm}mm</strong>
          </span>
        </div>
      )}
    </div>
  );
}

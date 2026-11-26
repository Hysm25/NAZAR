import { FaceScannerClient } from "@/components/scan/FaceScannerClient";

export default function FaceScanPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
          Face Shape Analyzer
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Analyze your facial proportions on-device to highlight frame
          silhouettes that complement your face shape.
        </p>
      </div>

      <FaceScannerClient />
    </div>
  );
}

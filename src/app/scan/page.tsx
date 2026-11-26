import Link from "next/link";
import { ArrowLeft, ScanFace } from "lucide-react";

export default function FaceScanPlaceholderPage() {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-zinc-200 bg-white p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-violet-50 text-violet-600">
        <ScanFace className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-2xl font-bold text-zinc-950">
        Camera Face Shape Scanner (Phase 2)
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-zinc-600">
        This route will host the client-side MediaPipe FaceLandmarker pipeline
        (pose gate, geometric ratio classifier, and iris-calibrated 1:1 Virtual
        Try-On) as planned in Phase 2 &amp; Phase 3.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link
          href="/catalog"
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Catalog</span>
        </Link>
      </div>
    </div>
  );
}

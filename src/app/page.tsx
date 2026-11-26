import Link from "next/link";
import { ArrowRight, Ruler, ScanFace, ShieldCheck, Truck } from "lucide-react";
import { TempleDiagramInput } from "@/components/size-matcher/TempleDiagramInput";

export default function HomePage() {
  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="grid items-start gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5 lg:pt-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold text-zinc-700">
            Fit-First &amp; Face-Aware Eyewear
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl">
            Stop guessing glasses sizes online.
          </h1>
          <p className="text-base leading-relaxed text-zinc-600">
            Enter the 3 numbers printed on your comfortable glasses arm to rank
            our entire catalog by millimeter fit—or scan your face shape with
            your camera for tailored frame recommendations.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/catalog"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-100"
            >
              <span>Browse Full Catalog</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/scan"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <ScanFace className="h-4 w-4" />
              <span>Face Shape Scan (Phase 2)</span>
            </Link>
          </div>
        </div>

        <div id="size-matcher" className="lg:col-span-7">
          <TempleDiagramInput />
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <Ruler className="h-5 w-5 text-emerald-600" />
          <h3 className="mt-3 text-sm font-bold text-zinc-950">
            Weighted Fit Score (0–100%)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600">
            Matches Total Frame Width, Bridge (DBL), Lens Width, and Temple
            Length with smart tolerances for nose pads and spring hinges.
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <ScanFace className="h-5 w-5 text-violet-600" />
          <h3 className="mt-3 text-sm font-bold text-zinc-950">
            Private On-Device Face Scan
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600">
            Upcoming Phase 2 MediaPipe landmark analysis classifies face shape
            and powers 1:1 millimeter-calibrated Virtual Try-On.
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="flex items-center gap-2 text-amber-600">
            <Truck className="h-5 w-5" />
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-zinc-950">
            COD, InstaPay &amp; Vodafone Cash
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600">
            Direct home-stock fulfillment across Egypt with Bosta shipping and
            instant transfer proof verification.
          </p>
        </div>
      </section>
    </div>
  );
}

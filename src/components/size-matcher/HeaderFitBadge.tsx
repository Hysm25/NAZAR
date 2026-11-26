"use client";

import Link from "next/link";
import { Ruler } from "lucide-react";
import { useFitProfileStore } from "@/stores/fit-profile";

export function HeaderFitBadge() {
  const userReference = useFitProfileStore((s) => s.userReference);

  if (!userReference) {
    return (
      <Link
        href="/#size-matcher"
        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-200"
      >
        <Ruler className="h-3.5 w-3.5" />
        <span>Set Size</span>
      </Link>
    );
  }

  return (
    <Link
      href="/catalog"
      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
      title={`Estimated width: ${userReference.totalWidthMm}mm`}
    >
      <Ruler className="h-3.5 w-3.5 text-emerald-600" />
      <span>
        {userReference.lensWidthMm}□{userReference.bridgeWidthMm}-
        {userReference.templeLengthMm}
      </span>
    </Link>
  );
}

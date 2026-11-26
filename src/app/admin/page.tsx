import Link from "next/link";
import { Package, ShieldCheck, Truck } from "lucide-react";
import { getAllFrames } from "@/lib/db/catalog";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const { frames, source } = await getAllFrames();
  const variants = frames.flatMap((f) =>
    f.variants.map((v) => ({ ...v, frameName: f.name }))
  );
  const lowStockCount = variants.filter(
    (v) => v.stockQty - v.reservedQty <= 2
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-2.5 py-0.5 text-xs font-semibold text-white">
            <ShieldCheck className="h-3.5 w-3.5" />
            Phase 4 Preview
          </span>
          <h1 className="mt-2 text-2xl font-bold text-zinc-950">
            Admin &amp; Home Warehouse Dashboard
          </h1>
          <p className="text-sm text-zinc-600">
            Data source: <code className="font-mono">{source}</code>
          </p>
        </div>
        <Link
          href="/catalog"
          className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
        >
          View Storefront
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <Package className="h-5 w-5 text-emerald-600" />
          <p className="mt-3 text-2xl font-bold text-zinc-950">
            {variants.length} SKUs
          </p>
          <p className="text-xs text-zinc-500">
            Across {frames.length} models · {lowStockCount} low-stock alerts
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <ShieldCheck className="h-5 w-5 text-amber-600" />
          <p className="mt-3 text-2xl font-bold text-zinc-950">
            COD / InstaPay / VF Cash
          </p>
          <p className="text-xs text-zinc-500">
            Payment proof queue arrives in Phase 4
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <Truck className="h-5 w-5 text-blue-600" />
          <p className="mt-3 text-2xl font-bold text-zinc-950">Bosta Adapter</p>
          <p className="text-xs text-zinc-500">
            One-click AWB &amp; webhook sync arrives in Phase 4
          </p>
        </div>
      </div>

      {/* Home Bin Stock Preview Table */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-100 px-5 py-3">
          <h2 className="text-sm font-bold text-zinc-950">
            Home Stock Snapshot (Bin Locations)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 text-zinc-500">
              <tr>
                <th className="px-4 py-2.5 font-semibold">SKU</th>
                <th className="px-4 py-2.5 font-semibold">Model</th>
                <th className="px-4 py-2.5 font-semibold">Size</th>
                <th className="px-4 py-2.5 font-semibold">Bin Location</th>
                <th className="px-4 py-2.5 font-semibold">Available</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {variants.map((v) => {
                const avail = v.stockQty - v.reservedQty;
                return (
                  <tr key={v.sku}>
                    <td className="px-4 py-2.5 font-mono text-zinc-800">
                      {v.sku}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-zinc-900">
                      {v.frameName} ({v.colorName})
                    </td>
                    <td className="px-4 py-2.5 font-mono text-zinc-600">
                      {v.lensWidthMm}□{v.bridgeWidthMm}-{v.templeLengthMm} (
                      {v.totalWidthMm}mm)
                    </td>
                    <td className="px-4 py-2.5 font-mono text-zinc-600">
                      {v.binLocation}
                    </td>
                    <td className="px-4 py-2.5 font-semibold">
                      <span
                        className={
                          avail <= 2 ? "text-amber-700" : "text-emerald-700"
                        }
                      >
                        {avail} / {v.stockQty}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

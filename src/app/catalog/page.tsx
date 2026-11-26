import { CatalogExplorer } from "@/components/catalog/CatalogExplorer";
import { getAllFrames } from "@/lib/db/catalog";

export const dynamic = "force-dynamic";

export default async function CatalogPage() {
  const { frames, source } = await getAllFrames();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
          Eyewear Catalog
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Ranked automatically by millimeter fit when your reference frame size
          is active.
        </p>
      </div>

      <CatalogExplorer frames={frames} dataSource={source} />
    </div>
  );
}

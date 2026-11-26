import { notFound } from "next/navigation";
import { FrameDetailClient } from "@/components/catalog/FrameDetailClient";
import { getFrameBySlug } from "@/lib/db/catalog";

export const dynamic = "force-dynamic";

export default async function FrameDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ variant?: string }>;
}) {
  const { slug } = await params;
  const { variant } = await searchParams;
  const { frame } = await getFrameBySlug(slug);

  if (!frame) {
    notFound();
  }

  return <FrameDetailClient frame={frame} initialVariantSku={variant} />;
}

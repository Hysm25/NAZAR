import { NextResponse } from "next/server";
import { z } from "zod";
import { getAllFrames } from "@/lib/db/catalog";
import { rankCatalogByFit } from "@/lib/optical/fit-score";
import { parseTempleCode } from "@/lib/optical/parser";

const MatchRequestSchema = z.object({
  templeCode: z.string().min(3),
  materialHint: z
    .enum(["acetate", "metal", "titanium", "mixed"])
    .optional()
    .default("acetate"),
  requiresMultifocal: z.boolean().optional().default(false),
  minScore: z.number().min(0).max(100).optional().default(0),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsedBody = MatchRequestSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Invalid request parameters.", details: parsedBody.error.flatten() },
      { status: 400 }
    );
  }

  const parsedCode = parseTempleCode(parsedBody.data.templeCode, {
    materialHint: parsedBody.data.materialHint,
    requiresMultifocal: parsedBody.data.requiresMultifocal,
  });

  if (!parsedCode.ok) {
    return NextResponse.json({ error: parsedCode.error }, { status: 422 });
  }

  const { frames, source } = await getAllFrames();
  const ranked = rankCatalogByFit(frames, parsedCode.data).filter(
    (item) => (item.fit?.score ?? 0) >= parsedBody.data.minScore
  );

  return NextResponse.json({
    source,
    userReference: parsedCode.data,
    count: ranked.length,
    results: ranked,
  });
}

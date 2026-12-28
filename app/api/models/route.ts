import { NextRequest, NextResponse } from "next/server";

export const revalidate = 300;

export async function GET(req: NextRequest) {
  try {
    const modality = req.nextUrl.searchParams.get("modality") || "text";
    const allowed = ["text", "image", "video", "audio", "speech", "transcription", "all"];
    if (!allowed.includes(modality)) return NextResponse.json({ error: "Kategori model tidak valid." }, { status: 400 });
    const params = new URLSearchParams({ output_modalities: modality, limit: "200", sort: "most-popular" });
    const headers: Record<string,string> = {};
    if (process.env.OPENROUTER_API_KEY) headers.Authorization = `Bearer ${process.env.OPENROUTER_API_KEY}`;
    const response = await fetch(`https://openrouter.ai/api/v1/models?${params.toString()}`, { headers, next: { revalidate: 300 }, signal: AbortSignal.timeout(20000) });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data?.error?.message || "Katalog model OpenRouter tidak dapat dimuat." }, { status: response.status });
    const models = Array.isArray(data.data) ? data.data.map((m: any) => ({
      id: m.id,
      name: m.name || m.id,
      description: typeof m.description === "string" ? m.description.slice(0, 240) : "",
      contextLength: m.context_length || null,
      inputModalities: m.architecture?.input_modalities || [],
      outputModalities: m.architecture?.output_modalities || [],
      promptPrice: m.pricing?.prompt || null,
      completionPrice: m.pricing?.completion || null,
      isFree: Number(m.pricing?.prompt || 0) === 0 && Number(m.pricing?.completion || 0) === 0,
      provider: String(m.id || "").split("/")[0]
    })) : [];
    return NextResponse.json({ source: "OpenRouter live model catalog", modality, count: models.length, configured: Boolean(process.env.OPENROUTER_API_KEY), models });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal mengambil katalog model." }, { status: 500 });
  }
}

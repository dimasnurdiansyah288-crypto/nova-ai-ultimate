import { NextRequest, NextResponse } from "next/server";

export const revalidate = 300;
export const runtime = "nodejs";

const CATALOGS: Record<string, string> = {
  text: "/models?output_modalities=text&limit=1000",
  image: "/images/models",
  video: "/videos/models",
  speech: "/audio/speech/models",
  transcription: "/audio/transcriptions/models",
  audio: "/models?output_modalities=audio&limit=1000",
  embeddings: "/models?output_modalities=embeddings&limit=1000",
  rerank: "/models?output_modalities=rerank&limit=1000",
  decisions: "/models?output_modalities=decisions&limit=1000",
  all: "/models?output_modalities=all&limit=1000"
};

function normalize(m: any) {
  const prompt = m?.pricing?.prompt ?? m?.pricing?.input ?? null;
  const completion = m?.pricing?.completion ?? m?.pricing?.output ?? null;
  const skus = m?.pricing_skus || {};
  const free = prompt !== null && prompt !== undefined && completion !== null && completion !== undefined && Number(prompt) === 0 && Number(completion) === 0;
  return {
    id: m.id,
    name: m.name || m.id,
    description: typeof m.description === "string" ? m.description.slice(0, 320) : "",
    contextLength: m.context_length || null,
    inputModalities: (m.architecture?.input_modalities || m.input_modalities || []).map((item: any) => typeof item === "string" ? item : item?.type || "unknown"),
    outputModalities: (m.architecture?.output_modalities || m.output_modalities || []).map((item: any) => typeof item === "string" ? item : item?.type || "unknown"),
    promptPrice: prompt,
    completionPrice: completion,
    pricingSkus: skus,
    isFree: free || String(m.id || "").endsWith(":free"),
    provider: String(m.id || "").split("/")[0],
    supportedParameters: m.supported_parameters || {},
    supportedDurations: m.supported_durations || [],
    supportedResolutions: m.supported_resolutions || [],
    supportedAspectRatios: m.supported_aspect_ratios || [],
    endpoints: m.endpoints || null
  };
}

export async function GET(req: NextRequest) {
  try {
    const modality = req.nextUrl.searchParams.get("modality") || "text";
    const path = CATALOGS[modality];
    if (!path) return NextResponse.json({ error: "Kategori model tidak valid.", allowed: Object.keys(CATALOGS) }, { status: 400 });
    const headers: Record<string, string> = {};
    if (process.env.OPENROUTER_API_KEY) headers.Authorization = `Bearer ${process.env.OPENROUTER_API_KEY}`;
    const response = await fetch(`https://openrouter.ai/api/v1${path}`, {
      headers,
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(25000)
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data?.error?.message || data?.detail || `Katalog ${modality} tidak dapat dimuat.` }, { status: response.status });
    const raw = Array.isArray(data.data) ? data.data : [];
    const models = raw.filter((m: any) => typeof m.id === "string").map(normalize).filter((model: any) => model.isFree);
    return NextResponse.json({
      source: "OpenRouter live model catalog",
      modality,
      count: models.length,
      configured: Boolean(process.env.OPENROUTER_API_KEY),
      models,
      note: "Katalog ini hanya menampilkan model dengan harga input dan output tercatat nol. Ketersediaan dan kuota gratis tetap mengikuti penyedia."
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal mengambil katalog model." }, { status: 500 });
  }
}

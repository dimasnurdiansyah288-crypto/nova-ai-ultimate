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

function hasOnlyZeroPrices(value: unknown): boolean {
  if (typeof value === "number") return Number.isFinite(value) && value === 0;
  if (typeof value === "string") return value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) === 0;
  if (Array.isArray(value)) return value.every(hasOnlyZeroPrices);
  if (value && typeof value === "object") {
    const entries = Object.values(value as Record<string, unknown>);
    return entries.length > 0 && entries.every(hasOnlyZeroPrices);
  }
  return false;
}

function isVerifiedFreePricing(pricing: any, pricingSkus: any): boolean {
  if (!pricing || typeof pricing !== "object" || Array.isArray(pricing)) return false;
  const prompt = pricing.prompt ?? pricing.input;
  const completion = pricing.completion ?? pricing.output;
  if (prompt === undefined || completion === undefined) return false;
  if (!Object.values(pricing).every(hasOnlyZeroPrices)) return false;
  // Unknown SKU-level pricing cannot safely be assumed free.
  if (pricingSkus && typeof pricingSkus === "object" &&
      Object.keys(pricingSkus).length > 0 && !hasOnlyZeroPrices(pricingSkus)) return false;
  return true;
}

function normalize(m: any) {
  const prompt = m?.pricing?.prompt ?? m?.pricing?.input ?? null;
  const completion = m?.pricing?.completion ?? m?.pricing?.output ?? null;
  const free = isVerifiedFreePricing(m?.pricing, m?.pricing_skus);
  return {
    id: m.id,
    name: m.name || m.id,
    description: typeof m.description === "string" ? m.description.slice(0, 320) : "",
    contextLength: m.context_length || null,
    inputModalities: (m.architecture?.input_modalities || m.input_modalities || []).map((item: any) => typeof item === "string" ? item : item?.type || "unknown"),
    outputModalities: (m.architecture?.output_modalities || m.output_modalities || []).map((item: any) => typeof item === "string" ? item : item?.type || "unknown"),
    promptPrice: prompt,
    completionPrice: completion,
    isFree: free,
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
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      return NextResponse.json(
        { error: data?.error?.message || data?.detail || `Katalog ${modality} tidak dapat dimuat.` },
        { status: response.status >= 400 && response.status < 600 ? response.status : 502 }
      );
    }
    if (!data || !Array.isArray(data.data)) {
      return NextResponse.json({ error: "Penyedia mengembalikan format katalog yang tidak valid." }, { status: 502 });
    }
    const raw = data.data;
    const models = raw.filter((m: any) => typeof m.id === "string").map(normalize).filter((model: any) => model.isFree);
    const result = NextResponse.json({
      source: "OpenRouter live model catalog",
      modality,
      count: models.length,
      configured: Boolean(process.env.OPENROUTER_API_KEY),
      models,
      note: "Hanya model yang seluruh harga yang dipublikasikan tercatat nol yang ditampilkan. Ini bukan jaminan kuota tersedia atau bahwa penyedia tidak mengubah harga; verifikasi ulang sebelum penggunaan."
    });
    result.headers.set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    return result;
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal mengambil katalog model." }, { status: 500 });
  }
}

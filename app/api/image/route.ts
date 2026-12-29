import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";
export const maxDuration = 60;

const STYLE_PROMPTS: Record<string, string> = {
  realistic: "Photorealistic image, physically believable details and natural textures.",
  anime: "Japanese anime illustration. Preserve the requested subject and scene.",
  cartoon: "High-quality cartoon illustration. Preserve the requested subject and scene.",
  "3d": "High-quality 3D rendered image with realistic materials and depth.",
  fantasy: "Fantasy visual treatment. Do not replace the requested subject or scene.",
  cyberpunk: "Cyberpunk visual treatment with futuristic neon details, without changing the requested subject.",
  watercolor: "Watercolor painting with visible pigment texture, preserving the requested composition.",
  pixel: "Pixel art treatment, preserving the requested subject and composition.",
  illustration: "Detailed digital illustration, preserving the requested subject and composition.",
  cinematic: "Cinematic film still treatment with professional composition and color grading.",
  "clay-3d": "Hand-crafted clay 3D animation style with tactile clay textures.",
  comic: "Comic book illustration with expressive ink lines and controlled halftone shading."
};

const MOOD_PROMPTS: Record<string, string> = {
  cinematic: "Dramatic cinematic lighting.",
  bright: "Bright, cheerful lighting and clear visibility.",
  dark: "Dark, mysterious atmosphere with controlled shadows.",
  dreamy: "Soft, dreamy atmosphere and gentle lighting.",
  sunset: "Warm golden-hour sunset lighting.",
  neon: "Vivid neon lighting and glowing highlights."
};

const RATIOS = new Set(["1:1", "9:16", "16:9", "4:3", "3:4", "3:2"]);
type Engine = "auto" | "fal" | "replicate" | "openai" | "google" | "openrouter" | "pollinations";

function buildPrompt(prompt: string, style: string, mood: string) {
  return [
    "Create exactly one image. The user's description is the source of truth.",
    "Follow the requested subject, number of people or objects, actions, appearance, clothing, setting, and composition as literally as possible.",
    "Do not substitute the subject or add unrelated objects, people, text, logos, or scenery.",
    "USER'S IMAGE DESCRIPTION:",
    prompt,
    "VISUAL STYLE (rendering treatment only; do not change the described content):",
    STYLE_PROMPTS[style] || STYLE_PROMPTS.realistic,
    "LIGHTING / MOOD (lighting treatment only):",
    MOOD_PROMPTS[mood] || MOOD_PROMPTS.cinematic
  ].join("\n\n");
}

async function generatePollinations(prompt: string, ratio: string) {
  const dimensions: Record<string, [number, number]> = {
    "1:1": [1024, 1024], "9:16": [576, 1024], "3:4": [768, 1024],
    "4:3": [1024, 768], "3:2": [1024, 682], "16:9": [1024, 576]
  };
  const [width, height] = dimensions[ratio] || dimensions["1:1"];
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&nologo=true`;
  return { url, model: "Pollinations · public image service" };
}

export async function GET() {
  return NextResponse.json({
    service: "NOVA Image API",
    engines: { pollinations: true },
    recommended: "auto",
    note: "Menggunakan layanan gambar publik tanpa API key; ketersediaan dan batas layanan pihak ketiga dapat berubah."
  });
}

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = await guardRequest(req, "image", 4, 60_000, 32 * 1024);
  if (blocked) return blocked;
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
    }
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) return NextResponse.json({ error: "Deskripsi gambar tidak boleh kosong." }, { status: 400 });
    if (prompt.length > 5000) return NextResponse.json({ error: "Prompt terlalu panjang. Maksimal 5.000 karakter." }, { status: 400 });

    const ratio = typeof body.ratio === "string" && RATIOS.has(body.ratio) ? body.ratio : "1:1";
    const style = typeof body.style === "string" ? body.style : "realistic";
    const mood = typeof body.mood === "string" ? body.mood : "cinematic";
    const requested = (typeof body.engine === "string" ? body.engine : "auto") as Engine;
    if (!(["auto", "fal", "replicate", "openai", "google", "openrouter", "pollinations"] as const).includes(requested)) {
      return NextResponse.json({ error: "Mesin gambar tidak dikenal." }, { status: 400 });
    }

    if (requested !== "auto" && requested !== "pollinations") {
      return NextResponse.json({ error: "Mode gratis NOVA hanya mengizinkan Pollinations untuk gambar. Mesin berbayar dinonaktifkan agar tidak ada tagihan." }, { status: 403 });
    }
    const order: Engine[] = ["pollinations"];
    const finalPrompt = buildPrompt(prompt, style, mood);
    const failures: string[] = [];
    for (const engine of order) {
      try {
        const result = await generatePollinations(finalPrompt, ratio);
        return NextResponse.json({
          images: [result.url], model: result.model, engine, ratio, style,
          note: requested === "auto" ? "Mode Auto memakai Pollinations sebagai opsi publik tanpa API key; ketersediaan dan batas layanan pihak ketiga dapat berubah." : `Dihasilkan melalui NOVA Image API menggunakan ${result.model}. Ketersediaan dan batas layanan publik dapat berubah.`
        });
      } catch (error) {
        failures.push(`${engine}: ${error instanceof Error ? error.message : "gagal"}`);
        if (requested !== "auto") break;
      }
    }


    return NextResponse.json({
      error: failures.length
        ? `Semua mesin gambar yang dipilih gagal. ${failures.join(" | ")}`
        : "Tidak ada mesin gambar yang tersedia."
    }, { status: 502 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Terjadi kesalahan pada NOVA Image API." }, { status: 500 });
  }
}

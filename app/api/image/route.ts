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

function configuredEngines() {
  return {
    fal: Boolean(process.env.FAL_KEY),
    replicate: Boolean(process.env.REPLICATE_API_TOKEN),
    openai: Boolean(process.env.OPENAI_API_KEY),
    google: Boolean(process.env.GOOGLE_API_KEY),
    pollinations: true,
    openrouter: Boolean(process.env.OPENROUTER_API_KEY)
  };
}

function imageSize(ratio: string) {
  const sizes: Record<string, string> = {
    "1:1": "square_hd",
    "9:16": "portrait_16_9",
    "3:4": "portrait_4_3",
    "4:3": "landscape_4_3",
    "3:2": "landscape_4_3",
    "16:9": "landscape_16_9"
  };
  return sizes[ratio] || "square_hd";
}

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

async function generateFal(prompt: string, ratio: string) {
  const base = "https://queue.fal.run/fal-ai/flux/schnell";
  const headers = { Authorization: `Key ${process.env.FAL_KEY}`, "Content-Type": "application/json" };
  const submitted = await fetch(base, {
    method: "POST",
    headers,
    body: JSON.stringify({
      prompt,
      image_size: imageSize(ratio),
      num_inference_steps: 4,
      num_images: 1,
      enable_safety_checker: true
    }),
    signal: AbortSignal.timeout(15000)
  });
  const job = await submitted.json();
  if (!submitted.ok || !job?.request_id) {
    throw new Error(job?.detail || job?.message || `fal.ai gagal menerima permintaan (${submitted.status})`);
  }

  const statusUrl = `${base}/requests/${encodeURIComponent(job.request_id)}/status`;
  const resultUrl = `${base}/requests/${encodeURIComponent(job.request_id)}`;
  const deadline = Date.now() + 43000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const statusResponse = await fetch(statusUrl, { headers: { Authorization: headers.Authorization }, signal: AbortSignal.timeout(10000) });
    const status = await statusResponse.json();
    if (!statusResponse.ok) throw new Error(status?.detail || `fal.ai status error (${statusResponse.status})`);
    if (status.status === "FAILED") throw new Error(status.error || "fal.ai gagal memproses gambar.");
    if (status.status === "COMPLETED") {
      const resultResponse = await fetch(resultUrl, { headers: { Authorization: headers.Authorization }, signal: AbortSignal.timeout(15000) });
      const result = await resultResponse.json();
      if (!resultResponse.ok) throw new Error(result?.detail || "Gagal mengambil hasil dari fal.ai.");
      const url = result?.images?.[0]?.url;
      if (!url) throw new Error("fal.ai tidak mengembalikan URL gambar.");
      return { url, model: "FLUX.1 Schnell · fal.ai" };
    }
  }
  throw new Error("fal.ai masih memproses terlalu lama. Coba lagi sebentar.");
}

async function generateReplicate(prompt: string, ratio: string) {
  const response = await fetch("https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}`,
      "Content-Type": "application/json",
      Prefer: "wait=55"
    },
    body: JSON.stringify({
      input: { prompt, aspect_ratio: ratio, num_outputs: 1, output_format: "webp" }
    }),
    signal: AbortSignal.timeout(58000)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.detail || data?.error || `Replicate error (${response.status})`);
  const output = Array.isArray(data?.output) ? data.output[0] : data?.output;
  if (typeof output !== "string") {
    throw new Error(data?.status === "starting" || data?.status === "processing"
      ? "Replicate masih memproses. Coba ulang beberapa saat lagi."
      : data?.error || "Replicate tidak mengembalikan gambar.");
  }
  return { url: output, model: "FLUX Schnell · Replicate" };
}

async function generateOpenAI(prompt: string, ratio: string) {
  const size = ratio === "9:16" || ratio === "3:4" ? "1024x1536"
    : ratio === "16:9" || ratio === "4:3" || ratio === "3:2" ? "1536x1024" : "1024x1024";
  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-image-1", prompt, size, quality: "high", n: 1 }),
    signal: AbortSignal.timeout(55000)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || `OpenAI image error (${response.status})`);
  const item = data?.data?.[0];
  if (item?.b64_json) return { url: `data:image/png;base64,${item.b64_json}`, model: "GPT Image · OpenAI" };
  if (item?.url) return { url: item.url, model: "GPT Image · OpenAI" };
  throw new Error("OpenAI tidak mengembalikan gambar.");
}

async function generateGoogle(prompt: string, ratio: string) {
  const key = process.env.GOOGLE_API_KEY;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent?key=${encodeURIComponent(key || "")}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: ratio } }
    }),
    signal: AbortSignal.timeout(55000)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || `Google image error (${response.status})`);
  const part = data?.candidates?.[0]?.content?.parts?.find((item: any) => item?.inlineData?.data);
  if (!part?.inlineData?.data) throw new Error(data?.promptFeedback?.blockReason || "Gemini tidak mengembalikan gambar.");
  return { url: `data:${part.inlineData.mimeType || "image/png"};base64,${part.inlineData.data}`, model: "Gemini Flash Image · Google" };
}

async function generatePollinations(prompt: string, ratio: string) {
  const dimensions: Record<string, [number, number]> = {
    "1:1": [1024, 1024], "9:16": [576, 1024], "3:4": [768, 1024],
    "4:3": [1024, 768], "3:2": [1024, 682], "16:9": [1024, 576]
  };
  const [width, height] = dimensions[ratio] || dimensions["1:1"];
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&nologo=true`;
  return { url, model: "Pollinations · fallback" };
}

const GENERATORS: Record<Exclude<Engine, "auto" | "openrouter">, (prompt: string, ratio: string) => Promise<{url: string; model: string}>> = {
  fal: generateFal,
  replicate: generateReplicate,
  openai: generateOpenAI,
  google: generateGoogle,
  pollinations: generatePollinations
};

async function generateOpenRouter(prompt: string, ratio: string, model: string) {
  const response = await fetch("https://openrouter.ai/api/v1/images", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, prompt, aspect_ratio: ratio, response_format: "url", n: 1 }),
    signal: AbortSignal.timeout(55000)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || `OpenRouter image error (${response.status})`);
  const item = data?.data?.[0];
  if (item?.url) return { url: item.url, model: `${model} · OpenRouter` };
  if (item?.b64_json) return { url: `data:image/png;base64,${item.b64_json}`, model: `${model} · OpenRouter` };
  throw new Error("OpenRouter tidak mengembalikan gambar.");
}
export async function GET() {
  return NextResponse.json({
    service: "NOVA Image API",
    engines: configuredEngines(),
    recommended: "auto",
    note: "API key disimpan di server dan tidak dikirim ke browser."
  });
}

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = guardRequest(req, "image", 3, 60_000, 32 * 1024);
  if (blocked) return blocked;
  try {
    const body = await req.json();
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) return NextResponse.json({ error: "Deskripsi gambar tidak boleh kosong." }, { status: 400 });
    if (prompt.length > 5000) return NextResponse.json({ error: "Prompt terlalu panjang. Maksimal 5.000 karakter." }, { status: 400 });

    const ratio = typeof body.ratio === "string" && RATIOS.has(body.ratio) ? body.ratio : "1:1";
    const style = typeof body.style === "string" ? body.style : "realistic";
    const mood = typeof body.mood === "string" ? body.mood : "cinematic";
    const requested = (typeof body.engine === "string" ? body.engine : "auto") as Engine;
    if (!["auto", "fal", "replicate", "openai", "google", "openrouter", "pollinations"].includes(requested)) {
      return NextResponse.json({ error: "Mesin gambar tidak dikenal." }, { status: 400 });
    }

    if (requested !== "auto" && requested !== "pollinations") {
      return NextResponse.json({ error: "Mode gratis NOVA hanya mengizinkan Pollinations untuk gambar. Mesin berbayar dinonaktifkan agar tidak ada tagihan." }, { status: 403 });
    }
    const available = configuredEngines();
    const order: Exclude<Engine, "auto" | "openrouter">[] = ["pollinations"];
    if (requested !== "auto" && requested !== "pollinations" && !available[requested]) {
      return NextResponse.json({ error: `Mesin ${requested} belum dikonfigurasi. Tambahkan API key-nya di Vercel Environment Variables.` }, { status: 503 });
    }

    const finalPrompt = buildPrompt(prompt, style, mood);
    if (requested === "openrouter") {
      const model = typeof body.model === "string" && body.model.split("/").length === 2 && body.model.split("/").every((part: string) => /^[A-Za-z0-9._:-]+$/.test(part)) ? body.model : "";
      if (!model) return NextResponse.json({ error: "Pilih model gambar OpenRouter yang valid." }, { status: 400 });
      const result = await generateOpenRouter(finalPrompt, ratio, model);
      return NextResponse.json({ images: [result.url], model: result.model, engine: "openrouter", ratio, style, note: `Dibuat dengan ${result.model}. Biaya mengikuti harga model dan provider.` });
    }
    const failures: string[] = [];
    for (const engine of order) {
      try {
        const result = await GENERATORS[engine](finalPrompt, ratio);
        return NextResponse.json({
          images: [result.url], model: result.model, engine, ratio, style,
          note: requested === "auto" ? "Mode Auto memakai Pollinations sebagai opsi publik tanpa API key; ketersediaan dan batas layanan pihak ketiga dapat berubah." : `Dihasilkan melalui NOVA Image API menggunakan ${result.model}. Biaya dan kuota mengikuti penyedia mesin tersebut.`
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

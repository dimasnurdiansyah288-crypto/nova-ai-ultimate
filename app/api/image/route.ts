import { NextRequest, NextResponse } from "next/server";

const API = "https://aihorde.net/api";
const AGENT = "NOVA-AI:1.1:https://github.com/dimasnurdiansyah288-crypto/nova-ai-ultimate";

async function improvePrompt(original: string): Promise<string> {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) return original;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "You are an expert image-prompt translator. Translate the user's image request into concise, precise English for a text-to-image model. Preserve every requested subject, action, setting, composition, colors, clothing, and style. Do not add new objects, characters, scenery, text, or story details. Do not answer the user. Return only the final English image prompt."
            }]
          },
          contents: [{ role: "user", parts: [{ text: original }] }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 300 }
        })
      }
    );
    const data = await response.json();
    const improved = data.candidates?.[0]?.content?.parts
      ?.map((part: any) => part.text || "")
      .join("")
      .trim();
    return response.ok && improved ? improved : original;
  } catch {
    return original;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const prompt = body.prompt;
    const count = Math.min(4, Math.max(1, Number(body.count) || 4));

    if (typeof prompt !== "string" || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt tidak boleh kosong." }, { status: 400 });
    }

    const finalPrompt = await improvePrompt(prompt.trim());
    const response = await fetch(`${API}/v2/generate/async`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: process.env.AI_HORDE_API_KEY || "0000000000",
        "Client-Agent": AGENT
      },
      body: JSON.stringify({
        prompt: `${finalPrompt} ### blurry, low quality, distorted, deformed, extra limbs, duplicate subjects, text, watermark`,
        params: {
          n: count,
          width: 512,
          height: 512,
          steps: 30,
          cfg_scale: 7,
          sampler_name: "k_euler",
          karras: true
        },
        nsfw: false,
        censor_nsfw: true,
        r2: true,
        shared: false
      })
    });

    const data = await response.json();
    if (!response.ok || !data.id) {
      return NextResponse.json(
        { error: data.message || "Mesin gambar sedang sibuk." },
        { status: response.status || 502 }
      );
    }
    return NextResponse.json({ id: data.id, count });
  } catch {
    return NextResponse.json({ error: "Gagal menghubungi mesin gambar." }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id || !/^[a-f0-9-]+$/i.test(id)) {
      return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
    }

    const headers = {
      apikey: process.env.AI_HORDE_API_KEY || "0000000000",
      "Client-Agent": AGENT
    };
    const checkResponse = await fetch(
      `${API}/v2/generate/check/${encodeURIComponent(id)}`,
      { headers, cache: "no-store" }
    );
    const check = await checkResponse.json();
    if (!checkResponse.ok) {
      return NextResponse.json({ error: "Gagal memeriksa antrean." }, { status: checkResponse.status });
    }
    if (check.faulted) return NextResponse.json({ done: false, faulted: true });
    if (!check.done) return NextResponse.json({ done: false });

    const resultResponse = await fetch(
      `${API}/v2/generate/status/${encodeURIComponent(id)}`,
      { headers, cache: "no-store" }
    );
    const result = await resultResponse.json();
    const images = (result.generations || [])
      .map((generation: any) => generation.img)
      .filter((url: any) => typeof url === "string" && /^https?:\/\//i.test(url));

    if (!resultResponse.ok || images.length === 0) {
      return NextResponse.json({ error: "Hasil gambar tidak ditemukan." }, { status: 502 });
    }
    return NextResponse.json({ done: true, images });
  } catch {
    return NextResponse.json({ error: "Gagal mengambil hasil gambar." }, { status: 500 });
  }
}

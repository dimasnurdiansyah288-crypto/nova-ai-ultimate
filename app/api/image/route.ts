import { NextRequest, NextResponse } from "next/server";

const API = "https://aihorde.net/api";
const AGENT = "NOVA-AI:1.0:https://github.com/dimasnurdiansyah288-crypto/nova-ai-ultimate";

export async function POST(req: NextRequest) {
  try {
    const { prompt } = await req.json();
    if (typeof prompt !== "string" || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt tidak boleh kosong." }, { status: 400 });
    }
    const response = await fetch(`${API}/v2/generate/async`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: process.env.AI_HORDE_API_KEY || "0000000000", "Client-Agent": AGENT },
      body: JSON.stringify({
        prompt: prompt.trim(),
        params: { n: 1, width: 512, height: 512, steps: 20, cfg_scale: 7, sampler_name: "k_euler", karras: true },
        nsfw: false, censor_nsfw: true, r2: true, shared: false
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.id) {
      return NextResponse.json({ error: data.message || "Mesin gambar sedang sibuk." }, { status: response.status || 502 });
    }
    return NextResponse.json({ id: data.id });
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
    const headers = { apikey: process.env.AI_HORDE_API_KEY || "0000000000", "Client-Agent": AGENT };
    const checkResponse = await fetch(`${API}/v2/generate/check/${encodeURIComponent(id)}`, { headers, cache: "no-store" });
    const check = await checkResponse.json();
    if (!checkResponse.ok) return NextResponse.json({ error: "Gagal memeriksa antrean." }, { status: checkResponse.status });
    if (check.faulted) return NextResponse.json({ done: false, faulted: true });
    if (!check.done) return NextResponse.json({ done: false });
    const resultResponse = await fetch(`${API}/v2/generate/status/${encodeURIComponent(id)}`, { headers, cache: "no-store" });
    const result = await resultResponse.json();
    const imageUrl = result.generations?.[0]?.img;
    if (!resultResponse.ok || !imageUrl) return NextResponse.json({ error: "Hasil gambar tidak ditemukan." }, { status: 502 });
    return NextResponse.json({ done: true, imageUrl });
  } catch {
    return NextResponse.json({ error: "Gagal mengambil hasil gambar." }, { status: 500 });
  }
}

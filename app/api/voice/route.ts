import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const key = process.env.FAL_KEY;
    if (!key) return NextResponse.json({ error: "FAL_KEY belum dipasang di Vercel Environment Variables." }, { status: 503 });
    const body = await req.json();
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return NextResponse.json({ error: "Teks untuk suara tidak boleh kosong." }, { status: 400 });
    if (text.length > 12000) return NextResponse.json({ error: "Teks terlalu panjang. Maksimal 12.000 karakter." }, { status: 400 });

    const response = await fetch("https://queue.fal.run/fal-ai/minimax/speech-02-hd", {
      method: "POST",
      headers: { Authorization: `Key ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(20000)
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data?.detail || "Mesin suara gagal memproses teks." }, { status: response.status });
    const audioUrl = data?.audio?.url || data?.audio_url;
    if (!audioUrl) return NextResponse.json({ error: "Model suara tidak mengembalikan audio. Coba lagi." }, { status: 502 });
    return NextResponse.json({ audio: audioUrl, model: "MiniMax Speech-02 HD · fal.ai", note: "Suara ini dibuat oleh AI." });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Terjadi kesalahan pada NOVA Voice API." }, { status: 500 });
  }
}

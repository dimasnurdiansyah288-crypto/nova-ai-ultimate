import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = guardRequest(req, "transcribe", 4, 60_000, 4.4 * 1024 * 1024);
  if (blocked) return blocked;
  try {
    const form = await req.formData();
    const file = form.get("file");
    const model = String(form.get("model") || "");
    if (!(file instanceof File)) return NextResponse.json({ error: "Pilih file audio terlebih dahulu." }, { status: 400 });
    if (file.size === 0) return NextResponse.json({ error: "File audio kosong." }, { status: 400 });
    if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "Ukuran audio maksimal 4 MB agar sesuai batas upload Vercel standar." }, { status: 413 });
    if (file.type && !(/^(audio\/|video\/webm$|application\/octet-stream$)/i.test(file.type))) return NextResponse.json({ error: "Format file harus berupa audio yang didukung." }, { status: 415 });
    if (!/^[a-zA-Z0-9._:-]+\/[a-zA-Z0-9._:/-]+$/.test(model)) return NextResponse.json({ error: "Pilih model transkripsi yang valid." }, { status: 400 });
    return NextResponse.json({ error: "Transkripsi cloud berbayar dinonaktifkan. NOVA tidak akan mengirim audio ke layanan yang dapat menagih biaya." }, { status: 503 });
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) return NextResponse.json({ error: "OPENROUTER_API_KEY belum dipasang di Vercel." }, { status: 503 });
    const upstream = new FormData();
    upstream.append("file", file, file.name || "audio.webm");
    upstream.append("model", model);
    upstream.append("response_format", "json");
    const response = await fetch("https://openrouter.ai/api/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: upstream,
      signal: AbortSignal.timeout(55000)
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data?.error?.message || "Transkripsi gagal." }, { status: response.status });
    return NextResponse.json({ text: data.text || "", model, language: data.language || null, duration: data.duration || null });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal melakukan transkripsi." }, { status: 500 });
  }
}

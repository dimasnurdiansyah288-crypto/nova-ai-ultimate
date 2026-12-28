import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";
export const maxDuration = 60;
const BASE = "https://queue.fal.run/fal-ai/minimax/speech-02-hd";

export async function GET(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = guardRequest(req, "voice-status", 60, 60_000, 8 * 1024);
  if (blocked) return blocked;
  const requestId = req.nextUrl.searchParams.get("requestId");
  if (!requestId || !/^[a-zA-Z0-9_-]{5,200}$/.test(requestId)) return NextResponse.json({ error: "requestId tidak valid." }, { status: 400 });
  const key = process.env.FAL_KEY;
  if (!key) return NextResponse.json({ error: "FAL_KEY belum dipasang di Vercel." }, { status: 503 });
  const headers = { Authorization: `Key ${key}` };
  const statusResponse = await fetch(`${BASE}/requests/${encodeURIComponent(requestId)}/status`, { headers, signal: AbortSignal.timeout(15000) });
  const status = await statusResponse.json();
  if (!statusResponse.ok) return NextResponse.json({ error: status?.detail || "Gagal memeriksa status audio." }, { status: statusResponse.status });
  if (status.status !== "COMPLETED") return NextResponse.json({ status: status.status, logs: status.logs || [] });
  const resultResponse = await fetch(`${BASE}/requests/${encodeURIComponent(requestId)}`, { headers, signal: AbortSignal.timeout(20000) });
  const result = await resultResponse.json();
  if (!resultResponse.ok) return NextResponse.json({ error: result?.detail || "Gagal mengambil hasil audio." }, { status: resultResponse.status });
  const audio = result?.audio?.url || result?.audio_url;
  if (!audio) return NextResponse.json({ error: "Model selesai tetapi tidak mengembalikan audio." }, { status: 502 });
  return NextResponse.json({ status: "COMPLETED", audio, model: "MiniMax Speech-02 HD · fal.ai", note: "Suara ini dibuat oleh AI." });
}

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = guardRequest(req, "voice", 5, 60_000, 64 * 1024);
  if (blocked) return blocked;
  try {
    const body = await req.json();
    const provider = body.provider === undefined ? "fal" : body.provider;
    if (!["fal", "openrouter"].includes(provider)) return NextResponse.json({ error: "Provider suara tidak dikenal." }, { status: 400 });
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return NextResponse.json({ error: "Teks untuk suara tidak boleh kosong." }, { status: 400 });
    if (text.length > 12000) return NextResponse.json({ error: "Teks terlalu panjang. Maksimal 12.000 karakter." }, { status: 400 });
    return NextResponse.json({ error: "Generator suara eksternal berbayar dinonaktifkan. Fitur suara gratis akan diaktifkan setelah tersedia mesin tanpa biaya yang terverifikasi." }, { status: 503 });
    if (provider === "openrouter") {
      const key = process.env.OPENROUTER_API_KEY;
      if (!key) return NextResponse.json({ error: "OPENROUTER_API_KEY belum dipasang di Vercel." }, { status: 503 });
      const model = typeof body.model === "string" && body.model.split("/").length === 2 && body.model.split("/").every((part: string) => /^[A-Za-z0-9._:-]+$/.test(part)) ? body.model : "";
      if (!model) return NextResponse.json({ error: "Pilih model suara OpenRouter yang valid." }, { status: 400 });
      const modelInfoResponse = await fetch(`https://openrouter.ai/api/v1/audio/speech/models/${model.split("/").map(encodeURIComponent).join("/")}`, {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(12000)
      });
      const modelInfo = modelInfoResponse.ok ? await modelInfoResponse.json() : null;
      const speechParameters = modelInfo?.output_modalities?.find((item: any) => item?.type === "speech")?.supported_parameters || {};
      const voiceValues = speechParameters?.voice?.values;
      const voice = Array.isArray(voiceValues) && typeof voiceValues[0] === "string" ? voiceValues[0] : undefined;
      const response = await fetch("https://openrouter.ai/api/v1/audio/speech", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, input: text, response_format: "mp3", ...(voice ? { voice } : {}) }),
        signal: AbortSignal.timeout(55000)
      });
      if (!response.ok) { const detail = await response.text(); return NextResponse.json({ error: detail.slice(0, 500) || "OpenRouter gagal membuat suara." }, { status: response.status }); }
      const audioBytes = await response.arrayBuffer();
      const audio = `data:audio/mpeg;base64,${Buffer.from(audioBytes).toString("base64")}`;
      return NextResponse.json({ status: "COMPLETED", audio, model: `${model} · OpenRouter`, note: "Audio dibuat melalui OpenRouter." });
    }
    const key = process.env.FAL_KEY;
    if (!key) return NextResponse.json({ error: "FAL_KEY belum dipasang di Vercel Environment Variables." }, { status: 503 });
    const response = await fetch(BASE, {
      method: "POST",
      headers: { Authorization: `Key ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(20000)
    });
    const data = await response.json();
    if (!response.ok || !data?.request_id) return NextResponse.json({ error: data?.detail || "Gagal mengirim pekerjaan ke mesin suara." }, { status: response.status || 502 });
    return NextResponse.json({ status: "IN_QUEUE", requestId: data.request_id, model: "MiniMax Speech-02 HD · fal.ai", note: "Pembuatan audio berjalan di antrean fal.ai." }, { status: 202 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Terjadi kesalahan pada NOVA Voice API." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";
export const maxDuration = 60;

const OPENROUTER = "https://openrouter.ai/api/v1";

export async function GET(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = guardRequest(req, "video-status", 90, 60_000, 8 * 1024);
  if (blocked) return blocked;
  const requestId = req.nextUrl.searchParams.get("requestId");
  const provider = req.nextUrl.searchParams.get("provider") || "fal";
  if (!["fal", "openrouter"].includes(provider)) return NextResponse.json({ error: "Provider video tidak dikenal." }, { status: 400 });
  const download = req.nextUrl.searchParams.get("download") === "1";
  if (!requestId || !/^[a-zA-Z0-9_-]{5,200}$/.test(requestId)) return NextResponse.json({ error: "requestId tidak valid." }, { status: 400 });

  if (provider === "openrouter") {
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) return NextResponse.json({ error: "OPENROUTER_API_KEY belum dipasang di Vercel." }, { status: 503 });
    const statusResponse = await fetch(`${OPENROUTER}/videos/${encodeURIComponent(requestId)}`, { headers: { Authorization: `Bearer ${key}` }, redirect: "error", signal: AbortSignal.timeout(20000) });
    const status = await statusResponse.json();
    if (!statusResponse.ok) return NextResponse.json({ error: status?.error?.message || "Gagal memeriksa status video." }, { status: statusResponse.status });
    if (download) {
      if (status.status !== "completed" || !Array.isArray(status.unsigned_urls) || !status.unsigned_urls[0]) return NextResponse.json({ error: "Video belum selesai." }, { status: 409 });
      const contentUrl = status.unsigned_urls[0];
      if (typeof contentUrl !== "string" || !contentUrl.startsWith(`${OPENROUTER}/videos/`)) return NextResponse.json({ error: "URL video tidak valid." }, { status: 502 });
      const videoResponse = await fetch(contentUrl, { headers: { Authorization: `Bearer ${key}` }, redirect: "error", signal: AbortSignal.timeout(55000) });
      if (!videoResponse.ok) return NextResponse.json({ error: "Gagal mengambil file video." }, { status: videoResponse.status });
      return new Response(videoResponse.body, { headers: { "Content-Type": videoResponse.headers.get("Content-Type") || "video/mp4", "Cache-Control": "private, max-age=3600" } });
    }
    if (status.status === "completed") return NextResponse.json({ status: "COMPLETED", video: `/api/video?provider=openrouter&requestId=${encodeURIComponent(requestId)}&download=1`, model: status.model || "OpenRouter Video" });
    if (["failed", "cancelled", "expired"].includes(status.status)) return NextResponse.json({ status: "FAILED", error: status.error || `Video ${status.status}` });
    return NextResponse.json({ status: String(status.status || "IN_PROGRESS").toUpperCase() });
  }

  const key = process.env.FAL_KEY;
  if (!key) return NextResponse.json({ error: "FAL_KEY belum dipasang di Vercel." }, { status: 503 });
  const base = "https://queue.fal.run/fal-ai/veo3.1/fast";
  const headers = { Authorization: `Key ${key}` };
  const statusResponse = await fetch(`${base}/requests/${encodeURIComponent(requestId)}/status`, { headers, signal: AbortSignal.timeout(15000) });
  const status = await statusResponse.json();
  if (!statusResponse.ok) return NextResponse.json({ error: status?.detail || "Gagal memeriksa status video." }, { status: statusResponse.status });
  if (status.status !== "COMPLETED") return NextResponse.json({ status: status.status, logs: status.logs || [] });
  const resultResponse = await fetch(`${base}/requests/${encodeURIComponent(requestId)}`, { headers, signal: AbortSignal.timeout(20000) });
  const result = await resultResponse.json();
  if (!resultResponse.ok) return NextResponse.json({ error: result?.detail || "Gagal mengambil hasil video." }, { status: resultResponse.status });
  const url = result?.video?.url || result?.videos?.[0]?.url;
  if (!url) return NextResponse.json({ error: "Model selesai tetapi tidak mengembalikan URL video." }, { status: 502 });
  return NextResponse.json({ status: "COMPLETED", video: url, model: "Veo 3.1 Fast · fal.ai" });
}

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = guardRequest(req, "video", 2, 60_000, 32 * 1024);
  if (blocked) return blocked;
  try {
    const body = await req.json();
    const provider = body.provider === undefined ? "fal" : body.provider;
    if (!["fal", "openrouter"].includes(provider)) return NextResponse.json({ error: "Provider video tidak dikenal." }, { status: 400 });
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) return NextResponse.json({ error: "Deskripsi video tidak boleh kosong." }, { status: 400 });
    if (prompt.length > 4000) return NextResponse.json({ error: "Prompt video maksimal 4.000 karakter." }, { status: 400 });
    return NextResponse.json({ error: "Pembuatan video gratis dengan kualitas dan kuota yang dapat dijamin belum tersedia. Semua generator video berbayar diblokir agar tidak ada tagihan." }, { status: 503 });

    if (provider === "openrouter") {
      const key = process.env.OPENROUTER_API_KEY;
      if (!key) return NextResponse.json({ error: "OPENROUTER_API_KEY belum dipasang di Vercel." }, { status: 503 });
      const model = typeof body.model === "string" && /^[a-zA-Z0-9._:-]+\/[a-zA-Z0-9._:/-]+$/.test(body.model) ? body.model : "";
      if (!model) return NextResponse.json({ error: "Pilih model video OpenRouter yang valid." }, { status: 400 });
      const response = await fetch(`${OPENROUTER}/videos`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, prompt }),
        signal: AbortSignal.timeout(25000)
      });
      const data = await response.json();
      if (!response.ok || !data?.id) return NextResponse.json({ error: data?.error?.message || "OpenRouter gagal menerima permintaan video." }, { status: response.status || 502 });
      return NextResponse.json({ status: "IN_QUEUE", requestId: data.id, provider: "openrouter", model, note: "Video diproses secara asinkron oleh OpenRouter." }, { status: 202 });
    }

    const key = process.env.FAL_KEY;
    if (!key) return NextResponse.json({ error: "FAL_KEY belum dipasang di Vercel Environment Variables." }, { status: 503 });
    const response = await fetch("https://queue.fal.run/fal-ai/veo3.1/fast", {
      method: "POST",
      headers: { Authorization: `Key ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
      signal: AbortSignal.timeout(20000)
    });
    const data = await response.json();
    if (!response.ok || !data?.request_id) return NextResponse.json({ error: data?.detail || "Gagal mengirim pekerjaan ke mesin video." }, { status: response.status || 502 });
    return NextResponse.json({ status: "IN_QUEUE", requestId: data.request_id, provider: "fal", model: "Veo 3.1 Fast · fal.ai", note: "Proses video berjalan di antrean fal.ai." }, { status: 202 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Terjadi kesalahan pada NOVA Video API." }, { status: 500 });
  }
}

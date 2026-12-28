import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;
const FAL_KEY = () => process.env.FAL_KEY;

export async function GET(req: NextRequest) {
  const requestId = req.nextUrl.searchParams.get("requestId");
  if (!FAL_KEY()) return NextResponse.json({ error: "FAL_KEY belum dipasang di Vercel." }, { status: 503 });
  if (!requestId || !/^[a-zA-Z0-9_-]{5,200}$/.test(requestId)) return NextResponse.json({ error: "requestId tidak valid." }, { status: 400 });

  const base = "https://queue.fal.run/fal-ai/veo3.1/fast";
  const headers = { Authorization: `Key ${FAL_KEY()}` };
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
  try {
    if (!FAL_KEY()) return NextResponse.json({ error: "FAL_KEY belum dipasang di Vercel Environment Variables." }, { status: 503 });
    const body = await req.json();
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) return NextResponse.json({ error: "Deskripsi video tidak boleh kosong." }, { status: 400 });
    if (prompt.length > 4000) return NextResponse.json({ error: "Prompt video maksimal 4.000 karakter." }, { status: 400 });

    const response = await fetch("https://queue.fal.run/fal-ai/veo3.1/fast", {
      method: "POST",
      headers: { Authorization: `Key ${FAL_KEY()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
      signal: AbortSignal.timeout(20000)
    });
    const data = await response.json();
    if (!response.ok || !data?.request_id) return NextResponse.json({ error: data?.detail || "Gagal mengirim pekerjaan ke mesin video." }, { status: response.status || 502 });
    return NextResponse.json({ status: "IN_QUEUE", requestId: data.request_id, model: "Veo 3.1 Fast · fal.ai", note: "Proses video berjalan di antrean fal.ai." }, { status: 202 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Terjadi kesalahan pada NOVA Video API." }, { status: 500 });
  }
}

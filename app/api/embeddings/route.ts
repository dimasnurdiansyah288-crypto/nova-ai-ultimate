import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = guardRequest(req, "embeddings", 10, 60_000, 128 * 1024);
  if (blocked) return blocked;
  try {
    const body = await req.json();
    const model = typeof body.model === "string" ? body.model : "";
    const input = body.input;
    if (!/^[a-zA-Z0-9._:-]+\/[a-zA-Z0-9._:/-]+$/.test(model)) return NextResponse.json({ error: "Model embeddings tidak valid." }, { status: 400 });
    if ((typeof input === "string" && input.length > 100000) || !(typeof input === "string" || (Array.isArray(input) && input.length > 0 && input.length <= 128 && input.every((v) => typeof v === "string" && v.length <= 8000)))) return NextResponse.json({ error: "Input harus berupa teks atau array teks." }, { status: 400 });
    return NextResponse.json({ error: "Embeddings cloud dinonaktifkan sampai tersedia model gratis dengan harga nol yang terverifikasi." }, { status: 503 });
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) return NextResponse.json({ error: "OPENROUTER_API_KEY belum dipasang di Vercel." }, { status: 503 });
    const response = await fetch("https://openrouter.ai/api/v1/embeddings", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, input }),
      signal: AbortSignal.timeout(45000)
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data?.error?.message || "Pembuatan embeddings gagal." }, { status: response.status });
    return NextResponse.json({ model, data: data.data || [], usage: data.usage || null });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal membuat embeddings." }, { status: 500 });
  }
}

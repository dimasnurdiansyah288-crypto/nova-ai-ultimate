import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = guardRequest(req, "rerank", 10, 60_000, 128 * 1024);
  if (blocked) return blocked;
  try {
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) return NextResponse.json({ error: "OPENROUTER_API_KEY belum dipasang di Vercel." }, { status: 503 });
    const body = await req.json();
    const model = typeof body.model === "string" ? body.model : "";
    if (!/^[a-zA-Z0-9._:-]+\/[a-zA-Z0-9._:/-]+$/.test(model)) return NextResponse.json({ error: "Model rerank tidak valid." }, { status: 400 });
    if (typeof body.query !== "string" || !body.query.trim() || body.query.length > 8000 || !Array.isArray(body.documents) || body.documents.length === 0 || body.documents.length > 100 || body.documents.some((d: unknown) => typeof d !== "string" || d.length > 12000)) return NextResponse.json({ error: "Isi query dan daftar documents wajib diisi." }, { status: 400 });
    const response = await fetch("https://openrouter.ai/api/v1/rerank", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, query: body.query, documents: body.documents, top_n: body.top_n }),
      signal: AbortSignal.timeout(45000)
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data?.error?.message || "Reranking gagal." }, { status: response.status });
    return NextResponse.json({ model, results: data.results || [], usage: data.usage || null });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal melakukan reranking." }, { status: 500 });
  }
}

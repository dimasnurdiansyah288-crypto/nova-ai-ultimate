import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = await guardRequest(req, "rerank", 10, 60_000, 128 * 1024);
  if (blocked) return blocked;
  try {
    const body = await req.json();
    const model = typeof body.model === "string" ? body.model : "";
    if (!/^[a-zA-Z0-9._:-]+\/[a-zA-Z0-9._:/-]+$/.test(model)) {
      return NextResponse.json({ error: "Model rerank tidak valid." }, { status: 400 });
    }
    if (
      typeof body.query !== "string" || !body.query.trim() || body.query.length > 8000 ||
      !Array.isArray(body.documents) || body.documents.length === 0 || body.documents.length > 100 ||
      body.documents.some((document: unknown) => typeof document !== "string" || document.length > 12000)
    ) {
      return NextResponse.json({ error: "Isi query dan daftar documents wajib diisi." }, { status: 400 });
    }
    const topN = body.top_n === undefined ? undefined : Number(body.top_n);
    if (topN !== undefined && (!Number.isInteger(topN) || topN < 1 || topN > body.documents.length)) {
      return NextResponse.json({ error: "top_n harus bilangan bulat antara 1 dan jumlah dokumen." }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Reranking cloud dinonaktifkan sampai tersedia model gratis dengan harga nol yang terverifikasi." },
      { status: 503 }
    );
  } catch {
    return NextResponse.json({ error: "Permintaan rerank tidak valid." }, { status: 400 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = await guardRequest(req, "embeddings", 10, 60_000, 128 * 1024);
  if (blocked) return blocked;
  try {
    const body = await req.json();
    const model = typeof body.model === "string" ? body.model : "";
    const input = body.input;
    if (!/^[a-zA-Z0-9._:-]+\/[a-zA-Z0-9._:/-]+$/.test(model)) {
      return NextResponse.json({ error: "Model embeddings tidak valid." }, { status: 400 });
    }
    if (
      (typeof input === "string" && input.length > 100000) ||
      !(typeof input === "string" || (
        Array.isArray(input) && input.length > 0 && input.length <= 128 &&
        input.every((value) => typeof value === "string" && value.length <= 8000)
      ))
    ) {
      return NextResponse.json({ error: "Input harus berupa teks atau array teks." }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Embeddings cloud dinonaktifkan sampai tersedia model gratis dengan harga nol yang terverifikasi." },
      { status: 503 }
    );
  } catch {
    return NextResponse.json({ error: "Permintaan embeddings tidak valid." }, { status: 400 });
  }
}

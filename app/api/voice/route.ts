import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = await guardRequest(req, "voice-status", 60, 60_000, 8 * 1024);
  if (blocked) return blocked;
  const requestId = req.nextUrl.searchParams.get("requestId");
  if (!requestId || !/^[a-zA-Z0-9_-]{5,200}$/.test(requestId)) {
    return NextResponse.json({ error: "requestId tidak valid." }, { status: 400 });
  }
  return NextResponse.json(
    { error: "Pemeriksaan status suara cloud dinonaktifkan karena generator suara eksternal berbayar diblokir." },
    { status: 503 }
  );
}

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = await guardRequest(req, "voice", 5, 60_000, 64 * 1024);
  if (blocked) return blocked;
  try {
    const body = await req.json();
    const provider = body.provider === undefined ? "fal" : body.provider;
    if (!["fal", "openrouter"].includes(provider)) {
      return NextResponse.json({ error: "Provider suara tidak dikenal." }, { status: 400 });
    }
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return NextResponse.json({ error: "Teks untuk suara tidak boleh kosong." }, { status: 400 });
    if (text.length > 12000) {
      return NextResponse.json({ error: "Teks terlalu panjang. Maksimal 12.000 karakter." }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Generator suara eksternal berbayar dinonaktifkan. Fitur suara gratis akan diaktifkan setelah tersedia mesin tanpa biaya yang terverifikasi." },
      { status: 503 }
    );
  } catch {
    return NextResponse.json({ error: "Gagal memproses permintaan suara." }, { status: 400 });
  }
}

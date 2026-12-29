import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = await guardRequest(req, "video-status", 90, 60_000, 8 * 1024);
  if (blocked) return blocked;
  const requestId = req.nextUrl.searchParams.get("requestId");
  if (!requestId || !/^[a-zA-Z0-9_-]{5,200}$/.test(requestId)) {
    return NextResponse.json({ error: "requestId tidak valid." }, { status: 400 });
  }
  return NextResponse.json(
    { error: "Pemeriksaan status video cloud dinonaktifkan karena generator video eksternal berbayar diblokir." },
    { status: 503 }
  );
}

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = await guardRequest(req, "video", 3, 60_000, 32 * 1024);
  if (blocked) return blocked;
  try {
    const body = await req.json();
    const provider = body.provider === undefined ? "fal" : body.provider;
    if (!["fal", "openrouter"].includes(provider)) {
      return NextResponse.json({ error: "Provider video tidak dikenal." }, { status: 400 });
    }
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) return NextResponse.json({ error: "Deskripsi video tidak boleh kosong." }, { status: 400 });
    if (prompt.length > 4000) {
      return NextResponse.json({ error: "Prompt video maksimal 4.000 karakter." }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Pembuatan video gratis dengan kualitas dan kuota yang dapat dijamin belum tersedia. Semua generator video berbayar diblokir agar tidak ada tagihan." },
      { status: 503 }
    );
  } catch {
    return NextResponse.json({ error: "Gagal memproses permintaan video." }, { status: 400 });
  }
}

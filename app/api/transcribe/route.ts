import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = await guardRequest(req, "transcribe", 4, 60_000, 4.4 * 1024 * 1024);
  if (blocked) return blocked;

  try {
    const form = await req.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Pilih file audio terlebih dahulu." }, { status: 400 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "File audio kosong." }, { status: 400 });
    }
    if (file.size > 4 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Ukuran audio maksimal 4 MB agar sesuai batas upload Vercel standar." },
        { status: 413 }
      );
    }
    if (file.type && !(/^(audio\/|video\/webm$|application\/octet-stream$)/i.test(file.type))) {
      return NextResponse.json({ error: "Format file harus berupa audio yang didukung." }, { status: 415 });
    }

    return NextResponse.json(
      { error: "Transkripsi cloud dinonaktifkan agar NOVA tidak mengirim audio ke layanan yang dapat menagih biaya." },
      { status: 503 }
    );
  } catch {
    return NextResponse.json({ error: "Gagal memproses file audio." }, { status: 400 });
  }
}

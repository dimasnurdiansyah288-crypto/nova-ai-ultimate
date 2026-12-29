import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { authConfigured, createSessionToken, setSessionCookie } from "../../_lib/auth";
import { guardRequest } from "../../_lib/guard";

export async function POST(req: NextRequest) {
  const blocked = await guardRequest(req, "auth-login", 5, 60_000, 4096);
  if (blocked) return blocked;
  if (!authConfigured()) {
    return NextResponse.json({ error: "Akses belum dikonfigurasi. Tambahkan NOVA_ACCESS_PASSWORD minimal 16 karakter di Vercel." }, { status: 503 });
  }
  try {
    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Permintaan masuk tidak valid." }, { status: 400 });
    }
    const supplied = typeof body.password === "string" ? body.password : "";
    const expected = process.env.NOVA_ACCESS_PASSWORD || "";
    const a = Buffer.from(supplied);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return NextResponse.json({ error: "Kata sandi NOVA salah." }, { status: 401 });
    }
    const token = createSessionToken();
    if (!token) return NextResponse.json({ error: "Konfigurasi kata sandi NOVA tidak valid." }, { status: 503 });
    const response = NextResponse.json({ authenticated: true });
    response.headers.set("Cache-Control", "no-store, max-age=0");
    response.headers.set("Pragma", "no-cache");
    setSessionCookie(response, token);
    return response;
  } catch {
    return NextResponse.json({ error: "Permintaan masuk tidak valid." }, { status: 400 });
  }
}

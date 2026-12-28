import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const COOKIE = "nova_session";
const SESSION_SECONDS = 7 * 24 * 60 * 60;

function signature(expires: string, password: string) {
  return createHmac("sha256", password).update(expires).digest("hex");
}

export function authConfigured() {
  return Boolean(process.env.NOVA_ACCESS_PASSWORD && process.env.NOVA_ACCESS_PASSWORD.length >= 16);
}

export function createSessionToken() {
  const password = process.env.NOVA_ACCESS_PASSWORD;
  if (!password || password.length < 16) return null;
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  return `${expires}.${signature(expires, password)}`;
}

export function verifySession(req: NextRequest) {
  const password = process.env.NOVA_ACCESS_PASSWORD;
  if (!password || password.length < 16) return false;
  const token = req.cookies.get(COOKIE)?.value || "";
  const [expires, supplied] = token.split(".");
  if (!expires || !supplied || !/^\d{10}$/.test(expires) || !/^[a-f0-9]{64}$/.test(supplied)) return false;
  if (Number(expires) <= Math.floor(Date.now() / 1000)) return false;
  const expected = signature(expires, password);
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
}

export function requireNOVAAuth(req: NextRequest) {
  if (!authConfigured()) {
    return NextResponse.json(
      { error: "Akses NOVA belum dikonfigurasi. Tambahkan NOVA_ACCESS_PASSWORD (minimal 16 karakter) di Vercel Environment Variables." },
      { status: 503 }
    );
  }
  if (!verifySession(req)) {
    return NextResponse.json({ error: "Sesi tidak ada atau sudah berakhir. Masuk kembali ke NOVA." }, { status: 401 });
  }
  return null;
}

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS
  });
}

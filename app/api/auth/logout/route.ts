import { NextRequest, NextResponse } from "next/server";
import { guardRequest } from "../../_lib/guard";

export async function POST(req: NextRequest) {
  const blocked = await guardRequest(req, "auth-logout", 10, 60_000, 4096);
  if (blocked) return blocked;
  const response = NextResponse.json({ authenticated: false });
  response.headers.set("Cache-Control", "no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.cookies.set("nova_session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0
  });
  return response;
}

import { NextRequest, NextResponse } from "next/server";
import { authConfigured, verifySession } from "../../_lib/auth";

export async function GET(req: NextRequest) {
  const response = NextResponse.json({
    configured: authConfigured(),
    authenticated: authConfigured() && verifySession(req)
  });
  response.headers.set("Cache-Control", "no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  return response;
}

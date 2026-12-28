import { NextRequest, NextResponse } from "next/server";
import { authConfigured, verifySession } from "../../_lib/auth";

export async function GET(req: NextRequest) {
  return NextResponse.json({
    configured: authConfigured(),
    authenticated: authConfigured() && verifySession(req)
  });
}

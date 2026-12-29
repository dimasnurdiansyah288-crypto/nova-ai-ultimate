import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const requestHeaders = new Headers(request.headers);

  // Never trust a caller-supplied correlation ID.
  requestHeaders.set("x-nova-request-id", requestId);

  const response = NextResponse.next({
    request: { headers: requestHeaders }
  });
  response.headers.set("X-Request-ID", requestId);
  return response;
}

export const config = {
  matcher: ["/api/:path*"]
};

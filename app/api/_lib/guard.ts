import { NextRequest, NextResponse } from "next/server";

// Best-effort per-instance limiter. Vercel serverless instances do not share memory;
// use a shared Redis/Upstash store before opening NOVA to a large public audience.
const MAX_BUCKETS = 5000;
const OVERFLOW_BUCKET = "__nova_rate_limit_overflow__";
const buckets = new Map<string, { count: number; resetAt: number }>();

export async function guardRequest(
  req: NextRequest,
  scope: string,
  limit: number,
  windowMs = 60_000,
  maxBytes = 64 * 1024
): Promise<NextResponse | null> {
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== req.nextUrl.host) {
        return NextResponse.json({ error: "Permintaan lintas situs ditolak." }, { status: 403, headers: { "Cache-Control": "no-store" } });
      }
    } catch {
      return NextResponse.json({ error: "Origin permintaan tidak valid." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
  }

  const rawLength = req.headers.get("content-length");
  if (rawLength !== null) {
    const length = Number(rawLength);
    if (!Number.isSafeInteger(length) || length < 0) {
      return NextResponse.json({ error: "Header ukuran permintaan tidak valid." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    if (length > maxBytes) {
      return NextResponse.json({ error: "Ukuran permintaan terlalu besar." }, { status: 413, headers: { "Cache-Control": "no-store" } });
    }
  }

  // Content-Length is optional and can be absent for streamed/chunked bodies.
  // Inspect a clone so the route handler can still parse the original request.
  if (req.method !== "GET" && req.method !== "HEAD" && req.body) {
    try {
      const actualLength = (await req.clone().arrayBuffer()).byteLength;
      if (actualLength > maxBytes) {
        return NextResponse.json({ error: "Ukuran permintaan terlalu besar." }, { status: 413, headers: { "Cache-Control": "no-store" } });
      }
    } catch {
      return NextResponse.json({ error: "Body permintaan tidak dapat dibaca." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
  }

  // Only trust the platform-injected Vercel header. X-Forwarded-For can be
  // supplied or extended by clients and must not be used as an authentication
  // or rate-limit identity. Unknown clients share a conservative instance bucket.
  const ip = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const requestedKey = scope + ":" + ip;
  let key = requestedKey;
  const now = Date.now();

  // Keep memory bounded without clearing active counters. Clearing the whole
  // map at capacity would reset every client's limit and create an easy bypass.
  if (!buckets.has(key) && buckets.size >= MAX_BUCKETS - 1) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey);
    }
    if (!buckets.has(key) && buckets.size >= MAX_BUCKETS - 1) {
      // Once the per-instance table is full, unknown identities share one
      // conservative bucket rather than evicting active limits or growing memory.
      key = OVERFLOW_BUCKET;
    }
  }
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  current.count += 1;
  if (current.count > limit) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi." },
      { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(Math.max(1, Math.ceil((current.resetAt - now) / 1000))) } }
    );
  }
  return null;
}

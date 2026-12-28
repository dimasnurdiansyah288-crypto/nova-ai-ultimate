import { NextRequest, NextResponse } from "next/server";

// Best-effort per-instance limiter. Vercel serverless instances do not share memory;
// use a shared Redis/Upstash store before opening NOVA to a large public audience.
const buckets = new Map<string, { count: number; resetAt: number }>();

export function guardRequest(
  req: NextRequest,
  scope: string,
  limit: number,
  windowMs = 60_000,
  maxBytes = 64 * 1024
): NextResponse | null {
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== req.nextUrl.host) {
        return NextResponse.json({ error: "Permintaan lintas situs ditolak." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Origin permintaan tidak valid." }, { status: 403 });
    }
  }

  const length = Number(req.headers.get("content-length") || 0);
  if (Number.isFinite(length) && length > maxBytes) {
    return NextResponse.json({ error: "Ukuran permintaan terlalu besar." }, { status: 413 });
  }

  const forwarded = req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-forwarded-for")?.split(",").slice(-1)[0]?.trim();
  const ip = forwarded || req.headers.get("x-real-ip") || "unknown";
  const key = scope + ":" + ip;
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [bucketKey, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(bucketKey);
    if (buckets.size > 5000) buckets.clear();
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
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((current.resetAt - now) / 1000))) } }
    );
  }
  return null;
}

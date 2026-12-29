import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";
export const maxDuration = 60;

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const FREE_MODEL = "openrouter/free";

export async function GET() {
  return NextResponse.json({
    service: "NOVA Chat API",
    providers: { openrouter: Boolean(process.env.OPENROUTER_API_KEY) },
    default: "auto",
    model: FREE_MODEL,
    note: "Hanya Free Router yang diizinkan. Tidak ada fallback ke API berbayar."
  });
}

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = await guardRequest(req, "chat", 12, 60_000, 256 * 1024);
  if (blocked) return blocked;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
    }
    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return NextResponse.json({ error: "Pesan tidak boleh kosong." }, { status: 400 });
    }
    if (body.messages.length > 60) {
      return NextResponse.json({ error: "Percakapan terlalu panjang. Mulai percakapan baru." }, { status: 400 });
    }

    const messages = body.messages.map((message: any) => ({
      role: message?.role === "assistant" ? "assistant" : "user",
      content: typeof message?.content === "string" ? message.content.slice(0, 20_000) : ""
    })).filter((message: any) => message.content);

    if (!messages.length) {
      return NextResponse.json({ error: "Isi pesan tidak valid." }, { status: 400 });
    }

    const provider = typeof body.provider === "string" ? body.provider : "auto";
    if (provider !== "auto" && provider !== "openrouter") {
      return NextResponse.json({ error: "NOVA hanya mengizinkan OpenRouter Free Router. Provider berbayar diblokir." }, { status: 403 });
    }

    const model = typeof body.model === "string" && body.model ? body.model : FREE_MODEL;
    if (model !== FREE_MODEL) {
      return NextResponse.json({ error: "Model berbayar atau yang belum terverifikasi gratis diblokir. Gunakan OpenRouter Free Router." }, { status: 403 });
    }

    const key = process.env.OPENROUTER_API_KEY;
    if (!key) {
      return NextResponse.json({ error: "OpenRouter Free Router belum dikonfigurasi. NOVA tidak akan beralih ke layanan berbayar." }, { status: 503 });
    }

    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://nova-ai-ultimate-6ox2.vercel.app",
        "X-Title": "NOVA AI"
      },
      body: JSON.stringify({ model: FREE_MODEL, messages, max_tokens: 4096, stream: body.stream === true }),
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(55_000)]),
      redirect: "error"
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      return NextResponse.json(
        { error: data?.error?.message || `OpenRouter Free Router gagal (${response.status}). Tidak ada fallback berbayar.` },
        { status: response.status >= 400 && response.status < 600 ? response.status : 502 }
      );
    }

    if (body.stream === true) {
      if (!response.body) {
        return NextResponse.json({ error: "Penyedia tidak menyediakan aliran respons." }, { status: 502 });
      }
      return new Response(response.body, {
        headers: {
          "Content-Type": response.headers.get("content-type") || "text/event-stream; charset=utf-8",
          "Cache-Control": "no-store, no-cache, no-transform",
          "X-Accel-Buffering": "no"
        }
      });
    }

    const data = await response.json().catch(() => ({}));
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      return NextResponse.json({ error: "Model tidak mengembalikan teks." }, { status: 502 });
    }

    return NextResponse.json({ text, provider: "openrouter", model: data?.model || FREE_MODEL, fallback: false });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Terjadi kesalahan pada NOVA Chat API." },
      { status: 500 }
    );
  }
}

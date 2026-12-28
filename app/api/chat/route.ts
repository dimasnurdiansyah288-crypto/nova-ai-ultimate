import { NextRequest, NextResponse } from "next/server";
import { requireNOVAAuth } from "../_lib/auth";
import { guardRequest } from "../_lib/guard";

export const runtime = "nodejs";
export const maxDuration = 60;

type ChatProvider = "anthropic" | "openai" | "google" | "openrouter";
const MODELS: Record<ChatProvider, string> = {
  anthropic: "claude-sonnet-4-20250514",
  openai: "gpt-4.1",
  google: "gemini-3.5-flash-lite",
  openrouter: "openrouter/free"
};

function available(provider: ChatProvider) {
  return Boolean(process.env[provider === "anthropic" ? "ANTHROPIC_API_KEY" : provider === "openai" ? "OPENAI_API_KEY" : provider === "google" ? "GOOGLE_API_KEY" : "OPENROUTER_API_KEY"]);
}

async function callAnthropic(messages: any[]) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: MODELS.anthropic, max_tokens: 4096,
      messages: messages.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }))
    }),
    signal: AbortSignal.timeout(50000)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || "Claude API gagal.");
  const text = data.content?.filter((item: any) => item.type === "text").map((item: any) => item.text).join("\n") || "";
  if (!text) throw new Error("Claude tidak mengembalikan teks.");
  return text;
}

async function callOpenAI(messages: any[]) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({ model: MODELS.openai, messages: messages.map((m) => ({ role: m.role, content: m.content })) }),
    signal: AbortSignal.timeout(50000)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || "OpenAI API gagal.");
  const text = data.choices?.[0]?.message?.content || "";
  if (!text) throw new Error("OpenAI tidak mengembalikan teks.");
  return text;
}

async function callOpenRouter(messages: any[], model: string) {
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://nova-ai-ultimate-6ox2.vercel.app", "X-Title": "NOVA AI" },
    body: JSON.stringify({ model, messages: messages.map((m) => ({ role: m.role, content: m.content })), max_tokens: 4096 }),
    signal: AbortSignal.timeout(55000)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || `OpenRouter API gagal (${response.status}).`);
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new Error("Model OpenRouter tidak mengembalikan teks.");
  return text;
}

async function callGoogle(messages: any[]) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELS.google}:generateContent?key=${encodeURIComponent(process.env.GOOGLE_API_KEY!)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }))
    }),
    signal: AbortSignal.timeout(50000)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || "Gemini API gagal.");
  const text = data.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("") || "";
  if (!text) throw new Error("Gemini tidak mengembalikan teks.");
  return text;
}

const CALLS: Record<Exclude<ChatProvider, "openrouter">, (messages: any[]) => Promise<string>> = {
  anthropic: callAnthropic, openai: callOpenAI, google: callGoogle
};

export async function GET() {
  return NextResponse.json({
    service: "NOVA Chat API",
    providers: { anthropic: available("anthropic"), openai: available("openai"), google: available("google"), openrouter: available("openrouter") },
    default: "auto"
  });
}

export async function POST(req: NextRequest) {
  const denied = requireNOVAAuth(req);
  if (denied) return denied;
  const blocked = guardRequest(req, "chat", 12, 60_000, 256 * 1024);
  if (blocked) return blocked;
  try {
    const body = await req.json();
    const messages = body.messages;
    if (!Array.isArray(messages) || messages.length === 0) return NextResponse.json({ error: "Pesan tidak boleh kosong." }, { status: 400 });
    if (messages.length > 60) return NextResponse.json({ error: "Percakapan terlalu panjang. Mulai percakapan baru." }, { status: 400 });
    const safeMessages = messages.map((m: any) => ({
      role: m?.role === "assistant" ? "assistant" : "user",
      content: typeof m?.content === "string" ? m.content.slice(0, 20000) : ""
    })).filter((m: any) => m.content);
    if (!safeMessages.length) return NextResponse.json({ error: "Isi pesan tidak valid." }, { status: 400 });

    const requested = typeof body.provider === "string" ? body.provider : "auto";
    const valid: ChatProvider[] = ["anthropic", "openai", "google", "openrouter"];
    if (requested !== "auto" && !valid.includes(requested as ChatProvider)) return NextResponse.json({ error: "Provider chat tidak dikenal." }, { status: 400 });
    const order: ChatProvider[] = requested === "auto"
      ? (available("openrouter") ? ["openrouter"] : [])
      : [requested as ChatProvider];
    if (!order.length) return NextResponse.json({ error: "NOVA Auto hanya memakai OpenRouter Free Router. Pasang OPENROUTER_API_KEY atau pilih provider secara manual. Provider manual dapat berbayar." }, { status: 503 });

    const errors: string[] = [];
    for (const provider of order) {
      if (!available(provider)) {
        errors.push(`${provider}: API key belum dipasang`);
        continue;
      }
      try {
        const selectedModel = provider === "openrouter" ? (requested === "auto" ? "openrouter/free" : (typeof body.model === "string" && /^[a-zA-Z0-9._:-]+\/[a-zA-Z0-9._:/-]+$/.test(body.model) ? body.model : "openrouter/free")) : MODELS[provider];
        const text = provider === "openrouter" ? await callOpenRouter(safeMessages, selectedModel) : await CALLS[provider](safeMessages);
        return NextResponse.json({ text, provider, model: selectedModel, fallback: requested === "auto" && provider !== order[0] });
      } catch (error) {
        errors.push(`${provider}: ${error instanceof Error ? error.message : "gagal"}`);
        if (requested !== "auto") break;
      }
    }
    return NextResponse.json({ error: `Semua penyedia Chat gagal. ${errors.join(" | ")}` }, { status: 502 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Terjadi kesalahan pada NOVA Chat API." }, { status: 500 });
  }
}

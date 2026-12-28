import { NextResponse } from "next/server";
import { authConfigured } from "../_lib/auth";

export async function GET() {
  const keys = {
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
    openai: Boolean(process.env.OPENAI_API_KEY),
    google: Boolean(process.env.GOOGLE_API_KEY),
    fal: Boolean(process.env.FAL_KEY),
    openrouter: Boolean(process.env.OPENROUTER_API_KEY),
    replicate: Boolean(process.env.REPLICATE_API_TOKEN)
  };
  return NextResponse.json({
    service: "NOVA AI API Gateway",
    status: authConfigured() ? "operational" : "setup_required",
    features: {
      chat: { endpoint: "/api/chat", providers: { anthropic: keys.anthropic, openai: keys.openai, google: keys.google, openrouter: keys.openrouter }, modelCatalog: "/api/models?modality=text" },
      image: { endpoint: "/api/image", providers: { fal: keys.fal, replicate: keys.replicate, openai: keys.openai, google: keys.google, openrouter: keys.openrouter, pollinations: true }, auto: "pollinations (public third-party; availability not guaranteed)" },
      video: { endpoint: "/api/video", providers: { fal: keys.fal, openrouter: keys.openrouter } },
      voice: { endpoint: "/api/voice", providers: { fal: keys.fal, openrouter: keys.openrouter }, modelCatalog: "/api/models?modality=speech" },
      transcription: { endpoint: "/api/transcribe", providers: { openrouter: keys.openrouter }, modelCatalog: "/api/models?modality=transcription" },
      embeddings: { endpoint: "/api/embeddings", providers: { openrouter: keys.openrouter }, modelCatalog: "/api/models?modality=embeddings" },
      rerank: { endpoint: "/api/rerank", providers: { openrouter: keys.openrouter }, modelCatalog: "/api/models?modality=rerank" },
      modelCatalog: { endpoint: "/api/models", modalities: ["text", "image", "video", "speech", "transcription", "audio", "embeddings", "rerank", "decisions", "all"], provider: "OpenRouter" }
    },
    security: { secretsServerSide: true, requestGuards: "Origin validation, payload-size checks, and best-effort per-instance rate limits on API generation endpoints.", rateLimitNote: "Per-instance memory is not a distributed rate limiter; configure shared Redis/Upstash before high-traffic public launch.", authentication: { enabled: authConfigured(), method: "shared password with signed HttpOnly session cookie" } }
  });
}

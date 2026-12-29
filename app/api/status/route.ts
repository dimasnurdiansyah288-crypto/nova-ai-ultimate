import { NextResponse } from "next/server";
import { authConfigured } from "../_lib/auth";

export async function GET() {
  return NextResponse.json({
    service: "NOVA AI API Gateway",
    status: !authConfigured() ? "setup_required" : process.env.OPENROUTER_API_KEY ? "operational" : "degraded",
    freeOnly: true,
    features: {
      chat: { endpoint: "/api/chat", provider: "OpenRouter Free Router", configured: Boolean(process.env.OPENROUTER_API_KEY), modelCatalog: "/api/models?modality=text" },
      image: { endpoint: "/api/image", provider: "Pollinations public image service", configured: true, note: "Public third-party availability and limits are not guaranteed." },
      video: { endpoint: "/api/video", status: "disabled_until_verified_free_provider" },
      voice: { endpoint: "/api/voice", status: "disabled_until_verified_free_provider" },
      transcription: { endpoint: "/api/transcribe", status: "disabled_until_verified_free_provider" },
      embeddings: { endpoint: "/api/embeddings", status: "disabled_until_verified_free_provider" },
      rerank: { endpoint: "/api/rerank", status: "disabled_until_verified_free_provider" },
      modelCatalog: { endpoint: "/api/models", modalities: ["text", "image", "video", "speech", "transcription", "audio", "embeddings", "rerank", "decisions", "all"], provider: "OpenRouter" }
    },
    security: {
      secretsServerSide: true,
      requestGuards: "Origin validation, payload-size checks, and best-effort per-instance rate limits on API generation endpoints.",
      rateLimitNote: "Per-instance memory is not a distributed rate limiter; configure a shared store before high-traffic public launch.",
      authentication: { enabled: authConfigured(), method: "shared password with signed HttpOnly session cookie" }
    }
  });
}

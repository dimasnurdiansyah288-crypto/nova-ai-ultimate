import { NextResponse } from "next/server";
import { authConfigured } from "../_lib/auth";

export async function GET() {
  const authenticationConfigured = authConfigured();
  const chatProviderConfigured = Boolean(process.env.OPENROUTER_API_KEY);
  const response = NextResponse.json({
    service: "NOVA AI API Gateway",
    status: !authenticationConfigured ? "setup_required" : chatProviderConfigured ? "configured" : "degraded",
    freeOnly: true,
    deployment: {
      platform: process.env.VERCEL ? "vercel" : "self-hosted",
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "unknown",
      commit: process.env.VERCEL_GIT_COMMIT_SHA || null
    },
    features: {
      chat: { endpoint: "/api/chat", provider: "OpenRouter Free Router", configured: chatProviderConfigured, modelCatalog: "/api/models?modality=text" },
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
      authentication: { enabled: authenticationConfigured, method: "shared password with signed HttpOnly session cookie" }
    }
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

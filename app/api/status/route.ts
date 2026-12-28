import { NextResponse } from "next/server";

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
    status: "operational",
    features: {
      chat: { endpoint: "/api/chat", providers: { anthropic: keys.anthropic, openai: keys.openai, google: keys.google, openrouter: keys.openrouter }, modelCatalog: "/api/models?modality=text" },
      image: { endpoint: "/api/image", providers: { fal: keys.fal, replicate: keys.replicate, openai: keys.openai, google: keys.google, pollinations: true } },
      video: { endpoint: "/api/video", providers: { fal: keys.fal } },
      voice: { endpoint: "/api/voice", providers: { fal: keys.fal } }
    },
    security: "Provider credentials are only checked server-side and are never returned."
  });
}

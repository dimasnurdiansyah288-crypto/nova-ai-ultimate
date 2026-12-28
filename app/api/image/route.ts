import { NextRequest, NextResponse } from "next/server";

const STYLE_PROMPTS: Record<string, string> = {
  realistic: "Photorealistic image, physically believable details and natural textures.",
  anime: "Japanese anime illustration. Keep the requested subject and scene exactly as described.",
  cartoon: "High-quality cartoon illustration. Keep the requested subject and scene exactly as described.",
  "3d": "High-quality 3D rendered image with realistic materials and depth.",
  fantasy: "Fantasy visual treatment. Do not invent or replace the requested subject or scene.",
  cyberpunk: "Cyberpunk visual treatment with futuristic neon details, without changing the requested subject.",
  watercolor: "Watercolor painting with visible pigment texture, preserving the requested composition.",
  pixel: "Pixel art treatment, preserving the requested subject and composition.",
  illustration: "Detailed digital illustration, preserving the requested subject and composition.",
  cinematic: "Cinematic film still treatment with professional composition and color grading.",
  "clay-3d": "Hand-crafted clay 3D animation style with tactile clay textures.",
  comic: "Comic book illustration with expressive ink lines and controlled halftone shading."
};

const MOOD_PROMPTS: Record<string, string> = {
  cinematic: "Dramatic cinematic lighting.",
  bright: "Bright, cheerful lighting and clear visibility.",
  dark: "Dark, mysterious atmosphere with controlled shadows.",
  dreamy: "Soft, dreamy atmosphere and gentle lighting.",
  sunset: "Warm golden-hour sunset lighting.",
  neon: "Vivid neon lighting and glowing highlights."
};

const ALLOWED_RATIOS = new Set(["1:1", "9:16", "16:9", "4:3", "3:4", "3:2"]);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";

    if (!prompt) {
      return NextResponse.json({ error: "Deskripsi gambar tidak boleh kosong." }, { status: 400 });
    }

    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GOOGLE_API_KEY belum dipasang di Vercel Environment Variables." },
        { status: 500 }
      );
    }

    const ratio = typeof body.ratio === "string" && ALLOWED_RATIOS.has(body.ratio)
      ? body.ratio
      : "1:1";
    const style = typeof body.style === "string" ? body.style : "realistic";
    const mood = typeof body.mood === "string" ? body.mood : "cinematic";

    // Preserve the user's original request. Style and lighting are supplementary,
    // never instructions to replace the subject, objects, or scene.
    const finalPrompt = [
      "Generate exactly one finished image. The user's description below is the source of truth.",
      "Follow the requested subject, number of people or objects, actions, appearance, clothing, setting, and composition as literally as possible.",
      "Do not substitute the subject. Do not add unrelated objects, people, text, logos, or scenery.",
      "If the description is in Indonesian, understand it directly; do not reinterpret it as a different scene.",
      "USER'S IMAGE DESCRIPTION:",
      prompt,
      "VISUAL STYLE (apply only as rendering treatment; do not change the described content):",
      STYLE_PROMPTS[style] || STYLE_PROMPTS.realistic,
      "LIGHTING / MOOD (apply only as lighting treatment):",
      MOOD_PROMPTS[mood] || MOOD_PROMPTS.cinematic
    ].join("\n\n");

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: finalPrompt }] }],
        generationConfig: {
          responseModalities: ["IMAGE"],
          imageConfig: { aspectRatio: ratio }
        }
      })
    });

    const data = await response.json();
    if (!response.ok) {
      const message = data?.error?.message || "Google Gemini gagal membuat gambar.";
      return NextResponse.json({ error: message }, { status: response.status });
    }

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find((part: any) => part?.inlineData?.data);
    if (!imagePart?.inlineData?.data) {
      const reason = data?.promptFeedback?.blockReason;
      return NextResponse.json(
        { error: reason ? `Permintaan gambar diblokir oleh filter keamanan: ${reason}` : "Gemini tidak mengembalikan gambar. Coba perjelas deskripsi gambar." },
        { status: 502 }
      );
    }

    const mimeType = imagePart.inlineData.mimeType || "image/png";
    const imageUrl = `data:${mimeType};base64,${imagePart.inlineData.data}`;

    return NextResponse.json({
      images: [imageUrl],
      model: "Google Gemini 3.1 Flash Image",
      ratio,
      style,
      note: "Dibuat langsung dengan model gambar Gemini. Ketersediaan dan kuota mengikuti akun Google AI API."
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Terjadi kesalahan saat membuat gambar." },
      { status: 500 }
    );
  }
}

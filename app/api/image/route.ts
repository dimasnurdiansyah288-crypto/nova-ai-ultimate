import { NextRequest, NextResponse } from "next/server";

async function improvePrompt(original: string): Promise<string> {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) return original;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "You are an expert image-prompt translator. Translate the user's image request into concise, precise English for a text-to-image model. Preserve every requested subject, action, setting, composition, colors, clothing, and style. Do not add new objects, characters, scenery, text, or story details. Do not answer the user. Return only the final English image prompt."
            }]
          },
          contents: [{ role: "user", parts: [{ text: original }] }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 300 }
        })
      }
    );
    const data = await response.json();
    const improved = data.candidates?.[0]?.content?.parts
      ?.map((part: any) => part.text || "")
      .join("")
      .trim();
    return response.ok && improved ? improved : original;
  } catch {
    return original;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const prompt = body.prompt;

    if (typeof prompt !== "string" || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt tidak boleh kosong." }, { status: 400 });
    }

    const ratio = typeof body.ratio === "string" ? body.ratio : "1:1";
    const style = typeof body.style === "string" ? body.style : "realistic";
    const mood = typeof body.mood === "string" ? body.mood : "cinematic";
    const dimensions: Record<string, { width: number; height: number }> = {
      "1:1": { width: 768, height: 768 },
      "9:16": { width: 576, height: 1024 },
      "16:9": { width: 1024, height: 576 },
      "4:3": { width: 768, height: 576 },
      "3:4": { width: 576, height: 768 },
      "3:2": { width: 768, height: 512 }
    };
    const stylePrompts: Record<string, string> = {
      realistic: "photorealistic, realistic textures, natural details",
      anime: "Japanese anime art style, expressive clean linework, detailed anime illustration",
      cartoon: "vibrant cartoon illustration, appealing shapes, expressive character design",
      "3d": "high quality 3D render, detailed materials, dimensional lighting",
      fantasy: "epic fantasy concept art, imaginative magical world, intricate environment",
      cyberpunk: "cyberpunk visual style, futuristic neon atmosphere, sci-fi city aesthetic",
      watercolor: "traditional watercolor painting, soft pigment washes, artistic paper texture",
      pixel: "detailed pixel art style, crisp pixel clusters, retro game art",
      illustration: "premium digital illustration, polished editorial artwork",
      cinematic: "cinematic film still, dramatic composition, professional color grading",
      "clay-3d": "cute claymation 3D style, handmade clay textures, soft studio lighting",
      comic: "dynamic comic book art, bold ink outlines, halftone shading"
    };
    const moodPrompts: Record<string, string> = {
      cinematic: "cinematic dramatic lighting",
      bright: "bright cheerful daylight, vibrant colors",
      dark: "moody dark atmosphere, deep shadows",
      dreamy: "dreamy soft lighting, ethereal atmosphere",
      sunset: "warm golden hour sunset lighting",
      neon: "vivid neon lighting, glowing highlights"
    };
    const selectedDimensions = dimensions[ratio] || dimensions["1:1"];
    const selectedStyle = stylePrompts[style] || stylePrompts.realistic;
    const selectedMood = moodPrompts[mood] || moodPrompts.cinematic;
    const finalPrompt = await improvePrompt(prompt.trim());
    const composedPrompt = `${finalPrompt}, ${selectedStyle}, ${selectedMood}`;
    const seed = Math.floor(Math.random() * 2147483647);
    const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(composedPrompt)}?width=${selectedDimensions.width}&height=${selectedDimensions.height}&seed=${seed}&nologo=true`;

    return NextResponse.json({
      images: [imageUrl],
      model: "Pollinations AI Classic",
      ratio,
      style,
      note: "Pollinations AI gratis: batas dan ketersediaan dapat berubah; beri jeda sebelum membuat gambar berikutnya."
    });
  } catch {
    return NextResponse.json({ error: "Gagal menyiapkan permintaan gambar." }, { status: 500 });
  }
}

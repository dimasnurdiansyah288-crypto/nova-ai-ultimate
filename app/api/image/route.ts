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

    const finalPrompt = await improvePrompt(prompt.trim());
    const seed = Math.floor(Math.random() * 2147483647);
    const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?width=768&height=768&seed=${seed}&nologo=true`;

    return NextResponse.json({
      images: [imageUrl],
      model: "Pollinations AI Classic",
      note: "Versi gratis: 1 gambar setiap sekitar 45 detik per alamat IP."
    });
  } catch {
    return NextResponse.json({ error: "Gagal menyiapkan permintaan gambar." }, { status: 500 });
  }
}

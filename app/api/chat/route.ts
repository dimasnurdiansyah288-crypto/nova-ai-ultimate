
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { provider, model, messages } = await req.json();

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "Pesan tidak boleh kosong." },
        { status: 400 }
      );
    }

    if (!["anthropic", "openai", "google"].includes(provider)) {
      return NextResponse.json(
        { error: "Provider tidak dikenal." },
        { status: 400 }
      );
    }

    let response: Response;
    let text = "";

    if (provider === "anthropic") {
      const key = process.env.ANTHROPIC_API_KEY;
      if (!key) throw new Error("API Key Claude belum dipasang.");

      response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: 4096,
          messages: messages.map((m: any) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        return NextResponse.json(
          { error: data.error?.message || "Claude API gagal." },
          { status: response.status }
        );
      }

      text = data.content
        ?.filter((item: any) => item.type === "text")
        .map((item: any) => item.text)
        .join("\n") || "";

    } else if (provider === "openai") {
      const key = process.env.OPENAI_API_KEY;
      if (!key) throw new Error("API Key OpenAI belum dipasang.");

      response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model,
          messages,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        return NextResponse.json(
          { error: data.error?.message || "OpenAI API gagal." },
          { status: response.status }
        );
      }

      text = data.choices?.[0]?.message?.content || "";

    } else if (provider === "google") {
      const key = process.env.GOOGLE_API_KEY;
      if (!key) throw new Error("API Key Gemini belum dipasang.");

      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: messages.map((m: any) => ({
              role: m.role === "assistant" ? "model" : "user",
              parts: [{ text: m.content }],
            })),
          }),
        }
      );

      const data = await response.json();
      if (!response.ok) {
        return NextResponse.json(
          { error: data.error?.message || "Gemini API gagal." },
          { status: response.status }
        );
      }

      text = data.candidates?.[0]?.content?.parts
        ?.map((part: any) => part.text || "")
        .join("") || "";
    }

    return NextResponse.json({ text });

  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Terjadi kesalahan server.",
      },
      { status: 500 }
    );
  }
}

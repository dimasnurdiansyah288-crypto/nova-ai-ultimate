# NOVA AI API Gateway

NOVA now routes all four current workspace tools through its own server-side API endpoints: Chat, Image, Video, and Voice. Provider credentials remain in Vercel server environment variables.

NOVA owns the server-side image API at `/api/image`. The browser sends only the prompt, ratio, style, mood, and selected engine. Provider credentials remain in Vercel server environment variables.

## Supported engines

| Engine | Environment variable | Model |
|---|---|---|
| Auto | — | Tries configured paid providers in order: fal.ai, Replicate, OpenAI, Google |
| fal.ai | `FAL_KEY` | FLUX.1 Schnell |
| Replicate | `REPLICATE_API_TOKEN` | Black Forest Labs FLUX Schnell |
| OpenAI | `OPENAI_API_KEY` | GPT Image |
| Google | `GOOGLE_API_KEY` | Gemini Flash Image |
| Pollinations | — | Public fallback; availability and quality can vary |

The Auto option intentionally does not silently fall back to the public Pollinations service. Select Pollinations manually if you want to use that fallback.

## Configure on Vercel

1. Open the NOVA project in Vercel.
2. Go to **Settings → Environment Variables**.
3. Add at least one image provider key. Recommended first provider: `FAL_KEY`.
4. Select Production (and Preview if needed), save, then redeploy the latest commit.
5. Open NOVA → AI Image. The engine selector displays which providers are configured.

Provider key pages:
- fal.ai: https://fal.ai/dashboard/keys
- Replicate: https://replicate.com/account/api-tokens
- OpenAI: https://platform.openai.com/api-keys
- Google AI Studio: https://aistudio.google.com/app/apikey

## Cost and security

NOVA's API is an orchestration layer, not a free GPU. Image generation is billed or quota-limited by the selected provider. For example, fal.ai currently lists FLUX.1 Schnell at $0.003 per megapixel; check its live pricing before use. Replicate, OpenAI, and Google have their own pricing and quotas.

Never put provider keys in browser code, public repository files, or chat messages. Keep them only in Vercel Environment Variables. Before making NOVA public, add user authentication, server-side rate limits, abuse protection, usage tracking, and spending limits. The current API keeps provider secrets server-side but does not yet provide per-user billing or robust public-launch protection.

## API

- `GET /api/image`: returns the configured engine availability (booleans only; never returns secrets).
- `POST /api/image`: accepts `prompt`, `ratio`, `style`, `mood`, and `engine` (`auto`, `fal`, `replicate`, `openai`, `google`, or `pollinations`).


## All NOVA platform endpoints

| NOVA feature | Endpoint | Provider integration |
|---|---|---|
| AI Chat | `/api/chat` | Claude, OpenAI, Gemini; `provider: "auto"` tries configured providers in sequence |
| AI Image | `/api/image` | fal.ai FLUX, Replicate FLUX, OpenAI GPT Image, Google Gemini Image, public Pollinations fallback |
| AI Video | `/api/video` | fal.ai Veo 3.1 Fast; queued job with request status polling |
| AI Voice | `/api/voice` | fal.ai MiniMax Speech-02 HD; queued job with request status polling |
| Service status | `/api/status` | Reports which provider keys are configured without exposing secrets |

## Configure video and voice

The current video and voice adapters both use `FAL_KEY`. Add it once in Vercel to enable both services.

- Video submits to fal.ai Veo 3.1 Fast and returns a request ID. The frontend polls NOVA's `GET /api/video?requestId=...` until the generated video is ready.
- Voice submits text to fal.ai MiniMax Speech-02 HD and returns a request ID. The frontend polls NOVA's `GET /api/voice?requestId=...` until the generated audio is ready.
- These are paid provider services. Video pricing varies by model, duration, and resolution; speech pricing varies by model and text length. Check the provider dashboard before generating.

## Chat auto mode

The Chat selector includes **NOVA Auto**. It tries configured chat providers in this order: Anthropic, OpenAI, then Google. If a provider returns an error, NOVA tries the next configured provider. Choosing a named provider calls only that provider.

## Service health

Open `/api/status` on your deployed NOVA site to inspect which API providers are configured. The response contains booleans only; it never includes secret values.

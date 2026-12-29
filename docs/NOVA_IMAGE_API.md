# NOVA AI API — current free-only behavior

NOVA provides server-side API routes for its workspace. It is an orchestration layer; it does not host or train the underlying AI models.

## Active capabilities

| Feature | Endpoint | Current behavior |
|---|---|---|
| AI Chat | `POST /api/chat` | OpenRouter Free Router only; the server forces `openrouter/free`. |
| AI Image | `POST /api/image` | Public Pollinations image URL; no provider API key required. |
| Model catalog | `GET /api/models?modality=<type>` | OpenRouter catalog filtered to entries with zero input and output prices. |
| Service status | `GET /api/status` | Reports free-only feature status and whether required server configuration exists. |
| Video | `POST /api/video` | Disabled; returns HTTP 503 and does not contact a paid generator. |
| Voice | `POST /api/voice` | Disabled; returns HTTP 503 and does not contact a paid generator. |
| Transcription | `POST /api/transcribe` | Validates upload metadata, then returns HTTP 503; no cloud transcription request is made. |
| Embeddings | `POST /api/embeddings` | Disabled; returns HTTP 503 and does not call a provider. |
| Reranking | `POST /api/rerank` | Disabled; returns HTTP 503 and does not call a provider. |

## Image generation

The NOVA image API accepts a prompt, aspect ratio, visual style, mood, and engine:

- `engine: "auto"` selects Pollinations.
- `engine: "pollinations"` selects Pollinations explicitly.
- Paid or unverified-cost engine identifiers are rejected server-side with HTTP 403.

The route returns a URL under `https://image.pollinations.ai/`. The actual image is delivered by Pollinations when the browser loads that URL. `GET /api/status` reports the Vercel environment and commit SHA when those system variables are available; it is marked `no-store` to help avoid stale deployment information. NOVA displays a clear error if the image cannot be loaded. Pollinations is a public third-party service: uptime, speed, quota, and output quality are not guaranteed. The route does not claim that an image was successfully rendered merely because it returned a URL.

## Chat and model catalog

Chat requests are protected by NOVA authentication and server-side request guards. Only the OpenRouter Free Router is accepted. The server rejects non-free model IDs and paid providers; there is no paid fallback.

The model catalog is fetched from OpenRouter and only includes entries whose recorded input and output prices both parse to zero. This price filter is not a guarantee of available free quota, account access, or uptime. The current chat selector remains restricted to the Free Router.

## Environment variables

- `NOVA_ACCESS_PASSWORD`: required; minimum 16 characters.
- `OPENROUTER_API_KEY`: optional; enables OpenRouter Free Router chat and model catalog requests.

No other provider keys are used by the current free-only routes. Never put secrets in browser code or public repository files.

## Security and deployment notes

Protected generation routes use a signed HttpOnly session cookie, origin checks, payload limits, and best-effort in-memory rate limits. The in-memory limiter is per serverless instance, not distributed; add a shared limiter before high-traffic public launch.

A successful GitHub CI run confirms the repository build and smoke tests, not a Vercel deployment. Confirm Vercel deployment status separately.

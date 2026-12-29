# NOVA AI

NOVA AI is a mobile-friendly, multi-provider AI workspace. It uses NOVA-owned server routes to connect to third-party AI providers; it does not host or train every model itself.

## Current repository capabilities

- AI chat with provider selection and NOVA Auto fallback.
- OpenRouter live model directory.
- Image generation adapters and image workspace.
- Video generation queue and status checking.
- Text-to-speech and audio transcription workspaces.
- Server-side API routes for model catalog, status, embeddings, and reranking.
- Browser-local chat history.

Provider availability depends on server environment variables, account eligibility, provider quotas, and model pricing. A model listed in the catalog is not necessarily free or enabled for every account.

## Free-first policy

NOVA runs in strict free-only mode. Chat is restricted to OpenRouter Free Router and image generation to the public Pollinations option. Paid and unknown-cost chat/image providers are blocked server-side. Video, cloud voice, transcription, embeddings, and reranking remain visible as planned work but their cloud-generation requests are blocked until a genuinely free provider with zero pricing is verified. A feature being unavailable is preferable to an unexpected charge. Free public services may still have limits, throttling, or outages.

## Run locally

Requirements: Node.js 20.9 or newer.

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local`.
3. Add provider keys and `NOVA_ACCESS_PASSWORD` only to `.env.local`; never commit that file.
4. Start the development server: `npm run dev`
5. Open `http://localhost:3000`.

## Environment variables

Only the following server-side variables are used in the current free-only configuration:

- `OPENROUTER_API_KEY` (optional; enables OpenRouter Free Router chat. Requests are restricted to the free router.)
- `NOVA_ACCESS_PASSWORD` (required to unlock the app; use at least 16 characters)

Other provider keys are not used by the current free-only routes. Do not add paid-provider keys unless the free-only policy is intentionally changed.

Never place provider secrets in browser code, public repository files, screenshots, or chat messages. Set `NOVA_ACCESS_PASSWORD` in Vercel Project Settings → Environment Variables for Production, Preview, and Development as needed. The app will remain locked until this variable is configured and a new deployment is ready. Do not send the password in chat or commit it.

Protected generation endpoints require a signed, HttpOnly, SameSite=Lax session cookie. The login uses a shared password, not individual user accounts. Basic origin checks, request-size limits, and best-effort in-memory rate limits are enabled. The in-memory limiter is per serverless instance, not distributed; configure a shared Redis/Upstash rate limiter before high-traffic public launch.

## Verification

- Build: `npm run build`
- API smoke tests against a running NOVA server: `npm run test:smoke`
- The smoke tests validate service status, authentication status, protected route gates, and cross-site origin rejection. They do not call paid model-generation endpoints.

GitHub Actions runs the build and smoke checks on pushes and pull requests to `main`.

## Roadmap

See [docs/NOVA_ROADMAP.md](docs/NOVA_ROADMAP.md) for the 100-feature roadmap and implementation status. See [docs/DEPLOYMENT_CHECKLIST.md](docs/DEPLOYMENT_CHECKLIST.md) for the required Vercel setup after the deployment quota resets. Existing code is marked separately from partial and planned work.

## Deployment note

A successful GitHub commit or CI build does not mean Vercel has deployed it. Confirm the Vercel deployment status separately. If Vercel's deployment quota is exhausted, the GitHub changes remain saved while the hosted site may continue serving the previous version.

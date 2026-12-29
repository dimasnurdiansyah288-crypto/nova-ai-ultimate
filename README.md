# NOVA AI

NOVA AI is a mobile-friendly AI workspace that connects to external model services through NOVA-owned server routes. NOVA does not host or train the underlying models.

## Current repository capabilities

- AI chat through OpenRouter Free Router only, with token-by-token streaming, request cancellation, and safe CommonMark/GFM rendering (raw HTML and external images are not rendered).
- A live OpenRouter model directory filtered to models with zero input and output prices.
- Image generation through the public Pollinations image service, with a local history of up to 20 prompts and image links.
- Server-side authentication, request validation, origin checks, best-effort per-instance rate limiting, and baseline browser security headers.
- Browser-local chat history, searchable reusable prompt templates, and one-tap copying of assistant responses and edit-and-resend for user messages.
- Local Markdown export for the active conversation.
- Local text extraction from PDF (up to 5 MB and 30 pages) and DOCX (up to 5 MB), alongside TXT/Markdown/CSV/JSON attachments. PDF and DOCX content is extracted in the browser and is not uploaded as a document to NOVA; only the text the user submits is sent to the selected AI provider.
- API routes and UI placeholders for video, voice, transcription, embeddings, and reranking; cloud generation for these features is currently disabled.

A model shown as free in a catalog is not a guarantee of account eligibility, available quota, uptime, or response speed.

Custom prompt templates are stored in the browser's local storage on the current device and are not synced automatically. They can be exported to and restored from a JSON file. Do not save passwords, API keys, or confidential information in templates.

## Android and installability

- Includes a web app manifest, standalone display mode, dark theme color, and an original SVG app icon for supported install flows.
- Offline caching is intentionally not enabled; private chat content and authentication responses are not cached by a service worker.

## Markdown rendering

- The chat composer can read local .txt, .md, .csv, and .json files (100 KB max), PDF and DOCX files (5 MB max). PDF extraction is limited to the first 30 pages and PDF/DOCX text is capped at 12,000 characters. Extraction runs in the browser; files are not uploaded to NOVA. Extracted content is inserted into the draft and is only sent when the user submits it. Scanned PDFs without a text layer require OCR, which is not currently included. Assistant and user messages render CommonMark and GitHub Flavored Markdown (tables, task lists, strikethrough, and autolinks), with one-tap code-block copying.
- Raw HTML is not enabled; external Markdown images are suppressed for privacy. Links open in a new tab with safe rel attributes.

## Accessibility

- Interactive controls expose a visible keyboard focus indicator.
- The interface respects operating-system reduced-motion preferences and forced-colors modes.
- These baseline styles do not replace manual screen-reader and device testing.

## Privacy and third-party processing

- When chat is enabled, conversation messages are sent to OpenRouter Free Router for model processing.
- Image prompts are sent to Pollinations' public image service to generate images. A local image history stores up to 20 prompts and public image URLs in the browser; it does not upload image files to NOVA, and public URLs may expire or stop working.
- Do not submit passwords, API keys, private personal information, or confidential work data to these external services.
- Chat history and up to 10 archived conversations are stored in the current browser's local storage; they are not synced across devices or automatically cleared by signing out.
- Active conversations can be exported as Markdown or JSON; a JSON backup includes the active conversation and up to 10 archived chats. Exports are downloaded locally and are not uploaded to NOVA. JSON backups can be restored into the local archive; importing does not overwrite the currently open conversation.

## Free-only policy

NOVA is in strict free-only mode. Chat requests are restricted server-side to `openrouter/free`; image generation uses Pollinations' public image service. Paid and unknown-cost providers are rejected by the API, not merely hidden in the interface. Video, cloud voice, transcription, embeddings, and reranking remain disabled until a provider with genuinely zero pricing is verified. Public free services can still impose limits, throttling, or outages.

## Run locally

Requirements: Node.js 22.x. Next.js 15.5.31 and React/React DOM 19.3.1 are pinned to patched security releases. PDF.js and Mammoth are open-source local document parsers; the PDF.js worker is copied into the public build output.

1. Install dependencies: `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Add `NOVA_ACCESS_PASSWORD` and, optionally, `OPENROUTER_API_KEY` to `.env.local`.
4. Start the development server: `npm run dev`.
5. Open `http://localhost:3000`.

## Environment variables

Only these server-side variables are used in the current free-only configuration:

- `NOVA_ACCESS_PASSWORD` (required to unlock the app; use at least 16 characters).
- `OPENROUTER_API_KEY` (optional; enables chat through OpenRouter Free Router).

Do not add paid-provider keys or enable provider billing for the current free-only configuration. Never put secrets in browser code, public repository files, screenshots, or chat messages. Set `NOVA_ACCESS_PASSWORD` in Vercel Project Settings → Environment Variables for Production, Preview, and Development as needed. Do not send the password in chat or commit it.

Protected generation endpoints require a signed, HttpOnly, SameSite=Lax session cookie. Login uses one shared password, not individual user accounts. Basic origin checks, actual streamed-body size limits (even when Content-Length is absent), and best-effort in-memory rate limits are enabled. The in-memory limiter is per serverless instance, not distributed; configure a shared rate limiter before a high-traffic public launch.

## Verification

- Production build: `npm run build`.
- Local PDF/DOCX parser regression tests: `npm run test:documents`.
- API smoke tests against a running NOVA server: `npm run test:smoke`.
- The smoke suite currently covers 43 checks, including authentication and cookie/cache headers, malformed chat JSON rejection, paid-provider rejection, Pollinations image response shape, request limits for both declared and chunked bodies (including attempts to bypass login throttling with spoofed `X-Forwarded-For` headers), and logout. It does not call paid generation endpoints or spend provider credits.

GitHub Actions runs the production build and smoke tests on pushes and pull requests to `main`. `/api/status` includes Vercel deployment metadata (environment and commit SHA when Vercel provides them) and uses `Cache-Control: no-store`; this helps distinguish the deployed revision from the GitHub branch head.

## Roadmap

See [docs/NOVA_ROADMAP.md](docs/NOVA_ROADMAP.md) for implementation status. See [docs/DEPLOYMENT_CHECKLIST.md](docs/DEPLOYMENT_CHECKLIST.md) for Vercel setup.

## Deployment note

A successful GitHub commit or CI build does not prove that Vercel has deployed that commit. Confirm the Vercel deployment separately. If Vercel's deployment quota is exhausted, GitHub changes remain saved while the hosted site may continue serving an older version.

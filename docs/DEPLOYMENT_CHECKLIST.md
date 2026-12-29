# NOVA AI deployment checklist

## Required before opening the app

1. Open the Vercel project connected to this GitHub repository.
2. Go to **Settings → Environment Variables**.
3. Add `NOVA_ACCESS_PASSWORD`.
4. Use a unique passphrase with at least 16 characters. Do not reuse an API key as the password.
5. Select **Production** (and Preview/Development only if those environments will be used).
6. Save the variable.
7. Optionally add `OPENROUTER_API_KEY` if you want to use OpenRouter Free Router chat. Keep it server-side.
8. When Vercel deployment capacity is available, deploy the latest `main` commit.
9. Open the NOVA URL and confirm the sign-in screen appears.
10. Sign in using the password configured in step 3.
11. Open `/api/status` and inspect the status:
    - `setup_required`: `NOVA_ACCESS_PASSWORD` is missing or too short.
    - `degraded`: authentication is configured, but `OPENROUTER_API_KEY` is missing.
    - `configured`: authentication and the OpenRouter key are configured. This checks configuration only; it does not prove the key is valid or that OpenRouter quota is available.
12. Check the `deployment.commit` and `deployment.environment` fields in `/api/status` to identify the deployed revision. Test Chat and Image. Video, Voice, Transcription, Embeddings, and Reranking should remain disabled until a verified free provider is integrated.

## Strict free-only configuration

Only these environment variables are used:

- `NOVA_ACCESS_PASSWORD`: required to unlock NOVA.
- `OPENROUTER_API_KEY`: optional key for OpenRouter Free Router; the API forces the `openrouter/free` model.

Do not add or activate paid-provider keys, paid fallbacks, or billing for the current configuration. NOVA's API rejects paid or unverified-cost chat/image providers. Video, cloud voice, transcription, embeddings, and reranking return a disabled response rather than contacting a paid service.

## Important limits

- OpenRouter Free Router availability, model selection, quotas, and speed are controlled by OpenRouter and the underlying providers.
- Image generation uses Pollinations' public service without an API key. Availability, speed, and image quality are not guaranteed.
- A catalog entry with zero listed input/output pricing does not guarantee quota or account access.
- The built-in in-memory rate limiter is best-effort per serverless instance, not a distributed abuse-prevention system.
- A passing GitHub CI run does not confirm that Vercel deployed the commit.
- Never send passwords, API keys, OTPs, or recovery codes in chat.

# NOVA AI deployment checklist

## Required before opening the app

1. Open the Vercel project connected to this GitHub repository.
2. Go to **Settings → Environment Variables**.
3. Add `NOVA_ACCESS_PASSWORD`.
4. Use a unique passphrase with at least 16 characters. Do not use the OpenRouter API key as this password.
5. Select **Production** (and Preview/Development if those environments will be used).
6. Save the variable.
7. When the Vercel deployment quota is available, redeploy the latest `main` commit.
8. Open the NOVA URL. The sign-in screen should appear.
9. Enter the password configured in step 3.
10. Confirm `/api/status` reports authentication enabled and test Chat, Image, Video, Voice, and Transcription.

## Provider keys

Keep provider keys in Vercel Environment Variables only. `OPENROUTER_API_KEY` is needed for OpenRouter chat/model features. Other provider keys are optional and enable their corresponding adapters.

## Important limits

- NOVA Auto chat uses OpenRouter's free router only. Free-model availability and quotas are controlled by OpenRouter and can change.
- Image Auto uses the public Pollinations fallback; this is not a service-level availability guarantee.
- Selecting a provider/model manually may incur charges. NOVA asks for explicit cost acknowledgement before image, video, and voice generation.
- The built-in in-memory rate limiter is best-effort per serverless instance. Add a shared Redis/Upstash limiter before high-traffic public launch.
- A passing GitHub CI run does not confirm that Vercel has deployed the commit.

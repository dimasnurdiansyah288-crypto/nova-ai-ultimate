# NOVA AI — starter project

A responsive multi-provider AI chat starter for desktop and mobile.

## Requirements
- Node.js 20.9+
- API key from at least one provider: Anthropic, OpenAI, or Google AI Studio.

## Run locally
1. Extract the ZIP and open the project folder in a terminal.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Add the API key(s) you have to `.env.local`.
5. Run `npm run dev`.
6. Open http://localhost:3000.

## API keys
- Anthropic: https://console.anthropic.com/
- OpenAI: https://platform.openai.com/api-keys
- Google AI Studio: https://aistudio.google.com/app/apikey

Keys stay on the server in `.env.local`; do not expose them in client-side code or commit `.env.local`.

## Included
- Responsive chat interface and sidebar
- Provider/model selector (Claude, GPT, Gemini)
- Server-side API route for all three providers
- New conversation flow, temporary in-memory chat history, copy response, theme toggle

## Important next steps before public launch
This is a starter, not a production-ready hosted service. Add authentication, persistent database storage, rate limiting, usage/billing controls, streaming responses, robust markdown rendering, file upload processing, and abuse protection. Model availability and pricing depend on each provider and account. API usage may incur charges.

import { readFile } from "node:fs/promises";

const guardSource = await readFile(new URL("../app/api/_lib/guard.ts", import.meta.url), "utf8");
if (!guardSource.includes("MAX_BUCKETS = 5000") || !guardSource.includes("OVERFLOW_BUCKET") || guardSource.includes("buckets.clear()")) {
  throw new Error("Rate limiter must cap new identities without clearing active counters.");
}
console.log("PASS rate limiter preserves active counters at bucket capacity");

const pageSource = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
if (!pageSource.includes("pdfjs-dist/legacy/build/pdf.mjs") ||
    !pageSource.includes("mammoth.extractRawText") ||
    !pageSource.includes("file.size > maxBytes") ||
    !pageSource.includes("document.numPages, 30")) {
  throw new Error("Local PDF/DOCX extraction, file-size limits, or PDF page limits are missing.");
}
console.log("PASS local PDF and DOCX extraction has size and page limits");

const pdfWorker = await readFile(new URL("../public/pdf.worker.mjs", import.meta.url));
if (pdfWorker.byteLength < 100_000) {
  throw new Error("The PDF.js worker was not copied into the public build output.");
}
console.log("PASS PDF.js worker is present in the production build");

const base = (process.env.NOVA_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const password = process.env.NOVA_ACCESS_PASSWORD;

async function request(path, options) {
  const response = await fetch(base + path, options);
  const requestId = response.headers.get("x-request-id") || "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
    throw new Error(path + " response is missing a valid server-generated request ID.");
  }
  const body = await response.json().catch(() => ({}));
  return { response, body };
}

async function check(name, path, options, expectedStatus, verify) {
  const { response, body } = await request(path, options);
  if (response.status !== expectedStatus) {
    throw new Error(`${name}: expected HTTP ${expectedStatus}, received ${response.status}: ${JSON.stringify(body)}`);
  }
  verify?.(body, response);
  console.log(`PASS ${name} (HTTP ${response.status})`);
  return { response, body };
}

if (!password || password.length < 16) throw new Error("CI test password is missing or too short.");

const { body: status, response: statusResponse } = await request("/api/status", { headers: { "X-Request-ID": "client-forged-request-id" } });
if (statusResponse.headers.get("x-request-id") === "client-forged-request-id") {
  throw new Error("Server must replace caller-supplied request IDs.");
}
console.log("PASS every API response includes a valid server-generated request ID; spoofed IDs are replaced");

if (status.service !== "NOVA AI API Gateway" || status.freeOnly !== true || status.status !== "degraded" || !status.features || !status.security || !status.deployment) {
  throw new Error("Unexpected status response shape.");
}
if (JSON.stringify(status).match(/sk-or-v1-[A-Za-z0-9_-]{12,}|sk-[A-Za-z0-9_-]{12,}/)) {
  throw new Error("A credential-like value appeared in the status response.");
}
if (status.features.chat.configured !== false || status.features.image.provider !== "Pollinations public image service") {
  throw new Error("Status endpoint reported unexpected provider configuration.");
}
if (!status.security.requestGuards.includes("actual request-body byte limits") ||
    !status.security.requestGuards.includes("without Content-Length") ||
    !status.security.rateLimitNote.includes("not a distributed rate limiter")) {
  throw new Error("Status endpoint does not accurately describe current request protections and limitations.");
}
if (typeof status.deployment.platform !== "string" || typeof status.deployment.environment !== "string" ||
    !(status.deployment.commit === null || typeof status.deployment.commit === "string")) {
  throw new Error("Deployment metadata has an invalid shape.");
}
for (const [header, expected] of [
  ["x-content-type-options", "nosniff"],
  ["x-frame-options", "DENY"],
  ["referrer-policy", "strict-origin-when-cross-origin"],
  ["permissions-policy", "camera=(), geolocation=()"],
]) {
  if (statusResponse.headers.get(header) !== expected) {
    throw new Error(`Missing or incorrect security header: ${header}`);
  }
}
if (statusResponse.headers.has("x-powered-by")) {
  throw new Error("The framework identification header should be disabled.");
}
console.log("PASS status endpoint and deployment metadata");

await check("model catalog rejects unknown category", "/api/models?modality=not-a-real-category", undefined, 400);
await check("auth session is configured but unauthenticated", "/api/auth/session", undefined, 200, (body, response) => {
  if (body.configured !== true || body.authenticated !== false) throw new Error("Unexpected initial auth state.");
  if (!response.headers.get("cache-control")?.includes("no-store")) throw new Error("Session response must not be cached.");
});
await check("protected chat rejects anonymous access", "/api/chat", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [] })
}, 401);
await check("login rejects wrong password", "/api/auth/login", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: "wrong-password-value" })
}, 401);
await check("login rejects cross-site origin", "/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json", Origin: "https://attacker.invalid" },
  body: JSON.stringify({ password })
}, 403);
const chunkedOversizeBody = new ReadableStream({
  start(controller) {
    controller.enqueue(new TextEncoder().encode(JSON.stringify({ password: "x".repeat(5000) })));
    controller.close();
  }
});
await check("login rejects oversized chunked body without Content-Length", "/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: chunkedOversizeBody,
  duplex: "half"
}, 413);

const login = await check("login accepts configured password", "/api/auth/login", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password })
}, 200, (body, response) => {
  if (body.authenticated !== true) throw new Error("Login did not authenticate.");
  const cacheControl = response.headers.get("cache-control") || "";
  if (!cacheControl.includes("no-store")) throw new Error("Login response must not be cached.");
  const cookieHeader = (response.headers.get("set-cookie") || "").toLowerCase();
  if (!cookieHeader.includes("httponly") || !cookieHeader.includes("samesite=lax")) {
    throw new Error("Session cookie must be HttpOnly and SameSite=Lax.");
  }
});
const setCookie = login.response.headers.get("set-cookie") || "";
const cookie = setCookie.split(";")[0];
if (!cookie.startsWith("nova_session=")) throw new Error("Login did not issue the expected session cookie.");
const authHeaders = { Cookie: cookie };

await check("rate limit ignores spoofed X-Forwarded-For attempt one", "/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.11" },
  body: JSON.stringify({ password: "wrong-password-value" })
}, 401);
await check("rate limit ignores spoofed X-Forwarded-For attempt two", "/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.12" },
  body: JSON.stringify({ password: "wrong-password-value" })
}, 401);
await check("rate limit ignores spoofed X-Forwarded-For attempt three", "/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.13" },
  body: JSON.stringify({ password: "wrong-password-value" })
}, 401);
await check("rate limit blocks spoofed X-Forwarded-For bypass", "/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.14" },
  body: JSON.stringify({ password: "wrong-password-value" })
}, 429, (body, response) => {
  if (!response.headers.get("cache-control")?.includes("no-store")) {
    throw new Error("Rate-limit responses must not be cached.");
  }
});

await check("session validates signed cookie", "/api/auth/session", { headers: authHeaders }, 200, (body) => {
  if (body.authenticated !== true) throw new Error("Signed session cookie was not accepted.");
});

const post = (body = {}) => ({
  method: "POST",
  headers: { "Content-Type": "application/json", ...authHeaders },
  body: JSON.stringify(body)
});
await check("chat rejects empty messages", "/api/chat", post({ messages: [] }), 400);
await check("chat rejects malformed JSON", "/api/chat", {
  method: "POST", headers: { "Content-Type": "application/json", ...authHeaders }, body: "{invalid-json"
}, 400);
await check("chat refuses paid fallback when free router is unavailable", "/api/chat", post({ provider: "auto", model: "", messages: [{ role: "user", content: "test" }] }), 503);
await check("streaming chat refuses without the free router", "/api/chat", post({ provider: "auto", model: "", stream: true, messages: [{ role: "user", content: "test" }] }), 503);
await check("image uses only public Pollinations URL", "/api/image", {
  ...post({ prompt: "NOVA CI test image", engine: "auto" }),
  headers: { "Content-Type": "application/json", ...authHeaders }
}, 200, (body) => {
  if (body.engine !== "pollinations" || !Array.isArray(body.images) || !body.images[0] ||
      !body.images[0].startsWith("https://image.pollinations.ai/")) {
    throw new Error("Image API did not return the expected free Pollinations URL.");
  }
});
await check("image rejects empty prompt", "/api/image", post({ prompt: "" }), 400);
await check("chat blocks paid provider", "/api/chat", post({ provider: "google", messages: [{ role: "user", content: "test" }] }), 403);
await check("chat blocks non-free OpenRouter model", "/api/chat", post({ provider: "openrouter", model: "openai/gpt-4.1", messages: [{ role: "user", content: "test" }] }), 403);
await check("image blocks paid engine", "/api/image", post({ prompt: "test", engine: "fal" }), 403);
await check("video rejects empty prompt", "/api/video", post({ prompt: "" }), 400);
await check("video rejects unknown provider", "/api/video", post({ prompt: "test", provider: "unknown" }), 400);
await check("voice rejects empty text", "/api/voice", post({ text: "" }), 400);
await check("voice rejects unknown provider", "/api/voice", post({ text: "test", provider: "unknown" }), 400);
await check("video blocks paid generation", "/api/video", post({ prompt: "test", provider: "fal" }), 503);
await check("voice blocks paid generation", "/api/voice", post({ text: "test", provider: "fal" }), 503);
const emptyForm = new FormData();
await check("transcription rejects missing file", "/api/transcribe", { method: "POST", headers: authHeaders, body: emptyForm }, 400);
await check("embeddings rejects invalid model", "/api/embeddings", post({ model: "invalid", input: "test" }), 400);
await check("rerank rejects invalid model", "/api/rerank", post({ model: "invalid", query: "test", documents: ["test"] }), 400);
await check("embeddings blocks cloud charges", "/api/embeddings", post({ model: "openai/text-embedding-3-small", input: "test" }), 503);
await check("rerank blocks cloud charges", "/api/rerank", post({ model: "cohere/rerank-v3.5", query: "test", documents: ["test"] }), 503);
await check("video status rejects invalid job ID", "/api/video?requestId=x", { headers: authHeaders }, 400);
await check("voice status rejects invalid job ID", "/api/voice?requestId=x", { headers: authHeaders }, 400);

await check("image rate limit request two", "/api/image", post({ prompt: "" }), 400);
await check("image rate limit blocks shared unknown-client bucket", "/api/image", post({ prompt: "" }), 429);
await check("image rate limit blocks excess requests", "/api/image", post({ prompt: "" }), 429);

await check("logout clears session without caching", "/api/auth/logout", { method: "POST", headers: authHeaders }, 200, (body, response) => {
  if (body.authenticated !== false) throw new Error("Logout did not clear session state.");
  if (!response.headers.get("cache-control")?.includes("no-store")) throw new Error("Logout response must not be cached.");
});

console.log("NOVA authenticated API smoke tests passed.");

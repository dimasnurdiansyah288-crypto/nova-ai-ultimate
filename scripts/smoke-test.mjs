const base = (process.env.NOVA_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

async function request(path, options) {
  const response = await fetch(base + path, options);
  const body = await response.json().catch(() => ({}));
  return { response, body };
}

async function check(name, path, options, expectedStatus, verify) {
  const { response, body } = await request(path, options);
  if (response.status !== expectedStatus) {
    throw new Error(`${name}: expected HTTP ${expectedStatus}, received ${response.status}: ${JSON.stringify(body)}`);
  }
  verify?.(body);
  console.log(`PASS ${name} (HTTP ${response.status})`);
}

const { body: status } = await request("/api/status");
if (status.service !== "NOVA AI API Gateway" || !status.features || !status.security) {
  throw new Error("Unexpected status response shape.");
}
if (JSON.stringify(status).match(/sk-or-v1-[A-Za-z0-9_-]{12,}|sk-[A-Za-z0-9_-]{12,}/)) {
  throw new Error("A credential-like value appeared in the status response.");
}
console.log("PASS status endpoint");

const { body: session } = await request("/api/auth/session");
if (typeof session.configured !== "boolean" || typeof session.authenticated !== "boolean") {
  throw new Error("Unexpected auth session response.");
}
console.log("PASS auth session endpoint");

const protectedStatus = session.configured ? 401 : 503;
const post = (body = {}) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body)
});

await check("chat requires authenticated session", "/api/chat", post({ messages: [] }), protectedStatus);
await check("image requires authenticated session", "/api/image", post({ prompt: "" }), protectedStatus);
await check("video requires authenticated session", "/api/video", post({ prompt: "" }), protectedStatus);
await check("voice requires authenticated session", "/api/voice", post({ text: "" }), protectedStatus);
await check("transcription requires authenticated session", "/api/transcribe", { method: "POST" }, protectedStatus);
await check("embeddings requires authenticated session", "/api/embeddings", post({}), protectedStatus);
await check("rerank requires authenticated session", "/api/rerank", post({}), protectedStatus);
await check("video status requires authenticated session", "/api/video?requestId=abcde", undefined, protectedStatus);
await check("voice status requires authenticated session", "/api/voice?requestId=abcde", undefined, protectedStatus);

await check("login rejects cross-site origin", "/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json", "Origin": "https://attacker.invalid" },
  body: JSON.stringify({ password: "not-a-real-password" })
}, 403);

console.log("NOVA security smoke tests passed.");

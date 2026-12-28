const base = (process.env.NOVA_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

async function check(name, path, options, expectedStatus, verify) {
  const response = await fetch(base + path, options);
  const body = await response.json().catch(() => ({}));
  if (response.status !== expectedStatus) {
    throw new Error(`${name}: expected HTTP ${expectedStatus}, received ${response.status}: ${JSON.stringify(body)}`);
  }
  verify?.(body);
  console.log(`PASS ${name} (HTTP ${response.status})`);
}

await check("status endpoint", "/api/status", undefined, 200, (body) => {
  if (body.service !== "NOVA AI API Gateway" || !body.features) throw new Error("Unexpected status response shape.");
  const serialized = JSON.stringify(body);
  if (/sk-or-v1-[A-Za-z0-9_-]{12,}|sk-[A-Za-z0-9_-]{12,}/.test(serialized)) {
    throw new Error("A credential-like value appeared in the status response.");
  }
});

await check("chat rejects empty messages", "/api/chat", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ provider: "auto", messages: [] })
}, 400);

await check("image rejects empty prompt", "/api/image", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ prompt: "" })
}, 400);

await check("model catalog rejects unknown category", "/api/models?modality=not-a-real-category", undefined, 400);

console.log("NOVA smoke tests passed.");

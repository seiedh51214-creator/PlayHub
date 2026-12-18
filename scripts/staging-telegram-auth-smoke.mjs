import assert from "node:assert/strict";

const base = process.env.STAGING_API_URL || "https://playhub-api-staging.seiedh51214.workers.dev";

async function request(path, options = {}) {
  const response = await fetch(base + path, {
    ...options,
    headers: { "content-type": "application/json", ...(options.headers || {}) },
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

const health = await request("/health");
assert.equal(health.status, 200, "staging health endpoint must return 200");
assert.equal(health.body.status, "ok", "staging D1 connection must be healthy");
console.log("PASS health + staging D1");

const status = await request("/api/v1/status");
assert.equal(status.status, 200);
assert.equal(status.body.telegramAuth, true, "Telegram auth routes must be deployed");
console.log("PASS Telegram auth status");

const info = await request("/api/v1/auth/telegram/info");
assert.ok([200, 503].includes(info.status), "bot info should be available or explicitly report missing bot token");
if (info.status === 200) {
  assert.match(info.body.botUrl, /^https:\/\/t\.me\//);
  console.log("PASS Telegram bot info");
} else {
  assert.equal(info.body.error, "Telegram bot is not configured");
  console.log("BLOCKED expected: staging TELEGRAM_BOT_TOKEN secret not configured");
}

const invalidPhoneRequest = await request("/api/v1/auth/telegram/request", {
  method: "POST",
  body: JSON.stringify({ phone: "12345" }),
});
assert.equal(invalidPhoneRequest.status, 400, "invalid phone must be rejected before Telegram contact flow");
assert.equal(invalidPhoneRequest.body.error, "invalid_iran_mobile");
console.log("PASS phone-first request route rejects invalid phone");

const invalidVerify = await request("/api/v1/auth/telegram/verify", {
  method: "POST",
  body: JSON.stringify({ code: "1234" }),
});
assert.equal(invalidVerify.status, 400, "malformed code must be rejected");
assert.equal(invalidVerify.body.error, "invalid_or_expired_code");
console.log("PASS malformed login code rejected");

const unauthenticatedWebhook = await request("/telegram/webhook", {
  method: "POST",
  body: JSON.stringify({ update_id: 1, message: { text: "/start" } }),
});
assert.equal(unauthenticatedWebhook.status, 401, "webhook must reject missing Telegram secret header");
console.log("PASS Telegram webhook rejects unauthenticated requests");

console.log("STAGING_TELEGRAM_AUTH_SMOKE_OK");

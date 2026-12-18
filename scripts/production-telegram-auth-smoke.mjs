import assert from "node:assert/strict";

const base = process.env.PRODUCTION_API_URL || "https://playhub-api.seiedh51214.workers.dev";

async function request(path, options = {}) {
  const response = await fetch(base + path, {
    ...options,
    headers: { "content-type": "application/json", ...(options.headers || {}) },
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

const health = await request("/health");
assert.equal(health.status, 200, "production health must return 200");
assert.equal(health.body.status, "ok", "production D1 must be healthy");
console.log("PASS production health + D1");

const status = await request("/api/v1/status");
assert.equal(status.status, 200);
assert.equal(status.body.telegramAuth, true, "Telegram login must be enabled");
assert.equal(status.body.guestAuth, true, "guest login must remain enabled");
assert.equal(status.body.rooms, true, "rooms must remain enabled");
assert.equal(status.body.websocket, true, "WebSocket must remain enabled");
console.log("PASS production status and existing features");

const info = await request("/api/v1/auth/telegram/info");
assert.equal(info.status, 200, "Telegram bot info must be available");
assert.match(info.body.botUrl, /^https:\/\/t\.me\//);
console.log("PASS production Telegram bot token + getMe");

// Re-register the same production webhook URL using the existing bot and secret.
// This does not move the bot to staging or discard queued updates.
const guest = await request("/api/v1/auth/guest", {
  method: "POST",
  body: JSON.stringify({ displayName: "PlayHub deployment check" }),
});
assert.equal(guest.status, 201, "temporary guest session must be created");
const setup = await request("/api/v1/telegram/setup", {
  method: "POST",
  headers: { authorization: "Bearer " + guest.body.accessToken },
  body: "{}",
});
assert.equal(setup.status, 200, "production Telegram webhook setup must succeed");
assert.equal(setup.body.ok, true);
assert.ok(setup.body.bot?.username);
console.log("PASS production Telegram webhook points to the main Worker");

const invalidPhoneRequest = await request("/api/v1/auth/telegram/request", {
  method: "POST",
  body: JSON.stringify({ phone: "12345" }),
});
assert.equal(invalidPhoneRequest.status, 400, "invalid phone must be rejected");
assert.equal(invalidPhoneRequest.body.error, "invalid_iran_mobile");
console.log("PASS phone-first route rejects malformed phone");

const invalidVerify = await request("/api/v1/auth/telegram/verify", {
  method: "POST",
  body: JSON.stringify({ code: "1234" }),
});
assert.equal(invalidVerify.status, 400, "malformed code must be rejected");
console.log("PASS malformed Telegram code rejected");

const unauthenticatedWebhook = await request("/telegram/webhook", {
  method: "POST",
  body: JSON.stringify({ update_id: 1, message: { text: "/start", chat: { id: 1, type: "private" } } }),
});
assert.equal(unauthenticatedWebhook.status, 401, "webhook must reject missing Telegram secret");
console.log("PASS Telegram webhook rejects unauthenticated requests");

console.log("PRODUCTION_TELEGRAM_AUTH_SMOKE_OK");

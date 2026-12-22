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
assert.equal(health.status, 200);
assert.equal(health.body.status, "ok");
console.log("PASS production health");

for (const path of ["/api/v1/admin/overview", "/api/v1/admin/users", "/api/v1/admin/reports", "/api/v1/admin/support", "/api/v1/notifications", "/api/v1/support/mine"]) {
  const result = await request(path);
  assert.equal(result.status, 401, path + " must reject unauthenticated requests");
}
console.log("PASS protected admin and user endpoints reject anonymous access");

const guest = await request("/api/v1/auth/guest", {
  method: "POST",
  body: JSON.stringify({ displayName: "PlayHub admin permission smoke test" }),
});
assert.equal(guest.status, 201);
const auth = { authorization: "Bearer " + guest.body.accessToken };
for (const path of ["/api/v1/admin/overview", "/api/v1/admin/users", "/api/v1/admin/reports", "/api/v1/admin/support"]) {
  const result = await request(path, { headers: auth });
  assert.equal(result.status, 403, path + " must reject ordinary accounts");
}
console.log("PASS ordinary account cannot access admin endpoints");

const me = await request("/api/v1/me", { headers: auth });
assert.equal(me.status, 200);
assert.equal(me.body.user.role, "user");
console.log("PASS server-provided ordinary user role");

const support = await request("/api/v1/support", {
  method: "POST",
  headers: auth,
  body: JSON.stringify({ subject: "Smoke test", body: "Automated production route check." }),
});
assert.equal(support.status, 201);
console.log("PASS authenticated support request route");

console.log("PRODUCTION_ADMIN_SMOKE_OK");

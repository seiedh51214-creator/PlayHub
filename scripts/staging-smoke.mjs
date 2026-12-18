const BASE = "https://playhub-api-staging.seiedh51214.workers.dev";

async function request(path, { method = "GET", token, body } = {}) {
  const headers = { accept: "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  const raw = await response.text();
  let data;
  try { data = JSON.parse(raw); } catch { throw new Error(`${path}: response was not JSON (HTTP ${response.status})`); }
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status} — ${data.error || "request failed"}`);
  return data;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

console.log("CHECK health");
const health = await request("/health");
assert(health.status === "ok" && health.database === "connected", "staging Worker/D1 health check failed");
console.log("PASS HTTPS health + D1 binding");

console.log("CHECK API status");
const status = await request("/api/v1/status");
assert(status.guestAuth && status.rooms && status.websocket, "staging API capabilities are not enabled");
const games = await request("/api/v1/games");
assert(games.games?.some(g => g.id === "chess") && games.games?.some(g => g.id === "uno"), "game list is incomplete");
console.log("PASS API status + game catalog");

console.log("CHECK guest auth");
const session = await request("/api/v1/auth/guest", {
  method: "POST",
  body: { displayName: "Staging Integration Test" },
});
assert(session.accessToken?.length >= 32 && session.user?.id, "guest auth did not return a valid session");
const me = await request("/api/v1/me", { token: session.accessToken });
assert(me.user?.id === session.user.id, "Bearer session validation failed");
console.log("PASS guest authentication + protected /me endpoint");

console.log("CHECK room creation");
const created = await request("/api/v1/rooms", {
  method: "POST",
  token: session.accessToken,
  body: { gameType: "chess", maxPlayers: 2, visibility: "private" },
});
const roomId = created.room?.id;
assert(roomId, "room creation did not return a room ID");
const ticket = await request(`/api/v1/rooms/${roomId}/ticket`, {
  method: "POST",
  token: session.accessToken,
  body: {},
});
assert(ticket.websocketUrl?.startsWith("wss://playhub-api-staging.seiedh51214.workers.dev/"), "server did not issue a staging WSS ticket");
assert(ticket.expiresIn <= 60, "WebSocket ticket is not short-lived");
console.log("PASS private room creation + short-lived WSS ticket");

console.log("CHECK WSS handshake");
const ws = new WebSocket(ticket.websocketUrl);
const connected = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => { ws.close(); reject(new Error("WSS connection timed out")); }, 12000);
  ws.addEventListener("message", event => {
    try {
      const msg = JSON.parse(String(event.data));
      if (msg.type === "connected") {
        ws.__connected = true;
        clearTimeout(timeout);
        resolve(msg);
      }
    } catch {}
  });
  ws.addEventListener("error", () => {
    clearTimeout(timeout);
    ws.close();
    reject(new Error("WSS handshake or transport failed"));
  });
  ws.addEventListener("close", event => {
    if (!ws.__connected) {
      clearTimeout(timeout);
      reject(new Error(`WSS closed before connected (code ${event.code})`));
    }
  });
  });
ws.__connected = true;
ws.close(1000, "staging smoke test complete");
console.log(`PASS WSS upgrade + Durable Object handshake (${connected.gameType})`);
console.log("STAGING INTEGRATION: ALL CHECKS PASSED");

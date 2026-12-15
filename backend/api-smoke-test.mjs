const API = "https://playhub-api.seiedh51214.workers.dev";
const assert = (ok, message) => { if (!ok) throw new Error(message); };
const healthResponse = await fetch(API + "/health");
assert(healthResponse.ok, "health endpoint failed: " + healthResponse.status);
const health = await healthResponse.json();
assert(health.status === "ok" && health.database === "connected", "D1 is not connected");
const guestResponse = await fetch(API + "/api/v1/auth/guest", {
  method: "POST", headers: {"content-type":"application/json"},
  body: JSON.stringify({displayName:"PlayHub CI"})
});
assert(guestResponse.status === 201, "guest auth failed: " + guestResponse.status + " " + await guestResponse.text());
const guest = await guestResponse.json();
assert(guest.user?.id && guest.accessToken, "guest auth response missing user/token");
const meResponse = await fetch(API + "/api/v1/me", {headers:{Authorization:"Bearer "+guest.accessToken}});
assert(meResponse.ok, "authenticated /me failed: " + meResponse.status);
const me = await meResponse.json();
assert(me.user?.id === guest.user.id, "authenticated user does not match guest");
console.log("PASS: Worker health + D1 + guest creation + bearer session + /me");

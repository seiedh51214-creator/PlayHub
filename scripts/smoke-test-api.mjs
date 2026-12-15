const API = "https://playhub-api.seiedh51214.workers.dev";
async function call(path, {method="GET", token, body}={}) {
  const headers = {"Accept":"application/json"};
  if (body !== undefined) headers["Content-Type"]="application/json";
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(API + path, {method, headers, body: body === undefined ? undefined : JSON.stringify(body)});
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(method+" "+path+" -> HTTP "+response.status+" "+JSON.stringify(data));
  return {response,data};
}
const health = await call("/health");
if (health.data.status !== "ok" || health.data.database !== "connected") throw new Error("D1 health check failed");
const status = (await call("/api/v1/status")).data;
if (!status.guestAuth || !status.rooms || !status.websocket) throw new Error("API feature status incomplete");
const first = (await call("/api/v1/auth/guest",{method:"POST",body:{displayName:"CI Host"}})).data;
if (!first.accessToken || !first.user?.id) throw new Error("Guest auth response malformed");
const me = (await call("/api/v1/me",{token:first.accessToken})).data;
if (me.user?.id !== first.user.id) throw new Error("Authenticated identity mismatch");
const room = (await call("/api/v1/rooms",{method:"POST",token:first.accessToken,body:{gameType:"uno",maxPlayers:2,visibility:"public"}})).data;
if (!room.room?.id) throw new Error("Room creation failed");
const rooms = (await call("/api/v1/rooms",{token:first.accessToken})).data.rooms || [];
if (!rooms.some(r=>r.id===room.room.id)) throw new Error("Created room not returned by room list");
const second = (await call("/api/v1/auth/guest",{method:"POST",body:{displayName:"CI Guest"}})).data;
await call("/api/v1/rooms/"+room.room.id+"/join",{method:"POST",token:second.accessToken,body:{}});
const ticket = (await call("/api/v1/rooms/"+room.room.id+"/ticket",{method:"POST",token:first.accessToken,body:{}})).data;
if (!ticket.websocketUrl?.startsWith("wss://")) throw new Error("WebSocket ticket URL invalid");
const telegram = await call("/api/v1/telegram/setup",{method:"POST",token:first.accessToken,body:{}});
if (!telegram.data.ok || !telegram.data.bot?.username || telegram.data.webhook !== true && telegram.data.webhook?.ok !== true) throw new Error("Telegram webhook setup failed");
console.log(JSON.stringify({ok:true,database:health.data.database,auth:true,profile:true,roomCreate:true,roomList:true,join:true,websocketTicket:true,telegramWebhook:true,roomId:room.room.id}));

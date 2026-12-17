const V="0.4.0", H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization","Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
const out=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:H}), now=()=>Math.floor(Date.now()/1000), uid=()=>crypto.randomUUID(), hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
async function sha(s){return hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))}
async function user(req,e){let h=req.headers.get("Authorization")||"";if(!h.startsWith("Bearer "))return null;let t=h.slice(7);return e.PLAYHUB_DB.prepare("SELECT u.id,p.display_name FROM auth_sessions s JOIN users u ON u.id=s.user_id LEFT JOIN profiles p ON p.user_id=u.id WHERE s.token_hash=? AND s.expires_at>?").bind(await sha(t),now()).first()}
async function read(req){try{return await req.json()}catch{return null}}
async function tg(env,method,payload){const r=await fetch("https://api.telegram.org/bot"+env.TELEGRAM_BOT_TOKEN+"/"+method,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok||!d.ok)throw new Error("Telegram API request failed: "+method);return d.result}
async function tgReply(env,chatId,text){return tg(env,"sendMessage",{chat_id:chatId,text,reply_markup:{inline_keyboard:[[{text:"بازکردن PlayHub",url:"https://seiedh51214-creator.github.io/PlayHub/"}]]}})}

export default {async fetch(req,e){let u=new URL(req.url),p=u.pathname;if(req.method==="OPTIONS")return new Response(null,{status:204,headers:H});try{
if(req.method==="GET"&&p==="/")return out({service:"playhub-api",version:V,api:"/api/v1",health:"/health"});
if(req.method==="GET"&&p==="/health"){let x=await e.PLAYHUB_DB.prepare("SELECT 1 ok").first();return out({status:x?.ok===1?"ok":"degraded",service:"playhub-api",version:V,database:x?.ok===1?"connected":"unavailable",realtime:"enabled"})}
if(req.method==="GET"&&p==="/api/v1/status")return out({version:V,guestAuth:true,rooms:true,websocket:true,telegramWebhook:true,telegramAuth:false,gameRules:false});
if(req.method==="GET"&&p==="/api/v1/games")return out({games:[{id:"uno",minPlayers:2,maxPlayers:4},{id:"chess",minPlayers:2,maxPlayers:2}]});
if(req.method==="POST"&&p==="/api/v1/auth/guest"){let b=await read(req);if(!b)return out({error:"Invalid JSON"},400);let id=uid(),t=now(),token=hex(crypto.getRandomValues(new Uint8Array(32))),name=String(b.displayName||"Guest").trim().slice(0,24)||"Guest";await e.PLAYHUB_DB.prepare("INSERT INTO users(id,provider,provider_user_id,created_at,last_seen_at) VALUES(?,?,?,?,?)").bind(id,"guest",id,t,t).run();await e.PLAYHUB_DB.prepare("INSERT INTO profiles(user_id,display_name,locale,created_at,updated_at) VALUES(?,?,'fa',?,?)").bind(id,name,t,t).run();await e.PLAYHUB_DB.prepare("INSERT INTO auth_sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await sha(token),id,t+2592000,t).run();return out({user:{id,displayName:name},accessToken:token,expiresIn:2592000},201)}
if(req.method==="GET"&&p==="/api/v1/me"){let a=await user(req,e);return a?out({user:{id:a.id,displayName:a.display_name}}):out({error:"Unauthorized"},401)}
if(req.method==="POST"&&p==="/api/v1/rooms"){let a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);let b=await read(req),g=b?.gameType,m=g==="chess"?2:Number(b?.maxPlayers||4);if(!["uno","chess"].includes(g)||!Number.isInteger(m)||m<2||m>(g==="chess"?2:4))return out({error:"Invalid game or player limit"},400);let id=uid(),t=now();await e.PLAYHUB_DB.prepare("INSERT INTO rooms(id,game_type,status,visibility,host_user_id,max_players,created_at,updated_at) VALUES(?,?,'waiting',?,?,?,?,?)").bind(id,g,b.visibility==="public"?"public":"private",a.id,m,t,t).run();await e.PLAYHUB_DB.prepare("INSERT INTO room_players(room_id,user_id,seat,joined_at) VALUES(?,?,0,?)").bind(id,a.id,t).run();return out({room:{id,gameType:g,maxPlayers:m,status:"waiting"}},201)}
let j=p.match(/^\/api\/v1\/rooms\/([a-f0-9-]+)\/join$/);if(req.method==="POST"&&j){let a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);let r=await e.PLAYHUB_DB.prepare("SELECT * FROM rooms WHERE id=? AND status='waiting'").bind(j[1]).first();if(!r)return out({error:"Room not found"},404);let ex=await e.PLAYHUB_DB.prepare("SELECT seat FROM room_players WHERE room_id=? AND user_id=?").bind(r.id,a.id).first();if(!ex){let n=await e.PLAYHUB_DB.prepare("SELECT COUNT(*) n FROM room_players WHERE room_id=?").bind(r.id).first();if(n.n>=r.max_players)return out({error:"Room full"},409);await e.PLAYHUB_DB.prepare("INSERT INTO room_players(room_id,user_id,seat,joined_at) VALUES(?,?,?,?)").bind(r.id,a.id,n.n,now()).run()}return out({room:{id:r.id,gameType:r.game_type,status:r.status}})}
if(req.method==="GET"&&p==="/api/v1/rooms"){let a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);let r=await e.PLAYHUB_DB.prepare("SELECT r.id,r.game_type,r.max_players,COUNT(p.user_id) player_count FROM rooms r LEFT JOIN room_players p ON p.room_id=r.id WHERE r.status='waiting' AND (r.visibility='public' OR r.host_user_id=?) GROUP BY r.id ORDER BY r.created_at DESC LIMIT 50").bind(a.id).all();return out({rooms:r.results||[]})}
let tkt=p.match(/^\/api\/v1\/rooms\/([a-f0-9-]+)\/ticket$/);if(req.method==="POST"&&tkt){let a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);let m=await e.PLAYHUB_DB.prepare("SELECT 1 ok FROM room_players WHERE room_id=? AND user_id=?").bind(tkt[1],a.id).first();if(!m)return out({error:"Forbidden"},403);let ticket=hex(crypto.getRandomValues(new Uint8Array(24))),n=now();await e.PLAYHUB_DB.prepare("INSERT INTO ws_tickets(ticket_hash,room_id,user_id,expires_at,created_at) VALUES(?,?,?,?,?)").bind(await sha(ticket),tkt[1],a.id,n+60,n).run();return out({websocketUrl:"wss://"+u.host+"/ws/rooms/"+tkt[1]+"?ticket="+ticket,expiresIn:60})}
if(req.method==="POST"&&p==="/api/v1/telegram/setup"){let a=await user(req,e);if(!a)return out({error:"Unauthorized"},401);if(!e.TELEGRAM_BOT_TOKEN||!e.TELEGRAM_WEBHOOK_SECRET)return out({error:"Telegram secrets are not configured"},503);if(e.TELEGRAM_WEBHOOK_SECRET.length<32)return out({error:"Webhook secret must contain at least 32 characters"},503);let me=await tg(e,"getMe",{});let hook=await tg(e,"setWebhook",{url:"https://playhub-api.seiedh51214.workers.dev/telegram/webhook",secret_token:e.TELEGRAM_WEBHOOK_SECRET,allowed_updates:["message"],drop_pending_updates:false});return out({ok:true,bot:{username:me.username,firstName:me.first_name},webhook:hook})}
if(req.method==="POST"&&p==="/telegram/webhook"){if(!e.TELEGRAM_BOT_TOKEN||!e.TELEGRAM_WEBHOOK_SECRET||req.headers.get("X-Telegram-Bot-Api-Secret-Token")!==e.TELEGRAM_WEBHOOK_SECRET)return out({error:"Unauthorized"},401);let update=await read(req);let msg=update?.message;if(!msg?.chat?.id||typeof msg.text!=="string")return out({ok:true});let command=msg.text.trim().split(/\s+/)[0].split("@")[0].toLowerCase();if(command==="/start"){await tgReply(e,msg.chat.id,"به PlayHub خوش آمدی! 🎮\\nاز اینجا می‌توانی وارد سایت شوی، اتاق بسازی و به دوستانت بپیوندی.\\nنسخهٔ فعلی ربات برای شروع و راهنمایی آماده است.");}else if(command==="/help"){await tgReply(e,msg.chat.id,"دستورها:\\n/start — شروع\\n/help — راهنما\\n/games — فهرست بازی‌ها\\n\\nبرای ساخت اتاق و بازی، PlayHub را باز کن.");}else if(command==="/games"){await tgReply(e,msg.chat.id,"بازی‌های برنامه‌ریزی‌شدهٔ PlayHub:\\n🃏 اونو (۲ تا ۴ نفر)\\n♟ شطرنج (۲ نفر)\\nقوانین آنلاین هنوز در حال پیاده‌سازی و آزمون هستند.");}else{await tgReply(e,msg.chat.id,"پیامت دریافت شد. برای راهنما /help را بفرست.");}return out({ok:true})}
if(p.startsWith("/ws/rooms/")&&req.headers.get("Upgrade")==="websocket")return e.ROOMS.get(e.ROOMS.idFromName(p.slice(10))).fetch(req);
return out({error:"Not Found"},404)
}catch(err){console.error(err);return out({error:"Internal server error"},500)}}};
export class RoomDurableObject {
  constructor(state, env) { this.s=state; this.e=env; }
  async fetch(req) {
    const u=new URL(req.url), roomId=u.pathname.match(new RegExp("^/ws/rooms/([a-f0-9-]+)$"))?.[1], ticket=u.searchParams.get("ticket");
    if (!roomId || !ticket || req.headers.get("Upgrade")!=="websocket") return new Response("Unauthorized",{status:401});
    const hash=await sha(ticket);
    const grant=await this.e.PLAYHUB_DB.prepare("SELECT room_id,user_id FROM ws_tickets WHERE ticket_hash=? AND expires_at>?").bind(hash,now()).first();
    if (!grant || grant.room_id!==roomId) return new Response("Ticket invalid",{status:401});
    const member=await this.e.PLAYHUB_DB.prepare("SELECT 1 ok FROM room_players WHERE room_id=? AND user_id=?").bind(roomId,grant.user_id).first();
    if (!member) return new Response("Forbidden",{status:403});
    const room=await this.e.PLAYHUB_DB.prepare("SELECT game_type FROM rooms WHERE id=?").bind(roomId).first();
    if (!room) return new Response("Room not found",{status:404});
    await this.e.PLAYHUB_DB.prepare("DELETE FROM ws_tickets WHERE ticket_hash=?").bind(hash).run();
    const pair=new WebSocketPair(), client=pair[0], server=pair[1];
    this.s.acceptWebSocket(server);
    server.serializeAttachment({roomId,userId:grant.user_id,gameType:room.game_type});
    server.send(JSON.stringify({type:"connected",roomId,gameType:room.game_type}));
    this.broadcast({type:"presence",online:this.s.getWebSockets().length});
    return new Response(null,{status:101,webSocket:client});
  }
  async webSocketMessage(ws,msg) {
    if (typeof msg!=="string" || msg.length>4096) { ws.close(1009,"Too large"); return; }
    let d; try { d=JSON.parse(msg); } catch { ws.send(JSON.stringify({type:"error",error:"invalid_json"})); return; }
    if (d.type==="ping") { ws.send(JSON.stringify({type:"pong",at:Date.now()})); return; }
    ws.send(JSON.stringify({type:"error",error:"game_rules_not_installed"}));
  }
  async webSocketClose() { this.broadcast({type:"presence",online:this.s.getWebSockets().length}); }
  broadcast(d) { for (const w of this.s.getWebSockets()) try { w.send(JSON.stringify(d)); } catch {} }
}

(()=>{
"use strict";
const API="https://playhub-api.seiedh51214.workers.dev";
const $=s=>document.querySelector(s);
const state={token:localStorage.getItem("playhub_token")||"",socket:null,pingTimer:null,roomId:null,userId:null};
const say=(message,kind="info")=>{const el=$("#notice");el.textContent=message;el.dataset.kind=kind};
async function call(path,options={}){const headers={"Content-Type":"application/json"};if(state.token)headers.Authorization="Bearer "+state.token;const response=await fetch(API+path,{...options,headers});const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||"ارتباط با سرور ناموفق بود");return data}
function closeSocket(){if(state.pingTimer)clearInterval(state.pingTimer);state.pingTimer=null;if(state.socket){state.socket.close(1000,"client navigation");state.socket=null}state.roomId=null;$("#room-live")?.remove()}
async function connectRoom(roomId){closeSocket();const ticket=await call("/api/v1/rooms/"+roomId+"/ticket",{method:"POST",body:"{}"});const socket=new WebSocket(ticket.websocketUrl);state.socket=socket;state.roomId=roomId;const live=document.createElement("div");live.id="room-live";live.className="notice";const meta=document.createElement("div");meta.id="room-meta";meta.textContent="در حال اتصال زنده به اتاق…";live.append(meta);const table=document.createElement("div");table.id="uno-table";live.append(table);$("#lobby").prepend(live);socket.addEventListener("open",()=>{meta.textContent="اتصال زنده برقرار شد؛ منتظر بازیکنان دیگر هستیم.";live.dataset.kind="ok";state.pingTimer=setInterval(()=>{if(socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:"ping"}))},20000);say("به اتاق متصل شدی.","ok")});socket.addEventListener("message",event=>{let msg;try{msg=JSON.parse(event.data)}catch{return}if(msg.type==="connected")meta.textContent="اتصال برقرار است · شناسه اتاق: "+msg.roomId;if(msg.type==="presence")meta.textContent="بازیکنان آنلاین: "+msg.online;if(msg.type==="waiting")meta.textContent=msg.reason==="chess_engine_not_deployed"?"موتور آنلاین شطرنج هنوز منتشر نشده است.":"منتظر ورود بازیکنان دیگر هستیم.";if(msg.type==="game_state"){if(msg.gameType==="chess")renderChess(table,msg);else renderUno(table,msg)}if(msg.type==="error")say(msg.error,"error")});socket.addEventListener("close",()=>{if(state.socket===socket){if(state.pingTimer)clearInterval(state.pingTimer);state.pingTimer=null;meta.textContent="اتصال اتاق قطع شد؛ برای ورود دوباره روی ورود بزن.";live.dataset.kind="error";state.socket=null}});socket.addEventListener("error",()=>{meta.textContent="اتصال زنده برقرار نشد. وضعیت سرور را بررسی کن.";live.dataset.kind="error"})}
function sendUno(action){if(state.socket?.readyState===WebSocket.OPEN)state.socket.send(JSON.stringify({type:"action",actionId:crypto.randomUUID(),action}));}
function renderChess(target,g){
  target.replaceChildren();
  const title=document.createElement("h3");title.textContent="بازی آنلاین شطرنج";target.append(title);
  const status=document.createElement("p");status.className="uno-status";status.textContent=g.snapshot?.checkmate?"کیش‌ومات · "+(g.winner===state.userId?"شما برنده شدید":"بازیکن مقابل برنده شد"):g.snapshot?.stalemate?"مساوی · پات":g.snapshot?.draw?"بازی مساوی شد":g.currentPlayer===state.userId?"نوبت شماست":"نوبت بازیکن مقابل";target.append(status);
  const board=document.createElement("div");board.className="chess-board";target.append(board);
  const rows=g.fen.split(" ")[0].split("/");
  const pieces={K:"♔",Q:"♕",R:"♖",B:"♗",N:"♘",P:"♙",k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"};
  const squares=[];
  rows.forEach((row,ri)=>{let rank=[];for(const c of row){if(/[1-8]/.test(c))for(let i=0;i<Number(c);i++)rank.push("");else rank.push(c)}squares.push(rank)});
  const black= g.players?.[1]===state.userId;
  const selected=state.chessSelected||null;
  const legal=g.legalMoves||[];
  const fromSquares=new Set(legal.map(m=>m.from));
  const toSquares=new Set(selected?legal.filter(m=>m.from===selected).map(m=>m.to):[]);
  const files="abcdefgh";
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const rr=black?7-r:r,cc=black?7-c:c,square=files[cc]+(8-rr),piece=squares[rr][cc];
    const btn=document.createElement("button");btn.type="button";btn.className="chess-square "+((rr+cc)%2?"dark":"light")+(selected===square?" selected":"")+(toSquares.has(square)?" target":"");
    btn.textContent=pieces[piece]||"";btn.setAttribute("aria-label",square);btn.disabled=g.currentPlayer!==state.userId||g.snapshot?.over;
    btn.onclick=()=>{
      if(selected&&toSquares.has(square)){
        const choices=legal.filter(m=>m.from===selected&&m.to===square);
        const chosen=choices.find(m=>m.promotion==="q")||choices[0];
        sendUno({type:"move",move:{from:selected,to:square,...(chosen?.promotion?{promotion:chosen.promotion}:{})}});
        state.chessSelected=null;return;
      }
      if(fromSquares.has(square)){state.chessSelected=square;renderChess(target,g)}else{state.chessSelected=null;renderChess(target,g)}
    };
    board.append(btn);
  }
  const hint=document.createElement("p");hint.className="uno-opponents";hint.textContent="مهرهٔ سفید: بازیکن اول · مهرهٔ سیاه: بازیکن دوم";target.append(hint);
}
function renderUno(target,g){
  target.replaceChildren();
  const title=document.createElement("h3");title.textContent="بازی آنلاین اونو";target.append(title);
  const status=document.createElement("p");status.className="uno-status";status.textContent=g.winner?"برنده: "+(g.winner===state.userId?"شما":"بازیکن دیگر"):g.currentPlayer===state.userId?"نوبت شماست":"نوبت بازیکن دیگر";target.append(status);
  const opponents=document.createElement("div");opponents.className="uno-opponents";opponents.textContent=(g.opponents||[]).map((p,i)=>"بازیکن "+(i+2)+": "+p.count+" کارت").join(" · ");target.append(opponents);
  const top=document.createElement("div");top.className="uno-top";top.textContent="کارت روی زمین: "+(g.topCard?.color||"رنگ آزاد")+" "+(g.topCard?.type||"")+" · رنگ فعال: "+g.color;target.append(top);
  const handTitle=document.createElement("p");handTitle.textContent="کارت‌های شما";target.append(handTitle);
  const hand=document.createElement("div");hand.className="uno-hand";target.append(hand);
  const legal=(g.legalMoves||[]).filter(x=>x.type==="play");
  const colors=document.createElement("div");colors.className="uno-colors";target.append(colors);
  const colorNames={red:"قرمز",yellow:"زرد",green:"سبز",blue:"آبی"};
  (g.hand||[]).forEach((card,index)=>{
    const move=legal.find(x=>x.index===index),btn=document.createElement("button");btn.type="button";btn.className="uno-card "+(card.color||"wild");btn.textContent=(card.color?colorNames[card.color]:"رنگ آزاد")+" "+card.type;btn.disabled=!move;
    btn.onclick=()=>{if(!move)return;if(card.type==="wild"||card.type==="wild4"){colors.replaceChildren();Object.entries(colorNames).forEach(([color,label])=>{const pick=document.createElement("button");pick.type="button";pick.className="button small";pick.textContent=label;pick.onclick=()=>{sendUno({type:"play",index,color});colors.replaceChildren()};colors.append(pick)})}else sendUno({type:"play",index})};
    hand.append(btn);
  });
  const actions=document.createElement("div");actions.className="uno-actions";target.append(actions);
  const labels={draw:"کشیدن کارت",pass:"رد نوبت",accept:"قبول جریمه",challenge:"چالش +۴",callUno:"اعلام اونو",catchUno:"گرفتن اونو"};
  (g.legalMoves||[]).filter(x=>x.type!=="play").forEach(move=>{const btn=document.createElement("button");btn.type="button";btn.className="button ghost small";btn.textContent=labels[move.type]||move.type;btn.onclick=()=>sendUno(move);actions.append(btn)});
}
async function list(){const data=await call("/api/v1/rooms");$("#rooms").innerHTML=data.rooms?.length?data.rooms.map(room=>'<div class="room-row"><div><b>'+(room.game_type==="uno"?"اونو":"شطرنج")+'</b><small>'+room.player_count+' از '+room.max_players+' بازیکن</small></div><button class="button small join" data-id="'+room.id+'">ورود و اتصال</button></div>').join(""):'<p class="empty">اتاق عمومی منتظری نیست؛ اولین اتاق را بساز.</p>';document.querySelectorAll(".join").forEach(button=>button.onclick=async()=>{button.disabled=true;try{await call("/api/v1/rooms/"+button.dataset.id+"/join",{method:"POST",body:"{}"});await connectRoom(button.dataset.id)}catch(error){say(error.message,"error")}finally{button.disabled=false}})}
async function connect(){try{const data=await call("/api/v1/me");$("#auth-box").hidden=true;$("#lobby").hidden=false;state.userId=data.user.id;$("#welcome").textContent="سلام، "+data.user.displayName+"!";await list()}catch{$("#auth-box").hidden=false;$("#lobby").hidden=true;state.token="";localStorage.removeItem("playhub_token");say("برای شروع، با نام مهمان وارد شو.")}}
$("#guest-form").onsubmit=async event=>{event.preventDefault();const button=event.submitter;button.disabled=true;try{const data=await call("/api/v1/auth/guest",{method:"POST",body:JSON.stringify({displayName:$("#display-name").value.trim()})});state.token=data.accessToken;localStorage.setItem("playhub_token",state.token);await connect();say("ورود مهمان موفق بود.","ok")}catch(error){say(error.message,"error")}finally{button.disabled=false}};
$("#create-form").onsubmit=async event=>{event.preventDefault();const button=$("#create-room");button.disabled=true;const gameType=$("#game-type").value,maxPlayers=gameType==="chess"?2:Number($("#max-players").value);try{const data=await call("/api/v1/rooms",{method:"POST",body:JSON.stringify({gameType,maxPlayers,visibility:$("#visibility").value})});$("#created-room").hidden=false;$("#created-room-code").textContent=data.room.id;say("اتاق در Cloudflare ساخته شد؛ در حال اتصال زنده…","ok");await connectRoom(data.room.id);await list()}catch(error){say(error.message,"error")}finally{button.disabled=false}};
$("#refresh-rooms").onclick=()=>list().then(()=>say("فهرست اتاق‌ها به‌روز شد.","ok")).catch(error=>say(error.message,"error"));
$("#copy-room").onclick=async()=>{try{await navigator.clipboard.writeText($("#created-room-code").textContent);say("شناسه اتاق کپی شد.","ok")}catch{say("شناسه اتاق را دستی کپی کن.")}};
$("#telegram-connect").onclick=async()=>{const button=$("#telegram-connect");button.disabled=true;$("#telegram-status").textContent="در حال ثبت Webhook امن…";try{const result=await call("/api/v1/telegram/setup",{method:"POST",body:"{}"});$("#telegram-status").textContent="ربات @"+result.bot.username+" متصل شد.";say("Webhook ربات تلگرام با موفقیت ثبت شد.","ok")}catch(error){$("#telegram-status").textContent=error.message;say(error.message,"error")}finally{button.disabled=false}};
$("#game-type").onchange=()=>{const chess=$("#game-type").value==="chess";$("#max-players").disabled=chess;if(chess)$("#max-players").value="2"};
fetch(API+"/health").then(response=>response.json()).then(data=>{const el=$("#api-state");el.textContent=data.status==="ok"?"سرور و پایگاه داده متصل‌اند":"وضعیت سرور نیاز به بررسی دارد";el.dataset.state=data.status}).catch(()=>{$("#api-state").textContent="سرور در دسترس نیست";$("#api-state").dataset.state="error"});
window.addEventListener("pagehide",closeSocket);
connect();
})();
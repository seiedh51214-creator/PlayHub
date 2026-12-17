const API = "https://playhub-api.seiedh51214.workers.dev";
const assert = (ok, message) => { if (!ok) throw new Error(message); };
async function call(path, {method="GET",token,body}={}) {
  const headers={"Accept":"application/json"};
  if(body!==undefined) headers["Content-Type"]="application/json";
  if(token) headers.Authorization="Bearer "+token;
  const response=await fetch(API+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const data=await response.json().catch(()=>({}));
  assert(response.ok,method+" "+path+" failed: "+response.status+" "+JSON.stringify(data));
  return data;
}
function socket(url) {
  const ws=new WebSocket(url), queue=[], waiters=[];
  ws.addEventListener("message",event=>{
    let value; try{value=JSON.parse(event.data)}catch{return}
    const i=waiters.findIndex(w=>w.predicate(value));
    if(i>=0){const w=waiters.splice(i,1)[0];clearTimeout(w.timer);w.resolve(value)}else queue.push(value);
  });
  return {
    ws,
    wait(predicate,timeout=12000){
      const i=queue.findIndex(predicate);
      if(i>=0)return Promise.resolve(queue.splice(i,1)[0]);
      return new Promise((resolve,reject)=>{
        const waiter={predicate,resolve,timer:setTimeout(()=>{const at=waiters.indexOf(waiter);if(at>=0)waiters.splice(at,1);reject(new Error("WebSocket message timed out"))},timeout)};
        waiters.push(waiter);
      });
    }
  };
}
const host=await call("/api/v1/auth/guest",{method:"POST",body:{displayName:"CI UNO Host"}});
const guest=await call("/api/v1/auth/guest",{method:"POST",body:{displayName:"CI UNO Guest"}});
const room=await call("/api/v1/rooms",{method:"POST",token:host.accessToken,body:{gameType:"uno",maxPlayers:2,visibility:"public"}});
const roomId=room.room.id;
const hostTicket=await call("/api/v1/rooms/"+roomId+"/ticket",{method:"POST",token:host.accessToken,body:{}});
const hostWs=socket(hostTicket.websocketUrl);
await hostWs.wait(x=>x.type==="connected");
await hostWs.wait(x=>x.type==="waiting");
await call("/api/v1/rooms/"+roomId+"/join",{method:"POST",token:guest.accessToken,body:{}});
const guestTicket=await call("/api/v1/rooms/"+roomId+"/ticket",{method:"POST",token:guest.accessToken,body:{}});
const guestWs=socket(guestTicket.websocketUrl);
await guestWs.wait(x=>x.type==="connected");
const [hostState,guestState]=await Promise.all([
  hostWs.wait(x=>x.type==="game_state"),
  guestWs.wait(x=>x.type==="game_state")
]);
assert(hostState.hand.length===7 && guestState.hand.length===7,"Each player must receive a private seven-card hand");
assert(hostState.opponents[0].count===7 && guestState.opponents[0].count===7,"Opponent cards must remain private");
assert(hostState.currentPlayer===host.user.id,"Host must take the first turn");
guestWs.ws.send(JSON.stringify({type:"action",actionId:"ci-out-of-turn",action:{type:"draw"}}));
const rejected=await guestWs.wait(x=>x.type==="error"&&x.actionId==="ci-out-of-turn");
assert(rejected.error==="out_of_turn","Out-of-turn action was not rejected");
const move=hostState.legalMoves.find(x=>x.type==="play")||hostState.legalMoves.find(x=>x.type==="draw");
assert(move,"Initial UNO state has no legal action");
const action=move.type==="play"?{...move,...((hostState.hand[move.index].type==="wild"||hostState.hand[move.index].type==="wild4")?{color:"red"}:{})}:move;
hostWs.ws.send(JSON.stringify({type:"action",actionId:"ci-action-once",action}));
const ack=await hostWs.wait(x=>x.type==="action_ack"&&x.actionId==="ci-action-once");
assert(ack.seq===1,"Accepted action did not advance the authoritative sequence");
const guestUpdated=await guestWs.wait(x=>x.type==="game_state"&&x.seq===1);
assert(guestUpdated.seq===1,"Other player did not receive the updated game state");
hostWs.ws.send(JSON.stringify({type:"action",actionId:"ci-action-once",action}));
const duplicate=await hostWs.wait(x=>x.type==="action_ack"&&x.actionId==="ci-action-once"&&x.duplicate===true);
assert(duplicate.duplicate===true,"Duplicate action was not idempotently rejected");
hostWs.ws.close();
const resumeTicket=await call("/api/v1/rooms/"+roomId+"/ticket",{method:"POST",token:host.accessToken,body:{}});
const resumed=socket(resumeTicket.websocketUrl);
await resumed.wait(x=>x.type==="connected");
const resumedState=await resumed.wait(x=>x.type==="game_state");
assert(resumedState.seq===1,"Reconnect did not restore the persisted game sequence");
resumed.ws.close();guestWs.ws.close();
console.log("PASS: two-player UNO WebSocket game, private hands, turn validation, authoritative action broadcast, replay protection and reconnect");

const chessHost=await call("/api/v1/auth/guest",{method:"POST",body:{displayName:"CI Chess White"}});
const chessGuest=await call("/api/v1/auth/guest",{method:"POST",body:{displayName:"CI Chess Black"}});
const chessRoom=await call("/api/v1/rooms",{method:"POST",token:chessHost.accessToken,body:{gameType:"chess",maxPlayers:2,visibility:"public"}});
const chessId=chessRoom.room.id;
const whiteTicket=await call("/api/v1/rooms/"+chessId+"/ticket",{method:"POST",token:chessHost.accessToken,body:{}});
const whiteWs=socket(whiteTicket.websocketUrl);
await whiteWs.wait(x=>x.type==="connected");
await whiteWs.wait(x=>x.type==="waiting");
await call("/api/v1/rooms/"+chessId+"/join",{method:"POST",token:chessGuest.accessToken,body:{}});
const blackTicket=await call("/api/v1/rooms/"+chessId+"/ticket",{method:"POST",token:chessGuest.accessToken,body:{}});
const blackWs=socket(blackTicket.websocketUrl);
await blackWs.wait(x=>x.type==="connected");
const [whiteState,blackState]=await Promise.all([
  whiteWs.wait(x=>x.type==="game_state"),
  blackWs.wait(x=>x.type==="game_state")
]);
assert(whiteState.turn==="w"&&blackState.turn==="w","Chess must start with White to move");
assert(whiteState.legalMoves.some(x=>x.from==="e2"&&x.to==="e4"),"Server did not publish legal chess moves");
blackWs.ws.send(JSON.stringify({type:"action",actionId:"ci-chess-out-of-turn",action:{type:"move",move:{from:"e7",to:"e5"}}}));
const chessRejected=await blackWs.wait(x=>x.type==="error"&&x.actionId==="ci-chess-out-of-turn");
assert(chessRejected.error==="out_of_turn","Chess out-of-turn action was not rejected");
whiteWs.ws.send(JSON.stringify({type:"action",actionId:"ci-chess-white-e4",action:{type:"move",move:{from:"e2",to:"e4"}}}));
await whiteWs.wait(x=>x.type==="action_ack"&&x.actionId==="ci-chess-white-e4");
const blackAfterWhite=await blackWs.wait(x=>x.type==="game_state"&&x.seq===1);
assert(blackAfterWhite.turn==="b"&&blackAfterWhite.fen.includes("4P3"),"White move was not applied and broadcast");
blackWs.ws.send(JSON.stringify({type:"action",actionId:"ci-chess-black-e5",action:{type:"move",move:{from:"e7",to:"e5"}}}));
await blackWs.wait(x=>x.type==="action_ack"&&x.actionId==="ci-chess-black-e5");
const whiteAfterBlack=await whiteWs.wait(x=>x.type==="game_state"&&x.seq===2);
assert(whiteAfterBlack.turn==="w"&&whiteAfterBlack.legalMoves.some(x=>x.from==="g1"&&x.to==="f3"),"Black move or legal move refresh failed");
whiteWs.ws.send(JSON.stringify({type:"action",actionId:"ci-chess-illegal",action:{type:"move",move:{from:"e1",to:"e5"}}}));
const illegalChess=await whiteWs.wait(x=>x.type==="error"&&x.actionId==="ci-chess-illegal");
assert(illegalChess.error==="illegal_move","Illegal chess move was not rejected");
whiteWs.ws.close();blackWs.ws.close();
console.log("PASS: two-player server-authoritative chess, turn checks, legal move validation and realtime synchronization");

const API="https://playhub-api.seiedh51214.workers.dev";
const assert=(ok,message)=>{if(!ok)throw new Error(message)};
async function call(path,{method="GET",token,body}={}) {
 const headers={"Accept":"application/json"};if(body!==undefined)headers["Content-Type"]="application/json";if(token)headers.Authorization="Bearer "+token;
 const response=await fetch(API+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
 const data=await response.json().catch(()=>({}));assert(response.ok,method+" "+path+" failed: "+response.status+" "+JSON.stringify(data));return data;
}
function socket(url,label) {
 const ws=new WebSocket(url),queue=[],waiters=[];
 ws.addEventListener("open",()=>console.log("WS_OPEN",label));
 ws.addEventListener("error",()=>console.log("WS_ERROR",label));
 ws.addEventListener("close",event=>console.log("WS_CLOSE",label,event.code,event.reason));
 ws.addEventListener("message",event=>{let value;try{value=JSON.parse(event.data)}catch{return}console.log("WS_MESSAGE",label,JSON.stringify(value).slice(0,500));const i=waiters.findIndex(w=>w.predicate(value));if(i>=0){const w=waiters.splice(i,1)[0];clearTimeout(w.timer);w.resolve(value)}else queue.push(value)});
 return {ws,wait(predicate,timeout=15000){console.log("WS_WAIT",label,predicate.toString());const i=queue.findIndex(predicate);if(i>=0)return Promise.resolve(queue.splice(i,1)[0]);return new Promise((resolve,reject)=>{const w={predicate,resolve,timer:setTimeout(()=>{const at=waiters.indexOf(w);if(at>=0)waiters.splice(at,1);reject(new Error("WebSocket message timed out: "+label+" "+predicate.toString()+" queue="+JSON.stringify(queue)))},timeout)};waiters.push(w)})}};
}
const white=await call("/api/v1/auth/guest",{method:"POST",body:{displayName:"CI Chess White"}});
const black=await call("/api/v1/auth/guest",{method:"POST",body:{displayName:"CI Chess Black"}});
const room=await call("/api/v1/rooms",{method:"POST",token:white.accessToken,body:{gameType:"chess",maxPlayers:2,visibility:"public"}});
const id=room.room.id;
const t1=await call("/api/v1/rooms/"+id+"/ticket",{method:"POST",token:white.accessToken,body:{}});
const w1=socket(t1.websocketUrl,"white");await w1.wait(x=>x.type==="connected");await w1.wait(x=>x.type==="waiting");
await call("/api/v1/rooms/"+id+"/join",{method:"POST",token:black.accessToken,body:{}});
const t2=await call("/api/v1/rooms/"+id+"/ticket",{method:"POST",token:black.accessToken,body:{}});
const w2=socket(t2.websocketUrl,"black");await w2.wait(x=>x.type==="connected");
const [s1,s2]=await Promise.all([w1.wait(x=>x.type==="game_state"),w2.wait(x=>x.type==="game_state")]);
assert(s1.turn==="w"&&s2.turn==="w","Chess must start with White to move");
assert(s1.legalMoves.some(x=>x.from==="e2"&&x.to==="e4"),"Server did not publish legal chess moves");
w2.ws.send(JSON.stringify({type:"action",actionId:"black-out-of-turn",action:{type:"move",move:{from:"e7",to:"e5"}}}));
const denied=await w2.wait(x=>x.type==="error"&&x.actionId==="black-out-of-turn");assert(denied.error==="out_of_turn","Chess out-of-turn move was not rejected");
w1.ws.send(JSON.stringify({type:"action",actionId:"white-e4",action:{type:"move",move:{from:"e2",to:"e4"}}}));
await w1.wait(x=>x.type==="action_ack"&&x.actionId==="white-e4");
const after1=await w2.wait(x=>x.type==="game_state"&&x.seq===1);assert(after1.turn==="b"&&after1.fen.includes("4P3"),"White move was not applied and broadcast");
w2.ws.send(JSON.stringify({type:"action",actionId:"black-e5",action:{type:"move",move:{from:"e7",to:"e5"}}}));
await w2.wait(x=>x.type==="action_ack"&&x.actionId==="black-e5");
const after2=await w1.wait(x=>x.type==="game_state"&&x.seq===2);assert(after2.turn==="w"&&after2.legalMoves.some(x=>x.from==="g1"&&x.to==="f3"),"Black move or legal move refresh failed");
w1.ws.send(JSON.stringify({type:"action",actionId:"illegal-white",action:{type:"move",move:{from:"e1",to:"e5"}}}));
const illegal=await w1.wait(x=>x.type==="error"&&x.actionId==="illegal-white");assert(illegal.error==="illegal_move","Illegal chess move was not rejected");
w1.ws.close();w2.ws.close();
console.log("PASS: two-player server-authoritative chess, turn checks, legal move validation and realtime synchronization");

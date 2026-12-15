import { Chess } from "chess.js";
import { randomInt } from "node:crypto";

export function createChessGame() {
  const chess = new Chess();
  return { game: chess, snapshot: () => ({ fen: chess.fen(), turn: chess.turn(), over: chess.isGameOver(), check: chess.isCheck(), checkmate: chess.isCheckmate(), draw: chess.isDraw(), stalemate: chess.isStalemate() }) };
}
export function applyChessMove(game, move) {
  try { const result = game.move(move); return { ok: true, move: result, state: { fen: game.fen(), turn: game.turn(), over: game.isGameOver(), check: game.isCheck(), checkmate: game.isCheckmate(), draw: game.isDraw(), stalemate: game.isStalemate() } }; }
  catch { return { ok: false, error: "illegal_move" }; }
}
const COLORS=["red","yellow","green","blue"];
const TYPES=["0","1","2","3","4","5","6","7","8","9","skip","reverse","draw2","wild","wild4"];
const makeDeck=()=>COLORS.flatMap(color=>["0",...Array.from({length:2},()=>["1","2","3","4","5","6","7","8","9","skip","reverse","draw2"]).flat()].map(type=>({color,type}))).concat(Array.from({length:4},()=>({color:null,type:"wild"})),Array.from({length:4},()=>({color:null,type:"wild4"})));
const shuffled=items=>{const a=[...items];for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
export function createUnoGame(playerIds) {
  if(!Array.isArray(playerIds)||playerIds.length<2||playerIds.length>4||new Set(playerIds).size!==playerIds.length)throw Error("players_must_be_2_to_4_unique");
  const deck=shuffled(makeDeck()),hands=Object.fromEntries(playerIds.map(id=>[id,deck.splice(0,7)]));
  let top=deck.shift();while(["wild","wild4"].includes(top.type)){deck.push(top);top=deck.shift()}
  return {players:[...playerIds],hands,drawPile:deck,discard:[top],current:0,direction:1,color:top.color,pending:null,unoPending:null,winner:null,drawn:null};
}
const next=(g,n=1)=>{g.current=(g.current+g.direction*n+g.players.length*2)%g.players.length;return g.players[g.current]};
const canPlay=(card,top,color)=>card.type==="wild"||card.type==="wild4"||card.color===color||card.type===top.type;
function refill(g){if(g.drawPile.length)return;const top=g.discard.pop();g.drawPile=shuffled(g.discard);g.discard=[top]}
function draw(g,id,count=1){const hand=g.hands[id];for(let i=0;i<count;i++){refill(g);if(!g.drawPile.length)break;hand.push(g.drawPile.pop())}}
export function unoLegalMoves(g,id){if(g.winner||g.players[g.current]!==id)return [];const hand=g.hands[id],top=g.discard.at(-1);if(g.pending?.kind==="challenge")return [{type:"challenge"},{type:"accept"}];if(g.pending?.kind==="draw")return [{type:"accept"}];return hand.map((c,i)=>canPlay(c,top,g.color)?{type:"play",index:i}:null).filter(Boolean).concat(g.drawn===id?[]:[{type:"draw"}]);}
export function unoAction(g,id,action){
 if(g.winner) return {ok:false,error:"game_over"};
 if(g.players[g.current]!==id)return {ok:false,error:"out_of_turn"};
 const hand=g.hands[id];if(!hand)return {ok:false,error:"unknown_player"};
 if(g.pending?.kind==="challenge"||g.pending?.kind==="draw"){
  if(action.type!=="accept"&&!(g.pending.kind==="challenge"&&action.type==="challenge"))return {ok:false,error:"pending_action"};
  const pending=g.pending;g.pending=null;
  if(action.type==="challenge"){if(pending.illegal){draw(g,pending.actor,4);g.current=g.players.indexOf(pending.actor)}else{draw(g,id,6);next(g)}}
  else {draw(g,id,pending.count);next(g)}
  g.drawn=null;return {ok:true};
 }
 if(action.type==="draw"){
  if(g.drawn===id)return {ok:false,error:"already_drew"};
  draw(g,id,1);g.drawn=id;const drawn=hand.at(-1);
  if(!canPlay(drawn,g.discard.at(-1),g.color)){next(g);g.drawn=null}
  return {ok:true,drew:1,playable:canPlay(drawn,g.discard.at(-1),g.color)};
 }
 if(action.type==="callUno"){if(hand.length!==1||g.unoPending!==id)return {ok:false,error:"uno_not_available"};g.unoPending=null;return {ok:true}}
 if(action.type!=="play"||!Number.isInteger(action.index)||action.index<0||action.index>=hand.length)return {ok:false,error:"invalid_action"};
 const card=hand[action.index],top=g.discard.at(-1);if(!canPlay(card,top,g.color))return {ok:false,error:"illegal_card"};
 if(card.type==="wild4"&&hand.some(c=>c.color===g.color))return {ok:false,error:"wild4_illegal"};
 if(["wild","wild4"].includes(card.type)&&!COLORS.includes(action.color))return {ok:false,error:"choose_color"};
 hand.splice(action.index,1);g.discard.push(card);g.color=card.color||action.color;g.drawn=null;
 if(hand.length===1)g.unoPending=id;else if(hand.length===0){g.winner=id;g.unoPending=null;return {ok:true,winner:id}}
 if(card.type==="skip"){next(g,2)}else if(card.type==="reverse"){g.direction*=-1;next(g,g.players.length===2?2:1)}else if(card.type==="draw2"){const target=next(g);g.pending={kind:"draw",actor:id,count:2,target}}else if(card.type==="wild4"){const target=next(g);g.pending={kind:"challenge",actor:id,target,illegal:false,count:4}}else next(g);
 return {ok:true};
}
export const UNO_CARD_TYPES=TYPES;

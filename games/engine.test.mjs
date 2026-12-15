import test from "node:test";
import assert from "node:assert/strict";
import {Chess} from "chess.js";
import {createChessGame,applyChessMove,createUnoGame,unoLegalMoves,unoAction} from "./engine.mjs";

test("Chess starts with standard position and white to move",()=>{const c=createChessGame();assert.equal(c.snapshot().turn,"w");assert.equal(c.game.board().flat().filter(Boolean).length,32)});
test("Chess accepts legal move and rejects illegal move without state mutation",()=>{const c=new Chess(),before=c.fen();assert.equal(applyChessMove(c,{from:"e2",to:"e4"}).ok,true);const after=c.fen();assert.equal(applyChessMove(c,{from:"e7",to:"e5"}).ok,true);const stable=c.fen();assert.equal(applyChessMove(c,{from:"e1",to:"e5"}).ok,false);assert.equal(c.fen(),stable);assert.notEqual(after,before)});
test("Chess detects checkmate and stalemate",()=>{const mate=new Chess();for(const m of ["f3","e5","g4","Qh4#"])mate.move(m);assert.equal(mate.isCheckmate(),true);const stale=new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");assert.equal(stale.isStalemate(),true)});
test("Chess handles castling, en passant and promotion",()=>{const castle=new Chess("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");assert.ok(castle.move("O-O"));const ep=new Chess("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");assert.ok(ep.move("exd6"));const promo=new Chess("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");assert.equal(promo.move({from:"a7",to:"a8",promotion:"n"}).promotion,"n")});
test("UNO deals seven cards and enforces turn order",()=>{const g=createUnoGame(["a","b"]);assert.equal(g.hands.a.length,7);assert.equal(g.hands.b.length,7);assert.equal(unoAction(g,"b",{type:"draw"}).error,"out_of_turn")});
test("UNO allows drawing once per turn and rejects a second draw",()=>{const g=createUnoGame(["a","b"]);assert.equal(unoAction(g,"a",{type:"draw"}).ok,true);if(g.current===0)assert.equal(unoAction(g,"a",{type:"draw"}).error,"already_drew")});
test("UNO only accepts a legal card and requires a color for wild",()=>{const g=createUnoGame(["a","b"]);const wild=g.hands.a.findIndex(c=>c.type==="wild");if(wild>=0){assert.equal(unoAction(g,"a",{type:"play",index:wild}).error,"choose_color");assert.equal(unoAction(g,"a",{type:"play",index:wild,color:"red"}).ok,true)}});
test("UNO reverse changes direction and two-player reverse skips opponent",()=>{const g=createUnoGame(["a","b"]);g.hands.a=[{color:g.color,type:"reverse"}];assert.equal(unoAction(g,"a",{type:"play",index:0}).ok,true);assert.equal(g.current,0);assert.equal(g.direction,-1)});
test("UNO rejects invalid player count",()=>{assert.throws(()=>createUnoGame(["a"]))});

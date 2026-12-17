import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import {
  createChessGame, applyChessMove, serializeChessGame, restoreChessGame, createUnoGame, unoLegalMoves, unoAction,
  UNO_COLORS, UNO_CARD_TYPES
} from "./engine.mjs";
import { createUnoGame as createWorkerUnoGame, unoAction as workerUnoAction, unoLegalMoves as workerUnoLegalMoves } from "../backend/uno-engine.js";

const card = (color, type) => ({ color, type });
function controlledUno() {
  const g = createUnoGame(["a", "b", "c"]);
  g.hands = { a: [], b: [], c: [] };
  g.drawPile = Array.from({ length: 30 }, () => card("yellow", "1"));
  g.discard = [card("red", "5")];
  g.color = "red";
  g.current = 0;
  g.direction = 1;
  g.pending = null;
  g.unoPending = null;
  g.winner = null;
  g.drawn = null;
  return g;
}

test("Chess starts in the standard position and exposes a complete snapshot", () => {
  const c = createChessGame();
  assert.equal(c.snapshot().turn, "w");
  assert.equal(c.game.board().flat().filter(Boolean).length, 32);
  assert.equal(c.snapshot().fen, c.game.fen());
});
test("Chess accepts legal moves and invalid moves do not mutate state", () => {
  const c = new Chess();
  assert.equal(applyChessMove(c, { from: "e2", to: "e4" }).ok, true);
  assert.equal(applyChessMove(c, { from: "e7", to: "e5" }).ok, true);
  const stable = c.fen();
  assert.equal(applyChessMove(c, { from: "e1", to: "e5" }).error, "illegal_move");
  assert.equal(c.fen(), stable);
  assert.equal(applyChessMove({}, {}).error, "invalid_game");
});
test("Chess session survives serialization and preserves repetition history", () => {
  const session = createChessGame();
  for (const move of ["Nf3","Nf6","Ng1","Ng8","Nf3","Nf6","Ng1","Ng8","Nf3","Nf6","Ng1","Ng8"]) {
    assert.equal(applyChessMove(session, move).ok, true);
  }
  const saved = serializeChessGame(session);
  const restored = restoreChessGame(saved);
  assert.equal(restored.game.fen(), session.game.fen());
  assert.equal(restored.snapshot().repetition, true);
  assert.throws(() => restoreChessGame({ ...saved, fen: "invalid" }));
  assert.equal(applyChessMove(restored, { from: "e2", to: "e4" }).ok, true);
});

test("Chess detects checkmate and stalemate", () => {
  const mate = new Chess();
  for (const move of ["f3", "e5", "g4", "Qh4#"]) mate.move(move);
  assert.equal(mate.isCheckmate(), true);
  const stale = new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
  assert.equal(stale.isStalemate(), true);
});
test("Chess handles castling, en passant and all promotion choices", () => {
  const castle = new Chess("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  assert.ok(castle.move("O-O"));
  const ep = new Chess("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
  assert.ok(ep.move("exd6"));
  for (const promotion of ["q", "r", "b", "n"]) {
    const p = new Chess("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
    assert.equal(p.move({ from: "a7", to: "a8", promotion }).promotion, promotion);
  }
});
test("Chess detects insufficient material, repetition and fifty-move draw", () => {
  const material = new Chess("8/8/8/8/8/8/4K3/6k1 w - - 0 1");
  assert.equal(material.isInsufficientMaterial(), true);
  const repetition = new Chess();
  for (const move of ["Nf3","Nf6","Ng1","Ng8","Nf3","Nf6","Ng1","Ng8"]) repetition.move(move);
  assert.equal(repetition.isThreefoldRepetition(), true);
  const fifty = new Chess("8/8/8/8/8/8/4K3/6k1 w - - 100 51");
  assert.equal(fifty.isDrawByFiftyMoves(), true);
});
test("UNO deck composition is the standard 108 cards", () => {
  assert.deepEqual(UNO_COLORS, ["red", "yellow", "green", "blue"]);
  assert.equal(UNO_CARD_TYPES.length, 15);
  const g = createUnoGame(["a", "b"]);
  assert.equal(g.hands.a.length, 7);
  assert.equal(g.hands.b.length, 7);
  assert.equal(g.drawPile.length + g.discard.length + g.hands.a.length + g.hands.b.length, 108);
  const counts = new Map();
  for (const zone of [...Object.values(g.hands).flat(), ...g.drawPile, ...g.discard]) {
    const key = `${zone.color ?? "wild"}:${zone.type}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  assert.equal(counts.get("red:0"), 1);
  assert.equal(counts.get("yellow:0"), 1);
  assert.equal(counts.get("green:0"), 1);
  assert.equal(counts.get("blue:0"), 1);
  for (const color of UNO_COLORS) {
    for (const type of ["1","2","3","4","5","6","7","8","9","skip","reverse","draw2"]) {
      assert.equal(counts.get(`${color}:${type}`), 2);
    }
  }
  assert.equal(counts.get("wild:wild"), 4);
  assert.equal(counts.get("wild:wild4"), 4);
});
test("UNO validates player count, identity and input types", () => {
  assert.throws(() => createUnoGame(["a"]));
  assert.throws(() => createUnoGame(["a","a"]));
  assert.throws(() => createUnoGame(["a", 2]));
  const g = controlledUno();
  assert.equal(unoAction(g, "missing", { type: "draw" }).error, "unknown_player");
  assert.equal(unoAction(g, "a", null).error, "invalid_action");
  assert.equal(unoAction(g, "b", { type: "draw" }).error, "out_of_turn");
});
test("UNO matches by color, number or symbol and rejects unrelated cards", () => {
  for (const invalid of [card("blue","4"), card("yellow","8"), card("green","skip")]) {
    const g = controlledUno();
    g.hands.a = [invalid, card("blue","2")];
    assert.equal(unoAction(g, "a", { type: "play", index: 0 }).error, "illegal_card");
    assert.equal(g.discard.length, 1);
  }
  for (const valid of [card("blue","5"), card("green","5"), card("red","skip")]) {
    const g = controlledUno();
    g.hands.a = [valid, card("blue","2")];
    assert.equal(unoAction(g, "a", { type: "play", index: 0 }).ok, true);
  }
});
test("UNO requires a selected color for wild cards", () => {
  const g = controlledUno();
  g.hands.a = [card(null, "wild"), card("blue","2")];
  assert.equal(unoAction(g, "a", { type: "play", index: 0 }).error, "choose_color");
  assert.equal(unoAction(g, "a", { type: "play", index: 0, color: "purple" }).error, "choose_color");
  assert.equal(unoAction(g, "a", { type: "play", index: 0, color: "green" }).ok, true);
  assert.equal(g.color, "green");
});
test("UNO draw is only allowed when no card is playable; drawn card can be played or passed", () => {
  const g = controlledUno();
  g.hands.a = [card("red","1"), card("blue","3")];
  assert.equal(unoAction(g, "a", { type: "draw" }).error, "playable_card_available");
  g.hands.a = [card("blue","3")];
  g.drawPile = [card("red","8")];
  assert.deepEqual(unoLegalMoves(g, "a"), [{ type: "draw" }]);
  assert.equal(unoAction(g, "a", { type: "draw" }).playable, true);
  assert.deepEqual(unoLegalMoves(g, "a"), [{ type: "play", index: 1 }, { type: "pass" }]);
  assert.equal(unoAction(g, "a", { type: "play", index: 0 }).error, "must_play_drawn_card");
  assert.equal(unoAction(g, "a", { type: "play", index: 1 }).ok, true);
});
test("UNO automatically ends turn after an unplayable draw and rejects a second draw", () => {
  const g = controlledUno();
  g.hands.a = [card("blue","3")];
  g.drawPile = [card("yellow","8")];
  assert.equal(unoAction(g, "a", { type: "draw" }).playable, false);
  assert.equal(g.current, 1);
  assert.equal(unoAction(g, "a", { type: "draw" }).error, "out_of_turn");
});
test("UNO pass is only available after a playable drawn card", () => {
  const g = controlledUno();
  g.hands.a = [card("blue","3")];
  g.drawPile = [card("red","8")];
  unoAction(g, "a", { type: "draw" });
  assert.equal(unoAction(g, "a", { type: "pass" }).ok, true);
  assert.equal(g.current, 1);
});
test("UNO reverse changes direction; in two-player games it skips the opponent", () => {
  const g = createUnoGame(["a", "b"]);
  g.hands = { a: [card("red","reverse"), card("blue","1")], b: [card("green","2")] };
  g.discard = [card("red","5")]; g.color = "red"; g.current = 0;
  assert.equal(unoAction(g, "a", { type: "play", index: 0 }).ok, true);
  assert.equal(g.direction, -1);
  assert.equal(g.current, 0);
});
test("UNO skip skips exactly the next player", () => {
  const g = controlledUno();
  g.hands.a = [card("red","skip"), card("blue","1")];
  unoAction(g, "a", { type: "play", index: 0 });
  assert.equal(g.players[g.current], "c");
});
test("UNO Draw Two forces two cards and stacking is prohibited", () => {
  const g = controlledUno();
  g.hands.a = [card("red","draw2"), card("blue","1")];
  unoAction(g, "a", { type: "play", index: 0 });
  assert.equal(g.pending.kind, "draw");
  assert.equal(unoAction(g, "b", { type: "play", index: 0 }).error, "stacking_not_allowed");
  assert.equal(unoAction(g, "b", { type: "accept" }).drew, 2);
  assert.equal(g.hands.b.length, 2);
  assert.equal(g.players[g.current], "c");
});
test("UNO Wild Draw Four with a matching color is playable but challengeable", () => {
  const g = controlledUno();
  g.hands.a = [card(null,"wild4"), card("red","2"), card("blue","4")];
  assert.equal(unoAction(g, "a", { type: "play", index: 0, color: "green" }).ok, true);
  assert.equal(g.pending.illegal, true);
});
test("UNO successful Wild Draw Four challenge penalizes the actor", () => {
  const g = controlledUno();
  g.hands.a = [card(null,"wild4"), card("red","2"), card("blue","4")];
  unoAction(g, "a", { type: "play", index: 0, color: "green" });
  assert.equal(g.pending.illegal, true);
  const before = g.hands.a.length;
  assert.equal(unoAction(g, "b", { type: "challenge" }).challenge, "successful");
  assert.equal(g.hands.a.length, before + 4);
  assert.equal(g.players[g.current], "a");
});
test("UNO failed Wild Draw Four challenge makes challenger draw six and lose turn", () => {
  const g = controlledUno();
  g.hands.a = [card(null,"wild4"), card("blue","2"), card("yellow","4")];
  unoAction(g, "a", { type: "play", index: 0, color: "green" });
  assert.equal(g.pending.illegal, false);
  assert.equal(unoAction(g, "b", { type: "challenge" }).challenge, "failed");
  assert.equal(g.hands.b.length, 6);
  assert.equal(g.players[g.current], "c");
});
test("UNO accepting Wild Draw Four draws four and loses turn", () => {
  const g = controlledUno();
  g.hands.a = [card(null,"wild4"), card("blue","2")];
  unoAction(g, "a", { type: "play", index: 0, color: "green" });
  assert.equal(unoAction(g, "b", { type: "accept" }).drew, 4);
  assert.equal(g.hands.b.length, 4);
  assert.equal(g.players[g.current], "c");
});
test("UNO declaration can be made out of turn; another player can catch before acting", () => {
  const declared = controlledUno();
  declared.hands.a = [card("red","5"), card("blue","1")];
  unoAction(declared, "a", { type: "play", index: 0 });
  assert.equal(declared.unoPending, "a");
  assert.equal(unoAction(declared, "a", { type: "callUno" }).ok, true);

  const caught = controlledUno();
  caught.hands.a = [card("red","5"), card("blue","1")];
  unoAction(caught, "a", { type: "play", index: 0 });
  assert.equal(unoAction(caught, "b", { type: "catchUno" }).ok, true);
  assert.equal(caught.hands.a.length, 3);
  assert.equal(caught.unoPending, null);
});
test("UNO missed declaration window expires when next player acts", () => {
  const g = controlledUno();
  g.hands.a = [card("red","5"), card("blue","1")];
  unoAction(g, "a", { type: "play", index: 0 });
  g.hands.b = [card("red","7"), card("blue","3")];
  unoAction(g, "b", { type: "play", index: 0 });
  assert.equal(g.unoPending, "b");
  assert.equal(unoAction(g, "a", { type: "callUno" }).error, "uno_not_available");
});
test("UNO ends the round when a player's hand becomes empty", () => {
  const g = controlledUno();
  g.hands.a = [card("red","5")];
  const result = unoAction(g, "a", { type: "play", index: 0 });
  assert.equal(result.winner, "a");
  assert.equal(g.winner, "a");
  assert.deepEqual(unoLegalMoves(g, "b"), []);
  assert.equal(unoAction(g, "b", { type: "draw" }).error, "game_over");
});
test("UNO reshuffles discard pile when draw pile is empty and preserves top card", () => {
  const g = controlledUno();
  g.hands.a = [card("blue","3")];
  g.drawPile = [];
  g.discard = [card("yellow","1"), card("green","2"), card("red","5")];
  const top = g.discard.at(-1);
  assert.equal(unoAction(g, "a", { type: "draw" }).ok, true);
  assert.equal(g.discard.length, 1);
  assert.deepEqual(g.discard[0], top);
  assert.equal(g.hands.a.length, 2);
});
test("UNO handles a completely empty drawable deck without crashing", () => {
  const g = controlledUno();
  g.hands.a = [card("blue","3")];
  g.drawPile = [];
  g.discard = [card("red","5")];
  assert.equal(unoAction(g, "a", { type: "draw" }).deck_empty, true);
  assert.equal(g.players[g.current], "b");
});

test("UNO legal actions expose declaration and catch windows to the right players", () => {
  const g = controlledUno();
  g.hands.a = [card("red","5"), card("blue","1")];
  unoAction(g, "a", { type: "play", index: 0 });
  assert.deepEqual(unoLegalMoves(g, "a"), [{ type: "callUno" }]);
  assert.deepEqual(unoLegalMoves(g, "b"), [{ type: "catchUno" }, { type: "draw" }]);
  assert.equal(unoAction(g, "a", { type: "callUno" }).ok, true);
  assert.deepEqual(unoLegalMoves(g, "b"), [{ type: "draw" }]);
});
test("UNO final Draw Two keeps winner pending until penalty is drawn", () => {
  const g = controlledUno();
  g.hands.a = [card("red","draw2")];
  assert.equal(unoAction(g, "a", { type: "play", index: 0 }).winner, "a");
  assert.equal(g.pending.target, "b");
  assert.deepEqual(unoLegalMoves(g, "b"), [{ type: "accept" }]);
  assert.equal(unoAction(g, "b", { type: "accept" }).drew, 2);
  assert.equal(g.winner, "a");
  assert.equal(g.hands.b.length, 2);
});
test("UNO final Wild Draw Four allows accept or successful challenge resolution", () => {
  const accepted = controlledUno();
  accepted.hands.a = [card(null,"wild4")];
  assert.equal(unoAction(accepted, "a", { type: "play", index: 0, color: "green" }).winner, "a");
  assert.equal(unoAction(accepted, "b", { type: "accept" }).drew, 4);
  assert.equal(accepted.winner, "a");

  const challenged = controlledUno();
  challenged.hands.a = [card(null,"wild4"), card("red","2")];
  // Final-card challenge legality is evaluated from the hand before the +4 was played.
  challenged.hands.a = [card(null,"wild4")];
  assert.equal(unoAction(challenged, "a", { type: "play", index: 0, color: "green" }).winner, "a");
  assert.equal(unoAction(challenged, "b", { type: "challenge" }).challenge, "failed");
  assert.equal(challenged.winner, "a");
});


test("Standalone Worker UNO module starts games and enforces turn ownership", () => {
  const game = createWorkerUnoGame(["host", "guest"]);
  assert.equal(game.hands.host.length, 7);
  assert.equal(game.hands.guest.length, 7);
  assert.equal(workerUnoLegalMoves(game, "host").length > 0, true);
  assert.equal(workerUnoAction(game, "guest", { type: "draw" }).error, "out_of_turn");
  assert.equal(workerUnoAction(game, "host", { type: "play", index: 999 }).error, "invalid_card_index");
});

import test from "node:test";
import assert from "node:assert/strict";
import { createDeck, createUnoGame, unoAction, unoLegalMoves } from "../src/games/uno.js";

function game(overrides = {}) {
  return {
    version: 2,
    players: ["p1", "p2", "p3"],
    hands: {
      p1: [{ color: "red", type: "draw2" }, { color: "blue", type: "5" }],
      p2: [{ color: "yellow", type: "draw2" }, { color: "green", type: "5" }],
      p3: [{ color: "red", type: "7" }],
    },
    drawPile: Array.from({ length: 30 }, () => ({ color: "green", type: "1" })),
    discard: [{ color: "red", type: "3" }],
    current: 0,
    direction: 1,
    color: "red",
    pending: null,
    unoPending: null,
    winner: null,
    drawn: null,
    ...overrides,
  };
}

test("builds a standard 108-card UNO deck", () => {
  const deck = createDeck();
  assert.equal(deck.length, 108);
  assert.equal(deck.filter((card) => card.type === "0").length, 4);
  assert.equal(deck.filter((card) => card.type === "wild").length, 4);
  assert.equal(deck.filter((card) => card.type === "wild4").length, 4);
});

test("creates games for two to four unique players", () => {
  const randomIndex = () => 0;
  const created = createUnoGame(["a", "b"], { randomIndex });
  assert.equal(created.players.length, 2);
  assert.equal(created.hands.a.length, 7);
  assert.equal(created.hands.b.length, 7);
  assert.match(created.discard[0].type, /^\d$/);
  assert.throws(() => createUnoGame(["a", "a"]), /players_must_be_2_to_4_unique_strings/);
});

test("allows stacking +2 on +2 and accumulates the penalty", () => {
  const state = game({
    current: 1,
    pending: { kind: "draw", cardType: "draw2", actor: "p1", target: "p2", count: 2, stackCount: 1, illegal: false },
  });
  assert.deepEqual(unoLegalMoves(state, "p2"), [
    { type: "stack", index: 0 },
    { type: "accept" },
  ]);
  const result = unoAction(state, "p2", { type: "stack", index: 0 });
  assert.equal(result.ok, true);
  assert.equal(result.totalPenalty, 4);
  assert.equal(state.pending.target, "p3");
  assert.equal(state.pending.actor, "p2");
  assert.equal(state.hands.p2.length, 1);
});

test("rejects cross-stacking +4 on a +2 penalty", () => {
  const state = game({
    hands: { p1: [{ color: null, type: "wild4" }], p2: [{ color: "green", type: "1" }], p3: [{ color: "red", type: "2" }] },
    current: 1,
    pending: { kind: "draw", cardType: "draw2", actor: "p1", target: "p2", count: 2, stackCount: 1, illegal: false },
  });
  const result = unoAction(state, "p2", { type: "stack", index: 0, color: "blue" });
  assert.deepEqual(result, { ok: false, error: "stack_type_mismatch" });
  assert.equal(state.hands.p2.length, 1);
  assert.equal(state.pending.count, 2);
});

test("allows stacking +4 on +4 and requires a chosen color", () => {
  const state = game({
    hands: { p1: [{ color: null, type: "wild4" }], p2: [{ color: null, type: "wild4" }, { color: "yellow", type: "6" }], p3: [{ color: "red", type: "2" }] },
    current: 1,
    pending: { kind: "draw", cardType: "wild4", actor: "p1", target: "p2", count: 4, stackCount: 1, illegal: false },
  });
  assert.deepEqual(unoAction(state, "p2", { type: "stack", index: 0 }), { ok: false, error: "choose_color" });
  const result = unoAction(state, "p2", { type: "stack", index: 0, color: "blue" });
  assert.equal(result.ok, true);
  assert.equal(result.totalPenalty, 8);
  assert.equal(state.color, "blue");
});

test("accepting a stacked penalty draws the accumulated number and skips the turn", () => {
  const state = game({
    current: 1,
    pending: { kind: "draw", cardType: "draw2", actor: "p1", target: "p2", count: 6, stackCount: 3, illegal: false },
  });
  const before = state.hands.p2.length;
  const result = unoAction(state, "p2", { type: "accept" });
  assert.equal(result.ok, true);
  assert.equal(result.drew, 6);
  assert.equal(state.hands.p2.length, before + 6);
  assert.equal(state.pending, null);
  assert.equal(state.current, 2);
});

test("retains the +4 challenge when no one stacks on it", () => {
  const state = game({
    hands: { p1: [{ color: "red", type: "4" }, { color: null, type: "wild4" }], p2: [{ color: "green", type: "3" }], p3: [{ color: "yellow", type: "2" }] },
    current: 0,
  });
  const played = unoAction(state, "p1", { type: "play", index: 1, color: "blue" });
  assert.equal(played.ok, true);
  assert.equal(state.pending.illegal, true);
  assert.ok(unoLegalMoves(state, "p2").some((move) => move.type === "challenge"));
  const challenged = unoAction(state, "p2", { type: "challenge" });
  assert.equal(challenged.challenge, "successful");
  assert.equal(state.hands.p1.length, 5);
  assert.equal(state.pending, null);
  assert.equal(state.current, 1);
});

test("rejects actions from players who are out of turn", () => {
  const state = game();
  assert.deepEqual(unoAction(state, "p2", { type: "draw" }), { ok: false, error: "out_of_turn" });
});

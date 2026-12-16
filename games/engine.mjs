import { Chess } from "chess.js";

const STANDARD_CHESS_FEN = new Chess().fen();
const chessFrom = value => value instanceof Chess ? value : value?.game;

export function createChessGame(fen) {
  const initialFen = fen || STANDARD_CHESS_FEN;
  const chess = new Chess(initialFen);
  return {
    version: 1,
    initialFen,
    game: chess,
    snapshot: () => ({
      fen: chess.fen(), turn: chess.turn(), over: chess.isGameOver(),
      check: chess.isCheck(), checkmate: chess.isCheckmate(),
      draw: chess.isDraw(), stalemate: chess.isStalemate(),
      insufficientMaterial: chess.isInsufficientMaterial(),
      repetition: chess.isThreefoldRepetition(),
      halfMoves: chess.isDrawByFiftyMoves()
    })
  };
}

export function applyChessMove(session, move) {
  const game = chessFrom(session);
  if (!(game instanceof Chess)) return { ok: false, error: "invalid_game" };
  // Threefold repetition and the fifty-move rule are claimable draws, not automatic game endings under FIDE rules.
  // Stop only for terminal positions here; the UI/server must expose draw claims separately.
  if (game.isCheckmate() || game.isStalemate() || game.isInsufficientMaterial()) {
    return { ok: false, error: "game_over" };
  }
  try {
    const result = game.move(move);
    return {
      ok: true, move: result,
      state: {
        fen: game.fen(), turn: game.turn(), over: game.isGameOver(),
        check: game.isCheck(), checkmate: game.isCheckmate(),
        draw: game.isDraw(), stalemate: game.isStalemate()
      }
    };
  } catch {
    return { ok: false, error: "illegal_move" };
  }
}

export function serializeChessGame(session) {
  const game = chessFrom(session);
  if (!(game instanceof Chess)) throw new Error("invalid_game");
  return {
    version: 1,
    initialFen: session instanceof Chess ? STANDARD_CHESS_FEN : session.initialFen,
    moves: game.history(),
    fen: game.fen()
  };
}

export function restoreChessGame(data) {
  if (!data || data.version !== 1 || typeof data.initialFen !== "string" ||
      !Array.isArray(data.moves) || data.moves.some(move => typeof move !== "string")) {
    throw new Error("invalid_chess_save");
  }
  const session = createChessGame(data.initialFen);
  for (const move of data.moves) session.game.move(move);
  if (session.game.fen() !== data.fen) throw new Error("chess_save_integrity_error");
  return session;
}

const COLORS = ["red", "yellow", "green", "blue"];
const TYPES = ["0","1","2","3","4","5","6","7","8","9","skip","reverse","draw2","wild","wild4"];
const makeDeck = () => COLORS.flatMap(color =>
  [{ color, type: "0" }, ...["1","2","3","4","5","6","7","8","9","skip","reverse","draw2"].flatMap(type => [{ color, type }, { color, type }])]
).concat(
  Array.from({ length: 4 }, () => ({ color: null, type: "wild" })),
  Array.from({ length: 4 }, () => ({ color: null, type: "wild4" }))
);

function secureIndex(max) {
  if (max <= 1) return 0;
  const cryptoObject = globalThis.crypto;
  if (!cryptoObject?.getRandomValues) throw new Error("secure_random_unavailable");
  const range = 0x100000000;
  const limit = range - (range % max);
  const word = new Uint32Array(1);
  do { cryptoObject.getRandomValues(word); } while (word[0] >= limit);
  return word[0] % max;
}
const shuffled = items => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = secureIndex(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
const nextIndex = (g, steps = 1) =>
  (g.current + g.direction * steps + g.players.length * 2) % g.players.length;
const advance = (g, steps = 1) => { g.current = nextIndex(g, steps); return g.players[g.current]; };
const topCard = g => g.discard[g.discard.length - 1];
const canPlay = (card, top, color) =>
  card.type === "wild" || card.type === "wild4" || card.color === color || card.type === top.type;

function refill(g) {
  if (g.drawPile.length) return;
  if (g.discard.length <= 1) return;
  const top = g.discard.pop();
  g.drawPile = shuffled(g.discard);
  g.discard = [top];
}
function drawCards(g, id, count) {
  const hand = g.hands[id];
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    refill(g);
    if (!g.drawPile.length) break;
    hand.push(g.drawPile.pop());
    drawn++;
  }
  return drawn;
}
function expireUnoWindow(g) {
  if (g.unoPending && g.unoPending !== g.players[g.current]) g.unoPending = null;
}
function finishIfEmpty(g, id) {
  if (g.hands[id].length !== 0) return false;
  g.winner = id;
  g.unoPending = null;
  g.drawn = null;
  g.pending = null;
  return true;
}
function hasPlayableCard(g, id) {
  return g.hands[id].some(card => canPlay(card, topCard(g), g.color));
}

export function createUnoGame(playerIds) {
  if (!Array.isArray(playerIds) || playerIds.length < 2 || playerIds.length > 4 ||
      playerIds.some(id => typeof id !== "string" || !id.trim()) ||
      new Set(playerIds).size !== playerIds.length) {
    throw new Error("players_must_be_2_to_4_unique_strings");
  }
  const deck = shuffled(makeDeck());
  const hands = Object.fromEntries(playerIds.map(id => [id, deck.splice(0, 7)]));
  // PlayHub v1 starts with a number card so no opening action is left unapplied.
  // This is an explicit app rule; Mattel editions may apply opening action effects.
  const openingIndex = deck.findIndex(card => /^[0-9]$/.test(card.type));
  if (openingIndex < 0) throw new Error("opening_number_card_unavailable");
  [deck[0], deck[openingIndex]] = [deck[openingIndex], deck[0]];
  const top = deck.shift();
  return {
    version: 1, players: [...playerIds], hands, drawPile: deck, discard: [top],
    current: 0, direction: 1, color: top.color, pending: null,
    unoPending: null, winner: null, drawn: null
  };
}

export function unoLegalMoves(g, id) {
  if (!g || !g.hands?.[id]) return [];
  const moves = [];
  if (g.unoPending === id && g.hands[id].length === 1 && !g.winner) moves.push({ type: "callUno" });
  if (g.unoPending && g.unoPending !== id && !g.winner) moves.push({ type: "catchUno" });
  if (g.pending?.kind === "challenge" && g.pending.target === id) return [...moves, { type: "challenge" }, { type: "accept" }];
  if (g.pending?.kind === "draw" && g.pending.target === id) return [...moves, { type: "accept" }];
  if (g.winner) return moves;
  if (g.players[g.current] !== id) return moves;
  const hand = g.hands[id];
  if (g.drawn === id) {
    const index = hand.length - 1;
    return canPlay(hand[index], topCard(g), g.color)
      ? [...moves, { type: "play", index }, { type: "pass" }]
      : [...moves, { type: "pass" }];
  }
  const playable = hand.map((card, index) =>
    canPlay(card, topCard(g), g.color) ? { type: "play", index } : null
  ).filter(Boolean);
  return playable.length ? [...moves, ...playable] : [...moves, { type: "draw" }];
}

export function unoAction(g, id, action) {
  if (!g || !action || typeof action.type !== "string") return { ok: false, error: "invalid_action" };
  if (g.winner && !(g.pending && g.pending.target === id && ["draw","challenge"].includes(g.pending.kind))) return { ok: false, error: "game_over" };
  if (!g.hands?.[id]) return { ok: false, error: "unknown_player" };

  if (action.type === "callUno") {
    if (g.unoPending !== id || g.hands[id].length !== 1) return { ok: false, error: "uno_not_available" };
    g.unoPending = null;
    return { ok: true };
  }

  if (action.type === "catchUno") {
    if (!g.unoPending || g.unoPending === id) return { ok: false, error: "uno_catch_unavailable" };
    const offender = g.unoPending;
    drawCards(g, offender, 2);
    g.unoPending = null;
    return { ok: true, penalized: offender, count: 2 };
  }

  if (g.players[g.current] !== id) return { ok: false, error: "out_of_turn" };
  const hand = g.hands[id];

  if (g.pending) {
    if (g.pending.target !== id) return { ok: false, error: "pending_target_mismatch" };
    if (g.pending.kind === "draw") {
      if (action.type !== "accept") return { ok: false, error: "stacking_not_allowed" };
      const count = g.pending.count;
      g.pending = null;
      expireUnoWindow(g);
      drawCards(g, id, count);
      advance(g);
      g.drawn = null;
      return { ok: true, drew: count, winner: g.winner || undefined };
    }
    if (g.pending.kind === "challenge") {
      if (action.type !== "challenge" && action.type !== "accept") return { ok: false, error: "challenge_or_accept_required" };
      const pending = g.pending;
      g.pending = null;
      expireUnoWindow(g);
      if (action.type === "challenge" && pending.illegal) {
        drawCards(g, pending.actor, 4);
        g.winner = null;
        g.winner = null;
        g.current = g.players.indexOf(pending.actor);
        g.drawn = null;
        return { ok: true, challenge: "successful", penalized: pending.actor, drew: 4 };
      }
      const penalty = action.type === "challenge" ? 6 : 4;
      drawCards(g, id, penalty);
      advance(g);
      g.drawn = null;
      return { ok: true, challenge: action.type === "challenge" ? "failed" : "not_attempted", drew: penalty, winner: g.winner || undefined };
    }
    return { ok: false, error: "unknown_pending_action" };
  }

  if (action.type === "draw") {
    if (g.drawn === id) return { ok: false, error: "already_drew" };
    if (hasPlayableCard(g, id)) return { ok: false, error: "playable_card_available" };
    expireUnoWindow(g);
    const count = drawCards(g, id, 1);
    if (!count) { advance(g); return { ok: true, drew: 0, deck_empty: true }; }
    const card = hand[hand.length - 1];
    if (canPlay(card, topCard(g), g.color)) {
      g.drawn = id;
      return { ok: true, drew: 1, playable: true };
    }
    advance(g);
    g.drawn = null;
    return { ok: true, drew: 1, playable: false };
  }

  if (action.type === "pass") {
    if (g.drawn !== id) return { ok: false, error: "pass_not_available" };
    expireUnoWindow(g);
    advance(g);
    g.drawn = null;
    return { ok: true };
  }

  if (action.type !== "play" || !Number.isInteger(action.index) ||
      action.index < 0 || action.index >= hand.length) return { ok: false, error: "invalid_action" };
  if (g.drawn === id && action.index !== hand.length - 1) return { ok: false, error: "must_play_drawn_card" };

  const card = hand[action.index];
  const previousColor = g.color;
  if (!canPlay(card, topCard(g), g.color)) return { ok: false, error: "illegal_card" };
  if ((card.type === "wild" || card.type === "wild4") && !COLORS.includes(action.color)) {
    return { ok: false, error: "choose_color" };
  }

  expireUnoWindow(g);
  hand.splice(action.index, 1);
  g.discard.push(card);
  g.color = card.color || action.color;
  g.drawn = null;

  const emptiedHand = hand.length === 0;
  if (hand.length === 1) g.unoPending = id;
  if (emptiedHand) { g.winner = id; g.unoPending = null; }

  if (card.type === "skip") {
    advance(g, 2);
  } else if (card.type === "reverse") {
    g.direction *= -1;
    advance(g, g.players.length === 2 ? 2 : 1);
  } else if (card.type === "draw2") {
    const target = advance(g);
    g.pending = { kind: "draw", actor: id, target, count: 2 };
    if (emptiedHand) g.winner = id;
  } else if (card.type === "wild4") {
    const target = advance(g);
    const illegal = hand.some(candidate => candidate.color === previousColor);
    g.pending = { kind: "challenge", actor: id, target, illegal, count: 4 };
    if (emptiedHand) g.winner = id;
  } else {
    if (emptiedHand) { g.winner = id; g.unoPending = null; return { ok: true, winner: id }; }
    advance(g);
  }
  return { ok: true, unoRequired: hand.length === 1, winner: g.winner || undefined };
}

export const UNO_CARD_TYPES = TYPES;
export const UNO_COLORS = COLORS;

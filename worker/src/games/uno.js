const COLORS = Object.freeze(["red", "yellow", "green", "blue"]);
const DRAW_VALUE = Object.freeze({ draw2: 2, wild4: 4 });

function secureIndex(max, cryptoObject = globalThis.crypto) {
  if (!Number.isInteger(max) || max < 1) throw new RangeError("max must be a positive integer");
  if (max === 1) return 0;
  if (!cryptoObject?.getRandomValues) throw new Error("secure_random_unavailable");

  const range = 0x100000000;
  const limit = range - (range % max);
  const word = new Uint32Array(1);
  do cryptoObject.getRandomValues(word);
  while (word[0] >= limit);
  return word[0] % max;
}

export function createDeck() {
  const colored = COLORS.flatMap((color) => [
    { color, type: "0" },
    ...["1", "2", "3", "4", "5", "6", "7", "8", "9", "skip", "reverse", "draw2"]
      .flatMap((type) => [{ color, type }, { color, type }]),
  ]);
  return colored.concat(
    Array.from({ length: 4 }, () => ({ color: null, type: "wild" })),
    Array.from({ length: 4 }, () => ({ color: null, type: "wild4" })),
  );
}

function shuffled(items, randomIndex = secureIndex) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function currentPlayer(game) {
  return game.players[game.current];
}

function topCard(game) {
  return game.discard[game.discard.length - 1];
}

function canPlay(card, top, color) {
  return card.type === "wild" || card.type === "wild4" || card.color === color || card.type === top.type;
}

function nextIndex(game, steps = 1) {
  const count = game.players.length;
  return (game.current + game.direction * steps + count * 2) % count;
}

function advance(game, steps = 1) {
  game.current = nextIndex(game, steps);
  return currentPlayer(game);
}

function refill(game) {
  if (game.drawPile.length || game.discard.length <= 1) return;
  const visibleTop = game.discard.pop();
  game.drawPile = shuffled(game.discard);
  game.discard = [visibleTop];
}

function drawCards(game, playerId, count) {
  const hand = game.hands[playerId];
  let drawn = 0;
  for (let i = 0; i < count; i += 1) {
    refill(game);
    if (!game.drawPile.length) break;
    hand.push(game.drawPile.pop());
    drawn += 1;
  }
  return drawn;
}

function hasPlayableCard(game, playerId) {
  return game.hands[playerId].some((card) => canPlay(card, topCard(game), game.color));
}

function expireUnoWindow(game) {
  if (game.unoPending && game.unoPending !== currentPlayer(game)) game.unoPending = null;
}

function penaltyType(card) {
  return Object.hasOwn(DRAW_VALUE, card.type) ? card.type : null;
}

function matchingStackIndexes(game, playerId) {
  const pending = game.pending;
  if (!pending || pending.kind !== "draw") return [];
  return game.hands[playerId]
    .map((card, index) => penaltyType(card) === pending.cardType ? index : -1)
    .filter((index) => index >= 0);
}

export function createUnoGame(playerIds, options = {}) {
  if (!Array.isArray(playerIds) || playerIds.length < 2 || playerIds.length > 4 ||
      playerIds.some((id) => typeof id !== "string" || !id.trim()) ||
      new Set(playerIds).size !== playerIds.length) {
    throw new Error("players_must_be_2_to_4_unique_strings");
  }

  const deck = shuffled(createDeck(), options.randomIndex || secureIndex);
  const hands = Object.fromEntries(playerIds.map((id) => [id, deck.splice(0, 7)]));
  const openingIndex = deck.findIndex((card) => /^\d$/.test(card.type));
  if (openingIndex < 0) throw new Error("opening_number_card_unavailable");
  [deck[0], deck[openingIndex]] = [deck[openingIndex], deck[0]];
  const opening = deck.shift();

  return {
    version: 2,
    players: [...playerIds],
    hands,
    drawPile: deck,
    discard: [opening],
    current: 0,
    direction: 1,
    color: opening.color,
    pending: null,
    unoPending: null,
    winner: null,
    drawn: null,
  };
}

export function unoLegalMoves(game, playerId) {
  if (!game || !game.hands?.[playerId]) return [];
  const moves = [];

  if (game.unoPending === playerId && game.hands[playerId].length === 1 && !game.winner) {
    moves.push({ type: "callUno" });
  }
  if (game.unoPending && game.unoPending !== playerId && !game.winner) {
    moves.push({ type: "catchUno" });
  }

  if (game.pending?.target === playerId && game.pending.kind === "draw") {
    moves.push(...matchingStackIndexes(game, playerId).map((index) => ({ type: "stack", index })));
    moves.push({ type: "accept" });
    if (game.pending.cardType === "wild4" && game.pending.stackCount === 1) {
      moves.push({ type: "challenge" });
    }
    return moves;
  }

  if (game.winner || currentPlayer(game) !== playerId) return moves;
  const hand = game.hands[playerId];

  if (game.drawn === playerId) {
    const index = hand.length - 1;
    if (hand[index] && canPlay(hand[index], topCard(game), game.color)) {
      moves.push({ type: "play", index });
    }
    moves.push({ type: "pass" });
    return moves;
  }

  const playable = hand
    .map((card, index) => canPlay(card, topCard(game), game.color) ? { type: "play", index } : null)
    .filter(Boolean);
  return playable.length ? [...moves, ...playable] : [...moves, { type: "draw" }];
}

export function unoAction(game, playerId, action) {
  if (!game || !action || typeof action.type !== "string") return { ok: false, error: "invalid_action" };
  if (!game.hands?.[playerId]) return { ok: false, error: "unknown_player" };

  if (action.type === "callUno") {
    if (game.unoPending !== playerId || game.hands[playerId].length !== 1 || game.winner) {
      return { ok: false, error: "uno_not_available" };
    }
    game.unoPending = null;
    return { ok: true };
  }

  if (action.type === "catchUno") {
    if (!game.unoPending || game.unoPending === playerId || game.winner) {
      return { ok: false, error: "uno_catch_unavailable" };
    }
    const offender = game.unoPending;
    drawCards(game, offender, 2);
    game.unoPending = null;
    return { ok: true, penalized: offender, count: 2 };
  }

  if (game.winner) return { ok: false, error: "game_over" };

  if (game.pending?.kind === "draw") {
    if (game.pending.target !== playerId) return { ok: false, error: "pending_target_mismatch" };

    if (action.type === "accept") {
      const count = game.pending.count;
      game.pending = null;
      expireUnoWindow(game);
      drawCards(game, playerId, count);
      advance(game);
      game.drawn = null;
      return { ok: true, drew: count };
    }

    if (action.type === "challenge") {
      const pending = game.pending;
      if (pending.cardType !== "wild4" || pending.stackCount !== 1) {
        return { ok: false, error: "challenge_not_available" };
      }
      game.pending = null;
      expireUnoWindow(game);
      if (pending.illegal) {
        drawCards(game, pending.actor, 4);
        game.drawn = null;
        return { ok: true, challenge: "successful", penalized: pending.actor, drew: 4 };
      }
      drawCards(game, playerId, 6);
      advance(game);
      game.drawn = null;
      return { ok: true, challenge: "failed", drew: 6 };
    }

    if (action.type !== "stack" || !Number.isInteger(action.index) ||
        action.index < 0 || action.index >= game.hands[playerId].length) {
      return { ok: false, error: "stack_or_accept_required" };
    }

    const hand = game.hands[playerId];
    const card = hand[action.index];
    if (penaltyType(card) !== game.pending.cardType) {
      return { ok: false, error: "stack_type_mismatch" };
    }
    if (card.type === "wild4" && !COLORS.includes(action.color)) {
      return { ok: false, error: "choose_color" };
    }

    expireUnoWindow(game);
    const previousColor = game.color;
    hand.splice(action.index, 1);
    game.discard.push(card);
    game.color = card.color || action.color;
    game.pending.count += DRAW_VALUE[card.type];
    game.pending.actor = playerId;
    game.pending.target = advance(game);
    game.pending.stackCount += 1;
    game.pending.illegal = card.type === "wild4" && hand.some((candidate) => candidate.color === previousColor);
    game.drawn = null;

    if (hand.length === 0) {
      game.winner = playerId;
      game.pending = null;
      game.unoPending = null;
      return { ok: true, winner: playerId };
    }
    if (hand.length === 1) game.unoPending = playerId;
    return { ok: true, stacked: DRAW_VALUE[card.type], totalPenalty: game.pending.count };
  }

  if (game.pending) return { ok: false, error: "unknown_pending_action" };
  if (currentPlayer(game) !== playerId) return { ok: false, error: "out_of_turn" };

  const hand = game.hands[playerId];
  if (action.type === "draw") {
    if (game.drawn === playerId) return { ok: false, error: "already_drew" };
    if (hasPlayableCard(game, playerId)) return { ok: false, error: "playable_card_available" };
    expireUnoWindow(game);
    const count = drawCards(game, playerId, 1);
    if (!count) {
      advance(game);
      return { ok: true, drew: 0, deck_empty: true };
    }
    const drawnCard = hand[hand.length - 1];
    if (canPlay(drawnCard, topCard(game), game.color)) {
      game.drawn = playerId;
      return { ok: true, drew: 1, playable: true };
    }
    advance(game);
    game.drawn = null;
    return { ok: true, drew: 1, playable: false };
  }

  if (action.type === "pass") {
    if (game.drawn !== playerId) return { ok: false, error: "pass_not_available" };
    expireUnoWindow(game);
    advance(game);
    game.drawn = null;
    return { ok: true };
  }

  if (action.type !== "play" || !Number.isInteger(action.index) ||
      action.index < 0 || action.index >= hand.length) {
    return { ok: false, error: "invalid_action" };
  }
  if (game.drawn === playerId && action.index !== hand.length - 1) {
    return { ok: false, error: "must_play_drawn_card" };
  }

  const card = hand[action.index];
  const previousColor = game.color;
  if (!canPlay(card, topCard(game), game.color)) return { ok: false, error: "illegal_card" };
  if ((card.type === "wild" || card.type === "wild4") && !COLORS.includes(action.color)) {
    return { ok: false, error: "choose_color" };
  }

  expireUnoWindow(game);
  hand.splice(action.index, 1);
  game.discard.push(card);
  game.color = card.color || action.color;
  game.drawn = null;

  if (hand.length === 0) {
    game.winner = playerId;
    game.unoPending = null;
    game.pending = null;
    return { ok: true, winner: playerId };
  }
  if (hand.length === 1) game.unoPending = playerId;

  if (card.type === "skip") {
    advance(game, 2);
  } else if (card.type === "reverse") {
    game.direction *= -1;
    advance(game, game.players.length === 2 ? 2 : 1);
  } else if (card.type === "draw2" || card.type === "wild4") {
    const target = advance(game);
    game.pending = {
      kind: "draw",
      cardType: card.type,
      actor: playerId,
      target,
      count: DRAW_VALUE[card.type],
      stackCount: 1,
      illegal: card.type === "wild4" && hand.some((candidate) => candidate.color === previousColor),
    };
  } else {
    advance(game);
  }

  return { ok: true, unoRequired: hand.length === 1 };
}

export const UNO_COLORS = COLORS;

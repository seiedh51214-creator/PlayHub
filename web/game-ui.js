(() => {
  const $ = (id) => document.getElementById(id);
  const pieceSymbols = {
    w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
    b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" }
  };
  let selectedChessSquare = null;
  let lastChessSeq = -1;

  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function cardName(card) {
    if (!card) return "—";
    const names = { skip: "رد نوبت", reverse: "برعکس", draw2: "+۲", wild: "تغییر رنگ", wild4: "+۴" };
    return names[card.type] || card.type;
  }
  function colorName(color) {
    return ({ red: "قرمز", yellow: "زرد", green: "سبز", blue: "آبی" })[color] || "بدون رنگ";
  }
  function cardColor(card) {
    return card?.color || "wild";
  }
  function chooseColor() {
    const answer = window.prompt("رنگ کارت را انتخاب کن: red / yellow / green / blue", "red");
    const value = String(answer || "").trim().toLowerCase();
    const fa = { "قرمز": "red", "زرد": "yellow", "سبز": "green", "آبی": "blue" };
    const result = fa[value] || value;
    return ["red", "yellow", "green", "blue"].includes(result) ? result : null;
  }
  function actionButton(parent, label, action, send, disabled = false) {
    const button = node("button", "button secondary game-action", label);
    button.disabled = disabled;
    button.addEventListener("click", () => send(action));
    parent.append(button);
  }

  function renderUno(state, userId, send) {
    const root = $("gameBoard");
    root.replaceChildren();
    const legal = Array.isArray(state.legalMoves) ? state.legalMoves : [];
    const playMoves = legal.filter((m) => m.type === "play");
    const top = node("div", "uno-top");
    const turnText = state.winner
      ? (state.winner === userId ? "بردی! 🎉" : "بازی تمام شد")
      : state.currentPlayer === userId ? "نوبت توست" : "در انتظار حرکت حریف...";
    top.append(node("strong", "game-turn", turnText));
    top.append(node("span", "game-muted", "رنگ فعال: " + colorName(state.color)));
    root.append(top);

    const players = node("div", "uno-players");
    const self = node("div", "player-chip self", "کارت‌های تو: " + (state.hand?.length || 0));
    players.append(self);
    (state.opponents || []).forEach((op, index) => {
      players.append(node("div", "player-chip", "بازیکن " + (index + 2) + ": " + op.count + " کارت"));
    });
    root.append(players);

    const table = node("div", "uno-table");
    const pile = node("div", "uno-pile");
    pile.append(node("span", "game-muted", "کارت روی زمین"));
    const topCard = node("div", "uno-playing-card face " + cardColor(state.topCard));
    topCard.append(node("strong", "", cardName(state.topCard)));
    topCard.append(node("small", "", colorName(state.topCard?.color)));
    pile.append(topCard);
    table.append(pile);
    const deck = node("div", "uno-deck");
    deck.append(node("span", "game-muted", "دسته کارت"));
    deck.append(node("div", "uno-playing-card back", "UNO"));
    deck.append(node("small", "game-muted", "کارت‌های باقی‌مانده در دسته مخفی"));
    table.append(deck);
    root.append(table);

    if (state.pending?.kind === "draw") {
      root.append(node("p", "game-notice", "جریمه در انتظار: " + state.pending.count + " کارت"));
    }
    if (state.unoPending) {
      root.append(node("p", "game-notice", state.unoPending === userId ? "یادت نره UNO را اعلام کنی!" : "یکی از بازیکنان فقط یک کارت دارد؛ می‌توانی UNO او را بگیری."));
    }

    const handTitle = node("h3", "game-subtitle", "دست تو");
    root.append(handTitle);
    const hand = node("div", "uno-hand");
    (state.hand || []).forEach((card, index) => {
      const legalMove = playMoves.find((m) => m.index === index);
      const button = node("button", "uno-playing-card " + cardColor(card) + (legalMove ? " playable" : " not-playable"));
      button.disabled = !legalMove || !!state.winner;
      button.append(node("strong", "", cardName(card)));
      button.append(node("small", "", colorName(card.color)));
      button.addEventListener("click", () => {
        let color;
        if (card.type === "wild" || card.type === "wild4") {
          color = chooseColor();
          if (!color) return;
        }
        send({ type: "play", index, ...(color ? { color } : {}) });
      });
      hand.append(button);
    });
    root.append(hand);

    const actions = node("div", "game-actions");
    const labels = {
      draw: "کشیدن کارت",
      pass: "رد نوبت",
      accept: "پذیرفتن جریمه",
      challenge: "چالش +۴",
      callUno: "اعلام UNO",
      catchUno: "گرفتن UNO"
    };
    legal.filter((m) => m.type !== "play").forEach((move) => {
      if (move.type === "stack") {
        const card = state.hand?.[move.index];
        const button = node("button", "button secondary game-action", "ادامه زنجیره جریمه");
        button.disabled = !!state.winner;
        button.addEventListener("click", () => {
          let color;
          if (card?.type === "wild4") {
            color = chooseColor();
            if (!color) return;
          }
          send({ type: "stack", index: move.index, ...(color ? { color } : {}) });
        });
        actions.append(button);
      } else {
        actionButton(actions, labels[move.type] || move.type, { type: move.type }, send, !!state.winner);
      }
    });
    if (!actions.childElementCount) actions.append(node("span", "game-muted", "در حال انتظار برای نوبت بعدی..."));
    root.append(actions);
  }

  function parseFen(fen) {
    const rows = String(fen || "").split(" ")[0].split("/");
    return rows.map((row) => {
      const cells = [];
      for (const char of row) {
        if (/[1-8]/.test(char)) {
          for (let i = 0; i < Number(char); i += 1) cells.push(null);
        } else {
          cells.push({ color: char === char.toUpperCase() ? "w" : "b", type: char.toLowerCase() });
        }
      }
      return cells;
    });
  }

  function renderChess(state, userId, send) {
    const root = $("gameBoard");
    root.replaceChildren();
    if (state.seq !== lastChessSeq) {
      selectedChessSquare = null;
      lastChessSeq = state.seq;
    }
    const myIndex = (state.players || []).indexOf(userId);
    const isBlack = myIndex === 1;
    const turnText = state.winner
      ? (state.winner === userId ? "تو برنده شدی! 🎉" : "بازی تمام شد")
      : state.currentPlayer === userId ? "نوبت توست" : "نوبت حریف";
    root.append(node("div", "chess-top", turnText + " · " + (state.turn === "w" ? "مهره سفید" : "مهره سیاه")));
    const boardData = parseFen(state.fen);
    const legal = Array.isArray(state.legalMoves) ? state.legalMoves : [];
    const board = node("div", "chess-board");
    for (let visualRow = 0; visualRow < 8; visualRow += 1) {
      for (let visualCol = 0; visualCol < 8; visualCol += 1) {
        const row = isBlack ? 7 - visualRow : visualRow;
        const col = isBlack ? 7 - visualCol : visualCol;
        const file = String.fromCharCode(97 + col);
        const square = file + (8 - row);
        const piece = boardData[row]?.[col];
        const isSelected = selectedChessSquare === square;
        const moves = legal.filter((m) => m.from === selectedChessSquare);
        const isTarget = moves.some((m) => m.to === square);
        const cell = node("button", "chess-square " + ((row + col) % 2 ? "dark" : "light") + (isSelected ? " selected" : "") + (isTarget ? " target" : ""));
        cell.type = "button";
        cell.setAttribute("aria-label", square + (piece ? " " + piece.type : ""));
        if (piece) cell.append(node("span", "chess-piece " + (piece.color === "w" ? "white-piece" : "black-piece"), pieceSymbols[piece.color][piece.type] || ""));
        if (visualCol === 0) cell.append(node("small", "rank-label", String(8 - row)));
        if (visualRow === 7) cell.append(node("small", "file-label", file));
        cell.addEventListener("click", () => {
          if (state.currentPlayer !== userId || state.winner) return;
          if (selectedChessSquare && isTarget) {
            const move = legal.find((m) => m.from === selectedChessSquare && m.to === square);
            if (!move) return;
            let promotion = move.promotion;
            if (promotion) {
              const chosen = String(window.prompt("ترفیع پیاده: q / r / b / n", "q") || "q").toLowerCase();
              promotion = ["q", "r", "b", "n"].includes(chosen) ? chosen : "q";
            }
            send({ type: "move", move: { from: move.from, to: move.to, ...(promotion ? { promotion } : {}) } });
            selectedChessSquare = null;
            return;
          }
          if (piece && piece.color === state.turn) selectedChessSquare = square;
          else selectedChessSquare = null;
          renderChess(state, userId, send);
        });
        board.append(cell);
      }
    }
    root.append(board);
    root.append(node("p", "game-muted chess-help", "برای حرکت، مهره خودت را انتخاب کن و سپس خانه مقصد را بزن. قوانین حرکت در سرور بررسی می‌شوند."));
  }

  function renderPreview(gameType) {
    const root = $("gameBoard");
    if (!root) return;
    root.replaceChildren();
    if (gameType === "chess") {
      root.append(node("div", "chess-top", "صفحه شطرنج · منتظر حریف"));
      const rows = [
        ["r","n","b","q","k","b","n","r"],
        ["p","p","p","p","p","p","p","p"],
        [null,null,null,null,null,null,null,null],
        [null,null,null,null,null,null,null,null],
        [null,null,null,null,null,null,null,null],
        [null,null,null,null,null,null,null,null],
        ["P","P","P","P","P","P","P","P"],
        ["R","N","B","Q","K","B","N","R"]
      ];
      const board = node("div", "chess-board preview-board");
      rows.forEach((row, r) => row.forEach((piece, c) => {
        const cell = node("div", "chess-square " + ((r + c) % 2 ? "dark" : "light"));
        if (piece) {
          const color = piece === piece.toUpperCase() ? "w" : "b";
          const type = piece.toLowerCase();
          cell.append(node("span", "chess-piece " + (color === "w" ? "white-piece" : "black-piece"), pieceSymbols[color][type]));
        }
        board.append(cell);
      }));
      root.append(board);
      root.append(node("p", "game-muted chess-help", "با ورود بازیکن دوم، صفحه زنده و حرکت‌های قانونی فعال می‌شوند."));
    } else {
      root.append(node("div", "game-turn", "میز اونو · منتظر بازیکن"));
      root.append(node("p", "game-muted", "کارت‌ها پس از شروع بازی به‌صورت زنده توزیع می‌شوند."));
      const table = node("div", "uno-table preview-uno-table");
      const samples = [["۷","red"],["+۲","blue"],["↻","green"]];
      samples.forEach(([label,color]) => {
        const card = node("div", "uno-playing-card face " + color);
        card.append(node("strong", "", label));
        card.append(node("small", "", "PlayHub"));
        table.append(card);
      });
      root.append(table);
    }
  }

  let lastRender = null;
  function render(state, userId, send) {
    if (!state || !$("gameBoard")) return;
    lastRender = { state, userId, send };
    const root = $("gameBoard");
    // A live state can arrive many times per second. Remove the previous
    // selector before rendering so it never stacks or pushes the board down.
    root.querySelectorAll(":scope > .game-view-switch").forEach((el) => el.remove());
    const mode = localStorage.getItem("playhub_game_view") || "2d";
    let rendered3d = false;
    if (mode === "3d" && window.PlayHub3D?.render) {
      rendered3d = window.PlayHub3D.render(state, userId, send) === true;
    }
    if (!rendered3d) {
      window.PlayHub3D?.deactivate?.();
      if (state.gameType === "uno") renderUno(state, userId, send);
      else if (state.gameType === "chess") renderChess(state, userId, send);
    }
    const bar = node("div", "game-view-switch");
    const label = node("span", "game-muted", "نمای بازی");
    const two = node("button", "button small " + (mode === "2d" ? "primary" : "secondary"), "۲ بعدی");
    const three = node("button", "button small " + (mode === "3d" ? "primary" : "secondary"), "۳ بعدی");
    two.type = three.type = "button";
    two.setAttribute("aria-pressed", String(mode === "2d"));
    three.setAttribute("aria-pressed", String(mode === "3d"));
    two.addEventListener("click", () => { localStorage.setItem("playhub_game_view", "2d"); render(lastRender.state, lastRender.userId, lastRender.send); });
    three.addEventListener("click", () => { localStorage.setItem("playhub_game_view", "3d"); render(lastRender.state, lastRender.userId, lastRender.send); });
    bar.append(label, two, three);
    root.prepend(bar);
  }

  function botAction(state) {
    if (!state || state.winner) return null;
    if (state.gameType === "uno") {
      const legal = state.legalMoves || [];
      const find = (type) => legal.find((m) => m.type === type);
      if (find("callUno")) return { type: "callUno" };
      if (find("catchUno")) return { type: "catchUno" };
      if (state.pending?.kind === "draw") {
        const challenge = find("challenge");
        if (challenge && Math.random() < 0.3) return { type: "challenge" };
        const stack = find("stack");
        if (stack) {
          const card = state.hand?.[stack.index];
          if (card?.type === "wild4") return { type: "stack", index: stack.index, color: mostCommonColor(state.hand) };
          return { type: "stack", index: stack.index };
        }
        return { type: "accept" };
      }
      const plays = legal.filter((m) => m.type === "play");
      if (plays.length) {
        plays.sort((a, b) => {
          const score = (m) => ({ wild4: 5, draw2: 4, skip: 3, reverse: 2, wild: 1 }[state.hand?.[m.index]?.type] || 0);
          return score(b) - score(a);
        });
        const move = plays[0], card = state.hand?.[move.index];
        if (card?.type === "wild" || card?.type === "wild4") return { type: "play", index: move.index, color: mostCommonColor(state.hand) };
        return { type: "play", index: move.index };
      }
      if (find("draw")) return { type: "draw" };
      if (find("pass")) return { type: "pass" };
      return null;
    }
    if (state.gameType === "chess") {
      const moves = [...(state.legalMoves || [])];
      if (!moves.length) return null;
      const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
      moves.sort((a, b) => {
        const score = (m) => (m.captured ? value[m.captured] * 10 : 0) + (m.promotion ? value[m.promotion] * 8 : 0) + Math.random();
        return score(b) - score(a);
      });
      const move = moves[0];
      return { type: "move", move: { from: move.from, to: move.to, ...(move.promotion ? { promotion: move.promotion } : {}) } };
    }
    return null;
  }
  function mostCommonColor(hand) {
    const counts = { red: 0, yellow: 0, green: 0, blue: 0 };
    (hand || []).forEach((card) => { if (card.color && counts[card.color] !== undefined) counts[card.color] += 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  }

  window.PlayHubGameUI = { render, renderPreview, botAction };
})();
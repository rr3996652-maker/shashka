/**
 * Rus shashkasi (Russian Draughts) qoidalari va AI bot dvigateli.
 *
 * Koordinatalar:
 *   r = 0..7 (0 = 1-qator pastda, 7 = 8-qator tepada)
 *   c = 0..7 (0 = 'a' ustun chapda, 7 = 'h' ustun o'ngda)
 *   O'ynaladigan kataklar: (r + c) % 2 === 0 (to'q/jigarrang kataklar, a1 to'q!)
 *
 * Donalar:
 *   '.' = bo'sh
 *   'w' = oq oddiy shashka (tepa tomonga yuradi: +1)
 *   'W' = oq damka (uzoqqa yuruvchi)
 *   'b' = qora oddiy shashka (past tomonga yuradi: -1)
 *   'B' = qora damka (uzoqqa yuruvchi)
 */
(function (root) {
  "use strict";

  const SIZE = 8;
  const DIRS = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1]
  ];

  function isDarkSquare(r, c) {
    return (r + c) % 2 === 0;
  }

  function inBounds(r, c) {
    return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
  }

  function cloneBoard(board) {
    return board.map((row) => row.slice());
  }

  function isWhite(p) {
    return p === "w" || p === "W";
  }

  function isBlack(p) {
    return p === "b" || p === "B";
  }

  function isColor(p, color) {
    return color === "w" ? isWhite(p) : isBlack(p);
  }

  function isKing(p) {
    return p === "W" || p === "B";
  }

  function opposite(color) {
    return color === "w" ? "b" : "w";
  }

  function promoRow(color) {
    return color === "w" ? 7 : 0;
  }

  function promote(piece, color) {
    if (isKing(piece)) return piece;
    return color === "w" ? "W" : "B";
  }

  function coordToName(r, c) {
    return String.fromCharCode(97 + c) + (r + 1);
  }

  function posKey(r, c) {
    return r + "," + c;
  }

  function createInitialBoard() {
    const board = Array.from({ length: SIZE }, () => Array(SIZE).fill("."));
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (isDarkSquare(r, c)) board[r][c] = "w";
      }
    }
    for (let r = 5; r < 8; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (isDarkSquare(r, c)) board[r][c] = "b";
      }
    }
    return board;
  }

  function boardHash(board, turn) {
    let s = turn + "|";
    for (let r = 0; r < SIZE; r++) {
      s += board[r].join("");
    }
    return s;
  }

  function createGameState() {
    const board = createInitialBoard();
    const h = boardHash(board, "w");
    return {
      board,
      turn: "w",
      // Zanjirli urish paytida faol dona holati
      chain: null, // { r, c, captured: [{r, c}], promotedDuringChain: false }
      lastMove: null, // { from: {r,c}, to: {r,c}, path: [...], capturedCount }
      halfMoveClock: 0, // urishsiz / oddiy shashka yurishisiz yarim yurishlar
      positionCounts: { [h]: 1 },
      winner: null, // 'w' | 'b' | 'draw' | null
      winReason: null, // 'no_pieces' | 'no_moves' | 'draw_repetition' | 'draw_moves' | 'resign'
      moveCount: 0
    };
  }

  function cloneState(state) {
    return {
      board: cloneBoard(state.board),
      turn: state.turn,
      chain: state.chain
        ? {
            r: state.chain.r,
            c: state.chain.c,
            captured: state.chain.captured.map((p) => ({ r: p.r, c: p.c })),
            promotedDuringChain: !!state.chain.promotedDuringChain
          }
        : null,
      lastMove: state.lastMove
        ? {
            from: { ...state.lastMove.from },
            to: { ...state.lastMove.to },
            path: state.lastMove.path.map((p) => ({ ...p })),
            capturedCount: state.lastMove.capturedCount
          }
        : null,
      halfMoveClock: state.halfMoveClock,
      positionCounts: { ...state.positionCounts },
      winner: state.winner,
      winReason: state.winReason,
      moveCount: state.moveCount
    };
  }

  /**
   * Bitta donadan keyingi 1-qadamlik urish variantlari (zanjirli urishni hisobga olib).
   * Turkish strike qoidasi: urilgan donalar zanjir tugamaguncha taxtada qoladi (alreadyCapturedSet).
   */
  function getSingleStepCaptures(board, r, c, piece, color, alreadyCapturedSet) {
    const steps = [];
    const king = isKing(piece);
    const enemy = opposite(color);

    for (let i = 0; i < DIRS.length; i++) {
      const dr = DIRS[i][0];
      const dc = DIRS[i][1];

      if (!king) {
        const er = r + dr;
        const ec = c + dc;
        const jr = r + 2 * dr;
        const jc = c + 2 * dc;
        if (
          inBounds(jr, jc) &&
          isColor(board[er][ec], enemy) &&
          !alreadyCapturedSet.has(posKey(er, ec)) &&
          board[jr][jc] === "."
        ) {
          steps.push({
            from: { r, c },
            to: { r: jr, c: jc },
            captured: { r: er, c: ec },
            promoted: jr === promoRow(color)
          });
        }
      } else {
        // Uzoqqa yuruvchi damka
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc) && board[nr][nc] === ".") {
          nr += dr;
          nc += dc;
        }
        if (
          inBounds(nr, nc) &&
          isColor(board[nr][nc], enemy) &&
          !alreadyCapturedSet.has(posKey(nr, nc))
        ) {
          let jr = nr + dr;
          let jc = nc + dc;
          const rawLandings = [];
          while (inBounds(jr, jc) && board[jr][jc] === ".") {
            rawLandings.push({ r: jr, c: jc });
            jr += dr;
            jc += dc;
          }
          // Rus shashkasi qoidasi: agar ba'zi qo'nish kataklaridan yana urish mumkin bo'lsa,
          // damka albatta davom ettirish mumkin bo'lgan katakka qo'nishi shart.
          const continuing = [];
          const nextCaptured = new Set(alreadyCapturedSet);
          nextCaptured.add(posKey(nr, nc));
          for (let k = 0; k < rawLandings.length; k++) {
            const land = rawLandings[k];
            const testBoard = cloneBoard(board);
            testBoard[r][c] = ".";
            testBoard[land.r][land.c] = piece;
            if (getSingleStepCaptures(testBoard, land.r, land.c, piece, color, nextCaptured).length > 0) {
              continuing.push(land);
            }
          }
          const validLandings = continuing.length > 0 ? continuing : rawLandings;
          for (let k = 0; k < validLandings.length; k++) {
            steps.push({
              from: { r, c },
              to: validLandings[k],
              captured: { r: nr, c: nc },
              promoted: false
            });
          }
        }
      }
    }
    return steps;
  }

  function getQuietMovesForPiece(board, r, c, piece, color) {
    const moves = [];
    if (!isKing(piece)) {
      const dr = color === "w" ? 1 : -1;
      for (const dc of [-1, 1]) {
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && board[nr][nc] === ".") {
          moves.push({
            from: { r, c },
            to: { r: nr, c: nc },
            captured: null,
            promoted: nr === promoRow(color)
          });
        }
      }
    } else {
      for (let i = 0; i < DIRS.length; i++) {
        const dr = DIRS[i][0];
        const dc = DIRS[i][1];
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc) && board[nr][nc] === ".") {
          moves.push({
            from: { r, c },
            to: { r: nr, c: nc },
            captured: null,
            promoted: false
          });
          nr += dr;
          nc += dc;
        }
      }
    }
    return moves;
  }

  /**
   * Interaktiv UI uchun joriy holatda qaysi donalar yurishi mumkinligini
   * va har bir donaning ruxsat etilgan 1-qadamlik yurishlarini qaytaradi.
   */
  function getLegalSteps(state) {
    if (state.winner) {
      return { mustCapture: false, steps: [], selectableKeys: new Set() };
    }

    const { board, turn, chain } = state;

    if (chain) {
      const capSet = new Set(chain.captured.map((p) => posKey(p.r, p.c)));
      const piece = board[chain.r][chain.c];
      const steps = getSingleStepCaptures(board, chain.r, chain.c, piece, turn, capSet);
      return {
        mustCapture: true,
        steps,
        selectableKeys: new Set([posKey(chain.r, chain.c)])
      };
    }

    const captures = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const p = board[r][c];
        if (isColor(p, turn)) {
          const pieceCaps = getSingleStepCaptures(board, r, c, p, turn, new Set());
          for (let i = 0; i < pieceCaps.length; i++) captures.push(pieceCaps[i]);
        }
      }
    }

    if (captures.length > 0) {
      const selectable = new Set(captures.map((s) => posKey(s.from.r, s.from.c)));
      return { mustCapture: true, steps: captures, selectableKeys: selectable };
    }

    const quiet = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const p = board[r][c];
        if (isColor(p, turn)) {
          const pieceQuiet = getQuietMovesForPiece(board, r, c, p, turn);
          for (let i = 0; i < pieceQuiet.length; i++) quiet.push(pieceQuiet[i]);
        }
      }
    }
    const selectable = new Set(quiet.map((s) => posKey(s.from.r, s.from.c)));
    return { mustCapture: false, steps: quiet, selectableKeys: selectable };
  }

  /**
   * 1-qadamlik yurishni qo'llaydi (UI va tarmoq uchun qulay).
   * Qaytaradi: { state, turnEnded, captured, promoted, removedPieces }
   */
  function applyStep(state, from, to) {
    const legal = getLegalSteps(state);
    const step = legal.steps.find(
      (s) => s.from.r === from.r && s.from.c === from.c && s.to.r === to.r && s.to.c === to.c
    );
    if (!step) return null;

    const next = cloneState(state);
    const color = next.turn;
    const movingPiece = next.board[from.r][from.c];
    const wasKing = isKing(movingPiece);
    let newPiece = movingPiece;

    next.board[from.r][from.c] = ".";
    if (step.promoted && !wasKing) {
      newPiece = promote(movingPiece, color);
    }
    next.board[to.r][to.c] = newPiece;

    const removedPieces = [];
    let turnEnded = true;

    if (step.captured) {
      const prevCaptured = next.chain ? next.chain.captured : [];
      const capturedList = prevCaptured.concat([step.captured]);
      const capSet = new Set(capturedList.map((p) => posKey(p.r, p.c)));

      // Davom ettirish mumkinligini tekshirish
      const followUps = getSingleStepCaptures(next.board, to.r, to.c, newPiece, color, capSet);

      const prevPath = next.chain && next.lastMove ? next.lastMove.path : [{ r: from.r, c: from.c }];
      const newPath = prevPath.concat([{ r: to.r, c: to.c }]);

      if (followUps.length > 0) {
        turnEnded = false;
        next.chain = {
          r: to.r,
          c: to.c,
          captured: capturedList,
          promotedDuringChain: (next.chain && next.chain.promotedDuringChain) || (step.promoted && !wasKing)
        };
        next.lastMove = {
          from: prevPath[0],
          to: { r: to.r, c: to.c },
          path: newPath,
          capturedCount: capturedList.length
        };
      } else {
        // Zanjir tugadi: urilgan barcha donalarni taxtadan olib tashlash
        for (let i = 0; i < capturedList.length; i++) {
          const cp = capturedList[i];
          next.board[cp.r][cp.c] = ".";
          removedPieces.push(cp);
        }
        next.chain = null;
        next.lastMove = {
          from: prevPath[0],
          to: { r: to.r, c: to.c },
          path: newPath,
          capturedCount: capturedList.length
        };
        next.halfMoveClock = 0;
        next.moveCount += 1;
        next.turn = opposite(color);
      }
    } else {
      next.chain = null;
      next.lastMove = {
        from: { r: from.r, c: from.c },
        to: { r: to.r, c: to.c },
        path: [
          { r: from.r, c: from.c },
          { r: to.r, c: to.c }
        ],
        capturedCount: 0
      };
      next.halfMoveClock = wasKing ? next.halfMoveClock + 1 : 0;
      next.moveCount += 1;
      next.turn = opposite(color);
    }

    if (turnEnded) {
      checkGameOver(next);
    }

    return {
      state: next,
      turnEnded,
      captured: !!step.captured,
      promoted: step.promoted && !wasKing,
      removedPieces
    };
  }

  function countPieces(board) {
    let wMen = 0,
      wKings = 0,
      bMen = 0,
      bKings = 0;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const p = board[r][c];
        if (p === "w") wMen++;
        else if (p === "W") wKings++;
        else if (p === "b") bMen++;
        else if (p === "B") bKings++;
      }
    }
    return {
      wMen,
      wKings,
      bMen,
      bKings,
      wTotal: wMen + wKings,
      bTotal: bMen + bKings
    };
  }

  function checkGameOver(state) {
    const counts = countPieces(state.board);
    if (counts.wTotal === 0) {
      state.winner = "b";
      state.winReason = "no_pieces";
      return;
    }
    if (counts.bTotal === 0) {
      state.winner = "w";
      state.winReason = "no_pieces";
      return;
    }

    const legal = getLegalSteps(state);
    if (legal.steps.length === 0) {
      state.winner = opposite(state.turn);
      state.winReason = "no_moves";
      return;
    }

    const h = boardHash(state.board, state.turn);
    state.positionCounts[h] = (state.positionCounts[h] || 0) + 1;
    if (state.positionCounts[h] >= 3) {
      state.winner = "draw";
      state.winReason = "draw_repetition";
      return;
    }

    if (state.halfMoveClock >= 30) {
      state.winner = "draw";
      state.winReason = "draw_moves";
      return;
    }
  }

  // ===== AI BOT (Minimax + Alpha-Beta) =====

  function generateFullCapturesFrom(board, r, c, piece, color, path, capturedList, capSet, results) {
    const steps = getSingleStepCaptures(board, r, c, piece, color, capSet);
    if (steps.length === 0) {
      if (capturedList.length > 0) {
        const finalBoard = cloneBoard(board);
        for (let i = 0; i < capturedList.length; i++) {
          finalBoard[capturedList[i].r][capturedList[i].c] = ".";
        }
        results.push({ path, capturedCount: capturedList.length, board: finalBoard });
      }
      return;
    }
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      const nb = cloneBoard(board);
      nb[r][c] = ".";
      const np = s.promoted && !isKing(piece) ? promote(piece, color) : piece;
      nb[s.to.r][s.to.c] = np;
      const nextList = capturedList.concat([s.captured]);
      const nextSet = new Set(capSet);
      nextSet.add(posKey(s.captured.r, s.captured.c));
      generateFullCapturesFrom(
        nb,
        s.to.r,
        s.to.c,
        np,
        color,
        path.concat([s.to]),
        nextList,
        nextSet,
        results
      );
    }
  }

  function generateFullMoves(board, color) {
    const caps = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const p = board[r][c];
        if (isColor(p, color)) {
          generateFullCapturesFrom(board, r, c, p, color, [{ r, c }], [], new Set(), caps);
        }
      }
    }
    if (caps.length > 0) return { moves: caps, isCapture: true };

    const quiet = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const p = board[r][c];
        if (isColor(p, color)) {
          const steps = getQuietMovesForPiece(board, r, c, p, color);
          for (let i = 0; i < steps.length; i++) {
            const s = steps[i];
            const nb = cloneBoard(board);
            nb[r][c] = ".";
            nb[s.to.r][s.to.c] = s.promoted ? promote(p, color) : p;
            quiet.push({ path: [s.from, s.to], capturedCount: 0, board: nb });
          }
        }
      }
    }
    return { moves: quiet, isCapture: false };
  }

  function evaluateBoard(board) {
    let score = 0;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const p = board[r][c];
        if (p === ".") continue;
        const centerBonus = (3.5 - Math.abs(c - 3.5)) * 2.5;
        const mainDiag = r === c ? 5 : 0;

        if (p === "w") {
          score += 100 + r * 5 + centerBonus;
          if (r === 0) score += 10; // orqa chiziq himoyasi
          if (r === 6) score += 12; // damkaga yaqin
        } else if (p === "W") {
          score += 340 + centerBonus * 1.5 + mainDiag;
        } else if (p === "b") {
          score -= 100 + (7 - r) * 5 + centerBonus;
          if (r === 7) score -= 10;
          if (r === 1) score -= 12;
        } else if (p === "B") {
          score -= 340 + centerBonus * 1.5 + mainDiag;
        }
      }
    }
    return score;
  }

  function alphaBeta(board, color, depth, alpha, beta, maxCaptureExt) {
    const gen = generateFullMoves(board, color);
    if (gen.moves.length === 0) {
      return color === "w" ? -100000 - depth : 100000 + depth;
    }
    if (depth <= 0 && (!gen.isCapture || maxCaptureExt <= 0)) {
      return evaluateBoard(board);
    }

    const nextExt = depth <= 0 && gen.isCapture ? maxCaptureExt - 1 : maxCaptureExt;
    const moves = gen.moves;

    // Urish ko'proq bo'lgan yurishlarni oldin ko'rish (tezkor alpha-beta kesish)
    if (moves.length > 1 && gen.isCapture) {
      moves.sort((a, b) => b.capturedCount - a.capturedCount);
    }

    if (color === "w") {
      let best = -Infinity;
      for (let i = 0; i < moves.length; i++) {
        const val = alphaBeta(moves[i].board, "b", depth - 1, alpha, beta, nextExt);
        if (val > best) best = val;
        if (val > alpha) alpha = val;
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (let i = 0; i < moves.length; i++) {
        const val = alphaBeta(moves[i].board, "w", depth - 1, alpha, beta, nextExt);
        if (val < best) best = val;
        if (val < beta) beta = val;
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  /**
   * Bot uchun eng yaxshi yurish yo'lini tanlaydi: [{r,c}, {r,c}, ...]
   * difficulty: 'easy' | 'medium' | 'hard'
   */
  function pickBotMove(state, difficulty) {
    if (state.winner) return null;
    const color = state.turn;

    // Agar zanjirli urish davom etayotgan bo'lsa
    if (state.chain) {
      const legal = getLegalSteps(state);
      if (legal.steps.length === 0) return null;
      return [legal.steps[0].from, legal.steps[0].to];
    }

    const gen = generateFullMoves(state.board, color);
    if (gen.moves.length === 0) return null;
    if (gen.moves.length === 1) return gen.moves[0].path;

    const depth = difficulty === "easy" ? 1 : difficulty === "hard" ? 4 : 3;
    const ext = difficulty === "easy" ? 0 : difficulty === "hard" ? 4 : 2;
    const noise = difficulty === "easy" ? 45 : difficulty === "medium" ? 8 : 0;

    const scored = gen.moves.map((mv) => {
      const raw = alphaBeta(mv.board, opposite(color), depth - 1, -Infinity, Infinity, ext);
      const jitter = noise > 0 ? (Math.random() - 0.5) * noise : 0;
      return { path: mv.path, score: raw + jitter };
    });

    if (color === "w") {
      scored.sort((a, b) => b.score - a.score);
    } else {
      scored.sort((a, b) => a.score - b.score);
    }

    // Qiyin rejimda teng yurishlardan tasodifiy bittasini tanlash (o'yin jonli bo'lishi uchun)
    const bestScore = scored[0].score;
    const top = scored.filter((s) => Math.abs(s.score - bestScore) <= (difficulty === "hard" ? 2 : 6));
    return top[Math.floor(Math.random() * top.length)].path;
  }

  root.ShashkaEngine = {
    SIZE,
    isDarkSquare,
    inBounds,
    isWhite,
    isBlack,
    isColor,
    isKing,
    opposite,
    coordToName,
    posKey,
    createGameState,
    cloneState,
    getLegalSteps,
    applyStep,
    countPieces,
    pickBotMove,
    generateFullMoves
  };
})(typeof window !== "undefined" ? window : globalThis);

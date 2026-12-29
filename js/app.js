/**
 * Shashka Telegram Mini App — Asosiy UI va o'yin boshqaruvchisi.
 */
(function () {
  "use strict";

  const Engine = window.ShashkaEngine;
  const Sound = window.SoundFX;
  const Ads = window.AdsgramManager;
  const Online = window.OnlineClient;
  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;

  const CROWN_SVG = `
    <svg class="crown-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M9 45L14 19L26 30L32 14L38 30L50 19L55 45H9Z"
        fill="url(#pieceCrownGold)" stroke="#7c4f0a" stroke-width="3" stroke-linejoin="round"/>
      <rect x="10" y="47" width="44" height="7" rx="3.5"
        fill="url(#pieceCrownGold)" stroke="#7c4f0a" stroke-width="2.5"/>
      <circle cx="14" cy="17" r="3.2" fill="#fff0b3" stroke="#7c4f0a" stroke-width="1.8"/>
      <circle cx="32" cy="12" r="3.6" fill="#fff0b3" stroke="#7c4f0a" stroke-width="1.8"/>
      <circle cx="50" cy="17" r="3.2" fill="#fff0b3" stroke="#7c4f0a" stroke-width="1.8"/>
      <defs>
        <linearGradient id="pieceCrownGold" x1="10" y1="12" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fff2b8"/>
          <stop offset="48%" stop-color="#e8b237"/>
          <stop offset="100%" stop-color="#b4750d"/>
        </linearGradient>
      </defs>
    </svg>`;

  const MODE_LABELS = {
    bot: "Bot bilan",
    local: "Ikki kishi",
    online: "Do'st bilan onlayn"
  };

  const DIFF_LABELS = {
    easy: "Oson",
    medium: "O'rta",
    hard: "Qiyin"
  };

  // DOM Elements
  const els = {
    board: document.getElementById("board"),
    boardToast: document.getElementById("boardToast"),
    turnText: document.getElementById("turnText"),
    turnDot: document.getElementById("turnDot"),
    topBar: document.getElementById("topPlayerBar"),
    bottomBar: document.getElementById("bottomPlayerBar"),
    topBadge: document.getElementById("topBadge"),
    bottomBadge: document.getElementById("bottomBadge"),
    topName: document.getElementById("topPlayerName"),
    bottomName: document.getElementById("bottomPlayerName"),
    topSub: document.getElementById("topPlayerSub"),
    bottomSub: document.getElementById("bottomPlayerSub"),
    topCount: document.getElementById("topCount"),
    bottomCount: document.getElementById("bottomCount"),
    topCaptured: document.getElementById("topCaptured"),
    bottomCaptured: document.getElementById("bottomCaptured"),
    btnSound: document.getElementById("btnSound"),
    iconSoundOn: document.getElementById("iconSoundOn"),
    iconSoundOff: document.getElementById("iconSoundOff"),
    modeBtns: [
      document.getElementById("btnModeBot"),
      document.getElementById("btnModeLocal"),
      document.getElementById("btnModeOnline")
    ],
    difficultyRow: document.getElementById("difficultyRow"),
    diffPills: Array.from(document.querySelectorAll(".diff-pill")),
    btnUndo: document.getElementById("btnUndo"),
    btnRestart: document.getElementById("btnRestart"),
    // Online modal
    onlineModal: document.getElementById("onlineModal"),
    btnCloseOnline: document.getElementById("btnCloseOnline"),
    tabCreate: document.getElementById("tabCreate"),
    tabJoin: document.getElementById("tabJoin"),
    paneCreate: document.getElementById("paneCreate"),
    paneJoin: document.getElementById("paneJoin"),
    btnCreateRoom: document.getElementById("btnCreateRoom"),
    createdCodeBox: document.getElementById("createdCodeBox"),
    createdCodeText: document.getElementById("createdCodeText"),
    btnCopyCode: document.getElementById("btnCopyCode"),
    btnShareInvite: document.getElementById("btnShareInvite"),
    onlineWaitText: document.getElementById("onlineWaitText"),
    joinCodeInput: document.getElementById("joinCodeInput"),
    btnJoinRoom: document.getElementById("btnJoinRoom"),
    onlineStatusDot: document.getElementById("onlineStatusDot"),
    onlineStatusText: document.getElementById("onlineStatusText"),
    // Result modal
    resultModal: document.getElementById("resultModal"),
    resultTitle: document.getElementById("resultTitle"),
    resultSubtitle: document.getElementById("resultSubtitle"),
    statMoves: document.getElementById("statMoves"),
    statWhiteLeft: document.getElementById("statWhiteLeft"),
    statBlackLeft: document.getElementById("statBlackLeft"),
    btnRematch: document.getElementById("btnRematch"),
    btnShareResult: document.getElementById("btnShareResult")
  };

  // App state
  let mode = "bot"; // 'bot' | 'local' | 'online'
  let botDiff = "medium";
  let gameState = Engine.createGameState();
  let history = []; // Undo stack (stores state snapshots before each full turn)
  let selected = null; // { r, c }
  let flipped = false; // true when online player plays Black
  let botBusy = false;
  let botTimer = null;
  let toastTimer = null;
  let myName = "Siz";
  let opponentName = "Bot (O'rta)";
  let onlineActive = false;

  // Telegram Mini App Init
  function initTelegram() {
    if (!tg) return;
    try {
      tg.ready();
      tg.expand();
      if (tg.setHeaderColor) tg.setHeaderColor("#0b1f17");
      if (tg.setBackgroundColor) tg.setBackgroundColor("#0b1f17");
      const user = tg.initDataUnsafe && tg.initDataUnsafe.user;
      if (user && user.first_name) {
        myName = user.first_name;
      }
    } catch (e) {}
  }

  function haptic(type) {
    if (!tg || !tg.HapticFeedback) return;
    try {
      if (type === "select") tg.HapticFeedback.selectionChanged();
      else if (type === "light") tg.HapticFeedback.impactOccurred("light");
      else if (type === "medium") tg.HapticFeedback.impactOccurred("medium");
      else if (type === "heavy") tg.HapticFeedback.impactOccurred("heavy");
      else if (type === "success") tg.HapticFeedback.notificationOccurred("success");
      else if (type === "error") tg.HapticFeedback.notificationOccurred("error");
    } catch (e) {}
  }

  function showToast(text, duration) {
    if (!els.boardToast) return;
    clearTimeout(toastTimer);
    els.boardToast.textContent = text;
    els.boardToast.classList.remove("hidden");
    if (duration !== 0) {
      toastTimer = setTimeout(() => {
        els.boardToast.classList.add("hidden");
      }, duration || 2000);
    }
  }

  function hideToast() {
    clearTimeout(toastTimer);
    els.boardToast.classList.add("hidden");
  }

  function updateSoundUI() {
    const on = Sound.isEnabled();
    els.iconSoundOn.classList.toggle("hidden", !on);
    els.iconSoundOff.classList.toggle("hidden", on);
  }

  function setActiveModeButton(targetMode) {
    els.modeBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === targetMode);
    });
    els.difficultyRow.classList.toggle("hidden", targetMode !== "bot");
  }

  function setOnlineStatus(state, text) {
    els.onlineStatusDot.className = "status-dot " + (state || "offline");
    els.onlineStatusText.textContent = text || "";
  }

  function resetGameState(newFlipped) {
    clearTimeout(botTimer);
    botBusy = false;
    gameState = Engine.createGameState();
    history = [];
    selected = null;
    flipped = !!newFlipped;
    els.resultModal.classList.add("hidden");
    hideToast();
    render();
  }

  // ===== Render Board & UI =====
  function render() {
    const counts = Engine.countPieces(gameState.board);
    const legal = Engine.getLegalSteps(gameState);
    const myColor = mode === "online" ? Online.getMyColor() : null;
    const canInteract =
      !gameState.winner &&
      !botBusy &&
      (mode === "local" ||
        (mode === "bot" && gameState.turn === "w") ||
        (mode === "online" && onlineActive && gameState.turn === myColor));

    // Turn indicator
    const isWhiteTurn = gameState.turn === "w";
    els.turnDot.className = "turn-dot " + (isWhiteTurn ? "white" : "black");
    if (gameState.winner) {
      els.turnText.textContent =
        gameState.winner === "draw"
          ? "Durang"
          : gameState.winner === "w"
          ? "Oqlar yutdi!"
          : "Qoralar yutdi!";
    } else if (botBusy) {
      els.turnText.textContent = "Bot o'ylamoqda...";
    } else if (mode === "online" && !onlineActive) {
      els.turnText.textContent = "Do'st kutilmoqda...";
    } else {
      els.turnText.textContent = isWhiteTurn ? "Oqlar yuradi" : "Qoralar yuradi";
    }

    // Player bars (respecting flipped board)
    const bottomColor = flipped ? "b" : "w";
    const topColor = flipped ? "w" : "b";

    els.bottomBadge.className = "piece-badge " + (bottomColor === "w" ? "white" : "black");
    els.topBadge.className = "piece-badge " + (topColor === "w" ? "white" : "black");

    els.bottomSub.textContent = bottomColor === "w" ? "Oqlar" : "Qoralar";
    els.topSub.textContent = topColor === "w" ? "Oqlar" : "Qoralar";

    if (mode === "bot") {
      els.bottomName.textContent = myName;
      els.topName.textContent = "Bot (" + DIFF_LABELS[botDiff] + ")";
    } else if (mode === "local") {
      els.bottomName.textContent = "1-o'yinchi";
      els.topName.textContent = "2-o'yinchi";
    } else {
      els.bottomName.textContent = myName;
      els.topName.textContent = onlineActive ? (opponentName || "Do'st") : "Do'st kutilmoqda";
    }

    els.bottomCount.textContent = bottomColor === "w" ? counts.wTotal : counts.bTotal;
    els.topCount.textContent = topColor === "w" ? counts.wTotal : counts.bTotal;
    els.bottomCaptured.textContent = "+" + (12 - (bottomColor === "w" ? counts.bTotal : counts.wTotal));
    els.topCaptured.textContent = "+" + (12 - (topColor === "w" ? counts.bTotal : counts.wTotal));

    els.bottomBar.classList.toggle("active", !gameState.winner && gameState.turn === bottomColor);
    els.topBar.classList.toggle("active", !gameState.winner && gameState.turn === topColor);

    // Undo button state
    els.btnUndo.disabled = mode === "online" || history.length === 0 || botBusy;

    // Selected targets map
    const targetMap = new Map();
    if (selected && canInteract) {
      for (let i = 0; i < legal.steps.length; i++) {
        const s = legal.steps[i];
        if (s.from.r === selected.r && s.from.c === selected.c) {
          targetMap.set(Engine.posKey(s.to.r, s.to.c), !!s.captured);
        }
      }
    }

    // Last move highlight
    const lastSet = new Set();
    if (gameState.lastMove) {
      lastSet.add(Engine.posKey(gameState.lastMove.from.r, gameState.lastMove.from.c));
      lastSet.add(Engine.posKey(gameState.lastMove.to.r, gameState.lastMove.to.c));
    }

    // Pending captured pieces during Turkish strike multi-jump
    const pendingCapSet = new Set();
    if (gameState.chain) {
      gameState.chain.captured.forEach((p) => pendingCapSet.add(Engine.posKey(p.r, p.c)));
    }

    // Build squares cleanly (strict 8x8 grid)
    const frag = document.createDocumentFragment();
    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flipped ? vr : 7 - vr;
        const c = flipped ? 7 - vc : vc;
        const key = Engine.posKey(r, c);
        const isDark = Engine.isDarkSquare(r, c);

        const sq = document.createElement("button");
        sq.type = "button";
        sq.className = "square " + (isDark ? "dark" : "light");
        sq.dataset.r = r;
        sq.dataset.c = c;
        sq.setAttribute("role", "gridcell");
        sq.setAttribute("aria-label", Engine.coordToName(r, c));

        if (lastSet.has(key)) sq.classList.add("last-move");
        if (selected && selected.r === r && selected.c === c) sq.classList.add("selected");

        // Highlight pieces that MUST capture
        if (
          canInteract &&
          legal.mustCapture &&
          legal.selectableKeys.has(key) &&
          !(selected && selected.r === r && selected.c === c)
        ) {
          sq.classList.add("hint-piece");
        }

        // Edge algebraic coordinates
        if (vc === 0) {
          const rankLbl = document.createElement("span");
          rankLbl.className = "coord-rank";
          rankLbl.textContent = String(r + 1);
          sq.appendChild(rankLbl);
        }
        if (vr === 7) {
          const fileLbl = document.createElement("span");
          fileLbl.className = "coord-file";
          fileLbl.textContent = String.fromCharCode(97 + c);
          sq.appendChild(fileLbl);
        }

        // Piece
        const p = gameState.board[r][c];
        if (p !== ".") {
          const pieceEl = document.createElement("div");
          const colorCls = Engine.isWhite(p) ? "white" : "black";
          const kingCls = Engine.isKing(p) ? " king" : "";
          const capCls = pendingCapSet.has(key) ? " captured-pending" : "";
          const popCls =
            gameState.lastMove && gameState.lastMove.to.r === r && gameState.lastMove.to.c === c
              ? " pop-in"
              : "";
          pieceEl.className = "piece " + colorCls + kingCls + capCls + popCls;
          if (Engine.isKing(p)) {
            pieceEl.innerHTML = CROWN_SVG;
          }
          sq.appendChild(pieceEl);
        }

        // Move target indicator
        if (targetMap.has(key)) {
          const dot = document.createElement("span");
          dot.className = "move-dot" + (targetMap.get(key) ? " capture" : "");
          sq.appendChild(dot);
        }

        frag.appendChild(sq);
      }
    }

    els.board.innerHTML = "";
    els.board.appendChild(frag);
  }

  // ===== Interaction =====
  els.board.addEventListener("click", (e) => {
    const sq = e.target.closest(".square");
    if (!sq) return;
    const r = Number(sq.dataset.r);
    const c = Number(sq.dataset.c);
    handleSquareClick(r, c);
  });

  function handleSquareClick(r, c) {
    if (gameState.winner || botBusy) return;
    if (mode === "bot" && gameState.turn !== "w") return;
    if (mode === "online") {
      if (!onlineActive || gameState.turn !== Online.getMyColor()) return;
    }

    const legal = Engine.getLegalSteps(gameState);
    const key = Engine.posKey(r, c);

    // If a piece is already selected, try making a move to (r, c)
    if (selected) {
      const candidate = legal.steps.find(
        (s) => s.from.r === selected.r && s.from.c === selected.c && s.to.r === r && s.to.c === c
      );
      if (candidate) {
        executePlayerStep(selected, { r, c });
        return;
      }
    }

    // If in a chain capture, only the chaining piece may stay selected
    if (gameState.chain) {
      selected = { r: gameState.chain.r, c: gameState.chain.c };
      showToast("Yana urish majburiy!", 1500);
      render();
      return;
    }

    // Select a movable piece
    if (legal.selectableKeys.has(key)) {
      selected = { r, c };
      Sound.select();
      haptic("select");
      render();
    } else if (Engine.isColor(gameState.board[r][c], gameState.turn) && legal.mustCapture) {
      Sound.tap();
      haptic("error");
      showToast("Urish majburiy! Yaltiragan donani tanlang", 1800);
    } else {
      selected = null;
      render();
    }
  }

  function executePlayerStep(from, to) {
    // Save snapshot BEFORE first step of a turn (for Undo)
    if (!gameState.chain && mode !== "online") {
      history.push(Engine.cloneState(gameState));
      if (history.length > 60) history.shift();
    }

    const res = Engine.applyStep(gameState, from, to);
    if (!res) return;

    gameState = res.state;

    if (mode === "online") {
      Online.sendStep(from, to);
    }

    if (res.promoted) {
      Sound.promote();
      haptic("heavy");
      showToast("Damka!", 1400);
    } else if (res.captured) {
      Sound.capture();
      haptic("medium");
    } else {
      Sound.move();
      haptic("light");
    }

    if (!res.turnEnded && gameState.chain) {
      selected = { r: gameState.chain.r, c: gameState.chain.c };
      showToast("Yana urish majburiy!", 1400);
      render();
      return;
    }

    selected = null;
    render();

    if (gameState.winner) {
      showGameOver();
      return;
    }

    if (mode === "bot" && gameState.turn === "b") {
      scheduleBotTurn();
    }
  }

  function scheduleBotTurn() {
    botBusy = true;
    render();
    botTimer = setTimeout(() => {
      const path = Engine.pickBotMove(gameState, botDiff);
      if (!path || path.length < 2) {
        botBusy = false;
        render();
        return;
      }
      playBotPath(path, 0);
    }, 380);
  }

  function playBotPath(path, idx) {
    if (idx >= path.length - 1 || gameState.winner) {
      botBusy = false;
      render();
      if (gameState.winner) showGameOver();
      return;
    }

    const res = Engine.applyStep(gameState, path[idx], path[idx + 1]);
    if (!res) {
      botBusy = false;
      render();
      return;
    }
    gameState = res.state;

    if (res.promoted) {
      Sound.promote();
      haptic("medium");
    } else if (res.captured) {
      Sound.capture();
      haptic("light");
    } else {
      Sound.move();
    }

    render();

    if (idx + 1 < path.length - 1) {
      botTimer = setTimeout(() => playBotPath(path, idx + 1), 320);
    } else {
      botBusy = false;
      render();
      if (gameState.winner) showGameOver();
    }
  }

  // ===== Game Over Modal =====
  function showGameOver() {
    const counts = Engine.countPieces(gameState.board);
    els.statMoves.textContent = String(gameState.moveCount);
    els.statWhiteLeft.textContent = String(counts.wTotal);
    els.statBlackLeft.textContent = String(counts.bTotal);

    const w = gameState.winner;
    if (w === "draw") {
      els.resultTitle.textContent = "Durang!";
      els.resultSubtitle.textContent =
        gameState.winReason === "draw_repetition"
          ? "Pozitsiya 3 marta takrorlandi"
          : "30 yurish urishsiz o'tdi";
      Sound.tap();
    } else if (w === "w") {
      els.resultTitle.textContent = mode === "bot" ? "Tabriklaymiz, yutdingiz!" : "Oqlar g'alaba qozondi!";
      els.resultSubtitle.textContent =
        gameState.winReason === "no_pieces"
          ? "Qora donalar qolmadi"
          : "Qoralarda yurish qolmadi";
      if (mode === "online" && Online.getMyColor() === "b") Sound.lose();
      else {
        Sound.win();
        haptic("success");
      }
    } else {
      els.resultTitle.textContent = mode === "bot" ? "Bot g'alaba qozondi" : "Qoralar g'alaba qozondi!";
      els.resultSubtitle.textContent =
        gameState.winReason === "no_pieces"
          ? "Oq donalar qolmadi"
          : "Oqlarda yurish qolmadi";
      if (mode === "bot" || (mode === "online" && Online.getMyColor() === "w")) Sound.lose();
      else {
        Sound.win();
        haptic("success");
      }
    }

    setTimeout(() => {
      els.resultModal.classList.remove("hidden");
    }, 360);
  }

  // ===== Mode Switching with AdsGram Interstitial Ad =====
  async function handleModeButtonClick(btn) {
    const targetMode = btn.dataset.mode;
    if (!targetMode) return;

    Sound.tap();
    haptic("light");

    // Disable buttons while ad plays
    els.modeBtns.forEach((b) => b.classList.add("loading"));
    try {
      await Ads.showModeAd(MODE_LABELS[targetMode] || targetMode);
    } finally {
      els.modeBtns.forEach((b) => b.classList.remove("loading"));
    }

    if (targetMode === "bot") {
      if (onlineActive) {
        Online.leave();
        onlineActive = false;
      }
      mode = "bot";
      setActiveModeButton("bot");
      resetGameState(false);
      showToast("Bot bilan o'yin boshlandi", 1500);
    } else if (targetMode === "local") {
      if (onlineActive) {
        Online.leave();
        onlineActive = false;
      }
      mode = "local";
      setActiveModeButton("local");
      resetGameState(false);
      showToast("Ikki kishilik o'yin", 1500);
    } else if (targetMode === "online") {
      mode = "online";
      setActiveModeButton("online");
      openOnlineModal();
    }
  }

  els.modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => handleModeButtonClick(btn));
  });

  // Bot Difficulty
  els.diffPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      botDiff = pill.dataset.diff;
      els.diffPills.forEach((p) => p.classList.toggle("active", p === pill));
      Sound.tap();
      haptic("select");
      if (mode === "bot") {
        resetGameState(false);
        showToast("Bot darajasi: " + DIFF_LABELS[botDiff], 1400);
      }
    });
  });

  // Undo (with AdsGram Rewarded Ad)
  let undoBusy = false;
  function performUndo() {
    gameState = history.pop();
    selected = null;
    els.resultModal.classList.add("hidden");
    render();
    showToast("Yurish qaytarildi", 1400);
  }

  els.btnUndo.addEventListener("click", async () => {
    if (mode === "online" || history.length === 0 || botBusy || undoBusy) return;
    Sound.tap();
    haptic("light");

    const adCfg = (window.APP_CONFIG && window.APP_CONFIG.adsgram) || {};
    const allowFallback = Boolean(adCfg.allowUndoWhenAdUnavailable);

    undoBusy = true;
    els.btnUndo.classList.add("loading");
    try {
      const res = await Ads.showRewardedAd();
      if (res && res.rewarded) {
        performUndo();
        return;
      }

      const reason = (res && res.reason) || "error";
      if (reason === "skipped") {
        showToast("Reklamani oxirigacha ko'ring", 2200);
      } else if (reason === "busy") {
        return;
      } else if (allowFallback) {
        performUndo();
      } else if (reason === "missing_block_id") {
        showToast("js/config.js ga Rewarded block ID yozing", 2800);
      } else if (reason === "invalid_block_id") {
        showToast("rewardBlockId faqat raqam bo'lishi kerak", 2800);
      } else if (reason === "banner_not_found") {
        showToast("Hozircha reklama topilmadi, birozdan keyin urining", 2400);
      } else if (reason === "non_stop") {
        showToast("Biroz kutib qayta urinib ko'ring", 2200);
      } else if (reason === "too_long_session") {
        showToast("Ilovani qayta ochib ko'ring", 2400);
      } else if (reason === "not_telegram") {
        showToast("Reklama faqat Telegram ichida ishlaydi", 2400);
      } else if (reason === "sdk_missing") {
        showToast("Reklama yuklanmadi (internetni tekshiring)", 2400);
      } else {
        showToast("Reklama chiqmadi, qayta urinib ko'ring", 2200);
      }
    } finally {
      undoBusy = false;
      els.btnUndo.classList.remove("loading");
    }
  });

  // Restart
  els.btnRestart.addEventListener("click", () => {
    Sound.tap();
    haptic("light");
    if (mode === "online" && onlineActive) {
      Online.sendRestart();
      showToast("Yangi o'yin so'raldi...", 1400);
      return;
    }
    resetGameState(false);
  });

  // Sound toggle
  els.btnSound.addEventListener("click", () => {
    Sound.toggle();
    updateSoundUI();
    haptic("select");
  });

  // Result modal actions (Yana o'ynash -> AdsGram Interstitial reklama)
  let rematchBusy = false;
  els.btnRematch.addEventListener("click", async () => {
    if (rematchBusy) return;
    Sound.tap();
    haptic("light");

    rematchBusy = true;
    els.btnRematch.disabled = true;
    els.btnRematch.style.opacity = "0.7";
    try {
      await Ads.showModeAd("Yana o'ynash");
    } finally {
      rematchBusy = false;
      els.btnRematch.disabled = false;
      els.btnRematch.style.opacity = "";
    }

    if (mode === "online" && onlineActive) {
      Online.sendRestart();
      els.resultModal.classList.add("hidden");
      return;
    }
    resetGameState(false);
  });

  els.btnShareResult.addEventListener("click", () => {
    const botCfg = (window.APP_CONFIG && window.APP_CONFIG.telegram) || {};
    const text =
      gameState.winner === "draw"
        ? "Shashka o'yinida durang o'ynadim! Men bilan o'ynab ko'ring:"
        : "Shashka o'yinida " + gameState.moveCount + " yurishda g'alaba qozondim! Keling o'ynaymiz:";
    const link = botCfg.botUsername
      ? "https://t.me/" + botCfg.botUsername + (botCfg.appShortName ? "/" + botCfg.appShortName : "")
      : location.href;
    shareViaTelegram(text, link);
  });

  function shareViaTelegram(text, url) {
    const shareUrl =
      "https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent(text);
    if (tg && tg.openTelegramLink) {
      tg.openTelegramLink(shareUrl);
    } else {
      window.open(shareUrl, "_blank", "noopener");
    }
  }

  // ===== Online Modal & WebSocket Events =====
  function openOnlineModal() {
    els.onlineModal.classList.remove("hidden");
    render();
  }

  function closeOnlineModal() {
    els.onlineModal.classList.add("hidden");
  }

  els.btnCloseOnline.addEventListener("click", closeOnlineModal);
  els.onlineModal.addEventListener("click", (e) => {
    if (e.target === els.onlineModal) closeOnlineModal();
  });

  els.tabCreate.addEventListener("click", () => {
    els.tabCreate.classList.add("active");
    els.tabJoin.classList.remove("active");
    els.paneCreate.classList.remove("hidden");
    els.paneJoin.classList.add("hidden");
  });

  els.tabJoin.addEventListener("click", () => {
    els.tabJoin.classList.add("active");
    els.tabCreate.classList.remove("active");
    els.paneJoin.classList.remove("hidden");
    els.paneCreate.classList.add("hidden");
  });

  els.btnCreateRoom.addEventListener("click", async () => {
    Sound.tap();
    try {
      await Online.createRoom(myName);
    } catch (err) {
      setOnlineStatus("error", "Onlayn server ishlamayapti. server.js ni ishga tushiring.");
    }
  });

  els.btnJoinRoom.addEventListener("click", async () => {
    const code = els.joinCodeInput.value.trim().toUpperCase();
    if (code.length < 4) {
      setOnlineStatus("error", "Xona kodini to'liq kiriting.");
      return;
    }
    Sound.tap();
    try {
      await Online.joinRoom(code, myName);
    } catch (err) {
      setOnlineStatus("error", "Onlayn server ishlamayapti. server.js ni ishga tushiring.");
    }
  });

  els.btnCopyCode.addEventListener("click", () => {
    const code = els.createdCodeText.textContent.trim();
    if (!code || code === "------") return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    els.btnCopyCode.textContent = "Nusxalandi ✓";
    setTimeout(() => (els.btnCopyCode.textContent = "Nusxa olish"), 1500);
  });

  els.btnShareInvite.addEventListener("click", () => {
    const code = els.createdCodeText.textContent.trim();
    const botCfg = (window.APP_CONFIG && window.APP_CONFIG.telegram) || {};
    const inviteUrl =
      botCfg.botUsername && !botCfg.botUsername.includes("YOUR_")
        ? "https://t.me/" +
          botCfg.botUsername +
          "/" +
          (botCfg.appShortName || "shashka") +
          "?startapp=room_" +
          code
        : location.href.split("?")[0] + "?room=" + code;
    shareViaTelegram("Shashka o'ynaymizmi? Xona kodi: " + code, inviteUrl);
  });

  Online.setHandlers({
    status(info) {
      setOnlineStatus(info.state, info.text);
    },
    room_created(msg) {
      mode = "online";
      setActiveModeButton("online");
      opponentName = "Do'st";
      els.createdCodeText.textContent = msg.code;
      els.createdCodeBox.classList.remove("hidden");
      els.btnCreateRoom.classList.add("hidden");
      els.onlineWaitText.textContent = "Do'stingiz kutilmoqda...";
      setOnlineStatus("online", "Xona ochildi: " + msg.code);
      onlineActive = false;
      resetGameState(false);
    },
    room_joined(msg) {
      mode = "online";
      setActiveModeButton("online");
      opponentName = msg.opponentName || "Do'st";
      onlineActive = true;
      closeOnlineModal();
      resetGameState(msg.color === "b");
      showToast("O'yin boshlandi! Siz: " + (msg.color === "w" ? "Oqlar" : "Qoralar"), 2200);
    },
    game_start(msg) {
      opponentName = msg.opponentName || "Do'st";
      onlineActive = true;
      closeOnlineModal();
      resetGameState(Online.getMyColor() === "b");
      Sound.win();
      showToast(opponentName + " qo'shildi! O'yin boshlandi", 2200);
    },
    opponent_step(msg) {
      const res = Engine.applyStep(gameState, msg.from, msg.to);
      if (!res) return;
      gameState = res.state;
      if (res.promoted) Sound.promote();
      else if (res.captured) Sound.capture();
      else Sound.move();
      haptic("light");
      render();
      if (gameState.winner) showGameOver();
    },
    room_restarted() {
      resetGameState(Online.getMyColor() === "b");
      showToast("Yangi o'yin boshlandi!", 1500);
    },
    opponent_left() {
      onlineActive = false;
      showToast("Raqib o'yindan chiqdi", 3000);
      render();
    },
    error_msg(msg) {
      setOnlineStatus("error", msg.message || "Xatolik yuz berdi");
      haptic("error");
    }
  });

  // Check Telegram deep-link start_param (?startapp=room_XXXXXX or ?room=XXXXXX)
  function checkDeepLink() {
    let room = "";
    const startParam = tg && tg.initDataUnsafe ? tg.initDataUnsafe.start_param : "";
    if (startParam && startParam.startsWith("room_")) {
      room = startParam.slice(5).toUpperCase();
    } else {
      const params = new URLSearchParams(location.search);
      if (params.get("room")) room = params.get("room").toUpperCase();
    }
    if (room) {
      mode = "online";
      setActiveModeButton("online");
      els.tabJoin.click();
      els.joinCodeInput.value = room;
      openOnlineModal();
    }
  }

  // Bootstrap
  initTelegram();
  updateSoundUI();
  Ads.init();
  setActiveModeButton("bot");
  render();
  checkDeepLink();
})();

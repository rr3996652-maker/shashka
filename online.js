/**
 * WebSocket orqali "Do'st bilan onlayn" mijozi.
 */
window.OnlineClient = (function () {
  let ws = null;
  let roomCode = null;
  let myColor = null; // 'w' | 'b'
  let handlers = {};

  function resolveWsUrl() {
    const cfgUrl = (window.APP_CONFIG && window.APP_CONFIG.online && window.APP_CONFIG.online.wsUrl) || "";
    if (cfgUrl.trim()) return cfgUrl.trim();
    if (location.protocol === "http:" || location.protocol === "https:") {
      const proto = location.protocol === "https:" ? "wss:" : "ws:";
      return proto + "//" + location.host;
    }
    return "";
  }

  function emit(type, payload) {
    if (typeof handlers[type] === "function") {
      handlers[type](payload);
    }
  }

  function connect() {
    return new Promise((resolve, reject) => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        resolve();
        return;
      }
      const url = resolveWsUrl();
      if (!url) {
        reject(new Error("WebSocket server manzili sozlanmagan."));
        return;
      }

      emit("status", { state: "offline", text: "Serverga ulanilmoqda..." });
      let settled = false;

      try {
        ws = new WebSocket(url);
      } catch (err) {
        emit("status", { state: "error", text: "Serverga ulanib bo'lmadi." });
        reject(err);
        return;
      }

      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { ws.close(); } catch (e) {}
          emit("status", { state: "error", text: "Server javob bermadi." });
          reject(new Error("Timeout"));
        }
      }, 6000);

      ws.onopen = () => {
        clearTimeout(timeout);
        if (!settled) {
          settled = true;
          emit("status", { state: "online", text: "Serverga ulangan" });
          resolve();
        }
      };

      ws.onmessage = (event) => {
        let msg = null;
        try {
          msg = JSON.parse(event.data);
        } catch (e) {
          return;
        }
        if (msg.type === "room_created") {
          roomCode = msg.code;
          myColor = msg.color;
        } else if (msg.type === "room_joined") {
          roomCode = msg.code;
          myColor = msg.color;
        }
        emit(msg.type, msg);
      };

      ws.onclose = () => {
        clearTimeout(timeout);
        if (!settled) {
          settled = true;
          reject(new Error("Ulanish yopildi"));
        }
        emit("status", { state: "offline", text: "Serverdan uzildi" });
        emit("disconnected", {});
      };

      ws.onerror = () => {
        emit("status", { state: "error", text: "Onlayn server topilmadi" });
      };
    });
  }

  function send(payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  return {
    setHandlers(map) {
      handlers = map || {};
    },
    async createRoom(playerName) {
      await connect();
      send({ type: "create_room", name: playerName || "O'yinchi" });
    },
    async joinRoom(code, playerName) {
      await connect();
      send({ type: "join_room", code: String(code || "").toUpperCase().trim(), name: playerName || "O'yinchi" });
    },
    sendStep(from, to) {
      return send({ type: "move_step", code: roomCode, from, to });
    },
    sendRestart() {
      return send({ type: "restart_room", code: roomCode });
    },
    leave() {
      if (ws && ws.readyState === WebSocket.OPEN && roomCode) {
        send({ type: "leave_room", code: roomCode });
      }
      roomCode = null;
      myColor = null;
      if (ws) {
        try { ws.close(); } catch (e) {}
        ws = null;
      }
    },
    getRoomCode: () => roomCode,
    getMyColor: () => myColor,
    isConnected: () => !!(ws && ws.readyState === WebSocket.OPEN)
  };
})();

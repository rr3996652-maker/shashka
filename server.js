/**
 * Shashka Telegram Mini App uchun yengil HTTP + WebSocket server.
 * Ham statik fayllarni (index.html, css, js) beradi,
 * ham "Do'st bilan onlayn" xonalarini real-time boshqaradi.
 *
 * Ishga tushirish:
 *   npm install
 *   npm start
 */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

const server = http.createServer((req, res) => {
  const cleanPath = (req.url || "/").split("?")[0];
  if (cleanPath === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    return;
  }
  let filePath = path.join(ROOT, cleanPath === "/" ? "index.html" : cleanPath);

  if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      filePath = path.join(ROOT, "index.html");
    }
    const ext = path.extname(filePath).toLowerCase();
    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      res.end(data);
    });
  });
});

// ===== Online Rooms =====
const wss = new WebSocketServer({ server });
const rooms = new Map(); // code -> { players: [{ ws, name, color }] }

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? makeCode() : code;
}

function sendJson(ws, data) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(data));
  }
}

function removeFromRoom(ws) {
  for (const [code, room] of rooms.entries()) {
    const idx = room.players.findIndex((p) => p.ws === ws);
    if (idx !== -1) {
      room.players.splice(idx, 1);
      if (room.players.length === 0) {
        rooms.delete(code);
      } else {
        sendJson(room.players[0].ws, { type: "opponent_left" });
      }
    }
  }
}

wss.on("connection", (ws) => {
  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch (e) {
      return;
    }

    if (msg.type === "create_room") {
      removeFromRoom(ws);
      const code = makeCode();
      const name = String(msg.name || "O'yinchi").slice(0, 24);
      rooms.set(code, { players: [{ ws, name, color: "w" }] });
      sendJson(ws, { type: "room_created", code, color: "w" });
      return;
    }

    if (msg.type === "join_room") {
      const code = String(msg.code || "").toUpperCase().trim();
      const room = rooms.get(code);
      if (!room) {
        sendJson(ws, { type: "error_msg", message: "Bunday xona topilmadi." });
        return;
      }
      if (room.players.length >= 2) {
        sendJson(ws, { type: "error_msg", message: "Bu xona allaqachon to'lgan." });
        return;
      }
      removeFromRoom(ws);
      const host = room.players[0];
      const guestName = String(msg.name || "Do'st").slice(0, 24);
      room.players.push({ ws, name: guestName, color: "b" });

      sendJson(ws, {
        type: "room_joined",
        code,
        color: "b",
        opponentName: host.name
      });
      sendJson(host.ws, {
        type: "game_start",
        code,
        opponentName: guestName
      });
      return;
    }

    if (msg.type === "move_step") {
      const room = rooms.get(msg.code);
      if (!room) return;
      const other = room.players.find((p) => p.ws !== ws);
      if (other) {
        sendJson(other.ws, {
          type: "opponent_step",
          from: msg.from,
          to: msg.to
        });
      }
      return;
    }

    if (msg.type === "restart_room") {
      const room = rooms.get(msg.code);
      if (!room) return;
      room.players.forEach((p) => sendJson(p.ws, { type: "room_restarted" }));
      return;
    }

    if (msg.type === "leave_room") {
      removeFromRoom(ws);
    }
  });

  ws.on("close", () => removeFromRoom(ws));
});

server.listen(PORT, () => {
  console.log("Shashka Telegram Mini App server ishlayapti: http://localhost:" + PORT);
});

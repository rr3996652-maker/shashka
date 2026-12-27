const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.get("/", (req, res) => {
  res.send("Shashka Multiplayer Server ishlamoqda!");
});

const rooms = new Map();

function generateRoomCode() {
  let code;
  do {
    code = String(Math.floor(10000 + Math.random() * 90000));
  } while (rooms.has(code));
  return code;
}

wss.on("connection", (ws) => {
  ws.on("message", (raw) => {
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }

    if (data.type === "create") {
      const code = generateRoomCode();
      rooms.set(code, [ws]);
      ws.roomCode = code;
      ws.send(JSON.stringify({ type: "created", room: code }));
    } else if (data.type === "join") {
      const code = (data.room || "").toUpperCase();
      const players = rooms.get(code);
      if (players && players.length === 1) {
        players.push(ws);
        ws.roomCode = code;
        players[0].send(JSON.stringify({ type: "joined", room: code, color: "white" }));
        players[1].send(JSON.stringify({ type: "joined", room: code, color: "black" }));
      } else {
        ws.send(JSON.stringify({ type: "error", message: "Xona topilmadi yoki to'lgan" }));
      }
    } else if (data.type === "move") {
      const players = rooms.get(data.room);
      if (!players) return;
      for (const client of players) {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({ type: "move", move: data.move }));
        }
      }
    }
  });

  ws.on("close", () => {
    if (ws.roomCode && rooms.has(ws.roomCode)) {
      rooms.delete(ws.roomCode);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Shashka server ${PORT}-portda ishga tushdi`);
});

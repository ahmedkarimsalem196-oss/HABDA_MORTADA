const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));

const WIN = 10;
const data = require("./habda-questions");

const clean = (t) => String(t || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, "");
const shuffle = (arr) => arr.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

const rooms = {};

function advance(room) {
  room.current++;
  if (room.current >= room.questions.length) {
    room.questions = shuffle(data);
    room.current = 0;
  }
}

function makeCode() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code;
  do {
    code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
  } while (rooms[code]);
  return code;
}

function currentText(room) {
  const q = room.questions[room.current];
  const lines = [q[0]];
  if (room.hintLevel >= 1) lines.push("تلميح: " + q[1]);
  if (room.hintLevel >= 2) lines.push("تلميح: " + q[2]);
  return lines.join("\n");
}

function startQuestion(code) {
  const room = rooms[code];
  if (!room) return;
  clearTimeout(room.timer);
  room.hintLevel = 0;
  room.locked = false;
  io.to(code).emit("question", currentText(room));
  nextHint(code);
}

function endQuestion(code, who) {
  const room = rooms[code];
  if (!room) return;
  room.locked = true;
  clearTimeout(room.timer);
  io.to(code).emit("result", {
    name: who || "",
    correct: false,
    timeout: true,
    answer: room.questions[room.current][3].split(",")[0],
    scores: room.scores,
  });
  advance(room);
  setTimeout(() => startQuestion(code), 3000);
}

function nextHint(code) {
  const room = rooms[code];
  if (!room) return;
  room.timer = setTimeout(() => {
    if (room.locked) return;
    room.hintLevel++;
    io.to(code).emit("question", currentText(room));
    if (room.hintLevel < 2) {
      nextHint(code);
    } else {
      room.timer = setTimeout(() => {
        if (room.locked) return;
        endQuestion(code, "محدش");
      }, 20000);
    }
  }, 20000);
}

function joinRoom(socket, code, name) {
  const room = rooms[code];
  if (!room) return socket.emit("join_error", "الكود ده مش موجود");
  const names = Object.values(room.players);
  if (names.length >= 4 && !names.includes(name)) return socket.emit("join_error", "الروم مليانة (4 لاعبين)");
  socket.join(code);
  socket.roomCode = code;
  socket.playerName = name;
  room.players[socket.id] = name;
  room.scores[name] = room.scores[name] || 0;
  socket.emit("joined", code);
  io.to(code).emit("scores", room.scores);
  socket.emit("question", currentText(room));
  if (!room.started) {
    room.started = true;
    startQuestion(code);
  }
}

io.on("connection", (socket) => {
  socket.on("create_room", (name) => {
    const code = makeCode();
    rooms[code] = { questions: shuffle(data), current: 0, locked: false, hintLevel: 0, timer: null, started: false, players: {}, scores: {} };
    joinRoom(socket, code, name);
  });

  socket.on("join_room", ({ code, name }) => {
    joinRoom(socket, String(code || "").toUpperCase().trim(), name);
  });

  socket.on("buzz", (answer) => {
    const code = socket.roomCode;
    const room = rooms[code];
    if (!room || room.locked) return;
    room.locked = true;
    clearTimeout(room.timer);
    const correct = room.questions[room.current][3].split(",").some((a) => clean(a) === clean(answer));
    if (correct) room.scores[socket.playerName]++;
    io.to(code).emit("result", { name: socket.playerName, correct, scores: room.scores });

    if (correct && room.scores[socket.playerName] >= WIN) {
      const finalScores = { ...room.scores };
      io.to(code).emit("winner", { name: socket.playerName, scores: finalScores });
      for (const n in room.scores) room.scores[n] = 0;
      advance(room);
      setTimeout(() => {
        io.to(code).emit("scores", room.scores);
        startQuestion(code);
      }, 8000);
      return;
    }

    setTimeout(() => {
      if (correct) {
        advance(room);
        startQuestion(code);
      } else {
        room.locked = false;
        io.to(code).emit("question", currentText(room));
        nextHint(code);
      }
    }, 2000);
  });

  socket.on("giveup", () => {
    const code = socket.roomCode;
    const room = rooms[code];
    if (!room || room.locked) return;
    endQuestion(code, "");
  });

  socket.on("disconnect", () => {
    const code = socket.roomCode;
    const room = rooms[code];
    if (!room) return;
    delete room.players[socket.id];
    if (Object.keys(room.players).length === 0) {
      clearTimeout(room.timer);
      delete rooms[code];
    }
  });
});

require("./auction")(io);
require("./millionaire")(io);
require("./info")(io);

server.listen(process.env.PORT || 3000);
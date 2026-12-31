const Q = require("./millionaire-questions");

const LADDER = [10, 20, 30, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 50000, 100000, 1000000];
const LEVELS = ["easy", "easy", "easy", "easy", "easy", "mid", "mid", "mid", "mid", "hard", "hard", "hard", "hard", "max"];

const shuffle = (arr) => arr.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

module.exports = (io) => {
  const rooms = {};

  function makeCode() {
    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    let code;
    do {
      code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
    } while (rooms[code]);
    return code;
  }

  function pick(room, level) {
    if (!room.decks[level] || room.decks[level].length === 0) {
      room.decks[level] = shuffle(Q[level] || []);
    }
    return room.decks[level].pop();
  }

  function sendQuestion(code) {
    const room = rooms[code];
    if (!room) return;
    const level = LEVELS[room.step];
    const q = pick(room, level);
    room.q = q;
    room.locked = false;
    io.to(code).emit("ml_state", {
      step: room.step,
      ladder: LADDER,
      text: q.t,
      options: q.o,
      players: Object.values(room.players),
    });
  }

  io.on("connection", (socket) => {
    function join(code, name) {
      const room = rooms[code];
      if (!room) return socket.emit("ml_error", "الكود ده مش موجود");
      if (Object.keys(room.players).length >= 4) return socket.emit("ml_error", "الروم مليانة (4 لاعبين)");
      socket.join(code);
      socket.mlRoom = code;
      room.players[socket.id] = name;
      socket.emit("ml_joined", code);
      if (!room.started) {
        room.started = true;
        sendQuestion(code);
      } else {
        io.to(code).emit("ml_players", Object.values(room.players));
        socket.emit("ml_state", {
          step: room.step,
          ladder: LADDER,
          text: room.q.t,
          options: room.q.o,
          players: Object.values(room.players),
        });
      }
    }

    socket.on("ml_create", (name) => {
      const code = makeCode();
      rooms[code] = { step: 0, decks: {}, q: null, locked: false, started: false, players: {} };
      join(code, name);
    });

    socket.on("ml_join", ({ code, name }) => {
      join(String(code || "").toUpperCase().trim(), name);
    });

    socket.on("ml_answer", (index) => {
      const code = socket.mlRoom;
      const room = rooms[code];
      if (!room || room.locked) return;
      room.locked = true;
      const correct = Number(index) === room.q.a;
      const who = room.players[socket.id];
      io.to(code).emit("ml_result", { who, correct, picked: Number(index), right: room.q.a, step: room.step });

      setTimeout(() => {
        if (correct) {
          if (room.step >= LADDER.length - 1) {
            io.to(code).emit("ml_win", { amount: LADDER[room.step] });
            room.step = 0;
            setTimeout(() => sendQuestion(code), 6000);
          } else {
            room.step++;
            sendQuestion(code);
          }
        } else {
          io.to(code).emit("ml_lose", { reached: room.step > 0 ? LADDER[room.step - 1] : 0 });
          room.step = 0;
          setTimeout(() => sendQuestion(code), 5000);
        }
      }, 3000);
    });

    socket.on("disconnect", () => {
      const code = socket.mlRoom;
      const room = rooms[code];
      if (!room) return;
      delete room.players[socket.id];
      if (Object.keys(room.players).length === 0) delete rooms[code];
      else io.to(code).emit("ml_players", Object.values(room.players));
    });
  });
};
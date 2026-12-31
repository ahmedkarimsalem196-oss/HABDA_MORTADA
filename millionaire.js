const Q = require("./millionaire-questions");

const LEVELS = [
  ["easy", 5],
  ["mid", 4],
  ["hard", 4],
  ["max", 1],
];
const LADDER = [10, 20, 30, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 50000, 100000, 1000000];

const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);

module.exports = (io) => {
  const rooms = {};

  function makeCode() {
    const L = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    let c;
    do {
      c = Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join("");
    } while (rooms[c]);
    return c;
  }

  function pick(room, level) {
    if (!room.decks[level] || room.decks[level].length === 0) {
      room.decks[level] = shuffle(Q[level] || []);
    }
    return room.decks[level].pop();
  }

  function buildRun(room) {
    room.run = [];
    LEVELS.forEach(([lvl, n]) => {
      for (let i = 0; i < n; i++) room.run.push(pick(room, lvl));
    });
    room.step = 0;
    room.locked = false;
  }

  function send(code) {
    const room = rooms[code];
    const q = room.run[room.step];
    io.to(code).emit("ml_state", {
      question: q.t,
      options: q.o,
      step: room.step,
      ladder: LADDER,
      players: Object.values(room.players),
    });
  }

  function join(socket, code, name) {
    const room = rooms[code];
    if (!room) return socket.emit("ml_error", "الكود ده مش موجود");
    if (Object.keys(room.players).length >= 4) return socket.emit("ml_error", "الروم مليانة");
    socket.join(code);
    socket.mlRoom = code;
    room.players[socket.id] = name;
    socket.emit("ml_joined", code);
    send(code);
  }

  io.on("connection", (socket) => {
    socket.on("ml_create", (name) => {
      const code = makeCode();
      rooms[code] = { players: {}, decks: {}, run: [], step: 0, locked: false };
      buildRun(rooms[code]);
      join(socket, code, name);
    });

    socket.on("ml_join", ({ code, name }) => {
      join(socket, String(code || "").toUpperCase().trim(), name);
    });

    socket.on("ml_answer", (idx) => {
      const code = socket.mlRoom;
      const room = rooms[code];
      if (!room || room.locked) return;
      room.locked = true;
      const q = room.run[room.step];
      const correct = Number(idx) === q.a;
      const who = room.players[socket.id];
      io.to(code).emit("ml_result", { correct, who, chosen: Number(idx), right: q.a, step: room.step });

      setTimeout(() => {
        if (correct) {
          if (room.step >= room.run.length - 1) {
            io.to(code).emit("ml_over", { win: true, prize: LADDER[room.step] });
            buildRun(room);
          } else {
            room.step++;
            room.locked = false;
          }
        } else {
          io.to(code).emit("ml_over", { win: false, prize: 0 });
          buildRun(room);
        }
        send(code);
      }, 3000);
    });

    socket.on("disconnect", () => {
      const code = socket.mlRoom;
      const room = rooms[code];
      if (!room) return;
      delete room.players[socket.id];
      if (Object.keys(room.players).length === 0) delete rooms[code];
      else send(code);
    });
  });
};
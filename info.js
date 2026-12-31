const Q = require("./info-questions");

const shuffle = (arr) => arr.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
const START = 10;
const TIME = 20000;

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

  function nextQ(room) {
    if (!room.deck || room.deck.length === 0) room.deck = shuffle(Q);
    return room.deck.pop();
  }

  function ask(code) {
    const room = rooms[code];
    if (!room) return;
    clearTimeout(room.timer);
    const q = nextQ(room);
    const opts = shuffle(q.o.map((t, i) => ({ t, right: i === 0 })));
    room.cur = { text: q.q, opts, answers: {}, done: false };
    io.to(code).emit("info_question", {
      text: q.q,
      options: opts.map((o) => o.t),
      scores: room.scores,
      seconds: TIME / 1000,
    });
    room.timer = setTimeout(() => finish(code), TIME);
  }

  function finish(code) {
    const room = rooms[code];
    if (!room || !room.cur || room.cur.done) return;
    room.cur.done = true;
    clearTimeout(room.timer);
    const rightIndex = room.cur.opts.findIndex((o) => o.right);
    const names = Object.values(room.players);

    names.forEach((n) => {
      const a = room.cur.answers[n];
      if (a === undefined || a !== rightIndex) room.scores[n] = Math.max(0, room.scores[n] - 1);
    });

    const dead = names.filter((n) => room.scores[n] <= 0);
    const tie = names.length === 2 && dead.length === 2;
    if (tie) names.forEach((n) => (room.scores[n] = 1));

    io.to(code).emit("info_result", {
      right: rightIndex,
      answers: room.cur.answers,
      scores: room.scores,
      tie,
    });

    setTimeout(() => {
      if (!rooms[code]) return;
      if (dead.length === 1 && !tie) {
        const loser = dead[0];
        const winner = names.find((n) => n !== loser);
        io.to(code).emit("info_end", { winner, scores: room.scores });
        setTimeout(() => {
          if (!rooms[code]) return;
          Object.keys(room.scores).forEach((n) => (room.scores[n] = START));
          ask(code);
        }, 8000);
      } else {
        ask(code);
      }
    }, 3500);
  }

  io.on("connection", (socket) => {
    function join(code, name) {
      const room = rooms[code];
      if (!room) return socket.emit("info_error", "الكود ده مش موجود");
      if (Object.keys(room.players).length >= 2) return socket.emit("info_error", "الروم مليانة (لاعبين اتنين بس)");
      socket.join(code);
      socket.infoRoom = code;
      let n = name;
      if (Object.values(room.players).includes(n)) n = n + "2";
      socket.infoName = n;
      room.players[socket.id] = n;
      room.scores[n] = START;
      socket.emit("info_joined", { code, name: n });
      io.to(code).emit("info_players", Object.values(room.players));
      if (Object.keys(room.players).length === 2 && !room.started) {
        room.started = true;
        ask(code);
      }
    }

    socket.on("info_create", (name) => {
      const code = makeCode();
      rooms[code] = { players: {}, scores: {}, deck: null, cur: null, timer: null, started: false };
      join(code, name);
    });

    socket.on("info_join", ({ code, name }) => {
      join(String(code || "").toUpperCase().trim(), name);
    });

    socket.on("info_answer", (index) => {
      const code = socket.infoRoom;
      const room = rooms[code];
      if (!room || !room.cur || room.cur.done) return;
      const n = socket.infoName;
      if (room.cur.answers[n] !== undefined) return;
      room.cur.answers[n] = Number(index);
      if (Object.keys(room.cur.answers).length >= Object.keys(room.players).length) finish(code);
    });

    socket.on("disconnect", () => {
      const code = socket.infoRoom;
      const room = rooms[code];
      if (!room) return;
      delete room.players[socket.id];
      if (Object.keys(room.players).length === 0) {
        clearTimeout(room.timer);
        delete rooms[code];
      }
    });
  });
};
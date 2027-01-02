const Q = require("./info-questions");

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

  const scoresOf = (room) => {
    const o = {};
    Object.values(room.players).forEach((p) => (o[p.name] = p.score));
    return o;
  };

  function sendQuestion(code) {
    const room = rooms[code];
    if (!room || Object.keys(room.players).length < 2) return;
    if (room.deck.length === 0) room.deck = shuffle(Q);
    const q = room.deck.pop();
    const opts = shuffle(q.o.map((t, i) => ({ t, c: i === 0 })));
    room.right = opts.findIndex((o) => o.c);
    room.answers = {};
    room.open = true;
    io.to(code).emit("info_question", {
      text: q.q,
      options: opts.map((o) => o.t),
      scores: scoresOf(room),
      seconds: 20,
    });
    clearTimeout(room.timer);
    room.timer = setTimeout(() => resolve(code), 20000);
  }

  function resolve(code) {
    const room = rooms[code];
    if (!room || !room.open) return;
    room.open = false;
    clearTimeout(room.timer);
    Object.keys(room.players).forEach((id) => {
      if (room.answers[id] !== room.right) room.players[id].score--;
    });
    const list = Object.values(room.players);
    const dead = list.filter((p) => p.score <= 0);
    const tie = dead.length === 2;
    if (tie) list.forEach((p) => (p.score = 1));
    io.to(code).emit("info_result", { scores: scoresOf(room), right: room.right, tie });

    if (dead.length === 1) {
      const winner = list.find((p) => p.score > 0);
      io.to(code).emit("info_end", { winner: winner.name });
      setTimeout(() => {
        if (!rooms[code]) return;
        Object.values(room.players).forEach((p) => (p.score = 10));
        sendQuestion(code);
      }, 8000);
      return;
    }
    setTimeout(() => sendQuestion(code), 3500);
  }

  io.on("connection", (socket) => {
    function join(code, name) {
      const room = rooms[code];
      if (!room) return socket.emit("info_error", "الكود ده مش موجود");
      if (Object.keys(room.players).length >= 2) return socket.emit("info_error", "الروم مليانة (لاعبين اتنين)");
      socket.join(code);
      socket.infoRoom = code;
      room.players[socket.id] = { name, score: 10 };
      socket.emit("info_joined", { code });
      io.to(code).emit("info_players", Object.values(room.players).map((p) => p.name));
      if (Object.keys(room.players).length === 2) sendQuestion(code);
    }

    socket.on("info_create", (name) => {
      const code = makeCode();
      rooms[code] = { players: {}, deck: shuffle(Q), answers: {}, right: 0, open: false, timer: null };
      join(code, name);
    });

    socket.on("info_join", ({ code, name }) => {
      join(String(code || "").toUpperCase().trim(), name);
    });

    socket.on("info_answer", (i) => {
      const room = rooms[socket.infoRoom];
      if (!room || !room.open || room.answers[socket.id] !== undefined) return;
      room.answers[socket.id] = Number(i);
      if (Object.keys(room.answers).length >= Object.keys(room.players).length) resolve(socket.infoRoom);
    });

    socket.on("disconnect", () => {
      const code = socket.infoRoom;
      const room = rooms[code];
      if (!room) return;
      delete room.players[socket.id];
      room.open = false;
      clearTimeout(room.timer);
      if (Object.keys(room.players).length === 0) delete rooms[code];
      else io.to(code).emit("info_players", Object.values(room.players).map((p) => p.name));
    });
  });
};
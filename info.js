module.exports = (io) => {
  const rooms = {};
  const Q = require("./info-questions");
  const mix = (a) => a.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const level = (n) => (n < 4 ? "easy" : n < 8 ? "mid" : n < 12 ? "hard" : "max");

  const pick = (r) => {
    const lv = level(r.n);
    if (!r.decks[lv].length) r.decks[lv] = mix(Q[lv]);
    return r.decks[lv].pop();
  };
  const send = (r, msg) => io.to(r.code).emit("i_state", {
    code: r.code, started: r.started, over: r.over, n: r.n,
    q: r.q && { t: r.q.t, o: r.q.o }, players: r.players.map((p) => ({ name: p.name, hp: p.hp })), msg });

  function ask(r) {
    r.q = pick(r); r.answers = {}; r.open = true;
    send(r);
    clearTimeout(r.timer);
    r.timer = setTimeout(() => finish(r), 20000);
  }
  function finish(r) {
    if (!r.open) return;
    r.open = false; clearTimeout(r.timer);
    const right = r.q.o[r.q.a];
    r.players.forEach((p) => { if (r.answers[p.id] !== r.q.a) p.hp--; });
    const dead = r.players.filter((p) => p.hp <= 0);
    if (dead.length === 2) {
      r.players.forEach((p) => (p.hp = 1));
      return setTimeout(() => { r.n++; ask(r); }, 3000, send(r, "تعادل! سؤال فاصل... الإجابة كانت: " + right));
    }
    if (dead.length === 1) {
      r.over = true;
      const w = r.players.find((p) => p.hp > 0);
      return send(r, "🏆 الكسبان: " + w.name + " | الإجابة كانت: " + right);
    }
    send(r, "الإجابة: " + right);
    setTimeout(() => { r.n++; ask(r); }, 3000);
  }

  io.on("connection", (s) => {
    let r;
    const join = (room, name) => {
      r = room; s.join(r.code);
      r.players.push({ id: s.id, name, hp: 10 });
      send(r);
    };
    s.on("i_create", (name) => {
      const code = Math.random().toString(36).slice(2, 6).toUpperCase();
      rooms[code] = { code, players: [], n: 0, answers: {},
        decks: { easy: mix(Q.easy), mid: mix(Q.mid), hard: mix(Q.hard), max: mix(Q.max) } };
      join(rooms[code], name);
    });
    s.on("i_join", ({ code, name }) => {
      const room = rooms[String(code).toUpperCase().trim()];
      if (!room || room.started || room.players.length >= 2) return s.emit("i_err", "الروم مش متاحة");
      join(room, name);
    });
    s.on("i_start", () => {
      if (r && !r.started && r.players.length === 2) { r.started = true; ask(r); }
    });
    s.on("i_answer", (i) => {
      if (!r || !r.open || r.over || s.id in r.answers) return;
      r.answers[s.id] = i;
      if (Object.keys(r.answers).length === 2) finish(r);
    });
    s.on("disconnect", () => {
      if (!r) return;
      r.players = r.players.filter((p) => p.id !== s.id);
      clearTimeout(r.timer);
      if (!r.players.length) return delete rooms[r.code];
      r.over = true;
      send(r, "اللاعب التاني خرج");
    });
  });
};
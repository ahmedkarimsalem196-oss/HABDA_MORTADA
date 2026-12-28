module.exports = (io) => {
  const rooms = {};
  const ladder = [10,20,50,100,300,500,1000,2000,5000,10000,50000,100000,500000,1000000];
  const level = (i) => (i < 5 ? "easy" : i < 9 ? "mid" : i < 13 ? "hard" : "max");
  const Q = require("./millionaire-questions");
  const mix = (a) => a.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

  const pick = (r) => {
    const lv = level(r.step);
    if (!r.decks[lv].length) r.decks[lv] = mix(Q[lv]);
    return r.decks[lv].pop();
  };
  const send = (r, msg) => io.to(r.code).emit("m_state", {
    code: r.code, started: r.started, won: r.won, step: r.step, prize: ladder[r.step],
    safe: r.step ? ladder[r.step - 1] : 0, q: r.q && { t: r.q.t, o: r.q.o }, players: r.players.length, msg });

  io.on("connection", (s) => {
    let r;
    const join = (room) => { r = room; s.join(r.code); r.players.push(s.id); send(r); };
    s.on("m_create", () => {
      const code = Math.random().toString(36).slice(2, 6).toUpperCase();
      rooms[code] = { code, players: [], step: 0, decks: { easy: mix(Q.easy), mid: mix(Q.mid), hard: mix(Q.hard), max: mix(Q.max) } };
      join(rooms[code]);
    });
    s.on("m_join", (code) => {
      const room = rooms[String(code).toUpperCase().trim()];
      if (!room || room.started || room.players.length >= 4) return s.emit("m_err", "الروم مش متاحة");
      join(room);
    });
    s.on("m_start", () => { if (r && !r.started) { r.started = true; r.q = pick(r); send(r); } });
    s.on("m_answer", (i) => {
      if (!r || !r.started || r.won || r.locked) return;
      r.locked = true;
      const ok = i === r.q.a;
      const right = r.q.o[r.q.a];
      if (ok && r.step === ladder.length - 1) { r.won = true; r.locked = false; return send(r, "🎉 مبروك! كسبتوا المليون"); }
      const msg = ok ? "صح! 🎉" : "غلط! الإجابة: " + right + " — رجعتوا من الأول";
      setTimeout(() => {
        r.step = ok ? r.step + 1 : 0;
        r.q = pick(r); r.locked = false; send(r);
      }, 2500);
      io.to(r.code).emit("m_result", { msg });
    });
    s.on("disconnect", () => {
      if (!r) return;
      r.players = r.players.filter((x) => x !== s.id);
      if (!r.players.length) delete rooms[r.code];
    });
  });
};
module.exports = (io) => {
  const rooms = {};
  const list = "ميسي:99,رونالدو:98,بيليه:99,مارادونا:98,كرويف:96,زيدان:96,رونالدو نازاريو:96,رونالدينيو:94,بيكنباور:95,دي ستيفانو:95,بوشكاش:94,مالديني:94,ياشين:93,بوفون:92,نوير:91,كاسياس:91,تشيك:89,دوناروما:89,أليسون:89,كورتوا:90,كان:90,فان دير سار:88,إيدرسون:87,أوبلاك:88,روبرتو كارلوس:91,كافو:91,راموس:90,كانافارو:90,نيستا:90,باريزي:93,بويول:89,فان دايك:90,فيرديناند:88,تياجو سيلفا:88,لام:91,مارسيلو:88,داني ألفيس:89,حكيمي:87,أرنولد:86,تشافي:93,إنييستا:93,مودريتش:92,كروس:90,دي بروين:91,بيرلو:91,كاكا:91,جيرارد:89,لامبارد:88,بوسكيتس:89,رودري:91,بيلينجهام:90,فييرا:89,بلاتيني:94,مبابي:93,هالاند:92,نيمار:91,صلاح:91,بنزيما:91,ليفاندوفسكي:91,سواريز:90,إبراهيموفيتش:90,هنري:93,فان باستن:93,إيتو:89,دروجبا:88,أجويرو:89,كين:90,بيل:88,هازارد:88,ماني:88,روبن:90,ريبيري:89,فيجو:91,بيكهام:88,روني:89,جريزمان:88,فينيسيوس:90,يامال:90,توريس:86,محرز:85".split(",").map((x) => { const [name, rate] = x.split(":"); return { name, rate: +rate }; });

  const send = (r, msg) => io.to(r.code).emit("a_state", {
    code: r.code, started: r.started, over: r.over, player: r.player && r.player.name,
    price: r.price, turn: r.active[0], msg, players: r.players });
  const get = (r, id) => r.players.find((p) => p.id === id);

  function next(r, msg) {
    const need = r.players.filter((p) => p.team.length < r.size);
    r.price = 0; r.leader = null; r.bids = {};
    if (!need.length || !r.deck.length) { r.over = true; r.active = []; return send(r, msg); }
    r.player = r.deck.shift();
    const start = r.round++ % need.length;
    r.active = [...need.slice(start), ...need.slice(0, start)].map((p) => p.id);
    send(r, msg);
  }
  function give(r, p, player, price) { p.money -= price; p.team.push(player); }
  function check(r) {
    if (!r.active.length) { r.deck.push(r.player); return next(r, "محدش أخد " + r.player.name); }
    if (r.active.length === 1 && r.active[0] === r.leader) {
      const w = get(r, r.leader);
      give(r, w, r.player, r.price);
      return next(r, w.name + " أخد " + r.player.name + " بـ " + r.price + " مليون");
    }
    send(r);
  }

  io.on("connection", (s) => {
    let r;
    const join = (room, name) => {
      r = room; s.join(r.code);
      r.players.push({ id: s.id, name, money: r.budget, team: [] });
      send(r);
    };
    s.on("a_create", ({ name, budget }) => {
      const b = [100, 500, 1000].includes(budget) ? budget : 100;
      const code = Math.random().toString(36).slice(2, 6).toUpperCase();
      rooms[code] = { code, budget: b, size: { 100: 7, 500: 11, 1000: 17 }[b], players: [], active: [], bids: {}, round: 0, price: 0,
        deck: list.map((p) => [Math.random(), p]).sort((a, c) => a[0] - c[0]).map((x) => x[1]) };
      join(rooms[code], name);
    });
    s.on("a_join", ({ code, name }) => {
      const room = rooms[String(code).toUpperCase().trim()];
      if (!room || room.started || room.players.length >= 2) return s.emit("a_err", "الروم مش متاحة");
      join(room, name);
    });
    s.on("a_start", () => {
      if (r && !r.started && r.players.length === 2) { r.started = true; next(r); }
    });
    s.on("a_bid", (n) => {
      if (!r || r.over || r.active[0] !== s.id) return;
      const p = get(r, s.id);
      const max = p.money - (r.size - p.team.length - 1);
      if (!Number.isInteger(n) || n <= r.price || n > max) return s.emit("a_err", "زايد من " + (r.price + 1) + " لحد " + max);
      r.price = n; r.leader = s.id; r.bids[s.id] = n;
      r.active.push(r.active.shift());
      check(r);
    });
    s.on("a_skip", () => {
      if (!r || r.over || r.active[0] !== s.id) return;
      const me = get(r, s.id);
      const other = r.players.find((p) => p.id !== s.id && p.team.length < r.size);
      if (!other) { r.deck.push(r.player); return next(r, "اتساب " + r.player.name); }
      const first = r.player, price = r.price, mine = r.bids[s.id] || 0, random = r.deck.shift();
      give(r, other, first, price);
      give(r, me, random, mine);
      next(r, other.name + " أخد " + first.name + " بـ " + price + "، و" + me.name + " طلعله " + random.name + " بـ " + mine);
    });
    s.on("disconnect", () => {
      if (!r) return;
      r.players = r.players.filter((p) => p.id !== s.id);
      r.active = r.active.filter((id) => id !== s.id);
      if (!r.players.length) return delete rooms[r.code];
      if (r.leader === s.id) { r.leader = null; r.price = 0; }
      if (r.started && !r.over) check(r); else send(r);
    });
  });
};
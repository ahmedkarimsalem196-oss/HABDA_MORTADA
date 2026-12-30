module.exports = (io) => {
  const rooms = {};
  const pools = {
    GK: "بوفون:93,ياشين:94,نوير:92,كاسياس:91,أليسون:89,كورتوا:90,خوان جارسيا:83,أوناي سيمون:84,بيكفورد:82,أونانا:79,كاريوس:74",
    RB: "كافو:92,لام:92,داني ألفيس:90,حكيمي:88,أرنولد:86,كارفخال:86,ووكر:83,دالوت:80,وان بيساكا:79,سيرجي روبرتو:77",
    LB: "مالديني:95,روبرتو كارلوس:92,مارسيلو:89,ألفونسو ديفيز:85,روبرتسون:85,ثيو:85,ألبا:86,لوك شو:80,كوكوريا:82,ألبرتو مورينو:73",
    CB: "بيكنباور:96,باريزي:94,راموس:91,فان دايك:90,كانافارو:91,نيستا:91,بويول:90,تياجو سيلفا:88,روديجر:87,ستونز:84,ماغواير:79,موستافي:76,فيل جونز:72,لوفرين:78",
    DM: "بوسكيتس:90,رودري:91,ماكيليلي:90,كاسيميرو:87,رايس:87,كانتي:89,فابينيو:83,أمرابط:80,ماكتوميناي:81,باكايوكو:73",
    CM: "تشافي:93,إنييستا:93,مودريتش:92,كروس:91,دي بروين:91,بيدري:89,جيرارد:90,فالفيردي:88,كوفاسيتش:83,فريد:78,توم كليفرلي:72",
    AM: "زيدان:96,مارادونا:98,كرويف:97,رونالدينيو:94,كاكا:91,بيلينجهام:90,أوزيل:88,موسيالا:88,ماونت:81,لينجارد:77,بيريرا:74",
    RW: "ميسي:99,صلاح:91,روبن:90,فيجو:92,يامال:90,ساكا:88,محرز:85,أنتوني:77,نيكولا بيبي:76,تراوري:76",
    LW: "رونالدو:98,نيمار:92,فينيسيوس:90,ريبيري:90,هازارد:89,ماني:88,لياو:86,سانشو:81,مودريك:76,لوكاس بيريز:74",
    ST: "بيليه:99,رونالدو نازاريو:97,هنري:93,فان باستن:94,هالاند:92,ليفاندوفسكي:91,سواريز:90,كين:90,موراتا:82,نونيز:80,فيرنر:78,بيندتنر:72,علي دايي:80",
  };
  const xi = ["GK","RB","LB","CB","CB","DM","CM","AM","RW","LW","ST"];
  const slots = {
    100: ["GK","CB","CB","CM","CM","ST","ST"],
    500: xi,
    1000: [...xi, "GK","CB","CB","CM","ST","RW"],
  };
  const names = { GK:"حارس", RB:"ظهير يمين", LB:"ظهير شمال", CB:"قلب دفاع", DM:"ارتكاز", CM:"وسط", AM:"صانع ألعاب", RW:"جناح يمين", LW:"جناح شمال", ST:"مهاجم" };
  const mix = (a) => a.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

  const send = (r, msg) => io.to(r.code).emit("a_state", {
    code: r.code, started: r.started, over: r.over, player: r.player && r.player.name,
    rate: r.player && r.player.rate,
    price: r.price, turn: r.turn, msg, players: r.players });

  function next(r, msg) {
    r.price = 0; r.bids = {};
    const list = slots[r.budget];
    if (r.round >= list.length) { r.over = true; r.turn = null; return send(r, msg); }
    const pos = list[r.round];
    const label = (r.round >= 11 ? "دكة - " : "") + names[pos];
    const take = () => { const p = r.decks[pos].pop(); return { name: label + ": " + p.name, rate: p.rate }; };
    r.player = take(); r.other = take();
    r.turn = r.players[r.round % 2].id;
    r.round++;
    send(r, msg);
  }

  io.on("connection", (s) => {
    let r;
    const join = (room, name) => {
      r = room; s.join(r.code);
      r.players.push({ id: s.id, name, money: r.budget, team: [] });
      send(r);
    };
    s.on("a_create", ({ name, budget }) => {
      const b = slots[budget] ? budget : 100;
      const code = Math.random().toString(36).slice(2, 6).toUpperCase();
      const decks = {};
      for (const k in pools) decks[k] = mix(pools[k].split(",").map((x) => { const [n, v] = x.split(":"); return { name: n, rate: +v }; }));
      rooms[code] = { code, budget: b, decks, players: [], round: 0, price: 0, bids: {} };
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
      if (!r || r.over || r.turn !== s.id) return;
      const p = r.players.find((x) => x.id === s.id);
      const max = p.money - (slots[r.budget].length - p.team.length - 1);
      if (!Number.isInteger(n) || n <= r.price || n > max) return s.emit("a_err", "زايد من " + (r.price + 1) + " لحد " + max);
      r.price = n; r.bids[s.id] = n;
      r.turn = r.players.find((x) => x.id !== s.id).id;
      send(r);
    });
    s.on("a_skip", () => {
      if (!r || r.over || r.turn !== s.id) return;
      const me = r.players.find((x) => x.id === s.id);
      const him = r.players.find((x) => x.id !== s.id);
      const mine = r.bids[s.id] || 0;
      him.money -= r.price; him.team.push(r.player);
      me.money -= mine; me.team.push(r.other);
      next(r, him.name + " أخد " + r.player.name + " بـ " + r.price + " | " + me.name + " طلعله " + r.other.name + " بـ " + mine);
    });
    s.on("disconnect", () => {
      if (!r) return;
      r.players = r.players.filter((p) => p.id !== s.id);
      if (!r.players.length) return delete rooms[r.code];
      if (r.started) { r.over = true; r.turn = null; }
      send(r, "اللاعب التاني خرج");
    });
  });
};
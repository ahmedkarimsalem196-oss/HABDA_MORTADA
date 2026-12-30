const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));

const WIN_SCORE = 10;

const data = [
  ["لعب في أودينيزي وبرشلونة وأرسنال ومانشستر يونايتد", "لاعب من تشيلي", "لقبه الساحر، وجناح سريع", "سانشيز,اليكسيس سانشيز,sanchez"],
  ["لعب في ليل وتشيلسي وريال مدريد", "لاعب بلجيكي", "رقم 10 وجناح ماهر", "هازارد,ايدين هازارد,hazard"],
  ["لعب في ديبورتيفو وبايرن وإنتر وريال مدريد", "لاعب هولندي", "لقبه الطائر الهولندي", "روبن,اريين روبن,robben"],
  ["لعب في جينك وتشيلسي وفولفسبورج ومانشستر سيتي", "لاعب بلجيكي", "صانع ألعاب في السيتي", "دي بروين,دي بروينه,de bruyne"],
  ["لعب في ميتز وسالزبورج وساوثهامبتون وليفربول", "لاعب سنغالي", "جناح سريع ولعب مع صلاح", "ماني,ساديو ماني,mane"],
  ["لعب في شالكه وبريمن وريال مدريد وأرسنال", "ألماني من أصل تركي", "رقم 10 وصانع ألعاب", "اوزيل,مسعود اوزيل,ozil"],
  ["لعب في أياكس ويوفنتوس وريال مدريد وإنتر", "لاعب هولندي", "سجل في نهائي دوري الأبطال مع إنتر", "سنايدر,sneijder"],
  ["لعب في ليدز وأستون فيلا ومانشستر سيتي وليفربول", "لاعب إنجليزي", "لاعب وسط ولعب بجانب جيرارد", "ميلنر,جيمس ميلنر,milner"],
  ["لعب في ليون وفالنسيا وبرشلونة وجيرونا", "لاعب فرنسي", "بطل العالم 2018", "جريزمان,غريزمان,griezmann"],
  ["لعب في سبورتنج وبرشلونة وليفربول", "لاعب من أمريكا الجنوبية", "عضّ لاعب في كأس العالم", "سواريز,لويس سواريز,suarez"],
  ["لعب في ريال سوسيداد وسيلتا وأتلتيكو مدريد", "لاعب إسباني", "ساحة الوسط وبطل أوروبا 2008", "تشافي الونسو,xabi alonso,الونسو"],
  ["لعب في روما وإنتر وميلان ويوفنتوس", "لاعب إيطالي", "لقبه المايسترو، بطل العالم 2006", "بيرلو,pirlo"],
  ["لعب في ليستر وتشيلسي ومانشستر سيتي", "لاعب جزائري", "سجل الهدف الأخير في ليستر بطل الدوري 2016", "محرز,رياض محرز,mahrez"],
  ["لعب في ساو باولو وميلان وريال مدريد", "لاعب برازيلي", "كسب الكرة الذهبية 2007", "كاكا,kaka"],
  ["لعب في ميلان وباريس ويوفنتوس وبايرن", "لاعب من السويد", "رقم 9، لقبه الأسد", "ابراهيموفيتش,زلاتان,ibrahimovic,zlatan"],
  ["لعب في أتلتيكو وليفربول وتشيلسي وميلان", "لاعب إسباني", "لقبه الطفل الذهبي", "توريس,فرناندو توريس,torres"],
  ["لعب في دورتموند وبايرن وبرشلونة", "لاعب من بولندا", "هداف عملاق", "ليفاندوفسكي,ليفا,lewandowski"],
  ["لعب في برمنجهام ودورتموند وريال مدريد", "لاعب إنجليزي شاب", "رقم 5 وصاحب ركلة المقص", "بيلينجهام,بلينجهام,bellingham"],
  ["لعب في ريال مدريد وباريس وإنتر ودورتموند", "لاعب من المغرب", "ظهير أيمن سريع", "حكيمي,اشرف حكيمي,hakimi"],
];

const clean = (t) => String(t || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, "");
const shuffle = (arr) => arr.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

const rooms = {};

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
  room.current = (room.current + 1) % room.questions.length;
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

    if (correct && room.scores[socket.playerName] >= WIN_SCORE) {
      setTimeout(() => {
        io.to(code).emit("question", "🏆 " + socket.playerName + " كسب اللعبة!\nاللعبة الجاية بتبدأ دلوقتي...");
      }, 1500);
      setTimeout(() => {
        Object.keys(room.scores).forEach((n) => (room.scores[n] = 0));
        io.to(code).emit("scores", room.scores);
        room.current = (room.current + 1) % room.questions.length;
        startQuestion(code);
      }, 7500);
      return;
    }

    setTimeout(() => {
      if (correct) {
        room.current = (room.current + 1) % room.questions.length;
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
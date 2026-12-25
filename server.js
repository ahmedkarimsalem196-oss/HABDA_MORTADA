const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));

const data = [
  ["لعب في برشلونة وباريس وإنتر ميامي", "ميسي,messi"],
  ["لعب في سبورتنج ومانشستر يونايتد وريال مدريد ويوفنتوس", "رونالدو,كريستيانو,كريستيانو رونالدو,ronaldo"],
  ["لعب في سانتوس وبرشلونة وباريس والهلال", "نيمار,neymar"],
  ["لعب في المقاولون وبازل وتشيلسي وروما وليفربول", "صلاح,محمد صلاح,salah"],
  ["لعب في ليون وريال مدريد والاتحاد", "بنزيما,benzema"],
  ["لعب في أياكس ويوفنتوس وإنتر وبرشلونة وميلان", "ابراهيموفيتش,ابرا,زلاتان,ibrahimovic,zlatan"],
  ["لعب في دينامو زغرب وتوتنهام وريال مدريد", "مودريتش,modric"],
  ["لعب في مولده وسالزبورج ودورتموند ومانشستر سيتي", "هالاند,haaland"],
  ["لعب في ليخ بوزنان ودورتموند وبايرن وبرشلونة", "ليفاندوفسكي,ليفا,lewandowski"],
  ["لعب في ناسيونال وأياكس وليفربول وبرشلونة", "سواريز,suarez"],
  ["لعب في جينك وتشيلسي وفولفسبورج ومانشستر سيتي", "دي بروين,دي بروينه,de bruyne"],
  ["لعب في موناكو وباريس وريال مدريد", "مبابي,امبابي,mbappe"],
  ["لعب في جريميو وباريس وبرشلونة وميلان", "رونالدينيو,ronaldinho"],
  ["لعب في ريال مدريد ودورتموند وإنتر وباريس", "حكيمي,اشرف حكيمي,hakimi"],
  ["بدأ في الترسانة وبقى أسطورة في الأهلي", "ابو تريكة,تريكة,aboutrika"],
];

const clean = (t) => String(t || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, "");
const questions = data.sort(() => Math.random() - 0.5);
let current = 0, locked = false;
const scores = {};

io.on("connection", (socket) => {
  socket.on("join", (name) => {
    socket.playerName = name;
    scores[name] = scores[name] || 0;
    io.emit("scores", scores);
    socket.emit("question", questions[current][0]);
  });
  socket.on("buzz", (answer) => {
    if (locked) return;
    locked = true;
    const correct = questions[current][1].split(",").some((a) => clean(a) === clean(answer));
    if (correct) scores[socket.playerName]++;
    io.emit("result", { name: socket.playerName, correct, scores });
    setTimeout(() => {
      if (correct) current = (current + 1) % questions.length;
      locked = false;
      io.emit("question", questions[current][0]);
    }, 2000);
  });
});

server.listen(process.env.PORT || 3000);
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));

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
  ["لعب في ليل وموناكو وباريس وليفربول", "لاعب من البرتغال", "لعب بجانب ميسي في برشلونة", "ديوجو جوتا,جوتا,jota"],
  ["لعب في ميلان وباريس ويوفنتوس وبايرن", "لاعب من السويد", "رقم 9، لقبه الأسد", "ابراهيموفيتش,زلاتان,ibrahimovic,zlatan"],
  ["لعب في أتلتيكو وليفربول وتشيلسي وميلان", "لاعب إسباني", "لقبه الطفل الذهبي", "توريس,فرناندو توريس,torres"],
  ["لعب في دورتموند وبايرن وبرشلونة", "لاعب من بولندا", "هداف عملاق", "ليفاندوفسكي,ليفا,lewandowski"],
  ["لعب في برمنجهام ودورتموند وريال مدريد", "لاعب إنجليزي شاب", "رقم 5 وصاحب ركلة المقص", "بيلينجهام,بلينجهام,bellingham"],
  ["لعب في ريال مدريد وباريس وإنتر ودورتموند", "لاعب من المغرب", "ظهير أيمن سريع", "حكيمي,اشرف حكيمي,hakimi"],
];

const clean = (t) => String(t || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, "");
const questions = data.sort(() => Math.random() - 0.5);
let current = 0, locked = false, hintLevel = 0, timer = null;
const scores = {};

function currentText() {
  const q = questions[current];
  const lines = [q[0]];
  if (hintLevel >= 1) lines.push("تلميح: " + q[1]);
  if (hintLevel >= 2) lines.push("تلميح: " + q[2]);
  return lines.join("\n");
}

function startQuestion() {
  clearTimeout(timer);
  hintLevel = 0;
  locked = false;
  io.emit("question", currentText());
  nextHint();
}

function nextHint() {
  timer = setTimeout(() => {
    if (locked) return;
    hintLevel++;
    io.emit("question", currentText());
    if (hintLevel < 2) {
      nextHint();
    } else {
      timer = setTimeout(() => {
        if (locked) return;
        locked = true;
        io.emit("result", { name: "محدش", correct: false, timeout: true, answer: questions[current][3].split(",")[0], scores });
        current = (current + 1) % questions.length;
        setTimeout(startQuestion, 3000);
      }, 20000);
    }
  }, 20000);
}

io.on("connection", (socket) => {
  socket.on("join", (name) => {
    socket.playerName = name;
    scores[name] = scores[name] || 0;
    io.emit("scores", scores);
    socket.emit("question", currentText());
    if (!timer) startQuestion();
  });

  socket.on("buzz", (answer) => {
    if (locked) return;
    locked = true;
    clearTimeout(timer);
    const correct = questions[current][3].split(",").some((a) => clean(a) === clean(answer));
    if (correct) scores[socket.playerName]++;
    io.emit("result", { name: socket.playerName, correct, scores });
    setTimeout(() => {
      if (correct) {
        current = (current + 1) % questions.length;
        startQuestion();
      } else {
        locked = false;
        io.emit("question", currentText());
        nextHint();
      }
    }, 2000);
  });

  socket.on("giveup", () => {
    if (locked) return;
    locked = true;
    clearTimeout(timer);
    io.emit("result", { name: "", correct: false, timeout: true, answer: questions[current][3].split(",")[0], scores });
    current = (current + 1) % questions.length;
    setTimeout(startQuestion, 3000);
  });
});

server.listen(process.env.PORT || 3000);
// server.js
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const questions = [
  { text: "مين اللاعب اللي سجل هاتريك في نهائي كأس العالم 2022؟", answer: "مبابي" },
  { text: "مين كابتن الأرجنتين في كأس العالم 2022؟", answer: "ميسي" },
  { text: "مين حارس مرمى الأرجنتين في نهائي 2022؟", answer: "مارتينيز" },
];

let current = 0;
let locked = false;
const scores = {};

io.on("connection", (socket) => {
  socket.on("join", (name) => {
    socket.playerName = name;
    scores[name] = scores[name] || 0;
    io.emit("scores", scores);
    socket.emit("question", questions[current].text);
  });

  socket.on("buzz", (answer) => {
    if (locked) return;
    locked = true; // السيرفر بيقفل الزرار على أول واحد يوصل
    const correct = answer.trim() === questions[current].answer;
    if (correct) scores[socket.playerName]++;
    io.emit("result", { name: socket.playerName, correct, scores });

    setTimeout(() => {
      if (correct) current = (current + 1) % questions.length;
      locked = false;
      io.emit("question", questions[current].text);
    }, 2000);
  });
});

server.listen(process.env.PORT || 3000, () => console.log("شغال"));

<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{margin:0;padding:15px;min-height:100vh;text-align:center;font-family:sans-serif;color:#fff;background:radial-gradient(#0b6623,#04200e)}
input,button{font-size:20px;padding:10px 18px;margin:5px;border:0;border-radius:12px}
button{background:#ffd700;font-weight:bold}
.opt{display:block;width:90%;max-width:420px;margin:8px auto;padding:14px;border-radius:30px;background:#102060;color:#fff;border:2px solid #ffd700}
.opt.on{background:#ffd700;color:#000}
</style></head>
<body>
<h1>استاد المعلومات</h1>
<div id="lobby">
  <input id="name" placeholder="اسمك"><br><button id="create">إنشاء روم</button><br>
  <input id="code" placeholder="الكود"><button id="join">دخول روم</button>
</div>
<div id="game" hidden>
  <h3 id="info"></h3><button id="start">ابدأ</button>
  <h2 id="hp"></h2><h3 id="time"></h3>
  <h2 id="q"></h2><div id="opts"></div>
  <h3 id="msg" style="color:#ffd700"></h3>
</div>
<p id="err" style="color:#f88"></p>
<a href="index.html" style="color:#ffd700">رجوع</a>
<script src="/socket.io/socket.io.js"></script>
<script>
const socket = io(), $ = (i) => document.getElementById(i);
const myName = () => $("name").value.trim() || "لاعب";
let timer, last = -1;
$("create").onclick = () => socket.emit("i_create", myName());
$("join").onclick = () => socket.emit("i_join", { code: $("code").value, name: myName() });
$("start").onclick = () => socket.emit("i_start");
socket.on("i_err", (m) => ($("err").textContent = m));
socket.on("i_state", (d) => {
  $("lobby").hidden = true; $("game").hidden = false; $("err").textContent = "";
  $("info").textContent = "الكود: " + d.code;
  $("start").hidden = d.started || d.players.length < 2;
  $("hp").textContent = d.players.map((p) => p.name + ": " + p.hp).join("  ⚔️  ");
  $("msg").textContent = d.msg || "";
  if (d.msg || !d.q) { clearInterval(timer); return; }
  if (d.n === last) return;
  last = d.n;
  $("q").textContent = d.q.t;
  $("opts").innerHTML = "";
  d.q.o.forEach((text, i) => {
    const b = document.createElement("button");
    b.className = "opt"; b.textContent = text;
    b.onclick = () => {
      socket.emit("i_answer", i);
      b.classList.add("on");
      document.querySelectorAll(".opt").forEach((x) => (x.disabled = true));
    };
    $("opts").appendChild(b);
  });
  let left = 20;
  clearInterval(timer);
  $("time").textContent = "⏱ " + left;
  timer = setInterval(() => { if (left > 0) left--; $("time").textContent = "⏱ " + left; }, 1000);
});
</script>
</body></html>
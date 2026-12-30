window.showWinner = function (name) {
  var old = document.getElementById("winner-box");
  if (old) old.remove();
  var st = document.getElementById("winner-style");
  if (!st) {
    st = document.createElement("style");
    st.id = "winner-style";
    st.textContent =
      "@keyframes wpop{0%{transform:scale(0) rotate(-20deg)}60%{transform:scale(1.3) rotate(8deg)}100%{transform:scale(1) rotate(0)}}" +
      "@keyframes wfall{0%{transform:translateY(-10vh) rotate(0)}100%{transform:translateY(110vh) rotate(720deg)}}" +
      "@keyframes wglow{0%,100%{text-shadow:0 0 10px #ffd700}50%{text-shadow:0 0 40px #ffd700}}";
    document.head.appendChild(st);
  }
  var box = document.createElement("div");
  box.id = "winner-box";
  box.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.85);z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;font-family:sans-serif;color:#fff;text-align:center";
  var colors = ["#ffd700", "#ff4d4d", "#4da6ff", "#6dff7a", "#ff7ad9"];
  for (var i = 0; i < 40; i++) {
    var c = document.createElement("div");
    c.style.cssText = "position:absolute;top:0;left:" + Math.random() * 100 + "%;width:10px;height:16px;background:" + colors[i % 5] + ";animation:wfall " + (2 + Math.random() * 3) + "s linear " + Math.random() * 2 + "s infinite";
    box.appendChild(c);
  }
  var cup = document.createElement("div");
  cup.textContent = "🏆";
  cup.style.cssText = "font-size:120px;animation:wpop .8s ease-out";
  var nm = document.createElement("div");
  nm.textContent = name;
  nm.style.cssText = "font-size:46px;font-weight:bold;color:#ffd700;animation:wglow 1.5s infinite";
  var tx = document.createElement("div");
  tx.textContent = "كسبان!";
  tx.style.cssText = "font-size:34px;font-weight:bold";
  var bt = document.createElement("button");
  bt.textContent = "تمام";
  bt.style.cssText = "margin-top:20px;font-size:20px;padding:10px 40px;border:0;border-radius:30px;background:#ffd700;font-weight:bold";
  bt.onclick = function () { box.remove(); };
  box.appendChild(cup); box.appendChild(nm); box.appendChild(tx); box.appendChild(bt);
  document.body.appendChild(box);
  setTimeout(function () { if (box.parentNode) box.remove(); }, 9000);
};
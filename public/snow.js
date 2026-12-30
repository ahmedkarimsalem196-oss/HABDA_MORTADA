(function () {
  var c = document.createElement("canvas");
  c.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:9999";
  document.body.appendChild(c);
  var x = c.getContext("2d"), W, H, flakes = [];
  function size() { W = c.width = innerWidth; H = c.height = innerHeight; }
  size();
  addEventListener("resize", size);
  for (var i = 0; i < 90; i++) {
    flakes.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 3 + 1, s: Math.random() + 0.5, d: Math.random() * 6.28 });
  }
  (function draw() {
    x.clearRect(0, 0, W, H);
    x.fillStyle = "rgba(255,255,255,0.85)";
    flakes.forEach(function (f) {
      f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.6;
      if (f.y > H) { f.y = -5; f.x = Math.random() * W; }
      x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.28); x.fill();
    });
    requestAnimationFrame(draw);
  })();
  var b = document.createElement("div");
  b.textContent = "🎄 كل سنة وانتم طيبين 2027 ❄️";
  b.style.cssText = "position:fixed;top:0;left:0;width:100%;text-align:center;padding:5px;background:rgba(10,30,80,.75);color:#fff;font:bold 15px sans-serif;z-index:9998;pointer-events:none";
  document.body.appendChild(b);
})();
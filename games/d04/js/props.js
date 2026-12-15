// 机の上の小物の絵（紙皿のビーズ、色紙の切れはし、影）
'use strict';
var PROPS = (function () {
  function plate() {
    var S = 512, c = document.createElement('canvas'); c.width = S; c.height = S;
    var x = c.getContext('2d'), cx = S / 2, cy = S / 2, R = S * 0.44;
    // 影（左下へ）
    var sg = x.createRadialGradient(cx - 22, cy + 30, R * 0.7, cx - 22, cy + 30, R * 1.08);
    sg.addColorStop(0, 'rgba(40,25,10,0.45)'); sg.addColorStop(1, 'rgba(40,25,10,0)');
    x.fillStyle = sg; x.beginPath(); x.arc(cx - 22, cy + 30, R * 1.08, 0, Math.PI * 2); x.fill();
    // 紙皿
    var g = x.createRadialGradient(cx + 30, cy - 40, R * 0.1, cx, cy, R);
    g.addColorStop(0, '#fbfaf6'); g.addColorStop(0.62, '#efece4'); g.addColorStop(0.7, '#f7f5ef'); g.addColorStop(0.86, '#fdfcf8'); g.addColorStop(1, '#e3ded2');
    x.fillStyle = g; x.beginPath();
    for (var i = 0; i <= 72; i++) {
      var a = i / 72 * Math.PI * 2, rr = R * (1 + 0.012 * Math.sin(i * 6.0));
      if (i === 0) x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); else x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    x.fill();
    // 縁のひだ
    x.strokeStyle = 'rgba(150,140,120,0.18)'; x.lineWidth = 2;
    for (i = 0; i < 72; i++) {
      var b = i / 72 * Math.PI * 2;
      x.beginPath(); x.moveTo(cx + Math.cos(b) * R * 0.72, cy + Math.sin(b) * R * 0.72); x.lineTo(cx + Math.cos(b) * R * 0.98, cy + Math.sin(b) * R * 0.98); x.stroke();
    }
    x.strokeStyle = 'rgba(140,130,110,0.25)'; x.lineWidth = 3;
    x.beginPath(); x.arc(cx, cy, R * 0.68, 0, Math.PI * 2); x.stroke();
    // 皿の中のビーズ・スパンコール・色紙
    var rnd = U.rng(77);
    var list = [];
    for (i = 0; i < 46; i++) {
      var aa = rnd() * Math.PI * 2, rd = Math.sqrt(rnd()) * R * 0.55;
      var shape = [0, 0, 0, 1, 2, 3, 4, 5][Math.floor(rnd() * 8)];
      list.push([cx + Math.cos(aa) * rd, cy + Math.sin(aa) * rd, shape, Math.floor(rnd() * 8), rnd() * 6]);
    }
    list.sort(function (A, B) { return (A[2] >= 3 ? 0 : 1) - (B[2] >= 3 ? 0 : 1); });
    list.forEach(function (it) {
      var sz = GLUE.SHAPES[it[2]].size, r = sz / 2 / 0.2 * S;
      // 小さな影
      x.fillStyle = 'rgba(60,40,20,0.25)';
      x.beginPath(); x.ellipse(it[0] - r * 0.25, it[1] + r * 0.35, r * 0.95, r * 0.8, 0, 0, Math.PI * 2); x.fill();
      GLUE.drawItem(x, it[2], GLUE.COLORS[it[3]], it[0], it[1], r, it[4]);
    });
    return c;
  }
  function scraps() {
    var Wd = 512, H = 384, c = document.createElement('canvas'); c.width = Wd; c.height = H;
    var x = c.getContext('2d');
    var rnd = U.rng(19);
    // 大きめの色紙（使いかけ）
    var sheets = [['#f7d23a', -0.25], ['#5ec4f0', 0.18], ['#f070b0', -0.05]];
    sheets.forEach(function (s, k) {
      x.save();
      x.translate(Wd * (0.35 + k * 0.12), H * (0.42 + k * 0.06)); x.rotate(s[1]);
      x.fillStyle = 'rgba(50,30,15,0.28)'; x.fillRect(-120 - 8, -95 + 10, 230, 180);
      x.fillStyle = s[0];
      x.beginPath(); x.moveTo(-120, -95); x.lineTo(110, -95); x.lineTo(110, 40); x.lineTo(60, 85); x.lineTo(-120, 85); x.closePath(); x.fill();
      var gg = x.createLinearGradient(-120, -95, 110, 85); gg.addColorStop(0, 'rgba(255,255,255,0.16)'); gg.addColorStop(1, 'rgba(0,0,0,0.08)');
      x.fillStyle = gg; x.fill();
      x.restore();
    });
    // 切れはし
    for (var i = 0; i < 16; i++) {
      var px = Wd * (0.1 + rnd() * 0.8), py = H * (0.12 + rnd() * 0.78);
      var sh = 3 + Math.floor(rnd() * 3), r = 18 + rnd() * 16;
      x.fillStyle = 'rgba(50,30,15,0.22)';
      x.beginPath(); x.ellipse(px - 6, py + 8, r * 0.9, r * 0.75, 0, 0, Math.PI * 2); x.fill();
      GLUE.drawItem(x, sh, GLUE.COLORS[Math.floor(rnd() * 8)], px, py, r, rnd() * 6);
    }
    return c;
  }
  function blob() {
    var S = 128, c = document.createElement('canvas'); c.width = S; c.height = S;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.5, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    return c;
  }
  return { plate: plate, scraps: scraps, blob: blob };
})();

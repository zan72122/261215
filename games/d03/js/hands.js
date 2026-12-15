'use strict';
// 職人さんの手（白衣のそで）と包丁
(function () {
  const G = window.G;
  const H = G.hands = {};
  const SKIN = [240, 200, 168], SKIN_D = [214, 160, 126];

  // 腕：肩（画面の外）から手首まで。白衣のそでは腕まくりして、前腕は肌が見える
  function arm(ctx, sx, sy, wx, wy, s) {
    const dx = wx - sx, dy = wy - sy, d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
    const fl = Math.min(d * 0.45, 230 * s); // 前腕の長さ
    const ex = wx - ux * fl, ey = wy - uy * fl;
    // 前腕（肌）
    const wE = 27 * s, wW = 19 * s;
    let g = ctx.createLinearGradient(ex + nx * wE, ey + ny * wE, ex - nx * wE, ey - ny * wE);
    g.addColorStop(0, G.rgb(G.lighten(SKIN, 0.1))); g.addColorStop(0.45, G.rgb(SKIN)); g.addColorStop(1, G.rgb(SKIN_D));
    ctx.fillStyle = g;
    const mx = ex + ux * fl * 0.35, my = ey + uy * fl * 0.35;
    ctx.beginPath();
    ctx.moveTo(ex + nx * wE, ey + ny * wE);
    ctx.quadraticCurveTo(mx + nx * (wE + 3 * s), my + ny * (wE + 3 * s), wx + nx * wW, wy + ny * wW);
    ctx.lineTo(wx - nx * wW, wy - ny * wW);
    ctx.quadraticCurveTo(mx - nx * (wE + 1 * s), my - ny * (wE + 1 * s), ex - nx * wE, ey - ny * wE);
    ctx.closePath(); ctx.fill();
    // 腕まくりした白衣のそで
    const w0 = 40 * s, w1 = 34 * s;
    const cx2 = ex + ux * 10 * s, cy2 = ey + uy * 10 * s;
    g = ctx.createLinearGradient(cx2 + nx * w1, cy2 + ny * w1, cx2 - nx * w1, cy2 - ny * w1);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#f4f4f1'); g.addColorStop(0.8, '#dcdcd8'); g.addColorStop(1, '#b9bcc2');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(sx + nx * w0, sy + ny * w0);
    ctx.lineTo(cx2 + nx * w1, cy2 + ny * w1);
    ctx.quadraticCurveTo(cx2 + ux * 8 * s, cy2 + uy * 8 * s, cx2 - nx * w1, cy2 - ny * w1);
    ctx.lineTo(sx - nx * w0, sy - ny * w0);
    ctx.closePath(); ctx.fill();
    // まくった折り返し
    ctx.strokeStyle = 'rgba(150,155,165,0.5)'; ctx.lineWidth = 2 * s;
    for (let k = 0; k < 3; k++) {
      const px = cx2 - ux * (6 + k * 11) * s, py = cy2 - uy * (6 + k * 11) * s;
      ctx.beginPath();
      ctx.moveTo(px + nx * w1, py + ny * w1);
      ctx.quadraticCurveTo(px + ux * 6 * s, py + uy * 6 * s, px - nx * w1, py - ny * w1);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(160,165,175,0.35)'; ctx.lineWidth = 2;
    for (let k = 1; k < 3; k++) {
      const t = 0.3 + k * 0.2;
      const px = sx + (cx2 - sx) * t, py = sy + (cy2 - sy) * t;
      ctx.beginPath();
      ctx.moveTo(px + nx * w0 * 0.8, py + ny * w0 * 0.8);
      ctx.quadraticCurveTo(px + ux * 14, py + uy * 14, px - nx * w0 * 0.2, py - ny * w0 * 0.2);
      ctx.stroke();
    }
  }

  function capsule(ctx, x0, y0, x1, y1, w) {
    ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }

  // 手のひらを下にした手（指は -x の方向）。side=1 右手、-1 左手（親指の側が変わる）
  function flatHand(ctx, x, y, ang, s, side) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s * side);
    const g = ctx.createLinearGradient(0, -40, 0, 40);
    g.addColorStop(0, G.rgb(G.lighten(SKIN, 0.12))); g.addColorStop(0.6, G.rgb(SKIN)); g.addColorStop(1, G.rgb(SKIN_D));
    ctx.strokeStyle = g; ctx.fillStyle = g;
    // 親指
    capsule(ctx, -8, 24, -46, 42, 21);
    // 手の甲
    ctx.beginPath();
    ctx.moveTo(4, -24);
    ctx.quadraticCurveTo(-30, -36, -64, -34);
    ctx.lineTo(-68, 30);
    ctx.quadraticCurveTo(-30, 34, 4, 26);
    ctx.closePath(); ctx.fill();
    // 指
    const F = [[-27, 54, -3], [-9, 60, -1], [9, 57, 1], [25, 46, 3]];
    for (const [fy, len, bend] of F) capsule(ctx, -58, fy, -58 - len, fy + bend, 17);
    // 爪
    ctx.fillStyle = 'rgba(250,222,214,0.95)';
    for (const [fy, len, bend] of F) {
      ctx.beginPath(); ctx.ellipse(-58 - len + 4, fy + bend, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(-50, 44, 6, 5.5, 0.4, 0, Math.PI * 2); ctx.fill();
    // 関節のしわ
    ctx.strokeStyle = 'rgba(170,110,90,0.35)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    for (const [fy, len] of F) {
      ctx.beginPath(); ctx.moveTo(-58 - len * 0.45, fy - 5); ctx.lineTo(-58 - len * 0.45, fy + 5); ctx.stroke();
      ctx.beginPath(); ctx.arc(-60, fy, 5, -1.2, 1.2); ctx.stroke();
    }
    // 指の間の影
    ctx.strokeStyle = 'rgba(160,100,80,0.3)'; ctx.lineWidth = 1.2;
    for (const fy of [-18, 0, 17]) { ctx.beginPath(); ctx.moveTo(-60, fy); ctx.lineTo(-90, fy); ctx.stroke(); }
    ctx.restore();
  }

  // にぎった手（柄を持つ）
  function fist(ctx, x, y, ang, s) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
    const g = ctx.createLinearGradient(0, -34, 0, 34);
    g.addColorStop(0, G.rgb(G.lighten(SKIN, 0.12))); g.addColorStop(0.6, G.rgb(SKIN)); g.addColorStop(1, G.rgb(SKIN_D));
    ctx.fillStyle = g;
    ctx.beginPath(); G.roundRect(ctx, -34, -30, 64, 58, 20); ctx.fill();
    // 指の節
    ctx.fillStyle = G.rgb(G.lighten(SKIN, 0.06));
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(-36, -20 + k * 13.5, 9, 7.5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = 'rgba(170,110,90,0.4)'; ctx.lineWidth = 1.3;
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-44, -27 + k * 13.5); ctx.lineTo(-24, -27 + k * 13.5); ctx.stroke(); }
    // 親指
    ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(10, -26); ctx.quadraticCurveTo(-14, -34, -30, -26); ctx.stroke();
    ctx.fillStyle = 'rgba(250,222,214,0.9)';
    ctx.beginPath(); ctx.ellipse(-30, -27, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  H.drawArmFlat = function (ctx, sx, sy, x, y, ang, s, side) {
    const wx = x + Math.cos(ang) * 10 * s, wy = y + Math.sin(ang) * 10 * s;
    arm(ctx, sx, sy, wx, wy, s);
    flatHand(ctx, x, y, ang, s, side);
  };

  // 包丁：前の刃の線が x にあり、刃の下が yb
  H.drawKnife = function (ctx, L, x, yb, alpha) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const BH = 188, dvx = 40, dvy = -54;
    const yt = yb - BH;
    // 刃の影（板の上）
    if (yb > L.rodBase - 30) {
      ctx.fillStyle = 'rgba(60,35,15,0.16)';
      ctx.beginPath(); ctx.ellipse(x + 30, L.rodBase + 6, 40, 6, -0.3, 0, Math.PI * 2); ctx.fill();
    }
    // 刃
    let g = ctx.createLinearGradient(x, yt, x + dvx, yt + dvy + 60);
    g.addColorStop(0, '#eef1f4'); g.addColorStop(0.4, '#c7cdd4'); g.addColorStop(1, '#9aa2ac');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, yt); ctx.lineTo(x, yb); ctx.lineTo(x + dvx, yb + dvy); ctx.lineTo(x + dvx, yt + dvy);
    ctx.closePath(); ctx.fill();
    // 刃先の光
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.moveTo(x, yb - 12); ctx.lineTo(x, yb); ctx.lineTo(x + dvx, yb + dvy); ctx.lineTo(x + dvx, yb + dvy - 12); ctx.closePath(); ctx.fill();
    // 映り込み
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(x + 8, yt + 20); ctx.lineTo(x + 8, yb - 40); ctx.lineTo(x + 14, yb - 48); ctx.lineTo(x + 14, yt + 12); ctx.closePath(); ctx.fill();
    // 峰
    ctx.strokeStyle = '#6d747d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, yt); ctx.lineTo(x + dvx, yt + dvy); ctx.stroke();
    ctx.strokeStyle = 'rgba(80,88,98,0.6)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x, yt); ctx.lineTo(x, yb); ctx.stroke();
    // 柄（奥へのびる）
    const ux = dvx / Math.hypot(dvx, dvy), uy = dvy / Math.hypot(dvx, dvy);
    const hx0 = x + dvx, hy0 = yt + dvy + 26;
    const hx1 = hx0 + ux * 120, hy1 = hy0 + uy * 120;
    ctx.strokeStyle = '#8c949e'; ctx.lineWidth = 12; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(hx0 - ux * 6, hy0 - uy * 6); ctx.lineTo(hx0 + ux * 14, hy0 + uy * 14); ctx.stroke();
    g = ctx.createLinearGradient(hx0 - uy * 10, hy0 + ux * 10, hx0 + uy * 10, hy0 - ux * 10);
    g.addColorStop(0, '#8a5a32'); g.addColorStop(0.5, '#c89462'); g.addColorStop(1, '#6e4426');
    ctx.strokeStyle = g; ctx.lineWidth = 20; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx0 + ux * 14, hy0 + uy * 14); ctx.lineTo(hx1, hy1); ctx.stroke();
    // 腕と手
    const fx = hx0 + ux * 74, fy = hy0 + uy * 74;
    const ang = Math.atan2(uy, ux);
    arm(ctx, L.Wd + 120, fy - 230, fx + ux * 24 + 6, fy + uy * 24 - 8, 1);
    fist(ctx, fx, fy, ang + Math.PI, 1.0);
    ctx.restore();
  };

  // 打ち粉をつまんだ手
  H.drawPinch = function (ctx, L, x, y) {
    arm(ctx, L.Wd + 120, y - 170, x + 30, y - 18, 1);
    fist(ctx, x, y, -0.4, 0.95);
  };
})();

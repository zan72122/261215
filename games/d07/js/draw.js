'use strict';
// ---------- d07 drawings of real Hokkaido things (side view figures on the map) ----------
// All figures: local units ~ world px, facing right, feet / ground at y = 0.
const TAU = Math.PI * 2;
function lg(g, x0, y0, x1, y1, stops) { const r = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => r.addColorStop(s[0], s[1])); return r; }
function rg(g, x, y, r0, x1, y1, r1, stops) { const r = g.createRadialGradient(x, y, r0, x1, y1, r1); stops.forEach(s => r.addColorStop(s[0], s[1])); return r; }
function ell(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU); }
function groundShadow(g, x, y, rx, ry, a) {
  g.save(); g.translate(x + rx * 0.18, y + ry * 0.2); g.scale(1, ry / rx);
  g.fillStyle = rg(g, 0, 0, 0, 0, 0, rx, [[0, 'rgba(20,25,20,' + (0.38 * a) + ')'], [0.6, 'rgba(20,25,20,' + (0.18 * a) + ')'], [1, 'rgba(20,25,20,0)']]);
  g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore();
}
function limb(g, x0, y0, x1, y1, c1, c2, w, split) {
  const sp = split == null ? 0.45 : split, mx = x0 + (x1 - x0) * sp, my = y0 + (y1 - y0) * sp;
  g.lineCap = 'round';
  g.strokeStyle = c1; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(mx, my); g.stroke();
  g.strokeStyle = c2; g.lineWidth = w * 0.62; g.beginPath(); g.moveTo(mx, my); g.lineTo(x1, y1); g.stroke();
}

// ---- Ezo red fox ----
function drawFox(g, ph, o) {
  o = o || {};
  const s1 = Math.sin(ph) * (o.walk || 0), s2 = Math.sin(ph + Math.PI) * (o.walk || 0);
  const bob = Math.abs(Math.sin(ph)) * 1.5 * (o.walk || 0);
  g.save(); g.translate(0, -bob);
  // tail
  g.save(); g.translate(-27, -31); g.rotate(-0.12 + Math.sin(ph * 0.5) * 0.08 + (o.tailUp || 0));
  g.beginPath(); g.moveTo(0, -5); g.bezierCurveTo(-14, -12, -34, -9, -43, 3); g.bezierCurveTo(-47, 12, -40, 16, -33, 11); g.bezierCurveTo(-24, 5, -10, 8, 2, 6); g.closePath();
  g.fillStyle = lg(g, 0, -12, 0, 14, [[0, '#d8803a'], [0.6, '#c4652a'], [1, '#9c4c1e']]); g.fill();
  g.save(); g.clip(); ell(g, -42, 8, 9, 8, 0.3); g.fillStyle = '#f7f1e6'; g.fill(); g.restore();
  g.restore();
  // far legs
  limb(g, -19, -26, -21 + s2 * 7, 0, '#8e4a1e', '#241c17', 5.6, 0.4);
  limb(g, 14, -25, 16 + s1 * 7, 0, '#8e4a1e', '#241c17', 5, 0.35);
  // body
  g.beginPath(); g.moveTo(-31, -30); g.bezierCurveTo(-29, -43, 0, -43, 18, -39); g.bezierCurveTo(27, -37, 29, -27, 24, -20);
  g.bezierCurveTo(10, -18, -14, -18, -25, -20); g.bezierCurveTo(-33, -22, -34, -27, -31, -30); g.closePath();
  g.fillStyle = lg(g, 0, -43, 0, -18, [[0, '#bd5b24'], [0.4, '#dc7e36'], [0.8, '#e9a565'], [1, '#f2d2a6']]); g.fill();
  // near legs
  limb(g, -17, -24, -19 + s1 * 7, 0, '#d0712f', '#2b221c', 6.2, 0.38);
  limb(g, 16, -23, 18 + s2 * 7, 0, '#d0712f', '#2b221c', 5.6, 0.33);
  ell(g, -19 + s1 * 7 + 1.5, -1, 3, 1.7); g.fillStyle = '#231b16'; g.fill();
  ell(g, 18 + s2 * 7 + 1.5, -1, 2.8, 1.6); g.fill();
  // chest
  g.beginPath(); g.moveTo(15, -37); g.bezierCurveTo(24, -35, 29, -28, 26, -20); g.bezierCurveTo(21, -19, 17, -23, 15, -29); g.closePath();
  g.fillStyle = '#f6efe2'; g.fill();
  // head
  g.save(); g.translate(23, -39); g.rotate(o.head || 0);
  g.beginPath(); g.moveTo(1, -7); g.lineTo(-1, -22); g.lineTo(8, -11); g.closePath(); g.fillStyle = '#3a2a21'; g.fill();
  g.beginPath(); g.moveTo(5, -8); g.lineTo(7.5, -23.5); g.lineTo(14, -10); g.closePath(); g.fillStyle = '#cf6d2c'; g.fill();
  g.beginPath(); g.moveTo(7, -10); g.lineTo(8, -19); g.lineTo(11.5, -10.5); g.closePath(); g.fillStyle = '#f4d9bd'; g.fill();
  g.beginPath(); g.moveTo(6.5, -19); g.lineTo(7.5, -23.5); g.lineTo(9.6, -19.5); g.closePath(); g.fillStyle = '#2a1f19'; g.fill();
  ell(g, 6, -4, 10.5, 8); g.fillStyle = rg(g, 3, -8, 1, 6, -4, 11, [[0, '#e58f45'], [1, '#c4632a']]); g.fill();
  g.beginPath(); g.moveTo(11, -8.5); g.quadraticCurveTo(21, -6.5, 24.5, -2.5); g.quadraticCurveTo(21, 1.5, 11, 1.5); g.closePath(); g.fillStyle = '#d6762f'; g.fill();
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(12, 6, 23, -1); g.quadraticCurveTo(14, 2.5, 4, -1.5); g.closePath(); g.fillStyle = '#f8f1e6'; g.fill();
  ell(g, 10.5, -6, 1.9, 1.3, -0.2); g.fillStyle = '#20140c'; g.fill();
  ell(g, 11, -6.4, 0.5, 0.4); g.fillStyle = '#fff'; g.fill();
  ell(g, 24.3, -2.6, 1.8, 1.5); g.fillStyle = '#17110d'; g.fill();
  g.restore();
  g.restore();
}

// ---- red-crowned crane (tancho) ----
function craneWing(g, w, far) {
  g.save(); g.translate(2, -60); g.rotate(-w * (far ? 1.05 : 1.3) - 0.1);
  g.beginPath(); g.moveTo(4, 2); g.bezierCurveTo(-10, -8, -34, -14, -56, -10); g.lineTo(-50, -5);
  g.bezierCurveTo(-46, 0, -40, 2, -36, 3); g.lineTo(-30, 6); g.lineTo(-24, 6); g.lineTo(-18, 9); g.lineTo(-10, 8); g.bezierCurveTo(-4, 9, 2, 8, 4, 2); g.closePath();
  g.fillStyle = far ? '#e6eaee' : lg(g, 0, -14, 0, 10, [[0, '#ffffff'], [1, '#e2e6ea']]); g.fill();
  g.save(); g.clip(); g.strokeStyle = '#1c1c1f'; g.lineWidth = 7; g.beginPath(); g.moveTo(-50, 2); g.bezierCurveTo(-38, 8, -20, 12, 0, 10); g.stroke(); g.restore();
  g.restore();
}
function drawCrane(g, ph, o) {
  o = o || {};
  const wing = o.wing || 0, fly = o.fly || 0, nb = o.neck || 0;
  g.save(); g.translate(0, -(o.jump || 0));
  if (fly < 0.5) {
    g.strokeStyle = '#3e3e3c'; g.lineWidth = 2.3; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-3, -44); g.lineTo(-5 + (o.step || 0), -22); g.lineTo(-4 + (o.step || 0), 0); g.stroke();
    g.beginPath(); g.moveTo(3, -44); g.lineTo(5, -22); g.lineTo(6, 0); g.stroke();
    g.lineWidth = 1.3; g.beginPath(); g.moveTo(-8 + (o.step || 0), 0); g.lineTo(0 + (o.step || 0), 0); g.moveTo(2, 0); g.lineTo(11, 0); g.stroke();
  } else {
    g.strokeStyle = '#3e3e3c'; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-14, -52); g.lineTo(-44, -50); g.stroke();
  }
  if (wing > 0) craneWing(g, wing, true);
  // tail bustle
  g.beginPath(); g.moveTo(-17, -57); g.bezierCurveTo(-29, -60, -38, -54, -41, -45); g.lineTo(-36, -47); g.lineTo(-37, -42); g.lineTo(-31, -44);
  g.bezierCurveTo(-25, -45, -20, -47, -14, -50); g.closePath(); g.fillStyle = '#1b1b1e'; g.fill();
  // body
  g.beginPath(); g.moveTo(-25, -52); g.bezierCurveTo(-22, -67, 8, -71, 18, -62); g.bezierCurveTo(24, -56, 18, -46, 5, -44); g.bezierCurveTo(-9, -42, -21, -44, -25, -52); g.closePath();
  g.fillStyle = lg(g, -10, -70, 0, -43, [[0, '#ffffff'], [0.6, '#f3f5f7'], [1, '#cfd6dd']]); g.fill();
  // neck
  const hx = 23 + (fly ? 16 : 0), hy = -96 + nb * 14 + (fly ? 30 : 0);
  g.lineCap = 'round'; g.strokeStyle = '#1e1e21'; g.lineWidth = 6.2;
  g.beginPath(); g.moveTo(12, -61); g.bezierCurveTo(21 + nb * 6, -70, 13 + nb * 8, -83 + nb * 10, hx, hy); g.stroke();
  g.strokeStyle = '#ffffff'; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(hx - 6, hy + 3); g.bezierCurveTo(13 + nb * 8 - 3, -82 + nb * 10, 15 + nb * 5, -72, 14, -66); g.stroke();
  // head
  g.save(); g.translate(hx, hy); g.rotate(nb * 0.5 + (fly ? 0.15 : 0));
  ell(g, 0, 0, 6.6, 5); g.fillStyle = '#1e1e21'; g.fill();
  ell(g, -4.2, 1.2, 3.6, 3.4); g.fillStyle = '#ffffff'; g.fill();
  ell(g, -0.2, -3.4, 3.8, 2.3); g.fillStyle = '#d9262b'; g.fill();
  g.beginPath(); g.moveTo(5, -1.6); g.lineTo(19, 1.4); g.lineTo(5, 2.2); g.closePath(); g.fillStyle = '#8e9378'; g.fill();
  ell(g, 2.2, -0.8, 0.9, 0.9); g.fillStyle = '#d8d2b0'; g.fill();
  g.restore();
  if (wing > 0) craneWing(g, wing, false);
  g.restore();
}

// ---- spotted seal pup on the drift ice ----
function drawSeal(g, ph, o) {
  o = o || {};
  const roll = o.roll || 0;
  g.save(); g.rotate(roll * 0.15);
  g.beginPath(); g.moveTo(-24, -3); g.lineTo(-32, -9); g.lineTo(-29, -1); g.closePath(); g.fillStyle = '#c4c8c9'; g.fill();
  g.beginPath(); g.moveTo(-25, -3); g.bezierCurveTo(-22, -15, 0, -18, 12, -14); g.bezierCurveTo(19, -10, 19, -2, 12, 0); g.bezierCurveTo(0, 2, -16, 2, -25, -3); g.closePath();
  g.fillStyle = rg(g, -6, -14, 2, -4, -8, 28, [[0, '#ffffff'], [0.7, '#eef0ef'], [1, '#cfd3d4']]); g.fill();
  ell(g, 3, -1.5, 4.5, 2, 0.5); g.fillStyle = '#d7dadb'; g.fill();
  g.save(); g.translate(12, -14); g.rotate((o.look || 0) * 0.35 - 0.1);
  ell(g, 0, 0, 10, 9.2); g.fillStyle = rg(g, -3, -4, 1, 0, 0, 11, [[0, '#ffffff'], [1, '#dcdfe0']]); g.fill();
  ell(g, 1.5, -1.6, 2.5, 2.7); g.fillStyle = '#16181b'; g.fill();
  ell(g, 7, -1.2, 2.2, 2.5); g.fill();
  ell(g, 2.1, -2.5, 0.8, 0.8); g.fillStyle = '#fff'; g.fill(); ell(g, 7.5, -2.2, 0.7, 0.7); g.fill();
  ell(g, 5.6, 3, 1.6, 1.1); g.fillStyle = '#3a3a3e'; g.fill();
  g.strokeStyle = 'rgba(120,120,125,0.7)'; g.lineWidth = 0.4;
  g.beginPath(); g.moveTo(4, 4); g.lineTo(-2, 5); g.moveTo(4, 4.5); g.lineTo(-1.5, 6.6); g.moveTo(7.5, 4); g.lineTo(12, 5); g.moveTo(7.5, 4.6); g.lineTo(11.5, 6.6); g.stroke();
  g.restore(); g.restore();
}

// ---- long-tailed tit (shima-enaga), Hokkaido form with an all-white head ----
function drawEnaga(g, r, flap) {
  g.save();
  g.lineCap = 'round';
  // long tail, angled down and back
  g.strokeStyle = '#26201e'; g.lineWidth = r * 0.36; g.beginPath(); g.moveTo(-r * 0.55, -r * 0.7); g.lineTo(-r * 2.3, r * 0.55); g.stroke();
  g.strokeStyle = 'rgba(245,242,236,0.95)'; g.lineWidth = r * 0.09; g.beginPath(); g.moveTo(-r * 0.7, -r * 0.88); g.lineTo(-r * 2.35, r * 0.33); g.stroke();
  // body (round fluffy ball)
  ell(g, 0, -r, r * 1.08, r * 0.98); g.fillStyle = rg(g, -r * 0.1, -r * 1.45, r * 0.1, 0, -r, r * 1.15, [[0, '#ffffff'], [0.7, '#f4f1ed'], [1, '#d3cdc6']]); g.fill();
  g.strokeStyle = 'rgba(90,90,105,0.5)'; g.lineWidth = r * 0.08; g.stroke();
  // back and wing along the rear of the ball: black with a pinkish-brown band
  g.save(); g.translate(-r * 0.1, -r); g.rotate(-flap * 1.1);
  g.beginPath(); g.moveTo(-r * 0.05, -r * 0.92); g.bezierCurveTo(-r * 0.55, -r * 0.85, -r * 1.05, -r * 0.35, -r * 1.02, r * 0.25);
  g.bezierCurveTo(-r * 0.75, r * 0.35, -r * 0.5, r * 0.05, -r * 0.42, -r * 0.25); g.bezierCurveTo(-r * 0.35, -r * 0.55, -r * 0.2, -r * 0.75, -r * 0.05, -r * 0.92); g.closePath();
  g.fillStyle = '#2b2422'; g.fill();
  g.beginPath(); g.moveTo(-r * 0.15, -r * 0.82); g.bezierCurveTo(-r * 0.5, -r * 0.7, -r * 0.62, -r * 0.45, -r * 0.62, -r * 0.2);
  g.lineWidth = r * 0.17; g.strokeStyle = '#c49a8e'; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = r * 0.05; g.beginPath(); g.moveTo(-r * 0.95, -r * 0.1); g.lineTo(-r * 0.6, r * 0.12); g.stroke();
  g.restore();
  // face
  ell(g, r * 0.52, -r * 1.3, r * 0.15, r * 0.16); g.fillStyle = '#111'; g.fill();
  ell(g, r * 0.56, -r * 1.35, r * 0.05, r * 0.05); g.fillStyle = '#fff'; g.fill();
  g.beginPath(); g.moveTo(r * 1.02, -r * 1.16); g.lineTo(r * 1.26, -r * 1.07); g.lineTo(r * 1.0, -r * 0.99); g.closePath(); g.fillStyle = '#1a1716'; g.fill();
  g.strokeStyle = '#3c302b'; g.lineWidth = r * 0.08; g.beginPath(); g.moveTo(-r * 0.15, -r * 0.08); g.lineTo(-r * 0.25, r * 0.15); g.moveTo(r * 0.2, -r * 0.06); g.lineTo(r * 0.18, r * 0.15); g.stroke();
  g.restore();
}

// ---- white birch tree ----
function drawBirch(g, leaf, leafCol, snow) {
  g.lineCap = 'round';
  const br = [[0, -40, -26, -62, 1.8], [0, -52, 24, -74, 1.6], [0, -66, -16, -84, 1.3], [0, -74, 14, -92, 1.2], [-12, -56, -32, -58, 1]];
  g.strokeStyle = '#6b5f58'; br.forEach(b => { g.lineWidth = b[4]; g.beginPath(); g.moveTo(b[0], b[1]); g.quadraticCurveTo((b[0] + b[2]) / 2, b[1] - 4, b[2], b[3]); g.stroke(); });
  g.beginPath(); g.moveTo(-2.6, 0); g.lineTo(-1.2, -92); g.lineTo(1.2, -92); g.lineTo(2.6, 0); g.closePath();
  g.fillStyle = lg(g, -3, 0, 3, 0, [[0, '#f4f1ea'], [0.55, '#dedad1'], [1, '#9e978b']]); g.fill();
  g.strokeStyle = 'rgba(80,72,64,0.6)'; g.lineWidth = 0.6; g.stroke();
  g.fillStyle = '#2f2a27';
  [[-6, 2.2], [-15, 1.6], [-27, 2], [-36, 1.4], [-47, 1.8], [-58, 1.3], [-69, 1.5], [-80, 1.1]].forEach(m => g.fillRect(-2.4, m[0], 3.2, m[1] * 0.7));
  if (snow > 0) {
    g.strokeStyle = 'rgba(255,255,255,' + snow + ')'; g.lineWidth = 2;
    br.forEach(b => { g.beginPath(); g.moveTo(b[0], b[1] - 1.5); g.quadraticCurveTo((b[0] + b[2]) / 2, b[1] - 5.5, b[2], b[3] - 1.5); g.stroke(); });
  }
  if (leaf > 0) {
    g.globalAlpha = leaf;
    const pts = [[-22, -64], [-12, -70], [20, -76], [10, -80], [-14, -86], [12, -94], [0, -98], [-28, -58], [24, -68], [4, -86], [-6, -78]];
    pts.forEach((p, i) => { ell(g, p[0], p[1], 7, 5.5); g.fillStyle = rg(g, p[0] - 2, p[1] - 2, 0, p[0], p[1], 8, [[0, leafCol[0]], [1, leafCol[1]]]); g.fill(); });
    g.globalAlpha = 1;
  }
}

// ---- snowman (2 balls, bucket hat) ----
function drawSnowman(g, melt) {
  const m = melt || 0, sy = 1 - m * 0.55, sx = 1 + m * 0.25;
  g.save(); g.scale(sx, sy);
  ell(g, 0, -20, 21, 20); g.fillStyle = rg(g, -8, -30, 2, 0, -20, 24, [[0, '#ffffff'], [0.7, '#eef3f8'], [1, '#bfcfde']]); g.fill();
  ell(g, 0, -50, 14.5, 14); g.fillStyle = rg(g, -5, -56, 1, 0, -50, 16, [[0, '#ffffff'], [0.7, '#eef3f8'], [1, '#c3d2e0']]); g.fill();
  g.fillStyle = '#26231f';
  ell(g, -4.5, -53, 1.8, 2); g.fill(); ell(g, 5, -53, 1.8, 2); g.fill();
  [-5, -2.5, 0, 2.5, 5].forEach((x, i) => { ell(g, x, -45.5 + Math.abs(x) * 0.25, 1, 1); g.fill(); });
  ell(g, 0, -27, 1.6, 1.6); g.fill(); ell(g, 0, -18, 1.6, 1.6); g.fill();
  g.strokeStyle = '#6a4a2e'; g.lineWidth = 1.6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-13, -38); g.lineTo(-27, -48); g.moveTo(-22, -44.5); g.lineTo(-25, -51); g.moveTo(13, -38); g.lineTo(27, -46); g.moveTo(22, -43); g.lineTo(27, -40); g.stroke();
  g.save(); g.translate(1, -64); g.rotate(-0.12);
  g.beginPath(); g.moveTo(-9, 2); g.lineTo(-7, -10); g.lineTo(7, -10); g.lineTo(9, 2); g.closePath();
  g.fillStyle = lg(g, -9, 0, 9, 0, [[0, '#f0614a'], [0.55, '#d83c2c'], [1, '#a92a20']]); g.fill();
  ell(g, 0, -10, 7, 1.6); g.fillStyle = '#b22e22'; g.fill();
  g.restore();
  g.restore();
}

// ---- generic leafy tree crown (prerendered) ----
function makeCrown(cols, seed, r, petals) {
  const S = 3, c = mkCanvas(r * 2.6 * S, r * 2.3 * S), g = c.getContext('2d'), rnd = rng(seed);
  g.scale(S, S); g.translate(r * 1.3, r * 1.3);
  const blobs = [[0, 0, 1], [-0.55, 0.2, 0.7], [0.55, 0.18, 0.72], [-0.25, -0.45, 0.68], [0.3, -0.42, 0.66], [0, 0.35, 0.7], [-0.75, -0.1, 0.5], [0.78, -0.1, 0.5]];
  blobs.forEach(b => {
    const x = b[0] * r, y = b[1] * r, br = b[2] * r * 0.72;
    g.fillStyle = rg(g, x - br * 0.35, y - br * 0.4, br * 0.1, x, y, br, [[0, cols[1]], [0.55, cols[0]], [1, cols[2]]]);
    g.beginPath(); g.arc(x, y, br, 0, TAU); g.fill();
  });
  // speckle texture
  for (let i = 0; i < 160; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.95, x = Math.cos(a) * d * 1.05, y = Math.sin(a) * d * 0.85;
    g.fillStyle = rnd() < 0.5 ? cols[1] : cols[2]; g.globalAlpha = 0.5;
    g.beginPath(); g.arc(x, y, petals ? 0.9 : 1.2, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  c.r = r; c.S = S;
  return c;
}
function drawTreeTrunk(g, h, bare, snow) {
  g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(-2, -h * 0.5, -1.4, -h); g.lineTo(1.4, -h); g.quadraticCurveTo(2, -h * 0.5, 3, 0); g.closePath();
  g.fillStyle = lg(g, -3, 0, 3, 0, [[0, '#6e5440'], [1, '#3f2e22']]); g.fill();
  if (bare > 0) {
    g.globalAlpha = bare; g.strokeStyle = '#4f3c2e'; g.lineCap = 'round';
    const bs = [[-1, -h * 0.7, -16, -h - 10, 1.6], [1, -h * 0.75, 15, -h - 12, 1.6], [0, -h, -4, -h - 22, 1.4], [-8, -h - 3, -20, -h - 4, 0.9], [8, -h - 4, 18, -h - 2, 0.9], [-2, -h - 12, 8, -h - 20, 0.8]];
    bs.forEach(b => { g.lineWidth = b[4]; g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[2], b[3]); g.stroke(); });
    if (snow > 0) { g.strokeStyle = 'rgba(255,255,255,' + snow + ')'; g.lineWidth = 1.6; bs.slice(0, 3).forEach(b => { g.beginPath(); g.moveTo(b[0], b[1] - 1.2); g.lineTo(b[2], b[3] - 1.2); g.stroke(); }); }
    g.globalAlpha = 1;
  }
}

// ---- horse (Hidaka thoroughbred) ----
function drawHorse(g, o) {
  const c = o.col, graze = o.graze || 0, ph = o.ph || 0, walk = o.walk || 0, legL = o.legL || 1;
  const s1 = Math.sin(ph) * walk * 6, s2 = Math.sin(ph + Math.PI) * walk * 6;
  const by = -26 * legL;
  // tail
  g.save(); g.translate(-30, by - 14); g.rotate(0.35 + Math.sin((o.t || 0) * 2.2) * 0.12);
  g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-6, 6, -7, 18, -4, 26 * (o.tailL || 1)); g.lineTo(1, 22 * (o.tailL || 1)); g.bezierCurveTo(0, 12, 2, 6, 3, 1); g.closePath(); g.fillStyle = c.mane; g.fill();
  g.restore();
  // far legs
  limb(g, -24, by - 4, -26 + s2, 0, c.dark, c.leg, 5.2, 0.5); limb(g, 16, by - 4, 18 + s1, 0, c.dark, c.leg, 4.8, 0.5);
  // body
  g.beginPath(); g.moveTo(-32, by - 12); g.bezierCurveTo(-30, by - 26, 10, by - 28, 22, by - 22); g.bezierCurveTo(28, by - 16, 26, by - 4, 18, by);
  g.bezierCurveTo(4, by + 3, -18, by + 3, -28, by - 2); g.bezierCurveTo(-33, by - 5, -34, by - 9, -32, by - 12); g.closePath();
  g.fillStyle = lg(g, 0, by - 28, 0, by + 3, [[0, c.light], [0.5, c.body], [1, c.dark]]); g.fill();
  // near legs
  limb(g, -22, by - 2, -24 + s1, 0, c.body, c.leg, 5.8, 0.5); limb(g, 18, by - 2, 20 + s2, 0, c.body, c.leg, 5.2, 0.5);
  // neck + head
  const nA = lerp(0.62, 2.2, graze), nL = 30, sx = 18, sy = by - 17;
  const dx = Math.sin(nA), dy = -Math.cos(nA), px = Math.cos(nA), py = Math.sin(nA);
  const ex = sx + dx * nL, ey = sy + dy * nL;
  g.beginPath(); g.moveTo(sx - px * 7, sy - py * 7); g.lineTo(ex - px * 4, ey - py * 4); g.lineTo(ex + px * 4.5, ey + py * 4.5); g.lineTo(sx + px * 8, sy + py * 8); g.closePath();
  g.fillStyle = lg(g, sx, sy, ex, ey, [[0, c.body], [1, c.light]]); g.fill();
  g.beginPath(); g.moveTo(sx - px * 7, sy - py * 7); g.lineTo(ex - px * 4, ey - py * 4); g.lineTo(ex - px * 1.5 + dx * 2, ey - py * 1.5 + dy * 2); g.lineTo(sx - px * 3.5, sy - py * 3.5); g.closePath();
  g.fillStyle = c.mane; g.fill();
  g.save(); g.translate(ex, ey); g.rotate(lerp(0.95, 1.65, graze));
  g.beginPath(); g.moveTo(-4, -5); g.bezierCurveTo(4, -6.5, 15, -4.5, 19, -1); g.bezierCurveTo(20.5, 2.5, 17, 5, 13, 4.5); g.bezierCurveTo(5, 5.5, -3, 6, -5, 2); g.closePath();
  g.fillStyle = lg(g, 0, -6, 0, 6, [[0, c.light], [1, c.body]]); g.fill();
  ell(g, 17.5, 1.8, 3.2, 3); g.fillStyle = c.dark; g.fill();
  if (c.star) { ell(g, 4, -3.2, 2, 1.3); g.fillStyle = '#f4efe6'; g.fill(); }
  ell(g, 3.5, -1.2, 1.5, 1.2); g.fillStyle = '#1a1210'; g.fill();
  g.beginPath(); g.moveTo(-3.5, -4); g.lineTo(-4, -11); g.lineTo(0.5, -5); g.closePath(); g.fillStyle = c.body; g.fill();
  g.restore();
}
const HORSE_BAY = { body: '#7c4a2a', light: '#9a6038', dark: '#4e2c18', leg: '#1f1612', mane: '#1d1512', star: true };
const HORSE_FOAL = { body: '#a46a3e', light: '#c18552', dark: '#7a4b2a', leg: '#3a2a20', mane: '#5a3a26', star: false };

// ---- Holstein cow ----
function drawCow(g, o) {
  const graze = o.graze || 0, ph = o.ph || 0, walk = o.walk || 0, seed = o.seed || 1;
  const s1 = Math.sin(ph) * walk * 5, s2 = Math.sin(ph + Math.PI) * walk * 5;
  g.save(); g.translate(-28, -40); g.rotate(0.2 + Math.sin((o.t || 0) * 1.7) * 0.15);
  g.strokeStyle = '#efeae2'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-3, 12, -1, 24); g.stroke();
  ell(g, -1, 26, 2, 3.5); g.fillStyle = '#1a1716'; g.fill(); g.restore();
  limb(g, -22, -24, -23 + s2, 0, '#d9d4cc', '#cfc9c0', 5.5, 0.6); limb(g, 14, -24, 15 + s1, 0, '#d9d4cc', '#cfc9c0', 5.5, 0.6);
  const body = new Path2D();
  body.moveTo(-30, -38); body.bezierCurveTo(-30, -48, 14, -48, 22, -42); body.bezierCurveTo(27, -36, 26, -26, 20, -22); body.bezierCurveTo(4, -19, -18, -19, -27, -22); body.bezierCurveTo(-32, -26, -32, -33, -30, -38); body.closePath();
  g.fillStyle = lg(g, 0, -48, 0, -20, [[0, '#ffffff'], [0.7, '#f1eee8'], [1, '#cdc7bd']]); g.fill(body);
  g.save(); g.clip(body); const r = rng(seed); g.fillStyle = '#1d1b1b';
  for (let i = 0; i < 5; i++) { const x = -26 + r() * 46, y = -46 + r() * 22; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, d = 5 + r() * 6; k ? g.lineTo(x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d) : g.moveTo(x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d); } g.closePath(); g.fill(); }
  g.restore();
  ell(g, -6, -21, 5, 3); g.fillStyle = '#e9b4ad'; g.fill();
  limb(g, -20, -22, -21 + s1, 0, '#f3efe8', '#e3ddd3', 6, 0.6); limb(g, 16, -22, 17 + s2, 0, '#f3efe8', '#e3ddd3', 6, 0.6);
  g.fillStyle = '#2a2420'; ell(g, -21 + s1, -1, 3, 1.5); g.fill(); ell(g, 17 + s2, -1, 3, 1.5); g.fill();
  g.save(); g.translate(21, -40); g.rotate(-0.15 + graze * 1.1);
  g.beginPath(); g.moveTo(-4, -5); g.lineTo(6, -9); g.bezierCurveTo(12, -9, 16, -4, 16, 2); g.bezierCurveTo(16, 7, 12, 9, 8, 8); g.lineTo(-3, 6); g.closePath(); g.fillStyle = '#1e1c1c'; g.fill();
  g.beginPath(); g.moveTo(5, -8.5); g.lineTo(9, -8); g.lineTo(13, 2); g.lineTo(10, 3); g.closePath(); g.fillStyle = '#f5f2ec'; g.fill();
  ell(g, 13.5, 4.5, 3.6, 3.4); g.fillStyle = '#d9a8a0'; g.fill();
  ell(g, 4, -10, 4.5, 1.8, -0.3); g.fillStyle = '#1e1c1c'; g.fill();
  ell(g, 6.5, -3.5, 1.3, 1.1); g.fillStyle = '#0c0b0b'; g.fill();
  g.restore();
}

// ---- Ezo sika deer ----
function drawDeer(g, o) {
  const stag = o.stag, graze = o.graze || 0, ph = o.ph || 0, walk = o.walk || 0, winter = o.winter || 0;
  const s1 = Math.sin(ph) * walk * 7, s2 = Math.sin(ph + Math.PI) * walk * 7, by = -32;
  const body = winter > 0.5 ? '#7a6656' : '#9a6136', light = winter > 0.5 ? '#94806e' : '#b87a46', dark = winter > 0.5 ? '#54463b' : '#6c4222';
  limb(g, -20, by, -21 + s2, 0, dark, '#3e2e22', 4, 0.5); limb(g, 13, by, 14 + s1, 0, dark, '#3e2e22', 3.8, 0.5);
  g.beginPath(); g.moveTo(-26, by - 8); g.bezierCurveTo(-24, by - 20, 8, by - 22, 18, by - 16); g.bezierCurveTo(23, by - 11, 21, by - 2, 15, by + 1); g.bezierCurveTo(2, by + 3, -15, by + 3, -23, by); g.bezierCurveTo(-28, by - 2, -28, by - 5, -26, by - 8); g.closePath();
  g.fillStyle = lg(g, 0, by - 22, 0, by + 3, [[0, light], [0.6, body], [1, dark]]); g.fill();
  ell(g, -24, by - 9, 4.5, 6); g.fillStyle = '#f6f1e8'; g.fill(); g.strokeStyle = '#2a1e16'; g.lineWidth = 0.9; g.beginPath(); g.arc(-24, by - 9, 5, -1.9, 1.6); g.stroke();
  if (winter < 0.5) { g.fillStyle = 'rgba(250,240,220,0.75)'; for (let i = 0; i < 10; i++) { ell(g, -16 + (i % 5) * 7 + (i > 4 ? 3 : 0), by - 15 + (i > 4 ? 4 : 0), 1.2, 1); g.fill(); } }
  limb(g, -18, by + 1, -19 + s1, 0, body, '#3a2a20', 4.6, 0.5); limb(g, 15, by + 1, 16 + s2, 0, body, '#3a2a20', 4.2, 0.5);
  g.save(); g.translate(15, by - 15); g.rotate(-0.35 + graze * 1.5);
  g.beginPath(); g.moveTo(-3, 5); g.lineTo(2, -18); g.lineTo(8, -18); g.lineTo(8, 4); g.closePath(); g.fillStyle = lg(g, 0, -18, 0, 5, [[0, light], [1, body]]); g.fill();
  g.save(); g.translate(5, -19); g.rotate(0.9);
  g.beginPath(); g.moveTo(-4, -4); g.bezierCurveTo(4, -5, 12, -3, 15, 0); g.bezierCurveTo(15, 3, 12, 4, 9, 4); g.bezierCurveTo(3, 5, -3, 4, -5, 2); g.closePath(); g.fillStyle = light; g.fill();
  ell(g, 14, 0.5, 1.8, 1.8); g.fillStyle = '#1a1210'; g.fill();
  ell(g, 3, -1, 1.4, 1.1); g.fill();
  g.beginPath(); g.moveTo(-1, -3); g.lineTo(-7, -9); g.lineTo(-2, -2); g.closePath(); g.fillStyle = body; g.fill();
  if (stag) {
    g.strokeStyle = '#d9c7a4'; g.lineWidth = 1.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-1, -4); g.lineTo(-6, -18); g.lineTo(-14, -28); g.moveTo(-6, -18); g.lineTo(-2, -26); g.moveTo(-10, -23); g.lineTo(-8, -31); g.moveTo(-3, -9); g.lineTo(3, -14); g.stroke();
  }
  g.restore(); g.restore();
}

// ---- dolphin / salmon ----
function drawDolphin(g) {
  g.beginPath(); g.moveTo(-22, 1); g.bezierCurveTo(-14, -7, 2, -10, 12, -7); g.bezierCurveTo(16, -6, 18, -4, 19, -2.5); g.lineTo(24, -1.5); g.bezierCurveTo(24.5, 0, 23, 0.8, 19, 1);
  g.bezierCurveTo(8, 6, -12, 6, -22, 1); g.closePath();
  g.fillStyle = lg(g, 0, -10, 0, 6, [[0, '#4f6a7a'], [0.5, '#7a95a4'], [1, '#e3eaee']]); g.fill();
  g.beginPath(); g.moveTo(-3, -8); g.quadraticCurveTo(-7, -15, -11, -16); g.quadraticCurveTo(-6, -10, -9, -6.5); g.closePath(); g.fillStyle = '#4a6474'; g.fill();
  g.beginPath(); g.moveTo(-21, 1); g.lineTo(-29, -5); g.quadraticCurveTo(-27, 1, -29, 7); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(4, 3); g.lineTo(0, 8); g.lineTo(8, 4); g.closePath(); g.fill();
  ell(g, 15.5, -3.2, 0.9, 0.9); g.fillStyle = '#111'; g.fill();
  g.strokeStyle = 'rgba(30,40,50,0.5)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(19.5, -0.3); g.lineTo(23.5, -0.6); g.stroke();
}
function drawSalmon(g) {
  g.beginPath(); g.moveTo(-12, 0); g.bezierCurveTo(-6, -5, 6, -5, 12, -1); g.bezierCurveTo(13, 0, 13, 1, 12, 1.5); g.bezierCurveTo(6, 4, -6, 4, -12, 0); g.closePath();
  g.fillStyle = lg(g, 0, -5, 0, 4, [[0, '#5d6b5a'], [0.5, '#b07a7a'], [1, '#e8dede']]); g.fill();
  g.beginPath(); g.moveTo(-11, 0); g.lineTo(-17, -4); g.lineTo(-16, 4); g.closePath(); g.fillStyle = '#5d6b5a'; g.fill();
  ell(g, 9, -1, 0.8, 0.8); g.fillStyle = '#111'; g.fill();
}
function drawFerry(g) {
  g.beginPath(); g.moveTo(-20, -4); g.lineTo(20, -4); g.lineTo(16, 3); g.lineTo(-18, 3); g.closePath(); g.fillStyle = '#f4f6f8'; g.fill();
  g.fillStyle = '#2d5fa8'; g.fillRect(-18, 0.5, 35, 1.6);
  g.fillStyle = '#e9edf1'; g.fillRect(-12, -9, 22, 5); g.fillStyle = '#dce3ea'; g.fillRect(-8, -13, 14, 4);
  g.fillStyle = '#9fb3c6'; for (let i = 0; i < 5; i++) g.fillRect(-10 + i * 4, -7.5, 2, 1.6);
  g.fillStyle = '#2d5fa8'; g.fillRect(4, -17, 4, 5);
}

// ---- ground decals (prerendered) ----
function decalBase(w, h, seed, fn) {
  const S = 2, c = mkCanvas(w * S, h * S), g = c.getContext('2d');
  g.scale(S, S); fn(g, rng(seed), w, h);
  // feather the edge
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in';
  g.translate(w, h); g.scale(w, h);
  g.fillStyle = rg(g, 0, 0, 0, 0, 0, 1, [[0, 'rgba(0,0,0,1)'], [0.72, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,0)']]);
  g.fillRect(-1, -1, 2, 2);
  c.w = w; c.h = h;
  return c;
}
function dotsFill(g, r, x0, y0, w, h, cols, n, size) {
  for (let i = 0; i < n; i++) { g.fillStyle = cols[(r() * cols.length) | 0]; g.beginPath(); g.arc(x0 + r() * w, y0 + r() * h, size * (0.6 + r() * 0.6), 0, TAU); g.fill(); }
}
function makeShiba(trace) {
  return decalBase(150, 96, 41, (g, r, w, h) => {
    g.fillStyle = trace ? 'rgba(110,150,70,0.0)' : '#6f9b48'; g.fillRect(0, 0, w, h);
    const bands = trace ? ['#e9a6c6', '#86a85c', '#efc3d6'] : ['#f28bbb', '#e3559d', '#f7eef3', '#d99ad6', '#f5a3c4'];
    for (let i = 0; i < 9; i++) {
      const y = i * 11 + 4;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 6) g.lineTo(x, y + Math.sin(x * 0.07 + i * 0.9) * 6);
      for (let x = w; x >= 0; x -= 6) g.lineTo(x, y + 8 + Math.sin(x * 0.07 + i * 0.9) * 6);
      g.closePath(); g.fillStyle = bands[i % bands.length]; g.globalAlpha = trace ? 0.18 : 1; g.fill();
    }
    g.globalAlpha = 1;
    if (!trace) dotsFill(g, r, 0, 0, w, h, ['#fff4f8', '#ff9ec8', '#c94a8b', '#f7d6e6'], 900, 0.7);
  });
}
function makeLavender(trace) {
  return decalBase(172, 104, 43, (g, r, w, h) => {
    g.fillStyle = trace ? 'rgba(0,0,0,0)' : '#7aa04c'; g.fillRect(0, 0, w, h);
    const cols = trace ? ['#8c9a78', '#97a383'] : ['#7a56b8', '#f6f2ea', '#de4638', '#f07ca6', '#f3a13a', '#9a6fd0', '#f4d24a', '#7a56b8'];
    g.save(); g.translate(w / 2, h / 2); g.rotate(-0.42);
    for (let i = -9; i < 10; i++) {
      const x = i * 10;
      g.beginPath(); g.moveTo(x, -h); g.bezierCurveTo(x + 8, -h / 3, x - 8, h / 3, x, h); g.lineTo(x + 7, h); g.bezierCurveTo(x - 1, h / 3, x + 15, -h / 3, x + 7, -h); g.closePath();
      const c = trace ? cols[(i + 20) % 2] : (Math.abs(i) < 4 ? cols[(i + 16) % cols.length] : cols[0]);
      g.fillStyle = c; g.globalAlpha = trace ? 0.3 : 1; g.fill();
    }
    g.restore(); g.globalAlpha = 1;
    if (!trace) dotsFill(g, r, 0, 0, w, h, ['rgba(255,255,255,0.35)', 'rgba(60,30,90,0.25)'], 700, 0.6);
  });
}
function makeSunflowers(state) { // 0 bloom, 1 droop, 2 stubble trace
  const W2 = 150, H2 = 84, S = 2, c = mkCanvas(W2 * S, H2 * S), g = c.getContext('2d'), r = rng(47);
  g.scale(S, S);
  g.fillStyle = rg(g, W2 / 2, H2 * 0.62, 4, W2 / 2, H2 * 0.62, W2 * 0.55, [[0, state === 2 ? 'rgba(150,120,80,0.5)' : 'rgba(90,120,50,0.9)'], [1, 'rgba(90,120,50,0)']]);
  g.fillRect(0, 0, W2, H2);
  for (let row = 0; row < 6; row++) {
    const y = 26 + row * 10, sc = 0.62 + row * 0.1, n = 9 + row;
    for (let i = 0; i < n; i++) {
      const x = 10 + (i + (row % 2) * 0.5) * (W2 - 20) / n + (r() - 0.5) * 3, hh = 16 * sc;
      if (state === 2) { g.strokeStyle = '#8a6b45'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y - 5 * sc); g.stroke(); continue; }
      g.strokeStyle = state ? '#7d8a3a' : '#3f7a2c'; g.lineWidth = 1.1 * sc; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - hh); g.stroke();
      g.fillStyle = state ? '#7f8c3c' : '#4c8c34'; ell(g, x - 3 * sc, y - hh * 0.5, 3 * sc, 1.4 * sc, 0.5); g.fill(); ell(g, x + 3 * sc, y - hh * 0.62, 3 * sc, 1.4 * sc, -0.5); g.fill();
      if (state === 0) {
        g.fillStyle = '#f5c518'; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; ell(g, x + Math.cos(a) * 3.1 * sc, y - hh + Math.sin(a) * 3.1 * sc, 2 * sc, 0.9 * sc, a); g.fill(); }
        ell(g, x, y - hh, 2.3 * sc, 2.3 * sc); g.fillStyle = '#5a3a1c'; g.fill();
      } else { ell(g, x + 1.5 * sc, y - hh + 2 * sc, 2.4 * sc, 2 * sc, 0.6); g.fillStyle = '#6a4a26'; g.fill(); }
    }
  }
  c.w = W2; c.h = H2; return c;
}
function makeCloud(seed, w) {
  const S = 2, h = w * 0.6, c = mkCanvas(w * S, h * S), g = c.getContext('2d'), r = rng(seed);
  g.scale(S, S);
  const blobs = [];
  for (let i = 0; i < 22; i++) { const a = r() * TAU, d = Math.sqrt(r()); blobs.push({ x: w * 0.5 + Math.cos(a) * d * w * 0.3, y: h * 0.55 + Math.sin(a) * d * h * 0.2, r: w * (0.06 + r() * 0.07) * (1.25 - d * 0.55) }); }
  blobs.sort((a, b) => a.y - b.y);
  for (const b of blobs) {
    g.fillStyle = rg(g, b.x - b.r * 0.35, b.y - b.r * 0.45, b.r * 0.05, b.x, b.y, b.r, [[0, 'rgba(255,255,255,1)'], [0.6, 'rgba(247,250,253,1)'], [0.88, 'rgba(206,218,232,0.95)'], [1, 'rgba(200,212,228,0)']]);
    g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill();
  }
  const sil = mkCanvas(w * S, h * S), sl = sil.getContext('2d');
  sl.drawImage(c, 0, 0); sl.globalCompositeOperation = 'source-in'; sl.fillStyle = '#1d2a3a'; sl.fillRect(0, 0, sil.width, sil.height);
  const sh = mkCanvas(w * S, h * S), sg = sh.getContext('2d');
  sg.shadowColor = 'rgba(29,42,58,1)'; sg.shadowBlur = 10 * S; sg.shadowOffsetX = w * S * 3; sg.drawImage(sil, -w * S * 3, 0);
  c.shadow = sh; c.w = w; c.h = h; return c;
}

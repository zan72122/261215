/* d01 こぐちの おひめさま
 * 図書館の児童書コーナー。机に積まれた分厚い本3冊。
 * 表紙を左右にずらすと、金色の小口（断面）が斜めにずれて、隠れていた絵が現れる。
 * 3冊（顔・胴・脚）がそろうと、ふしぎなおひめさまが目をさまして小口の中で踊る。
 * 踊り終わると、しおりになって本の間から耳としっぽをのぞかせる（痕跡として残る）。
 * 文字・数字は画面に出さない。操作はタップとドラッグのみ。
 */
'use strict';
(function () {
  // ------------------------------------------------------------------
  // 定数・ユーティリティ
  // ------------------------------------------------------------------
  const DW = 1194, DH = 834, CX = 597;
  const SMAX = 118;               // 表紙をずらせる最大量（論理px）
  const TAU = Math.PI * 2;
  const qs = new URLSearchParams(location.search);
  const SPEED = Math.max(0.1, parseFloat(qs.get('speed') || '1') || 1);

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
  const easeOutBack = (t) => { t = clamp(t, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const bezq = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0; let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  const hx = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const WH = [255, 255, 255], BK = [0, 0, 0];
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const rgb = (c, a) => (a === undefined || a >= 1)
    ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'
    : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a.toFixed(3) + ')';
  const lighten = (h, t) => rgb(mixc(hx(h), WH, t));
  const darken = (h, t) => rgb(mixc(hx(h), BK, t));
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function ell(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU); }
  function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0.01, r), 0, TAU); }
  function bez(p0, p1, p2, p3, n) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
    }
    return out;
  }
  function polyline(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); }
  // なめらかな閉曲線（点列の中点を結ぶ）
  function smoothClosed(g, pts) {
    const n = pts.length; g.beginPath();
    const m0 = [(pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2]; g.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
    g.closePath();
  }
  function blobPts(cx, cy, rx, ry, R, n, wob) {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU, k = 1 + (R() - 0.5) * 2 * wob; pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
    return pts;
  }

  // ------------------------------------------------------------------
  // キャンバス
  // ------------------------------------------------------------------
  const skyC = document.getElementById('sky');
  const bgC = document.getElementById('bg');
  const mainC = document.getElementById('main');
  const beamC = document.getElementById('beam');
  const mg = mainC.getContext('2d');
  let VW = 0, VH = 0, S = 1, OX = 0, OY = 0, DPR = 1, RS = 0;

  // ------------------------------------------------------------------
  // 本のレイアウト（下から 0:脚の本 1:胴の本 2:顔の本）
  // ------------------------------------------------------------------
  const PAGE_H = 150, BOARD = 13, OV = 7;
  const BOOKS = [
    { w: 744, cloth: '#2f6152', stamp: '#d6b465' },
    { w: 706, cloth: '#9b353e', stamp: '#dcb866' },
    { w: 666, cloth: '#2c4878', stamp: '#e2c06c' },
  ];
  (function layout() {
    let y = 708;
    BOOKS.forEach((b, i) => {
      b.i = i; b.pageH = PAGE_H; b.depth = i === 2 ? 50 : 44; b.cl = hx(b.cloth);
      b.baseY = y; b.pb = y - BOARD - 2; b.pt = b.pb - PAGE_H; b.topY = b.pt - BOARD;
      b.xl = CX - b.w / 2; b.xr = CX + b.w / 2;
      y = b.topY - 3;
      Object.assign(b, {
        s: 0, sv: 0, target: 0, found: false, hold: 0, drag: null, dragS: 0, taps: 0, rub: 0,
        lastDir: i === 1 ? -1 : 1, autoT: -1, autoDir: 1, wigT: -99, glintT: -99, nextGlint: 1.6 + (2 - i) * 2.1,
        off: 0, reveal: 0, veil: 0, rustleAcc: 0,
      });
    });
  })();
  const FIG = { HCY: BOOKS[2].pb - 50, SH: BOOKS[1].pt + 20, WY: BOOKS[1].pt + 80, HEM: BOOKS[0].pt + 80, FOOT: BOOKS[0].pb - 12 };
  FIG.CROP = FIG.HCY + 9;
  const NOTES = [523.25, 659.25, 783.99];

  // ------------------------------------------------------------------
  // おひめさま（4種類）
  // ------------------------------------------------------------------
  const THEMES = [
    {
      kind: 'cat', fur: '#f0b26e', furDark: '#d08038', furLight: '#fffaf1', earIn: '#f5b7b2', nose: '#ee8c95', eye: '#3a2a22',
      dress: '#f49ab4', dressDark: '#d4688b', dressLight: '#fde0e8', trim: '#ffffff', sash: '#cc4f7a', gem: '#ff5f9e', shoe: '#de5781', leg: '#fffaf6',
      sky: ['#f6cfc7', '#fbe3d5', '#fff1e2'], ground: ['#b5d98f', '#83c06a'], hill: '#c9dfb4', hillFar: '#d9d6e6', castle: '#ecdcea', roof: '#e9a1bb',
      tree: '#8fc07a', deco: 'roses', flowers: ['#ff8fb1', '#ffd166', '#ffffff', '#f5a3c7'], pattern: 'dots', tail: 'cat',
    },
    {
      kind: 'rabbit', fur: '#f6f2ee', furDark: '#cdbfb7', furLight: '#ffffff', earIn: '#f6b3c2', nose: '#ef8aa0', eye: '#3a2c2a',
      dress: '#8ec6ee', dressDark: '#5b9cd2', dressLight: '#d8eefc', trim: '#ffffff', sash: '#4c84c4', gem: '#57b2ff', shoe: '#4c84c4', leg: '#ffffff',
      sky: ['#b9dff6', '#d9effa', '#f2fafc'], ground: ['#bde296', '#86c46c'], hill: '#bfe0c4', hillFar: '#d3e1f0', castle: '#e3e9f5', roof: '#8fb4e8',
      tree: '#86c77a', deco: 'tulips', flowers: ['#ff7f7f', '#ffd54f', '#ffffff', '#c7a3ff'], pattern: 'stars', tail: 'rabbit',
    },
    {
      kind: 'squirrel', fur: '#c97b45', furDark: '#985027', furLight: '#fcecd6', earIn: '#e8a487', nose: '#5a3424', eye: '#2e211c',
      dress: '#f6cd52', dressDark: '#d8a226', dressLight: '#fff0b8', trim: '#fffbf0', sash: '#c8762b', gem: '#ff8a3d', shoe: '#b6612b', leg: '#fff8ec',
      sky: ['#f5ddb0', '#faecd0', '#fff8ea'], ground: ['#cbd88e', '#a2c266'], hill: '#d8dba8', hillFar: '#e9dcc8', castle: '#f1e3cc', roof: '#e59a5c',
      tree: '#f0a64a', deco: 'autumn', flowers: ['#ffb347', '#ff8a5c', '#fff1a8', '#e8643f'], pattern: 'dots2', tail: 'squirrel',
    },
    {
      kind: 'fox', fur: '#ee9046', furDark: '#c4652a', furLight: '#fffaf3', earIn: '#f6c2a4', nose: '#3a2a26', eye: '#2f221d',
      dress: '#90d7b9', dressDark: '#56b494', dressLight: '#dcf5ea', trim: '#ffffff', sash: '#3d9e7f', gem: '#73dcff', shoe: '#3d9e7f', leg: '#fffaf5',
      sky: ['#d5eaf8', '#ecf6fb', '#fbfdfd'], ground: ['#b6de9a', '#82c172'], hill: '#c3e2cc', hillFar: '#e6dbea', castle: '#f3e8f0', roof: '#f0a8c0',
      tree: '#f7c2d4', deco: 'blossom', flowers: ['#ffd1e1', '#ffffff', '#ffe066', '#ffb3c9'], pattern: 'flowers', tail: 'fox',
    },
  ];
  THEMES.forEach((T, i) => {
    T.idx = i;
    const f = hx(T.fur), d = hx(T.dress);
    T.c = {
      fur: T.fur, furDark: T.furDark, furLight: T.furLight, furLine: rgb(mixc(hx(T.furDark), BK, 0.35), 0.85),
      dress: T.dress, dressDark: T.dressDark, dressLight: T.dressLight, dressLine: rgb(mixc(hx(T.dressDark), BK, 0.3), 0.8),
      leg: T.leg, legLine: 'rgba(150,120,100,0.55)', shoe: T.shoe, shoeLine: rgb(mixc(hx(T.shoe), BK, 0.4), 0.8),
      earIn: T.earIn, nose: T.nose, eye: T.eye, sash: T.sash, gem: T.gem, trim: T.trim,
      furShade: rgb(mixc(f, BK, 0.18), 0.35), dressShade: rgb(mixc(d, BK, 0.25), 0.3),
    };
    T.scen = []; T.card = null; T.ears = null; T.tailS = null;
    const R = rng(900 + i * 17);
    T.dots = [];
    for (let k = 0; k < 34; k++) T.dots.push([0.08 + R() * 0.84, 0.12 + R() * 0.8, R()]);
  });

  // ------------------------------------------------------------------
  // おひめさまを描く（座標：x は中心 0、y は画面の論理座標）
  // ------------------------------------------------------------------
  function basePose() {
    return { sx: 0, dip: 0, twirl: 1, flare: 1, headTilt: 0, bodyTilt: 0, aL: [0.3, -0.95], aR: [0.3, -0.95], skirt: 0,
      stepL: 0, stepR: 0, eye: 'sleep', blink: 0, tail: 0, headDY: 0 };
  }

  function strokePts(g, pts, col, w) { g.strokeStyle = col; g.lineWidth = w; polyline(g, pts); g.stroke(); }

  function drawTail(g, T, sw) {
    const C = T.c;
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (T.tail === 'cat') {
      const pts = bez([0, 0], [8 * sw + 10, 32], [-18 + 10 * sw, 62], [4 + 16 * sw, 92], 26);
      // 先っぽを少し丸める
      const e = pts[pts.length - 1];
      pts.push([e[0] + 5 + 3 * sw, e[1] + 6], [e[0] + 10 + 4 * sw, e[1] + 5]);
      strokePts(g, pts, C.furLine, 14.5);
      strokePts(g, pts, C.fur, 11.5);
      g.lineCap = 'butt';
      g.strokeStyle = C.furDark; g.lineWidth = 3.2;
      for (let k = 5; k < pts.length - 3; k += 4) {
        const p = pts[k], q = pts[k + 1];
        let nx = -(q[1] - p[1]), ny = q[0] - p[0]; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
        g.beginPath(); g.moveTo(p[0] + nx * 5.2, p[1] + ny * 5.2); g.lineTo(p[0] - nx * 5.2, p[1] - ny * 5.2); g.stroke();
      }
      g.lineCap = 'round';
      g.globalAlpha = 0.35; strokePts(g, pts.map(p => [p[0] - 2, p[1]]), '#fff', 2.4); g.globalAlpha = 1;
    } else if (T.tail === 'rabbit') {
      const puffs = [[0, 12, 12], [-8, 8, 8], [8, 7, 8.5], [-9, 17, 8], [9, 17, 8.5], [0, 22, 8.5], [0, 4, 8]];
      g.fillStyle = C.furLine; for (const p of puffs) { circ(g, p[0], p[1], p[2] + 1.6); g.fill(); }
      g.fillStyle = C.fur; for (const p of puffs) { circ(g, p[0], p[1], p[2]); g.fill(); }
      g.fillStyle = C.furShade; circ(g, 4, 17, 8); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.8)'; circ(g, -4, 8, 4); g.fill();
    } else {
      const big = T.tail === 'squirrel';
      const pts = big ? bez([0, 0], [36 + 6 * sw, 28], [-42 + 10 * sw, 94], [10 + 12 * sw, 152], 30)
        : bez([0, 0], [10 + 6 * sw, 34], [-16 + 10 * sw, 80], [6 + 14 * sw, 116], 28);
      const n = pts.length, Lp = [], Rp = [];
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
        let nx = -(q[1] - o[1]), ny = q[0] - o[0]; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
        const w = big ? 7 + 31 * smooth(t * 1.7) * (1 - 0.3 * smooth((t - 0.7) * 3.3))
          : 5 + 20 * Math.pow(Math.sin(Math.min(1, t * 1.08) * Math.PI), 0.7) + (t > 0.9 ? -6 * (t - 0.9) * 10 : 0);
        Lp.push([p[0] + nx * w, p[1] + ny * w]); Rp.push([p[0] - nx * w, p[1] - ny * w]);
      }
      const outline = Lp.concat(Rp.reverse());
      const tip = pts[n - 1];
      if (big) {
        // ふさふさの縁
        g.fillStyle = C.furLine;
        for (let i = 2; i < outline.length; i++) { circ(g, outline[i][0], outline[i][1], 5.6); g.fill(); }
        circ(g, tip[0], tip[1] + 4, 14); g.fill();
        g.fillStyle = C.fur;
        smoothClosed(g, outline); g.fill();
        for (let i = 2; i < outline.length; i++) { circ(g, outline[i][0], outline[i][1], 4.4); g.fill(); }
        circ(g, tip[0], tip[1] + 4, 12.5); g.fill();
        g.globalAlpha = 0.22; g.fillStyle = C.furLight;
        for (let i = 2; i < outline.length; i += 2) { circ(g, outline[i][0], outline[i][1], 3.6); g.fill(); }
        g.globalAlpha = 0.28; strokePts(g, pts.slice(3), C.furDark, 12);
        g.globalAlpha = 0.25; strokePts(g, pts.slice(3).map(q => [q[0] - 6, q[1]]), '#fff', 3); g.globalAlpha = 1;
      } else {
        smoothClosed(g, outline);
        g.fillStyle = C.fur; g.fill(); g.strokeStyle = C.furLine; g.lineWidth = 1.6; g.stroke();
        g.save(); smoothClosed(g, outline); g.clip();
        g.fillStyle = C.furLight; ell(g, tip[0], tip[1] - 2, 24, 22); g.fill();
        g.globalAlpha = 0.3; strokePts(g, pts.slice(2, n - 6), C.furDark, 8); g.globalAlpha = 1;
        g.restore();
      }
    }
  }

  function drawFigTail(g, T, P) {
    const F = FIG; g.save();
    if (T.tail === 'cat') { g.translate(60, F.HEM - 24); g.rotate(-1.95 + P.tail * 0.22); drawTail(g, T, P.tail); }
    else if (T.tail === 'rabbit') { g.translate(100, F.HEM - 40); drawTail(g, T, 0); }
    else if (T.tail === 'squirrel') { g.translate(36, F.WY + 64); g.rotate(-2.72 + P.tail * 0.1); drawTail(g, T, P.tail); }
    else { g.translate(62, F.HEM - 30); g.rotate(-2.0 + P.tail * 0.22); drawTail(g, T, P.tail); }
    g.restore();
  }

  function drawLegs(g, T, P) {
    const F = FIG, C = T.c;
    g.lineCap = 'round';
    for (const side of [-1, 1]) {
      const lift = side < 0 ? P.stepL : P.stepR;
      const x = side * 16 + side * lift * 3, yb = F.FOOT - lift * 13;
      g.strokeStyle = C.legLine; g.lineWidth = 13.5;
      g.beginPath(); g.moveTo(side * 14, F.HEM - 8); g.lineTo(x, yb - 6); g.stroke();
      g.strokeStyle = C.leg; g.lineWidth = 11;
      g.beginPath(); g.moveTo(side * 14, F.HEM - 8); g.lineTo(x, yb - 6); g.stroke();
      // くつ
      ell(g, x + side * 3, yb, 12.5, 7.2, side * 0.08);
      g.fillStyle = C.shoe; g.fill(); g.strokeStyle = C.shoeLine; g.lineWidth = 1.4; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.5)'; ell(g, x + side * 1 - 3, yb - 2.5, 4.5, 2); g.fill();
      g.strokeStyle = C.shoeLine; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 7, yb - 6); g.quadraticCurveTo(x, yb - 9, x + 7, yb - 6); g.stroke();
    }
  }

  function skirtPath(g, wl, wr, hl, hr, wy, hem, dip) {
    g.beginPath(); g.moveTo(wl, wy);
    g.bezierCurveTo(wl - 26, wy + 46, hl + 14, hem - 56, hl, hem);
    const n = 7;
    for (let k = 0; k < n; k++) {
      const xa = hl + (hr - hl) * k / n, xb = hl + (hr - hl) * (k + 1) / n;
      g.quadraticCurveTo((xa + xb) / 2, hem + dip, xb, hem);
    }
    g.bezierCurveTo(hr - 14, hem - 56, wr + 26, wy + 46, wr, wy);
    g.closePath();
  }

  function drawSkirt(g, T, P) {
    const F = FIG, C = T.c;
    const sk = P.skirt * 13, fl = P.flare;
    const wl = -29, wr = 29, hl = -124 * fl + sk, hr = 124 * fl + sk, hem = F.HEM - (fl - 1) * 30;
    // ペチコート
    skirtPath(g, wl, wr, hl - 4, hr + 4, F.WY, hem + 8, 9);
    g.fillStyle = '#fffaf4'; g.fill(); g.strokeStyle = 'rgba(160,140,130,0.6)'; g.lineWidth = 1.2; g.stroke();
    // スカート
    skirtPath(g, wl, wr, hl, hr, F.WY, hem, 10);
    const gr = g.createRadialGradient(-40 + sk * 0.5, F.WY + 40, 10, 0, F.WY + 90, 190);
    gr.addColorStop(0, C.dressLight); gr.addColorStop(0.45, C.dress); gr.addColorStop(1, C.dressDark);
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    // ひだ
    for (let k = 1; k < 7; k++) {
      const f = k / 7;
      const xw = lerp(wl, wr, f), xh = lerp(hl, hr, f);
      g.strokeStyle = C.dressShade; g.lineWidth = 3;
      g.beginPath(); g.moveTo(xw, F.WY + 4); g.quadraticCurveTo(lerp(xw, xh, 0.45) + sk * 0.2, lerp(F.WY, hem, 0.5), xh, hem + 6); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(xw + 3, F.WY + 4); g.quadraticCurveTo(lerp(xw, xh, 0.45) + 4 + sk * 0.2, lerp(F.WY, hem, 0.5), xh + 5, hem + 6); g.stroke();
    }
    // もよう
    for (const d of T.dots) {
      const v = d[1], u = d[0];
      const y = lerp(F.WY, hem, v), xl = lerp(wl, hl, v), xr = lerp(wr, hr, v), x = lerp(xl, xr, u);
      if (v > 0.82) continue;
      if (T.pattern === 'dots') { g.fillStyle = 'rgba(255,255,255,0.85)'; circ(g, x, y, 2.6); g.fill(); }
      else if (T.pattern === 'dots2') { g.fillStyle = 'rgba(200,120,40,0.55)'; circ(g, x, y, 2.4); g.fill(); }
      else if (T.pattern === 'stars') { star(g, x, y, 4.2, 1.8, 'rgba(255,255,255,0.9)'); }
      else { g.fillStyle = 'rgba(255,255,255,0.9)'; for (let a = 0; a < 5; a++) { circ(g, x + Math.cos(a * 1.2566) * 2.6, y + Math.sin(a * 1.2566) * 2.6, 1.7); g.fill(); } g.fillStyle = '#ffd34d'; circ(g, x, y, 1.4); g.fill(); }
    }
    g.restore();
    // すその飾り
    g.strokeStyle = C.trim; g.lineWidth = 4.2; g.globalAlpha = 0.9;
    g.beginPath();
    const n = 7, yy = hem - 15;
    const hl2 = lerp(hl, wl, 0.1) + 3, hr2 = lerp(hr, wr, 0.1) - 3;
    g.moveTo(hl2, yy);
    for (let k = 0; k < n; k++) { const xa = hl2 + (hr2 - hl2) * k / n, xb = hl2 + (hr2 - hl2) * (k + 1) / n; g.quadraticCurveTo((xa + xb) / 2, yy + 9, xb, yy); }
    g.stroke(); g.globalAlpha = 1;
    skirtPath(g, wl, wr, hl, hr, F.WY, hem, 10);
    g.strokeStyle = C.dressLine; g.lineWidth = 1.6; g.stroke();
  }

  function star(g, x, y, r1, r2, col) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? r2 : r1; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    g.closePath(); g.fillStyle = col; g.fill();
  }

  function drawBodice(g, T, P) {
    const F = FIG, C = T.c;
    g.beginPath(); g.moveTo(-33, F.SH + 2);
    g.bezierCurveTo(-39, F.SH + 30, -30, F.WY - 14, -25, F.WY + 3);
    g.lineTo(25, F.WY + 3);
    g.bezierCurveTo(30, F.WY - 14, 39, F.SH + 30, 33, F.SH + 2);
    g.quadraticCurveTo(0, F.SH + 17, -33, F.SH + 2); g.closePath();
    const gr = g.createLinearGradient(-36, 0, 36, 0);
    gr.addColorStop(0, C.dressLight); gr.addColorStop(0.45, C.dress); gr.addColorStop(1, C.dressDark);
    g.fillStyle = gr; g.fill(); g.strokeStyle = C.dressLine; g.lineWidth = 1.5; g.stroke();
    // ボタン
    g.fillStyle = 'rgba(255,255,255,0.9)';
    for (let k = 0; k < 3; k++) { circ(g, 0, F.SH + 26 + k * 10, 2); g.fill(); }
    // サッシュ
    g.beginPath(); g.moveTo(-27, F.WY - 6); g.quadraticCurveTo(0, F.WY - 2, 27, F.WY - 6); g.lineTo(27, F.WY + 6); g.quadraticCurveTo(0, F.WY + 10, -27, F.WY + 6); g.closePath();
    g.fillStyle = C.sash; g.fill(); g.strokeStyle = 'rgba(80,30,30,0.35)'; g.lineWidth = 1; g.stroke();
    // リボン
    g.fillStyle = C.sash;
    ell(g, -11, F.WY + 1, 11, 7, -0.25); g.fill(); g.stroke();
    ell(g, 11, F.WY + 1, 11, 7, 0.25); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-3, F.WY + 4); g.lineTo(-10, F.WY + 24); g.lineTo(-4, F.WY + 21); g.lineTo(-1, F.WY + 26); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(3, F.WY + 4); g.lineTo(10, F.WY + 24); g.lineTo(4, F.WY + 21); g.lineTo(1, F.WY + 26); g.closePath(); g.fill();
    circ(g, 0, F.WY + 1, 4.5); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.35)'; ell(g, -13, F.WY - 1, 5, 2.5, -0.25); g.fill(); ell(g, 9, F.WY - 1, 5, 2.5, 0.25); g.fill();
  }

  function armPts(side, a) {
    const F = FIG;
    const sx = side * 38, sy = F.SH + 9;
    const ex = sx + side * Math.sin(a[0]) * 35, ey = sy + Math.cos(a[0]) * 35;
    const a2 = a[0] + a[1];
    const hx2 = ex + side * Math.sin(a2) * 32, hy = ey + Math.cos(a2) * 32;
    return [[sx, sy], [ex, ey], [hx2, hy]];
  }

  function drawArms(g, T, P) {
    const F = FIG, C = T.c;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const side of [-1, 1]) {
      const a = side < 0 ? P.aL : P.aR;
      const p = armPts(side, a);
      strokePts(g, p, C.furLine, 15.5);
      strokePts(g, p, C.fur, 12.5);
      g.globalAlpha = 0.3; strokePts(g, p.map(q => [q[0] - 2, q[1] - 1.5]), '#fff', 3); g.globalAlpha = 1;
      // 手
      const h = p[2];
      g.fillStyle = C.fur; circ(g, h[0], h[1], 8.2); g.fill(); g.strokeStyle = C.furLine; g.lineWidth = 1.4; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.35)'; circ(g, h[0] - 2.4, h[1] - 2.4, 3); g.fill();
    }
    // そで（ふくらんだパフスリーブ）
    for (const side of [-1, 1]) {
      const x = side * 37, y = F.SH + 8;
      const gr = g.createRadialGradient(x - 5, y - 5, 2, x, y, 17);
      gr.addColorStop(0, C.dressLight); gr.addColorStop(0.6, C.dress); gr.addColorStop(1, C.dressDark);
      ell(g, x, y, 16, 13.5, side * 0.3); g.fillStyle = gr; g.fill(); g.strokeStyle = C.dressLine; g.lineWidth = 1.4; g.stroke();
      g.strokeStyle = C.trim; g.lineWidth = 2.4; g.beginPath(); g.ellipse(x, y, 15, 12.5, side * 0.3, 0.35, 2.8); g.stroke();
    }
  }

  function drawNeck(g, T, P) {
    const F = FIG, C = T.c;
    g.fillStyle = C.fur; g.strokeStyle = C.furLine; g.lineWidth = 1.3;
    const ny = F.HCY + 30 + (P.headDY || 0);
    g.beginPath(); g.moveTo(-10, ny); g.lineTo(-11, F.SH + 8); g.lineTo(11, F.SH + 8); g.lineTo(10, ny); g.closePath(); g.fill(); g.stroke();
    // えり（レース）
    g.fillStyle = '#fffdf8';
    for (let k = -3; k <= 3; k++) { circ(g, k * 7.6, F.SH + 6 + Math.abs(k) * -0.6 + (k * k) * 0.25, 5.2); g.fill(); }
    g.strokeStyle = 'rgba(170,150,140,0.5)'; g.lineWidth = 0.9;
    for (let k = -3; k <= 3; k++) { g.beginPath(); g.arc(k * 7.6, F.SH + 6 + Math.abs(k) * -0.6 + (k * k) * 0.25, 5.2, 0.1, Math.PI - 0.1); g.stroke(); }
  }

  function headPts(T) {
    const pts = [];
    const n = 72;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      let rx = 54, ry = 46, k = 1;
      const ca = Math.cos(a), sa = Math.sin(a);
      if (T.kind === 'cat') {
        // ほおの毛
        const d1 = Math.abs(a - 0.45), d2 = Math.abs(a - (Math.PI - 0.45));
        const d = Math.min(d1, d2);
        if (d < 0.38) k += 0.075 * Math.abs(Math.sin(d / 0.38 * Math.PI * 1.5)) * (1 - d / 0.38) * 1.6;
      } else if (T.kind === 'rabbit') { rx = 50; ry = 46; k += 0.04 * Math.max(0, sa) * Math.abs(ca); }
      else if (T.kind === 'squirrel') { rx = 52; ry = 45; k += 0.13 * Math.pow(Math.max(0, sa), 1.2) * Math.pow(Math.abs(ca), 1.5) * 2; }
      else if (T.kind === 'fox') {
        rx = 56; ry = 44;
        const d = Math.min(Math.abs(a - 0.35), Math.abs(a - (Math.PI - 0.35)));
        if (d < 0.32) k += 0.14 * (1 - d / 0.32);
        if (sa > 0) ry = 44 + 8 * Math.pow(Math.max(0, sa), 4);
      }
      pts.push([ca * rx * k, sa * ry * k]);
    }
    return pts;
  }

  function drawEars(g, T, P) {
    const C = T.c;
    for (const side of [-1, 1]) {
      g.save();
      if (T.kind === 'cat') {
        g.beginPath(); g.moveTo(side * 49, -20); g.quadraticCurveTo(side * 47, -50, side * 41, -68); g.quadraticCurveTo(side * 26, -52, side * 12, -42); g.closePath();
        g.fillStyle = C.fur; g.fill(); g.strokeStyle = C.furLine; g.lineWidth = 1.6; g.stroke();
        g.beginPath(); g.moveTo(side * 42, -28); g.quadraticCurveTo(side * 41, -48, side * 39, -58); g.quadraticCurveTo(side * 28, -47, side * 20, -40); g.closePath();
        g.fillStyle = C.earIn; g.fill();
      } else if (T.kind === 'rabbit') {
        g.translate(side * 17, -36); g.rotate(side * 0.13);
        ell(g, 0, -30, 11, 32); g.fillStyle = C.fur; g.fill(); g.strokeStyle = C.furLine; g.lineWidth = 1.6; g.stroke();
        ell(g, 0, -27, 5.5, 24); g.fillStyle = C.earIn; g.fill();
      } else if (T.kind === 'squirrel') {
        g.translate(side * 30, -36); g.rotate(side * 0.22);
        g.beginPath(); g.moveTo(-10, 2); g.quadraticCurveTo(-11, -16, 0, -27); g.quadraticCurveTo(11, -16, 10, 2); g.closePath();
        g.fillStyle = C.fur; g.fill(); g.strokeStyle = C.furLine; g.lineWidth = 1.6; g.stroke();
        g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(-6, -12, 0, -19); g.quadraticCurveTo(6, -12, 5, 0); g.closePath(); g.fillStyle = C.earIn; g.fill();
        g.strokeStyle = C.furDark; g.lineWidth = 2; g.lineCap = 'round';
        for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(k * 1.2, -24); g.lineTo(k * 3.2, -37 + Math.abs(k) * 2.5); g.stroke(); }
      } else {
        g.beginPath(); g.moveTo(side * 52, -14); g.quadraticCurveTo(side * 54, -52, side * 46, -76); g.quadraticCurveTo(side * 28, -56, side * 10, -42); g.closePath();
        g.fillStyle = C.fur; g.fill();
        g.save(); g.clip(); g.fillStyle = '#4a3328'; g.beginPath(); g.moveTo(side * 70, -56); g.lineTo(side * 20, -76); g.lineTo(side * 20, -100); g.lineTo(side * 70, -100); g.closePath(); g.fill(); g.restore();
        g.beginPath(); g.moveTo(side * 52, -14); g.quadraticCurveTo(side * 54, -52, side * 46, -76); g.quadraticCurveTo(side * 28, -56, side * 10, -42); g.closePath();
        g.strokeStyle = C.furLine; g.lineWidth = 1.6; g.stroke();
        g.beginPath(); g.moveTo(side * 45, -22); g.quadraticCurveTo(side * 46, -48, side * 43, -60); g.quadraticCurveTo(side * 30, -50, side * 20, -40); g.closePath();
        g.fillStyle = C.earIn; g.fill();
      }
      g.restore();
    }
  }

  function drawEyes(g, T, P) {
    const C = T.c;
    const ex = T.kind === 'rabbit' ? 19 : T.kind === 'fox' ? 22 : 21;
    const ey = T.kind === 'fox' ? -3 : -1;
    g.lineCap = 'round';
    for (const side of [-1, 1]) {
      const x = side * ex;
      if (P.eye === 'open') {
        const open = 1 - P.blink * 0.92;
        ell(g, x, ey, 8.6, 10.8 * open);
        const gr = g.createRadialGradient(x, ey + 4 * open, 1, x, ey, 11);
        gr.addColorStop(0, rgb(mixc(hx(C.eye), [140, 90, 60], 0.55))); gr.addColorStop(1, C.eye);
        g.fillStyle = gr; g.fill();
        if (open > 0.4) {
          g.fillStyle = '#fff'; circ(g, x - 2.6, ey - 4.2 * open, 3.3); g.fill();
          circ(g, x + 3, ey + 3.2 * open, 1.5); g.fill();
        }
        // まつげ
        g.strokeStyle = C.eye; g.lineWidth = 1.7;
        g.beginPath(); g.moveTo(x + side * 6.5, ey - 7 * open); g.lineTo(x + side * 11.5, ey - 10 * open - 1); g.stroke();
        g.beginPath(); g.moveTo(x + side * 8.2, ey - 3.5 * open); g.lineTo(x + side * 13, ey - 5 * open); g.stroke();
      } else if (P.eye === 'sleep') {
        g.strokeStyle = C.eye; g.lineWidth = 2.3;
        g.beginPath(); g.arc(x, ey - 3, 7.5, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
        g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(x + side * 6.2, ey + 1.8); g.lineTo(x + side * 10, ey + 3.5); g.stroke();
      } else {
        g.strokeStyle = C.eye; g.lineWidth = 2.4;
        g.beginPath(); g.arc(x, ey + 5, 7.5, 1.2 * Math.PI, 1.8 * Math.PI); g.stroke();
      }
    }
  }

  function drawFace(g, T, P) {
    const C = T.c;
    // 口元の白い毛
    if (T.kind === 'cat' || T.kind === 'rabbit') {
      g.fillStyle = C.furLight;
      const k = T.kind === 'rabbit' ? 0.8 : 1;
      ell(g, -10 * k, 16, 14 * k, 11 * k); g.fill(); ell(g, 10 * k, 16, 14 * k, 11 * k); g.fill(); ell(g, 0, 27, 12 * k, 8 * k); g.fill();
    } else if (T.kind === 'squirrel') {
      g.fillStyle = C.furLight; ell(g, 0, 20, 30, 21); g.fill();
    }
    if (T.kind === 'cat') {
      // ひたいのしま
      g.strokeStyle = C.furDark; g.lineWidth = 3.2; g.lineCap = 'round';
      for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(k * 10, -45 + Math.abs(k) * 2); g.lineTo(k * 7, -32 + Math.abs(k) * 2); g.stroke(); }
      g.lineWidth = 2.6;
      for (const side of [-1, 1]) {
        g.beginPath(); g.moveTo(side * 53, -4); g.lineTo(side * 42, -2); g.stroke();
        g.beginPath(); g.moveTo(side * 52, 6); g.lineTo(side * 43, 6); g.stroke();
      }
    }
    // ほっぺ
    g.fillStyle = 'rgba(255,130,150,0.32)';
    ell(g, -31, 13, 9.5, 5.5); g.fill(); ell(g, 31, 13, 9.5, 5.5); g.fill();
    drawEyes(g, T, P);
    // はな
    g.fillStyle = C.nose;
    if (T.kind === 'fox') { ell(g, 0, 13, 6.5, 4.8); g.fill(); g.fillStyle = 'rgba(255,255,255,0.5)'; ell(g, -2, 11.5, 2, 1.2); g.fill(); }
    else if (T.kind === 'rabbit') { ell(g, 0, 10, 4.6, 3.4); g.fill(); }
    else { g.beginPath(); g.moveTo(-5.5, 6); g.quadraticCurveTo(0, 4, 5.5, 6); g.quadraticCurveTo(2, 12, 0, 12.5); g.quadraticCurveTo(-2, 12, -5.5, 6); g.closePath(); g.fill(); }
    // くち
    g.strokeStyle = 'rgba(90,55,45,0.85)'; g.lineWidth = 1.6; g.lineCap = 'round';
    const my = T.kind === 'fox' ? 17 : 13;
    g.beginPath(); g.moveTo(0, my - 1); g.lineTo(0, my + 3);
    g.moveTo(-7, my + 5); g.quadraticCurveTo(-3, my + 8, 0, my + 3); g.quadraticCurveTo(3, my + 8, 7, my + 5); g.stroke();
    // ひげ
    if (T.kind !== 'squirrel') {
      g.strokeStyle = 'rgba(110,90,80,0.45)'; g.lineWidth = 1;
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
        g.beginPath(); g.moveTo(side * 24, 14 + k * 4); g.quadraticCurveTo(side * 40, 9 + k * 6, side * 56, 6 + k * 9); g.stroke();
      }
    }
  }

  function drawTiara(g, T) {
    g.save(); g.translate(0, T.kind === 'rabbit' ? -42 : -42);
    g.beginPath(); g.moveTo(-18, 0); g.lineTo(-21, -12); g.lineTo(-10, -5); g.lineTo(0, -18); g.lineTo(10, -5); g.lineTo(21, -12); g.lineTo(18, 0);
    g.quadraticCurveTo(0, 4, -18, 0); g.closePath();
    const gr = g.createLinearGradient(0, -18, 0, 3); gr.addColorStop(0, '#fff1b0'); gr.addColorStop(0.5, '#f0c75a'); gr.addColorStop(1, '#c99332');
    g.fillStyle = gr; g.fill(); g.strokeStyle = '#a3711d'; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = '#ffe58c'; circ(g, -21, -13, 2.3); g.fill(); circ(g, 21, -13, 2.3); g.fill(); circ(g, 0, -19, 2.4); g.fill();
    g.fillStyle = T.c.gem; ell(g, 0, -5, 3.6, 4.2); g.fill(); g.strokeStyle = 'rgba(80,40,20,0.5)'; g.lineWidth = 0.8; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)'; circ(g, -1.2, -6.5, 1.2); g.fill();
    g.restore();
  }

  function drawHead(g, T, P) {
    const F = FIG, C = T.c;
    g.save(); g.translate(0, F.HCY + 44 + (P.headDY || 0)); g.rotate(P.headTilt); g.translate(0, -44);
    drawEars(g, T, P);
    const pts = T._hp || (T._hp = headPts(T));
    polyline(g, pts); g.closePath();
    const gr = g.createRadialGradient(-16, -18, 6, 0, 0, 62);
    gr.addColorStop(0, rgb(mixc(hx(C.fur), WH, 0.35))); gr.addColorStop(0.55, C.fur); gr.addColorStop(1, C.furDark);
    g.fillStyle = gr; g.fill();
    g.strokeStyle = C.furLine; g.lineWidth = 1.7; g.stroke();
    if (T.kind === 'fox') {
      g.save(); polyline(g, pts); g.closePath(); g.clip();
      g.fillStyle = C.furLight;
      ell(g, -27, 26, 27, 18, 0.25); g.fill(); ell(g, 27, 26, 27, 18, -0.25); g.fill(); ell(g, 0, 26, 15, 15); g.fill(); ell(g, 0, 40, 20, 12); g.fill();
      g.restore();
    }
    drawFace(g, T, P);
    drawTiara(g, T);
    g.restore();
  }

  // mask: 1=脚の本 2=胴の本 4=顔の本 7=全部
  function drawPrincess(g, T, P, mask) {
    const F = FIG;
    g.save();
    g.translate(P.sx, P.dip);
    if (P.twirl !== 1) { const tw = P.twirl, m = 0.3 + 0.7 * Math.abs(tw); g.scale((tw < 0 ? -1 : 1) * m, 1); }
    if (mask & 3) drawFigTail(g, T, P);
    if (mask & 1) drawLegs(g, T, P);
    if (mask & 3) drawSkirt(g, T, P);
    if (mask & 6) {
      g.save(); g.translate(0, F.WY); g.rotate(P.bodyTilt); g.translate(0, -F.WY);
      drawNeck(g, T, P);
      if (mask & 2) drawBodice(g, T, P);
      drawArms(g, T, P);
      if (mask & 4) drawHead(g, T, P);
      g.restore();
    }
    g.restore();
  }

  // ------------------------------------------------------------------
  // 小口の絵（水彩風の背景）：全体を画面座標で描き、各本の範囲を切り出す
  // ------------------------------------------------------------------
  function cloud(g, cx, cy, r, R) {
    const n = 4 + ((R() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const bx = cx + (i - (n - 1) / 2) * r * 0.55 + (R() - 0.5) * r * 0.3;
      const by = cy + (R() - 0.5) * r * 0.2 - Math.sin(i / (n - 1) * Math.PI) * r * 0.28;
      const rr2 = r * (0.42 + R() * 0.28);
      const gr = g.createRadialGradient(bx - rr2 * 0.2, by - rr2 * 0.3, rr2 * 0.1, bx, by, rr2);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.65, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; circ(g, bx, by, rr2); g.fill();
    }
  }
  function wcBlob(g, cx, cy, rx, ry, col, alpha, R) {
    const pts = blobPts(cx, cy, rx, ry, R, 11, 0.16);
    g.save(); g.globalAlpha = alpha * 0.75; g.fillStyle = col; smoothClosed(g, pts); g.fill();
    g.globalAlpha = alpha * 0.45; g.strokeStyle = col; g.lineWidth = 1.4; g.stroke(); g.restore();
  }
  function tree(g, x, yb, h, col, R, blossom) {
    g.fillStyle = '#8d6c4c'; g.globalAlpha = 0.85;
    g.beginPath(); g.moveTo(x - 7, yb); g.quadraticCurveTo(x - 4, yb - h * 0.3, x - 4, yb - h * 0.55); g.lineTo(x + 4, yb - h * 0.55); g.quadraticCurveTo(x + 4, yb - h * 0.3, x + 8, yb); g.closePath(); g.fill();
    g.globalAlpha = 1;
    const c = hx(col);
    const cy = yb - h * 0.72;
    for (let k = 0; k < 8; k++) wcBlob(g, x + (R() - 0.5) * h * 0.55, cy + (R() - 0.5) * h * 0.38, h * (0.17 + R() * 0.1), h * (0.15 + R() * 0.08), rgb(c), 0.75, R);
    for (let k = 0; k < 5; k++) wcBlob(g, x + R() * h * 0.25, cy + R() * h * 0.2, h * 0.12, h * 0.1, rgb(mixc(c, BK, 0.25)), 0.35, R);
    for (let k = 0; k < 5; k++) wcBlob(g, x - R() * h * 0.25, cy - R() * h * 0.2, h * 0.1, h * 0.08, rgb(mixc(c, WH, 0.4)), 0.4, R);
    if (blossom) { g.fillStyle = 'rgba(255,255,255,0.8)'; for (let k = 0; k < 30; k++) { circ(g, x + (R() - 0.5) * h * 0.6, cy + (R() - 0.5) * h * 0.4, 1.4); g.fill(); } }
  }
  function castle(g, x, yb, T) {
    const c = hx(T.castle), rf = hx(T.roof);
    g.save(); g.globalAlpha = 0.88;
    const wall = rgb(c), wallD = rgb(mixc(c, [120, 100, 140], 0.25)), roof = rgb(rf), win = 'rgba(120,110,150,0.6)';
    g.fillStyle = wall; g.fillRect(x - 38, yb - 58, 76, 58);
    g.fillStyle = wallD; g.fillRect(x + 10, yb - 58, 28, 58);
    for (let k = 0; k < 6; k++) { g.fillStyle = wall; g.fillRect(x - 38 + k * 13, yb - 64, 7, 7); }
    const tw = [[-46, 92, 16], [46, 84, 15], [0, 104, 18]];
    for (const [dx, hh, w] of tw) {
      g.fillStyle = wall; g.fillRect(x + dx - w / 2, yb - hh, w, hh);
      g.fillStyle = wallD; g.fillRect(x + dx + w * 0.15, yb - hh, w * 0.35, hh);
      g.fillStyle = roof; g.beginPath(); g.moveTo(x + dx - w / 2 - 3, yb - hh); g.lineTo(x + dx, yb - hh - w * 1.6); g.lineTo(x + dx + w / 2 + 3, yb - hh); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(120,100,120,0.5)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x + dx, yb - hh - w * 1.6); g.lineTo(x + dx, yb - hh - w * 1.6 - 10); g.stroke();
      g.fillStyle = roof; g.beginPath(); g.moveTo(x + dx, yb - hh - w * 1.6 - 10); g.lineTo(x + dx + 8, yb - hh - w * 1.6 - 7.5); g.lineTo(x + dx, yb - hh - w * 1.6 - 5); g.closePath(); g.fill();
      g.fillStyle = win; rr(g, x + dx - 2.5, yb - hh + 14, 5, 9, 2.5); g.fill();
    }
    g.fillStyle = win; g.beginPath(); g.moveTo(x - 9, yb); g.lineTo(x - 9, yb - 16); g.quadraticCurveTo(x, yb - 26, x + 9, yb - 16); g.lineTo(x + 9, yb); g.closePath(); g.fill();
    g.restore();
  }
  function paintLandscape(g, T, seed) {
    const R = rng(seed);
    const X0 = CX - 400, X1 = CX + 400, Y0 = 170, Y1 = 702, HY = 476;
    let gr = g.createLinearGradient(0, Y0, 0, HY);
    gr.addColorStop(0, T.sky[0]); gr.addColorStop(0.55, T.sky[1]); gr.addColorStop(1, T.sky[2]);
    g.fillStyle = gr; g.fillRect(X0, Y0, X1 - X0, HY - Y0 + 30);
    const sx = CX - 275, sy = 212;
    gr = g.createRadialGradient(sx, sy, 4, sx, sy, 200);
    gr.addColorStop(0, 'rgba(255,253,236,0.95)'); gr.addColorStop(0.22, 'rgba(255,247,218,0.55)'); gr.addColorStop(1, 'rgba(255,242,210,0)');
    g.fillStyle = gr; g.fillRect(X0, Y0, X1 - X0, HY - Y0);
    if (T.deco === 'tulips') {
      // うすい にじ
      const cols = ['#ff9a9a', '#ffc38a', '#fff09a', '#a8e6a1', '#9fd0ff', '#c6a8ff'];
      g.save(); g.globalAlpha = 0.22; g.lineWidth = 7;
      cols.forEach((c, k) => { g.strokeStyle = c; g.beginPath(); g.arc(CX, HY + 40, 330 - k * 7, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); });
      g.restore();
    }
    for (let k = 0; k < 7; k++) {
      const side = k % 2 ? 1 : -1;
      cloud(g, CX + side * (125 + R() * 245), 198 + R() * 118, 30 + R() * 26, R);
    }
    // 遠くの丘
    const hills = (yy, amp, col, alpha) => {
      g.save(); g.globalAlpha = alpha; g.fillStyle = col; g.beginPath(); g.moveTo(X0, Y1); g.lineTo(X0, yy);
      const n = 7; let px = X0;
      for (let i = 1; i <= n; i++) { const nx = X0 + (X1 - X0) * i / n, ny = yy - R() * amp; g.quadraticCurveTo((px + nx) / 2, ny - amp * 0.7 * R(), nx, ny); px = nx; }
      g.lineTo(X1, Y1); g.closePath(); g.fill(); g.restore();
    };
    hills(HY - 26, 26, T.hillFar, 0.85);
    castle(g, CX + 262, HY - 4, T);
    hills(HY - 2, 14, T.hill, 1);
    gr = g.createLinearGradient(0, HY, 0, Y1);
    gr.addColorStop(0, T.ground[0]); gr.addColorStop(1, T.ground[1]);
    g.fillStyle = gr; g.beginPath(); g.moveTo(X0, HY + 10);
    for (let x = X0; x <= X1; x += 40) g.lineTo(x, HY + 8 + Math.sin(x * 0.02) * 4);
    g.lineTo(X1, Y1); g.lineTo(X0, Y1); g.closePath(); g.fill();
    // 小道
    g.save(); g.globalAlpha = 0.75; g.fillStyle = '#f1e4c6';
    g.beginPath(); g.moveTo(CX - 70, Y1); g.bezierCurveTo(CX - 40, 610, CX + 210, 560, CX + 254, HY + 8);
    g.lineTo(CX + 268, HY + 8); g.bezierCurveTo(CX + 250, 570, CX + 60, 630, CX + 84, Y1); g.closePath(); g.fill(); g.restore();
    // 木
    const treeCol = T.tree;
    tree(g, CX - 300, 560, 220, treeCol, R, T.deco === 'blossom');
    tree(g, CX - 190, 520, 130, T.deco === 'autumn' ? '#e9c34a' : treeCol, R, T.deco === 'blossom');
    tree(g, CX + 345, 545, 170, T.deco === 'autumn' ? '#e07b3c' : treeCol, R, T.deco === 'blossom');
    if (T.deco === 'roses') {
      for (const bx of [CX - 330, CX - 250, CX + 205, CX + 300]) {
        wcBlob(g, bx, 600, 48, 26, '#6fae62', 0.9, R); wcBlob(g, bx + 10, 590, 30, 18, '#8cc57b', 0.6, R);
        for (let k = 0; k < 7; k++) { const x = bx + (R() - 0.5) * 70, y = 590 + (R() - 0.5) * 28; g.fillStyle = '#f37aa0'; circ(g, x, y, 4.2); g.fill(); g.strokeStyle = 'rgba(180,40,90,0.5)'; g.lineWidth = 0.9; g.beginPath(); g.arc(x, y, 2.2, 0, 4.5); g.stroke(); }
      }
    }
    if (T.deco === 'tulips') {
      for (let k = 0; k < 26; k++) {
        const side = k % 2 ? 1 : -1, x = CX + side * (150 + R() * 230), y = 630 + R() * 55;
        g.strokeStyle = '#5c9d4e'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 20); g.stroke();
        g.fillStyle = T.flowers[(R() * 4) | 0] === '#ffffff' ? '#ffb3c6' : T.flowers[(R() * 4) | 0];
        g.beginPath(); g.moveTo(x - 5, y - 24); g.lineTo(x - 5, y - 32); g.lineTo(x - 2, y - 28); g.lineTo(x, y - 33); g.lineTo(x + 2, y - 28); g.lineTo(x + 5, y - 32); g.lineTo(x + 5, y - 24); g.quadraticCurveTo(x, y - 17, x - 5, y - 24); g.closePath(); g.fill();
      }
    }
    if (T.deco === 'autumn') {
      for (let k = 0; k < 60; k++) { const x = CX + (R() - 0.5) * 760, y = 560 + R() * 130; g.fillStyle = ['#e9803d', '#f2b84b', '#c9582c'][k % 3]; ell(g, x, y, 4, 2.2, R() * 3); g.fill(); }
      for (let k = 0; k < 10; k++) { const x = CX + (k % 2 ? 1 : -1) * (130 + R() * 240), y = 200 + R() * 260; g.fillStyle = ['#e9803d', '#f2b84b'][k % 2]; ell(g, x, y, 4.5, 2.4, R() * 3); g.fill(); }
    }
    if (T.deco === 'blossom') {
      for (let k = 0; k < 40; k++) { const x = CX + (k % 2 ? 1 : -1) * (100 + R() * 290), y = 190 + R() * 500; g.fillStyle = 'rgba(255,190,210,0.85)'; ell(g, x, y, 3, 2, R() * 3); g.fill(); }
    }
    // 草
    for (let k = 0; k < 340; k++) {
      const x = X0 + R() * (X1 - X0), y = HY + 20 + Math.pow(R(), 0.7) * (Y1 - HY - 20);
      const h = 3 + (y - HY) / 30;
      g.strokeStyle = 'rgba(70,130,60,' + (0.15 + R() * 0.25).toFixed(3) + ')'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 3, y - h); g.stroke();
    }
    // 花
    for (let k = 0; k < 170; k++) {
      const side = R() < 0.5 ? -1 : 1, dx = side * (36 + Math.pow(R(), 0.8) * 360), y = 556 + R() * 140;
      if (Math.abs(dx) < 100 && y > 600) continue;
      const r = 1.3 + R() * 2.2 * (y - 520) / 160;
      g.globalAlpha = 0.9; g.fillStyle = T.flowers[(R() * T.flowers.length) | 0]; circ(g, CX + dx, y, r); g.fill();
      g.fillStyle = 'rgba(255,220,90,0.9)'; circ(g, CX + dx, y, r * 0.35); g.fill(); g.globalAlpha = 1;
    }
    // 紙の質感
    g.globalAlpha = 0.5; g.fillStyle = PAPER_PAT_FOR(g); g.fillRect(X0, Y0, X1 - X0, Y1 - Y0); g.globalAlpha = 1;
  }
  let PAPER = null;
  function PAPER_PAT_FOR(g) { return g.createPattern(PAPER, 'repeat'); }
  function makePaper() {
    const n = 128, c = mk(n, n), g = c.getContext('2d'), id = g.createImageData(n, n), R = rng(11);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = R();
      if (v < 0.5) { id.data[i] = 120; id.data[i + 1] = 90; id.data[i + 2] = 60; id.data[i + 3] = (R() * 22) | 0; }
      else { id.data[i] = 255; id.data[i + 1] = 255; id.data[i + 2] = 250; id.data[i + 3] = (R() * 28) | 0; }
    }
    g.putImageData(id, 0, 0);
    return c;
  }

  function makeScenery(T, bi) {
    const b = BOOKS[bi];
    const c = mk(b.w * RS, PAGE_H * RS), g = c.getContext('2d');
    g.scale(RS, RS); g.translate(-b.xl, -b.pt);
    paintLandscape(g, T, 4100 + T.idx * 97);
    return c;
  }

  // 白いふちどり（型抜きしおり風）
  function bordered(src, rpx, outline) {
    const pad = Math.ceil(rpx + 3);
    const sil = mk(src.width + pad * 2, src.height + pad * 2), sg = sil.getContext('2d');
    const out = mk(src.width + pad * 2, src.height + pad * 2), og = out.getContext('2d');
    const ring = (r, col) => {
      sg.clearRect(0, 0, sil.width, sil.height); sg.globalCompositeOperation = 'source-over';
      for (const f of [0.45, 1]) for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; sg.drawImage(src, pad + Math.cos(a) * r * f, pad + Math.sin(a) * r * f); }
      sg.globalCompositeOperation = 'source-in'; sg.fillStyle = col; sg.fillRect(0, 0, sil.width, sil.height);
      og.drawImage(sil, 0, 0);
    };
    if (outline) ring(rpx + 1.2 * RS * 0.6, 'rgba(120,90,60,0.5)');
    ring(rpx, '#fffdf8');
    og.drawImage(src, pad, pad);
    // かげ用シルエット
    const sh = mk(out.width, out.height), shg = sh.getContext('2d');
    shg.drawImage(out, 0, 0); shg.globalCompositeOperation = 'source-in'; shg.fillStyle = 'rgba(50,30,10,0.35)'; shg.fillRect(0, 0, sh.width, sh.height);
    return { c: out, sh, pad };
  }

  const CARD_SC = 0.9, PEEK_SC = 0.5, CARD_HDY = 36;
  function spritePose() {
    const P = basePose(); P.eye = 'open'; P.aL = [0.42, -0.95]; P.aR = [0.42, -0.95]; P.tail = 0.2; return P;
  }
  function makeFigSprites(T) {
    const P = spritePose();
    // カード（全身）
    {
      const x0 = -158, x1 = 158, y0 = 168 + CARD_HDY, y1 = 704, k = CARD_SC * RS;
      const A = mk((x1 - x0) * k, (y1 - y0) * k), ga = A.getContext('2d');
      ga.scale(k, k); ga.translate(-x0, -y0); P.headDY = CARD_HDY; drawPrincess(ga, T, P, 7); P.headDY = 0;
      const B = bordered(A, 2.2 * RS * (CARD_SC / PEEK_SC), true);
      T.card = { c: B.c, sh: B.sh, pad: B.pad, k, x0, y0 };
    }
    // 耳のぞき
    {
      const x0 = -78, x1 = 78, y0 = FIG.HCY - 104, y1 = FIG.CROP + 22, k = PEEK_SC * RS;
      const A = mk((x1 - x0) * k, (y1 - y0) * k), ga = A.getContext('2d');
      ga.scale(k, k); ga.translate(-x0, -y0); drawPrincess(ga, T, P, 4);
      const B = bordered(A, 2.2 * RS, true);
      T.ears = { c: B.c, sh: B.sh, pad: B.pad, k, x0, y0 };
    }
    // しっぽのぞき
    {
      const ext = { cat: [-36, 44, 116], rabbit: [-26, 26, 38], squirrel: [-56, 60, 172], fox: [-34, 36, 128] }[T.tail];
      const x0 = ext[0], x1 = ext[1], y0 = -8, y1 = ext[2], k = PEEK_SC * RS * ({ cat: 1.3, rabbit: 1.5, squirrel: 0.82, fox: 1.2 }[T.tail]);
      const A = mk((x1 - x0) * k, (y1 - y0) * k), ga = A.getContext('2d');
      ga.scale(k, k); ga.translate(-x0, -y0); drawTail(ga, T, 0);
      const B = bordered(A, 2.2 * RS, true);
      const top = Math.round(B.pad + (0 - y0) * k);
      const c = mk(B.c.width, B.c.height - top), sh = mk(B.c.width, B.c.height - top);
      c.getContext('2d').drawImage(B.c, 0, -top); sh.getContext('2d').drawImage(B.sh, 0, -top);
      T.tailS = { c, sh, pad: B.pad, k, x0 };
    }
  }

  // ------------------------------------------------------------------
  // 本のスプライト
  // ------------------------------------------------------------------
  const SPR = { gold: [], lines: [], shade: [], boardB: [], boardT: [], top: [], glint: null };
  function makeGold(b) {
    // 三方金の小口：なめらかな金、ごく細いページの線、磨いた光の帯
    const w = b.w, h = PAGE_H, c = mk(w * RS, h * RS), g = c.getContext('2d'); g.scale(RS, RS);
    const R = rng(300 + b.i * 13);
    let gr = g.createLinearGradient(0, 0, 0, h);
    [[0, '#fbe7a6'], [0.08, '#f0cf7c'], [0.3, '#dcae54'], [0.42, '#f4d688'], [0.47, '#fff3c6'], [0.53, '#f6db8f'],
      [0.7, '#d9a94f'], [0.88, '#c3913c'], [1, '#e1bb68']].forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // 部屋の映りこみ（ぼんやりした明暗）
    for (let i = 0; i < 9; i++) {
      const x = R() * w, r = 60 + R() * 120;
      const rg = g.createRadialGradient(x, h * 0.5, 0, x, h * 0.5, r);
      const a = 0.04 + R() * 0.06;
      rg.addColorStop(0, R() < 0.55 ? 'rgba(255,250,225,' + a.toFixed(3) + ')' : 'rgba(150,100,30,' + a.toFixed(3) + ')'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.scale(1, 0.4); g.fillStyle = rg; g.fillRect(x - r, h * 1.25 - r, 2 * r, 2 * r); g.restore();
    }
    // ごく細いページの線
    let y = 0;
    while (y < h) {
      g.fillStyle = 'rgba(120,80,20,' + (0.04 + R() * 0.07).toFixed(3) + ')'; g.fillRect(0, y, w, 0.3);
      g.fillStyle = 'rgba(255,248,215,' + (0.03 + R() * 0.08).toFixed(3) + ')'; g.fillRect(0, y + 0.35, w, 0.3);
      y += 0.9 + R() * 0.9;
    }
    // ところどころ金がうすい横すじ
    for (let i = 0; i < 6; i++) { const yy = R() * h; g.fillStyle = 'rgba(150,105,40,0.10)'; g.fillRect(0, yy, w, 0.6 + R()); }
    // 磨いた光の帯（細く、くっきり）
    gr = g.createLinearGradient(0, h * 0.4, 0, h * 0.56);
    gr.addColorStop(0, 'rgba(255,255,240,0)'); gr.addColorStop(0.5, 'rgba(255,255,244,0.42)'); gr.addColorStop(1, 'rgba(255,255,240,0)');
    g.fillStyle = gr; g.fillRect(0, h * 0.4, w, h * 0.16);
    gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,255,245,0.22)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.04)'); gr.addColorStop(0.65, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(70,40,0,0.18)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h * 0.012; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,235,0.35)' : 'rgba(110,70,10,0.18)'; g.fillRect(R() * w, R() * h, 0.6, 0.4); }
    return c;
  }
  function makeLines(b) {
    const w = b.w, h = PAGE_H, c = mk(w * RS, h * RS), g = c.getContext('2d'); g.scale(RS, RS);
    const R = rng(500 + b.i * 7);
    let y = 0;
    while (y < h) {
      g.fillStyle = 'rgba(95,65,30,' + (0.05 + R() * 0.1).toFixed(3) + ')'; g.fillRect(0, y, w, 0.4);
      g.fillStyle = 'rgba(240,198,104,' + (0.1 + R() * 0.2).toFixed(3) + ')'; g.fillRect(0, y + 0.4, w, 0.32);
      g.fillStyle = 'rgba(255,255,255,' + (R() * 0.1).toFixed(3) + ')'; g.fillRect(0, y + 0.72, w, 0.4);
      y += 1.25 + R() * 1.0;
    }
    g.globalAlpha = 0.7; g.fillStyle = g.createPattern(PAPER, 'repeat'); g.fillRect(0, 0, w, h); g.globalAlpha = 1;
    return c;
  }
  function makeShade(b) {
    const w = b.w, h = PAGE_H, c = mk(w * RS, h * RS), g = c.getContext('2d'); g.scale(RS, RS);
    let gr = g.createLinearGradient(0, 0, 0, 13);
    gr.addColorStop(0, 'rgba(45,25,5,0.5)'); gr.addColorStop(0.35, 'rgba(45,25,5,0.16)'); gr.addColorStop(1, 'rgba(45,25,5,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, 13);
    gr = g.createLinearGradient(0, h - 6, 0, h); gr.addColorStop(0, 'rgba(45,25,5,0)'); gr.addColorStop(1, 'rgba(45,25,5,0.28)');
    g.fillStyle = gr; g.fillRect(0, h - 6, w, 6);
    gr = g.createLinearGradient(0, 0, 28, 0); gr.addColorStop(0, 'rgba(45,25,5,0.22)'); gr.addColorStop(1, 'rgba(45,25,5,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 28, h);
    gr = g.createLinearGradient(w - 30, 0, w, 0); gr.addColorStop(0, 'rgba(45,25,5,0)'); gr.addColorStop(1, 'rgba(45,25,5,0.34)');
    g.fillStyle = gr; g.fillRect(w - 30, 0, 30, h);
    gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,248,225,0.1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(30,15,0,0.1)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    return c;
  }
  function makeBoard(b, sliver) {
    const w = b.w + 2 * OV, h = BOARD + (sliver ? 2 : 0);
    const c = mk(w * RS, h * RS), g = c.getContext('2d'); g.scale(RS, RS);
    const C = b.cl; let y0 = 0;
    if (sliver) {
      g.fillStyle = rgb(mixc(C, WH, 0.22)); g.fillRect(1.5, 0, w - 3, 2.6);
      g.fillStyle = 'rgba(30,15,0,0.4)'; g.fillRect(OV, 0, b.w, 0.9);
      y0 = 2;
    }
    rr(g, 0, y0, w, BOARD, 3.4);
    let gr = g.createLinearGradient(0, y0, 0, y0 + BOARD);
    gr.addColorStop(0, rgb(mixc(C, WH, 0.42))); gr.addColorStop(0.16, rgb(mixc(C, WH, 0.15))); gr.addColorStop(0.5, rgb(C)); gr.addColorStop(1, rgb(mixc(C, BK, 0.42)));
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    const R = rng(77 + b.i * 31 + (sliver ? 7 : 3));
    for (let i = 0; i < w * BOARD * 0.7; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)'; g.fillRect(R() * w, y0 + R() * BOARD, 0.7, 0.5); }
    gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,250,235,0.18)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.2)');
    g.fillStyle = gr; g.fillRect(0, y0, w, BOARD);
    for (const x of [0, w]) {
      const rg = g.createRadialGradient(x, y0 + BOARD / 2, 0, x, y0 + BOARD / 2, 10);
      rg.addColorStop(0, 'rgba(255,238,210,0.3)'); rg.addColorStop(1, 'rgba(255,238,210,0)');
      g.fillStyle = rg; g.fillRect(x - 10, y0, 20, BOARD);
    }
    g.restore();
    return c;
  }
  function makeTop(b) {
    const w = b.w + 2 * OV, d = b.depth, ins = 9;
    const c = mk(w * RS, (d + 1) * RS), g = c.getContext('2d'); g.scale(RS, RS);
    const C = b.cl;
    const shape = () => { g.beginPath(); g.moveTo(0.5, d); g.lineTo(ins, 2); g.quadraticCurveTo(w / 2, -0.5, w - ins, 2); g.lineTo(w - 0.5, d); g.closePath(); };
    shape();
    let gr = g.createLinearGradient(0, 0, 0, d);
    gr.addColorStop(0, rgb(mixc(C, BK, 0.28))); gr.addColorStop(0.7, rgb(mixc(C, WH, 0.04))); gr.addColorStop(1, rgb(mixc(C, WH, 0.2)));
    g.fillStyle = gr; g.fill();
    g.save(); shape(); g.clip();
    const R = rng(91 + b.i);
    for (let i = 0; i < w * d * 0.6; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)'; g.fillRect(R() * w, R() * d, 0.8, 0.5); }
    gr = g.createLinearGradient(0, 0, w, d * 0.5);
    gr.addColorStop(0, 'rgba(255,250,235,0.24)'); gr.addColorStop(0.3, 'rgba(255,250,235,0.07)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.16)');
    g.fillStyle = gr; g.fillRect(0, 0, w, d);
    const frame = (fy, by, fi, bi2) => { g.beginPath(); g.moveTo(fi, fy); g.lineTo(bi2, by); g.lineTo(w - bi2, by); g.lineTo(w - fi, fy); g.closePath(); };
    g.strokeStyle = 'rgba(40,20,0,0.35)'; g.lineWidth = 1.4; frame(d - 5 + 0.6, 5.6, 18, ins + 14); g.stroke();
    g.strokeStyle = b.stamp; g.lineWidth = 1.3; frame(d - 5, 5, 18, ins + 14); g.stroke();
    g.lineWidth = 0.7; frame(d - 9, 8.5, 28, ins + 22); g.stroke();
    // 中央の飾り
    g.lineWidth = 1.2; ell(g, w / 2, d * 0.55, 58, d * 0.24); g.stroke();
    g.globalAlpha = 0.25; g.fillStyle = b.stamp; g.fill(); g.globalAlpha = 1;
    if (b.i === 2) {
      g.fillStyle = b.stamp; g.save(); g.translate(w / 2, d * 0.56); g.scale(1, 0.42);
      g.beginPath(); g.moveTo(-16, 8); g.lineTo(-19, -8); g.lineTo(-8, 0); g.lineTo(0, -14); g.lineTo(8, 0); g.lineTo(19, -8); g.lineTo(16, 8); g.closePath(); g.fill();
      g.restore();
      for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(w / 2 + sx * 82, d * 0.55, 14, 3.2, 0, 0, TAU); g.stroke(); }
    }
    g.restore();
    g.strokeStyle = rgb(mixc(C, WH, 0.55), 0.6); g.lineWidth = 1; g.beginPath(); g.moveTo(1, d - 0.5); g.lineTo(w - 1, d - 0.5); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(ins, 2); g.quadraticCurveTo(w / 2, -0.5, w - ins, 2); g.stroke();
    return c;
  }
  const GLW = 260;
  function makeGlint() {
    const c = mk(GLW * RS, PAGE_H * RS), g = c.getContext('2d'); g.scale(RS, RS);
    const gr = g.createLinearGradient(0, 0, GLW, PAGE_H);
    gr.addColorStop(0, 'rgba(255,255,240,0)'); gr.addColorStop(0.4, 'rgba(255,255,240,0)'); gr.addColorStop(0.47, 'rgba(255,255,240,0.35)');
    gr.addColorStop(0.5, 'rgba(255,255,245,1)'); gr.addColorStop(0.53, 'rgba(255,255,240,0.35)');
    gr.addColorStop(0.6, 'rgba(255,255,240,0)'); gr.addColorStop(1, 'rgba(255,255,240,0)');
    g.fillStyle = gr; g.fillRect(0, 0, GLW, PAGE_H);
    return c;
  }
  function buildBookSprites() {
    if (!PAPER) PAPER = makePaper();
    BOOKS.forEach((b, i) => {
      SPR.gold[i] = makeGold(b); SPR.lines[i] = makeLines(b); SPR.shade[i] = makeShade(b);
      SPR.boardB[i] = makeBoard(b, true); SPR.boardT[i] = makeBoard(b, false); SPR.top[i] = makeTop(b);
    });
    SPR.glint = makeGlint();
  }

  // 重い下ごしらえは1フレームに1つずつ
  const jobs = [];
  function themeReady(T) { return T.scen[0] && T.scen[1] && T.scen[2] && T.card; }
  function queueTheme(T) {
    for (let i = 0; i < 3; i++) jobs.push(() => { if (!T.scen[i]) T.scen[i] = makeScenery(T, i); });
    jobs.push(() => { if (!T.card) makeFigSprites(T); });
  }
  function ensureTheme(T) {
    for (let i = 0; i < 3; i++) if (!T.scen[i]) T.scen[i] = makeScenery(T, i);
    if (!T.card) makeFigSprites(T);
  }
  function invalidateThemes() { THEMES.forEach(T => { T.scen = []; T.card = null; T.ears = null; T.tailS = null; }); }

  // ------------------------------------------------------------------
  // 背景（図書館の児童書コーナー）
  // ------------------------------------------------------------------
  const WIN = { x: 46, y: 30, w: 394, h: 266 };
  const PANES = [];
  (function () {
    const fr = 13, mul = 10, iw = (WIN.w - 2 * fr - mul) / 2, ih = (WIN.h - 2 * fr - mul) / 2;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) PANES.push({ x: WIN.x + fr + c * (iw + mul), y: WIN.y + fr + r * (ih + mul), w: iw, h: ih });
  })();
  const SPINE_COLS = ['#e4574b', '#f2a541', '#f3cf55', '#3caea3', '#2f6f9f', '#8e6bbf', '#ef8fb3', '#7bc96f', '#f4eedd', '#5b8bd9', '#d9703c', '#64b5c9', '#c25b7a'];

  function pictureBook(g, x, y, w, h, kind, R) {
    // 表紙を見せて立てかけた絵本（文字なし）
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(60,40,20,0.25)'; g.fillRect(4, 4, w, h);
    const bgc = { apple: '#fbf1dc', whale: '#bfe4f6', sun: '#fff2b8', bear: '#f7d9c4', boat: '#d6efe6' }[kind];
    g.fillStyle = bgc; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 0, 5, h);
    if (kind === 'apple') {
      g.fillStyle = '#e2453c'; circ(g, w * 0.52, h * 0.58, w * 0.26); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.5)'; circ(g, w * 0.43, h * 0.5, w * 0.07); g.fill();
      g.strokeStyle = '#6b4a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.52, h * 0.36); g.lineTo(w * 0.55, h * 0.26); g.stroke();
      g.fillStyle = '#57a64a'; ell(g, w * 0.63, h * 0.3, w * 0.1, w * 0.05, -0.5); g.fill();
    } else if (kind === 'whale') {
      g.fillStyle = '#3f7fc0'; ell(g, w * 0.5, h * 0.6, w * 0.32, h * 0.16); g.fill();
      g.beginPath(); g.moveTo(w * 0.8, h * 0.58); g.lineTo(w * 0.95, h * 0.46); g.lineTo(w * 0.93, h * 0.68); g.closePath(); g.fill();
      g.fillStyle = '#fff'; circ(g, w * 0.32, h * 0.56, 3); g.fill();
      g.strokeStyle = '#7cc6f0'; g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.42, h * 0.42); g.lineTo(w * 0.42, h * 0.3); g.moveTo(w * 0.42, h * 0.34); g.lineTo(w * 0.36, h * 0.26); g.moveTo(w * 0.42, h * 0.34); g.lineTo(w * 0.48, h * 0.26); g.stroke();
      g.fillStyle = '#4fa3d9'; g.fillRect(0, h * 0.8, w, h * 0.2);
    } else if (kind === 'sun') {
      g.fillStyle = '#7cc46a'; ell(g, w * 0.3, h * 0.95, w * 0.5, h * 0.25); g.fill(); ell(g, w * 0.85, h, w * 0.5, h * 0.28); g.fill();
      g.fillStyle = '#f7a531'; circ(g, w * 0.55, h * 0.38, w * 0.17); g.fill();
      g.strokeStyle = '#f7a531'; g.lineWidth = 3;
      for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; g.beginPath(); g.moveTo(w * 0.55 + Math.cos(a) * w * 0.23, h * 0.38 + Math.sin(a) * w * 0.23); g.lineTo(w * 0.55 + Math.cos(a) * w * 0.31, h * 0.38 + Math.sin(a) * w * 0.31); g.stroke(); }
    } else if (kind === 'bear') {
      g.fillStyle = '#a0683e'; circ(g, w * 0.5, h * 0.58, w * 0.27); g.fill(); circ(g, w * 0.3, h * 0.36, w * 0.1); g.fill(); circ(g, w * 0.7, h * 0.36, w * 0.1); g.fill();
      g.fillStyle = '#e8c49e'; ell(g, w * 0.5, h * 0.66, w * 0.12, w * 0.09); g.fill();
      g.fillStyle = '#3a2418'; circ(g, w * 0.4, h * 0.54, 3); g.fill(); circ(g, w * 0.6, h * 0.54, 3); g.fill(); circ(g, w * 0.5, h * 0.63, 3.5); g.fill();
    } else {
      g.fillStyle = '#4fa3d9'; g.fillRect(0, h * 0.7, w, h * 0.3);
      g.fillStyle = '#e8573f'; g.beginPath(); g.moveTo(w * 0.22, h * 0.68); g.lineTo(w * 0.8, h * 0.68); g.lineTo(w * 0.7, h * 0.8); g.lineTo(w * 0.3, h * 0.8); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * 0.5, h * 0.25); g.lineTo(w * 0.5, h * 0.64); g.lineTo(w * 0.26, h * 0.64); g.closePath(); g.fill();
    }
    g.restore();
  }

  function drawFar(g) {
    const R = rng(777);
    let gr = g.createLinearGradient(0, -200, 0, 360);
    gr.addColorStop(0, '#ece2d1'); gr.addColorStop(1, '#f6efe3');
    g.fillStyle = gr; g.fillRect(-800, -400, DW + 1600, DH + 800);
    gr = g.createRadialGradient(240, 170, 40, 240, 170, 820);
    gr.addColorStop(0, 'rgba(255,253,244,0.95)'); gr.addColorStop(0.5, 'rgba(255,250,238,0.35)'); gr.addColorStop(1, 'rgba(255,250,238,0)');
    g.fillStyle = gr; g.fillRect(-800, -400, DW + 1600, 800);
    // 天井の木の帯
    g.fillStyle = '#e2d2b8'; g.fillRect(-800, -30, DW + 1600, 34);
    g.fillStyle = 'rgba(150,120,80,0.25)'; g.fillRect(-800, 2, DW + 1600, 3);
    // 窓
    g.fillStyle = 'rgba(120,100,80,0.18)'; g.fillRect(WIN.x - 18, WIN.y - 12, WIN.w + 36, WIN.h + 32);
    g.fillStyle = '#fbfaf6'; g.fillRect(WIN.x - 10, WIN.y - 10, WIN.w + 20, WIN.h + 20);
    g.fillStyle = '#e6e1d6'; g.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);
    g.fillStyle = '#fefefb';
    g.fillRect(WIN.x + WIN.w / 2 - 6, WIN.y, 12, WIN.h); g.fillRect(WIN.x, WIN.y + WIN.h / 2 - 6, WIN.w, 12);
    g.fillStyle = '#fdfcf8'; g.fillRect(WIN.x - 24, WIN.y + WIN.h + 6, WIN.w + 48, 11);
    g.fillStyle = 'rgba(120,100,80,0.25)'; g.fillRect(WIN.x - 24, WIN.y + WIN.h + 17, WIN.w + 48, 5);
    // 右の壁：コルクボード
    drawCork(g, R);
  }
  function drawFront(g) {
    const R = rng(778);
    // 窓辺の植木鉢
    g.fillStyle = '#c9744a'; g.beginPath(); g.moveTo(WIN.x + 300, WIN.y + WIN.h + 6); g.lineTo(WIN.x + 304, WIN.y + WIN.h - 26); g.lineTo(WIN.x + 346, WIN.y + WIN.h - 26); g.lineTo(WIN.x + 350, WIN.y + WIN.h + 6); g.closePath(); g.fill();
    g.fillStyle = '#b5623b'; g.fillRect(WIN.x + 301, WIN.y + WIN.h - 30, 48, 7);
    for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? '#5aa24d' : '#78bd62'; ell(g, WIN.x + 325 + (R() - 0.5) * 50, WIN.y + WIN.h - 44 - R() * 26, 12, 7, R() * 3); g.fill(); }
    drawShelves(g, R);
  }
  function drawCork(g, R) {
    const bx = 958, by = 62, bw = 216, bh = 186;
    g.fillStyle = '#c79e6d'; g.fillRect(bx - 8, by - 8, bw + 16, bh + 16);
    g.fillStyle = '#d6a46b'; g.fillRect(bx, by, bw, bh);
    for (let k = 0; k < 500; k++) { g.fillStyle = R() < 0.5 ? 'rgba(140,90,40,0.35)' : 'rgba(250,220,170,0.35)'; g.fillRect(bx + R() * bw, by + R() * bh, 2, 2); }
    const papers = [[bx + 14, by + 16, 86, 70, -0.05, 'sun'], [bx + 112, by + 22, 90, 66, 0.06, 'flower'], [bx + 40, by + 100, 92, 70, 0.03, 'house']];
    for (const [px, py, pw, ph, rot, kind] of papers) {
      g.save(); g.translate(px + pw / 2, py + ph / 2); g.rotate(rot);
      g.fillStyle = 'rgba(80,50,20,0.25)'; g.fillRect(-pw / 2 + 3, -ph / 2 + 3, pw, ph);
      g.fillStyle = '#fffdf6'; g.fillRect(-pw / 2, -ph / 2, pw, ph);
      g.lineWidth = 4; g.lineCap = 'round';
      if (kind === 'sun') { g.strokeStyle = '#f5a623'; circ(g, 0, 0, 14); g.stroke(); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); g.lineTo(Math.cos(a) * 28, Math.sin(a) * 28); g.stroke(); } }
      else if (kind === 'flower') { g.strokeStyle = '#3f9b4b'; g.beginPath(); g.moveTo(0, 28); g.lineTo(0, 0); g.stroke(); g.strokeStyle = '#e8467c'; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; circ(g, Math.cos(a) * 9, -6 + Math.sin(a) * 9, 6); g.stroke(); } }
      else { g.strokeStyle = '#3b6fc1'; g.strokeRect(-18, -4, 36, 26); g.strokeStyle = '#e0533d'; g.beginPath(); g.moveTo(-24, -2); g.lineTo(0, -24); g.lineTo(24, -2); g.stroke(); }
      g.fillStyle = ['#e34b4b', '#3b8fe0', '#f2c230'][(R() * 3) | 0]; circ(g, 0, -ph / 2 + 6, 4); g.fill();
      g.restore();
    }
  }
  function drawShelves(g, R) {
    let gr;
    // 本棚
    const top = 334;
    g.fillStyle = '#e8d3ae'; g.fillRect(-800, top - 12, DW + 1600, 10);
    g.fillStyle = '#d4b284'; g.fillRect(-800, top - 2, DW + 1600, 8);
    // 棚の上の絵本（表紙を見せて）
    const outs = [[44, 'apple'], [150, 'whale'], [962, 'sun'], [1070, 'bear']];
    for (const [x, kind] of outs) pictureBook(g, x, top - 108, 92, 98, kind, R);
    pictureBook(g, -70, top - 100, 90, 92, 'boat', R);
    // 棚の本体
    g.fillStyle = '#d9bb8d'; g.fillRect(-800, top + 6, DW + 1600, 340);
    const shelfYs = [[top + 12, 462], [474, 600]];
    for (let x = -300; x < DW + 300; x += 262) {
      for (const [y0, y1] of shelfYs) {
        g.fillStyle = '#b8966a'; g.fillRect(x + 16, y0, 246, y1 - y0);
        gr = g.createLinearGradient(0, y0, 0, y0 + 30); gr.addColorStop(0, 'rgba(60,40,20,0.35)'); gr.addColorStop(1, 'rgba(60,40,20,0)');
        g.fillStyle = gr; g.fillRect(x + 16, y0, 246, 30);
        let bx2 = x + 20;
        while (bx2 < x + 252) {
          const r = R();
          if (r < 0.1 && bx2 < x + 190) {
            // 表紙を見せた絵本
            pictureBook(g, bx2 + 4, y1 - 98, 64, 96, ['apple', 'sun', 'whale', 'bear', 'boat'][(R() * 5) | 0], R);
            bx2 += 74; continue;
          }
          const w = 12 + R() * 22, h = Math.min(y1 - y0 - 8, 66 + R() * 44);
          if (bx2 + w > x + 258) break;
          const col = SPINE_COLS[(R() * SPINE_COLS.length) | 0];
          g.fillStyle = col; g.fillRect(bx2, y1 - h, w, h);
          g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(bx2 + 1, y1 - h, 2, h);
          g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(bx2 + w - 2, y1 - h, 2, h);
          if (R() < 0.6) { g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(bx2 + 2, y1 - h + 8, w - 4, 3); g.fillRect(bx2 + 2, y1 - 12, w - 4, 3); }
          bx2 += w + (R() < 0.15 ? 6 : 0.8);
        }
        g.fillStyle = '#d6b789'; g.fillRect(x + 16, y1, 246, 12);
      }
      g.fillStyle = '#cfae80'; g.fillRect(x, top + 6, 18, 340);
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, top + 6, 3, 340);
    }
    // 棚の前にゆかのマット（見えるのは机の下だけ）
  }

  function softBlur(src, passes) {
    let c = src;
    for (let i = 0; i < passes; i++) {
      const d = mk(c.width / 2, c.height / 2); d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); c = d;
    }
    for (let i = 0; i < passes; i++) {
      const u = mk(c.width * 2, c.height * 2); const ug = u.getContext('2d'); ug.imageSmoothingQuality = 'high'; ug.drawImage(c, 0, 0, u.width, u.height); c = u;
    }
    return c;
  }

  function drawTable(g) {
    const T0 = 574, T1 = 790, E = 18;
    let gr = g.createLinearGradient(0, T0, 0, T1);
    gr.addColorStop(0, '#d8b98c'); gr.addColorStop(1, '#efd8b0');
    g.fillStyle = gr; g.fillRect(-800, T0, DW + 1600, T1 - T0);
    const R = rng(42);
    for (let i = 0; i < 110; i++) {
      const t = R(), y = T0 + (T1 - T0) * Math.pow(t, 1.2);
      g.strokeStyle = R() < 0.55 ? 'rgba(150,100,50,' + (0.04 + R() * 0.09).toFixed(3) + ')' : 'rgba(255,246,222,' + (0.05 + R() * 0.12).toFixed(3) + ')';
      g.lineWidth = (0.5 + R() * 1.5) * (0.5 + t);
      const ph = R() * 10, amp = (1 + R() * 3) * (0.4 + t), fr = 0.003 + R() * 0.008;
      g.beginPath(); g.moveTo(-800, y);
      for (let x = -800; x <= DW + 800; x += 24) g.lineTo(x, y + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 3.1 + ph * 2) * amp * 0.3);
      g.stroke();
    }
    gr = g.createLinearGradient(0, 0, DW, 0);
    gr.addColorStop(0, 'rgba(255,250,235,0.28)'); gr.addColorStop(0.6, 'rgba(255,250,235,0)'); gr.addColorStop(1, 'rgba(80,50,20,0.08)');
    g.fillStyle = gr; g.fillRect(-800, T0, DW + 1600, T1 - T0);
    gr = g.createLinearGradient(0, T0, 0, T0 + 26);
    gr.addColorStop(0, 'rgba(90,60,30,0.22)'); gr.addColorStop(1, 'rgba(90,60,30,0)');
    g.fillStyle = gr; g.fillRect(-800, T0, DW + 1600, 26);
    // 本の山のかげ（ぼかし）
    const sc = 0.25, sc2 = mk(DW * sc + 2, DH * sc + 2), s = sc2.getContext('2d');
    s.scale(sc, sc);
    const b0 = BOOKS[0];
    s.fillStyle = 'rgba(70,40,15,0.55)'; s.fillRect(b0.xl - OV - 4, 662, b0.w + 2 * OV + 12, 52);
    s.fillStyle = 'rgba(70,40,15,0.28)';
    s.beginPath(); s.moveTo(b0.xr + OV - 14, 714); s.lineTo(b0.xr + 70, 728); s.lineTo(b0.xr + 96, 660); s.lineTo(b0.xr + 40, 600); s.lineTo(b0.xr - 30, 600); s.closePath(); s.fill();
    const bl = softBlur(sc2, 2);
    g.drawImage(bl, 0, 0, bl.width / sc, bl.height / sc);
    gr = g.createLinearGradient(0, 704, 0, 716);
    gr.addColorStop(0, 'rgba(50,25,5,0.45)'); gr.addColorStop(1, 'rgba(50,25,5,0)');
    g.fillStyle = gr; g.fillRect(b0.xl - OV - 2, 704, b0.w + 2 * OV + 6, 12);
    // 机のふち（合板の層）
    gr = g.createLinearGradient(0, T1, 0, T1 + E);
    gr.addColorStop(0, '#f7e6c4'); gr.addColorStop(0.25, '#e3c594'); gr.addColorStop(1, '#bb9663');
    g.fillStyle = gr; g.fillRect(-800, T1, DW + 1600, E);
    for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? 'rgba(120,80,40,0.2)' : 'rgba(255,240,210,0.14)'; g.fillRect(-800, T1 + 4 + k * 2.6, DW + 1600, 1.2); }
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(-800, T1, DW + 1600, 1.2);
    gr = g.createLinearGradient(0, T1 + E, 0, T1 + E + 60);
    gr.addColorStop(0, '#8a6c50'); gr.addColorStop(1, '#a88866');
    g.fillStyle = gr; g.fillRect(-800, T1 + E, DW + 1600, 1400);
  }

  function drawBackground() {
    const w = bgC.width, h = bgC.height, g = bgC.getContext('2d');
    const FS = 0.34;
    const far = mk(w * FS, h * FS), fg = far.getContext('2d');
    fg.setTransform(S * DPR * FS, 0, 0, S * DPR * FS, OX * DPR * FS, OY * DPR * FS);
    drawFar(fg);
    fg.globalCompositeOperation = 'destination-out';
    for (const p of PANES) fg.fillRect(p.x, p.y, p.w, p.h);
    fg.globalCompositeOperation = 'source-over';
    drawFront(fg);
    const far2 = softBlur(far, 1);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(far2, 0, 0, w, h);
    g.setTransform(S * DPR, 0, 0, S * DPR, OX * DPR, OY * DPR);
    drawTable(g);
  }

  // 窓の外（雲が流れ、木がゆれる）
  const SKY = { clouds: [], cloudSpr: null, treeSpr: null, last: -1, sun: 1 };
  function initSky() {
    const R = rng(5);
    for (let i = 0; i < 6; i++) SKY.clouds.push({ x: R() * (WIN.w + 300), y: WIN.y + 18 + R() * 110, s: 0.7 + R() * 0.7, v: 2.2 + R() * 2.5 });
    const cc = mk(160, 80), cg = cc.getContext('2d'); cloud(cg, 80, 46, 58, rng(9)); SKY.cloudSpr = cc;
    const tc = mk(WIN.w + 80, 150), tg = tc.getContext('2d'), Rt = rng(21);
    for (let k = 0; k < 26; k++) {
      const x = Rt() * (WIN.w + 80), y = 40 + Rt() * 90, r = 26 + Rt() * 36;
      tg.fillStyle = ['#5f9e58', '#7cb86a', '#4d8a4b', '#93c77c'][k % 4]; circ(tg, x, y, r); tg.fill();
    }
    tg.fillStyle = '#4d8a4b'; tg.fillRect(0, 110, WIN.w + 80, 40);
    SKY.treeSpr = tc;
  }
  function drawSky(t) {
    const g = skyC.getContext('2d'); const k = skyC._k;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, skyC.width, skyC.height);
    g.setTransform(S * k, 0, 0, S * k, OX * k, OY * k);
    const x0 = WIN.x - 10, y0 = WIN.y - 10, w = WIN.w + 20, h = WIN.h + 20;
    const gr = g.createLinearGradient(0, y0, 0, y0 + h);
    gr.addColorStop(0, '#5fb0ea'); gr.addColorStop(0.65, '#a9d8f6'); gr.addColorStop(1, '#d6eefa');
    g.fillStyle = gr; g.fillRect(x0, y0, w, h);
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    let shade = 0;
    for (const c of SKY.clouds) {
      const span = WIN.w + 300;
      const x = x0 - 160 + ((c.x + t * c.v) % span);
      g.drawImage(SKY.cloudSpr, x, c.y - 40 * c.s, 160 * c.s, 80 * c.s);
      // 太陽（窓の左上の外）の前を雲が通ると、部屋の光が少し弱まる
      const d = Math.abs(x + 80 * c.s - (WIN.x + 40));
      if (d < 120) shade = Math.max(shade, (1 - d / 120) * 0.45 * c.s);
    }
    const sway = Math.sin(t * 0.9) * 3 + Math.sin(t * 2.3) * 1.2;
    g.drawImage(SKY.treeSpr, x0 - 40 + sway, y0 + h - 140);
    g.restore();
    SKY.sun = 1 - shade;
  }

  // 窓からの光
  function drawBeam() {
    // 窓から入る光：机の手前右に、窓の形の日だまり（本の下の層）
    const k = beamC._k, g = beamC.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, beamC.width, beamC.height);
    g.setTransform(S * k, 0, 0, S * k, OX * k, OY * k);
    // 部屋全体にやわらかい光（窓のほうが明るい）
    let gr = g.createRadialGradient(WIN.x + WIN.w + 120, WIN.y + WIN.h * 0.8, 30, WIN.x + WIN.w + 120, WIN.y + WIN.h * 0.8, 900);
    gr.addColorStop(0, 'rgba(255,240,205,0.32)'); gr.addColorStop(0.5, 'rgba(255,240,205,0.12)'); gr.addColorStop(1, 'rgba(255,240,205,0)');
    g.fillStyle = gr; g.fillRect(-600, -300, DW + 1200, DH + 600);
    const proj = (x, y) => [x * 0.9 + 690 + (y - WIN.y) * 0.35, 716 + (y - WIN.y) * 0.24];
    g.fillStyle = 'rgba(255,236,196,0.55)';
    for (const p of PANES) {
      const A = proj(p.x, p.y), B = proj(p.x + p.w, p.y), C = proj(p.x + p.w, p.y + p.h), D = proj(p.x, p.y + p.h);
      g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(C[0], C[1]); g.lineTo(D[0], D[1]); g.closePath(); g.fill();
    }
    const tmp = softBlur(beamC, 2);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, beamC.width, beamC.height); g.drawImage(tmp, 0, 0, beamC.width, beamC.height);
  }

  // ------------------------------------------------------------------
  // 音（最初のタップで初期化、やさしい音量）
  // ------------------------------------------------------------------
  const AU = { ctx: null, master: null, noise: null };
  function initAudio() {
    if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); bgmStart(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const ctx = new AC(); AU.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
      const m = ctx.createGain(); m.gain.value = 0.0001; m.gain.setTargetAtTime(0.5, ctx.currentTime, 0.4);
      m.connect(comp); comp.connect(ctx.destination); AU.master = m;
      const len = (ctx.sampleRate * 1.2) | 0, nb = ctx.createBuffer(1, len, ctx.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      AU.noise = nb;
      const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
      if (ctx.state === 'suspended') ctx.resume();
      bgmStart();
    } catch (e) { AU.ctx = null; }
  }
  // ------------------------------------------------------------------
  // Lyria BGM（追加実装：既存の音には一切触れない。配置設計 DESIGN_d01 準拠）
  // ルーティング: bgmGain を master／comp を通さず ctx.destination へ直結。
  // ループ 0.0〜45.2秒、基準ゲイン 0.126（-18.0 dB）。
  // ------------------------------------------------------------------
  const BGM = {
    url: 'bgm_d01.mp3', base: 0.126, startOffset: 0, loopStart: 0, loopEnd: 45.2,
    gain: null, src: null, buf: null, started: false, el: null, useEl: false,
    ducks: {}, holds: {}, stopped: false,
  };
  function bgmTarget() {
    if (BGM.stopped) return 0;
    let t = BGM.base;
    for (const k in BGM.ducks) t = Math.min(t, BGM.ducks[k].g);
    for (const k in BGM.holds) t = Math.min(t, BGM.holds[k]);
    return t;
  }
  function bgmApply(tau) {
    const t = bgmTarget();
    if (BGM.useEl) { if (BGM.el) BGM.el.volume = Math.min(1, t); return; }
    if (!BGM.gain || !AU.ctx) return;
    BGM.gain.gain.setTargetAtTime(t, AU.ctx.currentTime, tau || 0.08);
  }
  function bgmDuck(key, db, attack, hold, release) {
    BGM.ducks[key] = { g: BGM.base * Math.pow(10, db / 20), exp: Date.now() + (attack + hold) * 1000, rel: release };
    bgmApply(Math.max(0.02, attack / 3));
    setTimeout(() => bgmDuckExpire(key), (attack + hold) * 1000 + 40);
  }
  function bgmDuckExpire(key) {
    const d = BGM.ducks[key]; if (!d) return;
    const remain = d.exp - Date.now();
    if (remain > 30) { setTimeout(() => bgmDuckExpire(key), remain); return; }
    delete BGM.ducks[key];
    bgmApply(Math.max(0.02, d.rel / 3));
  }
  function bgmSetStopped(on, fadeSec) {
    if (BGM.stopped === on) return;
    BGM.stopped = on;
    if (BGM.useEl) { bgmApply(0); return; }
    if (!BGM.gain || !AU.ctx) return;
    BGM.gain.gain.setTargetAtTime(bgmTarget(), AU.ctx.currentTime, Math.max(0.02, (fadeSec || 0.5) / 3));
  }
  function bgmStart() {
    if (BGM.started || !AU.ctx) return;
    BGM.started = true;
    const ctx = AU.ctx;
    try {
      BGM.gain = ctx.createGain(); BGM.gain.gain.value = 0;
      BGM.gain.connect(ctx.destination);
      fetch(BGM.url).then((r) => { if (!r.ok) throw new Error('http'); return r.arrayBuffer(); })
        .then((ab) => ctx.decodeAudioData(ab))
        .then((buf) => {
          BGM.buf = buf;
          const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
          src.loopStart = BGM.loopStart; src.loopEnd = Math.min(BGM.loopEnd, buf.duration);
          src.connect(BGM.gain); src.start(0, BGM.startOffset); BGM.src = src;
          BGM.gain.gain.setTargetAtTime(bgmTarget(), ctx.currentTime, 0.33);
          window.__lyriaBgm = { started: true, mode: 'webaudio', gainNode: BGM.gain, ctxState: () => AU.ctx && AU.ctx.state };
        })
        .catch(() => bgmStartElement());
    } catch (e) { bgmStartElement(); }
  }
  function bgmStartElement() {
    // file:// 直開き等で fetch が失敗した場合のフォールバック（設計書 §6）
    try {
      const a = new Audio(); a.preload = 'auto'; a.src = BGM.url; a.volume = 0;
      a.addEventListener('timeupdate', () => { if (a.currentTime >= BGM.loopEnd) { try { a.currentTime = BGM.loopStart; } catch (e) {} } });
      BGM.el = a; BGM.useEl = true;
      const p = a.play();
      const done = () => { a.volume = Math.min(1, bgmTarget()); window.__lyriaBgm = { started: true, mode: 'element', el: a }; };
      if (p && p.then) p.then(done).catch(() => {}); else done();
    } catch (e) { /* BGM がなくても遊べる */ }
  }
  function partialTone(f, t, vol, parts) {
    const c = AU.ctx;
    for (const [m, a, dec] of parts) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * m;
      const gn = c.createGain();
      gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * a), t + 0.008);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(gn); gn.connect(AU.master); o.start(t); o.stop(t + dec + 0.05);
    }
  }
  function bell(f, delay, vol) {
    if (!AU.ctx) return;
    partialTone(f, AU.ctx.currentTime + (delay || 0) + 0.01, vol || 0.16, [[1, 1, 1.8], [2, 0.3, 1.0], [3, 0.1, 0.6], [4.07, 0.05, 0.4]]);
  }
  function mbox(f, at, vol) {
    if (!AU.ctx) return;
    partialTone(f, at, vol, [[1, 1, 1.3], [2, 0.28, 0.7], [3, 0.08, 0.4]]);
  }
  function noiseHit(dur, vol, type, freq, q, fEnd) {
    if (!AU.ctx || !AU.noise) return;
    const c = AU.ctx, t = c.currentTime + 0.005;
    const s = c.createBufferSource(); s.buffer = AU.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (fEnd) f.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
    const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.3)); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(gn); gn.connect(AU.master);
    s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.05);
  }
  const rustle = (vol) => { bgmDuck('page', -3.0, 0.05, 0.3, 0.5); noiseHit(0.07 + Math.random() * 0.04, vol, 'bandpass', 2600 + Math.random() * 1600, 0.9); };
  function whoosh() {
    if (!AU.ctx || !AU.noise) return;
    const c = AU.ctx, t = c.currentTime + 0.01;
    const s = c.createBufferSource(); s.buffer = AU.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(1800, t + 0.6); f.frequency.exponentialRampToValueAtTime(700, t + 1.2);
    const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.06, t + 0.5); gn.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    s.connect(f); f.connect(gn); gn.connect(AU.master); s.start(t); s.stop(t + 1.4);
  }
  function thump() {
    if (!AU.ctx) return;
    const c = AU.ctx, t = c.currentTime + 0.01;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(85, t + 0.16);
    const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.22, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(gn); gn.connect(AU.master); o.start(t); o.stop(t + 0.3);
    noiseHit(0.08, 0.04, 'lowpass', 1400, 0.7);
  }
  function blip(f0, f1, vol) {
    if (!AU.ctx) return;
    const c = AU.ctx, t = c.currentTime + 0.01;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.12);
    const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(gn); gn.connect(AU.master); o.start(t); o.stop(t + 0.25);
  }
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // オリジナルの小さなワルツ（オルゴール風）
  const MEL = [[69, 1], [72, 1], [77, 1], [76, 2], [72, 1], [74, 1], [77, 1], [81, 1], [79, 3],
    [81, 1], [79, 1], [77, 1], [76, 2], [79, 1], [77, 1], [74, 1], [76, 1], [77, 3]];
  const ACC = [[53, 57, 60], [48, 55, 64], [46, 53, 62], [48, 55, 64], [53, 57, 60], [48, 55, 58], [46, 53, 62], [53, 57, 60]];
  const BEAT = 0.5;
  function playWaltz() {
    if (!AU.ctx) return;
    const t0 = AU.ctx.currentTime + 0.08;
    let t = t0;
    for (const [m, d] of MEL) { mbox(mtof(m), t, 0.12); t += d * BEAT / SPEED; }
    for (let bar = 0; bar < 8; bar++) {
      const tb = t0 + bar * 3 * BEAT / SPEED, [b, c1, c2] = ACC[bar];
      mbox(mtof(b), tb, 0.065);
      for (const bt of [1, 2]) { mbox(mtof(c1), tb + bt * BEAT / SPEED, 0.032); mbox(mtof(c2), tb + bt * BEAT / SPEED, 0.028); }
    }
    const te = t0 + 24 * BEAT / SPEED;
    [65, 69, 72, 77, 81].forEach((m, i) => mbox(mtof(m), te + i * 0.09 / SPEED, 0.07));
  }

  // ------------------------------------------------------------------
  // 状態
  // ------------------------------------------------------------------
  let state = 'explore', stateT = 0, round = 0, time = 0, lastInteract = 0;
  let theme = THEMES[0];
  const assist = { hintAt: 3.2, autoAt: 7.5, allT: -1 };
  let zig = [1, -1, 1];
  let POSE = basePose();
  let card = null;
  const bookmarks = [];
  let glow = 0, beamBoost = 0, twirlT = -99, awakeT = -99;
  const SLOTS = [[2, -1], [0, 1], [1, -1], [2, 1], [0, -1], [1, 1]];
  const ALIGN_T = 1.6, DANCE_T = 13.7, TUCK_T = 4.0;

  function setState(s) { state = s; stateT = 0; }
  function nextUnfound() { for (const i of [2, 1, 0]) if (!BOOKS[i].found) return BOOKS[i]; return null; }
  function preferDir(b) {
    if (b.i > 0 && BOOKS[b.i - 1].found) return -Math.sign(BOOKS[b.i - 1].hold) || 1;
    if (b.i < 2 && BOOKS[b.i + 1].found) return -Math.sign(BOOKS[b.i + 1].hold) || 1;
    return b.lastDir;
  }
  function holdLimit(b) { return [-235 - b.off, 235 - b.off]; }
  function onFound(b) {
    if (b.found) return;
    b.found = true;
    let dir = Math.abs(b.s) > 12 ? Math.sign(b.s) : preferDir(b);
    if (b.off > 60) dir = -1; else if (b.off < -60) dir = 1;
    b.hold = dir * SMAX * 0.8; b.lastDir = dir;
    bell(NOTES[b.i], 0, 0.17);
    b.glintT = time;
  }
  function interacted() {
    lastInteract = time;
    assist.hintAt = 3.2; assist.autoAt = round === 0 ? 7.5 : 8.5;
  }

  function startAlign() {
    setState('align'); assist.allT = -1;
    for (const b of BOOKS) { b.drag = null; b.autoT = -1; }
    const score = BOOKS.reduce((a, b, i) => a + Math.sign(b.s) * [1, -1, 1][i], 0);
    zig = score >= 0 ? [1, -1, 1] : [-1, 1, -1];
    whoosh(); glow = 1; beamBoost = 1; awakeT = -99;
  }
  function startDance() { setState('dance'); bgmSetStopped(true, 0.5); playWaltz(); }
  function startTuck() {
    setState('tuck'); bgmSetStopped(false, 1.0);
    const slot = round % SLOTS.length;
    const old = bookmarks.find(m => m.slot === slot && !m.removeT);
    if (old) old.removeT = time + 0.4;
    card = { T: theme, slot, x0: CX + zig[0] * SMAX * 0.72 / 2, y0: FIG.CROP, done: false };
    bell(1318.5, 0.3, 0.08); bell(1568, 0.42, 0.07); bell(2093, 0.54, 0.06);
  }
  function startExplore() {
    round++;
    theme = THEMES[round % THEMES.length];
    ensureTheme(theme);
    queueTheme(THEMES[(round + 1) % THEMES.length]);
    for (const b of BOOKS) { b.found = false; b.hold = 0; b.taps = 0; b.rub = 0; b.veil = 0; b.autoT = -1; b.nextGlint = time + 1.5 + (2 - b.i) * 1.8; }
    setState('explore'); card = null; POSE = basePose();
    lastInteract = time; assist.hintAt = 3.2; assist.autoAt = 8; assist.allT = -1;
  }

  function slotGeom(slot) {
    const [bi, side] = SLOTS[slot], b = BOOKS[bi];
    return {
      bi, side,
      ex: side < 0 ? b.xl + 70 : b.xr - 70, ey: b.pt + PAGE_H * 0.76,
      tx: side < 0 ? b.xl + 158 : b.xr - 158, ty: b.pt + PAGE_H * 0.24,
    };
  }
  const shiftAt = (b, y) => b.off + b.s * (b.pb - y) / PAGE_H;

  // ダンスの振り付け
  const ARMS = {
    rest: [[0.3, -0.95], [0.3, -0.95]], out: [[1.15, 0.3], [1.15, 0.3]], upL: [[2.78, 0.14], [1.0, 0.45]], upR: [[1.0, 0.45], [2.78, 0.14]],
    up: [[2.7, 0.2], [2.7, 0.2]], curtsy: [[0.72, 0.55], [0.72, 0.55]],
  };
  const BAR_ARMS = ['out', 'out', 'upL', 'up', 'upR', 'upL', 'up', 'up', 'curtsy', 'curtsy'];
  function dancePose(t) {
    const P = basePose(); P.eye = 'open';
    const barLen = 3 * BEAT, bar = Math.min(9, Math.floor(t / barLen)), bt = (t - bar * barLen) / barLen;
    const prev = bar === 0 ? 'rest' : BAR_ARMS[bar - 1], cur = BAR_ARMS[bar];
    const m = easeInOut(bt / 0.35);
    const A0 = ARMS[prev], A1 = ARMS[cur];
    const wave = Math.sin(t * TAU / barLen * 2) * 0.16;
    P.aL = [lerp(A0[0][0], A1[0][0], m) + (cur === 'out' ? wave : 0), lerp(A0[0][1], A1[0][1], m)];
    P.aR = [lerp(A0[1][0], A1[1][0], m) + (cur === 'out' ? -wave : 0), lerp(A0[1][1], A1[1][1], m)];
    const sw = Math.sin(t * Math.PI / barLen);
    P.sx = sw * 9; P.bodyTilt = sw * 0.06; P.skirt = sw;
    P.headTilt = -sw * 0.1 + 0.035 * Math.sin(t * TAU / BEAT);
    const bp = (t / BEAT) % 1, bi = Math.floor(t / BEAT);
    const lift = Math.pow(Math.sin(bp * Math.PI), 2);
    if (bar !== 3 && bar !== 7 && bar < 8) { if (bi % 2 === 0) P.stepL = lift; else P.stepR = lift; }
    if (bar === 3 || bar === 7) { P.twirl = Math.cos(TAU * easeInOut(bt)); P.flare = 1 + 0.14 * Math.sin(Math.PI * bt); }
    if (bar === 6) P.dip = -9 * Math.abs(Math.sin(Math.PI * bt * 3));
    if (bar >= 8) { const c = smooth((t - 8 * barLen) / 0.6); P.dip = 8 * c; P.headTilt = 0.16 * c; P.eye = 'happy'; P.flare = 1 + 0.05 * c; P.stepL = 0; P.stepR = 0; }
    const tw = (time - twirlT) / 1.0;
    if (tw >= 0 && tw < 1 && bar !== 3 && bar !== 7) { P.twirl = Math.cos(TAU * easeInOut(tw)); P.flare = 1 + 0.12 * Math.sin(Math.PI * tw); }
    if ((t % 3.3) < 0.13 && P.eye === 'open') P.blink = 1;
    P.tail = Math.sin(t * 3.1);
    return P;
  }

  // ------------------------------------------------------------------
  // 更新
  // ------------------------------------------------------------------
  function update(dt) {
    stateT += dt;
    if (state === 'explore') {
      const idle = time - lastInteract;
      const anyDrag = BOOKS.some(b => b.drag), autoing = BOOKS.some(b => b.autoT >= 0);
      const nx = nextUnfound();
      if (nx && !anyDrag && !autoing) {
        if (idle > assist.hintAt) { nx.wigT = time; nx.glintT = time; assist.hintAt = idle + 5.5; }
        if (idle > assist.autoAt) { nx.autoT = time; nx.autoDir = preferDir(nx); assist.autoAt = idle + 5.2; assist.hintAt = Math.max(assist.hintAt, idle + 4); }
      }
      for (const b of BOOKS) {
        let tg = 0;
        if (b.found) { const [lo, hi] = holdLimit(b); tg = clamp(b.hold, lo, hi); }
        const pp = (time - (b.peekT || -99)) / 0.9;
        if (pp >= 0 && pp < 1) tg += (b.peekDir || 1) * 48 * Math.sin(Math.PI * Math.min(1, pp * 1.6)) * (pp < 0.62 ? 1 : 1 - (pp - 0.62) / 0.38);
        if (b.wigT >= 0) {
          const p = (time - b.wigT) / 1.7;
          if (p < 1) tg += 22 * Math.sin(p * TAU * 2) * Math.sin(p * Math.PI) * b.lastDir; else b.wigT = -99;
        }
        b.target = tg;
        if (!b.found && time > b.nextGlint) { b.glintT = time; b.nextGlint = time + 5 + Math.random() * 4; }
        if (!b.found && (Math.abs(b.s) > SMAX * 0.5 || b.rub > 320)) onFound(b);
      }
      if (BOOKS.every(b => b.found) && !autoing) {
        if (assist.allT < 0) assist.allT = time;
        if (time - assist.allT > 0.9) startAlign();
      }
      POSE = basePose();
    } else if (state === 'align') {
      BOOKS.forEach((b, i) => { b.target = zig[i] * SMAX * 0.72; });
      POSE = basePose();
      if (stateT > 1.1) {
        if (awakeT < 0) { awakeT = time; bell(NOTES[0], 0, 0.1); bell(NOTES[1], 0.09, 0.1); bell(NOTES[2], 0.18, 0.1); bell(1046.5, 0.27, 0.1); }
        POSE.eye = 'open'; POSE.blink = Math.max(0, 1 - (stateT - 1.1) / 0.3);
      }
      if (stateT > ALIGN_T) startDance();
    } else if (state === 'dance') {
      const t = stateT;
      BOOKS.forEach((b, i) => { b.target = zig[i] * SMAX * 0.72 + 11 * Math.sin(t * TAU / (6 * BEAT) + i * 0.9); });
      POSE = dancePose(t);
      if (stateT > DANCE_T) startTuck();
    } else if (state === 'tuck') {
      const tt = stateT;
      BOOKS.forEach((b, i) => {
        b.target = tt < 0.75 ? zig[i] * SMAX * 0.72 : 0;
        b.veil = smooth(tt / 0.6) * 0.88;
      });
      if (card && !card.done && tt > 2.85) {
        card.done = true;
        const g = slotGeom(card.slot);
        bookmarks.push({ T: card.T, slot: card.slot, book: g.bi, side: g.side, ex: g.ex, ey: g.ey, tx: g.tx, ty: g.ty,
          tailT: time + 0.45, tailSnd: false, phase: Math.random() * TAU, twitchT: -99, nextTwitch: time + 5 + Math.random() * 4, wagT: -99, removeT: 0, lastAny: 0 });
        thump();
      }
      if (tt > TUCK_T) startExplore();
    }

    // 本の動き
    for (const b of BOOKS) {
      if (b.autoT >= 0) {
        const p = (time - b.autoT) / 2.3;
        const ns = b.autoDir * SMAX * 0.82 * easeInOut(p);
        b.rustleAcc += Math.abs(ns - b.s);
        if (b.rustleAcc > 11) { b.rustleAcc = 0; rustle(0.035); }
        b.s = ns; b.sv = 0;
        if (p >= 1) { b.autoT = -1; onFound(b); }
        continue;
      }
      if (b.drag) {
        const lo = Math.max(-SMAX * 1.1, -250 - b.off), hi = Math.min(SMAX * 1.1, 250 - b.off);
        const ds = clamp(b.dragS, lo, hi);
        b.s += (ds - b.s) * Math.min(1, dt * 22); b.sv = 0;
        continue;
      }
      const k = 105, c = 14, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
      for (let j = 0; j < n; j++) { b.sv += ((b.target - b.s) * k - b.sv * c) * h; b.s += b.sv * h; }
    }
    let off = 0;
    for (const b of BOOKS) { b.off = off; off += b.s; }
    for (const b of BOOKS) {
      const r = smooth((Math.abs(b.s) - 5) / (SMAX * 0.48 - 5));
      b.reveal = (state === 'align' || state === 'dance') ? 1 : r;
      if (state !== 'tuck') b.veil = 0;
    }

    // しおり（同時に2つ以上は動かさない）
    let lastTw = -99;
    for (const m of bookmarks) lastTw = Math.max(lastTw, m.twitchT, m.wagT);
    for (const m of bookmarks) m.lastAny = lastTw;
    for (let i = bookmarks.length - 1; i >= 0; i--) {
      const m = bookmarks[i];
      if (m.removeT && time > m.removeT + 0.9) { bookmarks.splice(i, 1); continue; }
      if (!m.tailSnd && time > m.tailT) { m.tailSnd = true; blip(700, 1100, 0.07); }
      if (time > m.nextTwitch) {
        if (state === 'explore' && time - m.lastAny > 2.5) { m.twitchT = time; }
        m.nextTwitch = time + 4 + Math.random() * 7;
      }
    }

    glow = Math.max(0, glow - dt * 0.35);
    const wantBoost = (state === 'dance' || state === 'align') ? 1 : 0;
    beamBoost += (wantBoost - beamBoost) * Math.min(1, dt * 0.8);

    if (jobs.length) { const j = jobs.shift(); j(); }
  }

  // ------------------------------------------------------------------
  // 描画
  // ------------------------------------------------------------------
  function drawSlit(g, x, y, w) {
    g.fillStyle = 'rgba(60,35,10,0.6)'; g.fillRect(x - w / 2, y - 0.9, w, 1.8);
    g.fillStyle = 'rgba(255,244,210,0.5)'; g.fillRect(x - w / 2, y + 0.9, w, 1);
  }
  function drawBookmarks(g, b) {
    for (const m of bookmarks) {
      if (m.book !== b.i) continue;
      const T = m.T; if (!T.ears) continue;
      const rem = m.removeT ? smooth((time - m.removeT) / 0.7) : 0;
      // しっぽ
      const tp = (time - m.tailT) / 0.55;
      if (tp > 0 && T.tailS) {
        const X = m.tx + shiftAt(b, m.ty), Y = m.ty;
        drawSlit(g, X, Y, 22);
        const vis = easeOutBack(tp) * (1 - rem);
        if (vis > 0.01) {
          const wp = (time - m.wagT) / 1.2;
          const wag = wp >= 0 && wp < 1 ? 0.35 * Math.sin(wp * TAU * 3) * (1 - wp) : 0;
          const ang = 0.12 * Math.sin(time * 1.7 + m.phase) + wag;
          const S2 = T.tailS, k = 1 / RS;
          g.save(); g.translate(X, Y); g.rotate(ang); g.scale(1, vis);
          const dx = (-S2.pad - (0 - S2.x0) * S2.k) * k;
          g.drawImage(S2.sh, dx + 1.5, 2, S2.c.width * k, S2.c.height * k);
          g.drawImage(S2.c, dx, 0, S2.c.width * k, S2.c.height * k);
          g.restore();
        }
      }
      // 耳
      {
        const X = m.ex + shiftAt(b, m.ey), Y = m.ey;
        drawSlit(g, X, Y, 30);
        const E = T.ears, k = 1 / RS;
        const twp = (time - m.twitchT) / 0.9;
        let ang = 0, up = 0;
        if (twp >= 0 && twp < 1) { ang = 0.09 * Math.sin(twp * TAU * 2) * (1 - twp); up = -3 * Math.sin(Math.PI * twp); }
        const wp = (time - m.wagT) / 1.0;
        if (wp >= 0 && wp < 1) { up = -7 * Math.sin(Math.PI * wp); ang += 0.06 * Math.sin(wp * TAU * 2); }
        const sink = rem * 60;
        g.save(); g.beginPath(); g.rect(X - 80, Y - 90, 160, 90); g.clip();
        g.translate(X, Y + up + sink); g.rotate(ang);
        const dx = (-E.pad - (0 - E.x0) * E.k) * k, dy = (-E.pad - (FIG.CROP - E.y0) * E.k) * k;
        g.drawImage(E.sh, dx + 1.5, dy + 1.5, E.c.width * k, E.c.height * k);
        g.drawImage(E.c, dx, dy, E.c.width * k, E.c.height * k);
        g.restore();
      }
    }
  }

  function drawPages(g, b) {
    const s = b.s, h = PAGE_H;
    g.save();
    g.transform(1, 0, -s / h, 1, b.off + s * b.pb / h, 0);
    g.beginPath(); g.rect(b.xl, b.pt, b.w, h); g.clip();
    const rv = b.reveal, goldA = 1 - rv;
    if (rv > 0.003 && theme.scen[b.i]) {
      g.drawImage(theme.scen[b.i], b.xl, b.pt, b.w, h);
      if (b.found || state !== 'explore' || rv > 0) { g.save(); g.translate(CX, 0); drawPrincess(g, theme, POSE, [1, 2, 4][b.i]); g.restore(); }
      if (b.veil > 0.003) { g.fillStyle = 'rgba(255,250,236,' + b.veil.toFixed(3) + ')'; g.fillRect(b.xl, b.pt, b.w, h); }
      g.globalAlpha = 0.8; g.drawImage(SPR.lines[b.i], b.xl, b.pt, b.w, h); g.globalAlpha = 1;
    }
    if (goldA > 0.003) { g.globalAlpha = goldA; g.drawImage(SPR.gold[b.i], b.xl, b.pt, b.w, h); g.globalAlpha = 1; }
    const gt = (time - b.glintT) / 1.4;
    if (gt >= 0 && gt < 1) {
      const gx = lerp(b.xl - GLW, b.xr, easeInOut(gt));
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.55 * Math.sin(gt * Math.PI) * (0.3 + 0.7 * goldA);
      g.drawImage(SPR.glint, gx, b.pt, GLW, h);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    g.drawImage(SPR.shade[b.i], b.xl, b.pt, b.w, h);
    g.restore();
  }

  function drawBook(g, b) {
    const k = 1 / RS;
    if (b.i > 0) {
      // 下の本の上に落ちるかげ
      const lx = b.xl - OV + b.off, rx = b.xr + OV + b.off;
      let gr = g.createLinearGradient(0, b.baseY - 1, 0, b.baseY + 3.5);
      gr.addColorStop(0, 'rgba(30,15,0,0.5)'); gr.addColorStop(1, 'rgba(30,15,0,0)');
      g.fillStyle = gr; g.fillRect(lx - 2, b.baseY - 1, rx - lx + 6, 4.5);
      gr = g.createLinearGradient(rx, 0, rx + 16, 0);
      gr.addColorStop(0, 'rgba(30,15,0,0.35)'); gr.addColorStop(1, 'rgba(30,15,0,0)');
      g.fillStyle = gr; g.fillRect(rx, b.baseY - BOOKS[b.i - 1].depth + 2, 16, BOOKS[b.i - 1].depth - 1);
    }
    const bx = b.xl - OV;
    g.drawImage(SPR.boardB[b.i], bx + b.off, b.pb, SPR.boardB[b.i].width * k, SPR.boardB[b.i].height * k);
    drawPages(g, b);
    drawBookmarks(g, b);
    const tx = bx + b.off + b.s;
    g.drawImage(SPR.boardT[b.i], tx, b.topY, SPR.boardT[b.i].width * k, SPR.boardT[b.i].height * k);
    g.drawImage(SPR.top[b.i], tx, b.topY - b.depth, SPR.top[b.i].width * k, SPR.top[b.i].height * k);
  }

  function drawCard(g) {
    if (!card || card.done || !card.T.card) return;
    const tt = stateT;
    if (tt < 0.35) return;
    const C = card.T.card, geo = slotGeom(card.slot), bb = BOOKS[geo.bi];
    const tx = geo.ex + shiftAt(bb, geo.ey), ty = geo.ey;
    let x, y, sc, a = 1, rot = 0, clipY = null;
    if (tt < 0.8) { const p = (tt - 0.35) / 0.45; x = card.x0; y = card.y0; sc = lerp(0.84, 0.9, easeOutBack(p)); a = smooth(p); }
    else if (tt < 2.3) {
      const p = easeInOut((tt - 0.8) / 1.5);
      const cx = lerp(card.x0, tx, 0.5), cy = Math.min(card.y0, ty) - 150;
      x = bezq(card.x0, cx, tx, p); y = bezq(card.y0, cy, ty - 34, p);
      sc = lerp(0.9, PEEK_SC, p); rot = Math.sin(p * TAU) * 0.12;
    } else { const p = easeInOut((tt - 2.3) / 0.55); x = tx; y = lerp(ty - 34, ty, p); sc = PEEK_SC; clipY = ty; }
    const k = sc / C.k;
    const dx = -(C.pad + (0 - C.x0) * C.k) * k, dy = -(C.pad + (FIG.CROP + CARD_HDY - C.y0) * C.k) * k;
    g.save();
    if (clipY !== null) { g.beginPath(); g.rect(x - 300, clipY - 600, 600, 600); g.clip(); drawSlit(g, x, clipY, 30); }
    g.globalAlpha = a;
    g.translate(x, y); g.rotate(rot);
    if (clipY === null) g.drawImage(C.sh, dx + 6 * sc, dy + 10 * sc, C.c.width * k, C.c.height * k);
    g.drawImage(C.c, dx, dy, C.c.width * k, C.c.height * k);
    g.restore();
  }

  function render() {
    const g = mg;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, mainC.width, mainC.height);
    g.setTransform(S * DPR, 0, 0, S * DPR, OX * DPR, OY * DPR);
    for (const b of BOOKS) drawBook(g, b);
    if (glow > 0.003) {
      const gx = CX + zig[0] * SMAX * 0.36, gy = 430;
      const gr = g.createRadialGradient(gx, gy, 20, gx, gy, 460);
      gr.addColorStop(0, 'rgba(255,236,180,' + (0.26 * glow).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,236,180,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(gx - 460, gy - 460, 920, 920); g.globalCompositeOperation = 'source-over';
    }
    drawCard(g);
  }

  // ------------------------------------------------------------------
  // 入力
  // ------------------------------------------------------------------
  const pointers = new Map();
  function toDesign(e) { return [(e.clientX - OX) / S, (e.clientY - OY) / S]; }
  function pickBook(x, y) {
    let best = BOOKS[0], bd = 1e9;
    for (const b of BOOKS) {
      const top = b.topY - (b.i === 2 ? b.depth : 4), bot = b.baseY + (b.i === 0 ? 40 : 0);
      const d = y < top ? top - y : y > bot ? y - bot : 0;
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  function hitBookmark(x, y) {
    for (const m of bookmarks) {
      if (m.removeT) continue;
      const b = BOOKS[m.book];
      const ex = m.ex + shiftAt(b, m.ey), tx = m.tx + shiftAt(b, m.ty);
      if (Math.hypot(x - ex, y - (m.ey - 22)) < 36) return [m, 'ears'];
      if (time > m.tailT && Math.hypot(x - tx, y - (m.ty + 28)) < 32) return [m, 'tail'];
    }
    return null;
  }
  function onDown(e) {
    e.preventDefault();
    initAudio();
    const [x, y] = toDesign(e);
    const p = { id: e.pointerId, x0: x, y0: y, x, y, t0: performance.now(), moved: 0, book: null, s0: 0, bm: hitBookmark(x, y) };
    pointers.set(e.pointerId, p);
    interacted();
    if (state === 'explore' || state === 'dance') {
      const b = pickBook(x, y);
      if (b.drag) b.drag.book = null;
      b.autoT = -1; b.wigT = -99;
      b.drag = p; p.book = b; p.s0 = b.s; b.dragS = b.s;
      p.dir = Math.abs(b.s) > 8 ? Math.sign(b.s) : (state === 'explore' ? preferDir(b) : b.lastDir);
    }
  }
  function onMove(e) {
    const p = pointers.get(e.pointerId); if (!p) return;
    e.preventDefault();
    const [x, y] = toDesign(e);
    p.moved += Math.hypot(x - p.x, y - p.y); p.x = x; p.y = y;
    const b = p.book;
    if (b && b.drag === p) {
      const dx = x - p.x0, dy = y - p.y0;
      const dir = Math.abs(dx) > 6 ? Math.sign(dx) : p.dir;
      let eff = p.s0 + dx + dir * Math.max(0, Math.abs(dy) - Math.abs(dx)) * 0.55;
      const a = Math.abs(eff); if (a > SMAX) eff = Math.sign(eff) * (SMAX + (a - SMAX) * 0.3);
      const prev = b.dragS; b.dragS = eff;
      const d = Math.abs(eff - prev);
      b.rub += d; b.rustleAcc += d;
      if (b.rustleAcc > 12) { b.rustleAcc = 0; rustle(Math.min(0.06, 0.02 + d * 0.004)); }
      interacted();
    }
  }
  function onUp(e) {
    initAudio();
    const p = pointers.get(e.pointerId); if (!p) return;
    pointers.delete(e.pointerId);
    const b = p.book;
    const isTap = p.moved < 14 && performance.now() - p.t0 < 600;
    if (b && b.drag === p) {
      b.drag = null;
      if (Math.abs(b.s) > 10) b.lastDir = Math.sign(b.s);
      if (b.found && state === 'explore' && Math.abs(b.s) > 20) {
        let dir = Math.sign(b.s); const [lo, hi] = holdLimit(b);
        if (dir * SMAX * 0.8 < lo || dir * SMAX * 0.8 > hi) dir = -dir;
        b.hold = dir * SMAX * 0.8;
      }
    }
    if (isTap) {
      if (p.bm) {
        const [m, part] = p.bm; m.wagT = time;
        if (part === 'tail') blip(900, 1300, 0.06); else bell(1568, 0, 0.06);
      } else if (state === 'explore' && b) {
        b.taps++;
        const dir = preferDir(b);
        if (!b.found && b.taps >= 2) { b.s = dir * 30; onFound(b); }
        else { b.peekT = time; b.peekDir = dir; b.lastDir = dir; rustle(0.05); if (b.found) bell(NOTES[b.i], 0, 0.06); }
      } else if (state === 'dance') {
        twirlT = time; bell(1568, 0, 0.06); bell(2093, 0.08, 0.05);
      }
    }
    interacted();
  }
  window.addEventListener('pointerdown', onDown, { passive: false });
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchend', () => initAudio(), { passive: true });
  document.addEventListener('dblclick', (e) => e.preventDefault());

  // ------------------------------------------------------------------
  // サイズ
  // ------------------------------------------------------------------
  function resize() {
    VW = window.innerWidth; VH = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    // 本の山が見える幅（1000）を基準に。横長ではほぼ全体、縦長では左右を少し切る
    S = Math.min(VW / 1000, VH / DH); OX = (VW - DW * S) / 2; OY = (VH - DH * S) / 2;
    for (const c of [bgC, mainC]) { c.width = Math.round(VW * DPR); c.height = Math.round(VH * DPR); c.style.width = VW + 'px'; c.style.height = VH + 'px'; }
    skyC._k = DPR * 0.4; skyC.width = Math.round(VW * skyC._k); skyC.height = Math.round(VH * skyC._k); skyC.style.width = VW + 'px'; skyC.style.height = VH + 'px';
    beamC._k = DPR * 0.5; beamC.width = Math.round(VW * beamC._k); beamC.height = Math.round(VH * beamC._k); beamC.style.width = VW + 'px'; beamC.style.height = VH + 'px';
    const nrs = clamp(S * DPR, 1, 2.6);
    if (!RS || Math.abs(nrs - RS) / RS > 0.15) {
      RS = nrs; buildBookSprites(); invalidateThemes(); ensureTheme(theme); queueTheme(THEMES[(round + 1) % THEMES.length]);
      for (const m of bookmarks) if (!m.T.card) ensureTheme(m.T);
    }
    drawBackground(); drawBeam(); SKY.last = -1;
  }
  let rzT = 0;
  window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(resize, 120); });

  // ------------------------------------------------------------------
  // ループ
  // ------------------------------------------------------------------
  let last = performance.now(), beamOp = -1;
  const PERF = { ms: 0 };
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000) * SPEED; last = now;
    time += dt;
    const t0 = performance.now();
    update(dt);
    render();
    PERF.ms = PERF.ms * 0.95 + (performance.now() - t0) * 0.05;
    if (time - SKY.last > 0.1 || SKY.last < 0) { SKY.last = time; drawSky(time); }
    const op = clamp(0.38 + 0.32 * SKY.sun + 0.3 * beamBoost, 0, 1);
    if (Math.abs(op - beamOp) > 0.005) { beamOp = op; beamC.style.opacity = op.toFixed(3); }
    requestAnimationFrame(frame);
  }

  initSky();
  resize();
  requestAnimationFrame((t) => { last = t; frame(t); });

  // 検証用（画面には何も出さない）
  window.__d01 = {
    get state() { return state; }, get round() { return round; }, get time() { return time; }, get stateT() { return stateT; },
    get bookmarks() { return bookmarks.length; }, get ms() { return PERF.ms; },
    get books() { return BOOKS.map(b => ({ s: +b.s.toFixed(1), found: b.found })); },
    findAll() { BOOKS.forEach(b => { if (!b.found) { b.s = SMAX * 0.8 * preferDir(b); onFound(b); } }); },
  };
})();

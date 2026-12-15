'use strict';
// ---- ほどけた毛糸：くるくる落ちて積もる ----
// 点列 pts: {x, y(着地位置), c(色), t(生まれた時刻), h0(落ちはじめの高さ)}
const STEP = 2;         // 点の間隔
const KINK_L = 12;      // 波クセの周期
const CHUNK = 12;       // まとめて描く点数
const FALL = 0.34;      // 落ちる時間
const SETTLE = 0.62;    // これより古いと焼き付け
const Yarn = {
  pts: [], baked: [], bakedPts: 0,
  dens: null, DC: 16, dw: 0, dh: 0,
  sp: { cx: 0, cy: 0, th: 0, R: 24, sign: 1, kp: 0, px: 0, py: 0, ready: false, n: 0 },
  last: null, // 最後に置いた点（毛糸の今のはし）
  init() {
    this.dw = Math.ceil(W / this.DC) + 1;
    this.dh = Math.ceil(H / this.DC) + 1;
    this.dens = new Float32Array(this.dw * this.dh);
  },
  // 毛糸の山の高さ（なめらかに補間）
  mound(x, y) {
    const fx = clamp(x / this.DC - 0.5, 0, this.dw - 1.001), fy = clamp(y / this.DC - 0.5, 0, this.dh - 1.001);
    const i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, w = this.dw, d = this.dens;
    const a = d[j * w + i], b = d[j * w + i + 1], c = d[(j + 1) * w + i], e = d[(j + 1) * w + i + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v;
  },
  addDens(x, y, v) {
    const i = clamp(Math.floor(x / this.DC), 1, this.dw - 2), j = clamp(Math.floor(y / this.DC), 1, this.dh - 2);
    const K = [0.25, 0.5, 0.25];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      this.dens[(j + dj) * this.dw + i + di] += v * K[di + 1] * K[dj + 1] * 4;
    }
  },
  // 置く場所の y を床より下に
  clampY(y) { return clamp(y, 292, H + 10); },

  // 1点を置く（ベースの曲線 bx,by に波クセをのせる）
  put(bx, by, c, h0, kinkAmp, fast) {
    const s = this.sp;
    let dx = bx - s.px, dy = by - s.py;
    const L = Math.hypot(dx, dy) || 1;
    dx /= L; dy /= L;
    s.kp += (L / KINK_L) * TAU;
    const off = Math.sin(s.kp) * (kinkAmp === undefined ? 2.1 : kinkAmp);
    s.px = bx; s.py = by;
    const x = bx - dy * off, y0 = this.clampY(by + dx * off);
    const m = Math.min(this.mound(x, y0) * 0.1, 52);
    this.addDens(x, y0, 1);
    const p = { x, y: y0 - m, c, t: G.t, h0: h0, fl: fast ? 0.16 : 0, m };
    this.pts.push(p);
    this.last = p;
    return p;
  },
  // 手（hx,hy）の下にくるくる落とす
  feed(len, hx, hy, c, height, fast) {
    const s = this.sp;
    hy = this.clampY(hy);
    if (!s.ready) {
      s.cx = hx; s.cy = hy; s.th = rand(TAU); s.ready = true;
      s.px = hx + Math.cos(s.th) * s.R; s.py = hy + Math.sin(s.th) * s.R * 0.62;
    }
    const st = fast ? 3 : STEP;
    while (len > 0) {
      len -= st;
      s.n += st / STEP;
      s.cx += (hx - s.cx) * 0.06;
      s.cy += (hy - s.cy) * 0.06;
      const Rt = 12 + 17 * (0.5 + 0.5 * noise1(s.n * 0.011)) + 7 * noise1(s.n * 0.047 + 3);
      s.R += (Rt - s.R) * 0.05;
      const sq = 0.56 + 0.14 * noise1(s.n * 0.006 + 7);
      s.th += s.sign * st / s.R;
      if (rand() < 0.0035) s.sign = -s.sign;
      const bx = s.cx + Math.cos(s.th) * s.R;
      const by = s.cy + Math.sin(s.th) * s.R * sq;
      this.put(bx, by, c, (height || 30) + rand(4), undefined, fast);
    }
  },
  // まっすぐ（ゆるい曲線で）置く：拾いなおし・フリンジ・さいごのはし
  lay(x0, y0, x1, y1, c, h0, bend) {
    const s = this.sp;
    const L = dist(x0, y0, x1, y1);
    const n = Math.max(2, Math.ceil(L / STEP));
    const nx = -(y1 - y0) / (L || 1), ny = (x1 - x0) / (L || 1);
    const b = bend === undefined ? rand(-0.18, 0.18) * L : bend;
    s.px = x0; s.py = y0;
    for (let i = 1; i <= n; i++) {
      const t = i / n, w = Math.sin(t * Math.PI);
      this.put(lerp(x0, x1, t) + nx * b * w, lerp(y0, y1, t) + ny * b * w, c, h0 || 0);
    }
    s.cx = x1; s.cy = this.clampY(y1);
    s.ready = true;
  },
  // 手で拾いなおしたとき：前のはしから手の位置まで毛糸がつながる
  pickup(x, y, c) {
    const y2 = this.clampY(y);
    if (this.last && dist(this.last.x, this.last.y, x, y2) > 40) {
      this.lay(this.last.x, this.last.y, x, y2, c, 6);
    } else if (!this.last) {
      this.sp.ready = false;
    }
    this.sp.cx = x; this.sp.cy = y2;
  },

  // 落下の高さ
  lift(p) {
    const a = G.t - p.t;
    const F = p.fl || FALL;
    if (p.h0 <= 0 || a >= F + 0.2) return 0;
    if (a < F) { const u = a / F; return p.h0 * (1 - u * u); }
    return Math.sin(((a - F) / 0.2) * Math.PI) * p.h0 * 0.08;
  },
  // 点列の一部を描く（影→ふち→本体→ハイライト）
  drawRun(ctx, P, i0, i1, live, wid) {
    if (i1 - i0 < 1) return;
    const pm = P[(i0 + i1) >> 1].m || 0;
    const col = YC[P[i0 + 1].c].lv[pm < 10 ? 0 : pm < 26 ? 1 : 2];
    const w = wid || 1;
    const yOf = live ? (p) => p.y - this.lift(p) : (p) => p.y;
    // 影（着地点に）
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(70,30,20,0.24)';
    ctx.lineWidth = 8.4 * w;
    this.path(ctx, P, i0 + 1, i1, 1.6, 3.6, (p) => p.y);
    ctx.stroke();
    ctx.strokeStyle = col.halo; ctx.lineWidth = 10.5 * w;
    this.path(ctx, P, i0, i1, 0, 0, yOf); ctx.stroke();
    ctx.strokeStyle = col.dark; ctx.lineWidth = 7.2 * w;
    ctx.stroke();
    ctx.strokeStyle = col.base; ctx.lineWidth = 5.3 * w;
    ctx.stroke();
    ctx.strokeStyle = col.light; ctx.lineWidth = 1.9 * w;
    this.path(ctx, P, i0, i1, -0.7, -1.2, yOf); ctx.stroke();
  },
  path(ctx, P, i0, i1, ox, oy, yOf) {
    ctx.beginPath();
    ctx.moveTo(P[i0].x + ox, yOf(P[i0]) + oy);
    for (let i = i0 + 1; i < i1; i++) {
      const a = P[i], b = P[i + 1];
      const ay = yOf(a), by = yOf(b);
      ctx.quadraticCurveTo(a.x + ox, ay + oy, (a.x + b.x) / 2 + ox, (ay + by) / 2 + oy);
    }
    ctx.lineTo(P[i1].x + ox, yOf(P[i1]) + oy);
  },
  fuzz(ctx, P, i0, i1) {
    const col = YC[P[i1].c];
    ctx.strokeStyle = col.fuzz; ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const p = P[i0 + ((rand(i1 - i0 + 1)) | 0)];
      const a = rand(TAU), r = rand(2, 4.5);
      ctx.moveTo(p.x + Math.cos(a) * 2.5, p.y + Math.sin(a) * 2.5);
      ctx.quadraticCurveTo(p.x + Math.cos(a + 0.6) * r, p.y + Math.sin(a + 0.6) * r, p.x + Math.cos(a) * (r + 2), p.y + Math.sin(a) * (r + 2));
    }
    ctx.stroke();
  },
  // 区切り位置（色がかわるところ・CHUNK ごと）
  nextBreak(i0) {
    const P = this.pts;
    let i = i0 + 1;
    const c = P[i] ? P[i].c : 0;
    while (i < P.length - 1 && i - i0 < CHUNK && P[i + 1].c === c) i++;
    return Math.min(i, P.length - 1);
  },
  // 古くなった区切りを pile に焼き付け
  bake(ctx, force) {
    const P = this.pts;
    let i0 = 0;
    while (P.length - 1 > i0) {
      const i1 = this.nextBreak(i0);
      const full = (i1 - i0 >= CHUNK) || (i1 < P.length - 1);
      if (!force && (!full || G.t - P[i1].t < (P[i1].fl ? 0.24 : SETTLE))) {
        if (!(G.t - P[P.length - 1].t > SETTLE + 0.3 && i1 === P.length - 1)) break;
      }
      this.drawRun(ctx, P, i0, i1, false);
      this.fuzz(ctx, P, i0, i1);
      this.store(P, i0, i1);
      i0 = i1;
    }
    if (i0 > 0) P.splice(0, i0);
  },
  store(P, i0, i1) {
    const n = i1 - i0 + 1;
    const a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { a[i * 2] = P[i0 + i].x; a[i * 2 + 1] = P[i0 + i].y; }
    this.baked.push({ k: 'y', a, c: P[i0 + 1].c, m: P[(i0 + i1) >> 1].m || 0 });
    this.bakedPts += n;
    if (this.bakedPts > 400000) {
      const r = this.baked.shift();
      if (r.a) this.bakedPts -= r.a.length / 2;
    }
  },
  // 画面サイズが変わったとき描きなおし
  rebake(ctx) {
    for (const r of this.baked) {
      if (r.k === 'y') {
        const P = [];
        for (let i = 0; i < r.a.length; i += 2) P.push({ x: r.a[i], y: r.a[i + 1], c: r.c, m: r.m });
        this.drawRun(ctx, P, 0, P.length - 1, false);
      } else if (r.k === 'f') {
        r.fn(ctx);
      }
    }
  },
  drawLive(ctx) {
    const P = this.pts;
    let i0 = 0;
    while (i0 < P.length - 1) {
      const i1 = this.nextBreak(i0);
      this.drawRun(ctx, P, i0, i1, true);
      i0 = i1;
    }
  },
  // 編み目から手まで（ぴんと張った糸）
  drawLine(ctx, pts3, c, taut) {
    // pts3: [[x,y],...] 制御点 → ベジェ上を点列にする
    const P = [];
    const [a, b, d] = pts3;
    const L = dist(a[0], a[1], b[0], b[1]) + dist(b[0], b[1], d[0], d[1]);
    const n = Math.max(4, Math.ceil(L / 3));
    let px = a[0], py = a[1], kp = G.t * 4;
    const amp = taut ? 1.1 : 2.2;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      const x = u * u * a[0] + 2 * u * t * b[0] + t * t * d[0];
      const y = u * u * a[1] + 2 * u * t * b[1] + t * t * d[1];
      let dx = x - px, dy = y - py;
      const l = Math.hypot(dx, dy) || 1;
      dx /= l; dy /= l;
      kp += (l / KINK_L) * TAU;
      const o = i === 0 || i === n ? 0 : Math.sin(kp) * amp;
      P.push({ x: x - dy * o, y: y + dx * o, c });
      px = x; py = y;
    }
    for (let i0 = 0; i0 < P.length - 1; i0 += CHUNK) {
      this.drawRun(ctx, P, i0, Math.min(i0 + CHUNK, P.length - 1), false, 0.92);
    }
  },
  // 毛糸のはしの、ほつれた先
  drawFray(ctx, x, y, c, ang) {
    const col = YC[c];
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const a = ang + i * 0.32;
      ctx.strokeStyle = i % 2 ? col.light : col.base; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5 + 1, x + Math.cos(a + 0.2) * 9, y + Math.sin(a + 0.2) * 9);
      ctx.stroke();
    }
    ctx.restore();
  },
};

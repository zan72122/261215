'use strict';
// ---- しましまニット：編み目のあつまり ----
const SPW = 26; // 編み目スプライトの大きさ（設計座標）
const KNIT_DEFS = {
  sweater: {
    cols: 30, rows: 24, sw: 15, rh: 11, x0: 296, y0: 304,
    mask(r, c) {
      if (c >= 7 && c <= 22) return !(r < 3 && Math.abs(c - 14.5) < 4 - r);
      const k = c < 7 ? 7 - c : c - 22;
      const cut = k >= 5 ? 1 : 0;
      return r >= 1 + cut && r <= 9 - cut;
    },
    dy(r, c) { const k = c < 7 ? 7 - c : c > 22 ? c - 22 : 0; return k * 4.2; },
    rib(r, c) {
      const k = c < 7 ? 7 - c : c > 22 ? c - 22 : 0;
      if (k >= 6) return true;
      if (k > 0) return false;
      if (r >= 21) return true;
      if ((c === 14 || c === 15) && r >= 3) return true;
      return r < 4 && Math.abs(c - 14.5) < 5 - r;
    },
    hidden: [['star', 13, 10], ['heart', 15, 19], ['mitten', 19, 11], ['strawberry', 20, 18]],
    attach: [['button', 6], ['button', 10], ['button', 14], ['button', 18]],
  },
  hat: {
    cols: 18, rows: 16, sw: 15, rh: 11, x0: 462, y0: 352,
    width(r) { // この段の幅（目の数）
      if (r >= 12) return 18;
      return 18 * Math.sqrt(Math.max(0, 1 - Math.pow((12 - r) / 13.2, 2)));
    },
    mask(r, c) { return c < Math.max(4, Math.round(this.width(r))); },
    xOf(r, c) {
      const n = Math.max(4, Math.round(this.width(r)));
      const wpx = Math.max(this.width(r), 4) * this.sw;
      return this.x0 + 9 * this.sw + (c - (n - 1) / 2) * (wpx / n);
    },
    dy() { return 0; },
    rib(r) { return r >= 12; },
    hidden: [['bird', 8, 7], ['acorn', 11, 13]],
    attach: [['pompom', -1]],
  },
};

const Knit = {
  def: null, st: [], grid: {}, order: [], next: 0, bank: 0, active: false, done: false,
  pal: [], spr: {}, shadowSpr: null, hidden: [], attach: [], ax: 0, ay: 0, rowPops: 0, lastRow: -1,
  bounds: null, onDone: null,

  setup(name, palIdx) {
    const d = KNIT_DEFS[name];
    this.def = d; this.name = name;
    this.pal = PALETTES[palIdx % PALETTES.length].map(yarnIndex);
    this.st = []; this.grid = {}; this.order = [];
    const cream = yarnIndex(CREAM);
    for (let r = 0; r < d.rows; r++) {
      for (let c = 0; c < d.cols; c++) {
        if (!d.mask(r, c)) continue;
        const rib = d.rib(r, c);
        const s = {
          r, c, rib,
          x: (d.xOf ? d.xOf(r, c) : d.x0 + c * d.sw + d.sw / 2) + rand(-0.5, 0.5),
          y: d.y0 + r * d.rh + d.rh / 2 + d.dy(r, c) + rand(-0.5, 0.5),
          ci: rib ? cream : this.pal[(r >> 1) % this.pal.length],
          alive: true,
        };
        this.grid[r * 100 + c] = s;
        this.st.push(s);
      }
    }
    // ほどく順：上の段から、行ったり来たり
    for (let r = 0; r < d.rows; r++) {
      const row = this.st.filter((s) => s.r === r);
      if (r % 2) row.reverse();
      row.forEach((s) => this.order.push(s));
    }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const s of this.st) { x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x); y1 = Math.max(y1, s.y); }
    this.bounds = { x0: x0 - 20, y0: y0 - 40, x1: x1 + 20, y1: y1 + 24, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
    // かくれているもの・ついているもの
    this.hidden = d.hidden.map(([type, r, c]) => {
      const s = this.grid[r * 100 + c];
      return { item: Items.make(type), x: s.x, y: s.y, cover: s, out: false };
    });
    this.attach = d.attach.map(([type, r]) => {
      if (r < 0) {
        const b = this.bounds;
        return { item: Items.make(type), x: b.cx, y: d.y0 - 6, row: -1, out: false };
      }
      const s = this.grid[r * 100 + 14];
      return { item: Items.make(type), x: s.x + d.sw / 2, y: s.y, row: r, out: false };
    });
    this.next = 0; this.bank = 0; this.done = false; this.active = true;
    const f = this.order[0];
    this.ax = f.x; this.ay = f.y - 5;
    this.lastRow = -1;
    this.buildSprites();
    this.repaintAll();
  },
  cur() { return this.order[Math.min(this.next, this.order.length - 1)]; },
  curColor() { return this.cur().ci; },
  anchorTarget() { const s = this.cur(); return [s.x, s.y - 5]; },

  // ---- スプライト ----
  buildSprites() {
    const k = G.S * G.dpr;
    this.spr = {};
    const used = new Set(this.st.map((s) => s.ci + (s.rib ? 'r' : 'n')));
    for (const key of used) {
      const ci = parseInt(key, 10), rib = key.endsWith('r');
      this.spr[key] = this.stitchSprite(YC[ci], rib, k);
    }
    const c = offscreen(34 * k, 34 * k), x = c.getContext('2d');
    x.scale(k, k);
    const g = x.createRadialGradient(17, 17, 2, 17, 17, 15);
    g.addColorStop(0, 'rgba(70,30,15,0.34)'); g.addColorStop(1, 'rgba(70,30,15,0)');
    x.fillStyle = g; x.fillRect(0, 0, 34, 34);
    this.shadowSpr = c;
  },
  stitchSprite(col, rib, k) {
    const c = offscreen(SPW * k, SPW * k), x = c.getContext('2d');
    x.scale(k, k);
    x.translate(SPW / 2, SPW / 2);
    const rx = rib ? 3.2 : 3.95, ry = 7.7;
    if (rib) {
      x.fillStyle = 'rgba(60,40,30,0.28)';
      x.fillRect(-7.6, -6, 2, 12); x.fillRect(5.6, -6, 2, 12);
    }
    for (const sgn of [-1, 1]) {
      x.save();
      x.translate(sgn * 3.55, 0.4);
      x.rotate(-sgn * 0.42);
      const g = x.createRadialGradient(-0.9, -2.6, 0.4, 0, 0, ry);
      g.addColorStop(0, css(mixc(col.rgb, [255, 252, 240], 0.38)));
      g.addColorStop(0.45, col.base);
      g.addColorStop(1, col.deep);
      x.fillStyle = g;
      x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, TAU); x.fill();
      // よりの線
      x.strokeStyle = 'rgba(40,20,20,0.22)'; x.lineWidth = 0.6;
      for (let i = -2; i <= 2; i++) {
        x.beginPath(); x.moveTo(-rx * 0.8, i * 2.6 - 1); x.lineTo(rx * 0.8, i * 2.6 + 1.2); x.stroke();
      }
      x.strokeStyle = 'rgba(255,255,245,0.32)'; x.lineWidth = 0.9;
      x.beginPath(); x.moveTo(-1.2, -ry + 2); x.quadraticCurveTo(-1.8, 0, -1, ry - 3); x.stroke();
      x.restore();
    }
    // けば
    x.strokeStyle = css(mixc(col.rgb, [255, 250, 240], 0.4), 0.35); x.lineWidth = 0.4;
    for (let i = 0; i < 4; i++) {
      const a = rand(TAU), r0 = rand(4, 7);
      x.beginPath(); x.moveTo(Math.cos(a) * r0 * 0.6, Math.sin(a) * r0); x.lineTo(Math.cos(a) * (r0 * 0.6 + 3), Math.sin(a) * (r0 + 2)); x.stroke();
    }
    return c;
  },

  // ---- 描きなおし ----
  repaintAll() {
    clearLayer(G.L.knit.ctx);
    const b = this.bounds;
    if (!b) return;
    this.repaint(b.x0 - 30, b.y0 - 30, b.x1 + 30, b.y1 + 30);
  },
  repaint(x0, y0, x1, y1) {
    const ctx = G.L.knit.ctx;
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
    ctx.clearRect(x0, y0, x1 - x0, y1 - y0);
    const hit = (x, y, m) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m;
    for (const s of this.st) if (s.alive && hit(s.x + 3, s.y + 4, 18)) ctx.drawImage(this.shadowSpr, s.x - 14, s.y - 13, 34, 34);
    for (const h of this.hidden) if (!h.out && hit(h.x, h.y, 40)) h.item.drawFlat(ctx, h.x, h.y, 0);
    // 編み地のすきま（うら側の糸）
    const d = this.def;
    for (const s of this.st) {
      if (!s.alive || !hit(s.x, s.y, 14)) continue;
      ctx.fillStyle = YC[s.ci].deep;
      ctx.beginPath(); ctx.ellipse(s.x, s.y - 0.5, d.sw * 0.44, d.rh * 0.52, 0, 0, TAU); ctx.fill();
    }
    for (const s of this.st) {
      if (!s.alive || !hit(s.x, s.y, 14)) continue;
      ctx.drawImage(this.spr[s.ci + (s.rib ? 'r' : 'n')], s.x - SPW / 2, s.y - SPW / 2, SPW, SPW);
    }
    // ほどけた段のすぐ下：あいたループ
    ctx.lineCap = 'round';
    for (const s of this.st) {
      if (!s.alive || !hit(s.x, s.y, 14)) continue;
      const up = this.grid[(s.r - 1) * 100 + s.c];
      if (!up || up.alive) continue;
      const col = YC[s.ci];
      for (const [w, cc] of [[3.4, col.dark], [2.2, col.base]]) {
        ctx.strokeStyle = cc; ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(s.x - 4.4, s.y - 4.5);
        ctx.bezierCurveTo(s.x - 5.5, s.y - 13, s.x + 5.5, s.y - 13, s.x + 4.4, s.y - 4.5);
        ctx.stroke();
      }
    }
    for (const a of this.attach) if (!a.out && hit(a.x, a.y, 40)) a.item.drawFlat(ctx, a.x, a.y, 0);
    ctx.restore();
  },

  // ---- ひと目ほどく ----
  popNext() {
    if (!this.active || this.done) return null;
    const s = this.order[this.next++];
    s.alive = false;
    this.repaint(s.x - 18, s.y - 20, s.x + 18, s.y + 26);
    if (s.r !== this.lastRow) { this.lastRow = s.r; this.rowPops = 0; }
    const pent = [0, 2, 4, 7, 9, 12, 9, 7, 4, 2];
    Snd.pop(pent[this.rowPops++ % pent.length] - 3 + (s.r % 3));
    FX.popRing(s.x, s.y - 3, s.ci);
    // ついていたボタンがはずれる
    for (const a of this.attach) {
      if (!a.out && a.row === s.r && (s.c === 14 || s.c === 15)) this.release(a);
    }
    for (const h of this.hidden) {
      if (!h.out && h.cover === s) this.release(h);
    }
    if (this.next >= this.order.length) this.finish();
    return s;
  },
  release(h) {
    h.out = true;
    const m = 40;
    this.repaint(h.x - m, h.y - m, h.x + m, h.y + m);
    Items.launch(h.item, h.x, h.y, this.bounds.cx, this.bounds.cy);
  },
  finish() {
    this.done = true;
    for (const a of this.attach) if (!a.out) this.release(a);
    for (const h of this.hidden) if (!h.out) this.release(h);
    this.makeFringe();
    if (this.onDone) this.onDone();
  },
  // ほどけ残ったフリンジ（すそのあたりに短い波の毛糸）
  makeFringe() {
    const maxR = this.def.rows - 1;
    const bottom = this.st.filter((s) => s.r === maxR);
    const strands = [];
    for (const s of bottom) {
      const n = rand() < 0.5 ? 3 : 2;
      for (let j = 0; j < n; j++) {
        const x = s.x + rand(-4, 4), y = s.y + rand(-2, 3);
        const ang = Math.PI / 2 + rand(-0.7, 0.7), L = rand(16, 32);
        const P = [];
        let kp = rand(TAU);
        const m = Math.ceil(L / 2);
        for (let i = 0; i <= m; i++) {
          const t = i / m;
          kp += (2 / 8) * TAU;
          const o = Math.sin(kp) * 1.8 * t;
          P.push({ x: x + Math.cos(ang) * L * t - Math.sin(ang) * o, y: y + Math.sin(ang) * L * t + Math.cos(ang) * o, c: s.ci });
        }
        strands.push(P);
      }
    }
    const fn = (ctx) => {
      for (const P of strands) {
        Yarn.drawRun(ctx, P, 0, P.length - 1, false, 0.82);
        ctx.fillStyle = YC[P[0].c].dark;
        ctx.beginPath(); ctx.arc(P[0].x, P[0].y, 2.4, 0, TAU); ctx.fill();
      }
    };
    fn(G.L.pile.ctx);
    Yarn.baked.push({ k: 'f', fn });
  },
};

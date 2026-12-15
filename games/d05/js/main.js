'use strict';
// ---- 全体のながれ・入力・ループ ----
const GEAR = 4.5;   // 指の動き1pxで何pxの毛糸が出るか
const YPS = 64;     // 1目ぶんの毛糸の長さ
const KNITS = ['sweater', 'hat'];

const Game = {
  hand: { down: false, x: 0, y: 0, id: null, t0: 0, sx: 0, sy: 0, moved: 0, cat: false },
  knitN: 0, end: null, started: false, speed: 0, drop: null, nextKnitAt: -1,
  hopQueue: [], hopT: 0, everTouched: false, hintT: 2,

  canPull() { return Knit.active && !Knit.done && !this.drop; },

  newKnit(first) {
    const name = KNITS[this.knitN % KNITS.length];
    Knit.setup(name, this.knitN);
    const pp = Knit.attach.find((a) => a.item.type === 'pompom');
    if (pp) { pp.item.pal = [Knit.pal[0], Knit.pal[2], yarnIndex(CREAM)]; pp.item.spr = null; }
    Knit.repaintAll();
    Knit.onDone = () => this.onKnitDone();
    // ほつれた端（さいしょの糸のはし）
    const [ax, ay] = Knit.anchorTarget();
    this.end = { x: ax - 84, y: ay + 8, c: Knit.curColor() };
    Yarn.last = null; Yarn.sp.ready = false;
    if (!first) {
      // あたらしいニットは、山の上にそっとおかれる
      G.L.knit.c.style.zIndex = 4;
      this.drop = { t: 0 };
      Snd.thump(110);
    }
  },
  grab(x, y, cat) {
    this.hand.x = x; this.hand.y = y; this.hand.cat = !!cat;
    if (!cat) this.hand.down = true;
    this.catHold = !!cat;
    if (!this.canPull()) return;
    if (!Yarn.last && this.end) {
      // はしをつまんで、はしから手まで毛糸がのびる
      Yarn.lay(this.end.x, this.end.y, x, Yarn.clampY(y), Knit.curColor(), 4);
      this.end = null;
    } else {
      Yarn.pickup(x, y, Knit.curColor());
    }
  },
  moveHand(x, y, cat) {
    const d = dist(this.hand.x, this.hand.y, x, y);
    this.hand.x = x; this.hand.y = y;
    if (!this.canPull() || d < 0.3) return;
    if (!Yarn.last && this.end) this.grab(x, y, cat);
    const pulled = Math.min(d, 90) * GEAR;
    Knit.bank += pulled;
    Yarn.feed(pulled, x, y, Knit.curColor(), cat ? 14 : 30);
    this.speed = Math.max(this.speed, d);
  },
  release(cat) {
    if (cat) { this.catHold = false; return; }
    this.hand.down = false;
  },
  tapBurst(x, y) {
    if (!this.canPull()) { Snd.fluff(); FX.puff(x, y, yarnIndex(PALETTES[0][(rand(7)) | 0]), 6); return; }
    const L = YPS * 4;
    this.grab(x, y);
    this.hand.down = false;
    // その場でくるくる小さなうず
    const s = Yarn.sp; s.cx = x; s.cy = Yarn.clampY(y);
    Yarn.feed(L, x, y, Knit.curColor(), 34);
    Knit.bank += L;
    FX.puff(x, y, Knit.curColor(), 4);
  },
  onKnitDone() {
    // さいごの糸のはしがぽとんと落ちる
    const a = { x: Knit.ax, y: Knit.ay };
    const ci = Knit.cur().ci;
    if (Yarn.last) Yarn.lay(Yarn.last.x, Yarn.last.y, a.x + rand(-20, 20), a.y + 30, ci, 18);
    Knit.bank = 0;
    Snd.chime([0, 4, 7, 12], 0.1);
    this.finaleAt = G.t;
    if (!Base.built && !Base.building) setTimeout(() => Base.build(), 1500);
    else this.queueHops(2.0);
  },
  onBaseBuilt() { this.queueHops(0.4); },
  queueHops(delay) {
    this.hopT = delay;
    this.hopQueue = Items.list.filter((it) => it.state === 'rest' || it.state === 'roll');
    this.nextKnitAt = G.t + delay + this.hopQueue.length * 0.45 + 7;
  },

  update(dt) {
    // 指を止めていても、すこしずつ毛糸がほどける（はずみ）
    let pops = 0;
    while (Knit.bank >= YPS && pops < 3 && this.canPull()) { Knit.bank -= YPS; Knit.popNext(); pops++; }
    if (Knit.bank > YPS * 6) Knit.bank = YPS * 6;
    if (this.canPull()) {
      const [tx, ty] = Knit.anchorTarget();
      Knit.ax += (tx - Knit.ax) * Math.min(1, dt * 14);
      Knit.ay += (ty - Knit.ay) * Math.min(1, dt * 14);
    }
    Snd.rustle(clamp(this.speed / 14, 0, 1));
    this.speed *= Math.max(0, 1 - dt * 10);
    Yarn.bake(G.L.pile.ctx);
    Items.update(dt);
    Cat.update(dt);
    Base.update(dt);
    FX.update(dt);
    // かざりひもへ、ひとつずつぴょん
    if (this.hopQueue.length && Base.built) {
      this.hopT -= dt;
      if (this.hopT <= 0) {
        const it = this.hopQueue.shift();
        if (it && Base.slotsUsed < 10 && (it.state === 'rest' || it.state === 'roll')) {
          Items.hopTo(it, Base.slotsUsed++);
        }
        this.hopT = 0.45;
      }
    }
    // つぎのニット
    if (this.nextKnitAt > 0 && G.t > this.nextKnitAt && !this.hopQueue.length) {
      this.nextKnitAt = -1;
      this.knitN++;
      this.newKnit(false);
    }
    if (this.drop) {
      this.drop.t += dt / 0.9;
      const u = Math.min(1, this.drop.t);
      const e = u < 0.75 ? easeInOut(u / 0.75) : 1 - Math.sin((u - 0.75) / 0.25 * Math.PI) * 0.04;
      const off = (1 - e) * -260;
      G.L.knit.c.style.transform = `translateY(${(off * G.S).toFixed(1)}px)`;
      if (u >= 1) { this.drop = null; G.L.knit.c.style.transform = ''; Snd.thump(150); FX.puff(Knit.bounds.cx, Knit.bounds.y1, Knit.pal[0], 8); }
    }
    // さいしょ：はしをきらっと
    if (!this.everTouched && this.end) {
      this.hintT -= dt;
      if (this.hintT <= 0) { FX.hint(this.end.x, this.end.y); this.hintT = 2.6; }
    }
  },

  draw() {
    const ctx = G.L.fx.ctx;
    clearLayer(ctx);
    Scene.drawSky(G.L.sky.ctx, G.t, G.dt);
    FX.drawUnder(ctx);
    Base.drawGlow(ctx);
    Cat.drawFace(ctx);
    Base.drawBuilding(ctx);
    Yarn.drawLive(ctx);
    this.drawLine(ctx);
    if (this.drop) {
      const u = Math.min(1, this.drop.t), b = Knit.bounds;
      ctx.fillStyle = `rgba(70,30,15,${(0.25 * u).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(b.cx, b.cy + 10, (b.x1 - b.x0) * (0.3 + 0.2 * u), (b.y1 - b.y0) * (0.3 + 0.2 * u), 0, 0, TAU); ctx.fill();
    }
    Items.draw(ctx);
    Cat.drawPaw(ctx);
    FX.drawOver(ctx);
  },
  // 編み目から手（または毛糸の山）までの糸
  drawLine(ctx) {
    if (!Knit.active || Knit.done || this.drop) return;
    const A = [Knit.ax, Knit.ay];
    const ci = Knit.curColor();
    const holding = this.hand.down || this.catHold;
    if (holding && (Yarn.last || !this.end)) {
      const Hh = [this.hand.x, this.hand.y - (this.catHold ? 4 : 0)];
      const mid = [(A[0] + Hh[0]) / 2, (A[1] + Hh[1]) / 2 + Math.min(30, dist(A[0], A[1], Hh[0], Hh[1]) * 0.05)];
      Yarn.drawLine(ctx, [A, mid, Hh], ci, true);
      const P = Yarn.pts.length ? Yarn.pts[Yarn.pts.length - 1] : Yarn.last;
      if (P) {
        const py = P.y - Yarn.lift(P);
        Yarn.drawLine(ctx, [Hh, [(Hh[0] + P.x) / 2, (Hh[1] + py) / 2 + 4], [P.x, py]], ci, false);
      }
      return;
    }
    let E, fray = false;
    if (Yarn.last) E = [Yarn.last.x, Yarn.last.y];
    else if (this.end) {
      const w = Math.sin(G.t * 2.2) * 2 + (this.hintT > 2.2 ? Math.sin(G.t * 30) * 2 : 0);
      E = [this.end.x + w, this.end.y];
      fray = true;
    } else return;
    const L = dist(A[0], A[1], E[0], E[1]);
    const nx = -(E[1] - A[1]) / (L || 1), ny = (E[0] - A[0]) / (L || 1);
    const sag = L * 0.14 + Math.sin(G.t * 0.8) * 3;
    const mid = [(A[0] + E[0]) / 2 + nx * sag, (A[1] + E[1]) / 2 + ny * sag + 6];
    Yarn.drawLine(ctx, [A, mid, E], ci, false);
    if (fray) Yarn.drawFray(ctx, E[0], E[1], ci, Math.atan2(E[1] - mid[1], E[0] - mid[0]));
  },
};

// ---- 入力（タップ・ドラッグだけ）----
function onDown(e) {
  e.preventDefault();
  Snd.init();
  G.lastInput = G.t;
  Game.everTouched = true;
  const p = toDesign(e);
  const h = Game.hand;
  if (h.down && h.id !== e.pointerId) { // 2本目の指はちょんとつつくだけ
    const it = Items.hitTest(p.x, p.y);
    if (it) Items.poke(it, p.x); else { Snd.fluff(); FX.puff(p.x, p.y, yarnIndex(CREAM), 4); }
    return;
  }
  h.id = e.pointerId; h.t0 = G.t; h.sx = p.x; h.sy = p.y; h.moved = 0;
  h.pendingGrab = true;
  h.x = p.x; h.y = p.y;
  h.down = true;
}
function onMove(e) {
  const h = Game.hand;
  if (!h.down || e.pointerId !== h.id) return;
  e.preventDefault();
  G.lastInput = G.t;
  const p = toDesign(e);
  h.moved += dist(h.x, h.y, p.x, p.y);
  if (h.pendingGrab) {
    if (h.moved < 8) { h.x = p.x; h.y = p.y; return; }
    h.pendingGrab = false;
    Game.grab(h.sx, h.sy);
  }
  Game.moveHand(p.x, p.y);
}
function onUp(e) {
  const h = Game.hand;
  if (e.pointerId !== h.id) return;
  G.lastInput = G.t;
  const p = toDesign(e);
  if (h.pendingGrab) {
    // タップ
    const it = Items.hitTest(p.x, p.y);
    if (it) Items.poke(it, p.x);
    else Game.tapBurst(p.x, p.y);
  }
  h.pendingGrab = false;
  h.down = false; h.id = null;
}

// ---- ループ ----
let lastTS = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTS) / 1000 || 0.016);
  lastTS = ts;
  G.dt = dt; G.t += dt;
  Game.update(dt);
  Game.draw();
  requestAnimationFrame(frame);
}
function redrawAll() {
  sizeLayers();
  Scene.paint(G.L.bg.ctx);
  Knit.buildSprites();
  Knit.repaintAll();
  clearLayer(G.L.pile.ctx);
  Yarn.rebake(G.L.pile.ctx);
}
function boot() {
  setupLayers();
  sizeLayers();
  Yarn.init();
  Scene.initSky();
  Scene.paint(G.L.bg.ctx);
  Game.newKnit(true);
  const st = document.getElementById('stage');
  window.addEventListener('pointerdown', onDown, { passive: false });
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  st.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(redrawAll, 150); });
  requestAnimationFrame((ts) => { lastTS = ts; requestAnimationFrame(frame); });
}
boot();

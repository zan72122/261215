'use strict';
// ---- 毛糸のひみつきち（のれん・入り口・かざりひも）----
const DOOR = { x0: 552, x1: 642, top: 642 };
const Base = {
  built: false, building: false, u: 0, strands: [], glow: 0,
  doorPath(ctx) {
    const by = Scene.hemY(597) + 2;
    ctx.beginPath();
    ctx.moveTo(DOOR.x0, by);
    ctx.lineTo(DOOR.x0, DOOR.top + 40);
    ctx.bezierCurveTo(DOOR.x0, DOOR.top - 6, DOOR.x1, DOOR.top - 6, DOOR.x1, DOOR.top + 40);
    ctx.lineTo(DOOR.x1, by);
    ctx.closePath();
  },
  // かざりひもの点（左右ふたつのたるみ）
  slotPos(i) {
    const left = i % 2 === 0;
    const j = i >> 1;
    const ts = [0.5, 0.25, 0.75, 0.12, 0.88];
    const t = ts[j % ts.length];
    const [a, c, b] = left ? [[200, 598], [398, 666], [596, 598]] : [[598, 598], [796, 666], [994, 598]];
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  },
  slotsUsed: 0,
  build() {
    this.building = true; this.u = 0; this.heapLen = 0; this.hh = null;
    Yarn.sp.ready = false;
    // 山の下にできるやわらかい影
    const sh = (ctx) => {
      const g = ctx.createRadialGradient(597, 450, 40, 597, 450, 380);
      g.addColorStop(0, 'rgba(80,40,20,0.2)'); g.addColorStop(1, 'rgba(80,40,20,0)');
      ctx.save(); ctx.fillStyle = g; ctx.translate(597, 450); ctx.scale(1, 0.4); ctx.translate(-597, -450);
      ctx.beginPath(); ctx.arc(597, 450, 380, 0, TAU); ctx.fill(); ctx.restore();
    };
    sh(G.L.pile.ctx);
    Yarn.baked.push({ k: 'f', fn: sh });
    const pal = PALETTES[0].map(yarnIndex), cream = yarnIndex(CREAM);
    this.strands = [];
    let i = 0;
    for (let tx = 199; tx < 997; tx += 5.6, i++) {
      const bx = 84 + ((tx - 192) / 810) * 1026;
      const by = Scene.hemY(bx) - 3;
      const band = Math.floor(i / 7);
      const c = (i % 7 === 3) ? cream : pal[band % pal.length];
      const inDoor = bx > DOOR.x0 - 30 && bx < DOOR.x1 + 30;
      const side = bx < 597 ? -1 : 1;
      this.strands.push({
        tx, ty: 600, bx, by, c, inDoor, side,
        delay: Math.abs(tx - 597) / 420 * 1.1 + rand(0.12),
        bend: rand(-4, 4), kp: rand(TAU),
      });
    }
    Snd.whoosh(3);
  },
  HEAP: 3.6,
  // こたつの上に、ふわふわの毛糸の山がもりもり
  heapStep(dt) {
    const k = clamp(this.u / this.HEAP, 0, 1);
    const sc = 1 - 0.5 * k;
    if (!this.hh || this.heapLen > this.nextJump) {
      // つぎのうずの場所：ふらふら歩きながら、だんだん真ん中へ
      let x, y;
      if (!this.hh) { x = 597 + rand(-260, 260); y = 440 + rand(-80, 80); }
      else {
        const a = rand(TAU), d = rand(60, 140);
        x = this.hh[0] + Math.cos(a) * d; y = this.hh[1] + Math.sin(a) * d * 0.55;
        const ex = (x - 597) / (330 * sc), ey = (y - 440) / (118 * sc);
        const e = Math.hypot(ex, ey);
        if (e > 1) { x = 597 + (x - 597) / e * rand(0.3, 0.9); y = 440 + (y - 440) / e * rand(0.3, 0.9); }
      }
      this.hh = [x, y];
      this.nextJump = this.heapLen + rand(220, 420);
    }
    const pal = PALETTES[0];
    const amt = 21000 * dt;
    const ci = yarnIndex(pal[Math.floor(this.heapLen / 300) % pal.length]);
    Yarn.feed(amt, this.hh[0], this.hh[1], ci, 12, true);
    if (rand() < dt * 8) FX.puff(Yarn.sp.cx, Yarn.sp.cy - 20, ci, 2);
    this.heapLen += amt;
    Game.speed = 14;
  },
  // のれん1本の点列（g: 伸び 0..1、p: 入り口の開き 0..1）
  strandPts(s, g, p) {
    const P = [];
    const n = 34;
    let tieX = s.bx, tieY = 0;
    if (s.inDoor) {
      tieX = s.side < 0 ? DOOR.x0 - 6 - (DOOR.x0 - s.bx) * 0.25 : DOOR.x1 + 6 + (s.bx - DOOR.x1) * 0.25;
      tieY = 690;
    }
    let kp = s.kp;
    for (let i = 0; i <= n * g; i++) {
      const t = i / n;
      let x = lerp(s.tx, s.bx, t) + Math.sin(t * Math.PI) * s.bend;
      const y = lerp(s.ty, s.by, t);
      if (s.inDoor && p > 0) {
        // たばねて左右によせる
        const w = t < (tieY - s.ty) / (s.by - s.ty) ? Math.sin((t / ((tieY - s.ty) / (s.by - s.ty))) * Math.PI / 2) : 1;
        const tx = lerp(x, tieX, w);
        x = lerp(x, tx, easeInOut(p));
      }
      kp += 0.9;
      const o = Math.sin(kp) * 1.6;
      P.push({ x: x + o, y, c: s.c });
    }
    return P;
  },
  drawInterior(ctx, a) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    this.doorPath(ctx);
    const g = ctx.createRadialGradient(597, 742, 6, 597, 712, 90);
    g.addColorStop(0, '#FFB25A'); g.addColorStop(0.45, '#E46A2A'); g.addColorStop(1, '#6A2814');
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
  },
  drawStrands(ctx, gfn, p) {
    for (const s of this.strands) {
      const g = gfn(s);
      if (g <= 0) continue;
      const P = this.strandPts(s, g, p);
      if (P.length > 1) Yarn.drawRun(ctx, P, 0, P.length - 1, false, 0.85);
    }
    if (p > 0) {
      // たばねたところのリボン（毛糸のちょうちょ結び）
      for (const x of [DOOR.x0 - 8, DOOR.x1 + 8]) {
        ctx.save();
        ctx.globalAlpha = easeInOut(p);
        ctx.fillStyle = '#E04A4F';
        ctx.beginPath(); ctx.ellipse(x - 7, 690, 7, 4.5, 0.3, 0, TAU); ctx.ellipse(x + 7, 690, 7, 4.5, -0.3, 0, TAU); ctx.fill();
        ctx.fillStyle = '#B8343A'; ctx.beginPath(); ctx.arc(x, 690, 3.4, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
  },
  drawGarland(ctx, a) {
    if (a <= 0) return;
    const ci = yarnIndex('#E04A4F');
    ctx.save(); ctx.globalAlpha = a;
    Yarn.drawLine(ctx, [[200, 598], [398, 666], [596, 598]], ci, true);
    Yarn.drawLine(ctx, [[598, 598], [796, 666], [994, 598]], ci, true);
    for (const x of [200, 597, 994]) {
      ctx.fillStyle = '#B8343A'; ctx.beginPath(); ctx.arc(x, 599, 4, 0, TAU); ctx.fill();
    }
    ctx.restore();
  },
  update(dt) {
    if (this.building) {
      this.u += dt;
      if (this.u < this.HEAP) this.heapStep(dt);
      else if (!this.curtainStarted) { this.curtainStarted = true; Snd.whoosh(2.2); }
      if (this.u > this.HEAP + 3.6) {
        this.building = false; this.built = true;
        const fn = (ctx) => {
          this.drawInterior(ctx, 1);
          this.drawStrands(ctx, () => 1, 1);
          this.drawGarland(ctx, 1);
        };
        fn(G.L.pile.ctx);
        Yarn.baked.push({ k: 'f', fn });
        Snd.chime([0, 4, 7, 12, 16, 19, 24], 0.12);
        Snd.duckBgmBase();
        Game.onBaseBuilt();
      }
    }
    if (this.built) this.glow = Math.min(1, this.glow + dt * 0.5);
  },
  drawBuilding(ctx) {
    if (!this.building) return;
    const u = this.u - this.HEAP;
    if (u <= 0) return;
    this.drawInterior(ctx, clamp((u - 1.6) / 1, 0, 1));
    this.drawStrands(ctx, (s) => clamp((u - s.delay) / 0.8, 0, 1), clamp((u - 2.2) / 1.1, 0, 1));
    this.drawGarland(ctx, clamp((u - 2.8) / 0.6, 0, 1));
  },
  // 入り口からもれるあかり（ゆらゆら）
  drawGlow(ctx) {
    if (!this.built) return;
    const a = this.glow * (0.22 + 0.08 * Math.sin(G.t * 1.3) + 0.04 * Math.sin(G.t * 3.7));
    let g = ctx.createRadialGradient(597, 760, 4, 597, 770, 150);
    g.addColorStop(0, `rgba(255,170,80,${(a * 1.2).toFixed(3)})`); g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(597, 772, 160, 52, 0, 0, TAU); ctx.fill();
    ctx.save();
    this.doorPath(ctx); ctx.clip();
    g = ctx.createRadialGradient(597, 740, 4, 597, 720, 80);
    g.addColorStop(0, `rgba(255,220,140,${a.toFixed(3)})`); g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = g; ctx.fillRect(DOOR.x0, DOOR.top - 10, DOOR.x1 - DOOR.x0, 120);
    ctx.restore();
  },
};

// ---- 小さな効果：ぽっと出る輪・ふわふわの毛ぼこり・湯気 ----
const FX = {
  rings: [], motes: [], steam: [], hints: [],
  popRing(x, y, ci) {
    this.rings.push({ x, y, ci, t: 0 });
    if (rand() < 0.5) this.mote(x + rand(-6, 6), y - 6, YC[ci].rgb, 1);
  },
  mote(x, y, rgb, kind) {
    if (this.motes.length > 140) this.motes.shift();
    this.motes.push({
      x, y, rgb, kind, t: 0, life: rand(5, 9),
      vx: rand(-8, 8), vy: kind ? rand(-26, -12) : rand(4, 9), ph: rand(TAU), r: rand(0.9, 2),
    });
  },
  puff(x, y, ci, n) {
    for (let i = 0; i < n; i++) this.mote(x + rand(-14, 14), y + rand(-8, 8), YC[ci].rgb, 1);
  },
  hint(x, y) { this.hints.push({ x, y, t: 0 }); },
  update(dt) {
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < 0.32);
    for (const m of this.motes) {
      m.t += dt;
      m.vy += (6 - m.vy) * dt * 0.6; // ふわりと浮いてから、ゆっくり落ちる
      m.x += (m.vx + Math.sin(G.t * 0.9 + m.ph) * 6) * dt;
      m.y += m.vy * dt;
      m.vx *= 1 - dt * 0.5;
    }
    this.motes = this.motes.filter((m) => m.t < m.life);
    // ランプの光の中にただよう毛ぼこり
    if (rand() < dt * 1.2) this.mote(rand(380, 820), rand(110, 260), [255, 246, 225], 0);
    // 湯気
    if (rand() < dt * 2.2) this.steam.push({ x: 934 + rand(-8, 8), t: 0, life: rand(2.6, 3.6), ph: rand(TAU), w: rand(3, 6) });
    for (const s of this.steam) s.t += dt;
    this.steam = this.steam.filter((s) => s.t < s.life);
    for (const h of this.hints) h.t += dt;
    this.hints = this.hints.filter((h) => h.t < 1.4);
  },
  drawUnder(ctx) {
    // 湯気
    ctx.lineCap = 'round';
    for (const s of this.steam) {
      const u = s.t / s.life;
      const a = Math.sin(u * Math.PI) * 0.22;
      ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      ctx.lineWidth = s.w * (1 + u);
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const k = i / 8;
        const y = 420 - (u * 90) - k * 34;
        const x = s.x + Math.sin(s.ph + G.t * 1.6 + k * 3) * (4 + u * 12);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  },
  drawOver(ctx) {
    for (const r of this.rings) {
      const u = r.t / 0.32, col = YC[r.ci];
      ctx.strokeStyle = col.base; ctx.globalAlpha = 1 - u;
      ctx.lineWidth = 3 * (1 - u) + 1;
      ctx.beginPath(); ctx.ellipse(r.x, r.y - u * 8, 3 + u * 9, 2 + u * 7, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (const m of this.motes) {
      const u = m.t / m.life;
      const a = Math.min(1, m.t * 2) * (1 - u) * (m.kind ? 0.75 : 0.5);
      ctx.fillStyle = css(mixc(m.rgb, [255, 252, 240], 0.4), a);
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill();
    }
    for (const h of this.hints) {
      const u = h.t / 1.4;
      ctx.strokeStyle = `rgba(255,255,255,${(0.7 * (1 - u)).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(h.x, h.y, 10 + u * 34, 0, TAU); ctx.stroke();
    }
  },
};

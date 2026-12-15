'use strict';
// ---- こたつの中のねこ：手でちょいちょい、ひみつきちから顔を出す ----
const Cat = {
  paw: null,      // {bx,by, tx,ty, phase, u, swats}
  nextPaw: 6,
  face: { st: 'hide', u: 0, wait: 3, blink: 0, look: 0 },
  update(dt) {
    // 手
    const idle = G.t - G.lastInput;
    if (!this.paw) {
      this.nextPaw -= dt;
      if (this.nextPaw <= 0 && idle > 5 && Game.canPull() && !Game.hand.down) this.startPaw();
    } else {
      this.stepPaw(dt);
    }
    // 顔
    const f = this.face;
    if (!Base.built) return;
    f.blink = Math.max(0, f.blink - dt);
    if (rand() < dt * 0.35) f.blink = 0.18;
    if (f.st === 'hide') {
      f.wait -= dt;
      if (f.wait <= 0 && !(this.paw && this.paw.fromDoor)) { f.st = 'rise'; f.u = 0; }
    } else if (f.st === 'rise') {
      f.u += dt / 0.9;
      if (f.u >= 1) { f.u = 1; f.st = 'look'; f.wait = rand(3.5, 6); }
    } else if (f.st === 'look') {
      f.wait -= dt;
      f.look = Math.sin(G.t * 0.7) * 0.5;
      if (f.wait <= 0) f.st = 'down';
    } else if (f.st === 'down') {
      f.u -= dt / 0.7;
      if (f.u <= 0) { f.u = 0; f.st = 'hide'; f.wait = rand(5, 9); }
    }
  },
  startPaw() {
    const fromDoor = Base.built;
    let bx;
    if (fromDoor) bx = 597 + rand(-14, 14);
    else {
      const e = Yarn.last ? Yarn.last.x : Knit.ax;
      bx = clamp(e + rand(-120, 120), 170, 1020);
    }
    const by = Scene.hemY(bx) - 4;
    this.paw = { bx, by, fromDoor, phase: 'reach', u: 0, swats: 2 + (rand(2) | 0), dir: rand() < 0.5 ? -1 : 1, tx: bx, ty: by, len: 0 };
    if (fromDoor && this.face.st !== 'hide') this.face.st = 'down';
  },
  stepPaw(dt) {
    const p = this.paw;
    if (Game.hand.down && p.phase !== 'back') { // 子どもがさわったら引っこむ
      if (p.holding) Game.release(true);
      p.phase = 'back'; p.u = 0; p.fromLen = p.len; p.fx = p.tx; p.fy = p.ty;
    }
    const reach = 62;
    if (p.phase === 'reach') {
      p.u += dt / 0.42;
      const e = easeOut(Math.min(1, p.u));
      p.len = reach * e;
      p.tx = p.bx + p.dir * 18 * e; p.ty = p.by + p.len;
      if (p.u >= 1) {
        p.phase = 'swat'; p.u = 0; Snd.thump(130);
        Game.grab(p.tx, p.ty + 6, true); p.holding = true;
        p.sx = p.tx; p.sy = p.ty;
      }
    } else if (p.phase === 'swat') {
      p.u += dt / 0.55;
      const u = Math.min(1, p.u), e = easeInOut(u);
      // ちょいちょい：横にかいて、すこし手前に引く
      p.tx = p.sx - p.dir * 95 * e;
      p.ty = p.sy - Math.sin(u * Math.PI) * 18 + 6 * e;
      p.len = dist(p.bx, p.by, p.tx, p.ty);
      Game.moveHand(p.tx, p.ty + 6, true);
      if (p.u >= 1) {
        Game.release(true); p.holding = false;
        p.swats--;
        if (p.swats > 0) {
          p.phase = 'reach2'; p.u = 0; p.dir = -p.dir; p.fx = p.tx; p.fy = p.ty;
        } else { p.phase = 'back'; p.u = 0; p.fromLen = p.len; p.fx = p.tx; p.fy = p.ty; }
      }
    } else if (p.phase === 'reach2') {
      p.u += dt / 0.35;
      const e = easeInOut(Math.min(1, p.u));
      const gx = p.bx + p.dir * 30, gy = p.by + reach;
      p.tx = lerp(p.fx, gx, e); p.ty = lerp(p.fy, gy, e) - Math.sin(e * Math.PI) * 12;
      if (p.u >= 1) {
        p.phase = 'swat'; p.u = 0; Snd.thump(140);
        Game.grab(p.tx, p.ty + 6, true); p.holding = true;
        p.sx = p.tx; p.sy = p.ty;
      }
    } else if (p.phase === 'back') {
      p.u += dt / 0.4;
      const e = easeInOut(Math.min(1, p.u));
      p.tx = lerp(p.fx, p.bx, e); p.ty = lerp(p.fy, p.by - 6, e);
      if (p.u >= 1) { this.paw = null; this.nextPaw = rand(3.5, 6.5); }
    }
  },
  // ねこの前足（オレンジのしまねこ・白いくつした）
  drawPaw(ctx) {
    const p = this.paw;
    if (!p) return;
    const ang = Math.atan2(p.ty - p.by, p.tx - p.bx);
    const len = dist(p.bx, p.by, p.tx, p.ty) + 20;
    ctx.save();
    ctx.translate(p.bx, p.by - 20);
    const a2 = Math.atan2(p.ty - (p.by - 20), p.tx - p.bx);
    ctx.rotate(a2 - Math.PI / 2);
    // かげ
    ctx.fillStyle = 'rgba(60,25,15,0.22)';
    ctx.beginPath(); ctx.ellipse(4, len * 0.6 + 6, 14, len * 0.5, 0, 0, TAU); ctx.fill();
    // うで
    const g = ctx.createLinearGradient(-13, 0, 13, 0);
    g.addColorStop(0, '#C9773A'); g.addColorStop(0.4, '#EFA862'); g.addColorStop(1, '#C06D31');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-14, -6); ctx.lineTo(14, -6);
    ctx.bezierCurveTo(16, len * 0.4, 13, len * 0.7, 13, len - 12);
    ctx.lineTo(-13, len - 12);
    ctx.bezierCurveTo(-13, len * 0.7, -16, len * 0.4, -14, -6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(140,70,25,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = 'rgba(150,75,25,0.6)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (let y = 4; y < len - 20; y += 11) {
      ctx.beginPath(); ctx.moveTo(-11, y); ctx.quadraticCurveTo(-3, y + 4, 2, y + 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(11, y + 3); ctx.quadraticCurveTo(6, y + 6, 4, y + 4); ctx.stroke();
    }
    // 白い手
    const pg = ctx.createRadialGradient(-3, len - 6, 2, 0, len - 4, 16);
    pg.addColorStop(0, '#FFFFFF'); pg.addColorStop(0.7, '#F4EEE6'); pg.addColorStop(1, '#D9CFC4');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.ellipse(0, len - 6, 15.5, 13.5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(170,150,140,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = 'rgba(160,140,130,0.7)'; ctx.lineWidth = 1.1;
    for (const x of [-5.5, 0, 5.5]) {
      ctx.beginPath(); ctx.moveTo(x, len + 7); ctx.lineTo(x * 1.1, len); ctx.stroke();
    }
    ctx.restore();
    // ふとんのすそ（と上にある毛糸）で根もとをかくす
    this.coverBase(ctx, p.bx - 30, p.by - 34, 60, 30);
  },
  coverBase(ctx, x, y, w, h) {
    const k = G.S * G.dpr;
    const sx = (x * G.S + G.ox) * G.dpr, sy = (y * G.S + G.oy) * G.dpr;
    ctx.save();
    Scene.futonPath(ctx); ctx.clip();
    for (const L of [G.L.bg, G.L.pile]) ctx.drawImage(L.c, sx, sy, w * k, h * k, x, y, w, h);
    ctx.restore();
  },
  // ひみつきちの入り口から顔を出す
  drawFace(ctx) {
    const f = this.face;
    if (!Base.built || f.u <= 0) return;
    const e = easeOut(f.u);
    const cx = 597 + f.look * 4, cy = 790 - e * 72;
    ctx.save();
    Base.doorPath(ctx); ctx.clip();
    // 耳
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#E39550';
      ctx.beginPath(); ctx.moveTo(cx + s * 30, cy - 12); ctx.lineTo(cx + s * 26, cy - 44); ctx.lineTo(cx + s * 8, cy - 26); ctx.fill();
      ctx.fillStyle = '#F2B7A4';
      ctx.beginPath(); ctx.moveTo(cx + s * 25, cy - 18); ctx.lineTo(cx + s * 24, cy - 37); ctx.lineTo(cx + s * 13, cy - 26); ctx.fill();
    }
    // あたま
    const g = ctx.createRadialGradient(cx - 6, cy - 10, 4, cx, cy, 42);
    g.addColorStop(0, '#F6B871'); g.addColorStop(0.7, '#E99A52'); g.addColorStop(1, '#C8722F');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(cx, cy, 38, 32, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(170,85,30,0.7)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (const s of [-1, 0, 1]) {
      ctx.beginPath(); ctx.moveTo(cx + s * 7, cy - 30); ctx.lineTo(cx + s * 5, cy - 18); ctx.stroke();
    }
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(cx + s * 37, cy - 4); ctx.lineTo(cx + s * 27, cy - 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + s * 36, cy + 6); ctx.lineTo(cx + s * 27, cy + 6); ctx.stroke();
    }
    // 口もと
    ctx.fillStyle = '#FBF5EC';
    ctx.beginPath(); ctx.ellipse(cx - 8, cy + 14, 11, 9, 0, 0, TAU); ctx.ellipse(cx + 8, cy + 14, 11, 9, 0, 0, TAU); ctx.fill();
    // 目
    const blink = f.blink > 0;
    for (const s of [-1, 1]) {
      const ex = cx + s * 15, ey = cy - 3;
      if (blink) {
        ctx.strokeStyle = '#4A2A18'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(ex - 7, ey); ctx.quadraticCurveTo(ex, ey + 4, ex + 7, ey); ctx.stroke();
      } else {
        ctx.fillStyle = '#E8C44A';
        ctx.beginPath(); ctx.ellipse(ex, ey, 7.5, 6.5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2A1A10';
        ctx.beginPath(); ctx.ellipse(ex + f.look * 2, ey, 3, 5.8, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(ex - 2 + f.look * 2, ey - 2.5, 1.6, 0, TAU); ctx.fill();
      }
    }
    // はな・口
    ctx.fillStyle = '#E98A8C';
    ctx.beginPath(); ctx.moveTo(cx - 4, cy + 6); ctx.lineTo(cx + 4, cy + 6); ctx.lineTo(cx, cy + 10); ctx.fill();
    ctx.strokeStyle = '#6B3A2A'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(cx, cy + 10); ctx.quadraticCurveTo(cx - 4, cy + 16, cx - 8, cy + 13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy + 10); ctx.quadraticCurveTo(cx + 4, cy + 16, cx + 8, cy + 13); ctx.stroke();
    // ひげ
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.9;
    for (const s of [-1, 1]) for (const k of [-1, 0, 1]) {
      ctx.beginPath(); ctx.moveTo(cx + s * 14, cy + 12 + k * 3); ctx.lineTo(cx + s * 40, cy + 8 + k * 6); ctx.stroke();
    }
    // 中のあかりで顔がてらされる
    const lg = ctx.createLinearGradient(0, cy + 30, 0, cy - 30);
    lg.addColorStop(0, 'rgba(255,120,40,0.28)'); lg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = lg; ctx.fillRect(cx - 45, cy - 50, 90, 90);
    ctx.restore();
  },
};

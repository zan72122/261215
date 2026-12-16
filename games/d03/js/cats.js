'use strict';
// 輪切りの飴（ねこ）と、ねこ一家が眠るガラス瓶
(function () {
  const G = window.G;
  const TAU = Math.PI * 2;

  // ---------- 目（動かすので毎回描く） ----------
  function drawEyes(ctx, T, R, open, gx, gy) {
    for (const s of [-1, 1]) {
      const ex = s * 0.235 * R + gx * R, ey = 0.025 * R + gy * R;
      if (open < 0.12) {
        ctx.strokeStyle = G.rgb(T.line);
        ctx.lineWidth = Math.max(0.6, 0.034 * R);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ex - gx * R * 0.5, ey - 0.035 * R - gy * R * 0.5, 0.072 * R, 0.16 * Math.PI, 0.84 * Math.PI);
        ctx.stroke();
        continue;
      }
      const rx = 0.074 * R, ry0 = 0.096 * R;
      const ry = ry0 * open;
      const cy = ey + ry0 * (1 - open) * 0.55;
      if (T.iris) {
        ctx.fillStyle = G.rgb(T.iris);
        ctx.beginPath(); ctx.ellipse(ex, cy, rx, ry, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = G.rgb(T.eye);
        ctx.beginPath(); ctx.ellipse(ex + gx * R * 0.3, cy + gy * R * 0.3, rx * 0.42, ry * 0.86, 0, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = G.rgb(T.eye);
        ctx.beginPath(); ctx.ellipse(ex, cy, rx, ry, 0, 0, TAU); ctx.fill();
      }
      if (open > 0.4) {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.95 * Math.min(1, (open - 0.4) * 2.5)).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(ex + 0.024 * R, cy - ry * 0.42, 0.027 * R, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(ex - 0.022 * R, cy + ry * 0.35, 0.012 * R, 0, TAU); ctx.fill();
      }
    }
  }

  // 顔を描く（sx は横の縮み＝向き、rot は回転）
  G.drawCatFace = function (ctx, T, x, y, R, sx, sy, rot, open, gx, gy) {
    if (R <= 0.3) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    if (rot) ctx.rotate(rot);
    const sp = G.pickSprite(T, R * G.PX * Math.max(sx, sy));
    const D = R / G.SPRITE_R;
    ctx.drawImage(sp, -D / 2, -D / 2, D, D);
    drawEyes(ctx, T, R, open, gx || 0, gy || 0);
    ctx.restore();
  };

  // 厚み（側面）を描く：v は顔から奥へのずれ
  function drawBand(ctx, T, x, y, R, sx, sy, vx, vy) {
    const len = Math.hypot(vx, vy);
    if (len < 0.5) return;
    const steps = G.clamp(Math.ceil(len / 3), 2, 12);
    ctx.fillStyle = G.sideGrad(ctx, T);
    for (let s = steps; s >= 1; s--) {
      const f = s / steps;
      ctx.save();
      ctx.translate(x + vx * f, y + vy * f);
      ctx.scale(R * sx, R * sy);
      ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  G.drawBand = drawBand;

  // ---------- 輪切りのねこ ----------
  class Cat {
    constructor(T, r, thick, x, y, rot) {
      this.T = T; this.r = r; this.thick = Math.min(thick, r * 1.05);
      this.kitten = r < 52;
      this.x = x; this.y = y; this.rot = rot; this.rot0 = rot;
      this.sx = 0.32; this.scale = 1; this.state = 'born'; this.t = 0;
      this.open = 0; this.openTarget = 0;
      this.gx = 0; this.gy = 0; this.tgx = 0; this.tgy = 0;
      this.blinkT = G.rand(1.5, 4); this.blink = 0;
      this.bounce = 0; this.hopY = 0; this.hopV = 0;
      this.ph = G.rand(0, TAU);
      this.tilt = 0;
      this.glint = 0;
    }
    get dispR() { return this.r * this.scale; }

    setBorn(x0, y0, x1, y1, fs, dur) {
      this.bx0 = x0; this.by0 = y0; this.bx1 = x1; this.by1 = y1; this.fs = fs;
      this.dur = dur; this.t = 0; this.state = 'born';
    }

    update(dt, time) {
      this.t += dt;
      if (this.state === 'born') {
        const u = G.clamp(this.t / this.dur, 0, 1);
        const e = G.smooth(u);
        this.x = G.lerp(this.bx0, this.bx1, e);
        const yy = G.lerp(this.by0, this.by1, e);
        this.y = yy - Math.sin(Math.PI * u) * (40 + this.r * 0.5);
        this.sx = G.lerp(0.32, 1, G.easeOut(u * 1.15));
        this.scale = G.lerp(1, this.fs, e);
        this.rot = this.rot0 + G.angDiff(this.rot0, 0) * G.easeOut(u * 1.2);
        if (u >= 1) {
          this.state = 'stand'; this.rot = 0; this.sx = 1; this.bounce = 1;
          this.x = this.bx1; this.y = this.by1;
          this.landed = true;
        }
      } else if (this.state === 'stand') {
        this.bounce *= Math.pow(0.02, dt);
        // ぴょん
        if (this.hopV !== 0 || this.hopY !== 0) {
          this.hopV += 1800 * dt; this.hopY += this.hopV * dt;
          if (this.hopY >= 0) { this.hopY = 0; this.hopV = 0; this.bounce = 0.7; }
        }
        this.tilt += ((this.tiltTarget || 0) - this.tilt) * Math.min(1, dt * 3);
      } else if (this.state === 'fly') {
        const u = G.clamp(this.t / this.dur, 0, 1);
        const e = G.smooth(u);
        this.x = G.lerp(this.fx0, this.fx1, e);
        this.y = G.lerp(this.fy0, this.fy1, e) - Math.sin(Math.PI * Math.min(1, u * 1.05)) * this.fH;
        this.scale = G.lerp(this.fs0, this.fs1, G.easeOut(u));
        this.rot = Math.sin(Math.PI * u) * this.spin;
        if (u >= 1) this.state = 'arrived';
      }
      // 目
      this.open += (this.openTarget - this.open) * Math.min(1, dt * (this.openTarget > this.open ? 9 : 3));
      if (this.openTarget > 0.5) {
        this.blinkT -= dt;
        if (this.blinkT <= 0) { this.blink = 0.16; this.blinkT = G.rand(2, 5); }
      }
      if (this.blink > 0) this.blink -= dt;
      this.gx += (this.tgx - this.gx) * Math.min(1, dt * 6);
      this.gy += (this.tgy - this.gy) * Math.min(1, dt * 6);
      if (this.glint > 0) this.glint -= dt;
    }

    eyeOpen() {
      let o = this.open;
      if (this.blink > 0) o *= Math.abs(this.blink - 0.08) / 0.08;
      return o;
    }

    poke() {
      if (this.state !== 'stand') return false;
      if (this.hopY === 0) this.hopV = -(this.kitten ? 520 : 420);
      G.audio.meow(this.kitten);
      this.openTarget = Math.max(this.openTarget, 1);
      this.tgy = -0.02;
      return true;
    }

    hit(px, py) {
      const R = this.dispR;
      const cy = this.y + this.hopY;
      return Math.hypot(px - this.x, py - cy) < R * 1.1 + 10;
    }

    draw(ctx, time, onBoard) {
      const T = this.T;
      const R = this.dispR;
      const breath = 1 + 0.012 * Math.sin(time * 2.2 + this.ph);
      const sq = this.bounce * 0.1 * Math.sin(this.t * 22);
      const sy = (1 - sq) * breath, sxx = this.sx * (1 + sq * 0.6);
      const cy = this.y + this.hopY + R * (1 - sy);
      // 影
      if (onBoard) {
        const lift = G.clamp(-this.hopY / 120, 0, 1);
        const by = this.state === 'born' ? G.lerp(this.by0 + this.r, this.by1 + this.r * this.fs, G.smooth(this.t / this.dur)) : this.y + R;
        ctx.fillStyle = 'rgba(80,45,20,' + (0.22 * (1 - lift * 0.6)).toFixed(3) + ')';
        ctx.beginPath(); ctx.ellipse(this.x + R * 0.12, by + 2, R * (0.75 - lift * 0.2) * Math.max(this.sx, 0.6), R * 0.1, 0, 0, TAU); ctx.fill();
      }
      // 厚み
      const e = this.state === 'born' ? G.easeOut(G.clamp(this.t / this.dur, 0, 1) * 1.15) : 1;
      const th = this.thick * this.scale;
      const vx = G.lerp(-th, 0.2 * th, e), vy = G.lerp(0, -0.32 * th, e);
      ctx.save();
      if (this.rot && this.state !== 'born') { ctx.translate(this.x, cy); ctx.rotate(this.rot); ctx.translate(-this.x, -cy); }
      if (this.tilt) { ctx.translate(this.x, cy + R); ctx.rotate(this.tilt); ctx.translate(-this.x, -cy - R); }
      drawBand(ctx, T, this.x, cy, R, sxx, sy, vx, vy);
      G.drawCatFace(ctx, T, this.x, cy, R, sxx, sy, this.state === 'born' ? this.rot : 0, this.eyeOpen(), this.gx, this.gy);
      ctx.restore();
      if (this.glint > 0) {
        const a = Math.sin(Math.PI * (this.glint / 0.7));
        ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'lighter';
        const s = R * 0.5 + 10;
        ctx.drawImage(G.glintSprite, this.x + R * 0.45 - s / 2, cy - R * 0.55 - s / 2, s, s);
        ctx.restore();
      }
    }
  }
  G.Cat = Cat;

  // 家族の並び方（左から右へ、太い棒の順のまま）
  G.layoutFamily = function (cats, L) {
    const n = cats.length, gap = 10;
    const avail = L.Wd - 110;
    const sum = cats.reduce((s, c) => s + 2 * c.r, 0) + gap * (n - 1);
    const fs = G.clamp(avail / sum, 0.72, 1);
    const total = cats.reduce((s, c) => s + 2 * c.r * fs, 0) + gap * (n - 1);
    const comp = total > avail ? avail / total : 1;
    let acc = 0;
    const start = L.Wd / 2 - (total * comp) / 2;
    const out = [];
    for (const c of cats) {
      const cx = start + (acc + c.r * fs) * comp;
      acc += 2 * c.r * fs + gap;
      out.push({ x: cx, y: L.formY - c.r * fs });
    }
    return { slots: out, fs };
  };

  // ---------- ガラス瓶 ----------
  class Jar {
    constructor(pos, L, spr) {
      this.pos = pos; this.posTarget = pos; this.spr = spr;
      this.place(L);
      this.bodies = [];
      this.lid = 0; this.lidTarget = 0;
      this.families = 0;
      this.area = 0;
      this.awake = 0;
      this.settle = 0;
      this.quiet = false;
      this.acc = 0;
      this.stirT = G.rand(6, 12);
    }
    place(L) {
      this.L = L;
      this.x = L.jarX0 + L.jarSlotW * (this.pos + 0.5); this.y = L.shelfLow; this.JW = L.JW; this.JH = L.JH;
      this.hw = L.JW / 2 - 9; this.floor = -8; this.top = -L.JH + 6;
    }
    get capacity() { return (this.hw * 2) * (this.floor - this.top) * 0.55; }
    get free() { return Math.max(0, this.capacity - this.area); }

    add(cat, lx, ly, vy) {
      const b = { cat, x: lx, y: ly, px: lx, py: ly - vy / 60, r: cat.jr, ang: 0, tilt: 0, fam: this.families, ph: G.rand(0, TAU) };
      this.bodies.push(b);
      this.quiet = false; this.settle = 0;
      return b;
    }

    step(dt) {
      this.pos += (this.posTarget - this.pos) * Math.min(1, dt * 2.5);
      if (Math.abs(this.posTarget - this.pos) < 0.002) this.pos = this.posTarget;
      this.x = this.L.jarX0 + this.L.jarSlotW * (this.pos + 0.5);
      this.alpha = G.clamp(1 + this.pos * 1.4, 0, 1);
      this.lid += (this.lidTarget - this.lid) * Math.min(1, dt * 6);
      if (this.awake > 0) this.awake -= dt;
      // ときどき一匹がもぞもぞ
      this.stirT -= dt;
      if (this.stirT <= 0 && this.bodies.length) {
        this.stirT = G.rand(7, 16);
        const b = G.pick(this.bodies);
        b.stir = 1.2;
      }
      for (const b of this.bodies) {
        if (b.stir > 0) b.stir -= dt;
        const c = b.cat;
        const wantOpen = this.awake > 0 ? 1 : (b.stir > 0.4 && b.stir < 1.0 ? 0.35 : 0);
        c.openTarget = wantOpen;
        c.update(dt, 0);
      }
      if (this.quiet) return;
      this.acc += Math.min(dt, 0.1);
      const h = 1 / 60;
      while (this.acc >= h) { this.acc -= h; this.sub(h); }
    }

    sub(h) {
      const B = this.bodies, g = 1500;
      let maxv = 0;
      // 家族ごとの中心（寄り添う）
      const cen = {};
      for (const b of B) { const f = cen[b.fam] || (cen[b.fam] = { x: 0, n: 0 }); f.x += b.x; f.n++; }
      for (const b of B) {
        const vx = (b.x - b.px) * 0.985, vy = (b.y - b.py) * 0.985;
        b.px = b.x; b.py = b.y;
        const f = cen[b.fam];
        const pull = (f.x / f.n - b.x) * 0.0008;
        b.x += vx + pull; b.y += vy + g * h * h;
        maxv = Math.max(maxv, Math.abs(vx) + Math.abs(vy));
      }
      for (let it = 0; it < 6; it++) {
        for (let i = 0; i < B.length; i++) {
          const a = B[i];
          for (let j = i + 1; j < B.length; j++) {
            const b = B[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            const rr = a.r + b.r;
            const d2 = dx * dx + dy * dy;
            if (d2 >= rr * rr) continue;
            const d = Math.sqrt(d2) || 0.01;
            const ov = (rr - d) / d;
            const ma = a.r * a.r, mb = b.r * b.r, mt = ma + mb;
            a.x -= dx * ov * (mb / mt); a.y -= dy * ov * (mb / mt);
            b.x += dx * ov * (ma / mt); b.y += dy * ov * (ma / mt);
          }
        }
        for (const b of B) {
          if (b.x - b.r < -this.hw) b.x = -this.hw + b.r;
          if (b.x + b.r > this.hw) b.x = this.hw - b.r;
          if (b.y + b.r > this.floor) {
            b.y = this.floor - b.r;
            b.px += (b.x - b.px) * 0.25; // 底の摩擦
          }
        }
      }
      for (const b of B) {
        b.ang += ((b.x - b.px) / b.r) * 0.5;
        b.ang *= 0.97;
        b.ang = G.clamp(b.ang, -0.6, 0.6);
      }
      if (maxv < 0.08) { this.settle += h; if (this.settle > 0.8) this.quiet = true; }
      else this.settle = 0;
    }

    hit(px, py) {
      return px > this.x - this.JW / 2 && px < this.x + this.JW / 2 && py > this.y - this.JH - 20 && py < this.y + 6;
    }
    wake() {
      if (!this.bodies.length) return false;
      if (G.audio.bgmDuckWake) G.audio.bgmDuckWake();
      this.awake = 3.4;
      for (const b of this.bodies) { b.cat.tgx = 0; b.cat.tgy = -0.02; b.cat.blinkT = G.rand(0.6, 1.6); }
      const k = this.bodies.find((b) => b.cat.kitten) || this.bodies[0];
      G.audio.meow(k.cat.kitten);
      // 少しはねる
      for (const b of this.bodies) { b.py = b.y + G.rand(1.5, 3.5); }
      this.quiet = false; this.settle = 0;
      return true;
    }

    draw(ctx, time) {
      if (this.alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = this.alpha;
      if (this.alpha < 1 || this.pos !== this.posTarget) {
        // 棚の上をすべる影
        ctx.fillStyle = 'rgba(70,40,20,0.25)';
        ctx.beginPath(); ctx.ellipse(this.x + 6, this.y - 2, this.JW * 0.55, 7, 0, 0, Math.PI * 2); ctx.fill();
      }
      const s = this.spr;
      const W = s.back.width / s.scale, H = s.back.height / s.scale;
      ctx.drawImage(s.back, this.x - s.ox, this.y - s.oy, W, H);
      for (const b of this.bodies) {
        const c = b.cat;
        const br = 1 + 0.02 * Math.sin(time * 1.7 + b.ph);
        const R = b.r * br;
        const wig = b.stir > 0 ? Math.sin(b.stir * 14) * 0.08 * Math.min(1, b.stir) : 0;
        const X = this.x + b.x, Y = this.y + b.y - (R - b.r);
        ctx.save();
        ctx.translate(X, Y); ctx.rotate(b.ang + wig); ctx.translate(-X, -Y);
        const th = c.thick * (b.r / c.r);
        drawBand(ctx, c.T, X, Y, R, 1, br, 0.2 * th, -0.32 * th);
        G.drawCatFace(ctx, c.T, X, Y, R, 1, 1, 0, c.eyeOpen(), c.gx, c.gy);
        ctx.restore();
      }
      ctx.drawImage(s.front, this.x - s.ox, this.y - s.oy, W, H);
      // ふた
      const lw = s.lid.width / s.scale, lh = s.lid.height / s.scale;
      const e = this.lid;
      ctx.save();
      ctx.translate(this.x + this.JW / 2 - 4, this.y - this.JH);
      ctx.translate(e * 26, -e * 34);
      ctx.rotate(e * 0.55);
      ctx.drawImage(s.lid, -(s.LW / 2 + 8) - (this.JW / 2 - 4), 7 - (s.LH + 14), lw, lh);
      ctx.restore();
      ctx.restore();
    }
  }
  G.Jar = Jar;
})();

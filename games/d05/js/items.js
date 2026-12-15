'use strict';
// ---- 木のボタン・フェルトかざり・ぽんぽん ----
const ITEM_R = { button: 12, star: 22, heart: 20, mitten: 22, strawberry: 20, bird: 21, acorn: 18, pompom: 19 };
const Items = {
  list: [], cacheK: 0, felt: null,
  make(type) {
    const it = {
      type, r: ITEM_R[type], spr: null, k: 0,
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ang: 0, va: 0, state: 'held',
      th: 0, om: 0, slot: -1, wob: 0,
      drawFlat(ctx, x, y, ang) { Items.drawSprite(ctx, this, x, y, ang); },
    };
    return it;
  },
  sprite(it) {
    const k = G.S * G.dpr;
    if (it.spr && it.k === k) return it.spr;
    const s = it.r * 2 + 10;
    const c = offscreen(s * k, s * k), x = c.getContext('2d');
    x.scale(k, k); x.translate(s / 2, s / 2);
    this.paint[it.type].call(this, x, it.r, it.pal);
    it.spr = c; it.k = k;
    return c;
  },
  drawSprite(ctx, it, x, y, ang) {
    const s = it.r * 2 + 10, c = this.sprite(it);
    if (!ang) { ctx.drawImage(c, x - s / 2, y - s / 2, s, s); return; }
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.drawImage(c, -s / 2, -s / 2, s, s);
    ctx.restore();
  },
  feltTex(x, r) {
    if (!this.felt) this.felt = noiseCanvas(48, 0.16, true);
    x.save();
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = x.createPattern(this.felt, 'repeat');
    x.fillRect(-r - 5, -r - 5, r * 2 + 10, r * 2 + 10);
    const g = x.createRadialGradient(-r * 0.3, -r * 0.4, 1, 0, 0, r * 1.3);
    g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(60,20,20,0.18)');
    x.fillStyle = g; x.fillRect(-r - 5, -r - 5, r * 2 + 10, r * 2 + 10);
    x.restore();
  },
  stitch(x, path, color) {
    x.save();
    x.setLineDash([2.2, 2.2]);
    x.strokeStyle = color || 'rgba(255,250,240,0.9)'; x.lineWidth = 1.1;
    path(); x.stroke();
    x.restore();
  },
  paint: {
    button(x, r) {
      const g = x.createRadialGradient(-r * 0.35, -r * 0.4, 1, 0, 0, r);
      g.addColorStop(0, '#EBC896'); g.addColorStop(0.6, '#C78F55'); g.addColorStop(1, '#94632F');
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(110,60,25,0.25)'; x.lineWidth = 0.8;
      for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(r * 0.9, r * 0.3, r * (0.5 + i * 0.28), r * (0.3 + i * 0.2), 0.4, 2.2, 4.2); x.stroke(); }
      const g2 = x.createRadialGradient(r * 0.2, r * 0.25, 1, 0, 0, r * 0.75);
      g2.addColorStop(0, '#D8A66C'); g2.addColorStop(1, '#B07A42');
      x.fillStyle = g2; x.beginPath(); x.arc(0, 0, r * 0.72, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(255,235,200,0.55)'; x.lineWidth = 1.2;
      x.beginPath(); x.arc(0, 0, r * 0.76, Math.PI * 0.1, Math.PI * 0.9); x.stroke();
      for (const [hx, hy] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
        x.fillStyle = '#4E2F15'; x.beginPath(); x.arc(hx, hy, 1.7, 0, TAU); x.fill();
        x.fillStyle = 'rgba(255,230,190,0.5)'; x.beginPath(); x.arc(hx + 0.4, hy + 0.9, 0.7, 0, TAU); x.fill();
      }
      x.fillStyle = 'rgba(255,255,255,0.35)';
      x.beginPath(); x.ellipse(-r * 0.45, -r * 0.5, r * 0.28, r * 0.12, -0.7, 0, TAU); x.fill();
    },
    star(x, r) {
      const path = (R, ri) => {
        x.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? ri : R;
          x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr + 1.5);
        }
        x.closePath();
      };
      x.lineJoin = 'round';
      x.fillStyle = '#F4C238'; x.strokeStyle = '#F4C238'; x.lineWidth = 5;
      path(r - 2, (r - 2) * 0.47); x.fill(); x.stroke();
      this.feltTex(x, r);
      this.stitch(x, () => path(r - 6, (r - 6) * 0.47), 'rgba(180,110,20,0.75)');
    },
    heart(x, r) {
      const path = (s) => {
        x.beginPath();
        x.moveTo(0, s * 0.95);
        x.bezierCurveTo(-s * 1.3, s * 0.1, -s * 0.9, -s * 1.05, 0, -s * 0.45);
        x.bezierCurveTo(s * 0.9, -s * 1.05, s * 1.3, s * 0.1, 0, s * 0.95);
        x.closePath();
      };
      x.fillStyle = '#E44E6A'; path(r); x.fill();
      this.feltTex(x, r);
      this.stitch(x, () => path(r - 4.5));
    },
    mitten(x, r) {
      const body = () => {
        x.beginPath();
        x.moveTo(-r * 0.55, r * 0.45);
        x.lineTo(-r * 0.6, -r * 0.35);
        x.quadraticCurveTo(-r * 0.55, -r * 0.95, 0, -r * 0.95);
        x.quadraticCurveTo(r * 0.6, -r * 0.95, r * 0.55, -r * 0.25);
        x.quadraticCurveTo(r * 0.95, -r * 0.35, r * 0.85, 0);
        x.quadraticCurveTo(r * 0.75, r * 0.2, r * 0.55, r * 0.2);
        x.lineTo(r * 0.55, r * 0.45);
        x.closePath();
      };
      x.fillStyle = '#3F86D3'; body(); x.fill();
      x.fillStyle = '#F2E8D6';
      x.beginPath(); x.roundRect ? x.roundRect(-r * 0.66, r * 0.4, r * 1.32, r * 0.5, 3) : x.rect(-r * 0.66, r * 0.4, r * 1.32, r * 0.5); x.fill();
      this.feltTex(x, r);
      x.strokeStyle = 'rgba(150,130,110,0.5)'; x.lineWidth = 0.8;
      for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(i * r * 0.17, r * 0.45); x.lineTo(i * r * 0.17, r * 0.85); x.stroke(); }
      x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI / 3;
        x.beginPath(); x.moveTo(Math.cos(a) * 5, -r * 0.3 + Math.sin(a) * 5); x.lineTo(-Math.cos(a) * 5, -r * 0.3 - Math.sin(a) * 5); x.stroke();
      }
    },
    strawberry(x, r) {
      const body = (s) => {
        x.beginPath();
        x.moveTo(0, s * 1.0);
        x.bezierCurveTo(-s * 0.7, s * 0.55, -s * 1.0, -s * 0.2, -s * 0.75, -s * 0.55);
        x.quadraticCurveTo(0, -s * 0.85, s * 0.75, -s * 0.55);
        x.bezierCurveTo(s * 1.0, -s * 0.2, s * 0.7, s * 0.55, 0, s * 1.0);
        x.closePath();
      };
      x.fillStyle = '#E2433F'; body(r); x.fill();
      x.fillStyle = '#5AA548';
      x.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI + i * Math.PI / 5;
        x.lineTo(Math.cos(a) * r * 0.62, -r * 0.6 + Math.sin(a) * r * 0.28 + r * 0.05);
        x.lineTo(Math.cos(a + 0.3) * r * 0.2, -r * 0.62 + Math.sin(a + 0.3) * r * 0.1);
      }
      x.fill();
      x.fillRect(-1.2, -r * 0.95, 2.4, r * 0.35);
      this.feltTex(x, r);
      x.fillStyle = '#F7D774';
      for (const [sx, sy] of [[-6, -2], [3, -4], [9, 1], [-3, 5], [5, 7], [-8, 6], [0, 12], [-1, 0]]) {
        x.beginPath(); x.ellipse(sx * r / 20, sy * r / 20, 1, 1.6, 0.3, 0, TAU); x.fill();
      }
    },
    bird(x, r) {
      x.fillStyle = '#7CC3E3';
      x.beginPath(); x.ellipse(0, 2, r * 0.9, r * 0.68, 0, 0, TAU); x.fill();
      x.beginPath(); x.moveTo(r * 0.6, 0); x.lineTo(r * 1.08, -r * 0.35); x.lineTo(r * 1.0, r * 0.15); x.fill();
      x.fillStyle = '#4C9CC4';
      x.beginPath(); x.ellipse(r * 0.05, r * 0.1, r * 0.45, r * 0.28, 0.35, 0, TAU); x.fill();
      x.fillStyle = '#F7D9C0';
      x.beginPath(); x.ellipse(-r * 0.4, r * 0.3, r * 0.35, r * 0.28, 0, 0, TAU); x.fill();
      this.feltTex(x, r);
      x.fillStyle = '#F19A35';
      x.beginPath(); x.moveTo(-r * 0.86, -r * 0.12); x.lineTo(-r * 1.15, 0); x.lineTo(-r * 0.86, r * 0.1); x.fill();
      x.fillStyle = '#1E1A1A'; x.beginPath(); x.arc(-r * 0.5, -r * 0.18, 2.2, 0, TAU); x.fill();
      x.fillStyle = '#FFFFFF'; x.beginPath(); x.arc(-r * 0.56, -r * 0.24, 0.8, 0, TAU); x.fill();
    },
    acorn(x, r) {
      x.fillStyle = '#B5753A';
      x.beginPath(); x.ellipse(0, r * 0.2, r * 0.62, r * 0.75, 0, 0, TAU); x.fill();
      x.fillStyle = '#7B5230';
      x.beginPath(); x.ellipse(0, -r * 0.3, r * 0.78, r * 0.42, 0, Math.PI, 0); x.lineTo(r * 0.78, -r * 0.22);
      x.quadraticCurveTo(0, -r * 0.05, -r * 0.78, -r * 0.22); x.fill();
      x.fillRect(-1.5, -r * 0.95, 3, r * 0.3);
      this.feltTex(x, r);
      x.strokeStyle = 'rgba(240,210,170,0.6)'; x.lineWidth = 0.8;
      for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(i * 4, -r * 0.6); x.lineTo(i * 4 + 3, -r * 0.2); x.stroke(); }
      x.fillStyle = 'rgba(255,240,220,0.4)';
      x.beginPath(); x.ellipse(-r * 0.25, r * 0.2, r * 0.12, r * 0.3, 0.2, 0, TAU); x.fill();
    },
    pompom(x, r, pal) {
      const cols = (pal || [yarnIndex(CREAM)]).map((i) => YC[i]);
      x.fillStyle = cols[0].dark; x.beginPath(); x.arc(0, 0, r * 0.8, 0, TAU); x.fill();
      x.lineCap = 'round';
      for (let i = 0; i < 260; i++) {
        const a = rand(TAU), d = Math.sqrt(rand()) * r * 0.75;
        const col = cols[(rand(cols.length)) | 0];
        const px = Math.cos(a) * d, py = Math.sin(a) * d;
        x.strokeStyle = i < 130 ? col.dark : (rand() < 0.5 ? col.base : col.light);
        x.lineWidth = 1.6;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * rand(3, 6), py + Math.sin(a) * rand(3, 6)); x.stroke();
      }
    },
  },

  // ---- うごき ----
  launch(it, x, y, cx, cy) {
    let dx = x - cx, dy = y - cy;
    const l = Math.hypot(dx, dy) || 1;
    dx = dx / l + rand(-0.4, 0.4); dy = dy / l * 0.6 + rand(0.2, 0.7);
    const sp = it.type === 'button' ? rand(170, 240) : rand(120, 170);
    it.x = x; it.y = y; it.z = 2; it.vx = dx * sp; it.vy = dy * sp; it.vz = rand(180, 240);
    it.va = (it.type === 'button' ? 1 : 0.35) * (dx > 0 ? 1 : -1);
    it.state = 'roll'; it.age = 0;
    this.list.push(it);
    if (it.type === 'button' || it.type === 'acorn') Snd.roll(8); else Snd.thump(it.type === 'pompom' ? 150 : 200);
  },
  update(dt) {
    for (const it of this.list) {
      it.age = (it.age || 0) + dt;
      if (it.state === 'roll') {
        it.x += it.vx * dt; it.y += it.vy * dt;
        it.z += it.vz * dt; it.vz -= 950 * dt;
        if (it.z <= 0) {
          it.z = 0;
          if (it.vz < -60) { it.vz = -it.vz * 0.36; if (it.type !== 'button') Snd.thump(240); }
          else it.vz = 0;
        }
        const fr = it.z > 0 ? 0.3 : (it.type === 'button' ? 1.6 : 3.2);
        const f = Math.max(0, 1 - fr * dt);
        it.vx *= f; it.vy *= f;
        const sp = Math.hypot(it.vx, it.vy);
        it.ang += it.va * sp / it.r * dt;
        if (it.x < 90 || it.x > 1104) { it.vx = -it.vx * 0.6; it.x = clamp(it.x, 90, 1104); }
        if (it.y < 306 || it.y > 800) { it.vy = -it.vy * 0.6; it.y = clamp(it.y, 306, 800); }
        if (sp < 6 && it.z === 0 && it.vz === 0) it.state = 'rest';
      } else if (it.state === 'hop') {
        it.ht += dt / 0.75;
        const u = Math.min(1, it.ht), e = easeInOut(u);
        const [tx, ty] = Base.slotPos(it.slot);
        it.x = lerp(it.hx, tx, e); it.y = lerp(it.hy, ty + it.r + 8, e);
        it.z = Math.sin(u * Math.PI) * 120;
        it.ang = lerp(it.hang, 0, e) + Math.sin(u * Math.PI) * 1.2 * it.va;
        if (u >= 1) { it.state = 'hang'; it.th = 0.35 * (rand() < 0.5 ? 1 : -1); it.om = 0; Snd.thump(320); }
      } else if (it.state === 'hang') {
        const breeze = Math.sin(G.t * 0.8 + it.slot * 1.3) * 0.25;
        it.om += (-14 * it.th - 1.1 * it.om + breeze) * dt;
        it.th += it.om * dt;
      }
      if (it.wob > 0) it.wob = Math.max(0, it.wob - dt * 1.5);
    }
  },
  hopTo(it, slot) {
    it.state = 'hop'; it.ht = 0; it.slot = slot;
    it.hx = it.x; it.hy = it.y; it.hang = it.ang % TAU;
  },
  draw(ctx) {
    const sorted = this.list.slice().sort((a, b) => a.y - b.y);
    for (const it of sorted) {
      if (it.state === 'hang') {
        const [sx, sy] = Base.slotPos(it.slot);
        const L = it.r + 8;
        const ix = sx + Math.sin(it.th) * L, iy = sy + Math.cos(it.th) * L;
        ctx.strokeStyle = 'rgba(120,80,60,0.8)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.sin(it.th) * 8, sy + Math.cos(it.th) * 8); ctx.stroke();
        ctx.fillStyle = 'rgba(60,25,20,0.18)';
        ctx.beginPath(); ctx.ellipse(ix + 3, iy + 6, it.r * 0.8, it.r * 0.5, 0, 0, TAU); ctx.fill();
        this.drawSprite(ctx, it, ix, iy, -it.th);
        continue;
      }
      const lift = it.z;
      const sh = clamp(1 - lift / 200, 0.4, 1);
      ctx.fillStyle = `rgba(60,25,15,${(0.26 * sh).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(it.x + 2, it.y + it.r * 0.45, it.r * 0.95 * sh, it.r * 0.42 * sh, 0, 0, TAU); ctx.fill();
      const wob = it.wob ? Math.sin(it.wob * 30) * it.wob * 0.4 : 0;
      this.drawSprite(ctx, it, it.x, it.y - lift, it.ang + wob);
    }
  },
  hitTest(x, y) {
    for (const it of this.list) {
      let ix = it.x, iy = it.y - it.z;
      if (it.state === 'hang') {
        const [sx, sy] = Base.slotPos(it.slot); const L = it.r + 8;
        ix = sx + Math.sin(it.th) * L; iy = sy + Math.cos(it.th) * L;
      }
      if (dist(x, y, ix, iy) < it.r + 16) return it;
    }
    return null;
  },
  poke(it, x) {
    if (it.state === 'hang') { it.om += (x < it.x ? 1 : -1) * 3.5; }
    else if (it.state === 'rest') { it.vz = 150; it.z = 1; it.state = 'roll'; it.vx = rand(-40, 40); it.vy = rand(-20, 20); }
    it.wob = 1;
    if (it.type === 'button' || it.type === 'acorn') Snd.roll(3); else Snd.thump(260);
  },
};

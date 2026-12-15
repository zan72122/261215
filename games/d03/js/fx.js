'use strict';
// 打ち粉（指や棒のあとが残る）、飴のかけら、湯気、まいている粉
(function () {
  const G = window.G;
  const F = G.fx = {};
  const PS = 0.5; // 粉の層の解像度（設計単位あたり）

  F.initPowder = function (L) {
    const w = Math.ceil(L.Wd * PS), h = Math.ceil((L.Hd - L.boardTop) * PS);
    const old = F.powder;
    const c = G.makeCanvas(w, h);
    const x = c.getContext('2d');
    if (old) {
      x.drawImage(old, 0, 0, w, h);
    } else {
      const rnd = G.rng(321);
      // うっすら広がる粉
      for (let i = 0; i < 70; i++) {
        const px = w * (0.1 + 0.8 * rnd()), py = h * (0.1 + 0.6 * rnd());
        const s = 30 + rnd() * 60;
        x.globalAlpha = 0.07 + rnd() * 0.06;
        x.drawImage(G.blobSprite, px - s, py - s * 0.5, s * 2, s);
      }
      x.globalAlpha = 1;
      for (let i = 0; i < 9000; i++) {
        const px = w * (0.05 + 0.9 * rnd()), py = h * Math.pow(rnd(), 1.3) * 0.85;
        x.fillStyle = 'rgba(255,255,255,' + (0.12 + rnd() * 0.4).toFixed(2) + ')';
        const s = 0.4 + rnd() * 0.9;
        x.fillRect(px, py, s, s);
      }
    }
    F.powder = c; F.px = x; F.L = L;
  };

  const toP = (L, x, y) => [x * PS, (y - L.boardTop) * PS];

  // 棒が粉の上を転がったあと：粉がよけて、両側にすじが残る
  F.powderRoll = function (L, x, y, rx) {
    const p = F.px;
    const [px, py] = toP(L, x, y);
    const prx = rx * PS;
    p.save();
    p.globalCompositeOperation = 'destination-out';
    p.globalAlpha = 0.16;
    p.beginPath(); p.ellipse(px, py, prx, 3.2, 0, 0, Math.PI * 2); p.fill();
    p.restore();
    for (let i = 0; i < 5; i++) {
      const ox = px + G.rand(-prx, prx);
      const side = Math.random() < 0.5 ? -1 : 1;
      p.fillStyle = 'rgba(255,255,255,' + G.rand(0.12, 0.3).toFixed(2) + ')';
      const s = G.rand(0.6, 1.4);
      p.fillRect(ox, py + side * G.rand(3.2, 7), s, s);
    }
  };

  // 指でなぞったあと
  F.powderLine = function (L, x0, y0, x1, y1) {
    const p = F.px;
    const [a, b] = toP(L, x0, y0), [c, d] = toP(L, x1, y1);
    p.save();
    p.lineCap = 'round';
    p.strokeStyle = 'rgba(255,255,255,0.12)'; p.lineWidth = 11;
    p.beginPath(); p.moveTo(a, b); p.lineTo(c, d); p.stroke();
    p.globalCompositeOperation = 'destination-out';
    p.strokeStyle = 'rgba(0,0,0,0.55)'; p.lineWidth = 6;
    p.beginPath(); p.moveTo(a, b); p.lineTo(c, d); p.stroke();
    p.restore();
  };

  F.powderAdd = function (L, x, y, s) {
    const p = F.px;
    const [px, py] = toP(L, x, y);
    p.fillStyle = 'rgba(255,255,255,' + G.rand(0.25, 0.6).toFixed(2) + ')';
    p.fillRect(px, py, s, s);
  };
  F.powderPuff = function (L, x, y, r) {
    const p = F.px;
    const [px, py] = toP(L, x, y);
    p.globalAlpha = 0.05;
    p.drawImage(G.blobSprite, px - r * PS, py - r * PS * 0.45, r * 2 * PS, r * PS * 0.9);
    p.globalAlpha = 1;
  };

  F.drawPowder = function (ctx, L) {
    ctx.drawImage(F.powder, 0, L.boardTop, L.Wd, L.Hd - L.boardTop);
  };

  // ---------- 飴のかけら ----------
  const crumbs = [];
  F.crumbs = crumbs;
  F.spawnCrumbs = function (x, y, T, n, groundY) {
    for (let i = 0; i < n; i++) {
      crumbs.push({
        x: x + G.rand(-6, 6), y: y + G.rand(-10, 10), vx: G.rand(-140, 160), vy: G.rand(-260, -80),
        g: groundY + G.rand(-14, 40), s: G.rand(2.2, 4.6), rot: G.rand(0, 6), vr: G.rand(-10, 10),
        col: Math.random() < 0.6 ? T.skin : T.bg, land: false, age: 0,
      });
    }
    while (crumbs.length > 160) crumbs.shift();
  };

  // ---------- 湯気 ----------
  const steam = [];
  F.steam = steam;
  F.emitSteam = function (x, y, a) {
    steam.push({ x, y, vx: G.rand(-6, 6), vy: G.rand(-34, -22), life: 0, max: G.rand(1.8, 2.8), s: G.rand(14, 24), a, ph: G.rand(0, 6) });
  };

  // ---------- まいた粉 ----------
  const dust = [];
  F.sprinkleAt = function (x, y, L) {
    dust.push({ x: x + G.rand(-8, 8), y, vx: G.rand(-20, 20), vy: G.rand(20, 80), land: G.rand(L.boardTop + 50, L.Hd - 30), s: G.rand(1, 2.2) });
  };

  F.update = function (dt, L) {
    for (const c of crumbs) {
      if (c.land) { c.age += dt; continue; }
      c.vy += 1300 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      if (c.y >= c.g) { c.y = c.g; c.land = true; c.vx = 0; c.vy = 0; }
    }
    for (let i = steam.length - 1; i >= 0; i--) {
      const s = steam[i];
      s.life += dt;
      s.x += (s.vx + Math.sin(s.life * 2 + s.ph) * 8 + G.scene.wind * 20) * dt; s.y += s.vy * dt; s.s += 12 * dt;
      if (s.life > s.max) steam.splice(i, 1);
    }
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i];
      d.vy += 300 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.y >= d.land) {
        F.powderAdd(L, d.x, d.y, d.s);
        if (Math.random() < 0.1) F.powderPuff(L, d.x, d.y, 10);
        dust.splice(i, 1);
      }
    }
  };

  F.drawCrumbs = function (ctx) {
    for (let i = crumbs.length - 1; i >= 0; i--) if (crumbs[i].age > 150) crumbs.splice(i, 1);
    for (const c of crumbs) {
      ctx.save();
      if (c.age > 90) ctx.globalAlpha = Math.max(0, 1 - (c.age - 90) / 60);
      ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.fillStyle = G.rgb(G.darken(c.col, 0.05));
      ctx.beginPath();
      ctx.moveTo(-c.s, -c.s * 0.4); ctx.lineTo(c.s * 0.3, -c.s * 0.7); ctx.lineTo(c.s, c.s * 0.2); ctx.lineTo(-c.s * 0.2, c.s * 0.6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(-c.s * 0.5, -c.s * 0.4, c.s * 0.5, c.s * 0.25);
      ctx.restore();
    }
  };

  F.drawAir = function (ctx) {
    for (const s of steam) {
      const k = s.life / s.max;
      const a = s.a * Math.sin(Math.PI * k) * 0.22;
      if (a <= 0.003) continue;
      ctx.globalAlpha = a;
      ctx.drawImage(G.blobSprite, s.x - s.s, s.y - s.s, s.s * 2, s.s * 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const d of dust) ctx.fillRect(d.x, d.y, d.s, d.s);
  };
})();

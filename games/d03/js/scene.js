'use strict';
// 店の背景（菓子屋横丁の飴屋の店先）：起動時と画面サイズ変更時に一度だけ描く。のれん・光・ほこりは毎フレーム
(function () {
  const G = window.G;
  const S = G.scene = {};

  // ---------- 配置 ----------
  G.computeLayout = function (Wd, Hd) {
    const L = { Wd, Hd };
    L.boardTop = Hd - 436;
    L.rodBase = L.boardTop + 186;
    L.formY = L.boardTop + 330;
    L.beamH = 36;
    L.openR = Math.round(G.clamp(Wd * 0.27, 200, 340));
    L.shelfLow = L.boardTop - 36;
    L.shelfUp = L.boardTop - 246;
    const x0 = L.openR + 28, x1 = Wd - 14, n = 4;
    const slot = (x1 - x0) / n;
    L.JW = Math.round(Math.min(152, slot - 26));
    L.JH = Math.round(Math.min(L.JW * 1.12, L.shelfLow - L.shelfUp - 46));
    L.jarX0 = x0; L.jarSlotW = slot;
    L.jarSlots = [];
    for (let i = 0; i < n; i++) L.jarSlots.push({ x: x0 + slot * (i + 0.5), y: L.shelfLow });
    L.bulbs = [L.openR + (Wd - L.openR) * 0.3, L.openR + (Wd - L.openR) * 0.78];
    return L;
  };

  // ---------- 木目 ----------
  function wood(ctx, x0, y0, w, h, base, o) {
    o = o || {};
    const rnd = G.rng(o.seed || 7);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
    ctx.fillStyle = G.rgb(base); ctx.fillRect(x0, y0, w, h);
    const vertical = !!o.vertical;
    const plank = o.plank || 1e9;
    const along = vertical ? h : w, across = vertical ? w : h;
    for (let p = 0; p < across; p += plank) {
      const pw = Math.min(plank, across - p);
      const tint = (rnd() - 0.5) * (o.tint || 0.1);
      ctx.fillStyle = tint > 0 ? G.rgb([255, 255, 255], tint) : G.rgb([60, 30, 10], -tint);
      if (vertical) ctx.fillRect(x0 + p, y0, pw, h); else ctx.fillRect(x0, y0 + p, w, pw);
      // 木目の線
      const nLines = Math.max(2, Math.floor(pw / (o.grainGap || 5)));
      for (let i = 0; i < nLines; i++) {
        const c = p + rnd() * pw;
        const amp = 1 + rnd() * (o.wave || 3);
        const ph = rnd() * 10, fr = 0.004 + rnd() * 0.01;
        const dark = rnd() < 0.75;
        ctx.strokeStyle = dark ? G.rgb(G.darken(base, 0.35), 0.05 + rnd() * (o.grain || 0.1))
          : G.rgb(G.lighten(base, 0.4), 0.05 + rnd() * 0.08);
        ctx.lineWidth = 0.6 + rnd() * 1.4;
        ctx.beginPath();
        for (let s = 0; s <= along; s += 24) {
          const off = Math.sin(s * fr + ph) * amp + Math.sin(s * fr * 3.1 + ph * 2) * amp * 0.3;
          if (vertical) { const X = x0 + c + off, Y = y0 + s; if (s === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); }
          else { const X = x0 + s, Y = y0 + c + off; if (s === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); }
        }
        ctx.stroke();
      }
      // 節
      if (o.knots && rnd() < o.knots) {
        const kx = vertical ? x0 + p + pw * (0.3 + rnd() * 0.4) : x0 + rnd() * w;
        const ky = vertical ? y0 + rnd() * h : y0 + p + pw * (0.3 + rnd() * 0.4);
        for (let r = 1; r < 4; r++) {
          ctx.strokeStyle = G.rgb(G.darken(base, 0.4), 0.15 / r);
          ctx.lineWidth = 1;
          ctx.beginPath();
          if (vertical) ctx.ellipse(kx, ky, 2 + r * 2, 6 + r * 5, 0, 0, Math.PI * 2);
          else ctx.ellipse(kx, ky, 6 + r * 5, 2 + r * 2, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // 板の継ぎ目
      if (plank < 1e8 && p > 0) {
        ctx.fillStyle = G.rgb(G.darken(base, 0.45), 0.55);
        if (vertical) ctx.fillRect(x0 + p - 1, y0, 1.6, h); else ctx.fillRect(x0, y0 + p - 1, w, 1.6);
        ctx.fillStyle = G.rgb(G.lighten(base, 0.35), 0.35);
        if (vertical) ctx.fillRect(x0 + p + 0.8, y0, 1, h); else ctx.fillRect(x0, y0 + p + 0.8, w, 1);
      }
    }
    ctx.restore();
  }
  S.wood = wood;

  // ---------- 外（通りの向かいの店） ----------
  function drawOpening(x, L) {
    const x0 = 0, x1 = L.openR, y0 = L.beamH, y1 = L.boardTop;
    const h = y1 - y0;
    x.save();
    x.beginPath(); x.rect(x0, y0, x1 - x0, h); x.clip();
    // 空
    let g = x.createLinearGradient(0, y0, 0, y0 + h * 0.3);
    g.addColorStop(0, '#a9d4f5'); g.addColorStop(1, '#e8f3fb');
    x.fillStyle = g; x.fillRect(x0, y0, x1, h);
    const roofY = y0 + h * 0.08, roofB = y0 + h * 0.2, groundY = y1 - h * 0.17;
    // 向かいの店の壁（格子）
    wood(x, x0, roofB, x1, groundY - roofB, [112, 76, 48], { vertical: true, plank: 1e9, seed: 31, grain: 0.15 });
    // 格子
    for (let gx = x0 + 6; gx < x1; gx += 10) {
      g = x.createLinearGradient(gx, 0, gx + 5, 0);
      g.addColorStop(0, '#c18b58'); g.addColorStop(0.5, '#d9a571'); g.addColorStop(1, '#9a6a40');
      x.fillStyle = g; x.fillRect(gx, roofB + h * 0.12, 5, groundY - roofB - h * 0.14);
    }
    x.fillStyle = '#7a5032';
    x.fillRect(x0, roofB + h * 0.1, x1, 7);
    x.fillRect(x0, groundY - h * 0.04, x1, 8);
    x.fillStyle = 'rgba(255,230,190,0.25)';
    x.fillRect(x0, roofB + h * 0.1, x1, 2);
    // 向かいの店の白いのれん（柄だけ、文字なし）
    const nx = x1 * 0.18, nw = x1 * 0.42;
    for (let i = 0; i < 3; i++) {
      const px = nx + i * (nw / 3);
      g = x.createLinearGradient(0, roofB + 4, 0, roofB + h * 0.24);
      g.addColorStop(0, '#f6f1e6'); g.addColorStop(1, '#e6ddca');
      x.fillStyle = g;
      x.fillRect(px + 1, roofB + 4, nw / 3 - 3, h * 0.22);
    }
    x.strokeStyle = '#c0533e'; x.lineWidth = 5;
    x.beginPath(); x.arc(nx + nw / 2, roofB + 4 + h * 0.11, h * 0.055, 0, Math.PI * 2); x.stroke();
    // 屋根（瓦）
    g = x.createLinearGradient(0, roofY, 0, roofB);
    g.addColorStop(0, '#6f7682'); g.addColorStop(1, '#4b515c');
    x.fillStyle = g; x.fillRect(x0, roofY, x1, roofB - roofY);
    for (let ry = roofY + 4; ry < roofB - 4; ry += 9) {
      for (let rx = x0 - 6 + ((ry / 9) % 2) * 7; rx < x1 + 10; rx += 14) {
        x.fillStyle = 'rgba(160,170,185,0.35)';
        x.beginPath(); x.arc(rx, ry, 7, Math.PI, 0); x.fill();
        x.fillStyle = 'rgba(30,32,40,0.25)';
        x.fillRect(rx - 7, ry, 14, 1.5);
      }
    }
    x.fillStyle = '#3c414b'; x.fillRect(x0, roofB - 5, x1, 6);
    g = x.createLinearGradient(0, roofB, 0, roofB + 30);
    g.addColorStop(0, 'rgba(20,15,10,0.45)'); g.addColorStop(1, 'rgba(20,15,10,0)');
    x.fillStyle = g; x.fillRect(x0, roofB, x1, 30);
    // 石畳
    g = x.createLinearGradient(0, groundY, 0, y1);
    g.addColorStop(0, '#cbc5b9'); g.addColorStop(1, '#e2ddd2');
    x.fillStyle = g; x.fillRect(x0, groundY, x1, y1 - groundY);
    const rnd = G.rng(99);
    let rowY = groundY, rowH = 7;
    while (rowY < y1) {
      let sx = x0 - rnd() * 30;
      while (sx < x1) {
        const sw = rowH * (2.2 + rnd() * 1.6);
        const c = 186 + rnd() * 30;
        x.fillStyle = G.rgb([c + 6, c + 2, c - 6]);
        x.fillRect(sx + 1.2, rowY + 1.2, sw - 2.4, rowH - 2.4);
        x.fillStyle = 'rgba(255,255,255,0.25)';
        x.fillRect(sx + 1.2, rowY + 1.2, sw - 2.4, 1);
        sx += sw;
      }
      rowY += rowH; rowH *= 1.25;
    }
    // 日ざし
    g = x.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, 'rgba(255,250,230,0.22)'); g.addColorStop(1, 'rgba(255,250,230,0.08)');
    x.fillStyle = g; x.fillRect(x0, y0, x1, h);
    x.restore();

    // 柱・鴨居・竿
    wood(x, x1 - 16, y0, 24, h, [120, 80, 50], { vertical: true, seed: 5, grain: 0.2 });
    x.fillStyle = 'rgba(255,230,200,0.25)'; x.fillRect(x1 - 16, y0, 2, h);
    x.fillStyle = 'rgba(40,20,10,0.3)'; x.fillRect(x1 + 6, y0, 2, h);
    wood(x, 0, y0, 10, h, [120, 80, 50], { vertical: true, seed: 6 });
    wood(x, 0, y0, x1 + 8, 16, [110, 74, 46], { seed: 8 });
    x.fillStyle = 'rgba(30,15,5,0.35)'; x.fillRect(0, y0 + 16, x1 + 8, 2);
  }

  // ---------- 棚の飴（本物の飴の瓶：飴玉・べっこう飴・はっか飴・金平糖・黒飴・ねじり棒） ----------
  const CANDY_SETS = [
    { kind: 'balls', cols: [[230, 60, 70], [250, 180, 40], [80, 170, 90], [240, 130, 170], [90, 150, 230], [250, 240, 230]], lid: '#d33c3e' },
    { kind: 'amber', cols: [[222, 150, 40], [236, 172, 60], [210, 130, 30]], lid: '#3f8f5a' },
    { kind: 'mint', cols: [[250, 252, 255]], lid: '#2f6fb3' },
    { kind: 'konpeito', cols: [[255, 200, 210], [255, 240, 170], [200, 230, 255], [210, 245, 210], [255, 255, 255]], lid: '#c9a13a' },
    { kind: 'dark', cols: [[70, 36, 24], [90, 48, 30]], lid: '#d33c3e' },
    { kind: 'sticks', cols: [[240, 90, 100], [250, 250, 245]], lid: null },
    { kind: 'balls', cols: [[250, 200, 60], [240, 120, 60], [250, 235, 190]], lid: '#3f8f5a' },
  ];

  function smallJar(x, cx, by, w, h, set, seed) {
    const rnd = G.rng(seed);
    // 影
    x.fillStyle = 'rgba(70,40,20,0.22)';
    x.beginPath(); x.ellipse(cx + 4, by, w * 0.52, 5, 0, 0, Math.PI * 2); x.fill();
    const body = () => { x.beginPath(); G.roundRect(x, cx - w / 2, by - h, w, h, 10); };
    body(); x.fillStyle = 'rgba(200,230,230,0.25)'; x.fill();
    x.save(); body(); x.clip();
    const top = by - h * (set.kind === 'sticks' ? 0.62 : 0.78);
    if (set.kind === 'sticks') {
      x.restore(); x.save();
      x.beginPath(); x.rect(cx - w / 2 - 20, by - h - 60, w + 40, h + 60 - 4); x.clip();
      for (let i = 0; i < 7; i++) {
        const sx = cx - w * 0.32 + (i / 6) * w * 0.64 + (rnd() - 0.5) * 4;
        const ang = (rnd() - 0.5) * 0.25;
        x.save(); x.translate(sx, by - 6); x.rotate(ang);
        x.fillStyle = G.rgb(set.cols[1]); x.fillRect(-4, -h - 26, 8, h + 20);
        x.fillStyle = G.rgb(set.cols[0]);
        for (let s = -h - 26; s < -6; s += 9) { x.beginPath(); x.moveTo(-4, s); x.lineTo(4, s - 5); x.lineTo(4, s - 1); x.lineTo(-4, s + 4); x.fill(); }
        x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(-3, -h - 26, 2, h + 20);
        x.restore();
      }
    } else {
      const rr = set.kind === 'konpeito' ? 4 : set.kind === 'amber' ? 8 : 7;
      for (let yy = by - rr; yy > top; yy -= rr * 1.6) {
        for (let xx = cx - w / 2 + rr; xx < cx + w / 2; xx += rr * 1.8) {
          const px = xx + (rnd() - 0.5) * rr * 0.8, py = yy + (rnd() - 0.5) * rr * 0.6;
          const col = set.cols[Math.floor(rnd() * set.cols.length)];
          if (set.kind === 'amber') {
            const g = x.createRadialGradient(px - 2, py - 2, 1, px, py, rr);
            g.addColorStop(0, G.rgb(G.lighten(col, 0.5))); g.addColorStop(1, G.rgb(col, 0.9));
            x.fillStyle = g; x.beginPath(); x.ellipse(px, py, rr * 1.1, rr * 0.85, rnd(), 0, Math.PI * 2); x.fill();
          } else {
            x.fillStyle = G.rgb(G.darken(col, 0.12));
            x.beginPath(); x.arc(px, py, rr, 0, Math.PI * 2); x.fill();
            if (set.kind === 'mint') {
              x.strokeStyle = 'rgba(90,150,220,0.8)'; x.lineWidth = 1.6;
              for (let k = -1; k <= 1; k++) { x.beginPath(); x.arc(px, py, rr * 0.7, k + rnd(), k + 0.8 + rnd()); x.stroke(); }
            }
            if (set.kind === 'konpeito') {
              x.fillStyle = G.rgb(G.lighten(col, 0.3));
              for (let k = 0; k < 5; k++) { const a = k * 1.25 + rnd(); x.beginPath(); x.arc(px + Math.cos(a) * rr, py + Math.sin(a) * rr, 1.4, 0, Math.PI * 2); x.fill(); }
            }
            x.fillStyle = 'rgba(255,255,255,0.55)';
            x.beginPath(); x.arc(px - rr * 0.35, py - rr * 0.35, rr * 0.3, 0, Math.PI * 2); x.fill();
          }
        }
      }
    }
    x.restore();
    // ガラスの光
    body(); x.strokeStyle = 'rgba(110,150,150,0.5)'; x.lineWidth = 1.5; x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.4)';
    x.fillRect(cx - w * 0.36, by - h + 10, w * 0.08, h - 22);
    x.fillStyle = 'rgba(255,255,255,0.2)';
    x.fillRect(cx + w * 0.28, by - h + 14, w * 0.04, h - 30);
    if (set.lid) {
      x.fillStyle = set.lid;
      x.beginPath(); G.roundRect(x, cx - w / 2 - 1, by - h - 12, w + 2, 15, 4); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(cx - w / 2 + 4, by - h - 10, w - 8, 3);
      x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(cx - w / 2, by - h + 1, w, 2);
    }
  }

  function shelfPlank(x, x0, x1, y, seed) {
    // 上の面
    x.fillStyle = '#e6c08e'; x.fillRect(x0, y - 7, x1 - x0, 7);
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(x0, y - 7, x1 - x0, 1.5);
    // 前の面
    wood(x, x0, y, x1 - x0, 15, [182, 128, 80], { seed, grain: 0.18 });
    x.fillStyle = 'rgba(255,235,200,0.4)'; x.fillRect(x0, y, x1 - x0, 1.5);
    // 下の影
    const g = x.createLinearGradient(0, y + 15, 0, y + 42);
    g.addColorStop(0, 'rgba(70,40,15,0.32)'); g.addColorStop(1, 'rgba(70,40,15,0)');
    x.fillStyle = g; x.fillRect(x0, y + 15, x1 - x0, 27);
  }

  // 日だまりの形（境目をぼかすため、少しずつずらして重ねる）
  function sunPoly(x, L, sh, layers, alpha) {
    for (let i = 0; i < layers; i++) {
      const o = (i - layers / 2) * 9;
      x.fillStyle = 'rgba(255,244,210,' + (alpha / layers).toFixed(4) + ')';
      x.beginPath();
      x.moveTo(-20, L.boardTop); x.lineTo(L.openR + 30 + o + sh, L.boardTop);
      x.lineTo(L.openR + 330 + o * 2.2 + sh * 2, L.Hd); x.lineTo(-20, L.Hd); x.closePath(); x.fill();
    }
  }

  function drawBoard(x, L) {
    const y0 = L.boardTop, H = L.Hd;
    // 台（作業台の天板。少し濃い木）
    wood(x, 0, y0, L.Wd, H - y0, [178, 128, 84], { plank: 1e9, seed: 43, grain: 0.18, wave: 3, grainGap: 6 });
    // のし板（明るい板）。手前ほど広く見える
    const top = y0 + 12, bot = H - 30;
    const xl0 = 44, xr0 = L.Wd - 44, xl1 = 16, xr1 = L.Wd - 16;
    // 台に落ちる板の影
    x.fillStyle = 'rgba(70,40,15,0.3)';
    x.beginPath(); x.moveTo(xl0 - 4, top + 4); x.lineTo(xr0 + 8, top + 4); x.lineTo(xr1 + 10, bot + 24); x.lineTo(xl1 - 6, bot + 24); x.closePath(); x.fill();
    x.save();
    x.beginPath(); x.moveTo(xl0, top); x.lineTo(xr0, top); x.lineTo(xr1, bot); x.lineTo(xl1, bot); x.closePath(); x.clip();
    wood(x, 0, top, L.Wd, bot - top, [232, 202, 156], { plank: 1e9, seed: 41, grain: 0.2, wave: 5, tint: 0.05, grainGap: 3.5, knots: 0.6 });
    // 長年使った板のつや・くすみ
    let g = x.createRadialGradient(L.Wd * 0.5, (top + bot) / 2, 50, L.Wd * 0.5, (top + bot) / 2, L.Wd * 0.6);
    g.addColorStop(0, 'rgba(255,250,235,0.12)'); g.addColorStop(1, 'rgba(120,80,40,0.12)');
    x.fillStyle = g; x.fillRect(0, top, L.Wd, bot - top);
    x.restore();
    // 板の奥の角の光
    x.strokeStyle = 'rgba(255,248,230,0.8)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(xl0, top + 0.5); x.lineTo(xr0, top + 0.5); x.stroke();
    // 板の手前の厚み（木口）
    g = x.createLinearGradient(0, bot, 0, bot + 16);
    g.addColorStop(0, '#d9b583'); g.addColorStop(1, '#b8915f');
    x.fillStyle = g;
    x.beginPath(); x.moveTo(xl1, bot); x.lineTo(xr1, bot); x.lineTo(xr1, bot + 16); x.lineTo(xl1, bot + 16); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,245,225,0.7)'; x.fillRect(xl1, bot, xr1 - xl1, 1.5);
    const rnd = G.rng(17);
    x.strokeStyle = 'rgba(120,80,40,0.18)'; x.lineWidth = 1;
    for (let i = 0; i < 40; i++) { const yy = bot + 3 + rnd() * 11; x.beginPath(); x.moveTo(xl1, yy); x.lineTo(xr1, yy + (rnd() - 0.5) * 2); x.stroke(); }
    // 板の横の厚み
    x.fillStyle = '#c49c6a';
    x.beginPath(); x.moveTo(xl0, top); x.lineTo(xl1, bot); x.lineTo(xl1, bot + 16); x.lineTo(xl1 - 4, bot + 14); x.lineTo(xl0 - 4, top + 3); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(xr0, top); x.lineTo(xr1, bot); x.lineTo(xr1, bot + 16); x.lineTo(xr1 + 4, bot + 14); x.lineTo(xr0 + 4, top + 3); x.closePath(); x.fill();
    // 奥の縁の影
    g = x.createLinearGradient(0, y0, 0, y0 + 20);
    g.addColorStop(0, 'rgba(80,45,20,0.45)'); g.addColorStop(1, 'rgba(80,45,20,0)');
    x.fillStyle = g; x.fillRect(0, y0, L.Wd, 20);
    // 手前は少し暗く
    g = x.createLinearGradient(0, H - 140, 0, H);
    g.addColorStop(0, 'rgba(120,70,30,0)'); g.addColorStop(1, 'rgba(120,70,30,0.12)');
    x.fillStyle = g; x.fillRect(0, H - 140, L.Wd, 140);
    // 通りから入る日だまり（ぼかした境目）
    sunPoly(x, L, 0, 10, 0.3);
    L.board = { top, bot, xl0, xr0, xl1, xr1 };
  }

  // 毎フレーム重ねる、ゆらぐ日だまり（低解像度でぼかしたもの）
  S.buildSun = function (L) {
    const sc = 0.25;
    const c = G.makeCanvas((L.Wd + 200) * sc, (L.Hd - L.boardTop) * sc);
    const x = c.getContext('2d');
    x.scale(sc, sc); x.translate(0, -L.boardTop);
    sunPoly(x, L, 0, 12, 1);
    S.sun = c;
  };

  function drawBulbsStatic(x, L) {
    for (const bx of L.bulbs) {
      const by = L.beamH + 30;
      x.strokeStyle = '#3a2a20'; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(bx, 0); x.lineTo(bx, by - 14); x.stroke();
      x.fillStyle = '#5b4a3a'; x.fillRect(bx - 5, by - 16, 10, 9);
    }
  }

  S.bake = function (L, scale) {
    const c = G.makeCanvas(L.Wd * scale, L.Hd * scale);
    const x = c.getContext('2d');
    x.scale(scale, scale);
    // 奥の壁（杉板）
    wood(x, L.openR, 0, L.Wd - L.openR, L.boardTop, [214, 172, 122], { vertical: true, plank: 58, seed: 3, grain: 0.12, knots: 0.35 });
    // 天井の梁
    wood(x, 0, 0, L.Wd, L.beamH, [104, 70, 44], { seed: 11, grain: 0.2 });
    x.fillStyle = 'rgba(255,220,180,0.25)'; x.fillRect(0, L.beamH - 2, L.Wd, 2);
    let g = x.createLinearGradient(0, L.beamH, 0, L.beamH + 30);
    g.addColorStop(0, 'rgba(60,30,10,0.3)'); g.addColorStop(1, 'rgba(60,30,10,0)');
    x.fillStyle = g; x.fillRect(L.openR, L.beamH, L.Wd - L.openR, 30);
    drawOpening(x, L);
    // 棚
    let sy = L.shelfUp, seed = 50, si = 0;
    while (sy > L.beamH + 100) {
      const jw = 68, jh = 66, gap = 20;
      const n = Math.floor((L.Wd - L.openR - 40) / (jw + gap));
      const start = L.openR + 20 + ((L.Wd - L.openR - 40) - n * (jw + gap) + gap) / 2;
      for (let i = 0; i < n; i++) smallJar(x, start + i * (jw + gap) + jw / 2, sy - 7, jw, jh, CANDY_SETS[(i + si * 3) % CANDY_SETS.length], seed + i * 17);
      shelfPlank(x, L.openR + 8, L.Wd, sy, seed);
      sy -= 200; seed += 9; si++;
    }
    shelfPlank(x, L.openR + 8, L.Wd, L.shelfLow, 77);
    // 下の棚の瓶の影
    for (const s of L.jarSlots) {
      x.fillStyle = 'rgba(70,40,20,0.25)';
      x.beginPath(); x.ellipse(s.x + 6, s.y - 2, L.JW * 0.55, 7, 0, 0, Math.PI * 2); x.fill();
    }
    drawBoard(x, L);
    drawBulbsStatic(x, L);
    // 店の中の明るさ（電球のあたたかい光）
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (const bx of L.bulbs) {
      g = x.createRadialGradient(bx, L.beamH + 30, 0, bx, L.beamH + 30, 260);
      g.addColorStop(0, 'rgba(255,200,120,0.22)'); g.addColorStop(1, 'rgba(255,200,120,0)');
      x.fillStyle = g; x.fillRect(bx - 260, 0, 520, 320);
    }
    x.restore();
    return c;
  };

  // ---------- のれん ----------
  S.buildNoren = function (L) {
    const w = L.openR - 22, h = Math.round((L.boardTop - L.beamH) * 0.34);
    const sc = 2;
    const c = G.makeCanvas(w * sc, h * sc), x = c.getContext('2d');
    x.scale(sc, sc);
    let g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2a4277'); g.addColorStop(1, '#22386a');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const rnd = G.rng(5);
    for (let i = 0; i < w; i += 1.5) {
      x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,20,0.05)';
      x.fillRect(i, 0, 1, h);
    }
    // 飴の渦の紋（文字なし）
    const cx = w / 2, cy = h * 0.52, r = h * 0.3;
    x.strokeStyle = '#f4efe2'; x.lineWidth = r * 0.16;
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
    x.lineWidth = r * 0.13; x.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.08) {
      const rr = (a / (Math.PI * 5)) * r * 0.68;
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      if (a === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.stroke();
    // すそ
    x.fillStyle = 'rgba(0,0,0,0.15)'; x.fillRect(0, h - 4, w, 4);
    x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(0, 0, w, 3);
    const panels = [];
    const pw = w / 3;
    for (let i = 0; i < 3; i++) {
      const pc = G.makeCanvas((pw - 3) * sc, h * sc);
      pc.getContext('2d').drawImage(c, i * pw * sc, 0, (pw - 3) * sc, h * sc, 0, 0, (pw - 3) * sc, h * sc);
      panels.push({ c: pc, x: 11 + i * pw, w: pw - 3, h });
    }
    S.noren = { panels, y: L.beamH + 18 };
  };

  // ---------- 毎フレーム描くもの ----------
  const motes = [];
  S.wind = 0;
  S.update = function (dt, t, L) {
    // ときどき通りから風
    S.gustT = (S.gustT || 0) - dt;
    if (S.gustT <= 0) { S.gustT = G.rand(6, 14); S.gustTarget = G.rand(0.4, 1); }
    S.gustTarget = (S.gustTarget || 0) * Math.pow(0.6, dt);
    S.wind += (S.gustTarget - S.wind) * Math.min(1, dt * 1.5);
    while (motes.length < 26) {
      motes.push({ x: G.rand(0, L.openR + 300), y: G.rand(L.beamH + 40, L.Hd), vx: G.rand(-4, 6), vy: G.rand(-5, 3), ph: G.rand(0, 6), s: G.rand(1, 2.4) });
    }
    for (const m of motes) {
      m.x += (m.vx + S.wind * 12) * dt; m.y += (m.vy + Math.sin(t * 0.7 + m.ph) * 3) * dt;
      if (m.x > L.openR + 420 || m.y < L.beamH || m.y > L.Hd || m.x < -10) {
        m.x = G.rand(0, L.openR); m.y = G.rand(L.beamH + 60, L.Hd - 40);
      }
    }
  };

  S.drawNoren = function (ctx, t) {
    if (!S.noren) return;
    const n = S.noren;
    for (let i = 0; i < n.panels.length; i++) {
      const p = n.panels[i];
      const sw = Math.sin(t * 1.1 + i * 0.9) * 0.035 + Math.sin(t * 0.47 + i * 2.1) * 0.02 + S.wind * (0.12 + i * 0.02);
      ctx.save();
      ctx.translate(p.x, n.y);
      ctx.transform(1, 0, sw, 1, 0, 0);
      ctx.drawImage(p.c, 0, 0, p.w, p.h);
      ctx.restore();
    }
    // 竿
    ctx.fillStyle = '#8a6a44';
    ctx.fillRect(4, n.y - 3, n.panels[2].x + n.panels[2].w + 6, 5);
    ctx.fillStyle = 'rgba(255,240,210,0.4)';
    ctx.fillRect(4, n.y - 3, n.panels[2].x + n.panels[2].w + 6, 1.5);
  };

  S.drawLight = function (ctx, t, L) {
    // のれんの揺れで日だまりがゆらぐ
    const a = 0.09 + 0.04 * Math.sin(t * 1.1) + S.wind * 0.06;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sh = Math.sin(t * 0.8) * 10 + S.wind * 30;
    ctx.globalAlpha = G.clamp(a, 0, 1);
    ctx.drawImage(S.sun, sh, L.boardTop, L.Wd + 200, L.Hd - L.boardTop);
    for (const m of motes) {
      const al = 0.35 + 0.35 * Math.sin(t * 2 + m.ph);
      ctx.globalAlpha = al;
      ctx.drawImage(G.blobSprite, m.x - m.s * 2, m.y - m.s * 2, m.s * 4, m.s * 4);
    }
    ctx.restore();
  };

  S.drawBulbs = function (ctx, L, t) {
    for (const bx of L.bulbs) {
      const by = L.beamH + 30;
      const g = ctx.createRadialGradient(bx - 3, by - 3, 1, bx, by, 13);
      g.addColorStop(0, '#fffbe8'); g.addColorStop(0.5, '#ffe9a8'); g.addColorStop(1, '#f2c46a');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(bx, by, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 + 0.03 * Math.sin(t * 7 + bx);
      ctx.drawImage(G.blobSprite, bx - 40, by - 40, 80, 80);
      ctx.restore();
    }
  };
})();

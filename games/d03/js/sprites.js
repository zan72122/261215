'use strict';
// 組み飴の断面（ねこの顔）、棒の陰影、ガラス瓶などの絵を、起動時に一度だけ描いておく
(function () {
  const G = window.G;

  // 組み飴の柄（実在する金太郎飴のような、外側の色の輪＋地の色＋ねこの顔）
  G.CAT_TYPES = [
    { id: 'mike', skin: [236, 104, 140], bg: [255, 244, 206], head: [253, 251, 245], earIn: [246, 172, 180],
      eye: [40, 30, 28], line: [70, 48, 42], nose: [238, 130, 146], whisker: [110, 86, 74], cheek: [246, 150, 160] },
    { id: 'chatora', skin: [70, 160, 222], bg: [255, 250, 232], head: [238, 150, 66], stripe: [204, 104, 36], muzzle: [254, 248, 236],
      earIn: [246, 182, 160], eye: [44, 30, 22], line: [90, 50, 24], nose: [232, 124, 130], whisker: [120, 80, 50], cheek: [248, 140, 130] },
    { id: 'kuro', skin: [242, 190, 48], bg: [255, 236, 240], head: [46, 42, 50], earIn: [150, 96, 112],
      iris: [214, 206, 64], eye: [24, 20, 24], line: [215, 205, 215], nose: [214, 120, 140], whisker: [214, 208, 222], cheek: [220, 120, 150] },
    { id: 'shiro', skin: [80, 188, 142], bg: [222, 242, 255], head: [255, 255, 255], earIn: [250, 176, 188],
      eye: [44, 40, 60], line: [90, 80, 100], nose: [244, 140, 160], whisker: [150, 140, 150], cheek: [250, 160, 176] },
    { id: 'saba', skin: [246, 140, 56], bg: [234, 248, 226], head: [158, 162, 170], stripe: [72, 76, 88], muzzle: [252, 252, 250],
      earIn: [236, 176, 176], eye: [36, 34, 40], line: [56, 56, 66], nose: [230, 128, 140], whisker: [80, 80, 90], cheek: [240, 150, 160] },
    { id: 'hachi', skin: [158, 122, 212], bg: [255, 250, 220], head: [44, 40, 48], muzzle: [255, 255, 255], earIn: [160, 104, 120],
      iris: [150, 206, 110], eye: [24, 20, 24], line: [215, 205, 215], nose: [236, 136, 150], whisker: [120, 112, 124], cheek: [246, 160, 176] },
  ];

  const SR = 0.47; // スプライトの一辺に対する顔の半径の割合
  G.SPRITE_R = SR;

  function earPath(ctx, R, s, inner) {
    ctx.beginPath();
    if (!inner) {
      ctx.moveTo(s * 0.63 * R, -0.02 * R);
      ctx.quadraticCurveTo(s * 0.64 * R, -0.5 * R, s * 0.5 * R, -0.73 * R);
      ctx.quadraticCurveTo(s * 0.44 * R, -0.77 * R, s * 0.38 * R, -0.7 * R);
      ctx.quadraticCurveTo(s * 0.26 * R, -0.55 * R, s * 0.1 * R, -0.36 * R);
    } else {
      ctx.moveTo(s * 0.54 * R, -0.18 * R);
      ctx.quadraticCurveTo(s * 0.55 * R, -0.48 * R, s * 0.47 * R, -0.62 * R);
      ctx.quadraticCurveTo(s * 0.34 * R, -0.52 * R, s * 0.24 * R, -0.36 * R);
    }
    ctx.closePath();
  }

  function soft(ctx, c, R, amt) {
    ctx.shadowColor = G.rgb(c);
    ctx.shadowBlur = R * (amt || 0.022);
    ctx.fillStyle = G.rgb(c);
  }

  function blob(ctx, x, y, rx, ry, rot) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); ctx.fill();
  }

  function stroke(ctx, pts, w) {
    ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    if (pts.length === 6) ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    else ctx.lineTo(pts[2], pts[3]);
    ctx.stroke();
  }

  // 顔の土台（目は動かすので別に描く）
  function drawFaceBase(ctx, T, R) {
    const rnd = G.rng(T.id.length * 977 + 13);
    // 外側の輪（棒の表面と同じ色）
    let g = ctx.createRadialGradient(-0.2 * R, -0.2 * R, 0.2 * R, 0, 0, R);
    g.addColorStop(0, G.rgb(G.lighten(T.skin, 0.12)));
    g.addColorStop(0.85, G.rgb(T.skin));
    g.addColorStop(1, G.rgb(G.darken(T.skin, 0.12)));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    // 地の色
    g = ctx.createRadialGradient(0, 0.05 * R, 0.1 * R, 0, 0, 0.9 * R);
    g.addColorStop(0, G.rgb(G.lighten(T.bg, 0.25)));
    g.addColorStop(1, G.rgb(G.darken(T.bg, 0.04)));
    ctx.save();
    ctx.shadowColor = G.rgb(G.darken(T.skin, 0.1)); ctx.shadowBlur = R * 0.03;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 0.885 * R, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 頭は別の層に描いて、模様は頭の中だけに入れる
    const S = ctx.canvas.width;
    const lay = G.makeCanvas(S, S);
    const lx = lay.getContext('2d');
    lx.translate(S / 2, S / 2);
    soft(lx, T.head, R);
    blob(lx, 0, 0.12 * R, 0.645 * R, 0.545 * R);
    earPath(lx, R, -1); lx.fill();
    earPath(lx, R, 1); lx.fill();
    lx.globalCompositeOperation = 'source-atop';
    lx.shadowBlur = 0;
    // 模様
    if (T.id === 'mike') {
      soft(lx, [232, 140, 58], R, 0.03); blob(lx, -0.4 * R, -0.34 * R, 0.33 * R, 0.3 * R, 0.4);
      blob(lx, -0.52 * R, 0.0, 0.14 * R, 0.16 * R);
      soft(lx, [58, 48, 44], R, 0.03); blob(lx, 0.44 * R, -0.36 * R, 0.25 * R, 0.29 * R, -0.3);
    } else if (T.id === 'chatora' || T.id === 'saba') {
      lx.shadowColor = G.rgb(T.stripe); lx.shadowBlur = R * 0.02; lx.strokeStyle = G.rgb(T.stripe);
      stroke(lx, [-0.16 * R, -0.42 * R, -0.13 * R, -0.3 * R, -0.09 * R, -0.2 * R], 0.055 * R);
      stroke(lx, [0, -0.46 * R, 0, -0.2 * R], 0.06 * R);
      stroke(lx, [0.16 * R, -0.42 * R, 0.13 * R, -0.3 * R, 0.09 * R, -0.2 * R], 0.055 * R);
      for (const s of [-1, 1]) {
        stroke(lx, [s * 0.66 * R, -0.02 * R, s * 0.52 * R, 0.0, s * 0.42 * R, 0.06 * R], 0.045 * R);
        stroke(lx, [s * 0.66 * R, 0.14 * R, s * 0.54 * R, 0.14 * R, s * 0.46 * R, 0.18 * R], 0.04 * R);
        stroke(lx, [s * 0.32 * R, -0.42 * R, s * 0.3 * R, -0.3 * R], 0.04 * R);
      }
      soft(lx, T.muzzle, R, 0.03);
      blob(lx, -0.11 * R, 0.33 * R, 0.17 * R, 0.13 * R);
      blob(lx, 0.11 * R, 0.33 * R, 0.17 * R, 0.13 * R);
      blob(lx, 0, 0.46 * R, 0.2 * R, 0.14 * R);
    } else if (T.id === 'hachi') {
      soft(lx, T.muzzle, R, 0.03);
      lx.beginPath();
      lx.moveTo(0, -0.08 * R);
      lx.quadraticCurveTo(0.1 * R, 0.08 * R, 0.5 * R, 0.62 * R);
      lx.lineTo(-0.5 * R, 0.62 * R);
      lx.quadraticCurveTo(-0.1 * R, 0.08 * R, 0, -0.08 * R);
      lx.fill();
      blob(lx, 0, 0.42 * R, 0.34 * R, 0.24 * R);
    } else if (T.id === 'shiro') {
      // ほんのり影だけ
      const sg = lx.createRadialGradient(0, -0.1 * R, 0.2 * R, 0, 0.1 * R, 0.7 * R);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(200,205,220,0.35)');
      lx.fillStyle = sg; lx.fillRect(-R, -R, 2 * R, 2 * R);
    }
    // 耳の内側
    soft(lx, T.earIn, R, 0.03);
    earPath(lx, R, -1, true); lx.fill();
    earPath(lx, R, 1, true); lx.fill();
    lx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lay, -S / 2, -S / 2);

    // ほっぺ
    ctx.save();
    ctx.globalAlpha = 0.5;
    soft(ctx, T.cheek, R, 0.06);
    blob(ctx, -0.39 * R, 0.25 * R, 0.09 * R, 0.065 * R);
    blob(ctx, 0.39 * R, 0.25 * R, 0.09 * R, 0.065 * R);
    ctx.restore();
    // 鼻
    ctx.save();
    soft(ctx, T.nose, R, 0.02);
    ctx.beginPath();
    ctx.moveTo(-0.07 * R, 0.165 * R);
    ctx.quadraticCurveTo(0, 0.14 * R, 0.07 * R, 0.165 * R);
    ctx.quadraticCurveTo(0.04 * R, 0.235 * R, 0, 0.245 * R);
    ctx.quadraticCurveTo(-0.04 * R, 0.235 * R, -0.07 * R, 0.165 * R);
    ctx.fill();
    // 口（ω）
    ctx.shadowColor = G.rgb(T.line); ctx.shadowBlur = R * 0.012;
    ctx.strokeStyle = G.rgb(T.line); ctx.lineWidth = 0.026 * R; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0.245 * R); ctx.lineTo(0, 0.28 * R); ctx.stroke();
    ctx.beginPath(); ctx.arc(-0.055 * R, 0.275 * R, 0.055 * R, 0.1, Math.PI - 0.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0.055 * R, 0.275 * R, 0.055 * R, 0.2, Math.PI - 0.1); ctx.stroke();
    // ひげ
    ctx.strokeStyle = G.rgb(T.whisker); ctx.shadowColor = G.rgb(T.whisker);
    ctx.lineWidth = 0.014 * R;
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const y0 = 0.2 * R + k * 0.05 * R;
        ctx.beginPath();
        ctx.moveTo(s * 0.3 * R, y0);
        ctx.quadraticCurveTo(s * 0.52 * R, y0 - 0.03 * R + k * 0.03 * R, s * 0.72 * R, y0 - 0.1 * R + k * 0.09 * R);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 飴らしい細かいざらつき
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
    for (let i = 0; i < 900; i++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * R;
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(120,80,60,0.05)';
      ctx.fillRect(Math.cos(a) * rr, Math.sin(a) * rr, R * 0.012, R * 0.012);
    }
    // つや
    g = ctx.createRadialGradient(-0.4 * R, -0.45 * R, 0, -0.3 * R, -0.35 * R, 0.95 * R);
    g.addColorStop(0, 'rgba(255,255,255,0.32)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(-R, -R, 2 * R, 2 * R);
    // 縁の影
    g = ctx.createRadialGradient(0, 0, 0.8 * R, 0, 0, R);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(60,20,30,0.16)');
    ctx.fillStyle = g; ctx.fillRect(-R, -R, 2 * R, 2 * R);
    ctx.restore();
  }

  G.ensureCatSprites = function (T) {
    if (T.sprites) return;
    const S = 512;
    const c = G.makeCanvas(S, S);
    const x = c.getContext('2d');
    x.translate(S / 2, S / 2);
    drawFaceBase(x, T, S * SR);
    T.sprites = [c];
    for (let k = 1; k < 5; k++) {
      const s = S >> k;
      const c2 = G.makeCanvas(s, s);
      const x2 = c2.getContext('2d');
      x2.imageSmoothingEnabled = true; x2.imageSmoothingQuality = 'high';
      x2.drawImage(T.sprites[k - 1], 0, 0, s, s);
      T.sprites.push(c2);
    }
    buildShade(T);
  };

  // 画面上の半径（デバイス画素）に合う大きさの絵を選ぶ
  G.pickSprite = function (T, devR) {
    const need = (devR * 2) / (SR * 2);
    const sp = T.sprites;
    for (let i = sp.length - 1; i >= 0; i--) if (sp[i].width >= need) return sp[i];
    return sp[0];
  };

  // 円柱の陰影（上と手前から光）
  function shadeAt(base, y) {
    const nz = Math.sqrt(Math.max(0, 1 - y * y));
    const dif = Math.max(0, -0.5 * y + 0.86 * nz);
    let c = base.map((v) => v * (0.5 + 0.6 * dif));
    const spec = Math.exp(-Math.pow((y + 0.5) / 0.12, 2)) * 0.42 + Math.exp(-Math.pow((y + 0.25) / 0.45, 2)) * 0.07;
    c = c.map((v) => v + (255 - v) * spec);
    const rim = Math.pow(Math.abs(y), 10) * 0.25;
    c = c.map((v) => v * (1 - rim));
    if (y > 0.55) { const k = (y - 0.55) / 0.45; c = [c[0] + k * 26, c[1] + k * 18, c[2] + k * 8]; }
    return c.map((v) => G.clamp(v, 0, 255));
  }

  function buildShade(T) {
    const n = 128;
    const c = G.makeCanvas(1, n);
    const x = c.getContext('2d');
    const img = x.createImageData(1, n);
    for (let i = 0; i < n; i++) {
      const y = ((i + 0.5) / n) * 2 - 1;
      const col = shadeAt(T.skin, y);
      img.data[i * 4] = col[0]; img.data[i * 4 + 1] = col[1]; img.data[i * 4 + 2] = col[2]; img.data[i * 4 + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    T.shade = c;
    T.shadeDark = G.rgb(shadeAt(T.skin, 0.92));
    T.stripeCol = G.lighten(T.skin, 0.55);
  }

  // 輪切りの側面のグラデーション（単位円の座標で作り、拡大して使い回す）
  G.sideGrad = function (ctx, T) {
    if (T._sg) return T._sg;
    const g = ctx.createLinearGradient(0, -1, 0, 1);
    for (let i = 0; i <= 8; i++) {
      const y = (i / 8) * 1.9 - 0.95;
      g.addColorStop(i / 8, G.rgb(shadeAt(T.skin, y)));
    }
    T._sg = g;
    return g;
  };

  // やわらかい白い玉（湯気・粉）
  G.blobSprite = (function () {
    const s = 64, c = G.makeCanvas(s, s), x = c.getContext('2d');
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    return c;
  })();

  // きらり（4本の光）
  G.glintSprite = (function () {
    const s = 64, c = G.makeCanvas(s, s), x = c.getContext('2d');
    x.translate(s / 2, s / 2);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, s / 2);
    g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.2, 'rgba(255,250,210,0.6)'); g.addColorStop(1, 'rgba(255,250,210,0)');
    x.fillStyle = g;
    for (let k = 0; k < 2; k++) {
      x.save(); x.rotate((k * Math.PI) / 2);
      x.beginPath(); x.moveTo(-s / 2, 0); x.quadraticCurveTo(0, -3, s / 2, 0); x.quadraticCurveTo(0, 3, -s / 2, 0); x.fill();
      x.restore();
    }
    x.beginPath(); x.arc(0, 0, 6, 0, Math.PI * 2); x.fill();
    return c;
  })();

  // ガラス瓶（後ろ側・前側・ふた）
  G.buildJarSprites = function (JW, JH, scale) {
    const pad = 24;
    const W = (JW + pad * 2) * scale, H = (JH + pad * 2) * scale;
    const ox = (JW / 2 + pad), oy = (JH + pad);
    const rimRy = 9;
    function bodyPath(x) {
      x.beginPath();
      const hw = JW / 2, sh = 16;
      x.moveTo(-hw + 6, -JH);
      x.quadraticCurveTo(-hw, -JH + 4, -hw, -JH + sh);
      x.lineTo(-hw, -18);
      x.quadraticCurveTo(-hw, 0, -hw + 18, 0);
      x.lineTo(hw - 18, 0);
      x.quadraticCurveTo(hw, 0, hw, -18);
      x.lineTo(hw, -JH + sh);
      x.quadraticCurveTo(hw, -JH + 4, hw - 6, -JH);
      x.closePath();
    }
    const mk = () => { const c = G.makeCanvas(W, H); const x = c.getContext('2d'); x.scale(scale, scale); x.translate(ox, oy); return [c, x]; };

    // 後ろ
    const [bc, bx] = mk();
    bodyPath(bx);
    let g = bx.createLinearGradient(-JW / 2, 0, JW / 2, 0);
    g.addColorStop(0, 'rgba(150,190,190,0.30)');
    g.addColorStop(0.3, 'rgba(215,240,240,0.12)');
    g.addColorStop(0.7, 'rgba(215,240,240,0.10)');
    g.addColorStop(1, 'rgba(150,190,190,0.32)');
    bx.fillStyle = g; bx.fill();
    bx.strokeStyle = 'rgba(255,255,255,0.35)'; bx.lineWidth = 1.5;
    bx.beginPath(); bx.ellipse(0, -JH, JW / 2 - 6, rimRy, 0, Math.PI, Math.PI * 2); bx.stroke();
    bx.fillStyle = 'rgba(160,205,195,0.35)';
    bx.beginPath(); bx.ellipse(0, -7, JW / 2 - 8, 7, 0, 0, Math.PI * 2); bx.fill();

    // 前
    const [fc, fx] = mk();
    bodyPath(fx);
    fx.fillStyle = 'rgba(230,250,250,0.07)'; fx.fill();
    fx.strokeStyle = 'rgba(110,150,150,0.55)'; fx.lineWidth = 2; fx.stroke();
    fx.save(); bodyPath(fx); fx.clip();
    // 映り込み
    g = fx.createLinearGradient(-JW * 0.42, 0, -JW * 0.28, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.4, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    fx.fillStyle = g; fx.fillRect(-JW * 0.42, -JH + 14, JW * 0.14, JH - 30);
    g = fx.createLinearGradient(JW * 0.3, 0, JW * 0.4, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    fx.fillStyle = g; fx.fillRect(JW * 0.3, -JH + 20, JW * 0.1, JH - 40);
    fx.fillStyle = 'rgba(255,255,255,0.28)';
    fx.fillRect(-JW * 0.2, -JH + 22, JW * 0.03, JH * 0.35);
    // 底の厚いガラス
    g = fx.createLinearGradient(0, -14, 0, 0);
    g.addColorStop(0, 'rgba(170,215,205,0)'); g.addColorStop(1, 'rgba(150,200,190,0.45)');
    fx.fillStyle = g; fx.fillRect(-JW / 2, -16, JW, 16);
    fx.restore();
    fx.strokeStyle = 'rgba(255,255,255,0.75)'; fx.lineWidth = 2.2;
    fx.beginPath(); fx.ellipse(0, -JH, JW / 2 - 6, rimRy, 0, 0, Math.PI); fx.stroke();
    fx.strokeStyle = 'rgba(120,160,160,0.45)'; fx.lineWidth = 1.2;
    fx.beginPath(); fx.ellipse(0, -JH + 3, JW / 2 - 6, rimRy, 0, 0.15, Math.PI - 0.15); fx.stroke();
    fx.strokeStyle = 'rgba(255,255,255,0.55)'; fx.lineWidth = 1.5;
    fx.beginPath(); fx.ellipse(0, -2, JW / 2 - 14, 5, 0, 0.2, Math.PI - 0.2); fx.stroke();

    // ふた（赤いブリキのふた）
    const LW = JW - 4, LH = 22;
    const lc = G.makeCanvas((LW + 16) * scale, (LH + 24) * scale);
    const lx = lc.getContext('2d');
    lx.scale(scale, scale); lx.translate(LW / 2 + 8, LH + 14);
    g = lx.createLinearGradient(-LW / 2, 0, LW / 2, 0);
    g.addColorStop(0, '#9e1f22'); g.addColorStop(0.25, '#e2484a'); g.addColorStop(0.4, '#f37a74');
    g.addColorStop(0.6, '#d7393d'); g.addColorStop(1, '#8a1a1e');
    lx.fillStyle = g;
    lx.beginPath();
    lx.moveTo(-LW / 2, -LH); lx.lineTo(-LW / 2, 0);
    lx.ellipse(0, 0, LW / 2, 7, 0, Math.PI, 0, true);
    lx.lineTo(LW / 2, -LH); lx.closePath(); lx.fill();
    lx.strokeStyle = 'rgba(90,10,10,0.35)'; lx.lineWidth = 1;
    for (let i = -LW / 2 + 5; i < LW / 2; i += 5) {
      const yb = 7 * Math.sqrt(Math.max(0, 1 - Math.pow(i / (LW / 2), 2)));
      lx.beginPath(); lx.moveTo(i, -LH + 4); lx.lineTo(i, yb - 2); lx.stroke();
    }
    g = lx.createLinearGradient(0, -LH - 8, 0, -LH + 8);
    g.addColorStop(0, '#f6908a'); g.addColorStop(1, '#d93c40');
    lx.fillStyle = g;
    lx.beginPath(); lx.ellipse(0, -LH, LW / 2, 8, 0, 0, Math.PI * 2); lx.fill();
    lx.fillStyle = 'rgba(255,255,255,0.35)';
    lx.beginPath(); lx.ellipse(-LW * 0.15, -LH - 2, LW * 0.22, 3, 0, 0, Math.PI * 2); lx.fill();

    return { back: bc, front: fc, lid: lc, ox, oy, scale, LW, LH };
  };
})();

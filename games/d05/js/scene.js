'use strict';
// ---- 部屋：かべ・まど・しょうじ・たたみ・こたつ・みかん ----
const TABLE = { tl: [282, 286], tr: [912, 286], br: [1002, 580], bl: [192, 580], th: 18 };
const VP = [597, -900]; // たたみの消失点

const Scene = {
  houses: [], flakes: [], clouds: [],
  tableX(y) {
    const t = clamp((y - TABLE.tl[1]) / (TABLE.bl[1] - TABLE.tl[1]), 0, 1);
    return [lerp(TABLE.tl[0], TABLE.bl[0], t), lerp(TABLE.tr[0], TABLE.br[0], t)];
  },
  futonPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(266, 262);
    ctx.lineTo(928, 262);
    ctx.quadraticCurveTo(948, 262, 954, 280);
    ctx.bezierCurveTo(1010, 410, 1116, 570, 1138, 708);
    ctx.quadraticCurveTo(1142, 734, 1114, 736);
    ctx.bezierCurveTo(800, 750, 400, 750, 80, 736);
    ctx.quadraticCurveTo(52, 734, 56, 708);
    ctx.bezierCurveTo(78, 570, 184, 410, 240, 280);
    ctx.quadraticCurveTo(246, 262, 266, 262);
    ctx.closePath();
  },
  hemY(x) { // ふとんのすその高さ
    const t = clamp((x - 80) / (1114 - 80), 0, 1);
    return 736 + Math.sin(t * Math.PI) * 10.5;
  },
  tablePath(ctx) {
    ctx.beginPath();
    ctx.moveTo(TABLE.tl[0] + 6, TABLE.tl[1]);
    ctx.lineTo(TABLE.tr[0] - 6, TABLE.tr[1]);
    ctx.quadraticCurveTo(TABLE.tr[0], TABLE.tr[1], TABLE.tr[0] + 2, TABLE.tr[1] + 6);
    ctx.lineTo(TABLE.br[0], TABLE.br[1] - 6);
    ctx.quadraticCurveTo(TABLE.br[0] + 2, TABLE.br[1], TABLE.br[0] - 8, TABLE.br[1]);
    ctx.lineTo(TABLE.bl[0] + 8, TABLE.bl[1]);
    ctx.quadraticCurveTo(TABLE.bl[0] - 2, TABLE.bl[1], TABLE.bl[0], TABLE.bl[1] - 6);
    ctx.lineTo(TABLE.tl[0] - 2, TABLE.tl[1] + 6);
    ctx.quadraticCurveTo(TABLE.tl[0], TABLE.tl[1], TABLE.tl[0] + 6, TABLE.tl[1]);
    ctx.closePath();
  },
  shadow(ctx, color, blur, ox, oy) {
    const k = G.S * G.dpr;
    ctx.shadowColor = color; ctx.shadowBlur = blur * k;
    ctx.shadowOffsetX = (ox || 0) * k; ctx.shadowOffsetY = (oy || 0) * k;
  },
  noShadow(ctx) { ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; },

  paint(ctx) {
    ctx.save();
    // かべ
    let g = ctx.createLinearGradient(0, 0, 0, 280);
    g.addColorStop(0, '#F1E6D2'); g.addColorStop(1, '#EADBC1');
    ctx.fillStyle = g;
    ctx.fillRect(-1500, -1500, W + 3000, 1780);
    ctx.fillStyle = ctx.createPattern(noiseCanvas(96, 0.05, true), 'repeat');
    ctx.fillRect(-1500, -1500, W + 3000, 1780);
    // なげし
    g = ctx.createLinearGradient(0, 14, 0, 30);
    g.addColorStop(0, '#C79A66'); g.addColorStop(1, '#A47546');
    ctx.fillStyle = g; ctx.fillRect(-1500, 14, W + 3000, 14);
    ctx.fillStyle = 'rgba(80,45,20,0.25)'; ctx.fillRect(-1500, 28, W + 3000, 3);
    this.paintWindow(ctx);
    this.paintShoji(ctx);
    this.paintLamp(ctx);
    // はばき
    ctx.fillStyle = '#A97B4E'; ctx.fillRect(-1500, 270, W + 3000, 12);
    ctx.fillStyle = 'rgba(255,240,210,0.35)'; ctx.fillRect(-1500, 270, W + 3000, 2);
    this.paintTatami(ctx);
    this.paintFuton(ctx);
    this.paintTable(ctx);
    this.paintMikan(ctx, 842, 336);
    this.paintTea(ctx, 934, 470);
    // あかりのたまり・周辺減光
    ctx.globalCompositeOperation = 'soft-light';
    g = ctx.createRadialGradient(597, 400, 40, 597, 430, 620);
    g.addColorStop(0, 'rgba(255,245,220,0.75)'); g.addColorStop(1, 'rgba(255,245,220,0)');
    ctx.fillStyle = g; ctx.fillRect(-300, 0, W + 600, H + 300);
    ctx.globalCompositeOperation = 'source-over';
    g = ctx.createRadialGradient(597, 430, 380, 597, 430, 1000);
    g.addColorStop(0, 'rgba(90,50,30,0)'); g.addColorStop(1, 'rgba(90,50,30,0.26)');
    ctx.fillStyle = g; ctx.fillRect(-1500, -1500, W + 3000, H + 3000);
    ctx.restore();
  },

  paintWindow(ctx) {
    // カーテンレール
    ctx.fillStyle = '#B78C5E'; ctx.fillRect(60, 30, 470, 6);
    // わく
    const fr = (x0, y0, x1, y1, c0, c1) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, c0); g.addColorStop(1, c1);
      return g;
    };
    ctx.fillStyle = fr(0, 40, 0, 242, '#D2A878', '#B58658');
    ctx.fillRect(106, 40, 378, 200);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillRect(WIN.x0, WIN.y0, 289 - WIN.x0, WIN.y1 - WIN.y0);
    ctx.fillRect(301, WIN.y0, WIN.x1 - 301, WIN.y1 - WIN.y0);
    ctx.globalCompositeOperation = 'source-over';
    // 内側のかげ
    ctx.strokeStyle = 'rgba(90,55,25,0.45)'; ctx.lineWidth = 2;
    ctx.strokeRect(WIN.x0 + 1, WIN.y0 + 1, 289 - WIN.x0 - 2, WIN.y1 - WIN.y0 - 2);
    ctx.strokeRect(302, WIN.y0 + 1, WIN.x1 - 303, WIN.y1 - WIN.y0 - 2);
    ctx.strokeStyle = 'rgba(255,235,200,0.5)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(107, 41, 376, 198);
    // ガラスのくもり・反射
    for (const [x0, x1] of [[WIN.x0, 289], [301, WIN.x1]]) {
      let g = ctx.createLinearGradient(0, WIN.y1 - 46, 0, WIN.y1);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(250,250,255,0.42)');
      ctx.fillStyle = g; ctx.fillRect(x0, WIN.y1 - 46, x1 - x0, 46);
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, WIN.y0, x1 - x0, WIN.y1 - WIN.y0); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.beginPath();
      ctx.moveTo(x0 + 30, WIN.y0); ctx.lineTo(x0 + 70, WIN.y0); ctx.lineTo(x0 + 10, WIN.y1); ctx.lineTo(x0 - 30, WIN.y1);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.moveTo(x0 + 86, WIN.y0); ctx.lineTo(x0 + 98, WIN.y0); ctx.lineTo(x0 + 38, WIN.y1); ctx.lineTo(x0 + 26, WIN.y1);
      ctx.fill();
      ctx.restore();
    }
    // まどわく（たて）
    ctx.fillStyle = fr(289, 0, 301, 0, '#C99D6C', '#A9794B');
    ctx.fillRect(289, WIN.y0, 12, WIN.y1 - WIN.y0);
    // まどだい
    ctx.fillStyle = '#DDB689'; ctx.fillRect(96, 238, 398, 8);
    ctx.fillStyle = '#B08154'; ctx.fillRect(98, 246, 394, 7);
    ctx.fillStyle = 'rgba(70,40,20,0.18)'; ctx.fillRect(98, 253, 394, 5);
    // カーテン
    this.curtain(ctx, 64, 132, 36, 262);
    this.curtain(ctx, 458, 526, 36, 262);
  },
  curtain(ctx, x0, x1, y0, y1) {
    const w = x1 - x0;
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    const folds = 4;
    for (let i = 0; i <= folds * 2; i++) {
      const t = i / (folds * 2);
      g.addColorStop(t, i % 2 ? '#E9D29C' : '#F8EAC4');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y0);
    ctx.quadraticCurveTo(x1 + 3, (y0 + y1) / 2, x1 - 2, y1);
    for (let i = folds; i >= 0; i--) {
      const x = x0 + (i / folds) * w;
      ctx.quadraticCurveTo(x + w / folds / 2, y1 + 5, x, y1);
    }
    ctx.quadraticCurveTo(x0 - 3, (y0 + y1) / 2, x0, y0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,120,60,0.25)'; ctx.lineWidth = 1;
    ctx.stroke();
    // ふさかけのひも
    ctx.fillStyle = '#C96B5B';
    ctx.fillRect(x0 - 1, y0 + 150, w + 2, 5);
  },
  paintShoji(ctx) {
    const x0 = 838, x1 = 1180, y0 = 36, y1 = 272;
    ctx.fillStyle = '#7E5536';
    ctx.fillRect(x0 - 10, y0 - 8, x1 - x0 + 20, y1 - y0 + 10);
    const g = ctx.createRadialGradient(1000, 140, 10, 1000, 150, 220);
    g.addColorStop(0, '#FFF6E2'); g.addColorStop(1, '#F1E1C2');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = '#9C7150'; ctx.lineWidth = 3;
    for (let x = x0 + 42; x < x1; x += 42.5) {
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
    }
    for (let y = y0 + 40; y < y1; y += 40) {
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    }
    ctx.fillStyle = '#7E5536';
    ctx.fillRect(1005, y0 - 8, 10, y1 - y0 + 10);
    ctx.fillRect(x0 - 10, y1 - 14, x1 - x0 + 20, 16);
    ctx.fillStyle = 'rgba(255,230,190,0.25)';
    ctx.fillRect(x0 - 10, y0 - 8, 3, y1 - y0 + 10);
  },
  paintLamp(ctx) {
    const cx = 597;
    let g = ctx.createRadialGradient(cx, 120, 10, cx, 140, 330);
    g.addColorStop(0, 'rgba(255,236,190,0.55)'); g.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - 340, 0, 680, 280);
    ctx.strokeStyle = '#5B4636'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, -200); ctx.lineTo(cx, 46); ctx.stroke();
    ctx.fillStyle = '#6A5040'; ctx.fillRect(cx - 7, 40, 14, 10);
    // かさ（和紙）
    g = ctx.createLinearGradient(cx - 90, 0, cx + 90, 0);
    g.addColorStop(0, '#F3DDB4'); g.addColorStop(0.45, '#FFF4DC'); g.addColorStop(1, '#E7C996');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 22, 50); ctx.lineTo(cx + 22, 50);
    ctx.quadraticCurveTo(cx + 70, 58, cx + 88, 100);
    ctx.lineTo(cx - 88, 100);
    ctx.quadraticCurveTo(cx - 70, 58, cx - 22, 50);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,110,60,0.35)'; ctx.lineWidth = 1;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(cx + i * 6, 51); ctx.lineTo(cx + i * 27, 100); ctx.stroke();
    }
    g = ctx.createRadialGradient(cx, 104, 4, cx, 104, 80);
    g.addColorStop(0, 'rgba(255,250,225,1)'); g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(cx, 101, 86, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#FFFBEA';
    ctx.beginPath(); ctx.ellipse(cx, 101, 70, 5, 0, 0, TAU); ctx.fill();
  },
  vpX(xb, y) { return VP[0] + (xb - VP[0]) * (y - VP[1]) / (H - VP[1]); },
  paintTatami(ctx) {
    let g = ctx.createLinearGradient(0, 280, 0, H);
    g.addColorStop(0, '#CFC58C'); g.addColorStop(1, '#DCD29A');
    ctx.fillStyle = g;
    ctx.fillRect(-1500, 280, W + 3000, H + 1500);
    // いぐさの目
    for (let y = 282; y < H + 300; y += 2.6) {
      ctx.fillStyle = (Math.round(y / 2.6) % 2) ? 'rgba(120,110,55,0.10)' : 'rgba(255,250,215,0.10)';
      ctx.fillRect(-1500, y, W + 3000, 1.3);
    }
    ctx.fillStyle = ctx.createPattern(noiseCanvas(64, 0.06, true), 'repeat');
    ctx.fillRect(-1500, 280, W + 3000, H + 1500);
    // たたみのへり
    ctx.fillStyle = '#3F4B3D';
    ctx.fillRect(-1500, 294, W + 3000, 4);
    for (const xb of [-120, 1314]) {
      ctx.beginPath();
      ctx.moveTo(this.vpX(xb, 298) - 2, 298); ctx.lineTo(this.vpX(xb, 298) + 2, 298);
      ctx.lineTo(this.vpX(xb, H + 200) + 6, H + 200); ctx.lineTo(this.vpX(xb, H + 200) - 6, H + 200);
      ctx.fill();
    }
  },
  paintFuton(ctx) {
    ctx.save();
    this.shadow(ctx, 'rgba(70,35,20,0.38)', 26, 0, 10);
    ctx.fillStyle = '#ECC1AC';
    this.futonPath(ctx); ctx.fill();
    this.noShadow(ctx);
    ctx.clip();
    // こうし柄
    ctx.fillStyle = 'rgba(250,224,210,0.75)';
    for (let xb = -900; xb < 2100; xb += 150) {
      ctx.beginPath();
      ctx.moveTo(this.vpX(xb, 250), 250); ctx.lineTo(this.vpX(xb + 52, 250), 250);
      ctx.lineTo(this.vpX(xb + 52, 800), 800); ctx.lineTo(this.vpX(xb, 800), 800);
      ctx.fill();
    }
    let y = 268, step = 52;
    while (y < 800) {
      ctx.fillRect(0, y, W, step * 0.36);
      y += step; step *= 1.12;
    }
    ctx.strokeStyle = 'rgba(205,128,112,0.55)'; ctx.lineWidth = 2;
    for (let xb = -900; xb < 2100; xb += 150) {
      ctx.beginPath(); ctx.moveTo(this.vpX(xb + 98, 250), 250); ctx.lineTo(this.vpX(xb + 98, 800), 800); ctx.stroke();
    }
    y = 268 + 52 * 0.7; step = 52;
    while (y < 800) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      y += step; step *= 1.12;
    }
    // 前にたれるところのひだ
    for (let x = 40; x < 1160; x += 3) {
      const a = 0.08 * (0.5 + 0.5 * Math.sin(x * 0.03 + Math.sin(x * 0.011) * 2));
      ctx.fillStyle = `rgba(120,50,40,${a.toFixed(3)})`;
      ctx.fillRect(x, 600, 3, 200);
    }
    let g = ctx.createLinearGradient(0, 590, 0, 750);
    g.addColorStop(0, 'rgba(255,245,235,0.3)'); g.addColorStop(0.25, 'rgba(255,245,235,0)');
    g.addColorStop(1, 'rgba(110,45,35,0.24)');
    ctx.fillStyle = g; ctx.fillRect(0, 590, W, 200);
    // 横のふくらみ
    g = ctx.createLinearGradient(60, 0, 300, 0);
    g.addColorStop(0, 'rgba(110,45,35,0.22)'); g.addColorStop(1, 'rgba(110,45,35,0)');
    ctx.fillStyle = g; ctx.fillRect(40, 260, 260, 540);
    g = ctx.createLinearGradient(1140, 0, 900, 0);
    g.addColorStop(0, 'rgba(110,45,35,0.22)'); g.addColorStop(1, 'rgba(110,45,35,0)');
    ctx.fillStyle = g; ctx.fillRect(900, 260, 260, 540);
    ctx.fillStyle = ctx.createPattern(noiseCanvas(64, 0.07, false), 'repeat');
    ctx.fillRect(0, 250, W, 560);
    ctx.restore();
    // すそのパイピング
    ctx.strokeStyle = 'rgba(255,236,224,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(82, 732);
    ctx.bezierCurveTo(400, 745, 800, 745, 1112, 732);
    ctx.stroke();
  },
  paintTable(ctx) {
    ctx.save();
    // ふとんに落ちるかげ
    let g = ctx.createLinearGradient(0, 596, 0, 650);
    g.addColorStop(0, 'rgba(90,40,30,0.32)'); g.addColorStop(1, 'rgba(90,40,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(188, 596); ctx.lineTo(1006, 596); ctx.lineTo(1030, 652); ctx.lineTo(164, 652); ctx.fill();
    // 天板の厚み
    g = ctx.createLinearGradient(0, 578, 0, 600);
    g.addColorStop(0, '#C1915A'); g.addColorStop(1, '#94643A');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(TABLE.bl[0], 572); ctx.lineTo(TABLE.br[0], 572);
    ctx.lineTo(TABLE.br[0] - 3, 598); ctx.quadraticCurveTo(TABLE.br[0] - 4, 600, TABLE.br[0] - 10, 600);
    ctx.lineTo(TABLE.bl[0] + 10, 600); ctx.quadraticCurveTo(TABLE.bl[0] + 4, 600, TABLE.bl[0] + 3, 598);
    ctx.closePath(); ctx.fill();
    // 天板
    this.shadow(ctx, 'rgba(80,40,20,0.3)', 10, 0, 3);
    g = ctx.createLinearGradient(0, TABLE.tl[1], 0, TABLE.bl[1]);
    g.addColorStop(0, '#E9C997'); g.addColorStop(1, '#DDB27B');
    ctx.fillStyle = g;
    this.tablePath(ctx); ctx.fill();
    this.noShadow(ctx);
    ctx.save();
    this.tablePath(ctx); ctx.clip();
    // もくめ
    for (let i = 0; i < 70; i++) {
      const y = rand(TABLE.tl[1], TABLE.bl[1]);
      const amp = rand(0.5, 3), f = rand(0.004, 0.012), ph = rand(TAU);
      ctx.strokeStyle = `rgba(${rand() < 0.5 ? '150,100,50' : '255,240,210'},${rand(0.05, 0.14).toFixed(3)})`;
      ctx.lineWidth = rand(0.5, 1.8);
      ctx.beginPath();
      for (let x = 150; x <= 1050; x += 12) {
        const yy = y + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.1 + ph) * amp * 0.3;
        if (x === 150) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    g = ctx.createRadialGradient(560, 380, 10, 560, 380, 260);
    g.addColorStop(0, 'rgba(255,252,235,0.28)'); g.addColorStop(1, 'rgba(255,252,235,0)');
    ctx.fillStyle = g; ctx.fillRect(150, 280, 900, 310);
    ctx.restore();
    ctx.strokeStyle = 'rgba(130,85,45,0.55)'; ctx.lineWidth = 2;
    this.tablePath(ctx); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,210,0.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(TABLE.bl[0] + 8, 579); ctx.lineTo(TABLE.br[0] - 8, 579); ctx.stroke();
    ctx.restore();
  },
  mikan(ctx, x, y, r, rot) {
    ctx.save();
    ctx.fillStyle = 'rgba(80,40,10,0.25)';
    ctx.beginPath(); ctx.ellipse(x + 3, y + r * 0.78, r * 0.95, r * 0.34, 0, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05);
    g.addColorStop(0, '#FFD173'); g.addColorStop(0.45, '#FBA126'); g.addColorStop(1, '#D86E0C');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.88, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(180,80,0,0.22)';
    for (let i = 0; i < 26; i++) {
      const a = rand(TAU), d = Math.sqrt(rand()) * r * 0.85;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.88, 0.7, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,240,0.55)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.38, r * 0.22, r * 0.13, -0.6, 0, TAU); ctx.fill();
    // へた
    const hx = x + Math.cos(rot) * r * 0.15, hy = y - r * 0.55;
    ctx.fillStyle = '#5C7A2E';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = rot + i * TAU / 5;
      ctx.lineTo(hx + Math.cos(a) * 3.6, hy + Math.sin(a) * 2.4);
      ctx.lineTo(hx + Math.cos(a + 0.6) * 1.4, hy + Math.sin(a + 0.6) * 1);
    }
    ctx.fill();
    ctx.restore();
  },
  paintMikan(ctx, cx, cy) {
    // かご
    ctx.save();
    ctx.fillStyle = 'rgba(90,50,20,0.28)';
    ctx.beginPath(); ctx.ellipse(cx + 4, cy + 18, 72, 24, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#9C6B35';
    ctx.beginPath(); ctx.ellipse(cx, cy, 66, 24, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7A4F22';
    ctx.beginPath(); ctx.ellipse(cx, cy - 2, 58, 19, 0, 0, TAU); ctx.fill();
    this.mikan(ctx, cx - 26, cy - 8, 19, 0.3);
    this.mikan(ctx, cx + 18, cy - 12, 18, 1.1);
    this.mikan(ctx, cx - 2, cy - 26, 18, 2.0);
    this.mikan(ctx, cx + 36, cy + 2, 17, 0.7);
    this.mikan(ctx, cx - 6, cy + 4, 19, 2.6);
    // まえのふち
    ctx.beginPath(); ctx.ellipse(cx, cy, 66, 24, 0, 0.05, Math.PI - 0.05);
    ctx.ellipse(cx, cy + 10, 60, 20, 0, Math.PI - 0.05, 0.05, true);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, cy, 0, cy + 30);
    g.addColorStop(0, '#C38E52'); g.addColorStop(1, '#93622F');
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(80,45,15,0.45)'; ctx.lineWidth = 1.2;
    for (let x = cx - 70; x < cx + 70; x += 6) {
      ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + 8, cy + 32); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#D8A86C'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(cx, cy, 65, 23, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  },
  paintTea(ctx, x, y) {
    ctx.save();
    ctx.fillStyle = 'rgba(80,40,15,0.28)';
    ctx.beginPath(); ctx.ellipse(x + 6, y + 2, 30, 10, 0, 0, TAU); ctx.fill();
    const top = y - 46;
    let g = ctx.createLinearGradient(x - 24, 0, x + 24, 0);
    g.addColorStop(0, '#C9D7C2'); g.addColorStop(0.35, '#A9BFA4'); g.addColorStop(1, '#6E8A70');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 23, top);
    ctx.lineTo(x - 20, y - 6);
    ctx.quadraticCurveTo(x, y + 4, x + 20, y - 6);
    ctx.lineTo(x + 23, top);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(80,95,70,0.35)';
    ctx.fillRect(x - 23, top + 8, 46, 4);
    // ふち・お茶
    ctx.fillStyle = '#DCE6D6';
    ctx.beginPath(); ctx.ellipse(x, top, 23, 8, 0, 0, TAU); ctx.fill();
    g = ctx.createRadialGradient(x - 4, top - 1, 1, x, top, 20);
    g.addColorStop(0, '#D8C969'); g.addColorStop(1, '#A39434');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, top + 0.5, 19.5, 6.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(x - 15, top + 18, 2.5, 10, 0, 0, TAU); ctx.fill();
    ctx.restore();
  },

  // ---- まどの外（ゆうがた→よる、ゆき）----
  initSky() {
    let x = WIN.x0 - 10;
    while (x < WIN.x1 + 10) {
      const w = rand(46, 80), h = rand(22, 40);
      const wins = [];
      const n = 1 + (rand() < 0.6 ? 1 : 0);
      for (let i = 0; i < n; i++) wins.push({ x: rand(8, w - 18), y: rand(8, h - 12), on: rand(0.15, 0.9) });
      this.houses.push({ x, w, h, rh: rand(12, 20), tone: rand(-12, 12), wins });
      x += w + rand(2, 14);
    }
    for (let i = 0; i < 80; i++) {
      this.flakes.push({ x: rand(WIN.x0, WIN.x1), y: rand(WIN.y0, WIN.y1), r: rand(0.8, 2.4), v: 0, ph: rand(TAU) });
      const f = this.flakes[i]; f.v = 10 + f.r * 12;
    }
    for (let i = 0; i < 4; i++) this.clouds.push({ x: rand(WIN.x0, WIN.x1), y: rand(64, 130), w: rand(60, 120), v: rand(2, 5) });
  },
  drawSky(ctx, t, dt) {
    const p = clamp(t / 170, 0, 1);
    const top = mixc([243, 170, 140], [66, 72, 136], p);
    const mid = mixc([250, 200, 156], [150, 112, 160], p);
    const low = mixc([255, 226, 176], [236, 160, 130], p * 0.85);
    const g = ctx.createLinearGradient(0, WIN.y0, 0, WIN.y1);
    g.addColorStop(0, css(top)); g.addColorStop(0.55, css(mid)); g.addColorStop(1, css(low));
    ctx.fillStyle = g;
    ctx.fillRect(WIN.x0 - 4, WIN.y0 - 4, WIN.x1 - WIN.x0 + 8, WIN.y1 - WIN.y0 + 8);
    // ほし
    if (p > 0.55) {
      for (let i = 0; i < 14; i++) {
        const sx = WIN.x0 + ((i * 97.3) % (WIN.x1 - WIN.x0)), sy = WIN.y0 + 8 + ((i * 53.7) % 70);
        const a = (p - 0.55) * 2 * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 2.1));
        ctx.fillStyle = `rgba(255,250,230,${(a * 0.8).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(sx, sy, 1, 0, TAU); ctx.fill();
      }
    }
    // おひさま
    const sy = 168 + p * 70;
    const sg = ctx.createRadialGradient(214, sy, 4, 214, sy, 70);
    sg.addColorStop(0, `rgba(255,246,210,${(0.95 - p * 0.6).toFixed(3)})`);
    sg.addColorStop(0.25, `rgba(255,210,150,${(0.5 - p * 0.35).toFixed(3)})`);
    sg.addColorStop(1, 'rgba(255,200,150,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
    // くも
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x - c.w > WIN.x1) c.x = WIN.x0 - c.w;
      const cc = mixc([255, 214, 190], [120, 100, 150], p);
      ctx.fillStyle = css(cc, 0.55);
      ctx.beginPath(); ctx.ellipse(c.x, c.y, c.w / 2, 7, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(c.x - c.w * 0.12, c.y - 5, c.w * 0.22, 6, 0, 0, TAU); ctx.fill();
    }
    // でんちゅう・でんせん
    ctx.strokeStyle = css(mixc([110, 90, 100], [40, 38, 60], p), 0.8); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(WIN.x0, 120); ctx.quadraticCurveTo(300, 140, 430, 110); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(WIN.x0, 128); ctx.quadraticCurveTo(300, 150, 430, 118); ctx.stroke();
    ctx.fillStyle = css(mixc([110, 90, 100], [40, 38, 60], p));
    ctx.fillRect(428, 100, 5, 130);
    ctx.fillRect(418, 108, 25, 3);
    // いえ
    const base = WIN.y1 + 2;
    for (const h of this.houses) {
      const wall = mixc([150 + h.tone, 140 + h.tone, 160 + h.tone], [70 + h.tone, 70, 98], p);
      const roof = mixc([110, 90, 110], [44, 42, 66], p);
      const y0 = base - h.h;
      ctx.fillStyle = css(wall);
      ctx.fillRect(h.x, y0, h.w, h.h + 4);
      ctx.fillStyle = css(roof);
      ctx.beginPath(); ctx.moveTo(h.x - 5, y0 + 2); ctx.lineTo(h.x + h.w / 2, y0 - h.rh); ctx.lineTo(h.x + h.w + 5, y0 + 2); ctx.fill();
      ctx.fillStyle = '#F6F3F8';
      ctx.beginPath();
      ctx.moveTo(h.x - 5, y0 + 2); ctx.lineTo(h.x + h.w / 2, y0 - h.rh); ctx.lineTo(h.x + h.w + 5, y0 + 2);
      ctx.lineTo(h.x + h.w + 3, y0 + 4); ctx.lineTo(h.x + h.w / 2, y0 - h.rh + 5); ctx.lineTo(h.x - 3, y0 + 4);
      ctx.fill();
      for (const w of h.wins) {
        const on = p > w.on * 0.8;
        ctx.fillStyle = on ? '#FFD983' : css(mixc(wall, [60, 60, 80], 0.3));
        ctx.fillRect(h.x + w.x, y0 + w.y, 9, 7);
        if (on) {
          ctx.fillStyle = 'rgba(255,210,120,0.25)';
          ctx.fillRect(h.x + w.x - 3, y0 + w.y - 3, 15, 13);
        }
      }
    }
    // ゆき
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const f of this.flakes) {
      f.y += f.v * dt;
      f.x += Math.sin(t * 0.9 + f.ph) * 8 * dt + 3 * dt;
      if (f.y > WIN.y1 + 4) { f.y = WIN.y0 - 4; f.x = rand(WIN.x0 - 20, WIN.x1); }
      if (f.x > WIN.x1 + 4) f.x = WIN.x0 - 4;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill();
    }
  },
};

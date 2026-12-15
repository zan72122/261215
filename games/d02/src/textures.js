// キャンバスで描く質感テクスチャ（画像ファイルなし）
import * as THREE from 'three';
import { GROOVES, TILE_COLORS } from './config.js';

export function rand(seed) {
  let s = seed | 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function toTex(c, { srgb = true, repeat = false, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(rgb, a, k = 1) {
  return `rgba(${Math.round(Math.min(255, rgb[0] * k))},${Math.round(Math.min(255, rgb[1] * k))},${Math.round(Math.min(255, rgb[2] * k))},${a})`;
}

function smooth(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// 高さマップ → 法線マップ
function normalCanvas(hm, w, h, strength, wrap = true) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  const img = g.createImageData(w, h), d = img.data;
  const at = (x, y) => {
    if (wrap) { x = (x + w) % w; y = (y + h) % h; }
    else { x = Math.min(w - 1, Math.max(0, x)); y = Math.min(h - 1, Math.max(0, y)); }
    return hm[y * w + x];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let nx = (at(x - 1, y) - at(x + 1, y)) * strength;
      let ny = (at(x, y + 1) - at(x, y - 1)) * strength;
      let nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i = (y * w + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// 石の地肌（斑点・ゆらぎ）
function stoneBase(g, S, baseHex, R, { speck = 900, veins = false, blotch = 1 } = {}) {
  const rgb = hexToRgb(baseHex);
  g.fillStyle = baseHex;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 16; i++) {
    const x = R() * S, y = R() * S, r = S * (0.12 + R() * 0.3);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const light = R() < 0.5;
    gr.addColorStop(0, light ? `rgba(255,255,255,${0.07 * blotch})` : `rgba(0,0,0,${0.045 * blotch})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
  }
  for (let i = 0; i < speck; i++) {
    const x = R() * S, y = R() * S, r = 0.4 + R() * R() * 1.8;
    const k = R() < 0.6 ? 0.72 + R() * 0.15 : 1.08 + R() * 0.1;
    g.fillStyle = rgba(rgb, 0.25 + R() * 0.45, k);
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  if (veins) {
    for (let i = 0; i < 5; i++) {
      g.strokeStyle = R() < 0.5 ? 'rgba(170,160,145,0.20)' : 'rgba(255,255,255,0.35)';
      g.lineWidth = 0.6 + R() * 1.4;
      g.beginPath();
      let x = R() * S, y = R() * S;
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        const nx = x + (R() - 0.3) * S * 0.5, ny = y + (R() - 0.5) * S * 0.5;
        g.quadraticCurveTo(x + (R() - 0.5) * 60, y + (R() - 0.5) * 60, nx, ny);
        x = nx; y = ny;
      }
      g.stroke();
    }
  }
}

// 楽譜タイルの面（色・法線・溝の光マスク）
export function makeTileFace(state) {
  const S = 256;
  const R = rand(11 + state * 97);
  const col = TILE_COLORS[state];
  const c = makeCanvas(S, S), g = c.getContext('2d');
  stoneBase(g, S, col.base, R, { speck: state === 0 ? 500 : 900, veins: state === 0, blotch: 0.45 });

  const n = GROOVES[state];
  const gw = (n === 1 ? 0.10 : n === 2 ? 0.085 : 0.07) * S;
  const hm = new Float32Array(S * S);
  const mask = makeCanvas(S, S), mg = mask.getContext('2d');
  mg.fillStyle = '#000'; mg.fillRect(0, 0, S, S);
  const grooveRgb = hexToRgb(col.groove);

  for (let k = 0; k < n; k++) {
    const cx = ((k + 0.5) / n) * S;
    // 溝の中の陰
    const lg = g.createLinearGradient(cx - gw / 2, 0, cx + gw / 2, 0);
    lg.addColorStop(0, rgba(grooveRgb, 0.95, 0.75));
    lg.addColorStop(0.25, rgba(grooveRgb, 0.95, 1.0));
    lg.addColorStop(0.75, rgba(grooveRgb, 0.95, 1.12));
    lg.addColorStop(1, rgba(grooveRgb, 0.9, 1.25));
    g.fillStyle = lg;
    g.fillRect(cx - gw / 2, 3, gw, S - 6);
    // 光マスク
    const mgr = mg.createLinearGradient(cx - gw, 0, cx + gw, 0);
    mgr.addColorStop(0, 'rgba(255,255,255,0)');
    mgr.addColorStop(0.3, 'rgba(255,255,255,0.9)');
    mgr.addColorStop(0.5, 'rgba(255,255,255,1)');
    mgr.addColorStop(0.7, 'rgba(255,255,255,0.9)');
    mgr.addColorStop(1, 'rgba(255,255,255,0)');
    mg.fillStyle = mgr;
    mg.fillRect(cx - gw, 4, gw * 2, S - 8);
  }
  // 高さ：溝と面取り
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let hgt = 0;
      const ex = Math.min(x, S - 1 - x), ey = Math.min(y, S - 1 - y);
      const e = Math.min(ex, ey);
      hgt -= (1 - smooth(0, 6, e)) * 2.2;
      for (let k = 0; k < n; k++) {
        const cx = ((k + 0.5) / n) * S;
        const t = Math.abs(x + 0.5 - cx) / (gw / 2);
        if (t < 1.3 && ey > 2) hgt -= (1 - smooth(0.55, 1.05, t)) * 3.2;
      }
      hm[y * S + x] = hgt;
    }
  }
  const nc = normalCanvas(hm, S, S, 0.9, false);
  return {
    map: toTex(c),
    normalMap: toTex(nc, { srgb: false }),
    emissiveMap: toTex(mask),
  };
}

// 周りの床（グレーがかった石、1枚1m、目地つき）
export function makeFloorTex() {
  const S = 256, R = rand(5);
  const c = makeCanvas(S, S), g = c.getContext('2d');
  stoneBase(g, S, '#DDD5C6', R, { speck: 1400, blotch: 0.35 });
  g.fillStyle = '#B4AC9D';
  g.fillRect(0, 0, S, 3); g.fillRect(0, 0, 3, S);
  const hm = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const e = Math.min(x, y, S - x, S - y);
    hm[y * S + x] = -(1 - smooth(0, 6, e)) * 2.5;
  }
  return {
    map: toTex(c, { repeat: true }),
    normalMap: toTex(normalCanvas(hm, S, S, 0.8), { srgb: false, repeat: true }),
  };
}

// スーツケースの殻の縦リブ
export function makeRibNormal() {
  const W = 128, H = 16, hm = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    hm[y * W + x] = Math.pow(Math.abs(Math.sin((x / W) * Math.PI * 5)), 0.6) * 3;
  }
  const t = toTex(normalCanvas(hm, W, H, 0.6), { srgb: false, repeat: true });
  return t;
}

export function makeBlobTex() {
  const S = 128, c = makeCanvas(S, S), g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(40,30,20,0.55)');
  gr.addColorStop(0.45, 'rgba(40,30,20,0.32)');
  gr.addColorStop(1, 'rgba(40,30,20,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return toTex(c);
}

// 溝が光るときの細い光
export function makeGlowTex() {
  const W = 32, H = 128, c = makeCanvas(W, H), g = c.getContext('2d');
  const img = g.createImageData(W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x + 0.5) / W * 2 - 1, v = (y + 0.5) / H * 2 - 1;
    const a = Math.exp(-u * u * 7) * (1 - smooth(0.55, 1.0, Math.abs(v)));
    const i = (y * W + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = 255 * a; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return toTex(c);
}

export function makeRingTex() {
  const S = 256, c = makeCanvas(S, S), g = c.getContext('2d');
  const img = g.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const r = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2) / (S / 2);
    const a = Math.exp(-Math.pow((r - 0.78) / 0.07, 2)) * 0.9 + 0.06 * Math.exp(-Math.pow(r / 0.5, 2));
    const i = (y * S + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = Math.min(255, 255 * a); d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return toTex(c);
}

// 壁のパネル
export function makeWallTex() {
  const W = 256, H = 256, R = rand(9);
  const c = makeCanvas(W, H), g = c.getContext('2d');
  stoneBase(g, W, '#F2EDE4', R, { speck: 60, blotch: 0.15 });
  g.fillStyle = 'rgba(150,140,125,0.55)';
  g.fillRect(0, 0, 2, H);
  g.fillStyle = 'rgba(150,140,125,0.35)';
  g.fillRect(0, 0, W, 2);
  return toTex(c, { repeat: true });
}

// 窓に差す日だまり
export function makeSunTex() {
  const W = 64, H = 128, c = makeCanvas(W, H), g = c.getContext('2d');
  const img = g.createImageData(W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x + 0.5) / W, v = (y + 0.5) / H;
    const a = smooth(0, 0.12, u) * smooth(0, 0.12, 1 - u) * smooth(0, 0.08, v) * smooth(0, 0.35, 1 - v);
    const i = (y * W + x) * 4;
    d[i] = 255 * a; d[i + 1] = 240 * a; d[i + 2] = 205 * a; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return toTex(c);
}

// 到着口の上のピクトグラム（飛行機が降りてくる絵）
export function makeSignTex() {
  const W = 512, H = 160, c = makeCanvas(W, H), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#24436E'); gr.addColorStop(1, '#1B3557');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = '#FFD23F';
  g.fillRect(0, H - 10, W, 10);
  g.save();
  g.translate(W / 2 - 10, H / 2 - 6);
  g.rotate(0.38);
  g.fillStyle = '#FFFFFF';
  // 胴体
  g.beginPath();
  g.ellipse(0, 0, 70, 11, 0, 0, Math.PI * 2);
  g.fill();
  // 主翼
  g.beginPath();
  g.moveTo(-8, -6); g.lineTo(-30, -52); g.lineTo(-14, -52); g.lineTo(22, -4);
  g.lineTo(22, 4); g.lineTo(-14, 52); g.lineTo(-30, 52); g.lineTo(-8, 6); g.closePath();
  g.fill();
  // 尾翼
  g.beginPath();
  g.moveTo(-50, -4); g.lineTo(-66, -26); g.lineTo(-58, -26); g.lineTo(-40, -3); g.closePath();
  g.moveTo(-50, 4); g.lineTo(-66, 26); g.lineTo(-58, 26); g.lineTo(-40, 3); g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = '#FFFFFF';
  g.fillRect(W / 2 - 110, H - 32, 220, 7);
  return toTex(c);
}

// 観葉植物（アレカヤシ）の葉
export function makeFrondTex() {
  const W = 128, H = 256, R = rand(21), c = makeCanvas(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.strokeStyle = '#5E7F2E'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(W / 2, H); g.quadraticCurveTo(W / 2 + 6, H / 2, W / 2, 4); g.stroke();
  for (let i = 0; i < 26; i++) {
    const t = i / 26, y = H - t * (H - 10), len = (1 - t * 0.7) * (W * 0.46);
    for (const sgn of [-1, 1]) {
      const gr = 70 + Math.floor(R() * 50);
      g.fillStyle = `rgb(${40 + R() * 25},${gr + 40},${40 + R() * 20})`;
      g.beginPath();
      g.moveTo(W / 2, y);
      g.quadraticCurveTo(W / 2 + sgn * len * 0.6, y - 8, W / 2 + sgn * len, y + 10 + t * 8);
      g.quadraticCurveTo(W / 2 + sgn * len * 0.5, y + 2, W / 2, y + 3);
      g.fill();
    }
  }
  const t = toTex(c);
  return t;
}

// 壁の大きな写真パネル（沖縄の海）
export function makeSeaPanelTex() {
  const W = 1024, H = 192, R = rand(33), c = makeCanvas(W, H), g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, H * 0.45);
  sky.addColorStop(0, '#5AAFE8'); sky.addColorStop(1, '#BFE4F6');
  g.fillStyle = sky; g.fillRect(0, 0, W, H * 0.45);
  // 雲
  for (let i = 0; i < 9; i++) {
    const x = R() * W, y = 18 + R() * 40, r = 14 + R() * 22;
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 2);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  }
  // 海（沖はこい青、手前はエメラルド）
  const sea = g.createLinearGradient(0, H * 0.45, 0, H * 0.78);
  sea.addColorStop(0, '#1F6FB2'); sea.addColorStop(0.35, '#2B9CC4'); sea.addColorStop(0.75, '#3FCBC6'); sea.addColorStop(1, '#8FE3D2');
  g.fillStyle = sea; g.fillRect(0, H * 0.45, W, H * 0.33);
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5;
  for (let i = 0; i < 40; i++) {
    const y = H * (0.5 + R() * 0.26), x = R() * W, l = 20 + R() * 60;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke();
  }
  // 白い砂浜と波打ちぎわ
  g.fillStyle = '#F4EBD6';
  g.beginPath(); g.moveTo(0, H * 0.8);
  for (let x = 0; x <= W; x += 32) g.lineTo(x, H * 0.78 + Math.sin(x * 0.012) * 6);
  g.lineTo(W, H); g.lineTo(0, H); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3;
  g.beginPath();
  for (let x = 0; x <= W; x += 32) g.lineTo(x, H * 0.785 + Math.sin(x * 0.012) * 6);
  g.stroke();
  return toTex(c);
}

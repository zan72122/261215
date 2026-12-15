'use strict';
// ---- 共通：座標・レイヤー・色 ----
const W = 1194, H = 834, TAU = Math.PI * 2;
const G = { t: 0, dt: 0, S: 1, ox: 0, oy: 0, dpr: 1, vw: 0, vh: 0, L: {}, lastInput: 0 };

const rand = (a, b) => (a === undefined ? Math.random() : b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
function noise1(x) {
  return (Math.sin(x * 1.13) * 0.5 + Math.sin(x * 2.71 + 1.3) * 0.3 + Math.sin(x * 5.17 + 4.1) * 0.2);
}
function hex2rgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixc(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
function css(c, a) {
  return a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
}

// ---- 毛糸の色 ----
const CREAM = '#F2E8D6';
const PALETTES = [
  ['#E04A4F', '#F18A2B', '#F5C640', '#67B957', '#3D97D3', '#7B62C6', '#EC79AB'],
  ['#F47A78', '#FFB062', '#FFDC6E', '#93D17A', '#6FC0E6', '#A891DE', '#F5A3C5'],
  ['#D9534F', '#2E9C8F', '#F2B134', '#4F7FD0', '#E96F92', '#8AC062', '#9A6BC9'],
];
const YC = []; // index -> {rgb, base, dark, deep, light}
const YC_MAP = {};
function yarnIndex(hex) {
  if (YC_MAP[hex] !== undefined) return YC_MAP[hex];
  const b = hex2rgb(hex);
  const o = {
    hex, rgb: b,
    base: css(b),
    dark: css(mixc(b, [70, 30, 40], 0.42)),
    deep: css(mixc(b, [40, 15, 25], 0.62)),
    light: css(mixc(b, [255, 252, 240], 0.5)),
    fuzz: css(mixc(b, [255, 250, 240], 0.35), 0.45),
    halo: css(mixc(b, [255, 250, 240], 0.3), 0.17),
  };
  // 山の高いところほど明るく（ランプの光）
  o.lv = [0, 0.1, 0.2].map((t) => {
    const c = mixc(b, [255, 250, 236], t);
    return {
      base: css(c), dark: css(mixc(c, [70, 30, 40], 0.4)), light: css(mixc(c, [255, 252, 240], 0.5)),
      halo: css(mixc(c, [255, 250, 240], 0.3), 0.17),
    };
  });
  YC.push(o);
  YC_MAP[hex] = YC.length - 1;
  return YC.length - 1;
}
yarnIndex(CREAM);
PALETTES.forEach((p) => p.forEach(yarnIndex));

// ---- レイヤー ----
function makeCanvas(id, z) {
  const c = document.createElement('canvas');
  c.id = id;
  c.style.zIndex = z;
  document.getElementById('stage').appendChild(c);
  return { c, ctx: c.getContext('2d') };
}
function offscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
function setT(ctx) {
  const k = G.S * G.dpr;
  ctx.setTransform(k, 0, 0, k, G.ox * G.dpr, G.oy * G.dpr);
}
function clearLayer(ctx) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}
const WIN = { x0: 122, y0: 52, x1: 468, y1: 226 }; // 窓ガラスの内側

function setupLayers() {
  G.L.sky = makeCanvas('sky', 0);
  G.L.bg = makeCanvas('bg', 1);
  G.L.knit = makeCanvas('knit', 2);
  G.L.pile = makeCanvas('pile', 3);
  G.L.fx = makeCanvas('fx', 5);
}
function sizeLayers() {
  G.dpr = Math.min(window.devicePixelRatio || 1, 2);
  G.vw = window.innerWidth;
  G.vh = window.innerHeight;
  G.S = Math.min(G.vw / W, G.vh / H);
  G.ox = (G.vw - W * G.S) / 2;
  G.oy = (G.vh - H * G.S) / 2;
  for (const k of ['bg', 'knit', 'pile', 'fx']) {
    const L = G.L[k];
    L.c.width = Math.round(G.vw * G.dpr);
    L.c.height = Math.round(G.vh * G.dpr);
    L.c.style.width = G.vw + 'px';
    L.c.style.height = G.vh + 'px';
    setT(L.ctx);
  }
  // 空は窓の大きさだけ
  const sk = G.L.sky, sd = Math.min(G.dpr, 1.5);
  const pw = (WIN.x1 - WIN.x0 + 8) * G.S, ph = (WIN.y1 - WIN.y0 + 8) * G.S;
  sk.c.width = Math.round(pw * sd);
  sk.c.height = Math.round(ph * sd);
  sk.c.style.width = pw + 'px';
  sk.c.style.height = ph + 'px';
  sk.c.style.left = G.ox + (WIN.x0 - 4) * G.S + 'px';
  sk.c.style.top = G.oy + (WIN.y0 - 4) * G.S + 'px';
  const k = G.S * sd;
  sk.ctx.setTransform(k, 0, 0, k, -(WIN.x0 - 4) * k, -(WIN.y0 - 4) * k);
}
function toDesign(e) {
  return { x: (e.clientX - G.ox) / G.S, y: (e.clientY - G.oy) / G.S };
}

// ---- ノイズテクスチャ（しっくい・たたみ・フェルト用）----
function noiseCanvas(size, alpha, dark) {
  const c = offscreen(size, size), x = c.getContext('2d');
  const img = x.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = Math.random();
    const d = dark ? 0 : 255;
    img.data[i * 4] = d; img.data[i * 4 + 1] = d; img.data[i * 4 + 2] = d;
    img.data[i * 4 + 3] = v * alpha * 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}

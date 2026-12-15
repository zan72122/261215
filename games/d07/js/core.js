'use strict';
// ---------- d07 core: math, geometry, views, images ----------
const D = window.D07DATA;
const QS = new URLSearchParams(location.search);
const SPEED = Math.max(0.1, +QS.get('speed') || 1);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeIO = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeOutBack = t => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const RND = rng(20261214);
const rr = (a, b) => a + (b - a) * RND();
const pick = a => a[(RND() * a.length) | 0];

// Web Mercator, zoom 8 pixel coordinates = "world" units
const W8 = 65536;
const LX = lon => (lon + 180) / 360 * W8;
const LY = lat => { const p = lat * Math.PI / 180; return (1 - Math.log(Math.tan(Math.PI / 4 + p / 2)) / Math.PI) / 2 * W8; };
const LL = (lon, lat) => ({ x: LX(lon), y: LY(lat) });

// ---------- geometry ----------
function toPts(a) { const p = []; for (let i = 0; i < a.length; i += 2) p.push({ x: a[i], y: a[i + 1] }); return p; }
function pathOf(pts) { const p = new Path2D(); p.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) p.lineTo(pts[i].x, pts[i].y); p.closePath(); return p; }
const GEO = {
  main: toPts(D.geo.main),
  islands: D.geo.hkIslands.map(toPts),
  jp: D.geo.jp.map(toPts),
};
GEO.mainPath = pathOf(GEO.main);
GEO.hkPath = new Path2D(); GEO.hkPath.addPath(GEO.mainPath); GEO.islands.forEach(p => GEO.hkPath.addPath(pathOf(p)));
GEO.islandPath = new Path2D(); GEO.islands.forEach(p => GEO.islandPath.addPath(pathOf(p)));
GEO.jpPath = new Path2D(); GEO.jp.forEach(p => GEO.jpPath.addPath(pathOf(p)));
(function () {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ax = 0, ay = 0, A = 0;
  const m = GEO.main;
  for (let i = 0; i < m.length; i++) {
    const p = m[i], q = m[(i + 1) % m.length];
    x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
    const c = p.x * q.y - q.x * p.y; A += c; ax += (p.x + q.x) * c; ay += (p.y + q.y) * c;
  }
  GEO.mb = { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
  GEO.mc = { x: ax / (3 * A), y: ay / (3 * A) };
})();
function pointInPoly(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
function onHokkaido(x, y) {
  if (pointInPoly(GEO.main, x, y)) return true;
  for (const p of GEO.islands) if (pointInPoly(p, x, y)) return true;
  return false;
}

// ---------- canvas / views ----------
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, QUAL = 1;
const VIEW = { board: null, zoom: null, cur: null };
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function fitView(x0, y0, x1, y1, margin, shiftX, shiftY) {
  const s = Math.min(W * margin / (x1 - x0), H * margin / (y1 - y0));
  return { cx: (x0 + x1) / 2 - (shiftX || 0) * W / s, cy: (y0 + y1) / 2 - (shiftY || 0) * H / s, s };
}
function computeViews() {
  const land = W / H > 1.05;
  // whole Japan (Kyushu .. Hokkaido)
  const a = LL(128.9, 45.75), b = LL(146.4, 30.95);
  VIEW.board = land ? fitView(a.x, a.y, b.x, b.y, 0.93, -0.075, 0.0) : fitView(a.x, a.y, b.x, b.y, 0.95, 0, -0.1);
  const m = GEO.mb;
  VIEW.zoom = fitView(m.x0 - 25, m.y0 - 10, m.x1 + 25, m.y1 + 10, land ? 0.93 : 0.96, 0, land ? 0.005 : 0);
}
function applyView(c, v, extra) {
  const k = DPR * (extra || 1);
  c.setTransform(k * v.s, 0, 0, k * v.s, k * (W / 2 - v.cx * v.s), k * (H / 2 - v.cy * v.s));
}
function w2s(v, x, y) { return { x: (x - v.cx) * v.s + W / 2, y: (y - v.cy) * v.s + H / 2 }; }
function s2w(v, x, y) { return { x: (x - W / 2) / v.s + v.cx, y: (y - H / 2) / v.s + v.cy }; }
function viewLerp(a, b, e) {
  const s = Math.exp(lerp(Math.log(a.s), Math.log(b.s), e));
  const f = (s - a.s) / (b.s - a.s || 1);
  return { cx: lerp(a.cx, b.cx, f), cy: lerp(a.cy, b.cy, f), s };
}

// ---------- images ----------
function loadImg(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
}
function imgData(im, w, h) {
  const c = mkCanvas(w || im.width, h || im.height), g = c.getContext('2d');
  g.drawImage(im, 0, 0, c.width, c.height);
  return g.getImageData(0, 0, c.width, c.height);
}
// halve repeatedly for good-quality downscaling
function downscale(src, scale) {
  let c = src, w = src.width, h = src.height;
  while (w * 0.5 > src.width * scale * 1.01) {
    const n = mkCanvas(w / 2, h / 2); n.getContext('2d').drawImage(c, 0, 0, n.width, n.height); c = n; w = n.width; h = n.height;
  }
  const n = mkCanvas(src.width * scale, src.height * scale); n.getContext('2d').drawImage(c, 0, 0, n.width, n.height);
  return n;
}

// ---------- wood texture ----------
function makeWood(size, base, seed, ring) {
  const c = mkCanvas(size, size), g = c.getContext('2d');
  const id = g.createImageData(size, size), d = id.data, r = rng(seed);
  const N = 64, grid = new Float32Array(N * N); for (let i = 0; i < grid.length; i++) grid[i] = r();
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), tx = x - xi, ty = y - yi;
    const a = grid[((yi & 63) * N) + (xi & 63)], b = grid[((yi & 63) * N) + ((xi + 1) & 63)];
    const c2 = grid[(((yi + 1) & 63) * N) + (xi & 63)], e = grid[(((yi + 1) & 63) * N) + ((xi + 1) & 63)];
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return lerp(lerp(a, b, sx), lerp(c2, e, sx), sy);
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * 64, v = y / size * 64;
    const n = noise(u * 0.25, v * 0.06) * 2 + noise(u * 0.9, v * 0.2) * 0.6;
    const gr = Math.sin((u * 0.9 + n * (ring || 3.2)) * 1.7);
    const fine = noise(u * 6, v * 0.8) * 0.5 + noise(u * 14, v * 3) * 0.25;
    const k = 1 + gr * 0.055 - fine * 0.08 + (n - 1) * 0.05;
    const i = (y * size + x) * 4;
    d[i] = base[0] * k; d[i + 1] = base[1] * k; d[i + 2] = base[2] * k; d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  return c;
}

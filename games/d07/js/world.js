'use strict';
// ---------- d07 world: Hokkaido season textures, snow, wet ground, traces ----------
// Season indices
const WIN = 0, SPR = 1, SUM = 2, AUT = 3;

// Self-contained: runs inside a Web Worker (or on the main thread as fallback).
function computeSeasons(inp) {
  const { w, h, shade, elev, mask, cities, marsh, flat } = inp;
  const N = w * h;
  function rngf(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function noise(ww, hh, cell, seed) {
    const gw = Math.ceil(ww / cell) + 2, gh = Math.ceil(hh / cell) + 2, r = rngf(seed);
    const g = new Float32Array(gw * gh); for (let i = 0; i < g.length; i++) g[i] = r();
    const out = new Float32Array(ww * hh);
    for (let y = 0; y < hh; y++) {
      const fy = y / cell, y0 = fy | 0; let ty = fy - y0; ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < ww; x++) {
        const fx = x / cell, x0 = fx | 0; let tx = fx - x0; tx = tx * tx * (3 - 2 * tx);
        const i0 = y0 * gw + x0, i1 = i0 + gw;
        const a = g[i0] + (g[i0 + 1] - g[i0]) * tx, b = g[i1] + (g[i1 + 1] - g[i1]) * tx;
        out[y * ww + x] = a + (b - a) * ty;
      }
    }
    return out;
  }
  const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const sm = (a, b, v) => { let t = (v - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
  const nA = noise(w, h, 46, 11), nB = noise(w, h, 13, 12), nC = noise(w, h, 5, 13), nD = noise(w, h, 3, 14);
  const E = new Float32Array(N);
  for (let i = 0; i < N; i++) { const v = elev[i] / 255; E[i] = v * v * 2300; }
  const P = {
    // [winter, spring, summer, autumn]
    decid: [[126, 111, 92], [124, 158, 84], [72, 116, 50], null],
    conif: [[52, 78, 54], [66, 104, 62], [50, 88, 52], [66, 98, 60]],
    alpine: [[150, 141, 128], [142, 131, 110], [132, 140, 96], [178, 104, 62]],
    fields: [
      [[165, 150, 128], [152, 138, 118], [174, 160, 138], [158, 146, 126]],
      [[150, 116, 80], [133, 103, 72], [163, 186, 98], [124, 156, 70], [170, 132, 90], [140, 170, 84]],
      [[120, 162, 60], [96, 144, 52], [206, 184, 92], [142, 176, 74], [86, 128, 48], [172, 192, 92], [112, 152, 58]],
      [[206, 172, 88], [182, 144, 86], [152, 114, 76], [216, 190, 104], [124, 150, 72], [196, 158, 84]],
    ],
    belt: [[50, 78, 50], [70, 110, 60], [52, 92, 50], [204, 160, 66]],
    urban: [[176, 172, 166], [172, 168, 160], [168, 164, 156], [176, 168, 156]],
    marsh: [[170, 160, 140], [150, 156, 104], [124, 156, 88], [182, 156, 96]],
    autumn: [[0.3, [178, 96, 54]], [0.42, [194, 126, 62]], [0.52, [200, 154, 74]], [0.62, [176, 150, 82]], [0.74, [132, 134, 72]]],
  };
  const tex = [0, 1, 2, 3].map(() => new Uint8ClampedArray(N * 4));
  const col = [0, 0, 0], ac = [0, 0, 0];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, a = mask[i];
      if (a === 0) continue;
      const e = E[i];
      const ex = E[i + (x < w - 1 ? 1 : 0)] - E[i - (x > 0 ? 1 : 0)];
      const ey = E[i + (y < h - 1 ? w : 0)] - E[i - (y > 0 ? w : 0)];
      const g = Math.abs(ex) + Math.abs(ey);
      const sh = shade[i] / 255 / flat;
      let f = 0.4 + 0.6 * sh; f = f < 0.25 ? 0.25 : f > 1.38 ? 1.38 : f;
      const farm = sm(260, 90, e) * sm(46, 14, g) * sm(0.3, 0.55, nA[i] * 0.8 + nB[i] * 0.2);
      const alp = sm(1380, 1680, e + (nB[i] - 0.5) * 160);
      const conP = 0.36 + 0.26 * sm(220, 950, e);
      const cv = nC[i] * 0.4 + nB[i] * 0.25 + nA[i] * 0.35, conW = sm(conP + 0.05, conP - 0.05, cv);
      const tone = 0.9 + nB[i] * 0.16 + (nD[i] - 0.5) * 0.12;
      // fields
      const fy = Math.floor(y / 6), off = (fy & 1) * 4, fxp = x + off, fx = Math.floor(fxp / 7);
      const hv = hash(fx, fy);
      const beltV = (fxp % 7 === 0 && hash(fx, fy + 999) < 0.35) || (y % 6 === 0 && hash(fx + 77, fy) < 0.25);
      // city / marsh weights
      let urb = 0;
      for (let c = 0; c < cities.length; c++) {
        const C = cities[c], dx = x - C[0], dy = y - C[1], d = Math.sqrt(dx * dx + dy * dy);
        if (d < C[2]) urb = Math.max(urb, sm(C[2], C[2] * 0.35, d) * (0.55 + 0.6 * nC[i]));
      }
      urb = urb > 1 ? 1 : urb;
      let mar = 0;
      { const dx = x - marsh[0], dy = y - marsh[1], d = Math.sqrt(dx * dx + dy * dy); mar = sm(marsh[2], marsh[2] * 0.4, d) * sm(60, 20, e); }
      for (let s = 0; s < 4; s++) {
        let c;
        if (s === AUT_) {
          const k = nA[i] * 0.45 + nB[i] * 0.45 + nD[i] * 0.1, A = P.autumn;
          let j = 0; while (j < A.length - 2 && k > A[j + 1][0]) j++;
          const u = Math.min(1, Math.max(0, (k - A[j][0]) / (A[j + 1][0] - A[j][0])));
          ac[0] = A[j][1][0] + (A[j + 1][1][0] - A[j][1][0]) * u; ac[1] = A[j][1][1] + (A[j + 1][1][1] - A[j][1][1]) * u; ac[2] = A[j][1][2] + (A[j + 1][1][2] - A[j][1][2]) * u;
          c = ac;
        } else c = P.decid[s];
        const q0 = P.conif[s];
        col[0] = (c[0] + (q0[0] - c[0]) * conW) * tone; col[1] = (c[1] + (q0[1] - c[1]) * conW) * tone; col[2] = (c[2] + (q0[2] - c[2]) * conW) * tone;
        if (alp > 0) { const q = P.alpine[s]; col[0] += (q[0] - col[0]) * alp; col[1] += (q[1] - col[1]) * alp; col[2] += (q[2] - col[2]) * alp; }
        if (farm > 0) {
          const fl = P.fields[s], q = beltV ? P.belt[s] : fl[(hv * fl.length) | 0];
          const t2 = 0.95 + hash(fx + 5, fy + 9) * 0.1, fa = farm * 0.85;
          col[0] += (q[0] * t2 - col[0]) * fa; col[1] += (q[1] * t2 - col[1]) * fa; col[2] += (q[2] * t2 - col[2]) * fa;
        }
        if (mar > 0) { const q = P.marsh[s]; col[0] += (q[0] - col[0]) * mar; col[1] += (q[1] - col[1]) * mar; col[2] += (q[2] - col[2]) * mar; }
        urb *= 0.7;
        if (urb > 0) {
          const q = P.urban[s], grid = ((x % 4 === 0) || (y % 4 === 0)) ? 0.95 : 1.01;
          col[0] += (q[0] * grid - col[0]) * urb; col[1] += (q[1] * grid - col[1]) * urb; col[2] += (q[2] * grid - col[2]) * urb;
        }
        const T = tex[s], j = i * 4;
        const amb = f < 1 ? (1 - f) : 0;
        T[j] = col[0] * f + amb * 6; T[j + 1] = col[1] * f + amb * 14; T[j + 2] = col[2] * f + amb * 36; T[j + 3] = a;
      }
    }
  }
  // half-res snow data
  const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), HN = hw * hh;
  const order = new Float32Array(HN), dustT = new Float32Array(HN), shH = new Float32Array(HN), landA = new Uint8Array(HN);
  const nS = noise(hw, hh, 9, 21), nS2 = noise(hw, hh, 3, 22);
  const idx = [];
  for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) {
    const X = Math.min(w - 1, x * 2), Y = Math.min(h - 1, y * 2), i = Y * w + X, k = y * hw + x;
    const X1 = Math.min(w - 1, X + 1), Y1 = Math.min(h - 1, Y + 1);
    const m = (mask[i] + mask[Y * w + X1] + mask[Y1 * w + X] + mask[Y1 * w + X1]) / 4;
    if (m < 1) continue;
    landA[k] = m;
    const e = (E[i] + E[Y * w + X1] + E[Y1 * w + X] + E[Y1 * w + X1]) / 4;
    const eN = Math.sqrt(e / 2300);
    order[k] = 1.06 - eN * 1.15 + (nS[k] - 0.5) * 0.14 + (y / hh) * 0.05;
    dustT[k] = 0.55 + 0.45 * nS2[k];
    const s4 = (shade[i] + shade[Y * w + X1] + shade[Y1 * w + X] + shade[Y1 * w + X1]) / 4 / 255 / flat;
    shH[k] = Math.max(0.45, Math.min(1.25, 0.62 + 0.4 * s4));
    idx.push(k);
  }
  // quarter-res transition orders
  const qw = Math.ceil(w / 4), qh = Math.ceil(h / 4), QN = qw * qh;
  const oSpr = new Float32Array(QN), oAut = new Float32Array(QN), nQ = noise(qw, qh, 6, 31);
  for (let y = 0; y < qh; y++) for (let x = 0; x < qw; x++) {
    const i = Math.min(h - 1, y * 4) * w + Math.min(w - 1, x * 4), k = y * qw + x;
    const eN = Math.sqrt(E[i] / 2300), north = 1 - y / qh, east = x / qw;
    oSpr[k] = 0.5 * eN + 0.28 * north + 0.1 * east + 0.12 * nQ[k];
    oAut[k] = 1 - (0.62 * eN + 0.24 * north + 0.14 * nQ[k]);
  }
  return { tex, hw, hh, order, dustT, shH, landA, idx: Int32Array.from(idx), qw, qh, oSpr, oAut };
}
const AUT_ = 3;

const WORLD = {
  ready: false, hk: D.meta.hk, tex: [], lit: null,
};

function seasonWorkerSrc() {
  return 'const AUT_=3;\n' + computeSeasons.toString() +
    '\nself.onmessage=function(e){const r=computeSeasons(e.data);' +
    'self.postMessage(r,[r.tex[0].buffer,r.tex[1].buffer,r.tex[2].buffer,r.tex[3].buffer,r.order.buffer,r.dustT.buffer,r.shH.buffer,r.landA.buffer,r.idx.buffer,r.oSpr.buffer,r.oAut.buffer]);};';
}

// river and lake sketches (lon, lat)
const RIVERS = [
  [[142.88, 43.66], [142.72, 43.73], [142.55, 43.77], [142.37, 43.77], [142.2, 43.73], [142.05, 43.71], [141.93, 43.62], [141.86, 43.5], [141.8, 43.37], [141.74, 43.26], [141.66, 43.17], [141.55, 43.13], [141.46, 43.17], [141.39, 43.23], [141.36, 43.26]],
  [[142.72, 43.25], [142.84, 43.11], [142.96, 43.0], [143.1, 42.95], [143.22, 42.93], [143.36, 42.93], [143.47, 42.9], [143.56, 42.81], [143.63, 42.72], [143.67, 42.67]],
  [[142.18, 43.9], [142.34, 44.1], [142.45, 44.33], [142.38, 44.5], [142.22, 44.66], [142.02, 44.8], [141.86, 44.87], [141.76, 44.89]],
  [[144.38, 43.58], [144.43, 43.44], [144.46, 43.27], [144.41, 43.1], [144.38, 42.99]],
  [[144.68, 43.55], [144.84, 43.57], [145.0, 43.62], [145.12, 43.66]],
  [[143.6, 43.95], [143.78, 43.92], [143.95, 43.98], [144.12, 44.0], [144.26, 44.02]],
];
const LAKES = [[140.85, 42.6, 9, 8], [141.33, 42.76, 11, 7], [144.34, 43.63, 9, 7], [144.53, 43.58, 4, 3.5], [144.1, 43.45, 4, 3.5], [143.95, 44.13, 12, 4]];
const CITIES = [[141.35, 43.06, 26], [142.37, 43.77, 14], [140.73, 41.79, 12], [143.2, 42.92, 12], [144.38, 42.99, 10], [141.6, 42.64, 10], [141.0, 43.19, 7], [141.0, 42.33, 8], [144.27, 44.02, 7]];

function hkLocal(lon, lat) { const p = LL(lon, lat); return [p.x - WORLD.hk.x, p.y - WORLD.hk.y]; }

async function buildWorld(shadeImg, elevImg) {
  const hk = WORLD.hk, w = hk.w, h = hk.h;
  const sh = imgData(shadeImg, w, h).data, el = imgData(elevImg, w, h).data;
  const mc = mkCanvas(w, h), mg = mc.getContext('2d');
  mg.translate(-hk.x, -hk.y); mg.fillStyle = '#fff'; mg.fill(GEO.hkPath);
  const md = mg.getImageData(0, 0, w, h).data;
  const N = w * h, shade = new Uint8Array(N), elev = new Uint8Array(N), mask = new Uint8Array(N);
  for (let i = 0; i < N; i++) { shade[i] = sh[i * 4]; elev[i] = el[i * 4]; mask[i] = md[i * 4 + 3]; }
  WORLD.maskCanvas = mc;
  const cities = CITIES.map(c => { const p = hkLocal(c[0], c[1]); return [p[0], p[1], c[2]]; });
  const mp = hkLocal(144.36, 43.12);
  const inp = { w, h, shade, elev, mask, cities, marsh: [mp[0], mp[1], 34], flat: hk.shadeFlat };
  let res;
  try {
    res = await new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([seasonWorkerSrc()], { type: 'text/javascript' }));
      const wk = new Worker(url);
      wk.onmessage = e => { resolve(e.data); wk.terminate(); };
      wk.onerror = err => { reject(err); wk.terminate(); };
      wk.postMessage(inp, [shade.buffer, elev.buffer, mask.buffer]);
    });
  } catch (err) {
    // fallback: same computation on the main thread
    const sh2 = new Uint8Array(N), el2 = new Uint8Array(N), m2 = new Uint8Array(N);
    for (let i = 0; i < N; i++) { sh2[i] = sh[i * 4]; el2[i] = el[i * 4]; m2[i] = md[i * 4 + 3]; }
    res = computeSeasons({ w, h, shade: sh2, elev: el2, mask: m2, cities: inp.cities, marsh: inp.marsh, flat: hk.shadeFlat });
  }
  WORLD.tex = res.tex.map((arr, s) => {
    const c = mkCanvas(w, h), g = c.getContext('2d');
    g.putImageData(new ImageData(arr, w, h), 0, 0);
    paintWater(g, s);
    return c;
  });
  // snow buffers
  const S = WORLD.snow = {
    hw: res.hw, hh: res.hh, order: res.order, dustT: res.dustT, shH: res.shH, landA: res.landA, idx: res.idx,
    a: new Float32Array(res.hw * res.hh), wet: new Float32Array(res.hw * res.hh),
    canvas: mkCanvas(res.hw, res.hh), dirty: true, L: -1, dust: -1,
  };
  S.g = S.canvas.getContext('2d'); S.img = S.g.createImageData(res.hw, res.hh);
  WORLD.trans = { qw: res.qw, qh: res.qh, oSpr: res.oSpr, oAut: res.oAut, canvas: mkCanvas(res.qw, res.qh) };
  WORLD.trans.g = WORLD.trans.canvas.getContext('2d'); WORLD.trans.img = WORLD.trans.g.createImageData(res.qw, res.qh);
  WORLD.tmp = mkCanvas(w, h); WORLD.tmpG = WORLD.tmp.getContext('2d');
  WORLD.trace = mkCanvas(w, h); WORLD.traceG = WORLD.trace.getContext('2d');
  WORLD.ready = true;
}

function paintWater(g, s) {
  const hk = WORLD.hk;
  g.save(); g.translate(-hk.x, -hk.y); g.clip(GEO.hkPath);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const rc = ['#dfe8ee', '#5fa9d8', '#4f9bcf', '#4b92c3'][s];
  for (const r of RIVERS) {
    g.beginPath(); r.forEach((q, i) => { const p = LL(q[0], q[1]); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); });
    g.strokeStyle = 'rgba(40,60,50,0.25)'; g.lineWidth = 3.4; g.stroke();
    g.strokeStyle = rc; g.lineWidth = s === SPR ? 2.4 : 1.9; g.stroke();
  }
  for (const L of LAKES) {
    const p = LL(L[0], L[1]);
    g.beginPath(); g.ellipse(p.x, p.y, L[2], L[3], -0.2, 0, Math.PI * 2);
    const gr = g.createRadialGradient(p.x - L[2] * 0.3, p.y - L[3] * 0.3, 0, p.x, p.y, L[2]);
    if (s === WIN) { gr.addColorStop(0, '#f3f7fa'); gr.addColorStop(1, '#cfdde7'); }
    else { gr.addColorStop(0, '#3a7fbc'); gr.addColorStop(0.8, '#4b93c8'); gr.addColorStop(1, '#7fb6d8'); }
    g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(40,60,40,0.35)'; g.lineWidth = 0.9; g.stroke();
  }
  g.restore();
}

// ---------- snow layer ----------
function updateSnow(L, dust, dt) {
  const S = WORLD.snow; if (!S) return;
  const changed = Math.abs(L - S.L) > 0.002 || Math.abs(dust - S.dust) > 0.004;
  if (!changed && !S.wetActive && !S.dirty) return;
  S.L = L; S.dust = dust; S.dirty = false;
  const d = S.img.data, idx = S.idx, ord = S.order, dT = S.dustT, shH = S.shH, la = S.landA, A = S.a, wet = S.wet;
  const decay = Math.pow(0.5, dt / 11);
  let wetAny = false;
  for (let n = 0; n < idx.length; n++) {
    const k = idx[n];
    let a = (L - ord[k]) / 0.09; a = a < 0 ? 0 : a > 1 ? 1 : a;
    const da = dust * dT[k]; if (da > a) a = da;
    const prev = A[k];
    let wv = wet[k];
    if (a < prev) wv += (prev - a) * 1.1;
    wv *= decay; if (wv > 1) wv = 1; if (wv < 0.004) wv = 0; else wetAny = true;
    wet[k] = wv; A[k] = a;
    const m = la[k] / 255;
    const sa = a * m, wa = wv * 0.36 * (1 - a) * m, oa = sa + wa;
    const j = k * 4;
    if (oa <= 0.003) { d[j + 3] = 0; continue; }
    const f = shH[k];
    const sr = 228 * f + 22, sg = 236 * f + 18, sb = Math.min(255, 246 * f + 30);
    d[j] = (sr * sa + 66 * wa) / oa; d[j + 1] = (sg * sa + 58 * wa) / oa; d[j + 2] = (sb * sa + 50 * wa) / oa; d[j + 3] = oa * 255;
  }
  S.wetActive = wetAny;
  S.g.putImageData(S.img, 0, 0);
}
function snowAt(x, y) {
  const S = WORLD.snow; if (!S) return 0;
  const hx = ((x - WORLD.hk.x) / 2) | 0, hy = ((y - WORLD.hk.y) / 2) | 0;
  if (hx < 0 || hy < 0 || hx >= S.hw || hy >= S.hh) return 0;
  return S.a[hy * S.hw + hx] * (S.landA[hy * S.hw + hx] / 255);
}
function addWet(x, y, r, amt) {
  const S = WORLD.snow; if (!S) return;
  const cx = (x - WORLD.hk.x) / 2, cy = (y - WORLD.hk.y) / 2, rr2 = r / 2;
  for (let yy = Math.floor(cy - rr2); yy <= cy + rr2; yy++) for (let xx = Math.floor(cx - rr2); xx <= cx + rr2; xx++) {
    if (xx < 0 || yy < 0 || xx >= S.hw || yy >= S.hh) continue;
    const dd = Math.hypot(xx - cx, yy - cy) / rr2; if (dd > 1) continue;
    const k = yy * S.hw + xx; S.wet[k] = Math.min(1, S.wet[k] + amt * (1 - dd * dd));
  }
  S.wetActive = true; S.dirty = true;
}

// ---------- season texture transition ----------
// draws blend of season a -> b with progress p, ordered by 'kind'
function drawSeasonBlend(g, a, b, p, kind) {
  const hk = WORLD.hk;
  g.drawImage(WORLD.tex[a], hk.x, hk.y, hk.w, hk.h);
  if (p <= 0.001 || a === b) return;
  if (p >= 0.999) { g.drawImage(WORLD.tex[b], hk.x, hk.y, hk.w, hk.h); return; }
  if (kind === 'fade') { g.save(); g.globalAlpha = p; g.drawImage(WORLD.tex[b], hk.x, hk.y, hk.w, hk.h); g.restore(); return; }
  const T = WORLD.trans, ord = kind === 'aut' ? T.oAut : T.oSpr, d = T.img.data, q = p * 1.3 - 0.05;
  for (let k = 0; k < ord.length; k++) { let v = (q - ord[k]) / 0.14; v = v < 0 ? 0 : v > 1 ? 1 : v; d[k * 4 + 3] = v * 255; }
  T.g.putImageData(T.img, 0, 0);
  const tg = WORLD.tmpG;
  tg.globalCompositeOperation = 'copy'; tg.drawImage(WORLD.tex[b], 0, 0);
  tg.globalCompositeOperation = 'destination-in'; tg.imageSmoothingEnabled = true; tg.drawImage(T.canvas, 0, 0, hk.w, hk.h);
  tg.globalCompositeOperation = 'source-over';
  g.drawImage(WORLD.tmp, hk.x, hk.y, hk.w, hk.h);
}

// ---------- traces (persistent marks on the land) ----------
function traceBegin() { const g = WORLD.traceG; g.save(); g.translate(-WORLD.hk.x, -WORLD.hk.y); g.clip(GEO.hkPath); return g; }
function traceEnd() { WORLD.traceG.restore(); }
function traceFade(amount) {
  const g = WORLD.traceG; g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,' + amount + ')';
  g.fillRect(0, 0, WORLD.hk.w, WORLD.hk.h); g.restore();
}

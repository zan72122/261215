'use strict';
// ---------- d07 live Hokkaido: seasons, creatures, traces, interaction ----------
const YL = 60; // one year (seconds)
function seasonAt(tau, first) {
  const L0 = first ? 0 : 0.18;
  let L;
  if (tau < 1) L = L0;
  else if (tau < 8) L = lerp(L0, 1.2, easeIO((tau - 1) / 7));
  else if (tau < 17) L = 1.2;
  else if (tau < 23) L = lerp(1.2, 0.16, easeIO((tau - 17) / 6));
  else if (tau < 33) L = lerp(0.16, 0.05, (tau - 23) / 10);
  else if (tau < 54) L = 0.05;
  else L = lerp(0.05, 0.18, (tau - 54) / 6);
  const dust = tau < 1 ? 0 : tau < 6 ? (tau - 1) / 5 : tau < 17 ? 1 : tau < 19.5 ? 1 - (tau - 17) / 2.5 : 0;
  let a = AUT, b = AUT, p = 0, kind = 'fade';
  if (tau < 3) { a = b = AUT; }
  else if (tau < 6) { a = AUT; b = WIN; p = (tau - 3) / 3; }
  else if (tau < 17) { a = b = WIN; }
  else if (tau < 22) { a = WIN; b = SPR; p = (tau - 17) / 5; kind = 'spr'; }
  else if (tau < 30) { a = b = SPR; }
  else if (tau < 33) { a = SPR; b = SUM; p = (tau - 30) / 3; }
  else if (tau < 44) { a = b = SUM; }
  else if (tau < 50) { a = SUM; b = AUT; p = (tau - 44) / 6; kind = 'aut'; }
  const season = tau < 4 ? AUT : tau < 18 ? WIN : tau < 31 ? SPR : tau < 45 ? SUM : AUT;
  return { L, dust, a, b, p: smooth(0, 1, p), kind, season };
}
// piecewise helper: value over tau with [t, v] keys (wraps by year)
function keys(tau, ks) {
  if (tau <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (tau <= ks[i][0]) { const a = ks[i - 1], b = ks[i]; return lerp(a[1], b[1], smooth(0, 1, (tau - a[0]) / (b[0] - a[0]))); }
  return ks[ks.length - 1][1];
}

const FIG = 1.6; // figure size on the map (kept large for small hands and eyes)
const HOME = {
  fox: [142.28, 44.6], crane: [144.3, 43.2], seal: [144.35, 44.32], birch: [143.58, 43.3], snowman: [141.35, 43.06],
  sakura: [140.68, 41.88], shiba: [143.1, 44.18], horse: [142.5, 42.42], lavender: [142.42, 43.4], sunflower: [141.9, 43.75],
  cow: [143.12, 42.7], dolphin: [140.66, 42.3], momiji: [142.88, 43.66], deer: [144.68, 43.73], peak: [142.85, 43.66],
};
const HOME_W = {};
function hp(k) { if (!HOME_W[k]) HOME_W[k] = LL(HOME[k][0], HOME[k][1]); return HOME_W[k]; }

const LIVE = {
  ok: false, started: false, t: 0, tau: 0, year: 0, ents: [], parts: [], rings: [], prints: [], floes: [], clouds: [],
  flakes: [], sparkles: [], lights: [], seaGlints: [], cur: null, trail: null, traceTimer: 0, ambT: 0, nextBird: 3, firedUpTo: -1,
};

LIVE.init = function () {
  // crowns
  LIVE.crown = {
    pink: makeCrown(['#f5c4d3', '#fde9f0', '#dc96b0'], 3, 19, true),
    spring: makeCrown(['#9fcb60', '#cbe69c', '#6e9d3e'], 4, 19),
    summer: makeCrown(['#4f8a3a', '#82b45c', '#326727'], 5, 19),
    orange: makeCrown(['#e08a2c', '#f6c35c', '#b15e1c'], 6, 20),
    red: makeCrown(['#d4442c', '#f28a58', '#a32d21'], 7, 20),
    yellow: makeCrown(['#e2be3a', '#f7e386', '#b89222'], 8, 20),
  };
  LIVE.decal = {
    shiba: makeShiba(false), shibaT: makeShiba(true), lav: makeLavender(false), lavT: makeLavender(true),
    sunB: makeSunflowers(0), sunD: makeSunflowers(1), sunS: makeSunflowers(2),
  };
  LIVE.cloudImg = [makeCloud(1, 120), makeCloud(2, 95), makeCloud(3, 140)];
  // flake sprite
  const fc = mkCanvas(32, 32), fg = fc.getContext('2d');
  fg.fillStyle = rg(fg, 16, 16, 0, 16, 16, 16, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,0.85)'], [1, 'rgba(255,255,255,0)']]); fg.fillRect(0, 0, 32, 32);
  LIVE.flakeImg = fc;
  // drift ice floes along the Okhotsk coast
  const anchors = [[142.45, 45.28], [142.9, 44.98], [143.35, 44.68], [143.8, 44.42], [144.25, 44.22], [144.62, 44.22], [144.98, 44.4]];
  const r = rng(77);
  anchors.forEach((A, ai) => {
    for (let k = 0; k < 6; k++) {
      const p = LL(A[0] + (r() - 0.5) * 0.4, A[1] + (r() - 0.3) * 0.28);
      if (onHokkaido(p.x, p.y) || onHokkaido(p.x, p.y + 10) || onHokkaido(p.x - 8, p.y + 6)) continue;
      const rad = (8 + r() * 14) * 1.35, n = 7 + ((r() * 4) | 0), pts = [];
      for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 0.4, d = rad * (0.7 + r() * 0.4); pts.push([Math.cos(a) * d, Math.sin(a) * d * 0.62]); }
      LIVE.floes.push({ x: p.x, y: p.y, rad, pts, rot: r() * 0.4 - 0.2, ph: r() * 6, delay: ai * 0.25 + r() * 0.5 });
    }
  });
  const sp = hp('seal');
  LIVE.floes.push({ x: sp.x, y: sp.y + 4, rad: 32 * FIG, pts: [[-34, -6], [-24, -16], [-2, -19], [20, -15], [34, -6], [30, 8], [8, 14], [-18, 12], [-32, 6]].map(q => [q[0] * FIG, q[1] * FIG]), rot: 0, ph: 0, delay: 0.3, big: true });
  // sea glints
  for (let i = 0; i < 40; i++) {
    const p = { x: GEO.mb.x0 - 200 + r() * (GEO.mb.w + 400), y: GEO.mb.y0 - 100 + r() * (GEO.mb.h + 200) };
    if (!onHokkaido(p.x, p.y)) LIVE.seaGlints.push({ x: p.x, y: p.y, ph: r() * 10, sp: 0.4 + r() * 0.7 });
  }
  const cy = [-0.06, 0.93, 0.62]; for (let i = 0; i < 3; i++) LIVE.clouds.push({ img: LIVE.cloudImg[i], x: GEO.mb.x0 + (i / 3) * GEO.mb.w * 1.3 - 150, y: GEO.mb.y0 + GEO.mb.h * cy[i] - 40, lane: cy[i], v: 9 + i * 3 });
  LIVE.ok = true;
};

LIVE.start = function () {
  LIVE.started = true; LIVE.t = 0; LIVE.tau = 0; LIVE.year = 0; LIVE.firedUpTo = -1;
  ambSet('sea', 0.03, 2);
  LIVE.add(mkFerry());
};
LIVE.resize = function () { };
LIVE.add = function (e) { LIVE.ents.push(e); return e; };
LIVE.find = k => LIVE.ents.find(e => e.kind === k && !e.dead);
LIVE.season = () => seasonAt(LIVE.tau, LIVE.year === 0).season;

// ---------- appearance highlight (one clear stimulus at a time) ----------
let noteIdx = 0;
function highlight(x, y, r, sound) {
  LIVE.rings.push({ x, y, t: 0, life: 1.4, r0: r * 0.3, r1: r * 1.6, col: '255,250,225', w: 3 });
  LIVE.lights.push({ x, y, r: r * 1.6, t: 0, life: 1.6 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + RND(); LIVE.sparkles.push({ x, y, vx: Math.cos(a) * r * 0.9, vy: Math.sin(a) * r * 0.7 - 10, t: 0, life: 1 + RND() * 0.5, s: 10 + RND() * 10 }); }
  if (sound !== false) SFX.appear(noteIdx++);
}

// ---------- events of the year ----------
const EVENTS = [
  [1.3, () => { SFX.sparkle(); ambSet('wind', 0.022, 3); }],
  [6.5, () => { let c = LIVE.find('crane'); if (!c) { LIVE.add(mkCrane(0)); LIVE.add(mkCrane(1)); highlight(hp('crane').x, hp('crane').y - 30, 50); setTimeout(() => SFX.crane(), 900); } else { LIVE.ents.filter(e => e.kind === 'crane').forEach(e => e.dance = 0.01); highlight(c.x, c.y - 30, 40); SFX.crane(); } }],
  [8.5, () => { let f = LIVE.find('fox'); if (!f) { f = LIVE.add(mkFox()); highlight(f.home.x, f.home.y - 20, 45); } else { f.pounce = 0.01; highlight(f.x, f.y - 20, 35); } }],
  [10.5, () => { LIVE.iceOn = LIVE.t; const s = hp('seal'); highlight(s.x, s.y - 10, 60); if (!LIVE.find('seal')) LIVE.add(mkSeal()); setTimeout(() => SFX.seal(), 1500); }],
  [12.5, () => { let b = LIVE.find('birch'); if (!b) { b = LIVE.add(mkBirch()); } b.flutter = 0.01; highlight(b.x, b.y - 70, 45); setTimeout(() => SFX.chirp(), 500); }],
  [14.5, () => { const s = LIVE.add(mkSnowman()); highlight(s.x, s.y - 30, 40); SFX.crunch(); }],
  [17.5, () => { ambSet('wind', 0.006, 3); }],
  [19.5, () => { LIVE.glint = LIVE.t; SFX.trickle(); setTimeout(() => SFX.trickle(), 900); const p = LL(142.1, 43.72); highlight(p.x, p.y, 40, false); }],
  [22.5, () => { if (!LIVE.find('sakura')) { [[-24, 6], [22, 2], [0, -16]].forEach((o, i) => LIVE.add(mkTree('sakura', hp('sakura').x + o[0] * FIG, hp('sakura').y + o[1] * FIG, i))); } const p = hp('sakura'); highlight(p.x, p.y - 40, 50); }],
  [25, () => { LIVE.shibaOn = LIVE.t; const p = hp('shiba'); highlight(p.x, p.y, 60); setTimeout(() => SFX.flower(), 300); }],
  [27.5, () => { let h = LIVE.find('horse'); if (!h) { h = LIVE.add(mkHorse(false)); LIVE.add(mkHorse(true)); } else LIVE.ents.filter(e => e.kind === 'horse').forEach(e => e.prance = 0.01); highlight(h.home.x, h.home.y - 20, 50); SFX.hooves(); }],
  [32, () => { LIVE.lavOn = LIVE.t; const p = hp('lavender'); highlight(p.x, p.y, 60); setTimeout(() => SFX.flower(), 300); }],
  [35, () => { LIVE.sunOn = LIVE.t; const p = hp('sunflower'); highlight(p.x, p.y - 10, 60); }],
  [38, () => { if (!LIVE.find('cow')) { LIVE.add(mkCow(0)); LIVE.add(mkCow(1)); } const p = hp('cow'); highlight(p.x, p.y - 20, 50); setTimeout(() => SFX.moo(), 600); }],
  [41, () => { LIVE.dolOn = LIVE.t; const p = hp('dolphin'); highlight(p.x, p.y, 50); }],
  [45.5, () => { if (!LIVE.find('momiji')) { [[-18, 2], [16, -2], [0, 12], [-2, -14]].forEach((o, i) => LIVE.add(mkTree('momiji', hp('momiji').x + o[0] * FIG, hp('momiji').y + o[1] * FIG, i))); } const p = hp('momiji'); highlight(p.x, p.y - 30, 55); SFX.leaves(); }],
  [48, () => { let d = LIVE.find('deer'); if (!d) { d = LIVE.add(mkDeer(true)); LIVE.add(mkDeer(false)); } else { d.call = 0.01; SFX.deer(); } highlight(d.home.x, d.home.y - 25, 50); setTimeout(() => SFX.deer(), 700); }],
  [51, () => { LIVE.salOn = LIVE.t; const p = LL(145.06, 43.64); highlight(p.x, p.y, 40); }],
  [55.5, () => { const p = hp('peak'); highlight(p.x, p.y, 50); SFX.sparkle(); }],
];

LIVE.update = function (dt) {
  if (!LIVE.ok) return;
  LIVE.t += dt; LIVE.dt = dt;
  const yearF = LIVE.t / YL, year = Math.floor(yearF), tau = LIVE.t - year * YL;
  if (year !== LIVE.year) { LIVE.year = year; LIVE.firedUpTo = -1; }
  LIVE.tau = tau;
  for (let i = LIVE.firedUpTo + 1; i < EVENTS.length; i++) { if (tau >= EVENTS[i][0]) { EVENTS[i][1](); LIVE.firedUpTo = i; } else break; }
  const S = LIVE.cur = seasonAt(tau, year === 0);
  updateSnow(S.L, S.dust, dt);
  // trace slowly fades over minutes
  LIVE.traceTimer += dt; if (LIVE.traceTimer > 5) { LIVE.traceTimer = 0; traceFade(0.012); }
  // ambient birds in spring/summer
  LIVE.nextBird -= dt;
  if (LIVE.nextBird < 0) { LIVE.nextBird = 4 + RND() * 5; if (S.season === SPR || S.season === SUM) SFX.bird(); }
  for (const e of LIVE.ents) e.update(dt, tau);
  LIVE.ents = LIVE.ents.filter(e => !e.dead);
  updateParticles(dt);
  updateFlakes(dt, tau);
  for (const c of LIVE.clouds) { const ov = onHokkaido(c.x + c.img.w / 2, c.y + c.img.h / 2) ? 1 : 0; c.land = (c.land || 0) + (ov - (c.land || 0)) * Math.min(1, dt * 0.5); c.x += c.v * dt; if (c.x > GEO.mb.x1 + 250) { c.x = GEO.mb.x0 - 350; c.y = GEO.mb.y0 + GEO.mb.h * c.lane - 40 + (RND() - 0.5) * 30; } }
};

// ---------- particles ----------
function updateParticles(dt) {
  for (const p of LIVE.parts) {
    p.t += dt;
    if (p.kind === 'petal' || p.kind === 'leaf') {
      p.z -= p.vz * dt; p.x += (p.vx + Math.sin(p.t * 3 + p.ph) * 6) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.z <= 0 && !p.landed) { p.landed = true; p.t = 0; stampOne(p); }
    } else if (p.kind === 'puff') {
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 60 * dt; if (p.z < 0) { p.z = 0; p.vz = 0; p.vx *= 0.8; p.vy *= 0.8; }
    } else if (p.kind === 'drop') {
      p.x += p.vx * dt; p.z += p.vz * dt; p.vz -= 90 * dt; if (p.z < 0) p.done = true;
    } else if (p.kind === 'bloom') {
      if (p.t > p.life && !p.stamped) { p.stamped = true; stampFlowers(p.x, p.y, p.cols, p.n, p.r, p.show); }
    }
  }
  LIVE.parts = LIVE.parts.filter(p => !p.done && !(p.landed && p.t > 0.6) && !(p.kind === 'puff' && p.t > p.life) && !(p.kind === 'bloom' && p.t > p.life + 0.1));
  for (const r of LIVE.rings) r.t += dt; LIVE.rings = LIVE.rings.filter(r => r.t < r.life);
  for (const s of LIVE.sparkles) { s.t += dt; s.x += s.vx * dt * (1 - s.t / s.life); s.y += s.vy * dt * (1 - s.t / s.life); }
  LIVE.sparkles = LIVE.sparkles.filter(s => s.t < s.life);
  for (const l of LIVE.lights) l.t += dt; LIVE.lights = LIVE.lights.filter(l => l.t < l.life);
  for (const p of LIVE.prints) p.t += dt;
  if (LIVE.prints.length > 260) LIVE.prints.splice(0, LIVE.prints.length - 260);
  LIVE.prints = LIVE.prints.filter(p => p.t < 3 || snowAt(p.x, p.y) > 0.05);
}
function stampOne(p) {
  if (!onHokkaido(p.x, p.y)) return;
  const g = traceBegin();
  g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
  g.fillStyle = p.col; g.globalAlpha = 0.95;
  if (p.kind === 'petal') { ell(g, 0, 0, 2.6, 1.6); g.fill(); }
  else { ell(g, 0, 0, 3.8, 2.1); g.fill(); g.strokeStyle = 'rgba(80,40,20,0.5)'; g.lineWidth = 0.3; g.beginPath(); g.moveTo(-2, 0); g.lineTo(2, 0); g.stroke(); }
  g.restore(); traceEnd();
}
function stampFlowers(x, y, cols, n, r, show) {
  const g = traceBegin();
  for (let i = 0; i < n; i++) {
    const a = RND() * TAU, d = Math.sqrt(RND()) * r;
    const fx = show && show[i] ? show[i].x : x + Math.cos(a) * d, fy = show && show[i] ? show[i].y : y + Math.sin(a) * d * 0.8;
    const c = show && show[i] ? show[i].c : cols[(RND() * cols.length) | 0];
    g.fillStyle = 'rgba(50,90,35,0.55)'; ell(g, fx + 1.4, fy + 2.3, 5, 2.6); g.fill();
    g.fillStyle = c; for (let k = 0; k < 5; k++) { const b = k / 5 * TAU; ell(g, fx + Math.cos(b) * 3.2, fy + Math.sin(b) * 3.2, 2.8, 2.8); g.fill(); }
    g.fillStyle = '#f2cf3a'; ell(g, fx, fy, 1.7, 1.7); g.fill();
  }
  traceEnd();
}
function burstLeaves(x, y, z, n, cols, kind) {
  for (let i = 0; i < n; i++) LIVE.parts.push({ kind: kind || 'leaf', x: x + (RND() - 0.5) * 30, y: y + (RND() - 0.5) * 16, z: z + RND() * 20, vz: 14 + RND() * 10, vx: (RND() - 0.5) * 14 + 5, vy: (RND() - 0.5) * 6, rot: RND() * 6, vr: (RND() - 0.5) * 5, t: 0, ph: RND() * 6, col: cols[(RND() * cols.length) | 0] });
}
function snowPuff(x, y, n) {
  for (let i = 0; i < n; i++) { const a = RND() * TAU, v = 15 + RND() * 25; LIVE.parts.push({ kind: 'puff', x, y, z: 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: 30 + RND() * 30, t: 0, life: 0.9 + RND() * 0.4, s: 2 + RND() * 2.5 }); }
}
function splash(x, y, n, big) {
  for (let i = 0; i < n; i++) { const a = RND() * TAU; LIVE.parts.push({ kind: 'drop', x: x + Math.cos(a) * 3, y: y + Math.sin(a) * 2, vx: Math.cos(a) * (8 + RND() * 12), z: 1, vz: 25 + RND() * (big ? 40 : 25), t: 0 }); }
  LIVE.rings.push({ x, y, t: 0, life: 2.2, r0: 2, r1: big ? 26 : 16, col: '235,248,255', w: 1.4, water: true });
  LIVE.rings.push({ x, y, t: -0.25, life: 2.2, r0: 2, r1: big ? 18 : 11, col: '235,248,255', w: 1.1, water: true });
}

// ---------- snowfall (screen space with a little depth) ----------
function updateFlakes(dt, tau) {
  const S = LIVE.cur;
  let rate = 0;
  if (tau > 1 && tau < 8.5) rate = 160; else if (tau >= 8.5 && tau < 16.5) rate = 26; else if (tau > 55 && tau < 60) rate = 8;
  LIVE.flakeAcc = (LIVE.flakeAcc || 0) + rate * dt;
  while (LIVE.flakeAcc > 1 && LIVE.flakes.length < 260) {
    LIVE.flakeAcc -= 1;
    LIVE.flakes.push({ gx: RND() * W, gy: RND() * H, h: 0.6 + RND() * 0.4, vh: 0.16 + RND() * 0.12, ph: RND() * 6 });
  }
  const wind = 10;
  for (const f of LIVE.flakes) { f.h -= f.vh * dt; f.gx += (wind + Math.sin(LIVE.t * 0.8 + f.ph) * 8) * dt; f.gy += 4 * dt; }
  LIVE.flakes = LIVE.flakes.filter(f => f.h > -0.06);
}

// ---------- entity factories ----------
function base(kind, x, y, hitR) { return { kind, x, y, home: { x, y }, dir: 1, t: 0, appear: 0, hitR: hitR * FIG, dead: false, ph: RND() * 6, update() { }, draw() { }, tap() { } }; }
function pickNear(home, rad) {
  for (let i = 0; i < 12; i++) { const a = RND() * TAU, d = RND() * rad, x = home.x + Math.cos(a) * d, y = home.y + Math.sin(a) * d * 0.7; if (onHokkaido(x, y) && onHokkaido(x + 20, y) && onHokkaido(x - 20, y)) return { x, y }; }
  return { x: home.x, y: home.y };
}
function walker(e, dt, speed, rad, idleMin, idleMax) {
  if (e.tx == null) { e.tx = e.x; e.ty = e.y; e.idle = 1; }
  const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy);
  if (d > 1) { const v = Math.min(d, speed * dt); e.x += dx / d * v; e.y += dy / d * v; if (Math.abs(dx) > 0.5) e.dir = dx > 0 ? 1 : -1; e.walk = Math.min(1, (e.walk || 0) + dt * 4); e.ph += dt * speed * 0.38; return true; }
  e.walk = Math.max(0, (e.walk || 0) - dt * 4);
  e.idle -= dt;
  if (e.idle < 0) { const p = pickNear(e.home, rad); e.tx = p.x; e.ty = p.y; e.idle = idleMin + RND() * (idleMax - idleMin); }
  return false;
}

function mkFox() {
  const h = hp('fox'), e = base('fox', h.x - 120, h.y + 20, 34);
  e.home = { x: h.x, y: h.y }; e.tx = h.x; e.ty = h.y; e.idle = 3; e.pounce = 0; e.lastPrint = 0; e.dir = 1;
  e.update = function (dt, tau) {
    e.t += dt; e.appear = Math.min(1, e.appear + dt * 1.5);
    if (e.pounce > 0) {
      e.pounce += dt;
      const u = e.pounce / 1.3;
      if (u < 0.55) e.x += e.dir * 34 * FIG * dt;
      if (u >= 0.5 && !e.landed) { e.landed = true; if (snowAt(e.x, e.y) > 0.3) { snowPuff(e.x + e.dir * 10, e.y, 12); SFX.crunch(); LIVE.prints.push({ x: e.x + e.dir * 16, y: e.y, a: 0, t: 0, kind: 'hole' }); } else SFX.pon(3); }
      if (u >= 1) { e.pounce = 0; e.landed = false; }
      return;
    }
    const moving = walker(e, dt, 26 * FIG, 55, 2, 5);
    if (moving && snowAt(e.x, e.y) > 0.3) {
      e.lastPrint += 26 * dt;
      if (e.lastPrint > 5) { e.lastPrint = 0; e.side = -(e.side || 1); LIVE.prints.push({ x: e.x + e.dir * 6, y: e.y + e.side * 1.2, a: e.dir > 0 ? 0 : Math.PI, t: 0, kind: 'fox' }); }
    }
    if (!moving && LIVE.season() === WIN && RND() < dt * 0.05) e.pounce = 0.01;
  };
  e.draw = function (g) {
    const u = e.pounce > 0 ? e.pounce / 1.3 : 0;
    const jy = u > 0 && u < 0.55 ? Math.sin(u / 0.55 * Math.PI) * 26 : 0;
    const rot = u > 0 ? (u < 0.3 ? -0.35 * (u / 0.3) : u < 0.55 ? lerp(-0.35, 0.9, (u - 0.3) / 0.25) : u < 0.8 ? 0.9 : lerp(0.9, 0, (u - 0.8) / 0.2)) : 0;
    groundShadow(g, e.x, e.y, 34 * FIG * (1 - jy / 80), 6 * FIG, e.appear);
    g.save(); g.translate(e.x, e.y - jy * FIG); g.scale(e.dir * 0.82 * FIG, 0.82 * FIG); g.rotate(rot); g.globalAlpha = e.appear;
    drawFox(g, e.ph, { walk: e.walk || 0, head: e.pounce > 0 ? 0.2 : Math.sin(e.t * 0.7) * 0.06 });
    g.restore();
  };
  e.tap = function () { if (e.pounce === 0) { e.pounce = 0.01; SFX.pon(5); } };
  return e;
}

function mkCrane(i) {
  const h = hp('crane'), e = base('crane', h.x + (i ? 22 : -16) * FIG, h.y + (i ? 6 : -2) * FIG, 34);
  e.home = { x: e.x, y: e.y }; e.dir = i ? -1 : 1; e.fly = 1; e.flyT = 0; e.dance = 0; e.peck = 0; e.next = 4 + RND() * 6 + i * 3;
  e.update = function (dt) {
    e.t += dt; e.appear = Math.min(1, e.appear + dt * 2);
    if (e.fly > 0) { e.flyT += dt; e.fly = Math.max(0, 1 - e.flyT / (2.4 + i * 0.3)); return; }
    if (e.dance > 0) { e.dance += dt; if (e.dance > 1.8) e.dance = 0; return; }
    e.next -= dt; if (e.next < 0) { e.next = 9 + RND() * 8; if (RND() < 0.5) e.dance = 0.01; else e.peck = 0.01; }
    if (e.peck > 0) { e.peck += dt; if (e.peck > 1.4) e.peck = 0; }
  };
  e.draw = function (g) {
    const f = easeIO(e.fly), x = e.x - f * 260 * (i ? 0.8 : 1), y = e.y - f * 200;
    groundShadow(g, e.x - f * 140, e.y, 22 * FIG, 5 * FIG, 1 - f * 0.7);
    let wing = 0, jump = 0, neck = 0;
    if (e.fly > 0) wing = 0.55 + Math.sin(e.t * 9) * 0.45;
    if (e.dance > 0) { const u = e.dance / 1.8; wing = Math.sin(u * Math.PI) * (0.8 + Math.sin(u * 20) * 0.15); jump = Math.max(0, Math.sin(u * Math.PI * 2)) * 14; }
    if (e.peck > 0) neck = Math.sin(e.peck / 1.4 * Math.PI) * 1.6;
    g.save(); g.translate(x, y); g.scale(e.dir * 0.8 * FIG, 0.8 * FIG);
    drawCrane(g, e.t, { wing, jump, neck: neck + Math.sin(e.t * 1.1 + i) * 0.08, fly: e.fly > 0.02 ? 1 : 0 });
    g.restore();
  };
  e.tap = function () { LIVE.ents.filter(c => c.kind === 'crane' && c.fly === 0).forEach(c => c.dance = 0.01); SFX.crane(); };
  return e;
}

function iceAmount() {
  const tau = LIVE.tau; if (LIVE.iceOn == null) return 0;
  if (tau < 10.5 || tau > 25) return tau > 25 ? 0 : (LIVE.year > 0 && tau < 10.5 ? 0 : 0);
  return keys(tau, [[10.5, 0], [13.5, 1], [18, 1], [24, 0]]);
}
function mkSeal() {
  const h = hp('seal'), e = base('seal', h.x, h.y, 28); e.roll = 0; e.dir = -1;
  e.update = function (dt) { e.t += dt; e.appear = iceAmount(); if (e.roll > 0) { e.roll += dt; if (e.roll > 1.2) e.roll = 0; } };
  e.draw = function (g) {
    const a = e.appear; if (a <= 0.01) return;
    const bob = Math.sin(e.t * 1.2) * 1;
    g.save(); g.translate(e.x - (1 - smooth(0, 1, a)) * 40, e.y - (1 - smooth(0, 1, a)) * 60 + bob); g.scale(e.dir * 0.95 * FIG, 0.95 * FIG); g.globalAlpha = smooth(0.3, 1, a);
    drawSeal(g, e.t, { look: Math.sin(e.t * 0.6) * 0.6 + (e.roll ? Math.sin(e.roll * 8) : 0), roll: e.roll ? Math.sin(e.roll / 1.2 * Math.PI) : 0 });
    g.restore();
  };
  e.tap = function () { if (!e.roll && e.appear > 0.5) { e.roll = 0.01; SFX.seal(); } };
  return e;
}

function mkBirch() {
  const h = hp('birch'), e = base('birch', h.x, h.y, 40); e.flutter = 0;
  const perch = [[-22, -62], [-12, -66], [18, -71]];
  e.birds = perch.map((p, i) => ({ px: p[0], py: p[1], x: p[0], y: p[1], dir: i === 1 ? -1 : 1, hop: 0, next: 1 + RND() * 4 }));
  e.update = function (dt) {
    e.t += dt; e.appear = Math.min(1, e.appear + dt * 1.2);
    if (e.flutter > 0) { e.flutter += dt; if (e.flutter > 2.2) e.flutter = 0; }
    for (const b of e.birds) {
      b.next -= dt; if (b.next < 0) { b.next = 1.5 + RND() * 4; b.hop = 0.01; b.dir = RND() < 0.5 ? 1 : -1; }
      if (b.hop > 0) { b.hop += dt; if (b.hop > 0.35) b.hop = 0; }
    }
  };
  e.draw = function (g) {
    const tau = LIVE.tau, leaf = keys(tau, [[18, 0], [24, 0.9], [46, 0.9], [52, 0.7], [56, 0]]);
    const leafCol = tau > 45 ? ['#f2d45c', '#c9a22c'] : tau > 30 ? ['#7cb355', '#3f7a30'] : ['#b6dc7c', '#76a845'];
    const sn = snowAt(e.x, e.y) * (LIVE.season() === WIN ? 1 : 0.3);
    groundShadow(g, e.x, e.y, 26 * FIG, 6 * FIG, e.appear);
    g.save(); g.translate(e.x, e.y); g.scale(FIG * 1.05, FIG * 1.05 * e.appear); drawBirch(g, leaf, leafCol, sn);
    const fl = e.flutter, birdsVis = LIVE.season() === WIN || tau < 22 || tau > 50 ? 1 : 0.0;
    if (birdsVis > 0 || fl > 0) e.birds.forEach((b, i) => {
      let x = b.px, y = b.py, flap = 0;
      if (fl > 0) { const u = fl / 2.2, a = u * TAU * 1.5 + i * 2.1; x += Math.sin(u * Math.PI) * Math.cos(a) * 30; y += Math.sin(u * Math.PI) * (Math.sin(a) * 14 - 26); flap = Math.abs(Math.sin(e.t * 30 + i)); }
      if (b.hop > 0) { y -= Math.sin(b.hop / 0.35 * Math.PI) * 4; flap = 0.6; }
      g.save(); g.translate(x, y); g.scale(b.dir, 1); drawEnaga(g, 8.5, flap); g.restore();
    });
    g.restore();
  };
  e.tap = function () { e.flutter = 0.01; SFX.chirp(); };
  return e;
}

function mkSnowman() {
  const h = hp('snowman'), e = base('snowman', h.x, h.y, 30); e.melt = 0;
  e.update = function (dt, tau) {
    e.t += dt; e.appear = Math.min(1, e.appear + dt * 1.4);
    if (tau > 18 && tau < 30) e.melt = clamp((tau - 18) / 3.5, 0, 1);
    if (e.melt >= 1 && !e.dead) {
      e.dead = true;
      addWet(e.x, e.y, 40 * FIG, 1);
      const g = traceBegin();
      g.fillStyle = 'rgba(70,90,110,0.35)'; ell(g, e.x, e.y, 16, 7); g.fill();
      g.save(); g.translate(e.x + 6, e.y - 1); g.scale(FIG, FIG); g.rotate(1.3); g.beginPath(); g.moveTo(-6, 2); g.lineTo(-5, -7); g.lineTo(5, -7); g.lineTo(6, 2); g.closePath(); g.fillStyle = '#d0402e'; g.fill(); g.restore();
      g.fillStyle = '#2a2622'; ell(g, e.x - 6, e.y + 1, 1.6, 1.4); g.fill(); ell(g, e.x - 2, e.y + 3, 1.6, 1.4); g.fill();
      g.strokeStyle = '#6a4a2e'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(e.x - 14, e.y - 2); g.lineTo(e.x - 4, e.y - 4); g.moveTo(e.x + 2, e.y + 4); g.lineTo(e.x + 13, e.y + 2); g.stroke();
      traceEnd();
    }
  };
  e.draw = function (g) {
    const k = easeOutBack(clamp(e.appear, 0, 1));
    groundShadow(g, e.x, e.y, 24 * FIG, 6 * FIG, 1);
    g.save(); g.translate(e.x, e.y); g.scale(0.95 * k * FIG, 0.95 * k * FIG); drawSnowman(g, e.melt); g.restore();
  };
  e.tap = function () { e.wob = 0.01; SFX.crunch(); snowPuff(e.x, e.y - 10, 6); };
  return e;
}

function mkTree(type, x, y, i) {
  const e = base(type, x, y, 26); e.i = i; e.h = 18 + (i % 2) * 4;
  e.update = function (dt, tau) {
    e.t += dt; e.appear = Math.min(1, e.appear + dt * 1.2);
    if (type === 'sakura' && tau > 25 && tau < 29.5 && RND() < dt * 2.2) burstLeaves(e.x, e.y, (e.h + 14) * FIG, 1, ['#f7c9d8', '#fde4ec', '#f2b0c6'], 'petal');
    if (tau > 50 && tau < 57 && RND() < dt * 1.6) burstLeaves(e.x, e.y, (e.h + 14) * FIG, 1, type === 'momiji' ? ['#d43c28', '#e8762f', '#f1b23a'] : ['#e08a2c', '#d6a03a', '#b85a24'], 'leaf');
  };
  e.draw = function (g) {
    const tau = LIVE.tau, C = LIVE.crown;
    let layers;
    if (type === 'sakura') layers = [['pink', keys(tau, [[22.5, 0], [24, 1], [27.5, 1], [30, 0]])], ['spring', keys(tau, [[26.5, 0], [29, 1], [31, 1], [33, 0]])], ['summer', keys(tau, [[31, 0], [33, 1], [45, 1], [48, 0]])], ['orange', keys(tau, [[45, 0], [48, 1], [51, 1], [57, 0]])]];
    else layers = [['spring', keys(tau, [[19, 0], [23, 1], [30, 1], [33, 0]])], ['summer', keys(tau, [[30, 0], [33, 1], [44, 1], [47, 0]])], [e.i % 2 ? 'orange' : 'red', keys(tau, [[44, 0], [47, 1], [53, 1], [58, 0]])], ['yellow', e.i === 3 ? keys(tau, [[44, 0], [47, 1], [53, 1], [58, 0]]) : 0]];
    const full = layers.reduce((s, l) => Math.max(s, l[1]), 0), bare = 1 - full;
    const sway = Math.sin(e.t * 1.3 + e.i) * 0.02, sc = (0.9 + (e.i % 3) * 0.08) * FIG, k = easeOutBack(clamp(e.appear, 0, 1)) * sc;
    groundShadow(g, e.x, e.y, 18 * k, 5 * k, 1);
    g.save(); g.translate(e.x, e.y); g.scale(k, k);
    drawTreeTrunk(g, e.h, Math.max(0.35, bare), snowAt(e.x, e.y) > 0.5 ? 0.9 : 0);
    g.rotate(sway);
    for (const [name, a] of layers) { if (a <= 0.01) continue; const c = C[name]; g.globalAlpha = a; g.drawImage(c, -c.r * 1.3, -e.h - c.r * 1.05, c.width / c.S, c.height / c.S); }
    g.globalAlpha = 1; g.restore();
  };
  e.tap = function () { const tau = LIVE.tau; if (type === 'sakura' && tau > 22 && tau < 31) { burstLeaves(e.x, e.y, (e.h + 14) * FIG, 14, ['#f7c9d8', '#fde4ec', '#f2b0c6'], 'petal'); SFX.flower(); } else if (tau > 44 && tau < 58) { burstLeaves(e.x, e.y, (e.h + 14) * FIG, 12, ['#d43c28', '#e8762f', '#f1b23a'], 'leaf'); SFX.leaves(); } else { e.appear = 0.6; SFX.pon(6); } };
  return e;
}

function mkHorse(foal) {
  const h = hp('horse'), e = base('horse', h.x + (foal ? 30 : -10) * FIG, h.y + (foal ? 8 : 0) * FIG, foal ? 24 : 34);
  e.foal = foal; e.graze = 1; e.gt = 2 + RND() * 3; e.prance = 0; e.dir = foal ? -1 : 1; e.home = { x: e.x, y: e.y };
  e.update = function (dt) {
    e.t += dt; e.appear = Math.min(1, e.appear + dt * 1.2);
    if (e.prance > 0) { e.prance += dt; e.ph += dt * 14; e.walk = 1; e.x = e.home.x + Math.sin(e.prance * 2.2) * 26 * FIG; e.dir = Math.cos(e.prance * 2.2) > 0 ? 1 : -1; if (e.prance > 2.85) { e.prance = 0; e.walk = 0; } return; }
    e.gt -= dt; if (e.gt < 0) { e.gt = 2 + RND() * 4; e.gTarget = e.gTarget > 0.5 ? 0 : 1; }
    e.graze += ((e.gTarget == null ? 1 : e.gTarget) - e.graze) * Math.min(1, dt * 2);
    walker(e, dt, 9 * FIG, 24 * FIG, 4, 9);
  };
  e.draw = function (g) {
    const k = (foal ? 0.6 : 0.85) * FIG, hop = e.prance > 0 && foal ? Math.abs(Math.sin(e.prance * 7)) * 7 * FIG : 0;
    if (!foal) { // white fence of a Hidaka farm
      g.save(); g.translate(e.home.x + 6 * FIG, e.home.y - 14 * FIG); g.scale(FIG, FIG); g.strokeStyle = '#f3f1ec'; g.lineWidth = 1.6; g.globalAlpha = e.appear;
      g.beginPath(); for (let i = 0; i < 6; i++) { g.moveTo(-50 + i * 20, 0); g.lineTo(-50 + i * 20, -11); } g.moveTo(-52, -4); g.lineTo(52, -4); g.moveTo(-52, -9); g.lineTo(52, -9); g.stroke(); g.restore();
    }
    groundShadow(g, e.x, e.y, 30 * k, 6 * k, e.appear);
    g.save(); g.translate(e.x, e.y - hop); g.scale(e.dir * k, k); g.globalAlpha = e.appear;
    drawHorse(g, { col: foal ? HORSE_FOAL : HORSE_BAY, graze: e.prance > 0 ? 0 : e.graze, ph: e.ph, walk: e.walk || 0, legL: foal ? 1.25 : 1, tailL: foal ? 0.5 : 1, t: e.t });
    g.restore();
  };
  e.tap = function () { LIVE.ents.filter(c => c.kind === 'horse').forEach(c => { if (c.foal) c.prance = 0.01; else c.gTarget = 0; }); SFX.hooves(); };
  return e;
}

function mkCow(i) {
  const h = hp('cow'), e = base('cow', h.x + 220, h.y + (i ? 18 : -6) * FIG, 30); e.home = { x: h.x + (i ? 28 : -24) * FIG, y: h.y + (i ? 14 : -6) * FIG };
  e.tx = e.home.x; e.ty = e.home.y; e.idle = 2; e.seed = 3 + i * 5; e.graze = 0; e.dir = 1; e.alpha = 1;
  e.update = function (dt, tau) {
    e.t += dt; e.appear = Math.min(1, e.appear + dt * 1.2);
    if (tau > 1 && tau < 30) { e.alpha -= dt * 0.6; if (e.alpha <= 0) e.dead = true; return; }
    const mv = walker(e, dt, e.x > e.home.x + 60 ? 40 : 7 * FIG, 30 * FIG, 3, 8);
    e.graze += ((mv ? 0 : (Math.sin(e.t * 0.4 + i) > -0.3 ? 1 : 0)) - e.graze) * Math.min(1, dt * 1.5);
    if (e.moo > 0) { e.moo += dt; e.graze = 0; if (e.moo > 1.4) e.moo = 0; }
  };
  e.draw = function (g) {
    groundShadow(g, e.x, e.y, 28 * FIG, 6 * FIG, e.alpha);
    g.save(); g.translate(e.x, e.y); g.scale(e.dir * 0.78 * FIG, 0.78 * FIG); g.globalAlpha = clamp(e.alpha, 0, 1);
    drawCow(g, { graze: e.graze, ph: e.ph, walk: e.walk || 0, seed: e.seed, t: e.t }); g.restore();
  };
  e.tap = function () { e.moo = 0.01; SFX.moo(); };
  return e;
}

function mkDeer(stag) {
  const h = hp('deer'), e = base('deer', h.x + (stag ? 0 : 28) * FIG, h.y + (stag ? 0 : 10) * FIG, 32); e.stag = stag; e.home = { x: e.x, y: e.y };
  e.graze = 0; e.call = 0; e.bound = 0; e.dir = stag ? 1 : -1;
  e.update = function (dt) {
    e.t += dt; e.appear = Math.min(1, e.appear + dt * 1.2);
    if (e.call > 0) { e.call += dt; e.graze = 0; if (e.call > 1.5) { e.call = 0; } return; }
    if (e.bound > 0) { e.bound += dt; e.ph += dt * 12; e.walk = 1; e.x += e.dir * 30 * FIG * dt; if (e.bound > 1.2) { e.bound = 0; e.walk = 0; e.dir *= -1; e.tx = e.x; e.ty = e.y; } return; }
    const mv = walker(e, dt, 10 * FIG, 30 * FIG, 3, 7);
    e.graze += ((mv ? 0 : (Math.sin(e.t * 0.5 + (stag ? 0 : 2)) > 0 ? 1 : 0)) - e.graze) * Math.min(1, dt * 1.5);
  };
  e.draw = function (g) {
    const hop = e.bound > 0 ? Math.abs(Math.sin(e.bound * 8)) * 8 * FIG : 0;
    groundShadow(g, e.x, e.y, 26 * FIG, 5.5 * FIG, e.appear);
    g.save(); g.translate(e.x, e.y - hop); g.scale(e.dir * 0.82 * FIG, 0.82 * FIG); g.globalAlpha = e.appear;
    drawDeer(g, { stag, graze: e.graze, ph: e.ph, walk: e.walk || 0, winter: LIVE.season() === WIN ? 1 : 0 }); g.restore();
  };
  e.tap = function () { LIVE.ents.filter(c => c.kind === 'deer').forEach(c => { if (c.stag) c.call = 0.01; else c.bound = 0.01; }); SFX.deer(); };
  return e;
}

function mkFerry() {
  const a = LL(140.69, 41.775), b = LL(140.62, 41.2), e = base('ferry', a.x, a.y, 20);
  e.u = 0.3; e.v = 1; e.lastW = 0;
  e.update = function (dt) {
    e.t += dt; e.appear = 1;
    e.u += e.v * dt / 40; if (e.u > 1.15) e.v = -1; if (e.u < -0.08) e.v = 1;
    const u = clamp(e.u, 0, 1); e.x = lerp(a.x, b.x, u) + Math.sin(u * 3) * 6; e.y = lerp(a.y, b.y, u); e.dir = e.v > 0 ? -1 : 1;
    e.lastW += dt; if (e.lastW > 0.5 && e.u > 0 && e.u < 1) { e.lastW = 0; LIVE.rings.push({ x: e.x, y: e.y + 2, t: 0, life: 4, r0: 2, r1: 10, col: '245,250,255', w: 1, water: true }); }
  };
  e.draw = function (g) { if (e.u < 0 || e.u > 1) return; g.save(); g.translate(e.x, e.y); g.scale(e.dir * 1.1, 1.1); drawFerry(g); g.restore(); };
  e.tap = function () { SFX.pon(2); };
  return e;
}

// ---------- drawing the live world ----------
LIVE.draw = function (g) {
  if (!LIVE.ok) return;
  const S = LIVE.cur || seasonAt(0, true), v = VIEW.zoom, px = 1 / v.s, hk = WORLD.hk;
  // sea glints
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const s of LIVE.seaGlints) { const a = Math.max(0, Math.sin(LIVE.t * s.sp + s.ph)) * 0.4; if (a > 0.05) { g.globalAlpha = a; g.drawImage(SPARK, s.x - 6 * px, s.y - 2 * px, 12 * px, 4 * px); } }
  g.globalAlpha = 1;
  g.restore();
  // drift ice
  const ia = iceAmount();
  if (ia > 0) drawFloes(g, ia);
  // dolphins & water rings
  drawDolphins(g);
  for (const r of LIVE.rings) if (r.water) drawRing(g, r);
  // land
  drawSeasonBlend(g, S.a, S.b, S.p, S.kind);
  g.drawImage(WORLD.trace, hk.x, hk.y, hk.w, hk.h);
  drawDecals(g);
  if (WORLD.snow) { g.imageSmoothingEnabled = true; g.drawImage(WORLD.snow.canvas, hk.x, hk.y, WORLD.snow.hw * 2, WORLD.snow.hh * 2); }
  // meltwater glint on rivers
  if (LIVE.glint != null && LIVE.tau > 19 && LIVE.tau < 27) drawRiverGlint(g, keys(LIVE.tau, [[19, 0], [20.5, 1], [24, 1], [27, 0]]));
  drawPrints(g);
  // coast foam + seam
  g.save(); g.lineJoin = 'round';
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2.6 * px; g.setLineDash([3 * px, 9 * px]); g.lineDashOffset = -LIVE.t * 6 * px; g.stroke(GEO.hkPath);
  g.setLineDash([]); g.strokeStyle = 'rgba(60,45,25,0.45)'; g.lineWidth = 1.1 * px; g.stroke(GEO.hkPath);
  g.restore();
  // cloud shadows
  for (const c of LIVE.clouds) { g.save(); g.globalAlpha = 0.16 * (1 - 0.9 * (c.land || 0)); g.drawImage(c.img.shadow, c.x + 22, c.y + 34, c.img.w, c.img.h); g.restore(); }
  // figures sorted by depth
  const ents = LIVE.ents.slice().sort((a, b) => a.y - b.y);
  for (const e of ents) e.draw(g);
  drawSalmon(g);
  // falling petals / leaves / puffs
  for (const p of LIVE.parts) drawPart(g, p);
  for (const r of LIVE.rings) if (!r.water) drawRing(g, r);
  // appearance lights & sparkles
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const l of LIVE.lights) { const u = l.t / l.life, a = Math.sin(u * Math.PI) * 0.35; const gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r); gr.addColorStop(0, 'rgba(255,248,220,' + a + ')'); gr.addColorStop(1, 'rgba(255,248,220,0)'); g.fillStyle = gr; g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2); }
  for (const s of LIVE.sparkles) { const u = s.t / s.life; spark(g, s.x, s.y, s.s * px * (1 - u * 0.4), Math.sin(u * Math.PI)); }
  g.restore();
  // clouds
  for (const c of LIVE.clouds) { g.save(); g.globalAlpha = 0.88 * (1 - 0.82 * (c.land || 0)); g.drawImage(c.img, c.x, c.y, c.img.w, c.img.h); g.restore(); }
};
LIVE.drawScreen = function (g) {
  if (!LIVE.flakes.length) return;
  g.save(); g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cx = W / 2, cy = H / 2;
  for (const f of LIVE.flakes) {
    const h = Math.max(0, f.h), x = f.gx + (f.gx - cx) * h * 0.5, y = f.gy + (f.gy - cy) * h * 0.5, s = 2 + h * 9;
    g.globalAlpha = f.h < 0 ? Math.max(0, 1 + f.h / 0.06) * 0.8 : 0.85;
    g.drawImage(LIVE.flakeImg, x - s / 2, y - s / 2, s, s);
  }
  g.restore();
};
function drawRing(g, r) {
  if (r.t < 0) return;
  const u = r.t / r.life, rad = lerp(r.r0, r.r1, easeOut(u));
  g.save(); g.strokeStyle = 'rgba(' + r.col + ',' + ((1 - u) * (r.water ? 0.6 : 0.8)).toFixed(3) + ')'; g.lineWidth = r.w;
  g.beginPath(); g.ellipse(r.x, r.y, rad, rad * (r.water ? 0.55 : 0.75), 0, 0, TAU); g.stroke(); g.restore();
}
function drawPart(g, p) {
  if (p.kind === 'petal' || p.kind === 'leaf') {
    const a = p.landed ? 1 - p.t / 0.6 : 1;
    g.save(); g.translate(p.x, p.y - p.z); g.rotate(p.rot); g.scale(1, Math.abs(Math.cos(p.t * 4 + p.ph)) * 0.7 + 0.3);
    g.globalAlpha = a; g.fillStyle = p.col; ell(g, 0, 0, p.kind === 'petal' ? 3 : 4.4, p.kind === 'petal' ? 1.9 : 2.4); g.fill(); g.restore();
  } else if (p.kind === 'puff') {
    const a = 1 - p.t / p.life; g.fillStyle = 'rgba(255,255,255,' + (a * 0.9).toFixed(3) + ')'; ell(g, p.x, p.y - p.z, p.s, p.s); g.fill();
  } else if (p.kind === 'drop') {
    g.fillStyle = 'rgba(240,250,255,0.85)'; ell(g, p.x, p.y - p.z, 1.1, 1.4); g.fill();
  } else if (p.kind === 'bloom') {
    const u = clamp(p.t / p.life, 0, 1), k = easeOutBack(u);
    for (let i = 0; i < p.show.length; i++) { const f = p.show[i]; g.fillStyle = f.c; for (let j = 0; j < 5; j++) { const b = j / 5 * TAU; ell(g, f.x + Math.cos(b) * 3.6 * k, f.y + Math.sin(b) * 3.6 * k - 6 * (1 - u), 3.2 * k, 3.2 * k); g.fill(); } g.fillStyle = '#f2cf3a'; ell(g, f.x, f.y - 6 * (1 - u), 1.9 * k, 1.9 * k); g.fill(); }
  }
}
function drawPrints(g) {
  for (const p of LIVE.prints) {
    const s = snowAt(p.x, p.y); if (s < 0.05) continue;
    const a = Math.min(1, p.t * 3) * s;
    g.fillStyle = 'rgba(92,116,160,' + (a * 0.7).toFixed(3) + ')';
    if (p.kind === 'hole') { ell(g, p.x, p.y, 9, 5); g.fill(); g.fillStyle = 'rgba(80,100,140,' + (a * 0.5).toFixed(3) + ')'; ell(g, p.x + 0.8, p.y + 0.5, 3, 1.8); g.fill(); }
    else if (p.kind === 'fox') { ell(g, p.x, p.y, 3, 2.1); g.fill(); }
    else { // snow hare
      g.save(); g.translate(p.x, p.y); g.rotate(p.a);
      g.scale(2.5, 2.5); ell(g, 0, -1.6, 2.6, 1.1); g.fill(); ell(g, 0, 1.6, 2.6, 1.1); g.fill(); ell(g, -4.2, -0.6, 1.1, 0.9); g.fill(); ell(g, -6.2, 0.5, 1.1, 0.9); g.fill();
      g.restore();
    }
  }
}
function drawFloes(g, a) {
  const t = LIVE.t, e = easeOut(a), melt = LIVE.tau > 17;
  for (const f of LIVE.floes) {
    const la = clamp((a - f.delay * 0.15) / 0.85, 0, 1); if (la <= 0) continue;
    const sc = melt ? 0.55 + 0.45 * la : 1, dx = melt ? (1 - la) * 30 : -(1 - easeOut(la)) * 40, dy = melt ? -(1 - la) * 25 : -(1 - easeOut(la)) * 70;
    g.save(); g.translate(f.x + dx + Math.sin(t * 0.3 + f.ph) * 1.5, f.y + dy); g.rotate(f.rot + Math.sin(t * 0.2 + f.ph) * 0.02); g.scale(sc, sc);
    g.globalAlpha = melt ? la : Math.min(1, la * 2);
    const path = new Path2D(); f.pts.forEach((p, i) => i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])); path.closePath();
    g.save(); g.translate(1.8, 2.6); g.fillStyle = 'rgba(20,60,95,0.25)'; g.fill(path); g.restore();
    g.save(); g.scale(1.12, 1.15); g.translate(0, 1.2); g.fillStyle = 'rgba(175,222,238,0.6)'; g.fill(path); g.restore();
    g.fillStyle = lg(g, -f.rad, -f.rad, f.rad, f.rad, [[0, '#ffffff'], [1, '#dce9f1']]); g.fill(path);
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 0.8; g.stroke(path);
    g.restore();
  }
}
function drawDecals(g) {
  const tau = LIVE.tau, D2 = LIVE.decal, y0 = LIVE.year;
  const put = (img, key, a, reveal, yoff) => {
    if (a <= 0.01) return; const p = hp(key);
    g.save(); g.globalAlpha = a;
    if (reveal < 1) { g.beginPath(); g.ellipse(p.x, p.y, img.w * 0.62 * easeOut(reveal) + 1, img.h * 0.62 * easeOut(reveal) + 1, 0, 0, TAU); g.clip(); }
    g.drawImage(img, p.x - img.w / 2, p.y - img.h / 2 + (yoff || 0), img.w, img.h); g.restore();
  };
  // shiba-zakura
  if (LIVE.shibaOn != null) {
    const r = keys(tau, [[25, 0], [27.5, 1]]);
    if (y0 > 0 || tau > 25) put(D2.shibaT, 'shiba', 1, 1);
    put(D2.shiba, 'shiba', keys(tau, [[24.9, 0], [25, 1], [31, 1], [34, 0]]), tau >= 25 && tau < 28 ? r : 1);
  }
  if (LIVE.lavOn != null) {
    if (y0 > 0 || tau > 46) put(D2.lavT, 'lavender', 1, 1);
    put(D2.lav, 'lavender', keys(tau, [[31.9, 0], [32, 1], [46, 1], [48.5, 0]]), tau >= 32 && tau < 35 ? keys(tau, [[32, 0], [34.5, 1]]) : 1);
  }
  if (LIVE.sunOn != null) {
    const grow = keys(tau, [[35, 0], [37.5, 1]]);
    if (y0 > 0 || tau > 52) put(D2.sunS, 'sunflower', keys(tau, [[30, 1], [37, 0], [52, 0], [55, 1]]), 1, -18);
    if (tau >= 35 && tau < 57) {
      const p = hp('sunflower'), bloomA = keys(tau, [[46, 1], [48.5, 0]]), droopA = keys(tau, [[46, 0], [48, 1], [53, 1], [56, 0]]);
      g.save(); g.translate(p.x, p.y + 24); g.scale(1, grow); g.translate(-p.x, -p.y - 24);
      if (bloomA > 0.01) { g.globalAlpha = bloomA; g.drawImage(D2.sunB, p.x - 75, p.y - 60, 150, 84); }
      if (droopA > 0.01) { g.globalAlpha = droopA; g.drawImage(D2.sunD, p.x - 75, p.y - 60, 150, 84); }
      g.restore();
    }
  }
}
function drawRiverGlint(g, a) {
  g.save(); g.globalAlpha = a; g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = 'rgba(120,200,250,0.9)'; g.lineWidth = 3.2;
  for (const r of RIVERS) { g.beginPath(); r.forEach((q, i) => { const p = LL(q[0], q[1]); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.4; g.setLineDash([4, 14]); g.lineDashOffset = -LIVE.t * 18;
  for (const r of RIVERS) { g.beginPath(); r.forEach((q, i) => { const p = LL(q[0], q[1]); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.stroke(); }
  g.restore();
}
// dolphins jumping in Uchiura bay (summer)
const DOL = { jumps: [], next: 0 };
function drawDolphins(g) {
  const tau = LIVE.tau, on = LIVE.dolOn != null && tau > 41 && tau < 48;
  if (on && LIVE.t > DOL.next) {
    DOL.next = LIVE.t + 1.6 + RND() * 1.6;
    const h = hp('dolphin'), dir = RND() < 0.5 ? 1 : -1;
    DOL.jumps.push({ x: h.x + (RND() - 0.5) * 70, y: h.y + (RND() - 0.5) * 30, dir, t: 0, sp1: false, sp2: false });
  }
  for (const j of DOL.jumps) {
    j.t += LIVE.dt || 0; const u = j.t / 1.2, L = 56 * FIG;
    if (!j.sp1) { j.sp1 = true; splash(j.x - j.dir * L / 2, j.y, 6, false); SFX.splash(); }
    if (u >= 1 && !j.sp2) { j.sp2 = true; splash(j.x + j.dir * L / 2, j.y, 8, true); }
    if (u < 1) {
      const x = j.x + j.dir * (u - 0.5) * L, z = Math.sin(u * Math.PI) * 30 * FIG, ang = Math.atan2(-Math.cos(u * Math.PI) * 30 * Math.PI, L) * j.dir;
      g.save(); g.fillStyle = 'rgba(20,50,80,0.18)'; ell(g, x, j.y + 2, 14, 3); g.fill(); g.restore();
      g.save(); g.translate(x, j.y - z); g.scale(j.dir * 0.95 * FIG, 0.95 * FIG); g.rotate(ang * j.dir); drawDolphin(g); g.restore();
    }
  }
  DOL.jumps = DOL.jumps.filter(j => j.t < 1.4);
}
const SAL = { jumps: [], next: 0 };
function drawSalmon(g) {
  const tau = LIVE.tau, on = LIVE.salOn != null && tau > 51 && tau < 58.5;
  const a = LL(144.98, 43.615), b = LL(145.12, 43.66);
  if (on && LIVE.t > SAL.next) { SAL.next = LIVE.t + 0.7 + RND() * 1.0; const u = RND(); SAL.jumps.push({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), t: 0 }); }
  for (const j of SAL.jumps) {
    j.t += LIVE.dt || 0; const u = j.t / 0.8;
    if (!j.s) { j.s = true; splash(j.x, j.y, 5, false); if (RND() < 0.4) SFX.plop(); }
    if (u < 1) { g.save(); g.translate(j.x - (u - 0.5) * 16 * FIG, j.y - Math.sin(u * Math.PI) * 16 * FIG); g.scale(-0.95 * FIG, 0.95 * FIG); g.rotate((u - 0.5) * 1.6); drawSalmon(g); g.restore(); }
  }
  SAL.jumps = SAL.jumps.filter(j => j.t < 0.9);
}

// ---------- touch on the living map ----------
LIVE.down = function (sx, sy) {
  if (!LIVE.ok) return;
  const v = VIEW.zoom, p = s2w(v, sx, sy);
  // creatures first (generous radius)
  let best = null, bd = 1e9;
  for (const e of LIVE.ents) {
    if (e.appear < 0.3 && e.kind !== 'ferry') continue;
    const cy = e.y - e.hitR * 0.8, d = Math.hypot(p.x - e.x, p.y - cy) * v.s;
    if (d < e.hitR * v.s + 22 && d < bd) { bd = d; best = e; }
  }
  if (best) { best.tap(); highlightTap(best.x, best.y - best.hitR); LIVE.trail = null; return; }
  if (onHokkaido(p.x, p.y)) { landTouch(p.x, p.y, true); LIVE.trail = { x: sx, y: sy }; }
  else { splash(p.x, p.y, 10, true); LIVE.rings.push({ x: p.x, y: p.y, t: -0.4, life: 2.6, r0: 4, r1: 44, col: '235,248,255', w: 1.6, water: true }); SFX.plop(); LIVE.trail = null; }
};
LIVE.move = function (sx, sy) {
  if (!LIVE.trail) return;
  if (Math.hypot(sx - LIVE.trail.x, sy - LIVE.trail.y) < 26) return;
  LIVE.trail.x = sx; LIVE.trail.y = sy;
  const p = s2w(VIEW.zoom, sx, sy);
  if (onHokkaido(p.x, p.y)) landTouch(p.x, p.y, false);
};
LIVE.up = function () { LIVE.trail = null; };
function highlightTap(x, y) { LIVE.rings.push({ x, y, t: 0, life: 0.7, r0: 6, r1: 26, col: '255,250,225', w: 2 }); }
function landTouch(x, y, first) {
  const s = LIVE.season(), snowy = snowAt(x, y) > 0.4;
  if (snowy) {
    // snow hare tracks and a puff of powder
    const a = LIVE.trail ? Math.atan2(y - (LIVE.lastLand ? LIVE.lastLand.y : y), x - (LIVE.lastLand ? LIVE.lastLand.x : x - 1)) : -0.3;
    LIVE.prints.push({ x, y, a, t: 0, kind: 'hare' });
    snowPuff(x, y, first ? 10 : 4);
    if (first) SFX.crunch(); else if (RND() < 0.5) SFX.tick();
  } else {
    const cols = s === SPR ? ['#f6a6c8', '#ffffff', '#f7d24a', '#e980b4'] : s === SUM ? ['#8a63c6', '#f5c518', '#a77ad8', '#ffffff'] : s === AUT ? null : ['#ffffff'];
    if (cols) {
      const n = first ? 9 : 4, r = first ? 24 : 13, show = [];
      for (let i = 0; i < n; i++) { const a = RND() * TAU, d = Math.sqrt(RND()) * r; show.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.8, c: cols[(RND() * cols.length) | 0] }); }
      LIVE.parts.push({ kind: 'bloom', x, y, t: 0, life: 0.5, cols, n: n + 4, r, show });
      if (first) SFX.flower(); else if (RND() < 0.4) SFX.pon(7 + ((RND() * 3) | 0));
    } else {
      burstLeaves(x, y, 14, first ? 10 : 4, ['#d43c28', '#e8762f', '#f1b23a', '#b8502a'], 'leaf');
      if (first) SFX.leaves();
    }
  }
  if (first) highlightTap(x, y);
  LIVE.lastLand = { x, y };
}

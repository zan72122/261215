// 水族館の水槽サンドボックス：入口
import * as THREE from 'three';
import { setupEnvironment, U } from './env.js';
import { loadWorld } from './scene.js';
import { SandTrace, SandPuffs, Bubbles } from './fx.js';
import { Fish, School, Turtle, Chest, Star, Shell, Plants, RingShow } from './actors.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { setSeed, rr, rnd, clamp } from './util.js';

const Q = new URLSearchParams(location.search);
if (Q.has('seed')) setSeed(+Q.get('seed'));

const CAM_POS = new THREE.Vector3(0, 2.9, 10.2);
const CAM_LOOK = new THREE.Vector3(0, 1.8, 0);
// 確認用：?cam=px,py,pz,tx,ty,tz でカメラを固定
const CAM_FIX = Q.has('cam') ? Q.get('cam').split(',').map(Number) : null;
if (CAM_FIX) { CAM_POS.set(CAM_FIX[0], CAM_FIX[1], CAM_FIX[2]); CAM_LOOK.set(CAM_FIX[3], CAM_FIX[4], CAM_FIX[5]); }
const H_TAN = 0.6; // 横方向の画角（tan）を固定して、どの画面比でも水槽の幅が収まるように

async function boot() {
  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
  let dpr = Q.has('dpr') ? +Q.get('dpr') : maxDpr;
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 90);
  camera.position.copy(CAM_POS);
  camera.lookAt(CAM_LOOK);

  const ui = new UI(document.getElementById('overlay'));
  const W = { scene, camera, sound: new Sound(), t: 0 };
  window.__game = W;
  if (Q.has('debug')) W.renderer = renderer;

  const envObjs = setupEnvironment(renderer, scene, camera);
  W.trace = new SandTrace();
  const { parts, source } = await loadWorld({ forceFallback: Q.has('fallback') });
  W.source = source;
  scene.add(parts.root);
  W.P = parts;
  W.puffs = new SandPuffs(scene);
  W.bubbles = new Bubbles(scene, parts.bubbleGeo, parts.bubbleMat, parts.bubbles);
  W.show = new RingShow(W);
  W.onRing = (active) => W.sound.setRingDuck(active);
  W.school = new School(W);
  W.fish = parts.fish.map((rec, i) => new Fish(W, rec, i));
  W.turtle = new Turtle(W, parts.turtle);
  W.chest = new Chest(W, parts.chest);
  W.stars = parts.stars.map((r, i) => new Star(W, r, i));
  W.shells = parts.shells.map((r, i) => new Shell(W, r, i));
  W.plants = new Plants(W, parts.corals, parts.seaweeds);
  W.bubbles.onPop = (b) => { if (b.loud || b.hero) W.sound.plip(); };

  // ---------- 画面サイズ ----------
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    const a = w / h;
    const vt = clamp(H_TAN / a, 0.36, 0.78);
    camera.aspect = a;
    camera.fov = (2 * Math.atan(vt) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    W.puffs.setScale((h * dpr) / 2 / vt);
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- 1 ステップ分の世界の更新 ----------
  const airSrc = new THREE.Vector3(-2.75, 0.25, -3.5);
  let airT = 0, heroT = 0.8;
  const camDrift = new THREE.Vector3();
  function step(dt) {
    W.t += dt;
    const t = W.t;
    U.uTime.value = t;
    W.show.update(t);
    // 岩のうしろのエアストーンから泡が上がりつづける
    airT -= dt; heroT -= dt;
    if (airT < 0) { airT = rr(0.07, 0.14); W.bubbles.spawn(airSrc.x + rr(-0.08, 0.08), airSrc.y, airSrc.z + rr(-0.08, 0.08), rr(0.025, 0.06), { vy: 0.3 }); }
    if (heroT < 0) { heroT = rr(1.4, 2.0); W.bubbles.spawn(airSrc.x, airSrc.y, airSrc.z, rr(0.11, 0.15), { vy: 0.3, wantHero: true }); }
    for (const f of W.fish) f.update(dt, t);
    W.school.update(dt, t);
    W.turtle.update(dt, t);
    W.chest.update(dt, t);
    for (const s of W.stars) s.update(dt, t);
    for (const s of W.shells) s.update(dt, t);
    for (const f of W.fish) W.plants.impulse(f.p, f.v, dt * 2.2, 1.0);
    W.plants.impulse(W.turtle.p, W.turtle.v, dt * 4, 1.6);
    dragStep(dt, t);
    W.plants.update(dt);
    W.bubbles.update(dt, t);
    W.puffs.update(dt);
    W.trace.update(dt);
    envObjs.shafts.userData.update(t);
    // ゆっくり呼吸するようなカメラ
    if (!CAM_FIX) camDrift.set(Math.sin(t * 0.07) * 0.25, Math.sin(t * 0.11) * 0.08, Math.sin(t * 0.05) * 0.15);
    camera.position.copy(CAM_POS).add(camDrift);
    camera.lookAt(CAM_LOOK);
  }

  // ---------- 入力（タップとドラッグだけ） ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function probe(x, y) {
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const r = ray.ray;
    let g = null, dg = Infinity;
    if (r.direction.y < -1e-3) { dg = -r.origin.y / r.direction.y; g = r.at(dg, new THREE.Vector3()); }
    const onSand = !!g && dg < 11.5 && Math.abs(g.x) < 7.5 && g.z > -6;
    return { r: r.clone(), g, dg, onSand };
  }
  const glassPoint = (info, dist = 4.4) => {
    const p = info.r.at(dist, new THREE.Vector3());
    p.y = Math.max(p.y, 0.55); p.x = clamp(p.x, -5, 5);
    return p;
  };
  const tmp = new THREE.Vector3();
  function screenOf(world, radius) {
    tmp.copy(world).project(camera);
    if (tmp.z > 1) return null;
    const x = ((tmp.x + 1) / 2) * window.innerWidth, y = ((1 - tmp.y) / 2) * window.innerHeight;
    const dist = camera.position.distanceTo(world);
    const tanH = Math.tan((camera.fov * Math.PI) / 360);
    return { x, y, r: (radius / dist) * (window.innerHeight / 2) / tanH, dist };
  }
  function pickAt(x, y) {
    const c = [];
    const add = (type, ref, center, radius, bias, extra) => c.push({ type, ref, center, radius, bias, extra });
    for (const f of W.fish) add('fish', f, f.p, 0.55 * f.size, 0.7, 46);
    add('turtle', W.turtle, W.turtle.obj.position, 1.0, 0.8, 30);
    const cp = W.chest.rec.obj.position;
    add('chest', W.chest, new THREE.Vector3(cp.x, 0.3, cp.z), 0.6, 1, 26);
    for (const s of W.stars) add('star', s, s.obj.position.clone().setY(0.06), 0.42, 1, 24);
    for (const s of W.shells) add('shell', s, s.obj.position.clone().setY(0.1), 0.32, 1, 24);
    for (const pl of W.plants.list) add('plant', pl, pl.obj.position.clone().setY(pl.height * 0.55), Math.max(0.45, pl.height * 0.45), 1.05, 18);
    for (const r of W.P.rocks) add('rock', r, r.position.clone().setY(0.3), 0.75, 1.15, 14);
    let best = null, bestS = Infinity;
    for (const k of c) {
      const s = screenOf(k.center, k.radius);
      if (!s) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      const lim = s.r * 1.1 + k.extra;
      if (d > lim) continue;
      const score = (d / lim) * k.bias + s.dist * 0.01;
      if (score < bestS) { bestS = score; best = k; }
    }
    return best;
  }
  function nearestFish(x, y) {
    let best = W.fish[0], bd = Infinity;
    for (const f of W.fish) {
      const s = screenOf(f.p, 0.5);
      const d = s ? Math.hypot(s.x - x, s.y - y) : 1e9;
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  function tap(x, y) {
    ui.ripple(x, y);
    const hit = pickAt(x, y);
    const info = probe(x, y);
    if (hit) {
      const ref = hit.ref;
      switch (hit.type) {
        case 'fish': ref.comeTo(glassPoint(info)); W.sound.fishCome(); return;
        case 'turtle': {
          const p = info.r.at(6.2, new THREE.Vector3());
          p.y = clamp(p.y, 1.0, 3.0); p.z = Math.min(p.z, 4.5); p.x = clamp(p.x, -4, 4);
          W.turtle.greet(p); W.sound.turtle(); return;
        }
        case 'chest':
          if (!W.chest.open()) { const p = W.chest.rec.obj.position; W.bubbles.spawn(p.x, 0.6, p.z, 0.06, { vy: 0.5, loud: true }); W.sound.bubble(0.15, 1); }
          return;
        case 'star': case 'shell': ref.tap(); return;
        case 'plant': {
          const b = ref.obj.position;
          const dir = new THREE.Vector3(b.x - camera.position.x, 0, b.z - camera.position.z).normalize();
          dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), rr(-1.2, 1.2));
          ref.vel.x += dir.x * 2.2 / (ref.soft < 1 ? 1.6 : 1); ref.vel.z += dir.z * 2.2 / (ref.soft < 1 ? 1.6 : 1);
          for (let k = 0; k < 5; k++) W.bubbles.spawn(b.x + rr(-0.2, 0.2), ref.height * rr(0.4, 0.9), b.z + rr(-0.2, 0.2), rr(0.025, 0.05), { vy: 0.3 });
          W.sound.bubble(0.14, 0.9); W.sound.bell(Math.floor(rnd() * 5) + 2, 0.08, 0.05);
          return;
        }
        case 'rock': {
          const b = ref.position;
          W.puffs.emit(b.x + rr(-0.4, 0.4), 0.02, b.z + 0.5, 18, 0.8);
          for (let k = 0; k < 4; k++) W.bubbles.spawn(b.x + rr(-0.3, 0.3), 0.3 + k * 0.1, b.z + rr(-0.2, 0.3), rr(0.03, 0.06), { vy: 0.3 });
          W.sound.puff(0.12);
          nearestFish(x, y).peckAt(new THREE.Vector3(b.x + rr(-0.3, 0.3), 0, b.z + 0.7));
          return;
        }
      }
    }
    if (info.onSand) {
      W.trace.dent(info.g.x, info.g.z, 0.4, 1);
      W.puffs.emit(info.g.x, 0.02, info.g.z, 30, 1.0);
      W.sound.puff(0.16);
      nearestFish(x, y).peckAt(info.g);
    } else {
      nearestFish(x, y).comeTo(glassPoint(info));
      W.sound.fishCome();
    }
  }

  const pointers = new Map();
  let lead = null;
  const drag = { active: false, pt: new THREE.Vector3(), prev: new THREE.Vector3(), lastG: null, bubT: 0, puffD: 0, vel: new THREE.Vector3() };
  function onDown(e) {
    W.sound.unlock();
    ui.onInput();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
    pointers.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, drag: false });
    e.preventDefault();
  }
  function onMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (!p.drag && Math.hypot(p.x - p.x0, p.y - p.y0) > 16) {
      p.drag = true; lead = e.pointerId; drag.lastG = null;
      const info = probe(p.x, p.y);
      drag.prev.copy(info.onSand ? info.g : info.r.at(5.2, new THREE.Vector3()));
    }
    ui.onInput();
  }
  function onUp(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    W.sound.unlock();
    if (!p.drag && e.type === 'pointerup') tap(p.x, p.y);
    pointers.delete(e.pointerId);
    if (lead === e.pointerId) {
      lead = null;
      for (const [id, q] of pointers) if (q.drag) lead = id;
    }
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('touchend', () => W.sound.unlock(), { passive: true });
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // ドラッグ中は毎フレーム：魚が指についてくる。砂の上なら砂にすじ、水の中なら小さな泡の跡
  function dragStep(dt, t) {
    const p = lead !== null ? pointers.get(lead) : null;
    if (!p) { drag.active = false; return; }
    drag.active = true;
    const info = probe(p.x, p.y);
    let follow;
    if (info.onSand) {
      const g = info.g;
      if (drag.lastG) {
        const d = drag.lastG.distanceTo(g);
        if (d > 0.04) {
          W.trace.trail(drag.lastG.x, drag.lastG.z, g.x, g.z, 0.3, 1);
          drag.puffD += d;
          if (drag.puffD > 0.35) { drag.puffD = 0; W.puffs.emit(g.x, 0.02, g.z, 5, 0.45); }
          drag.lastG.copy(g);
        }
      } else drag.lastG = g.clone();
      follow = new THREE.Vector3(g.x, 0.5, g.z);
    } else {
      drag.lastG = null;
      follow = info.r.at(5.2, new THREE.Vector3());
      follow.y = Math.max(0.6, follow.y);
      drag.bubT -= dt;
      if (drag.bubT < 0 && drag.pt.distanceTo(follow) > 0.02) {
        drag.bubT = 0.06;
        W.bubbles.spawn(follow.x + rr(-0.05, 0.05), follow.y, follow.z + rr(-0.05, 0.05), rr(0.02, 0.04), { vy: 0.15 });
      }
    }
    drag.vel.subVectors(follow, drag.pt).divideScalar(Math.max(dt, 1e-3));
    drag.pt.copy(follow);
    W.plants.impulse(follow, drag.vel, dt * 1.2, 1.0);
    for (const f of W.fish) f.follow(follow, t);
  }

  // ---------- ループ ----------
  const hud = Q.has('debug');
  let last = performance.now(), start = last, fpsAcc = 0, fpsN = 0, adaptAcc = 0, adaptN = 0, adaptT = 0;
  const ff = +(Q.get('ff') || 0);
  for (let i = 0; i < ff * 30; i++) step(1 / 30);
  renderer.compile(scene, camera);
  ui.ready();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) W.sound.suspend(); else { W.sound.resume(); last = performance.now(); }
  });

  function hintPos() {
    // 画面の真ん中にいちばん近い魚
    let best = null, bd = Infinity;
    for (const f of W.fish) {
      if (f.busy) continue;
      const s = screenOf(f.p, 0.5);
      if (!s) continue;
      const d = Math.hypot(s.x - window.innerWidth / 2, s.y - window.innerHeight * 0.45);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  const timeScale = +(Q.get('ts') || 1);
  function frame(now) {
    const dt = Math.min(0.1, ((now - last) / 1000) * timeScale);
    last = now;
    // 重いフレームでもばねや群れが乱れないよう 1/30 秒以下に分けて進める
    const n = Math.max(1, Math.ceil(dt / (1 / 30)));
    for (let i = 0; i < n; i++) step(dt / n);
    renderer.render(scene, camera);
    ui.update(now, (now - start) / 1000, hintPos());
    // 重いときだけ解像度を少し下げる
    adaptAcc += dt; adaptN++; adaptT += dt;
    if (adaptT > 2.5 && !Q.has('dpr')) {
      const avg = adaptAcc / adaptN;
      if (avg > 0.021 && dpr > 1.25) { dpr = Math.max(1.25, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); }
      adaptAcc = 0; adaptN = 0; adaptT = 0;
    }
    if (hud) {
      fpsAcc += dt; fpsN++;
      if (fpsAcc > 0.5) {
        const info = renderer.info.render;
        ui.debug(`${source} | fps ${(fpsN / fpsAcc).toFixed(0)} | tris ${info.triangles} | calls ${info.calls} | dpr ${dpr} | t ${W.t.toFixed(1)}${W.show.active ? ' RING' : ''}`);
        fpsAcc = 0; fpsN = 0;
      }
    }
    window.__done = true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot().catch((e) => {
  console.error(e);
  const l = document.getElementById('loader');
  if (l) l.classList.add('err');
});

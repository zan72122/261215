// 那覇空港 到着ロビー：床のタイルで音楽をつくる
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  X0, Z0, COLS, ROWS, TILE, BEAT, SPEED, WALL_Z, GATE_X, GATE_W, GATE_H, Z_SPAWN,
  GROOVES, DEFAULT_FLOOR, laneZ, noteFor,
} from './config.js';
import { buildLobby } from './lobby.js';
import { buildExterior } from './exterior.js';
import { buildFloor } from './floor.js';
import { Sound } from './audio.js';
import { makePerson, makeSuitcase, makeCart, Traveler, Path, disposePerson } from './people.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(pixelRatio);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#F3EEE4');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 60);
const CAM_POS = new THREE.Vector3(-0.35, 8.2, 7.6);
const CAM_TARGET = new THREE.Vector3(-0.35, 0.5, -1.4);
camera.position.copy(CAM_POS);
camera.lookAt(CAM_TARGET);

// 光
const hemi = new THREE.HemisphereLight('#FFFDF6', '#CDBDA4', 1.35);
scene.add(hemi);
const key = new THREE.DirectionalLight('#FFF3DF', 1.55);
key.position.set(-4, 10, 7);
scene.add(key);
const rim = new THREE.DirectionalLight('#E2F1FF', 0.75);
rim.position.set(3, 6, -10);
scene.add(rim);

const lobby = buildLobby(scene);
const exterior = buildExterior(scene);
const floor = buildFloor(scene);
const sound = new Sound();

// 床の楽譜を読みこむ
const SAVE_KEY = 'd02-naha-floor-v1';
function loadFloor() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (Array.isArray(s) && s.length === ROWS && s.every((r) => Array.isArray(r) && r.length === COLS)) return s;
  } catch (e) { /* なし */ }
  return DEFAULT_FLOOR;
}
floor.setAll(params.has('fresh') ? DEFAULT_FLOOR : loadFloor());
let saveTimer = 0;
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(floor.states())); } catch (e) { /* なし */ }
  }, 600);
}

// ---------- 画面の大きさ ----------
const keyPts = [];
for (const [x, z] of [[X0 - 0.3, Z0 + ROWS * TILE + 0.3], [X0 + COLS * TILE + 0.3, Z0 + ROWS * TILE + 0.3], [X0 - 0.3, Z0 - 0.3], [X0 + COLS * TILE + 0.3, Z0 - 0.3]]) keyPts.push(new THREE.Vector3(x, 0, z));
const _v = new THREE.Vector3();
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  camera.aspect = w / h;
  // 床の四隅が入る一番せまい画角
  let fov = 30;
  for (; fov < 80; fov += 0.5) {
    camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    let ok = true;
    for (const p of keyPts) {
      _v.copy(p).project(camera);
      if (Math.abs(_v.x) > 0.98 || Math.abs(_v.y) > 0.97) { ok = false; break; }
    }
    if (ok) break;
  }
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------- 旅行客の見た目 ----------
const SKINS = ['#F3D0B4', '#EBBE9A', '#DDA882', '#C99270', '#F6DCC6', '#B07A57'];
const HAIRS = ['#2B211C', '#3A2A20', '#1D1A18', '#5A3B26', '#7E6248', '#BDB6AC', '#1F1B19'];
const SHIRTS = ['#FFFFFF', '#F6D155', '#73C2E6', '#F29191', '#9BD18B', '#3F70B2', '#F5A35A', '#ECE6D8', '#B88AE8', '#FF8AB0', '#2F9E8F', '#FFB4A2'];
const PANTS = ['#2E3B55', '#4A5568', '#C9B79C', '#3D3D3D', '#7C8EA8', '#EFE8D8', '#6B7F5A'];
const SKIRTS = ['#F2A7B8', '#8FC6E8', '#F6E3A1', '#2E3B55', '#C7E3B5', '#FFFFFF'];
const SHOES = ['#FFFFFF', '#333333', '#8B5A3C', '#D94F4F', '#3F6FB5', '#E8E1D4'];
const CASES = ['#E53935', '#FB8C00', '#FDD835', '#7CB342', '#43A047', '#00ACC1', '#29B6F6', '#1E88E5', '#5E6AD2', '#8E24AA', '#EC407A', '#F5F5F2', '#B0BEC5', '#3E4A55', '#4DB6AC', '#FF7043', '#F48FB1', '#9CCC65'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function adult(extra = {}) {
  const skirt = Math.random() < 0.3 ? pick(SKIRTS) : null;
  const o = {
    height: 1.56 + Math.random() * 0.24,
    skin: pick(SKINS), hair: pick(HAIRS), shirt: pick(SHIRTS), pants: pick(PANTS), shoes: pick(SHOES),
    skirt,
    hairStyle: skirt ? pick(['long', 'bun', 'short']) : pick(['short', 'short', 'long']),
    hat: Math.random() < 0.18 ? 'straw' : Math.random() < 0.15 ? 'cap' : null,
    hatColor: pick(['#3D5A80', '#D94F4F', '#2F9E8F', '#F6D155']),
    shorts: !skirt && Math.random() < 0.2,
    longSleeve: Math.random() < 0.15,
    backpack: Math.random() < 0.18 ? pick(['#3F70B2', '#D94F4F', '#4A5568', '#F5A35A']) : null,
  };
  return makePerson(Object.assign(o, extra));
}
function kid(extra = {}) {
  const skirt = Math.random() < 0.4 ? pick(SKIRTS) : null;
  const o = {
    kid: true, height: 1.0 + Math.random() * 0.22,
    skin: pick(SKINS), hair: pick(HAIRS.slice(0, 5)), shirt: pick(SHIRTS), pants: pick(PANTS), shoes: pick(SHOES),
    skirt, hairStyle: skirt ? pick(['long', 'bun']) : 'short', shorts: !skirt,
    hat: Math.random() < 0.25 ? 'cap' : null, hatColor: pick(['#F6D155', '#73C2E6', '#F29191']),
    backpack: Math.random() < 0.3 ? pick(['#F6D155', '#FF8AB0', '#73C2E6']) : null,
  };
  return makePerson(Object.assign(o, extra));
}

// ---------- 出発の段どり ----------
let W = 0;                 // 世界の時刻（秒）
const travelers = [];
const laneLastT = new Array(ROWS).fill(-1e9);
const lineLastDoor = { back: -1e9, front: -1e9 };
const DOOR_S = WALL_Z - Z_SPAWN;

function lineFor(r) { return r <= 2 ? 'back' : 'front'; }
function lineXFor(r) { return r <= 2 ? GATE_X + 0.4 : GATE_X - 0.4; }

// 前輪がちょうど拍の頭で楽譜床に入るように出発時刻を決める
function plan(r, gap, front, laneGapBeats, doorGap, targetT = 0) {
  const path = new Path(lineXFor(r), laneZ(r));
  const sR = path.sAtX(X0 - front);
  const sP = sR - gap;
  const lead = sP / SPEED;
  let T = Math.ceil((W + 0.05 + lead) / BEAT) * BEAT;
  if (targetT > T) T = Math.ceil(targetT / BEAT - 1e-6) * BEAT;
  T = Math.max(T, laneLastT[r] + laneGapBeats * BEAT);
  const line = lineFor(r);
  const door = lineLastDoor[line] + doorGap;
  // 扉を通る時刻 = W0 + DOOR_S/SPEED
  const needT = door - DOOR_S / SPEED + lead;
  if (T < needT) T = Math.ceil(needT / BEAT - 1e-6) * BEAT;
  return { path, T, W0: T - lead };
}
function commit(r, pl, doorGap) {
  laneLastT[r] = pl.T;
  lineLastDoor[lineFor(r)] = pl.W0 + DOOR_S / SPEED;
}

function spawn(kind, person, roller, r, opts = {}) {
  let gap = 0, front = 0;
  if (roller) {
    if (kind === 'cart') { gap = 0.95; front = roller.front; }
    else { gap = -(0.36 + roller.dims.w / 2); front = roller.front; }
  }
  const pl = plan(r, gap, front, opts.laneGap ?? 3, opts.doorGap ?? (kind === 'cart' ? 1.8 : 1.0), opts.targetT || 0);
  commit(r, pl);
  const tr = new Traveler(scene, { person, roller, lane: r, path: pl.path, kind, gap, W0: pl.W0 });
  tr.T = pl.T;
  travelers.push(tr);
  return tr;
}

function spawnNormal() {
  const roll = Math.random();
  // 空いている列を選ぶ
  const lanes = [0, 1, 2, 3, 4, 5].sort((a, b) => laneLastT[a] - laneLastT[b] + (Math.random() - 0.5) * 3);
  const r = lanes[0];
  if (roll < 0.28) spawn('walk', adult(), makeSuitcase('M', pick(CASES)), r);
  else if (roll < 0.5) spawn('walk', adult(), makeSuitcase('L', pick(CASES)), r);
  else if (roll < 0.64) spawn('walk', adult({ longSleeve: Math.random() < 0.5 }), makeSuitcase('S', pick(CASES)), r);
  else if (roll < 0.84) {
    // 親子
    const a = spawn('walk', adult(), makeSuitcase(pick(['M', 'L']), pick(CASES)), r);
    const r2 = r < ROWS - 1 ? r + 1 : r - 1;
    if (laneLastT[r2] < a.T - 2 * BEAT) {
      spawn('walk', kid(), makeSuitcase('K', pick(['#F48FB1', '#FDD835', '#29B6F6', '#9CCC65', '#FF7043'])), r2, { targetT: a.T });
    }
  } else spawn('cart', adult(), makeCart([pick(CASES), pick(CASES)]), r);
}

// ---------- 団体旅行客 ----------
const GROUP_KINDS = ['tour', 'school', 'family'];
let groupIndex = 0;
let nextGroupAt = 45;
let chimed = false;
let groupUntil = -1;

function startGroup() {
  sound.bgmDuck('group', -12.0, 0.1, 2.0, 1.5);
  const kindName = GROUP_KINDS[groupIndex % GROUP_KINDS.length];
  groupIndex++;
  const order = [5, 4, 3, 2, 1, 0];
  // ガイドさん（旗）
  const flagColor = kindName === 'school' ? '#2F7DD1' : '#FFC928';
  const guide = adult({ flag: flagColor, hat: kindName === 'tour' ? 'cap' : null, hatColor: '#FFC928', shirt: kindName === 'tour' ? '#2F9E8F' : '#FFFFFF', pants: '#2E3B55', skirt: null, backpack: null });
  const g = spawn('guide', guide, null, 2, { laneGap: 0, doorGap: 0.4 });
  const gDoor = g.W0 + DOOR_S / SPEED;
  lineLastDoor.front = Math.max(lineLastDoor.front, gDoor + 0.2);
  lineLastDoor.back = Math.max(lineLastDoor.back, gDoor);
  const used = new Set();
  const nextColor = () => {
    let c; let k = 0;
    do { c = pick(CASES); k++; } while (used.has(c) && k < 30);
    used.add(c);
    return c;
  };
  const n = 18;
  for (let i = 0; i < n; i++) {
    const r = order[i % 6];
    let person, roller, kind = 'walk';
    if (kindName === 'tour') {
      person = adult({ hat: 'cap', hatColor: '#FFC928', backpack: null });
      roller = makeSuitcase(pick(['L', 'M', 'M', 'S']), nextColor());
    } else if (kindName === 'school') {
      const girl = Math.random() < 0.5;
      person = makePerson({
        height: 1.42 + Math.random() * 0.16, skin: pick(SKINS), hair: pick(HAIRS.slice(0, 5)),
        shirt: '#FFFFFF', pants: '#26324A', skirt: girl ? '#26324A' : null, shoes: '#3A2E28',
        hairStyle: girl ? pick(['long', 'bun']) : 'short', longSleeve: false, backpack: null,
      });
      roller = makeSuitcase(pick(['M', 'S']), nextColor());
    } else {
      if (i % 6 === 1 || i % 6 === 4) { person = kid(); roller = makeSuitcase('K', nextColor()); }
      else if (i % 6 === 3) { person = adult(); roller = makeCart([nextColor(), nextColor()]); kind = 'cart'; }
      else { person = adult({ hat: Math.random() < 0.4 ? 'straw' : null }); roller = makeSuitcase(pick(['L', 'M']), nextColor()); }
    }
    spawn(kind, person, roller, r, { laneGap: 3, doorGap: kind === 'cart' ? 1.5 : 0.75 });
  }
  let last = 0;
  for (const t of travelers) last = Math.max(last, t.T || 0);
  groupUntil = last + 4;
}

// ---------- 音と光：前輪が溝を通るとき ----------
const LOOK = 0.14;
const hits = [];
const ACCENT = { 1: [1], 2: [1, 0.8], 4: [1, 0.72, 0.86, 0.72] };
const TIMBRE_SHIFT = { marimba: -12, kalimba: 0, glock: 0, bass: -12 };

function scheduleHits(tr) {
  const xNow = tr.frontX(W);
  const hi = tr.frontX(W + LOOK);
  const lo = Math.max(tr.lastX, X0 - 0.01);
  tr.lastX = Math.max(tr.lastX, hi);
  if (hi <= lo || hi < X0 || lo > X0 + COLS * TILE) return;
  const c0 = Math.max(0, Math.floor((lo - X0) / TILE));
  const c1 = Math.min(COLS - 1, Math.floor((hi - X0) / TILE));
  const D = tr.roller.dims;
  for (let c = c0; c <= c1; c++) {
    const tile = floor.tiles[tr.lane][c];
    const st = tile.state;
    const n = GROOVES[st];
    if (!n) continue;
    for (let k = 0; k < n; k++) {
      const g = X0 + c * TILE + ((k + 0.5) / n) * TILE;
      if (g <= lo || g > hi) continue;
      const tw = W + (g - xNow) / SPEED;
      if (tw < W - 0.06) continue;
      const midi = noteFor(tr.lane, st) + TIMBRE_SHIFT[D.timbre];
      const gain = D.gain * ACCENT[n][k] * densityGain;
      if (sound.running) sound.play(D.timbre, midi, sound.now + (tw - W) + 0.025, gain, g / 7);
      hits.push({ tw, tr, r: tr.lane, c, st, x: g, z: tr.roller.group.position.z, k });
      if (hitLog) hitLog.push(tw);
    }
  }
}
let densityGain = 1;
let hitLog = null;
let rumbleTimer = 0;

function processHits() {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (h.tw > W) continue;
    hits.splice(i, 1);
    floor.glowAt(h.x, h.z, h.st, 1);
    floor.pulse(h.r, h.c, h.k === 0 ? 0.55 : 0.35);
    if (h.tr) h.tr.bump = 1;
  }
}

// ---------- 操作 ----------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const wallPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -WALL_Z);
const hitP = new THREE.Vector3();
let interacted = false;
let lastInput = 0;
const pointers = new Map();

function rayFrom(e) {
  const rect = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
}
function tileFromEvent(e) {
  rayFrom(e);
  if (!raycaster.ray.intersectPlane(groundPlane, hitP)) return null;
  if (hitP.z < WALL_Z) return null;
  return floor.tileAt(hitP.x, hitP.z, 0.9);
}
function gateTapped(e) {
  rayFrom(e);
  if (!raycaster.ray.intersectPlane(wallPlane, hitP)) return false;
  return Math.abs(hitP.x - GATE_X) < GATE_W / 2 + 0.6 && hitP.y > -0.2 && hitP.y < GATE_H + 1.2;
}

const previews = [];
function onFlipped(t) {
  const st = t.state;
  sound.whenRunning(() => flipAudio(t, st));
  scheduleSave();
}
function flipAudio(t, st) {
  const pan = (t.mesh.position.x) / 7;
  sound.flipSound(pan);
  const n = GROOVES[st];
  if (n && t.state === st) {
    const base = sound.now + 0.58;
    for (let k = 0; k < n; k++) {
      sound.play('kalimba', noteFor(t.r, st), base + (k * BEAT) / n, 0.1, pan);
      previews.push({ tw: W + 0.58 + (k * BEAT) / n, r: t.r, c: t.c, st, x: X0 + t.c * TILE + ((k + 0.5) / n) * TILE, z: laneZ(t.r) });
    }
  }
}

let summonAt = -1;
function onDown(e) {
  e.preventDefault();
  sound.unlock();
  interacted = true;
  lastInput = W;
  floor.hideHint();
  const t = tileFromEvent(e);
  if (!t) {
    if (gateTapped(e) && summonAt < 0) summonAt = W + 0.2;
    return;
  }
  const ns = floor.flip(t);
  onFlipped(t);
  pointers.set(e.pointerId, { paint: ns, last: t });
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* なし */ }
}
function onMove(e) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  e.preventDefault();
  lastInput = W;
  const t = tileFromEvent(e);
  if (!t || t === p.last) return;
  p.last = t;
  if (t.state !== p.paint) {
    floor.flip(t, p.paint);
    onFlipped(t);
  }
}
function onUp(e) {
  pointers.delete(e.pointerId);
  sound.unlock();
}
canvas.addEventListener('pointerdown', onDown, { passive: false });
canvas.addEventListener('pointermove', onMove, { passive: false });
canvas.addEventListener('pointerup', onUp);
canvas.addEventListener('pointercancel', onUp);
window.addEventListener('touchend', () => sound.unlock(), { passive: true });
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ---------- 時の流れ ----------
let nextSpawnAt = 1.0;
const tint = new THREE.Color();
const warm = new THREE.Color('#FFE2C0');
const white = new THREE.Color('#FFFFFF');
let hintCooldown = 0;

function step(dt) {
  W += dt;

  // 団体
  if (!chimed && W >= nextGroupAt - 2.6) { chimed = true; sound.chime(); }
  if (chimed && W >= nextGroupAt && groupUntil < nextGroupAt) {
    startGroup();
  }
  const groupWindow = (W > nextGroupAt - 7 && W < nextGroupAt) || W < groupUntil;
  if (groupUntil > 0 && W > groupUntil && nextGroupAt < groupUntil) {
    nextGroupAt = W + 95 + Math.random() * 30;
    chimed = false;
  }

  // ふだんの旅行客
  if (summonAt > 0 && W >= summonAt) {
    summonAt = -1;
    if (travelers.length < 11) { spawnNormal(); nextSpawnAt = W + 2.5; }
  }
  if (!groupWindow && W >= nextSpawnAt) {
    if (travelers.length < 8) spawnNormal();
    nextSpawnAt = W + 2.4 + Math.random() * 2.6;
  }

  // 旅行客の動き
  let onGrid = 0;
  for (const tr of travelers) {
    if (tr.roller) {
      const fx = tr.frontX(W);
      if (fx > X0 - 1 && fx < X0 + COLS * TILE + 1) onGrid++;
    }
  }
  densityGain = 1 / (1 + 0.045 * Math.max(0, onGrid - 3));
  rumbleTimer -= dt;
  if (rumbleTimer <= 0 && sound.running) {
    rumbleTimer = 0.25;
    let rolling = 0;
    for (const tr of travelers) if (tr.roller && tr.p.root.visible && tr.p.root.position.z > WALL_Z) rolling++;
    sound.setRumble(rolling);
  }
  for (let i = travelers.length - 1; i >= 0; i--) {
    const tr = travelers[i];
    tr.update(W, dt);
    if (tr.roller) scheduleHits(tr);
    if (tr.done) { tr.dispose(); travelers.splice(i, 1); }
  }
  processHits();
  for (let i = previews.length - 1; i >= 0; i--) {
    const p = previews[i];
    if (p.tw > W) continue;
    previews.splice(i, 1);
    floor.glowAt(p.x, p.z, p.st, 1);
    floor.pulse(p.r, p.c, 0.5);
  }

  // 到着口の扉
  let want = false;
  for (const tr of travelers) {
    const pz = tr.p.root.position.z, px = tr.p.root.position.x;
    if (tr.p.root.visible && pz > WALL_Z - 2.6 && pz < WALL_Z + 1.0 && Math.abs(px - GATE_X) < 2) { want = true; break; }
    if (tr.roller) {
      const rz = tr.roller.group.position.z, rx = tr.roller.group.position.x;
      if (rz > WALL_Z - 2.2 && rz < WALL_Z + 0.9 && Math.abs(rx - GATE_X) < 2) { want = true; break; }
    }
  }
  lobby.update(dt, want);

  // 窓の外と日ざし（ゆっくり変わる）
  exterior.update(W, dt, groupWindow);
  const tod = (W / 260) % 1;
  const ang = Math.sin(tod * Math.PI * 2);
  lobby.setSun(0.35 * ang - 0.1, 0.5 + 0.12 * Math.cos(tod * Math.PI * 2));
  lobby.sunMat.opacity = 0.15 + 0.04 * Math.cos(tod * Math.PI * 2);
  tint.copy(white).lerp(warm, 0.22 * (0.5 - 0.5 * Math.cos(tod * Math.PI * 2)));
  exterior.setTint(tint);
  key.color.copy(tint).lerp(white, 0.4);

  floor.update(dt);

  // さそいの輪
  hintCooldown -= dt;
  if (!interacted) {
    if (W > 2.0 && !floor.hint) floor.showHint(4, 4);
  } else if (!floor.hint && hintCooldown <= 0 && W - lastInput > 40) {
    const cand = [];
    for (let r = 1; r < ROWS; r++) for (let c = 2; c < COLS - 2; c++) if (floor.tiles[r][c].state === 0) cand.push([r, c]);
    const pk = cand.length ? pick(cand) : [4, 4];
    floor.showHint(pk[0], pk[1]);
    hintShownAt = W;
  } else if (floor.hint && interacted && W - hintShownAt > 12) {
    floor.hideHint();
    hintCooldown = 30;
  }
}
let hintShownAt = 0;

// ---------- シェーダーの下ごしらえ ----------
{
  const warm = new THREE.Group();
  warm.position.set(0, 0, -40);
  const wp = adult({ flag: '#FFC928' });
  warm.add(wp.root);
  for (const sz of ['L', 'M', 'S', 'K']) warm.add(makeSuitcase(sz, '#E53935').group);
  warm.add(makeCart(['#E53935', '#1E88E5']).group);
  scene.add(warm);
  const undo = floor.warmObjects();
  try { renderer.compile(scene, camera); } catch (e) { /* なし */ }
  renderer.render(scene, camera);
  undo();
  scene.remove(warm);
  disposePerson(wp);
}

// ---------- ループ ----------
let prev = performance.now();
let paused = false;
let slowFrames = 0, fastFrames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - prev) / 1000;
  prev = now;
  if (dt > 0.1) dt = 0.1;
  if (dt <= 0) return;
  if (!paused) step(dt);
  renderer.render(scene, camera);
  // 重いときは解像度を少し下げる
  if (dt > 0.024) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1);
  if (slowFrames > 90 && pixelRatio > 1.0) {
    pixelRatio = Math.max(1.0, pixelRatio - 0.25);
    renderer.setPixelRatio(pixelRatio);
    resize();
    slowFrames = 0;
  }
}
requestAnimationFrame(frame);

// テスト用（画面には出ない）
window.__d02 = {
  advance(sec, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) step(dt); renderer.render(scene, camera); },
  get W() { return W; },
  get travelers() { return travelers.length; },
  tapTile(r, c) { const t = floor.tiles[r][c]; floor.flip(t); onFlipped(t); interacted = true; lastInput = W; floor.hideHint(); },
  states: () => floor.states(),
  renderer,
  sound,
  set paused(v) { paused = v; },
  logHits() { hitLog = []; return true; },
  get hitLog() { return hitLog; },
  info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures, active: sound.active }),
};

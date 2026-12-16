// d06 — いろえんぴつ の フリル
// リビングの学習机。手回し鉛筆削りで色鉛筆を削ると、木肌と色の縁取りのリボンが
// 螺旋に伸びてフリルの花になる。窓のそよ風で一斉にカサカサ揺れる。
// 単位はセンチメートル。y が上、机の天板が y=0。z マイナスが窓側。

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ---------------------------------------------------------------- utils
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const RND = mulberry32(20261214);
const rr = (a, b) => a + (b - a) * RND();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const TAU = Math.PI * 2;
function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

const QS = new URLSearchParams(location.search);

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio || 1, QS.has('dpr') ? parseFloat(QS.get('dpr')) : 1.6);
renderer.setPixelRatio(DPR);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf4ede2);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;

const BASE_FOV = +(QS.get('fov') || 38);
const BASE_ASPECT = 1194 / 834;
const camera = new THREE.PerspectiveCamera(BASE_FOV, BASE_ASPECT, 2, 1200);
const CAM_POS = new THREE.Vector3(...(QS.get('cam') || '5,54,66').split(',').map(Number));
const CAM_TGT = new THREE.Vector3(...(QS.get('tgt') || '5,0,-8').split(',').map(Number));
camera.position.copy(CAM_POS);
camera.lookAt(CAM_TGT);

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  const a = w / h;
  camera.aspect = a;
  if (a >= BASE_ASPECT) camera.fov = BASE_FOV;
  else camera.fov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * BASE_ASPECT / a) * 180 / Math.PI;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
onResize();

// ---------------------------------------------------------------- lights
const hemi = new THREE.HemisphereLight(0xeef3ff, 0xd9c2a2, 0.85);
scene.add(hemi);

const SUN_DIR = new THREE.Vector3(-0.38, 0.92, -1).normalize(); // 太陽の方向（窓の外・左上）
const sun = new THREE.DirectionalLight(0xfff0dc, 2.7);
const sunTarget = new THREE.Object3D();
sunTarget.position.set(0, 0, -4);
scene.add(sunTarget);
sun.target = sunTarget;
sun.position.copy(sunTarget.position).addScaledVector(SUN_DIR, 170);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -78; sun.shadow.camera.right = 78;
sun.shadow.camera.top = 62; sun.shadow.camera.bottom = -62;
sun.shadow.camera.near = 20; sun.shadow.camera.far = 340;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.035;
sun.shadow.radius = 5;
scene.add(sun);

// ---------------------------------------------------------------- textures
function broad2(x, y) { return 0.5 + 0.5 * Math.sin(x * 0.013 + Math.sin(y * 0.02) * 2.0); }
function makeDeskTexture() {
  const W = 1024, H = 512;
  const cv = makeCanvas(W, H);
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const p1 = 1.3, p2 = 4.1, p3 = 2.2;
  for (let y = 0; y < H; y++) {
    const fy = y / H;
    for (let x = 0; x < W; x++) {
      const fx = x / W;
      const warp = 10 * Math.sin(fx * 5.0 + p1) + 4 * Math.sin(fx * 15.0 + fy * 4.0 + p2) + 1.6 * Math.sin(fx * 47 + p3 + fy * 9);
      const yy = y + warp + 7 * Math.sin(fy * 7.0 + fx * 2.3);
      const ring = yy * 0.06 + 1.4 * Math.sin(fx * 2.7 + p2 + yy * 0.011) + 0.5 * Math.sin(fx * 9.1 + yy * 0.03);
      const fr = ring - Math.floor(ring);
      const line = Math.pow(Math.max(0, 1 - Math.abs(fr - 0.5) * 2.3), 4);
      const broad = 0.5 + 0.5 * Math.sin(yy * 0.017 + p1 + Math.sin(fx * 3.0));
      const n = hash2(x, y) - 0.5;
      const n2 = hash2(x >> 3, y) - 0.5; // 横に流れる繊維感
      const k = (y * W + x) * 4;
      const ln = line * (0.45 + 0.55 * broad2(x, y));
      d[k] = 230 - 12 * broad - 18 * ln + n * 6 + n2 * 5;
      d[k + 1] = 200 - 14 * broad - 22 * ln + n * 6 + n2 * 5;
      d[k + 2] = 158 - 16 * broad - 24 * ln + n * 5 + n2 * 4;
      d[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // 導管の細かい筋
  const r = mulberry32(99);
  for (let i = 0; i < 900; i++) {
    const x = r() * W, y = r() * H, l = 6 + r() * 26;
    ctx.strokeStyle = `rgba(150,110,70,${0.05 + r() * 0.08})`;
    ctx.lineWidth = 0.6 + r() * 0.8;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y + (r() - 0.5) * 1.5); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function makeWallTexture() {
  const W = 256, H = 256;
  const cv = makeCanvas(W, H);
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = hash2(x, y) * 0.6 + hash2(x >> 2, y >> 2) * 0.4;
    const v = 246 - n * 10;
    const k = (y * W + x) * 4;
    d[k] = v; d[k + 1] = v - 3; d[k + 2] = v - 8; d[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 5);
  return tex;
}

function makeOutsideTexture() {
  const W = 1024, H = 512;
  const cv = makeCanvas(W, H);
  const g = cv.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#bcdcf6');
  sky.addColorStop(0.45, '#e2f0fb');
  sky.addColorStop(0.62, '#f4f8f2');
  sky.addColorStop(1, '#eef3e2');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const r = mulberry32(5);
  const blob = (x, y, rad, col, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, col.replace('A', a));
    gr.addColorStop(1, col.replace('A', 0));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  };
  // 雲
  for (let i = 0; i < 14; i++) blob(r() * W, 30 + r() * 140, 60 + r() * 90, 'rgba(255,255,255,A)', 0.55);
  // 遠くの木々
  for (let i = 0; i < 70; i++) {
    const x = r() * W, y = 250 + r() * 70;
    const c = r() < 0.5 ? 'rgba(126,178,96,A)' : 'rgba(150,196,112,A)';
    blob(x, y, 40 + r() * 60, c, 0.55);
  }
  // 手前の生け垣と庭
  for (let i = 0; i < 80; i++) {
    const x = r() * W, y = 330 + r() * 120;
    const c = r() < 0.4 ? 'rgba(96,150,74,A)' : (r() < 0.5 ? 'rgba(122,170,86,A)' : 'rgba(170,206,128,A)');
    blob(x, y, 30 + r() * 55, c, 0.6);
  }
  // 白飛び気味の光
  const glow = g.createRadialGradient(W * 0.3, H * 0.2, 0, W * 0.3, H * 0.2, W * 0.7);
  glow.addColorStop(0, 'rgba(255,253,240,0.55)');
  glow.addColorStop(1, 'rgba(255,253,240,0.0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,250,0.18)'; g.fillRect(0, 0, W, H);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLaceTexture() {
  const W = 128, H = 128;
  const cv = makeCanvas(W, H);
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,0.42)'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  for (let x = 0; x < W; x += 4) { g.lineWidth = 1; g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke(); }
  // 小花のレース
  const motif = (cx, cy) => {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * TAU;
      g.beginPath(); g.ellipse(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6, 3.2, 2.0, a, 0, TAU); g.fill();
    }
    g.beginPath(); g.arc(cx, cy, 2.4, 0, TAU); g.fill();
  };
  motif(32, 32); motif(96, 96); motif(96, 32 - 64); motif(32, 96 + 0);
  motif(32 + 128, 32);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeRadialTexture(inner, outer, size = 128) {
  const cv = makeCanvas(size, size);
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  return tex;
}

// ---- リボン（削りかす）テクスチャ：上端=外縁=色の塗装、下端=芯の色、間は木肌
const RIB_W = 512, RIB_H = 64, SCALLOPS = 12, RIB_TILE = 20; // 20cm で1タイル
function bandY(x) { return 17 + 6 * (0.5 + 0.5 * Math.cos(TAU * SCALLOPS * x / RIB_W)); }
function edgeY(x) { return 3.2 * (0.5 + 0.5 * Math.cos(TAU * SCALLOPS * x / RIB_W)); }
function makeRibbonTexture(col, lead) {
  const W = RIB_W, H = RIB_H;
  const cv = makeCanvas(W, H);
  const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#f0d6ae');
  gr.addColorStop(0.55, '#e8c79b');
  gr.addColorStop(1, '#dcb689');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // 木目（幅方向の筋）
  const r = mulberry32(31);
  for (let i = 0; i < 260; i++) {
    const x = r() * W, lw = 0.5 + r() * 1.8, sl = (r() - 0.5) * 14;
    const dark = r() < 0.6;
    g.strokeStyle = dark ? `rgba(170,118,72,${0.05 + r() * 0.16})` : `rgba(255,240,215,${0.08 + r() * 0.18})`;
    g.lineWidth = lw;
    for (const ox of [-W, 0, W]) {
      g.beginPath(); g.moveTo(x + ox, 0);
      g.bezierCurveTo(x + ox + sl * 0.2, H * 0.35, x + ox + sl * 0.8, H * 0.65, x + ox + sl, H);
      g.stroke();
    }
  }
  // 年輪っぽい淡い帯
  for (let i = 0; i < 18; i++) {
    const x = r() * W, wdt = 6 + r() * 18;
    g.fillStyle = `rgba(196,140,90,${0.04 + r() * 0.06})`;
    g.fillRect(x, 0, wdt, H);
    if (x + wdt > W) g.fillRect(x - W, 0, wdt, H);
  }
  // 芯側：色鉛筆の芯の色が擦れて縁取りに
  const lg = g.createLinearGradient(0, H - 20, 0, H);
  lg.addColorStop(0, lead + '00');
  lg.addColorStop(0.45, lead + '66');
  lg.addColorStop(0.7, lead + 'ee');
  lg.addColorStop(1, lead + 'ff');
  g.fillStyle = lg; g.fillRect(0, H - 20, W, 20);
  // 外縁：塗装の帯（六角のぶん波打つ）
  g.beginPath(); g.moveTo(0, 0);
  for (let x = 0; x <= W; x += 2) g.lineTo(x, bandY(x));
  g.lineTo(W, 0); g.closePath();
  g.fillStyle = col; g.fill();
  // 塗装のつや
  const sh = g.createLinearGradient(0, 0, 0, 24);
  sh.addColorStop(0, 'rgba(255,255,255,0.0)');
  sh.addColorStop(0.4, 'rgba(255,255,255,0.22)');
  sh.addColorStop(1, 'rgba(255,255,255,0.0)');
  g.fillStyle = sh;
  g.beginPath(); g.moveTo(0, 0);
  for (let x = 0; x <= W; x += 2) g.lineTo(x, bandY(x));
  g.lineTo(W, 0); g.closePath(); g.fill();
  // 下塗りの白い細線
  g.strokeStyle = 'rgba(255,250,238,0.85)'; g.lineWidth = 1.4;
  g.beginPath();
  for (let x = 0; x <= W; x += 2) { const y = bandY(x) + 0.9; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); }
  g.stroke();
  // 外縁のぎざぎざ（透明）
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.moveTo(0, 0);
  for (let x = 0; x <= W; x += 2) g.lineTo(x, edgeY(x));
  g.lineTo(W, 0); g.closePath(); g.fill();
  // 芯側のぽろぽろした縁
  for (let x = 0; x < W; x += 1) {
    const h = 1.5 + r() * 2.2 * (r() < 0.3 ? 1.8 : 1);
    g.fillRect(x, H - h, 1.2, h);
  }
  g.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}
function makeRibbonRoughness() {
  const W = RIB_W, H = RIB_H;
  const cv = makeCanvas(W, H);
  const g = cv.getContext('2d');
  g.fillStyle = 'rgb(228,228,228)'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgb(150,150,150)'; g.fillRect(0, H - 12, W, 12);
  g.beginPath(); g.moveTo(0, 0);
  for (let x = 0; x <= W; x += 2) g.lineTo(x, bandY(x));
  g.lineTo(W, 0); g.closePath();
  g.fillStyle = 'rgb(118,118,118)'; g.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// ---------------------------------------------------------------- 色鉛筆の色
const PENCILS = [
  { c: '#d8252c', lead: '#cc2a2e' }, // あか
  { c: '#f07aa8', lead: '#ea78a2' }, // ももいろ
  { c: '#f2821c', lead: '#ee8420' }, // だいだい
  { c: '#f8c79a', lead: '#f3bb8e' }, // うすだいだい
  { c: '#f8d21a', lead: '#f2cb22' }, // きいろ
  { c: '#95c83a', lead: '#8fc23c' }, // きみどり
  { c: '#1f9a58', lead: '#249457' }, // みどり
  { c: '#3fb3e8', lead: '#43ade0' }, // みずいろ
  { c: '#2056b6', lead: '#2a5bb0' }, // あお
  { c: '#7a48a8', lead: '#7d4ea6' }, // むらさき
  { c: '#87562f', lead: '#8a5b36' }, // ちゃいろ
  { c: '#2c2c30', lead: '#38383c' }, // くろ
];
const NOTE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26]; // ペンタトニック

// ---------------------------------------------------------------- wind uniforms / shader
const WU = {
  uTime: { value: 0 },
  uGust: { value: new THREE.Vector3(-90, 0, 0) }, // x: 前線 z, y: 前線の強さ, z: 全体の強さ
  uBreeze: { value: 0.06 },
  uPuff: { value: new THREE.Vector4(0, 0, 0, 8) },
};
const WIND_GLSL = /* glsl */`
uniform float uTime; uniform vec3 uGust; uniform float uBreeze; uniform vec4 uPuff;
attribute float aFlex; attribute float aPhase;
vec3 windDisp(vec3 p) {
  vec4 wp = modelMatrix * vec4(p, 1.0);
  float fz = (wp.z - uGust.x) / 17.0;
  float g = uGust.y * exp(-fz * fz) + uGust.z;
  vec2 dp = wp.xz - uPuff.xy;
  float pf = uPuff.z * exp(-dot(dp, dp) / (uPuff.w * uPuff.w));
  float w = uBreeze + g + pf;
  float t = uTime;
  float sway = sin(t * 1.7 + wp.x * 0.21 + wp.z * 0.13 + aPhase * 2.0);
  float flut = sin(t * 23.0 + wp.x * 0.9 + aPhase * 6.2831) * 0.6 + sin(t * 31.0 + wp.z * 1.1 + aPhase * 3.1) * 0.4;
  float k = aFlex;
  vec3 d;
  d.z = w * k * (0.55 + 0.45 * sway);
  d.x = w * k * 0.35 * sway;
  d.y = w * k * (0.22 * flut + 0.16);
  d += (g + pf + uBreeze * 0.6) * k * 0.2 * flut * vec3(0.7, 0.55, 0.6);
  return d;
}
`;
function injectWind(shader) {
  for (const k in WU) shader.uniforms[k] = WU[k];
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\n' + WIND_GLSL)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += windDisp(transformed);');
}

const ribbonRough = makeRibbonRoughness();
const RIB_MATS = [], RIB_DEPTH = [];
for (const p of PENCILS) {
  const map = makeRibbonTexture(p.c, p.lead);
  const m = new THREE.MeshStandardMaterial({
    map, roughnessMap: ribbonRough, roughness: 1, metalness: 0, envMapIntensity: 0.55,
    side: THREE.DoubleSide, alphaTest: 0.5,
  });
  m.onBeforeCompile = injectWind;
  m.customProgramCacheKey = () => 'ribbonWind';
  RIB_MATS.push(m);
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide });
  dm.onBeforeCompile = injectWind;
  dm.customProgramCacheKey = () => 'ribbonWindDepth';
  RIB_DEPTH.push(dm);
}

// ---------------------------------------------------------------- 部屋：机・壁・窓・カーテン
const deskTex = makeDeskTexture();
const deskMat = new THREE.MeshStandardMaterial({ map: deskTex, roughness: 0.48, metalness: 0 });
const DESK = { x0: -80, x1: 80, z0: -35, z1: 40 };
{
  const geo = new THREE.BoxGeometry(DESK.x1 - DESK.x0, 3, DESK.z1 - DESK.z0);
  const desk = new THREE.Mesh(geo, deskMat);
  desk.position.set(0, -1.5, (DESK.z0 + DESK.z1) / 2);
  desk.receiveShadow = true;
  scene.add(desk);
  // 床
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0xc8a57c, roughness: 0.6 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -72;
  floor.receiveShadow = true;
  scene.add(floor);
}

const WIN = { x0: -46, x1: 46, y0: 10, y1: 112, zIn: -35, zOut: -45 };
{
  const shape = new THREE.Shape();
  shape.moveTo(-200, -80); shape.lineTo(200, -80); shape.lineTo(200, 190); shape.lineTo(-200, 190); shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(WIN.x0, WIN.y0); hole.lineTo(WIN.x0, WIN.y1); hole.lineTo(WIN.x1, WIN.y1); hole.lineTo(WIN.x1, WIN.y0); hole.closePath();
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: WIN.zIn - WIN.zOut, bevelEnabled: false });
  const wallMat = new THREE.MeshStandardMaterial({ map: makeWallTexture(), roughness: 0.95 });
  const wall = new THREE.Mesh(geo, wallMat);
  wall.position.z = WIN.zOut;
  wall.castShadow = true; wall.receiveShadow = true;
  scene.add(wall);
  // 窓台
  const sill = new THREE.Mesh(new THREE.BoxGeometry(WIN.x1 - WIN.x0 + 5, 1.6, 12.5), new THREE.MeshStandardMaterial({ color: 0xf7f3ec, roughness: 0.5 }));
  sill.position.set(0, WIN.y0 - 0.8, -39.6);
  sill.castShadow = true; sill.receiveShadow = true;
  scene.add(sill);
}

// サッシ（引き違い窓）
const sashMat = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.38, metalness: 0.35 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false });
function addBar(parent, x0, x1, y0, y1, z, d) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, d), sashMat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
{
  // 外枠
  addBar(scene, WIN.x0, WIN.x1, WIN.y0, WIN.y0 + 2.2, -41, 7);
  addBar(scene, WIN.x0, WIN.x0 + 2.0, WIN.y0, WIN.y1, -41, 7);
  addBar(scene, WIN.x1 - 2.0, WIN.x1, WIN.y0, WIN.y1, -41, 7);
}
function makePane(x0, x1, z) {
  const g = new THREE.Group();
  const y0 = WIN.y0 + 2.0, y1 = WIN.y1;
  addBar(g, x0, x1, y0, y0 + 3.2, z, 2.4);
  addBar(g, x0, x0 + 3.0, y0, y1, z, 2.4);
  addBar(g, x1 - 3.0, x1, y0, y1, z, 2.4);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 6, y1 - y0 - 3.2), glassMat);
  glass.position.set((x0 + x1) / 2, (y0 + 3.2 + y1) / 2, z);
  g.add(glass);
  scene.add(g);
  return g;
}
makePane(WIN.x0 + 2, 2.5, -42.6);
const rightPane = makePane(-1.5, WIN.x1 - 2, -39.8);
rightPane.position.x = -26; // 半分ほど開いている

// 外の景色
{
  const mat = new THREE.MeshBasicMaterial({ map: makeOutsideTexture(), toneMapped: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(820, 410), mat);
  m.position.set(0, 10, -230);
  scene.add(m);
}

// カーテン（レース）
const laceTex = makeLaceTexture();
const curtains = [];
function makeCurtain(x0, x1, phase, openSide) {
  const W = x1 - x0, H = 112, top = 120;
  const geo = new THREE.PlaneGeometry(W, H, 30, 26);
  const tex = laceTex.clone();
  tex.needsUpdate = true;
  tex.repeat.set(W / 10, H / 10);
  const mat = new THREE.MeshStandardMaterial({
    map: tex, color: 0xffffff, transparent: true, side: THREE.DoubleSide, roughness: 0.95,
    emissive: 0xfff8ee, emissiveIntensity: 0.32, depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set((x0 + x1) / 2, top - H / 2, -32.6);
  m.renderOrder = 2;
  scene.add(m);
  const base = geo.attributes.position.array.slice();
  curtains.push({ m, geo, base, W, H, top, phase, openSide });
}
makeCurtain(-66, -36, 0.3, 0.6);
makeCurtain(30, 64, 2.1, 1.0);
{
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 150, 12), sashMat);
  rod.rotation.z = Math.PI / 2; rod.position.set(0, 121, -32.5);
  scene.add(rod);
}

// 窓台の小さな鉢植え
{
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.2, 6.5, 24), new THREE.MeshStandardMaterial({ color: 0xc8714a, roughness: 0.85 }));
  pot.position.set(-36, WIN.y0 + 3.25, -39.5);
  pot.castShadow = true; pot.receiveShadow = true;
  scene.add(pot);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x5c9a4a, roughness: 0.55 });
  const lr = mulberry32(12);
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 10), leafMat);
    const a = lr() * TAU, rad = lr() * 2.4;
    s.scale.set(1.3, 2.2 + lr(), 0.7);
    s.position.set(-36 + Math.cos(a) * rad, WIN.y0 + 7.5 + lr() * 2.2, -39.5 + Math.sin(a) * rad);
    s.rotation.set((lr() - 0.5) * 0.9, a, (lr() - 0.5) * 0.9);
    s.castShadow = true;
    scene.add(s);
  }
}

// ---------------------------------------------------------------- 色のこな（机に残る痕跡）
const DUST = { W: 1024, H: 512 };
const dustCv = makeCanvas(DUST.W, DUST.H);
const dustCtx = dustCv.getContext('2d');
const dustTex = new THREE.CanvasTexture(dustCv);
dustTex.colorSpace = THREE.SRGBColorSpace;
let dustDirty = false, dustFlushT = 0;
{
  const mat = new THREE.MeshStandardMaterial({ map: dustTex, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(DESK.x1 - DESK.x0, DESK.z1 - DESK.z0), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0.03, (DESK.z0 + DESK.z1) / 2);
  m.receiveShadow = true;
  m.renderOrder = 1;
  scene.add(m);
}
function addDust(x, z, col, size = 1, alpha = 0.16) {
  const u = (x - DESK.x0) / (DESK.x1 - DESK.x0) * DUST.W;
  const v = (z - DESK.z0) / (DESK.z1 - DESK.z0) * DUST.H;
  const rad = (0.9 + RND() * 1.8) * size;
  const gr = dustCtx.createRadialGradient(u, v, 0, u, v, rad);
  gr.addColorStop(0, col + Math.round(alpha * 255).toString(16).padStart(2, '0'));
  gr.addColorStop(1, col + '00');
  dustCtx.fillStyle = gr;
  dustCtx.beginPath(); dustCtx.arc(u, v, rad, 0, TAU); dustCtx.fill();
  dustDirty = true;
}

// 接地影
const blobTex = makeRadialTexture('rgba(60,40,20,0.42)', 'rgba(60,40,20,0)');
const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
const blobGeo = new THREE.PlaneGeometry(1, 1);
blobGeo.rotateX(-Math.PI / 2);

// ---------------------------------------------------------------- 角を丸めた箱
function roundRectShape(w, h, r) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function roundedBox(w, h, d, r, b) {
  const g = new THREE.ExtrudeGeometry(roundRectShape(w - 2 * b, h - 2 * b, Math.max(0.05, r - b)), {
    depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 8,
  });
  g.translate(0, 0, -(d - 2 * b) / 2);
  g.computeVertexNormals();
  return g;
}
function shadowy(o) { o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; }

// ---------------------------------------------------------------- 手回し鉛筆削り
const SHARP = new THREE.Vector3(-23, 0, -7);
const SH = { w: 9.6, h: 10.4, d: 9.6, baseH: 1.4 };
const HUB_Y = SH.baseH + 5.6;
const sharpener = new THREE.Group();
sharpener.position.copy(SHARP);
scene.add(sharpener);
const chrome = new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.9, roughness: 0.22 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.8 });
let crankGroup;
{
  const base = new THREE.Mesh(roundedBox(11.6, SH.baseH, 11.6, 1.2, 0.45), new THREE.MeshStandardMaterial({ color: 0x5d646c, roughness: 0.55 }));
  base.position.y = SH.baseH / 2;
  sharpener.add(base);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4fb9a6, roughness: 0.3, metalness: 0 });
  const body = new THREE.Mesh(roundedBox(SH.w, SH.h, SH.d, 1.6, 0.7), bodyMat);
  body.position.y = SH.baseH + SH.h / 2;
  sharpener.add(body);
  const lid = new THREE.Mesh(roundedBox(SH.w + 0.4, 1.3, SH.d + 0.4, 1.7, 0.5), new THREE.MeshStandardMaterial({ color: 0xf6f2e8, roughness: 0.35 }));
  lid.position.y = SH.baseH + SH.h + 0.3;
  sharpener.add(lid);
  // 下の透明な引き出し（削りかす受け）の前面ライン
  const drawerLine = new THREE.Mesh(new THREE.BoxGeometry(SH.w - 1.6, 0.25, 0.2), new THREE.MeshStandardMaterial({ color: 0x3a8f80, roughness: 0.4 }));
  drawerLine.position.set(0, SH.baseH + 2.6, SH.d / 2 + 0.02);
  sharpener.add(drawerLine);
  // 鉛筆の差し込み口（右面）
  const port = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.9, 0.7, 28), chrome);
  port.rotation.z = Math.PI / 2;
  port.position.set(SH.w / 2 + 0.2, HUB_Y, 0);
  sharpener.add(port);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), darkMat);
  hole.rotation.y = Math.PI / 2;
  hole.position.set(SH.w / 2 + 0.56, HUB_Y, 0);
  sharpener.add(hole);
  // 削りかすの出口（右面・手前下）
  const slotFrame = new THREE.Mesh(roundedBox(0.5, 3.4, 3.2, 0.5, 0.2), chrome);
  slotFrame.rotation.y = 0;
  slotFrame.position.set(SH.w / 2 + 0.12, SH.baseH + 2.4, 2.4);
  sharpener.add(slotFrame);
  const slot = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.6), darkMat);
  slot.rotation.y = Math.PI / 2;
  slot.position.set(SH.w / 2 + 0.4, SH.baseH + 2.4, 2.4);
  sharpener.add(slot);
  // ハンドル（正面）
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.5, 0.9, 28), chrome);
  hub.rotation.x = Math.PI / 2;
  hub.position.set(0, HUB_Y, SH.d / 2 + 0.4);
  sharpener.add(hub);
  crankGroup = new THREE.Group();
  crankGroup.position.set(0, HUB_Y, SH.d / 2 + 0.95);
  sharpener.add(crankGroup);
  const arm = new THREE.Mesh(roundedBox(6.6, 1.1, 0.5, 0.5, 0.2), chrome);
  arm.position.set(2.8, 0, 0);
  crankGroup.add(arm);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.6, 20), chrome);
  cap.rotation.x = Math.PI / 2; cap.position.set(0, 0, 0.15);
  crankGroup.add(cap);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.85, 2.9, 24), new THREE.MeshStandardMaterial({ color: 0xe65c3e, roughness: 0.35 }));
  knob.rotation.x = Math.PI / 2;
  knob.position.set(5.6, 0, 1.6);
  crankGroup.add(knob);
  const knobTop = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 12, 0, TAU, 0, Math.PI / 2), knob.material);
  knobTop.rotation.x = Math.PI / 2;
  knobTop.position.set(5.6, 0, 3.05);
  knobTop.scale.set(1, 0.5, 1);
  crankGroup.add(knobTop);
  shadowy(sharpener);
  hole.castShadow = false; slot.castShadow = false;
}
const CRANK_R = 5.6;
const HUB_WORLD = new THREE.Vector3(SHARP.x, HUB_Y, SHARP.z + SH.d / 2 + 0.95);
const PORT_WORLD = new THREE.Vector3(SHARP.x + SH.w / 2 + 0.5, HUB_Y, SHARP.z);
const OUTLET = new THREE.Vector3(SHARP.x + SH.w / 2 + 0.45, SH.baseH + 1.25, SHARP.z + 2.4); // リボン下端
const NEST = new THREE.Vector3(-12.6, 0, 1.2);

function groundBlob(x, z, sx, sz, op = 1) {
  const m = new THREE.Mesh(blobGeo, op === 1 ? blobMat : new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: op, polygonOffset: true, polygonOffsetFactor: -3 }));
  m.scale.set(sx, 1, sz); m.position.set(x, 0.05, z); m.renderOrder = 1;
  scene.add(m);
  return m;
}
groundBlob(SHARP.x + 0.6, SHARP.z + 0.8, 18, 18);

// ---------------------------------------------------------------- 色鉛筆
const P_R = 0.68; // 六角の外接半径（少し太め）
const TIP = 2.5; // 削った円すいの長さ
const LEAD = 0.8;
const FULL_LEN = 17.5;
const MIN_LEN = 6.5;
const SHORTEN = 2.2;
const woodMat = new THREE.MeshStandardMaterial({ color: 0xe9c597, roughness: 0.82 });
const bodyGeo = new THREE.CylinderGeometry(P_R, P_R, 1, 6, 1, true);
bodyGeo.rotateZ(-Math.PI / 2); // 軸を x に
bodyGeo.rotateX(Math.PI / 6);
const coneGeo = new THREE.ConeGeometry(P_R * 0.94, TIP, 24, 1, true);
coneGeo.rotateZ(Math.PI / 2); // 先端を -x に
coneGeo.translate(TIP / 2, 0, 0);
const leadGeo = new THREE.ConeGeometry(P_R * 0.94 * LEAD / TIP + 0.035, LEAD, 16, 1, false);
leadGeo.rotateZ(Math.PI / 2);
leadGeo.translate(LEAD / 2 - 0.01, 0, 0);
const capGeo = new THREE.CircleGeometry(P_R, 6);
capGeo.rotateY(Math.PI / 2);
capGeo.rotateX(Math.PI / 6);
const capLeadGeo = new THREE.CircleGeometry(0.24, 16);
capLeadGeo.rotateY(Math.PI / 2);

const TIN = { x0: 0, x1: 20.5, z0: 9.0, z1: 26.8, apex: 1.4 };
const SLOT_DZ = (TIN.z1 - TIN.z0 - 1.2) / 12;
function tinSlotPos(i, out = new THREE.Vector3()) {
  return out.set(TIN.apex, 0.42 + P_R * 0.866, TIN.z0 + 0.6 + SLOT_DZ * (i + 0.5));
}

class Pencil {
  constructor(i) {
    this.i = i;
    this.col = PENCILS[i].c;
    this.group = new THREE.Group();
    this.spin = new THREE.Group();
    this.group.add(this.spin);
    const lac = new THREE.MeshStandardMaterial({ color: this.col, roughness: 0.28, metalness: 0 });
    const leadMat = new THREE.MeshStandardMaterial({ color: PENCILS[i].lead, roughness: 0.6 });
    this.body = new THREE.Mesh(bodyGeo, lac);
    this.cone = new THREE.Mesh(coneGeo, woodMat);
    this.lead = new THREE.Mesh(leadGeo, leadMat);
    this.cap = new THREE.Mesh(capGeo, woodMat);
    this.capLead = new THREE.Mesh(capLeadGeo, leadMat);
    this.spin.add(this.body, this.cone, this.lead, this.cap, this.capLead);
    shadowy(this.group);
    this.len = FULL_LEN;
    this.setLen(FULL_LEN);
    this.state = 'tin';
    this.fly = null;
    tinSlotPos(i, this.group.position);
    scene.add(this.group);
  }
  setLen(L) {
    this.len = L;
    const bl = Math.max(0.2, L - TIP);
    this.body.scale.set(bl, 1, 1);
    this.body.position.x = TIP + bl / 2;
    this.cap.position.x = L + 0.002;
    this.capLead.position.x = L + 0.01;
  }
}
const pencils = PENCILS.map((_, i) => new Pencil(i));

// 色鉛筆の缶
{
  const tinMat = new THREE.MeshStandardMaterial({ color: 0xa9c7e4, metalness: 0.55, roughness: 0.32 });
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.7 });
  const g = new THREE.Group();
  const W = TIN.x1 - TIN.x0, D = TIN.z1 - TIN.z0, H = 1.7, t = 0.25;
  const base = new THREE.Mesh(roundedBox(W, 0.4, D, 0.8, 0.12), tinMat);
  base.position.set(0, 0.2, 0);
  g.add(base);
  const insert = new THREE.Mesh(new THREE.BoxGeometry(W - 0.8, 0.06, D - 0.8), innerMat);
  insert.position.y = 0.42;
  g.add(insert);
  const wall = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), tinMat); m.position.set(x, H / 2, z); g.add(m); };
  wall(W, t, 0, -D / 2 + t / 2); wall(W, t, 0, D / 2 - t / 2);
  wall(t, D, -W / 2 + t / 2, 0); wall(t, D, W / 2 - t / 2, 0);
  // ふちの丸み
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xdfe7ef, metalness: 0.85, roughness: 0.25 });
  const rim = (len, x, z, rot) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, len, 8), rimMat); m.rotation.z = Math.PI / 2; m.rotation.y = rot; m.position.set(x, H, z); g.add(m); };
  rim(W, 0, -D / 2 + t / 2, 0); rim(W, 0, D / 2 - t / 2, 0);
  rim(D, -W / 2 + t / 2, 0, Math.PI / 2); rim(D, W / 2 - t / 2, 0, Math.PI / 2);
  g.position.set((TIN.x0 + TIN.x1) / 2, 0, (TIN.z0 + TIN.z1) / 2);
  groundBlob(g.position.x + 0.5, g.position.z + 0.6, W * 1.45, D * 1.45, 0.7);
  shadowy(g);
  scene.add(g);
}

// ---------------------------------------------------------------- 削りかすのリボン（フリル）
const DS = 0.2;      // 長さ方向の刻み (cm)
const NV = 5;        // 幅方向の頂点数
const NBR = 18;      // 出口へつながる橋の刻み
const tmpV = new THREE.Vector3();

class Frill {
  constructor(ci, opt = {}) {
    this.ci = ci;
    const seed = opt.seed ?? Math.floor(RND() * 1e9);
    const r = mulberry32(seed);
    this.maxLen = opt.len ?? (44 + r() * 20);
    this.w = opt.w ?? (2.05 + r() * 0.35);
    this.ph1 = r() * TAU; this.ph2 = r() * TAU;
    this.lam = 1.45 + r() * 0.35;
    this.openMax = 0.88 + r() * 0.12;
    this.len = 0;
    this.open = 0;
    this.attached = !!opt.attached;
    this.yaw = r() * TAU;
    this.phiEnd = 0;
    this.layerY = 0;
    this.rows = Math.ceil(this.maxLen / DS) + 2 + NBR;
    const nv = this.rows * NV;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(nv * 3);
    this.uv = new Float32Array(nv * 2);
    const flex = new Float32Array(nv), phase = new Float32Array(nv);
    const ph0 = r() * 10;
    for (let i = 0; i < this.rows; i++) {
      const ph = ph0 + i * DS * 0.09;
      for (let j = 0; j < NV; j++) {
        const v = j / (NV - 1);
        flex[i * NV + j] = Math.pow(v, 1.4) * 0.92 + 0.08;
        phase[i * NV + j] = ph + v * 0.15;
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aFlex', new THREE.BufferAttribute(flex, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    const idx = new Uint32Array((this.rows - 1) * (NV - 1) * 6);
    let k = 0;
    for (let i = 0; i < this.rows - 1; i++) for (let j = 0; j < NV - 1; j++) {
      const a = i * NV + j, b = a + 1, c = a + NV, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b;
      idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 16);
    this.geo = geo;
    this.mesh = new THREE.Mesh(geo, RIB_MATS[ci]);
    this.mesh.customDepthMaterial = RIB_DEPTH[ci];
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.userData.frill = this;
    this.blob = new THREE.Mesh(blobGeo, blobMat);
    this.blob.renderOrder = 1;
    scene.add(this.blob);
    scene.add(this.mesh);
    this.thetas = new Float32Array(this.rows);
    this.radius = 1;
    this.hop = null;
    this.squash = 0; this.squashV = 0;
    this.bornT = 0;
    this.openT0 = -1;
    this.dirty = true;
  }
  setPos(x, y, z) { this.mesh.position.set(x, y, z); }
  build() {
    const o = this.open;
    const len = Math.max(this.len, 0.3);
    const spacing = lerp(0.62, 1.5, o);
    const c = spacing / TAU;
    const r0 = lerp(0.32, 0.75, o);
    const n = Math.max(2, Math.ceil(len / DS) + 1);
    const ds = len / (n - 1);
    const th = this.thetas;
    let t = 0; th[0] = 0;
    for (let i = 1; i < n; i++) { const r = r0 + c * t; t += ds / Math.max(r, 0.3); th[i] = t; }
    const thEnd = t;
    if (this.attached) this.yaw = this.phiEnd - thEnd;
    const yaw = this.yaw;
    const aIn = lerp(0.03, 0.3, o), aOut = lerp(0.2, 0.86, o);
    const rufIn = lerp(0.04, 0.12, o), rufOut = lerp(0.16, 0.6, o);
    const bendMax = lerp(0.0, 0.95, o);
    const P = this.pos, UV = this.uv;
    const W = this.w;
    let maxR = 0;
    const y0 = 0.04;
    for (let i = 0; i < n; i++) {
      const s = i * ds;
      const f = Math.min(1, s / this.maxLen);
      const r = r0 + c * th[i];
      const ang = th[i] + yaw;
      const cx = Math.cos(ang), cz = Math.sin(ang);
      const al = lerp(aIn, aOut, Math.pow(f, 0.8));
      const sa = Math.sin(al), ca = Math.cos(al);
      let taper = smooth(s / 4) * 0.65 + 0.35;
      if (!this.attached) taper *= smooth((len - s) / 3) * 0.7 + 0.3;
      const wv = W * taper;
      const ruf = lerp(rufIn, rufOut, f) * (Math.sin(TAU * s / this.lam + this.ph1) + 0.4 * Math.sin(TAU * s / (this.lam * 0.47) + this.ph2));
      const bend = bendMax * Math.sqrt(f) * (0.8 + 0.4 * Math.sin(TAU * s / (this.lam * 3.7) + this.ph2));
      for (let j = 0; j < NV; j++) {
        const v = j / (NV - 1);
        const rf = ruf * Math.pow(v, 1.6);
        let pr, pu, na, nb;
        if (Math.abs(bend) < 1e-3) { pr = sa * v * wv; pu = ca * v * wv; na = ca; nb = -sa; }
        else {
          const a2 = al + bend * v;
          pr = wv * (ca - Math.cos(a2)) / bend;
          pu = wv * (Math.sin(a2) - sa) / bend;
          na = Math.cos(a2); nb = -Math.sin(a2);
        }
        const rad = r + pr + na * rf;
        const k = (i * NV + j) * 3;
        P[k] = rad * cx;
        P[k + 1] = y0 + pu + nb * rf;
        P[k + 2] = rad * cz;
        const q = (i * NV + j) * 2;
        UV[q] = s / RIB_TILE; UV[q + 1] = v;
        if (rad > maxR) maxR = rad;
      }
    }
    let rows = n;
    if (this.attached) {
      // 出口までの橋
      const i = n - 1;
      const r = r0 + c * th[i];
      const ang = th[i] + yaw;
      const cx = Math.cos(ang), cz = Math.sin(ang);
      const al = lerp(aIn, aOut, Math.pow(Math.min(1, len / this.maxLen), 0.8));
      const dEx = Math.sin(al) * cx, dEy = Math.cos(al), dEz = Math.sin(al) * cz;
      const Ex = r * cx, Ey = y0, Ez = r * cz;
      const tx = -Math.sin(ang), tz = Math.cos(ang);
      const mp = this.mesh.position;
      const Ox = OUTLET.x - mp.x, Oy = OUTLET.y - mp.y, Oz = OUTLET.z - mp.z;
      const p1x = Ex + tx * 1.6, p1y = Ey + 0.2, p1z = Ez + tz * 1.6;
      const p2x = Ox + 2.4, p2y = Oy + 0.2, p2z = Oz;
      let px = Ex, py = Ey, pz = Ez, acc = 0;
      for (let b = 1; b <= NBR; b++) {
        const u = b / NBR, iu = 1 - u;
        const bx = iu * iu * iu * Ex + 3 * iu * iu * u * p1x + 3 * iu * u * u * p2x + u * u * u * Ox;
        const by = iu * iu * iu * Ey + 3 * iu * iu * u * p1y + 3 * iu * u * u * p2y + u * u * u * Oy;
        const bz = iu * iu * iu * Ez + 3 * iu * iu * u * p1z + 3 * iu * u * u * p2z + u * u * u * Oz;
        acc += Math.hypot(bx - px, by - py, bz - pz);
        px = bx; py = by; pz = bz;
        const e = smooth(u);
        let dx = lerp(dEx, 0, e), dy = lerp(dEy, 1, e), dz = lerp(dEz, 0, e);
        const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
        const wv = lerp(W, W * 0.95, u);
        const row = n - 1 + b;
        for (let j = 0; j < NV; j++) {
          const v = j / (NV - 1);
          const k = (row * NV + j) * 3;
          P[k] = bx + dx * v * wv;
          P[k + 1] = by + dy * v * wv;
          P[k + 2] = bz + dz * v * wv;
          const q = (row * NV + j) * 2;
          UV[q] = (len + acc) / RIB_TILE; UV[q + 1] = v;
        }
      }
      rows = n + NBR;
    }
    this.radius = maxR;
    this.mesh.visible = !this.attached || this.len > 1.2;
    this.blob.visible = this.mesh.visible;
    this.geo.setDrawRange(0, (rows - 1) * (NV - 1) * 6);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.uv.needsUpdate = true;
    this.computeNormals(rows);
    this.dirty = false;
  }
  computeNormals(rows) {
    // 行列構造を使った速い法線計算
    const P = this.pos, N = this.geo.attributes.normal.array;
    for (let i = 0; i < rows; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(rows - 1, i + 1);
      for (let j = 0; j < NV; j++) {
        const j0 = Math.max(0, j - 1), j1 = Math.min(NV - 1, j + 1);
        const a = (i1 * NV + j) * 3, b = (i0 * NV + j) * 3;
        const c = (i * NV + j1) * 3, d = (i * NV + j0) * 3;
        const ux = P[a] - P[b], uy = P[a + 1] - P[b + 1], uz = P[a + 2] - P[b + 2];
        const vx = P[c] - P[d], vy = P[c + 1] - P[d + 1], vz = P[c + 2] - P[d + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        const k = (i * NV + j) * 3;
        N[k] = -nx / l; N[k + 1] = -ny / l; N[k + 2] = -nz / l;
      }
    }
    this.geo.attributes.normal.needsUpdate = true;
  }
  updateBlob() {
    const mp = this.mesh.position;
    const s = (this.radius * 2.35 + 2) * this.mesh.scale.x;
    this.blob.scale.set(s, 1, s);
    this.blob.position.set(mp.x, 0.05 + this.layerY * 0.02, mp.z + 0.6);
    const lift = Math.max(0, mp.y - this.layerY);
    const k = clamp(1 - lift / 18, 0.3, 1);
    this.blob.scale.multiplyScalar(k);
  }
}

// ---------------------------------------------------------------- 小さなくるくる（こぼれた削りかす）
class Curl {
  constructor(ci, x, z) {
    this.ci = ci;
    const r = mulberry32(Math.floor(RND() * 1e9));
    const K = 34, turns = 1.1 + r() * 0.7, w = 0.7 + r() * 0.3, R0 = 0.35 + r() * 0.2;
    const nv = (K + 1) * 3;
    const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), flex = new Float32Array(nv), ph = new Float32Array(nv);
    const axisLen = turns * w * 1.15;
    for (let i = 0; i <= K; i++) {
      const t = i / K, a = t * turns * TAU, R = R0 * (0.7 + 0.6 * t);
      for (let j = 0; j < 3; j++) {
        const v = j / 2, k = i * 3 + j;
        pos[k * 3] = (t - 0.5) * axisLen + (v - 0.5) * w;
        pos[k * 3 + 1] = Math.cos(a) * R;
        pos[k * 3 + 2] = Math.sin(a) * R;
        uv[k * 2] = t * 0.35 + r(); uv[k * 2 + 1] = v;
        flex[k] = 0.25 * v; ph[k] = r();
      }
    }
    const idx = [];
    for (let i = 0; i < K; i++) for (let j = 0; j < 2; j++) {
      const a = i * 3 + j, b = a + 1, c = a + 3, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('aFlex', new THREE.BufferAttribute(flex, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    this.outer = new THREE.Group();
    this.inner = new THREE.Mesh(geo, RIB_MATS[ci]);
    this.inner.customDepthMaterial = RIB_DEPTH[ci];
    this.inner.castShadow = true; this.inner.receiveShadow = true;
    this.outer.add(this.inner);
    this.R = R0 * 1.3;
    this.outer.position.set(x, this.R, z);
    this.outer.rotation.y = r() * TAU;
    this.vx = 0; this.vz = 0; this.vy = 0;
    scene.add(this.outer);
  }
}
const curls = [];
function addCurl(ci, x, z) {
  if (curls.length > 26) { const c = curls.shift(); scene.remove(c.outer); c.inner.geometry.dispose(); }
  const c = new Curl(ci, x, z);
  curls.push(c);
  return c;
}

// ---------------------------------------------------------------- 花畑の置き場所
const slots = [];
{
  const cand = [];
  const sp = 10.4;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 12; col++) {
      const x = -20 + col * sp + (row % 2) * sp * 0.5 + rr(-1.4, 1.4);
      const z = -20 + row * sp * 0.86 + rr(-1.2, 1.2);
      if (x > 45 || z > 19 || x < -30) continue;
      if (x < 0 && z < 10) continue;                // 鉛筆削りと削り場
      if (x > TIN.x0 - 7 && x < TIN.x1 + 6.5 && z > TIN.z0 - 6.5) continue; // 缶
      if (z < -20) continue;
      if (Math.hypot(x - 32, z + 17) < 9 || Math.hypot(x - 38, z + 6) < 9) continue; // 前からある花
      cand.push({ x, z });
    }
  }
  const ref = new THREE.Vector2(4, -6);
  cand.sort((a, b) => Math.hypot(a.x - ref.x, (a.z - ref.y) * 1.3) - Math.hypot(b.x - ref.x, (b.z - ref.y) * 1.3));
  for (const c of cand) slots.push({ x: c.x, z: c.z, y: 0 });
}
const BASE_SLOTS = slots.length;
let slotCursor = 0;
function nextSlot() {
  let s;
  if (slotCursor < BASE_SLOTS) s = slots[slotCursor];
  else {
    const layer = Math.floor(slotCursor / BASE_SLOTS);
    const b = slots[slotCursor % BASE_SLOTS];
    s = { x: b.x + rr(-4, 4) + 3.5, z: b.z + rr(-3, 3) + 2.5, y: Math.min(3, 1.1 * layer) };
  }
  slotCursor++;
  return s;
}

const frills = [];
const MAX_FRILLS = 60;

// ---------------------------------------------------------------- 状態
const S = {
  mode: 'sharpening', // 'empty' | 'inserting' | 'sharpening'
  pencil: null,
  bud: null,
  progress: 0,
  startLen: FULL_LEN,
  crankAngle: 0,
  crankVel: 0,
  crankPending: 0,
  crankDir: 1,
  lastCrankT: 0,
  lastInputT: 0,
  queue: -1,
  rr: 0,
  released: 0,
  bigGustDone: false,
  bigGustAt: 38,
};
const NEED = 4.6 * TAU; // 1つの花に必要なハンドル回転

let T = 0; // 経過秒

function newBud(ci) {
  const f = new Frill(ci, { attached: true });
  f.setPos(NEST.x, 0, NEST.z);
  const a = Math.atan2(OUTLET.z - NEST.z, OUTLET.x - NEST.x);
  f.phiEnd = a - Math.PI / 2 + 0.25;
  f.len = 0.3;
  f.build();
  f.bornT = T;
  return f;
}

function placeInSharpener(p) {
  p.state = 'in';
  p.group.position.set(PORT_WORLD.x - 3.6, HUB_Y, SHARP.z);
  p.group.rotation.set(0, 0, 0);
  S.pencil = p;
  S.startLen = p.len;
  S.progress = Math.min(0.35, (S.preSpin || 0) / NEED);
  S.preSpin = 0;
  S.mode = 'sharpening';
  S.bud = newBud(p.i);
}

function startInsert(i) {
  const p = pencils[i];
  if (p.state !== 'tin') return;
  p.state = 'flying';
  const from = p.group.position.clone();
  const to = new THREE.Vector3(PORT_WORLD.x - 3.6, HUB_Y, SHARP.z);
  p.fly = { t: 0, dur: 0.75, from, to, kind: 'in' };
  S.mode = 'inserting';
  S.pencil = p;
  S.rr = i;
  sfx.lift();
}

function chooseNext() {
  for (let k = 1; k <= 12; k++) {
    const i = (S.rr + k) % 12;
    if (pencils[i].state === 'tin') return i;
  }
  return -1;
}

function finishCurrent() {
  if (S.mode !== 'sharpening' || !S.pencil) return;
  const p = S.pencil, bud = S.bud;
  // 鉛筆は缶へ戻る
  p.state = 'flying';
  const from = p.group.position.clone();
  p.fly = { t: 0, dur: 1.0, from, to: tinSlotPos(p.i), kind: 'out' };
  sfx.pop(p.i);
  // つぼみを花畑へ
  if (bud) {
    if (bud.len >= 5) {
      bud.attached = false;
      bud.build();
      const s = nextSlot();
      bud.layerY = s.y;
      const from2 = bud.mesh.position.clone();
      const to2 = new THREE.Vector3(s.x, s.y, s.z);
      const dist = from2.distanceTo(to2);
      bud.hop = { t: 0, dur: 0.85 + dist * 0.008, from: from2, to: to2, h: 7 + dist * 0.12 };
      frills.push(bud);
      S.released++;
      if (RND() < 0.35) addCurl(p.i, NEST.x + rr(-5, 4), NEST.z + rr(-2, 6));
      if (frills.length > MAX_FRILLS) retireOldest();
    } else {
      scene.remove(bud.mesh); scene.remove(bud.blob); bud.geo.dispose();
      addCurl(p.i, NEST.x + rr(-2, 2), NEST.z + rr(-1, 2));
    }
  }
  S.bud = null;
  S.pencil = null;
  S.mode = 'empty';
  S.emptyT = T;
  if (!S.bigGustDone && S.released >= 3) S.bigGustAt = Math.min(S.bigGustAt, T + 2.5);
}

function retireOldest() {
  const f = frills.shift();
  f.retire = { t: 0 };
  retiring.push(f);
}
const retiring = [];

function requestPencil(i) {
  const p = pencils[i];
  if (p.state === 'in') { crankTap(); return; }
  if (p.state !== 'tin') return;
  if (S.mode === 'sharpening') {
    finishCurrent();
    S.queue = i;
    S.queueT = T + 0.3;
  } else if (S.mode === 'inserting') {
    S.queue = i; S.queueT = T + 0.1;
  } else {
    startInsert(i);
  }
}

function crankInput(inc, dir) {
  S.lastInputT = T;
  if (S.mode === 'empty') {
    const i = chooseNext();
    if (i >= 0) startInsert(i);
  }
  S.crankDir = dir;
  S.crankPending += inc;
}
function crankTap() { crankInput(Math.PI * 0.55, S.crankDir || 1); }

// 初期状態：あかい鉛筆が差してある。過去に削った短い鉛筆と花が2つ
{
  pencils[1].setLen(FULL_LEN - SHORTEN * 2);
  pencils[7].setLen(FULL_LEN - SHORTEN);
  pencils[10].setLen(FULL_LEN - SHORTEN * 3);
  const pre = [[1, 32, -17], [7, 38, -6]];
  for (const [ci, x, z] of pre) {
    const f = new Frill(ci, { attached: false, len: 48 });
    f.len = f.maxLen; f.setPos(x, 0, z);
    f.openT0 = -4; f.open = 0.75; f.build(); f.updateBlob();
    frills.push(f);
  }
  // 過去の粉
  for (let i = 0; i < 30; i++) addDust(32 + rr(-6, 6), -17 + rr(-6, 6), PENCILS[1].lead, 1.2, 0.08);
  for (let i = 0; i < 30; i++) addDust(38 + rr(-6, 6), -6 + rr(-6, 6), PENCILS[7].lead, 1.2, 0.08);
  addCurl(10, 26, 16);
  placeInSharpener(pencils[0]);
  S.rr = 0;
}

// ---------------------------------------------------------------- 落ちる粉（粒）
const GR_N = 90;
const grains = { pos: new Float32Array(GR_N * 3), col: new Float32Array(GR_N * 3), vel: new Float32Array(GR_N * 3), life: new Float32Array(GR_N), hex: new Array(GR_N) };
const grainGeo = new THREE.BufferGeometry();
grainGeo.setAttribute('position', new THREE.BufferAttribute(grains.pos, 3).setUsage(THREE.DynamicDrawUsage));
grainGeo.setAttribute('color', new THREE.BufferAttribute(grains.col, 3).setUsage(THREE.DynamicDrawUsage));
const grainPts = new THREE.Points(grainGeo, new THREE.PointsMaterial({ size: 0.32, vertexColors: true, map: makeRadialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 32), transparent: true, depthWrite: false, alphaTest: 0.05 }));
grainPts.frustumCulled = false;
scene.add(grainPts);
for (let i = 0; i < GR_N; i++) { grains.life[i] = 0; grains.pos[i * 3 + 1] = -100; }
let grainCursor = 0;
const tmpCol = new THREE.Color();
function spawnGrain(ci) {
  const i = grainCursor; grainCursor = (grainCursor + 1) % GR_N;
  grains.pos[i * 3] = OUTLET.x + 0.3 + RND() * 0.6;
  grains.pos[i * 3 + 1] = OUTLET.y + RND() * 2;
  grains.pos[i * 3 + 2] = OUTLET.z + (RND() - 0.5) * 2;
  grains.vel[i * 3] = 2 + RND() * 6;
  grains.vel[i * 3 + 1] = RND() * 3;
  grains.vel[i * 3 + 2] = (RND() - 0.3) * 5;
  grains.life[i] = 1;
  grains.hex[i] = PENCILS[ci].lead;
  tmpCol.set(PENCILS[ci].lead).convertSRGBToLinear();
  grains.col[i * 3] = tmpCol.r; grains.col[i * 3 + 1] = tmpCol.g; grains.col[i * 3 + 2] = tmpCol.b;
}
function updateGrains(dt) {
  for (let i = 0; i < GR_N; i++) {
    if (grains.life[i] <= 0) continue;
    const k = i * 3;
    grains.vel[k + 1] -= 60 * dt;
    grains.pos[k] += grains.vel[k] * dt;
    grains.pos[k + 1] += grains.vel[k + 1] * dt;
    grains.pos[k + 2] += grains.vel[k + 2] * dt;
    if (grains.pos[k + 1] <= 0.08) {
      addDust(grains.pos[k], grains.pos[k + 2], grains.hex[i], 0.8, 0.28);
      grains.life[i] = 0;
      grains.pos[k + 1] = -100;
    }
  }
  grainGeo.attributes.position.needsUpdate = true;
  grainGeo.attributes.color.needsUpdate = true;
}

// ---------------------------------------------------------------- 光の中のほこり
const MOTE_N = 130;
const motePos = new Float32Array(MOTE_N * 3), moteVel = new Float32Array(MOTE_N * 3);
for (let i = 0; i < MOTE_N; i++) {
  motePos[i * 3] = rr(-44, 44); motePos[i * 3 + 1] = rr(3, 50); motePos[i * 3 + 2] = rr(-33, 15);
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3).setUsage(THREE.DynamicDrawUsage));
const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
  size: 0.42, color: 0xfff4dc, map: makeRadialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 32),
  transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending,
}));
motes.frustumCulled = false;
scene.add(motes);

// ---------------------------------------------------------------- ヒント（くるくるの光）
const hintTex = (() => {
  const cv = makeCanvas(64, 64), g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,240,1)');
  gr.addColorStop(0.32, 'rgba(255,238,150,0.95)');
  gr.addColorStop(0.6, 'rgba(255,214,90,0.35)');
  gr.addColorStop(1, 'rgba(255,214,90,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
})();
const hints = [];
for (let i = 0; i < 9; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: hintTex, transparent: true, depthWrite: false, opacity: 0 }));
  s.scale.setScalar(2.4 - i * 0.16);
  s.renderOrder = 5;
  scene.add(s);
  hints.push(s);
}
let hintAlpha = 0, hintPhase = 0;

// ---------------------------------------------------------------- 音
const sfx = (() => {
  let ac = null, master = null, noise = null, cutGain = null, whooshGain = null, whooshFilt = null;
  let birdT = 12;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); startBgm(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.55;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ac.destination);
    const len = ac.sampleRate * 2;
    noise = ac.createBuffer(1, len, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // 削る音（ループ）
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.9;
    cutGain = ac.createGain(); cutGain.gain.value = 0;
    src.connect(bp); bp.connect(cutGain); cutGain.connect(master); src.start();
    // 風（ループ）
    const src2 = ac.createBufferSource(); src2.buffer = noise; src2.loop = true; src2.playbackRate.value = 0.7;
    whooshFilt = ac.createBiquadFilter(); whooshFilt.type = 'lowpass'; whooshFilt.frequency.value = 500; whooshFilt.Q.value = 0.4;
    whooshGain = ac.createGain(); whooshGain.gain.value = 0;
    src2.connect(whooshFilt); whooshFilt.connect(whooshGain); whooshGain.connect(master); src2.start();
    startBgm();
  }
  // ------------------------------------------------------------------
  // Lyria BGM（追加実装：既存の音には一切触れない。配置設計 DESIGN_d06 準拠）
  // ルーティング: BGM用 GainNode を既存 master の配下に接続。
  // 定数: LOOP_START=13.3, LOOP_END=98.7, BGM_GAIN=0.100,
  //       CUT_DUCK_GAIN=0.056, GUST_DUCK_GAIN=0.050, POP_DUCK_GAIN=0.063
  // ------------------------------------------------------------------
  let bgmGain = null, bgmSrc = null, bgmStarted = false, bgmCutOn = false;
  const bgmDucks = {}, bgmHolds = {};
  const BGM_BASE = 0.100;
  function bgmTarget() {
    let t = BGM_BASE;
    for (const k in bgmDucks) t = Math.min(t, bgmDucks[k].g);
    for (const k in bgmHolds) t = Math.min(t, bgmHolds[k]);
    return t;
  }
  function bgmApply(tau) {
    if (!bgmGain || !ac) return;
    bgmGain.gain.setTargetAtTime(bgmTarget(), ac.currentTime, tau || 0.08);
  }
  function bgmDuckAbs(key, g, attack, hold, release) {
    bgmDucks[key] = { g, exp: Date.now() + (attack + hold) * 1000, rel: release };
    bgmApply(Math.max(0.02, attack / 3));
    setTimeout(() => bgmDuckExpire(key), (attack + hold) * 1000 + 40);
  }
  function bgmDuckExpire(key) {
    const d = bgmDucks[key]; if (!d) return;
    const remain = d.exp - Date.now();
    if (remain > 30) { setTimeout(() => bgmDuckExpire(key), remain); return; }
    delete bgmDucks[key];
    bgmApply(Math.max(0.02, d.rel / 3));
  }
  function bgmHoldSet(key, g, tau) {
    if (g === null) { if (key in bgmHolds) { delete bgmHolds[key]; bgmApply(tau || 0.2); } return; }
    const isNew = !(key in bgmHolds);
    bgmHolds[key] = g;
    if (isNew) bgmApply(tau || 0.1);
  }
  function startBgm() {
    if (bgmStarted || !ac) return;
    bgmStarted = true;
    try {
      bgmGain = ac.createGain(); bgmGain.gain.value = 0; bgmGain.connect(master);
      fetch('bgm_d06.mp3').then((r) => { if (!r.ok) throw new Error('http'); return r.arrayBuffer(); })
        .then((ab) => ac.decodeAudioData(ab))
        .then((buf) => {
          const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
          src.loopStart = 13.3; src.loopEnd = Math.min(98.7, buf.duration);
          src.connect(bgmGain); src.start(0, 2.7); bgmSrc = src;
          bgmGain.gain.setTargetAtTime(bgmTarget(), ac.currentTime, 0.33);
          window.__lyriaBgm = { started: true, mode: 'webaudio', gainNode: bgmGain, ctxState: () => ac && ac.state };
        })
        .catch(() => { bgmStarted = false; bgmGain = null; });
    } catch (e) { bgmStarted = false; }
  }
  function out(pan) {
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); p.connect(master); return p; }
    return master;
  }
  function grain(freq, q, dur, gain, pan = 0, when = 0) {
    if (!ac) return;
    const t = ac.currentTime + when;
    const s = ac.createBufferSource(); s.buffer = noise;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(f); f.connect(g); g.connect(out(pan));
    s.start(t, Math.random() * 1.5, dur + 0.02);
  }
  function tone(freq, dur, gain, type = 'sine', when = 0, slide = 0, pan = 0) {
    if (!ac) return;
    const t = ac.currentTime + when;
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g.connect(out(pan)); o.start(t); o.stop(t + dur + 0.05);
  }
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  return {
    init,
    get ready() { return !!ac; },
    tick(strength) { grain(1800 + Math.random() * 1600, 1.4, 0.035, 0.05 * strength, -0.5); },
    clunk() { tone(150, 0.09, 0.05, 'triangle', 0, 0.7, -0.5); },
    cut(level) {
      if (cutGain) cutGain.gain.setTargetAtTime(level * 0.06, ac.currentTime, 0.06);
      const on = level > 0.03;
      if (on !== bgmCutOn) {
        bgmCutOn = on;
        if (on) bgmHoldSet('cut', 0.056, 0.017); else bgmHoldSet('cut', null, 0.17);
      }
    },
    lift() { tone(520, 0.12, 0.04, 'sine', 0, 1.5); grain(900, 1, 0.05, 0.04); },
    insert() { tone(260, 0.07, 0.07, 'triangle', 0, 0.6, -0.5); grain(1200, 1.2, 0.06, 0.06, -0.5); },
    pop(i) {
      tone(midi(72 + NOTE[i % 12] % 12), 0.5, 0.06, 'sine', 0, 1, 0);
      tone(midi(84 + NOTE[i % 12] % 12), 0.3, 0.02, 'sine', 0, 1, 0);
      tone(700, 0.16, 0.05, 'sine', 0, 0.45, -0.3);
      bgmDuckAbs('pop', 0.063, 0.05, 0.1, 0.3);
    },
    bgmGust(dur) { bgmDuckAbs('gust', 0.050, 0.1, dur, 1.0); },
    land(pan) { for (let k = 0; k < 6; k++) grain(3000 + Math.random() * 3000, 1.2, 0.02, 0.03, pan, k * 0.025); },
    rustle(n, pan) { for (let k = 0; k < n; k++) grain(3200 + Math.random() * 4500, 1.6, 0.008 + Math.random() * 0.018, 0.012 + Math.random() * 0.03, pan + (Math.random() - 0.5) * 0.6, Math.random() * 0.05); },
    poke(i, pan) {
      for (let k = 0; k < 10; k++) grain(3000 + Math.random() * 4000, 1.5, 0.015, 0.035, pan, k * 0.022);
      tone(midi(76 + NOTE[i % 12] % 12), 0.6, 0.035, 'sine', 0.02, 1, pan);
    },
    whoosh(level) {
      if (!whooshGain) return;
      whooshGain.gain.setTargetAtTime(0.004 + level * 0.05, ac.currentTime, 0.25);
      whooshFilt.frequency.setTargetAtTime(380 + level * 700, ac.currentTime, 0.3);
    },
    update(dt) {
      if (!ac) return;
      birdT -= dt;
      if (birdT <= 0) {
        birdT = 16 + Math.random() * 18;
        const n = 2 + Math.floor(Math.random() * 3), pan = Math.random() * 1.2 - 0.6, base = 3000 + Math.random() * 900;
        for (let k = 0; k < n; k++) tone(base + Math.random() * 300, 0.09, 0.012, 'sine', k * 0.13, 1.25, pan);
      }
    },
  };
})();

// ---------------------------------------------------------------- 風
const wind = { gust: null, nextGust: 0, billow: 0, gustLevel: 0 };
function startGust(peak, dur) {
  wind.gust = { t0: T, dur, peak };
  sfx.bgmGust(dur);
}
function updateWind(dt) {
  WU.uTime.value = T;
  const breeze = 0.05 + 0.035 * (0.5 + 0.5 * Math.sin(T * 0.37)) * (0.6 + 0.4 * Math.sin(T * 0.11 + 1));
  WU.uBreeze.value = breeze;
  if (!S.bigGustDone && T >= S.bigGustAt) {
    S.bigGustDone = true;
    startGust(1.35, 5.2);
    wind.nextGust = T + 16 + RND() * 6;
  } else if (S.bigGustDone && !wind.gust && T >= wind.nextGust) {
    startGust(0.55 + RND() * 0.5, 4 + RND() * 1.5);
    wind.nextGust = T + 13 + RND() * 10;
  }
  let front = -90, amp = 0, glob = 0;
  if (wind.gust) {
    const g = wind.gust;
    const k = (T - g.t0) / g.dur;
    if (k >= 1) wind.gust = null;
    else {
      front = lerp(-46, 48, k);
      const env = Math.pow(Math.sin(Math.PI * Math.min(1, k * 1.15)), 0.6);
      amp = g.peak * env;
      glob = g.peak * 0.28 * Math.sin(Math.PI * k);
    }
  }
  WU.uGust.value.set(front, amp, glob);
  wind.gustLevel = amp;
  // カーテンのふくらみ
  const target = wind.gust ? amp * (front < 10 ? 1 : 0.6) : 0;
  wind.billow += (target - wind.billow) * Math.min(1, dt * (target > wind.billow ? 3.0 : 0.8));
  // タッチの風
  const pf = WU.uPuff.value;
  pf.z *= Math.exp(-dt * 3.0);
}

function updateCurtains() {
  const b = wind.billow;
  for (const c of curtains) {
    const P = c.geo.attributes.position.array, B = c.base;
    const amb = 0.5 + 0.5 * Math.sin(T * 0.5 + c.phase);
    for (let i = 0; i < P.length; i += 3) {
      const lx = B[i], ly = B[i + 1];
      const h = clamp((c.H / 2 - ly) / c.H, 0, 1); // 0=上 1=下
      const fold = 1.7 * Math.sin(lx * 0.85 + c.phase) + 0.6 * Math.sin(lx * 2.1 + c.phase * 2);
      const hb = Math.pow(h, 1.4);
      const bill = b * c.openSide * hb * (15 + 4 * Math.sin(lx * 0.22 + T * 1.6));
      const ripple = hb * (0.6 + 2.2 * b) * Math.sin(lx * 0.5 - T * (1.6 + 2 * b) + ly * 0.05 + c.phase);
      P[i] = lx + hb * (0.8 * amb + 4 * b) * Math.sin(T * 0.8 + c.phase + ly * 0.02) * (c.openSide > 0.8 ? -1 : 1);
      P[i + 2] = fold * (1 - 0.3 * b * hb) + bill + ripple + hb * 0.8 * amb;
    }
    c.geo.attributes.position.needsUpdate = true;
    c.geo.computeVertexNormals();
  }
}

// ---------------------------------------------------------------- 入力
const pointers = new Map();
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const deskPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hubScreen = new THREE.Vector2();
function toNdc(x, y) { ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1); }
function project(v, out) {
  tmpV.copy(v).project(camera);
  out.set((tmpV.x + 1) / 2 * window.innerWidth, (1 - tmpV.y) / 2 * window.innerHeight);
  return out;
}
const sA = new THREE.Vector2(), sB = new THREE.Vector2();
function pickPencilScreen(x, y) {
  let best = -1, bd = 1e9;
  for (const p of pencils) {
    if (p.state !== 'tin') continue;
    const a = p.group.position;
    project(a, sA);
    project(tmpV.set(a.x + p.len, a.y, a.z), sB);
    const vx = sB.x - sA.x, vy = sB.y - sA.y;
    const t = clamp(((x - sA.x) * vx + (y - sA.y) * vy) / (vx * vx + vy * vy), 0, 1);
    const d = Math.hypot(x - (sA.x + vx * t), y - (sA.y + vy * t));
    if (d < bd) { bd = d; best = p.i; }
  }
  // 缶の中ならだいたいでOK
  const c0 = project(tmpV.set(TIN.x0 - 2, 0, TIN.z0 - 2), new THREE.Vector2());
  const c1 = project(tmpV.set(TIN.x1 + 2, 0, TIN.z1 + 2), new THREE.Vector2());
  const inTin = x > Math.min(c0.x, c1.x) - 10 && x < Math.max(c0.x, c1.x) + 10 && y > Math.min(c0.y, c1.y) - 10 && y < Math.max(c0.y, c1.y) + 10;
  if (bd < 26 || (inTin && best >= 0)) return best;
  return -1;
}
function deskPoint(x, y, out) {
  toNdc(x, y);
  ray.setFromCamera(ndc, camera);
  return ray.ray.intersectPlane(deskPlane, out);
}
function hitSharpener(x, y) {
  toNdc(x, y);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObject(sharpener, true);
  if (hits.length) return true;
  if (S.pencil && S.pencil.state === 'in') return ray.intersectObject(S.pencil.group, true).length > 0;
  return false;
}
function hitFrill(x, y) {
  toNdc(x, y);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(frills.map((f) => f.mesh), false);
  if (hits.length) return hits[0].object.userData.frill;
  // 近くの花（だいたいでOK）
  const pt = deskPoint(x, y, new THREE.Vector3());
  if (!pt) return null;
  let best = null, bd = 1e9;
  for (const f of frills) {
    const d = Math.hypot(f.mesh.position.x - pt.x, f.mesh.position.z - pt.z);
    if (d < f.radius + 2.5 && d < bd) { bd = d; best = f; }
  }
  return best;
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sfx.init();
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
  const pi = pickPencilScreen(e.clientX, e.clientY);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t0: T, pencil: pi, travel: 0 });
  S.lastInputT = T;
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  e.preventDefault();
  const x = e.clientX, y = e.clientY;
  const dx = x - p.x, dy = y - p.y;
  const dist = Math.hypot(dx, dy);
  p.travel += dist;
  if (!p.moved && Math.hypot(x - p.sx, y - p.sy) > 12) {
    p.moved = true;
    if (p.pencil >= 0) requestPencil(p.pencil);
  }
  if (p.moved && dist > 0) {
    // ハンドルの中心まわりの角度
    project(HUB_WORLD, hubScreen);
    const a1 = Math.atan2(p.y - hubScreen.y, p.x - hubScreen.x);
    const a2 = Math.atan2(y - hubScreen.y, x - hubScreen.x);
    let da = a2 - a1;
    if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU;
    const rad = Math.hypot(x - hubScreen.x, y - hubScreen.y);
    if (rad < 28 || rad > 520) da = 0;
    const inc = Math.max(Math.abs(da), dist / 85);
    const dir = Math.abs(da) > 0.004 ? Math.sign(da) : (S.crankDir || 1);
    crankInput(inc, dir);
    // 机の上をなでると花がゆれる
    const pt = deskPoint(x, y, tmpV);
    if (pt) {
      const pf = WU.uPuff.value;
      const sp = Math.min(1.6, dist / 18);
      pf.x = lerp(pf.x, pt.x, 0.6); pf.y = lerp(pf.y, pt.z, 0.6);
      pf.z = Math.max(pf.z, sp); pf.w = 8;
      if (sfx.ready && RND() < 0.4 * sp) {
        const near = frills.some((f) => Math.hypot(f.mesh.position.x - pt.x, f.mesh.position.z - pt.z) < f.radius + 3);
        if (near) sfx.rustle(2, pt.x / 60);
      }
    }
  }
  p.x = x; p.y = y;
  S.lastInputT = T;
});
function endPointer(e) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  sfx.init();
  if (p.moved) return;
  const x = e.clientX, y = e.clientY;
  if (p.pencil >= 0) { requestPencil(p.pencil); return; }
  if (hitSharpener(x, y)) { crankTap(); return; }
  const f = hitFrill(x, y);
  if (f && !f.hop) {
    pokeFrill(f);
    return;
  }
  const pt = deskPoint(x, y, new THREE.Vector3());
  if (pt) {
    const pf = WU.uPuff.value;
    pf.set(pt.x, pt.z, 1.1, 10);
    sfx.rustle(5, pt.x / 60);
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

function pokeFrill(f) {
  const mp = f.mesh.position;
  WU.uPuff.value.set(mp.x, mp.z, 1.6, f.radius + 4);
  f.squashV += 5;
  sfx.poke(f.ci, mp.x / 60);
  for (let i = 0; i < 6; i++) addDust(mp.x + rr(-f.radius, f.radius), mp.z + rr(-f.radius, f.radius), PENCILS[f.ci].lead, 0.9, 0.08);
}

// ---------------------------------------------------------------- 更新
let crankTickAcc = 0, crankClunkAcc = 0, grainAcc = 0;
const tmpQ = new THREE.Vector3();

function updateSharpening(dt) {
  // ハンドルの回転（入力を少しなめらかに）
  const apply = S.crankPending * Math.min(1, dt * 14);
  S.crankPending -= apply;
  if (S.crankPending < 0.001) S.crankPending = 0;
  S.crankAngle += apply * S.crankDir;
  crankGroup.rotation.z = -S.crankAngle;
  S.crankVel = lerp(S.crankVel, apply / Math.max(dt, 1e-3), Math.min(1, dt * 8));
  if (apply > 0) S.lastCrankT = T;

  const sharpening = S.mode === 'sharpening' && S.pencil && S.pencil.state === 'in';
  if (S.mode === 'inserting') S.preSpin = (S.preSpin || 0) + apply;
  // 音
  crankTickAcc += apply; crankClunkAcc += apply;
  const tickStep = TAU / 12;
  let ticks = 0;
  while (crankTickAcc > tickStep && ticks < 4) { crankTickAcc -= tickStep; ticks++; sfx.tick(sharpening ? 1 : 0.45); }
  if (crankTickAcc > tickStep) crankTickAcc = 0;
  if (crankClunkAcc > Math.PI) { crankClunkAcc = 0; sfx.clunk(); }
  sfx.cut(sharpening ? clamp(S.crankVel / 12, 0, 1) : 0);

  if (sharpening) {
    const p = S.pencil;
    S.progress = Math.min(1, S.progress + apply / NEED);
    p.setLen(Math.max(MIN_LEN * 0.9, S.startLen - SHORTEN * S.progress * (S.startLen > MIN_LEN ? 1 : 0.25)));
    p.spin.rotation.x = -S.crankAngle * 0.5;
    const bud = S.bud;
    if (bud) {
      const target = bud.maxLen * S.progress;
      if (target > bud.len + 0.01) {
        bud.len = lerp(bud.len, target, Math.min(1, dt * 10));
        bud.open = 0.2 * bud.len / bud.maxLen;
        bud.build();
        bud.updateBlob();
      }
    }
    grainAcc += apply * 3.2;
    while (grainAcc > 1) { grainAcc -= 1; spawnGrain(p.i); }
    if (S.progress >= 1 && S.crankPending < 0.05) finishCurrent();
    else if (S.progress >= 0.35 && T - S.lastCrankT > 4.5) finishCurrent();
  }
  if (S.mode === 'sharpening' && S.queue >= 0) { finishCurrent(); S.queueT = T + 0.3; }
  if (S.mode === 'empty' && S.queue >= 0 && T >= (S.queueT || 0)) {
    const q = S.queue; S.queue = -1; startInsert(q);
  }
}

function updatePencils(dt) {
  for (const p of pencils) {
    if (!p.fly) continue;
    const f = p.fly;
    f.t += dt / f.dur;
    const k = Math.min(1, f.t);
    const g = p.group.position;
    if (f.kind === 'in') {
      // 持ち上げて差し込む
      const pre = tmpQ.set(f.to.x + 5.5, f.to.y, f.to.z);
      if (k < 0.75) {
        const u = easeInOut(k / 0.75);
        g.lerpVectors(f.from, pre, u);
        g.y += Math.sin(Math.PI * u) * 12;
        p.spin.rotation.x = u * TAU * 0.5;
      } else {
        const u = easeOutCubic((k - 0.75) / 0.25);
        g.lerpVectors(pre, f.to, u);
      }
      if (f.t >= 1) {
        p.fly = null;
        sfx.insert();
        if (S.pencil === p) placeInSharpener(p);
      }
    } else {
      // 引き抜いて缶へ
      const out = tmpQ.set(f.from.x + 5, f.from.y + 0.5, f.from.z);
      if (k < 0.22) {
        g.lerpVectors(f.from, out, easeOutCubic(k / 0.22));
      } else {
        const u = easeInOut((k - 0.22) / 0.78);
        g.lerpVectors(out, f.to, u);
        g.y += Math.sin(Math.PI * u) * 10;
        p.spin.rotation.x = lerp(p.spin.rotation.x, 0, Math.min(1, dt * 6));
      }
      if (f.t >= 1) {
        p.fly = null; p.state = 'tin'; g.copy(f.to); p.spin.rotation.x = 0;
        sfx.land(0.1);
      }
    }
  }
  for (const p of pencils) if (p.state === 'tin' && !p.fly) p.group.position.y = tinSlotPos(p.i, tmpQ).y;
  // 次の鉛筆がぴょこっと（ヒント）
  if (S.mode === 'empty' && T - S.lastInputT > 3.5) {
    const i = chooseNext();
    if (i >= 0) {
      const p = pencils[i];
      const base = tinSlotPos(i, tmpQ);
      p.group.position.y = base.y + Math.max(0, Math.sin(T * 5)) * 0.9;
    }
  }
}

function updateFrills(dt) {
  for (const f of frills) {
    if (f.hop) {
      const h = f.hop;
      h.t += dt / h.dur;
      const k = Math.min(1, h.t);
      const u = easeInOut(k);
      f.mesh.position.lerpVectors(h.from, h.to, u);
      f.mesh.position.y += Math.sin(Math.PI * k) * h.h;
      if (h.t >= 1) {
        f.hop = null;
        f.mesh.position.copy(h.to);
        f.squashV = -6;
        f.openT0 = T;
        sfx.land(f.mesh.position.x / 60);
        for (let i = 0; i < 14; i++) addDust(h.to.x + rr(-4, 4), h.to.z + rr(-4, 4), PENCILS[f.ci].lead, 1, 0.07);
      }
      f.updateBlob();
    }
    // 開いていく（時間変化）
    if (f.openT0 >= 0 && !f.hop) {
      const e = T - f.openT0;
      const target = f.openMax * (0.8 * easeOutCubic(e / 5.5) + 0.2 * clamp(e / 50, 0, 1));
      if (Math.abs(target - f.open) > 0.0015) {
        f.open = target;
        f.build();
        f.updateBlob();
      }
    }
    // ぷるん
    const a = -90 * f.squash - 9 * f.squashV;
    f.squashV += a * dt;
    f.squash += f.squashV * dt;
    if (Math.abs(f.squash) > 0.0005 || Math.abs(f.squashV) > 0.001) {
      const s = clamp(f.squash * 0.05, -0.22, 0.22);
      f.mesh.scale.set(1 + s * 0.5, 1 - s, 1 + s * 0.5);
    }
  }
  for (let i = retiring.length - 1; i >= 0; i--) {
    const f = retiring[i];
    f.retire.t += dt;
    const k = f.retire.t / 1.5;
    f.mesh.scale.setScalar(Math.max(0.001, 1 - k));
    f.blob.scale.multiplyScalar(0.98);
    if (k >= 1) { scene.remove(f.mesh); scene.remove(f.blob); f.geo.dispose(); retiring.splice(i, 1); }
  }
}

function updateCurls(dt) {
  const gz = WU.uGust.value;
  for (const c of curls) {
    const p = c.outer.position;
    const fz = (p.z - gz.x) / 17;
    const w = gz.y * Math.exp(-fz * fz) + gz.z;
    const pf = WU.uPuff.value;
    const dpx = p.x - pf.x, dpz = p.z - pf.y;
    const puff = pf.z * Math.exp(-(dpx * dpx + dpz * dpz) / (pf.w * pf.w));
    const push = Math.max(0, w - 0.35) * 12 + Math.max(0, puff - 0.3) * 10;
    c.vz += push * dt * (0.8 + 0.4 * Math.sin(c.ci + T));
    c.vx += push * dt * 0.25 * Math.sin(c.ci * 3.1 + T * 0.7);
    if (push > 0.5 && c.vy === 0 && RND() < dt * 2) c.vy = 4 + RND() * 4;
    c.vy -= 40 * dt;
    p.y += c.vy * dt;
    if (p.y < c.R) { p.y = c.R; c.vy = 0; }
    const fr = Math.exp(-dt * 3.2);
    c.vx *= fr; c.vz *= fr;
    p.x += c.vx * dt; p.z += c.vz * dt;
    if (p.z > DESK.z1 - 2) { p.z = DESK.z1 - 2; c.vz = -c.vz * 0.2; }
    if (p.x > DESK.x1 - 2) { p.x = DESK.x1 - 2; c.vx = 0; }
    if (p.x < DESK.x0 + 2) { p.x = DESK.x0 + 2; c.vx = 0; }
    c.inner.rotation.x += (c.vz * Math.cos(c.outer.rotation.y) + c.vx * Math.sin(c.outer.rotation.y)) * dt / c.R;
  }
}

function updateMotes(dt) {
  const g = wind.gustLevel + WU.uPuff.value.z * 0.3;
  for (let i = 0; i < MOTE_N; i++) {
    const k = i * 3;
    moteVel[k] += (RND() - 0.5) * dt * 2;
    moteVel[k + 1] += (RND() - 0.5) * dt * 2 - 0.02 * dt;
    moteVel[k + 2] += (RND() - 0.5) * dt * 2 + g * dt * 6;
    const fr = Math.exp(-dt * 0.8);
    moteVel[k] *= fr; moteVel[k + 1] *= fr; moteVel[k + 2] *= fr;
    motePos[k] += moteVel[k] * dt;
    motePos[k + 1] += moteVel[k + 1] * dt;
    motePos[k + 2] += moteVel[k + 2] * dt;
    if (motePos[k + 2] > 18 || motePos[k + 1] < 1 || motePos[k + 1] > 55 || Math.abs(motePos[k]) > 50) {
      motePos[k] = rr(-44, 44); motePos[k + 1] = rr(4, 50); motePos[k + 2] = rr(-34, -10);
      moteVel[k] = moteVel[k + 1] = moteVel[k + 2] = 0;
    }
  }
  moteGeo.attributes.position.needsUpdate = true;
}

function updateHints(dt) {
  const idle = T - S.lastInputT;
  const want = (S.mode === 'sharpening' && idle > 2.5) ? 1 : 0;
  hintAlpha += (want - hintAlpha) * Math.min(1, dt * (want ? 1.5 : 6));
  hintPhase += dt * 3.2;
  for (let i = 0; i < hints.length; i++) {
    const a = -hintPhase + i * 0.42;
    const s = hints[i];
    s.position.set(HUB_WORLD.x + Math.cos(a) * CRANK_R, HUB_WORLD.y + Math.sin(a) * CRANK_R, HUB_WORLD.z + 3.6);
    s.material.opacity = hintAlpha * (1.0 - i * 0.09);
    s.visible = hintAlpha > 0.01;
  }
}

let rustleAcc = 0;
function updateAudio(dt) {
  if (!sfx.ready) return;
  sfx.update(dt);
  const g = wind.gustLevel;
  sfx.whoosh(clamp(g + wind.billow * 0.3, 0, 1.4));
  const nf = Math.min(1, frills.length / 10);
  const rate = (g * 70 + WU.uGust.value.z * 40) * (0.3 + 0.7 * nf) + WU.uBreeze.value * 6 * nf;
  rustleAcc += rate * dt;
  let n = 0;
  while (rustleAcc > 1 && n < 8) { rustleAcc -= 1; n++; }
  if (n) sfx.rustle(n, (WU.uGust.value.x / 50) * 0.3 + (RND() - 0.5) * 0.8);
}

// 太陽がほんの少しずつ動く
function updateSun() {
  const a = Math.sin(T * 0.012) * 0.06;
  tmpQ.copy(SUN_DIR).applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
  sun.position.copy(sunTarget.position).addScaledVector(tmpQ, 170);
  sun.intensity = 2.7 + 0.12 * Math.sin(T * 0.21) - 0.25 * wind.billow;
}

function frame(dt) {
  T += dt;
  updateWind(dt);
  updateSharpening(dt);
  updatePencils(dt);
  updateFrills(dt);
  updateCurls(dt);
  updateGrains(dt);
  updateMotes(dt);
  updateCurtains();
  updateHints(dt);
  updateSun();
  updateAudio(dt);
  dustFlushT -= dt;
  if (dustDirty && dustFlushT <= 0) { dustTex.needsUpdate = true; dustDirty = false; dustFlushT = 0.25; }
}

// ---------------------------------------------------------------- loop
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  frame(dt);
  renderer.render(scene, camera);
});

document.addEventListener('visibilitychange', () => { last = performance.now(); });

// テスト用のフック
window.__d06 = {
  S, frills, pencils, wind,
  get T() { return T; },
  crank(turns) { crankInput(turns * TAU, 1); },
  step(sec, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) frame(dt); },
  slots,
  tapPencil(i) { requestPencil(i); },
  gust(p = 1.3) { S.bigGustDone = true; startGust(p, 5.2); },
  project(x, y, z) { return project(new THREE.Vector3(x, y, z), new THREE.Vector2()); },
  hub() { return project(HUB_WORLD, new THREE.Vector2()); },
};

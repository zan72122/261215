// 窓の外：青空・雲・飛行機・モノレール・ヤシの木・バス
import * as THREE from 'three';
import { makeCanvas, toTex, rand } from './textures.js';
import { WALL_Z } from './config.js';

const PX = 100; // 1m あたりのピクセル

function paintSky(W, H) {
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#3E9BE6');
  gr.addColorStop(0.35, '#74B9EE');
  gr.addColorStop(0.62, '#C3E3F7');
  gr.addColorStop(1, '#E9F5FB');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  return c;
}

function paintCloud(seed) {
  const W = 512, H = 200, R = rand(seed), c = makeCanvas(W, H), g = c.getContext('2d');
  const puffs = [];
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const x = 60 + t * (W - 120) + (R() - 0.5) * 30;
    const r = 34 + Math.sin(t * Math.PI) * 52 + R() * 18;
    const y = H - 40 - r * 0.55 + (R() - 0.5) * 12;
    puffs.push([x, y, r]);
  }
  for (const [x, y, r] of puffs) {
    const gr = g.createRadialGradient(x, y + r * 0.35, r * 0.1, x, y, r);
    gr.addColorStop(0, 'rgba(214,226,238,0.9)');
    gr.addColorStop(0.7, 'rgba(232,240,248,0.7)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  for (const [x, y, r] of puffs) {
    const gr = g.createRadialGradient(x - r * 0.25, y - r * 0.35, 0, x, y, r * 0.95);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r * 0.95, 0, Math.PI * 2); g.fill();
  }
  return c;
}

// 遠くの町並み・モノレールの軌道・道路
function paintMid(W, H) {
  const c = makeCanvas(W, H), g = c.getContext('2d'), R = rand(3);
  const horizon = H * 0.49;
  // 遠くの丘
  g.fillStyle = 'rgba(150,190,185,0.85)';
  g.beginPath(); g.moveTo(0, horizon);
  for (let x = 0; x <= W; x += 40) g.lineTo(x, horizon - 18 - Math.sin(x * 0.004) * 14 - Math.sin(x * 0.013) * 6);
  g.lineTo(W, horizon + 40); g.lineTo(0, horizon + 40); g.fill();
  // 町並み（白い建物）
  let x = 0;
  while (x < W) {
    const bw = 30 + R() * 80, bh = 10 + R() * 34;
    const shade = 222 + Math.floor(R() * 28);
    const tintc = R();
    g.fillStyle = tintc < 0.2 ? `rgb(${shade},${shade - 12},${shade - 25})` : tintc < 0.35 ? `rgb(${shade - 15},${shade - 5},${shade})` : `rgb(${shade},${shade},${shade - 6})`;
    g.fillRect(x, horizon - bh, bw, bh + 40);
    g.fillStyle = 'rgba(120,150,170,0.35)';
    for (let wy = horizon - bh + 6; wy < horizon - 4; wy += 9) g.fillRect(x + 4, wy, bw - 8, 3);
    x += bw + R() * 30;
  }
  // 道路と歩道
  const roadTop = H * 0.647;
  const lawn = g.createLinearGradient(0, horizon, 0, roadTop);
  lawn.addColorStop(0, '#9CC97A'); lawn.addColorStop(1, '#6FAE55');
  g.fillStyle = lawn; g.fillRect(0, horizon + 6, W, roadTop - horizon - 6);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${60 + R() * 40},${120 + R() * 50},${40 + R() * 30},0.5)`;
    g.fillRect(R() * W, horizon + 6 + R() * (roadTop - horizon - 6), 2, 3);
  }
  g.fillStyle = '#7D8286'; g.fillRect(0, roadTop, W, H * 0.095);
  g.fillStyle = 'rgba(255,255,255,0.85)';
  for (let dx = 0; dx < W; dx += 120) g.fillRect(dx, roadTop + H * 0.046, 60, 4);
  g.fillStyle = '#E8E3D8'; g.fillRect(0, roadTop + H * 0.095, W, H);
  g.fillStyle = '#CFC8BA';
  for (let dx = 0; dx < W; dx += 50) g.fillRect(dx, roadTop + H * 0.095, 2, H);
  // モノレールの柱と軌道
  const beamY = H * 0.259, beamH = H * 0.041;
  for (let px = 90; px < W; px += 330) {
    const pg = g.createLinearGradient(px - 14, 0, px + 14, 0);
    pg.addColorStop(0, '#E4E0D7'); pg.addColorStop(0.6, '#CFCAC0'); pg.addColorStop(1, '#B9B4AA');
    g.fillStyle = pg;
    g.fillRect(px - 14, beamY + beamH, 28, roadTop - beamY - beamH);
    g.fillRect(px - 30, beamY + beamH - 4, 60, 14);
  }
  const bg = g.createLinearGradient(0, beamY, 0, beamY + beamH);
  bg.addColorStop(0, '#F0EDE6'); bg.addColorStop(1, '#C4BFB4');
  g.fillStyle = bg; g.fillRect(0, beamY, W, beamH);
  return c;
}

function palm(g, x, baseY, height, lean, R) {
  // 幹
  const topX = x + lean, topY = baseY - height;
  const segs = 22;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const ax = x + lean * t0 * t0, ay = baseY - height * t0;
    const bx = x + lean * t1 * t1, by = baseY - height * t1;
    const w = 15 - t0 * 6;
    g.strokeStyle = i % 2 ? '#8A7A64' : '#9A8A72';
    g.lineWidth = w;
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by + 1); g.stroke();
  }
  // 実
  g.fillStyle = '#6D5A2E';
  for (let i = 0; i < 4; i++) {
    g.beginPath(); g.arc(topX + (R() - 0.5) * 18, topY + 10 + R() * 6, 6, 0, Math.PI * 2); g.fill();
  }
  // 葉
  const fronds = 11;
  for (let f = 0; f < fronds; f++) {
    const ang = -Math.PI / 2 + (f / (fronds - 1) - 0.5) * Math.PI * 1.7 + (R() - 0.5) * 0.2;
    const len = 95 + R() * 45;
    const ex = topX + Math.cos(ang) * len, ey = topY + Math.sin(ang) * len * 0.55 + len * 0.45;
    const cx = topX + Math.cos(ang) * len * 0.5, cy = topY + Math.sin(ang) * len * 0.6 - 18;
    const green = 110 + Math.floor(R() * 40);
    g.strokeStyle = `rgb(60,${green},55)`;
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(topX, topY); g.quadraticCurveTo(cx, cy, ex, ey); g.stroke();
    // 小葉
    for (let k = 1; k <= 18; k++) {
      const t = k / 19;
      const qx = (1 - t) * (1 - t) * topX + 2 * (1 - t) * t * cx + t * t * ex;
      const qy = (1 - t) * (1 - t) * topY + 2 * (1 - t) * t * cy + t * t * ey;
      const tx = 2 * (1 - t) * (cx - topX) + 2 * t * (ex - cx);
      const ty = 2 * (1 - t) * (cy - topY) + 2 * t * (ey - cy);
      const tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl, ny = tx / tl;
      const ll = 26 * (1 - t * 0.6);
      g.strokeStyle = `rgb(${50 + Math.floor(R() * 20)},${green + Math.floor(R() * 30) - 10},${45 + Math.floor(R() * 15)})`;
      g.lineWidth = 3;
      for (const s of [-1, 1]) {
        g.beginPath(); g.moveTo(qx, qy);
        g.lineTo(qx + nx * ll * s + tx / tl * 6, qy + Math.abs(ny * ll) * 0.6 + 10);
        g.stroke();
      }
    }
  }
}

function bush(g, x, y, w, R) {
  for (let i = 0; i < 26; i++) {
    const bx = x + (R() - 0.5) * w, by = y - R() * 34;
    const r = 12 + R() * 14;
    g.fillStyle = `rgb(${45 + R() * 20},${105 + R() * 40},${50 + R() * 15})`;
    g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill();
  }
  // ハイビスカスの花
  for (let i = 0; i < 9; i++) {
    const fx = x + (R() - 0.5) * w * 0.9, fy = y - 8 - R() * 34;
    g.fillStyle = R() < 0.7 ? '#E8324A' : '#F47A2A';
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      g.beginPath(); g.arc(fx + Math.cos(a) * 5, fy + Math.sin(a) * 5, 5, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#FFE08A';
    g.beginPath(); g.arc(fx, fy, 2, 0, Math.PI * 2); g.fill();
  }
}

function paintFront(W, H) {
  const c = makeCanvas(W, H), g = c.getContext('2d'), R = rand(17);
  const base = H * 0.86;
  const xs = [120, 520, 980, 1430, 1860];
  for (let i = 0; i < xs.length; i++) {
    palm(g, xs[i], base, H * (0.5 + R() * 0.1), (R() - 0.5) * 60, R);
  }
  for (let x = 0; x < W; x += 230) bush(g, x + 110, H * 0.875, 200, R);
  return c;
}

function paintTrain() {
  const W = 760, H = 110, c = makeCanvas(W, H), g = c.getContext('2d');
  const car = (x0, w, noseL, noseR) => {
    g.fillStyle = '#F6F6F2';
    g.beginPath();
    g.moveTo(x0 + (noseL ? 40 : 6), 14);
    g.lineTo(x0 + w - (noseR ? 40 : 6), 14);
    if (noseR) g.quadraticCurveTo(x0 + w, 18, x0 + w, 62); else g.lineTo(x0 + w, 14);
    g.lineTo(x0 + w, 86); g.lineTo(x0, 86);
    if (noseL) { g.lineTo(x0, 62); g.quadraticCurveTo(x0, 18, x0 + 40, 14); } else g.lineTo(x0, 14);
    g.fill();
    // 窓の帯
    g.fillStyle = '#2E4D66';
    g.fillRect(x0 + (noseL ? 22 : 10), 30, w - (noseL ? 22 : 10) - (noseR ? 22 : 10), 22);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    for (let k = x0 + 30; k < x0 + w - 30; k += 46) g.fillRect(k, 32, 18, 4);
    // 線
    g.fillStyle = '#E27A2E'; g.fillRect(x0 + 4, 60, w - 8, 7);
    g.fillStyle = '#2F8F7E'; g.fillRect(x0 + 4, 68, w - 8, 3);
    // 下のスカート
    g.fillStyle = '#C8CDD1'; g.fillRect(x0 + 6, 86, w - 12, 18);
    g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x0 + 6, 86, w - 12, 3);
  };
  car(4, 372, true, false);
  car(384, 372, false, true);
  return c;
}

function paintPlane() {
  const W = 420, H = 140, c = makeCanvas(W, H), g = c.getContext('2d');
  // 奥の翼
  g.fillStyle = '#D9DEE3';
  g.beginPath(); g.moveTo(200, 70); g.lineTo(250, 30); g.lineTo(268, 30); g.lineTo(236, 72); g.fill();
  // 胴体
  const gr = g.createLinearGradient(0, 55, 0, 92);
  gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(1, '#C9D0D6');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(40, 66); g.lineTo(350, 62);
  g.quadraticCurveTo(405, 66, 400, 78); g.quadraticCurveTo(392, 90, 350, 90);
  g.lineTo(70, 88); g.quadraticCurveTo(40, 82, 40, 66); g.fill();
  // 尾翼
  g.fillStyle = '#4A8FD0';
  g.beginPath(); g.moveTo(40, 66); g.lineTo(18, 18); g.lineTo(44, 18); g.lineTo(92, 64); g.fill();
  // 窓
  g.fillStyle = '#3A4E63';
  for (let x = 110; x < 340; x += 11) g.fillRect(x, 70, 5, 5);
  g.beginPath(); g.moveTo(372, 68); g.lineTo(390, 70); g.lineTo(388, 75); g.lineTo(370, 74); g.fill();
  // 手前の翼とエンジン
  g.fillStyle = '#E4E8EC';
  g.beginPath(); g.moveTo(190, 82); g.lineTo(240, 128); g.lineTo(262, 128); g.lineTo(240, 82); g.fill();
  g.fillStyle = '#9AA4AE';
  g.beginPath(); g.ellipse(232, 104, 20, 8, 0, 0, Math.PI * 2); g.fill();
  return c;
}

function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}

function paintBus() {
  const W = 420, H = 140, c = makeCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#F4F4F0';
  rrect(g, 8, 10, 404, 102, 12); g.fill();
  g.fillStyle = '#2A4559';
  g.fillRect(20, 24, 330, 40);
  g.fillRect(366, 24, 34, 56);
  g.fillStyle = 'rgba(255,255,255,0.3)';
  for (let x = 24; x < 340; x += 55) g.fillRect(x, 26, 22, 5);
  g.fillStyle = '#2C86C9'; g.fillRect(8, 74, 404, 10);
  g.fillStyle = '#7CC46B'; g.fillRect(8, 86, 404, 5);
  g.fillStyle = '#2B2B2B';
  for (const x of [80, 330]) { g.beginPath(); g.arc(x, 112, 20, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#9A9A9A';
  for (const x of [80, 330]) { g.beginPath(); g.arc(x, 112, 8, 0, Math.PI * 2); g.fill(); }
  return c;
}

export function buildExterior(scene) {
  const left = -4.2, right = 16.0, bottom = -1.2, top = 4.6;
  const Wm = right - left, Hm = top - bottom;
  const cx = (left + right) / 2, cy = (bottom + top) / 2;
  const W = 2048, H = Math.round(2048 * Hm / Wm);
  const z0 = WALL_Z - 1.6;

  const layer = (canvas, z, transparent) => {
    const m = new THREE.MeshBasicMaterial({ map: toTex(canvas), transparent, toneMapped: false, depthWrite: !transparent, fog: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(Wm, Hm), m);
    mesh.position.set(cx, cy, z);
    scene.add(mesh);
    return mesh;
  };
  const sky = layer(paintSky(64, 256), z0 - 0.4, false);
  const mid = layer(paintMid(W, H), z0 - 0.2, true);
  const front = layer(paintFront(W, H), z0 + 0.1, true);

  const sprite = (canvas, wm, z) => {
    const hm = wm * canvas.height / canvas.width;
    const m = new THREE.MeshBasicMaterial({ map: toTex(canvas), transparent: true, toneMapped: false, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wm, hm), m);
    mesh.position.z = z;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };
  const clouds = [];
  for (let i = 0; i < 4; i++) {
    const s = sprite(paintCloud(40 + i * 7), 3.6 + i * 0.6, z0 - 0.35);
    s.visible = true;
    s.position.set(left + 2 + i * 5.2, top - 0.75 - (i % 2) * 0.45, z0 - 0.35);
    s.userData.speed = 0.06 + 0.02 * (i % 3);
    clouds.push(s);
  }
  const beamTop = top - Hm * 0.259;
  const train = sprite(paintTrain(), 5.2, z0 - 0.1);
  const plane = sprite(paintPlane(), 1.7, z0 - 0.3);
  const bus = sprite(paintBus(), 2.4, z0 - 0.05);
  const roadY = top - Hm * (0.647 + 0.0475);

  const ev = { train: null, plane: null, bus: null };
  const next = { train: 14, plane: 7, bus: 30 };

  function update(W_, dt, quiet) {
    for (const s of clouds) {
      s.position.x += s.userData.speed * dt;
      if (s.position.x > right + 2.5) s.position.x = left - 2.5;
    }
    // 飛行機
    if (!ev.plane && W_ > next.plane && !quiet) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      ev.plane = { t0: W_, dur: 16, dir };
      plane.visible = true;
      plane.scale.x = dir;
    }
    if (ev.plane) {
      const p = (W_ - ev.plane.t0) / ev.plane.dur;
      const d = ev.plane.dir;
      const xa = d > 0 ? left - 1.5 : right + 1.5, xb = d > 0 ? right + 1.5 : left - 1.5;
      plane.position.x = xa + (xb - xa) * p;
      plane.position.y = top - 0.3 - p * 0.9;
      plane.rotation.z = d * -0.07;
      if (p >= 1) { ev.plane = null; plane.visible = false; next.plane = W_ + 22 + Math.random() * 12; }
    }
    // モノレール
    if (!ev.train && W_ > next.train && !quiet) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      ev.train = { t0: W_, dur: 11, dir };
      train.visible = true;
    }
    if (ev.train) {
      const p = (W_ - ev.train.t0) / ev.train.dur;
      const d = ev.train.dir;
      const e = p < 0.5 ? p : p; // 一定速度
      const xa = d > 0 ? left - 3 : right + 3, xb = d > 0 ? right + 3 : left - 3;
      train.position.x = xa + (xb - xa) * e;
      train.position.y = beamTop + 0.2;
      if (p >= 1) { ev.train = null; train.visible = false; next.train = W_ + 30 + Math.random() * 14; }
    }
    // バス
    if (!ev.bus && W_ > next.bus && !quiet) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      ev.bus = { t0: W_, dur: 9, dir };
      bus.visible = true; bus.scale.x = dir;
    }
    if (ev.bus) {
      const p = (W_ - ev.bus.t0) / ev.bus.dur;
      const d = ev.bus.dir;
      const xa = d > 0 ? left - 2 : right + 2, xb = d > 0 ? right + 2 : left - 2;
      bus.position.x = xa + (xb - xa) * p;
      bus.position.y = roadY + 0.3;
      if (p >= 1) { ev.bus = null; bus.visible = false; next.bus = W_ + 40 + Math.random() * 20; }
    }
  }

  function setTint(color) {
    sky.material.color.copy(color);
    mid.material.color.copy(color);
    front.material.color.copy(color);
  }

  return { update, setTint };
}

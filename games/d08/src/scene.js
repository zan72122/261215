// GLB の読み込みと加工。読めないときは同じノード名・同じ配置で単純な図形から組み立てる
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { refine, components, bumpify, makeFlipperGeometry, makeCoinGeometry } from './geo.js';
import * as M from './mats.js';

const GLB_URLS = ['assets/scene.glb', '../../assets3d/261215-d08/scene.glb'];
const REQUIRED = ['Ground', 'Fish_1', 'Fish_2', 'Fish_3', 'Fish_4', 'Fish_5', 'Turtle', 'Chest'];

function loadGLB(url, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout ' + url)), ms);
    new GLTFLoader().load(url, (g) => { clearTimeout(timer); resolve(g); }, undefined, (e) => { clearTimeout(timer); reject(e); });
  });
}

export async function loadWorld({ forceFallback = false } = {}) {
  if (!forceFallback) {
    for (const url of GLB_URLS) {
      try {
        const g = await loadGLB(url, 6000);
        const root = g.scene;
        if (REQUIRED.every((n) => root.getObjectByName(n))) {
          return { parts: processScene(root), source: 'glb', url };
        }
        console.warn('GLB に必要なノードが足りないのでフォールバックへ', url);
      } catch (e) {
        console.warn('GLB 読み込み失敗', url, e && e.message);
      }
    }
  }
  return { parts: processScene(buildFallback()), source: 'fallback' };
}

// ---------------------------------------------------------------
// フォールバック：gen_scene.py と同じ配置を Three.js の単純図形で（Blender の z-up → y-up）
// ---------------------------------------------------------------
const D2R = Math.PI / 180;
const mT = (x, y, z) => new THREE.Matrix4().makeTranslation(x, z, -y);
const mS = (sx, sy, sz) => new THREE.Matrix4().makeScale(sx, sz, sy);
const mRZ = (d) => new THREE.Matrix4().makeRotationY(d * D2R);
const mRX = (d) => new THREE.Matrix4().makeRotationX(d * D2R);
const mul = (...ms) => ms.reduce((a, b) => a.multiply(b), new THREE.Matrix4());

function kindGeo(kind) {
  const [k, a, b, c, d] = kind;
  let g;
  if (k === 'cube') g = new THREE.BoxGeometry(a, a, a);
  else if (k === 'cone') g = new THREE.CylinderGeometry(c, b, d, a, 1);
  else if (k === 'ico') g = new THREE.IcosahedronGeometry(b, Math.max(0, a - 1));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}

function fbMat(name, hex, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8, ...extra });
  m.name = name;
  return m;
}

function buildFallback() {
  const root = new THREE.Group();
  root.name = 'Scene';
  const MAT = {
    sand: fbMat('Sand', 0xeed69a), rock: fbMat('Rock', 0x8c8c99),
    coral_pink: fbMat('CoralPink', 0xff73a6), coral_orange: fbMat('CoralOrange', 0xff9940), coral_purple: fbMat('CoralPurple', 0xa673ff),
    weed: fbMat('Seaweed', 0x33a659), weed2: fbMat('SeaweedLight', 0x59cc66),
    fish_orange: fbMat('FishOrange', 0xff8c26), fish_blue: fbMat('FishBlue', 0x408cff), fish_yellow: fbMat('FishYellow', 0xffd940),
    turtle: fbMat('TurtleGreen', 0x4da666), shell: fbMat('Shell', 0xffd9cc), star: fbMat('Starfish', 0xffa64d),
    bubble: fbMat('Bubble', 0xd9f2ff), chest: fbMat('ChestWood', 0x804d24), gold: fbMat('Gold', 0xffc740, { metalness: 0.85 }),
  };
  const build = (name, parts, mats, loc = [0, 0, 0], rotZ = 0, scale = 1) => {
    const byMat = mats.map(() => []);
    for (const [kind, matrix, mi] of parts) {
      const g = kindGeo(kind);
      g.applyMatrix4(matrix);
      byMat[mi].push(g);
    }
    const geos = byMat.map((list) => mergeGeometries(list));
    let obj;
    if (mats.length === 1) {
      obj = new THREE.Mesh(geos[0], mats[0]);
    } else {
      obj = new THREE.Group();
      geos.forEach((g, i) => { const m = new THREE.Mesh(g, mats[i]); m.name = `${name}_${i + 1}`; obj.add(m); });
    }
    obj.name = name;
    obj.position.set(loc[0], loc[2], -loc[1]);
    obj.rotation.y = rotZ;
    obj.scale.setScalar(scale);
    root.add(obj);
    return obj;
  };

  build('Ground', [[['cone', 40, 8, 8, 0.5], mT(0, 0, -0.25), 0]], [MAT.sand]);
  [[-4.5, -2.0, 0.7], [4.2, -2.6, 0.9], [-2.5, 3.0, 0.55], [3.5, 2.8, 0.6]].forEach(([x, y, s], i) =>
    build(`Rock_${i + 1}`, [[['ico', 1, s], mul(mT(0, 0, s * 0.4), mS(1, 0.85, 0.65)), 0]], [MAT.rock], [x, y, 0]));
  [['coral_pink', -3.6, 1.2], ['coral_orange', -1.2, -3.4], ['coral_purple', 2.2, -3.8], ['coral_pink', 4.8, 0.6], ['coral_orange', 0.8, 3.6]].forEach(([mk, x, y], i) => {
    const parts = [];
    for (let k = 0; k < 5; k++) {
      const a = k * 72 * D2R;
      parts.push([['cone', 7, 0.16, 0.05, 0.9], mul(mT(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0.45), mRX((Math.sin(a) * 0.25) / D2R)), 0]);
    }
    parts.push([['ico', 1, 0.28], mT(0, 0, 0.25), 0]);
    build(`Coral_${i + 1}`, parts, [MAT[mk]], [x, y, 0]);
  });
  [[-5.2, 0.8, 1.6], [-4.6, -0.6, 1.2], [5.4, -1.6, 1.5], [1.8, 4.2, 1.1], [-0.8, 4.4, 1.4]].forEach(([x, y, h], i) =>
    build(`Seaweed_${i + 1}`, [[['cone', 6, 0.14, 0.03, h], mT(0, 0, h / 2), 0], [['cone', 6, 0.11, 0.02, h * 0.7], mT(0.18, 0.05, h * 0.35), 1]], [MAT.weed, MAT.weed2], [x, y, 0]));
  [['fish_orange', -2.0, 0.5, 1.5, 0.45], ['fish_blue', 1.5, -1.0, 1.9, 0.5], ['fish_yellow', 3.0, 1.5, 1.3, 0.38], ['fish_orange', 0.0, 2.2, 2.2, 0.42], ['fish_blue', -3.4, -2.2, 1.2, 0.36]].forEach(([mk, x, y, z, s], i) =>
    build(`Fish_${i + 1}`, [[['ico', 1, 0.32], mul(mT(0, 0, 0), mS(1.5, 0.75, 0.85)), 0], [['cone', 4, 0.22, 0.02, 0.35], mul(mT(-0.55, 0, 0), mRZ(90)), 0], [['ico', 1, 0.06], mT(0.32, 0.18, 0.08), 1]], [MAT[mk], MAT.bubble], [x, y, z], 0, s / 0.45));
  build('Turtle', [
    [['ico', 1, 0.55], mS(1.2, 0.95, 0.5), 0], [['ico', 1, 0.2], mT(0.62, 0, 0.02), 0],
    [['ico', 1, 0.16], mul(mT(-0.35, 0.45, -0.05), mS(1, 0.6, 0.4)), 0], [['ico', 1, 0.16], mul(mT(-0.35, -0.45, -0.05), mS(1, 0.6, 0.4)), 0],
    [['ico', 1, 0.14], mul(mT(0.35, 0.42, -0.05), mS(1, 0.6, 0.4)), 0], [['ico', 1, 0.14], mul(mT(0.35, -0.42, -0.05), mS(1, 0.6, 0.4)), 0],
  ], [MAT.turtle], [1.2, 0.8, 0.35]);
  [[-1.6, -1.8], [2.8, 3.4]].forEach(([x, y], i) => {
    const parts = [[['ico', 1, 0.16], mul(mT(0, 0, 0.06), mS(1, 1, 0.45)), 0]];
    for (let k = 0; k < 5; k++) {
      const a = k * 72;
      parts.push([['cone', 6, 0.09, 0.03, 0.42], mul(mT(Math.cos(a * D2R) * 0.16, Math.sin(a * D2R) * 0.16, 0.05), mRX(80), mRZ(a)), 0]);
    }
    build(`Star_${i + 1}`, parts, [MAT.star], [x, y, 0]);
  });
  [[-3.0, -3.6], [4.0, -0.8], [0.4, -2.4]].forEach(([x, y], i) =>
    build(`Shell_${i + 1}`, [[['cone', 12, 0.28, 0.06, 0.22], mT(0, 0, 0.11), 0]], [MAT.shell], [x, y, 0]));
  for (let i = 0; i < 6; i++) {
    const x = -4.0 + i * 1.4, y = 2.5 - (i % 3) * 0.7, z = 1.0 + i * 0.55;
    build(`Bubble_${i + 1}`, [[['ico', 2, 0.14], mT(0, 0, 0), 0]], [MAT.bubble], [x, y, z]);
  }
  build('Chest', [[['cube', 1.0], mul(mT(0, 0, 0.22), mS(1.0, 0.6, 0.44)), 0], [['cube', 1.0], mul(mT(0, 0, 0.48), mS(1.0, 0.6, 0.10)), 1]], [MAT.chest, MAT.gold], [-0.6, -0.6, 0], 0.4);
  return root;
}

// ---------------------------------------------------------------
// 加工：なめらかにして質感を付け、動かすためのパーツに分ける
// ---------------------------------------------------------------
const meshesOf = (o) => { const a = []; o.traverse((c) => { if (c.isMesh) a.push(c); }); return a; };
const matName = (m) => (m.material && m.material.name) || '';
const baseColor = (m, fallback) => (m.material && m.material.color ? m.material.color.clone() : new THREE.Color(fallback));

// 魚の尾（縦向きの四角すい）を、うしろに広がる平たい尾びれに作り直し、背びれ・しりびれを足す
function fishPre(kind) {
  return (pos, idx) => {
    const comps = components(pos, idx);
    for (const c of comps) {
      if (c.center.x > -0.3) {
        // 胴体：本物の魚のように左右にうすく
        const k = kind === 0 ? 0.74 : 0.58;
        for (const v of c.verts) pos[v * 3 + 2] *= k;
        continue;
      }
      for (const v of c.verts) {
        const dx = pos[v * 3] - c.center.x, dy = pos[v * 3 + 1] - c.center.y, dz = pos[v * 3 + 2] - c.center.z;
        pos[v * 3] = -0.6 + dy * 1.05;
        pos[v * 3 + 1] = -dx * 1.25;
        pos[v * 3 + 2] = dz * 0.16;
      }
    }
    const tall = kind === 0 ? 0.36 : 0.46;
    const addFin = (pts) => {
      const b = pos.length / 3;
      for (const [x, y] of pts) pos.push(x, y, 0.022);
      for (const [x, y] of pts) pos.push(x, y, -0.022);
      idx.push(b, b + 1, b + 2, b + 5, b + 4, b + 3);
      const q = [[0, 1], [1, 2], [2, 0]];
      for (const [i, j] of q) idx.push(b + i, b + 3 + i, b + j, b + j, b + 3 + i, b + 3 + j);
    };
    addFin([[0.22, 0.17], [-0.42, 0.15], [-0.12, tall]]);
    addFin([[0.02, -0.16], [-0.42, -0.13], [-0.24, -(tall - 0.06)]]);
  };
}

export function processScene(root) {
  root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);
  const P = { root, rocks: [], corals: [], seaweeds: [], fish: [], stars: [], shells: [], bubbles: [], sardines: null };

  // 砂地：外側にも同じ砂を広げて、霧の中へ消えていくように
  const ground = get('Ground');
  const sand = M.sandMaterial();
  for (const m of meshesOf(ground)) m.material = sand;
  const outer = new THREE.Mesh(new THREE.RingGeometry(7.9, 45, 72, 1), sand);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.004;
  outer.name = 'SandOuter';
  root.add(outer);
  P.ground = ground;

  const rockMat = M.rockMaterial();
  for (let i = 1; i <= 4; i++) {
    const r = get(`Rock_${i}`); if (!r) continue;
    for (const m of meshesOf(r)) {
      m.geometry = refine(m.geometry, { iters: 2, post: (pos) => { bumpify(pos, 0.3, 2.0, i * 7.3); bumpify(pos, 0.08, 7.0, i * 3.1); } });
      m.material = rockMat;
    }
    P.rocks.push(r);
  }

  for (let i = 1; i <= 5; i++) {
    const c = get(`Coral_${i}`); if (!c) continue;
    const push = new THREE.Vector3();
    for (const m of meshesOf(c)) {
      const col = baseColor(m, 0xff7799);
      m.geometry = refine(m.geometry, { iters: 1, post: (pos) => bumpify(pos, 0.07, 9.0, i * 5.7) });
      const h = m.geometry.boundingBox.max.y;
      m.material = M.plantMaterial(col, { height: h, phase: i * 1.7, seaweed: false });
      m.material.userData.u.uPush.value = push;
    }
    P.corals.push({ obj: c, push, vel: new THREE.Vector3(), height: 1.0, radius: 0.5 });
  }

  for (let i = 1; i <= 5; i++) {
    const s = get(`Seaweed_${i}`); if (!s) continue;
    const push = new THREE.Vector3();
    const ms = meshesOf(s);
    let h = 0;
    for (const m of ms) { m.geometry.computeBoundingBox(); h = Math.max(h, m.geometry.boundingBox.max.y); }
    ms.forEach((m, k) => {
      const col = baseColor(m, 0x33a659);
      m.geometry = refine(m.geometry, { iters: 2 });
      m.material = M.plantMaterial(col, { height: h, phase: i * 2.3 + k * 0.6, seaweed: true });
      m.material.userData.u.uPush.value = push;
    });
    P.seaweeds.push({ obj: s, push, vel: new THREE.Vector3(), height: h, radius: 0.45 });
  }

  // 魚
  const eyeMat = M.eyeMaterial();
  eyeMat.userData.u.uSide.value = -1;
  const KIND = { FishOrange: 0, FishBlue: 1, FishYellow: 2 };
  const COL = [0xff7a1a, 0x1f63e6, 0xffd21f];
  for (let i = 1; i <= 5; i++) {
    const f = get(`Fish_${i}`); if (!f) continue;
    const ms = meshesOf(f);
    const body = ms.find((m) => matName(m) !== 'Bubble') || ms[0];
    const eye = ms.find((m) => m !== body);
    const kind = KIND[matName(body)] ?? (i % 3);
    body.geometry = refine(body.geometry, { iters: 2, pre: fishPre(kind) });
    body.material = M.fishMaterial(new THREE.Color(COL[kind]), kind);
    if (eye) {
      eye.geometry = refine(eye.geometry, { iters: 1 });
      // 胴体の表面に少しうめる
      const bp = body.geometry.attributes.position;
      const ec = eye.geometry.boundingSphere.center;
      let zs = 0;
      for (let k = 0; k < bp.count; k++) {
        if (Math.abs(bp.getX(k) - ec.x) < 0.05 && Math.abs(bp.getY(k) - ec.y) < 0.05) zs = Math.max(zs, Math.abs(bp.getZ(k)));
      }
      if (zs > 0) eye.geometry.translate(0, 0, (Math.sign(ec.z) || -1) * (zs - 0.022) - ec.z);
      eye.material = eyeMat;
      const eye2 = eye.clone();
      eye2.scale.z = -1;
      eye2.name = `${f.name}_eye2`;
      eye.parent.add(eye2);
    }
    P.fish.push({ obj: f, body, kind, wag: body.material.userData.u });
  }

  // ウミガメ：まとめて動かせるよう入れ物に入れ、動くひれを足す
  const turtleMesh = get('Turtle');
  {
    const tRoot = new THREE.Group();
    tRoot.name = 'TurtleRoot';
    tRoot.position.copy(turtleMesh.position);
    const col = baseColor(meshesOf(turtleMesh)[0], 0x4da666);
    turtleMesh.parent.add(tRoot);
    tRoot.add(turtleMesh);
    turtleMesh.position.set(0, 0, 0);
    for (const m of meshesOf(turtleMesh)) {
      m.geometry = refine(m.geometry, { iters: 2 });
      m.material = M.turtleMaterial(col, false);
    }
    // 目（GLB の頭は球だけなので、両側につややかな目を足す）
    {
      const hb = new THREE.Box3();
      const hp = turtleMesh.geometry.attributes.position;
      const v = new THREE.Vector3();
      for (let k = 0; k < hp.count; k++) { v.fromBufferAttribute(hp, k); if (v.x > 0.5) hb.expandByPoint(v); }
      const hc = hb.getCenter(new THREE.Vector3()), hs = hb.getSize(new THREE.Vector3());
      const eyeM = new THREE.MeshPhysicalMaterial({ color: 0x0a0a08, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
      const eg = new THREE.SphereGeometry(0.042, 12, 8);
      for (const sd of [1, -1]) {
        const e = new THREE.Mesh(eg, eyeM);
        e.position.set(hc.x + hs.x * 0.22, hc.y + hs.y * 0.16, sd * hs.z * 0.36);
        e.scale.set(0.8, 1, 0.7);
        tRoot.add(e);
      }
    }
    const flipMat = M.turtleMaterial(col, true);
    const flippers = [];
    const defs = [
      { x: 0.3, z: 0.36, len: 0.62, w: 0.13, front: true }, { x: 0.3, z: -0.36, len: 0.62, w: 0.13, front: true },
      { x: -0.42, z: 0.3, len: 0.26, w: 0.1, front: false }, { x: -0.42, z: -0.3, len: 0.26, w: 0.1, front: false },
    ];
    for (const d of defs) {
      const pivot = new THREE.Group();
      pivot.position.set(d.x, -0.04, d.z);
      const fm = new THREE.Mesh(makeFlipperGeometry(d.len, d.w, 0.032), flipMat);
      if (d.z < 0) pivot.scale.z = -1;
      if (!d.front) fm.rotation.y = d.z > 0 ? -0.9 : -0.9;
      pivot.add(fm);
      tRoot.add(pivot);
      flippers.push({ pivot, front: d.front, side: Math.sign(d.z) });
    }
    tRoot.scale.setScalar(1.45);
    P.turtle = { obj: tRoot, mesh: turtleMesh, flippers };
  }

  for (let i = 1; i <= 2; i++) {
    const s = get(`Star_${i}`); if (!s) continue;
    for (const m of meshesOf(s)) {
      const col = baseColor(m, 0xffa64d);
      m.geometry = refine(m.geometry, { iters: 1 });
      m.material = M.starMaterial(col, i * 2.1);
    }
    P.stars.push({ obj: s, curl: meshesOf(s)[0].material.userData.u.uCurl });
  }

  const shellMat = M.shellMaterial(new THREE.Color(0xffe2d6));
  for (let i = 1; i <= 3; i++) {
    const s = get(`Shell_${i}`); if (!s) continue;
    for (const m of meshesOf(s)) {
      m.geometry = refine(m.geometry, {
        iters: 2,
        post: (pos) => {
          for (let k = 0; k < pos.length; k += 3) {
            const x = pos[k], y = pos[k + 1], z = pos[k + 2];
            if (y < 0.01) continue;
            const a = Math.atan2(z, x), r = Math.hypot(x, z);
            pos[k + 1] = y + 0.014 * Math.cos(a * 16) * Math.min(1, r / 0.2);
          }
        },
      });
      m.material = shellMat;
    }
    P.shells.push({ obj: s });
  }

  const bubMat = M.bubbleMaterial();
  P.bubbleMat = bubMat;
  for (let i = 1; i <= 6; i++) {
    const b = get(`Bubble_${i}`); if (!b) continue;
    for (const m of meshesOf(b)) {
      m.geometry = refine(m.geometry, { iters: 0 });
      m.material = bubMat;
      m.renderOrder = 10;
    }
    P.bubbles.push(b);
  }
  P.bubbleGeo = P.bubbles.length ? meshesOf(P.bubbles[0])[0].geometry : refine(new THREE.IcosahedronGeometry(0.14, 1), { iters: 0 });

  // 宝箱：金色のふたを奥のふちで開くように
  const chest = get('Chest');
  {
    const ms = meshesOf(chest);
    const lid = ms.find((m) => matName(m) === 'Gold') || ms[1];
    const box = ms.find((m) => m !== lid) || ms[0];
    box.material = M.woodMaterial(baseColor(box, 0x804d24));
    const gold = M.goldMaterial();
    lid.material = gold;
    lid.geometry.computeBoundingBox();
    const bb = lid.geometry.boundingBox;
    const pivot = new THREE.Group();
    pivot.position.set(0, bb.min.y, bb.min.z);
    lid.parent.add(pivot);
    pivot.add(lid);
    lid.position.set(0, -bb.min.y, -bb.min.z);
    // 中の金貨と真珠（ふたが開くと見える）
    const coinGeo = makeCoinGeometry();
    const inner = new THREE.Group();
    const top = bb.min.y + 0.012;
    const coinSpots = [[-0.28, -0.1], [-0.12, 0.08], [0.05, -0.05], [0.2, 0.1], [0.3, -0.12], [-0.02, 0.15], [0.12, -0.16]];
    coinSpots.forEach(([x, z], k) => {
      const c = new THREE.Mesh(coinGeo, gold);
      c.position.set(x, top + (k % 3) * 0.012, z);
      c.rotation.set((k % 2 ? 0.15 : -0.1), k, (k % 3 ? 0.1 : -0.12));
      inner.add(c);
    });
    const pearlMat = new THREE.MeshPhysicalMaterial({ color: 0xfff6ee, roughness: 0.18, clearcoat: 1, sheen: 1, sheenColor: new THREE.Color(0xffd6f0) });
    [[-0.2, 0.12], [0.33, 0.04]].forEach(([x, z]) => {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), pearlMat);
      p.position.set(x, top + 0.03, z);
      inner.add(p);
    });
    chest.add(inner);
    P.chest = { obj: chest, pivot, lid, inner, openTop: new THREE.Vector3(0, top + 0.05, (bb.min.z + bb.max.z) / 2) };
  }
  return P;
}

// 旅行客・スーツケース・カートと、歩く道すじ
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { makeRibNormal, makeBlobTex } from './textures.js';
import { SPEED, X0, Z_SPAWN, X_END } from './config.js';

function merge(arr) {
  const anyNon = arr.some((g) => !g.index);
  const list = anyNon ? arr.map((g) => (g.index ? g.toNonIndexed() : g)) : arr;
  return mergeGeometries(list);
}

const _c = new THREE.Color();
function paint(geo, color, fn) {
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  const p = geo.attributes.position, n = p.count;
  const a = new Float32Array(n * 3);
  _c.set(color);
  const c2 = new THREE.Color();
  for (let i = 0; i < n; i++) {
    let col = _c;
    if (fn) { const alt = fn(p.getX(i), p.getY(i), p.getZ(i)); if (alt) { c2.set(alt); col = c2; } }
    a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

export const peopleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 });
const partsMat = new THREE.MeshStandardMaterial({ color: '#2A2B2F', roughness: 0.55, metalness: 0.2 });
const metalMat = new THREE.MeshStandardMaterial({ color: '#B4BAC0', roughness: 0.3, metalness: 0.75 });
const ribNormal = makeRibNormal();
const blobMat = new THREE.MeshBasicMaterial({ map: makeBlobTex(), transparent: true, depthWrite: false, opacity: 0.85 });
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export function makeBlob(w, d) {
  const m = new THREE.Mesh(blobGeo, blobMat);
  m.scale.set(w, 1, d);
  m.position.y = 0.012;
  m.renderOrder = 2;
  return m;
}

// ---------- 人 ----------
export function makePerson(o) {
  const s = o.height / 1.65;
  const hs = o.kid ? 1.28 : 1.0;
  const root = new THREE.Group();
  const body = [];
  const hipY = 0.84 * s;
  // 腰
  body.push(paint(new THREE.CylinderGeometry(0.15 * s, 0.155 * s, 0.2 * s, 14).scale(1, 1, 0.72).translate(0, hipY + 0.04 * s, 0), o.skirt ? o.skirt : o.pants));
  // 胴
  const torsoY = hipY + 0.33 * s;
  body.push(paint(new THREE.CapsuleGeometry(0.152 * s, 0.3 * s, 6, 14).scale(1, 1, 0.66).translate(0, torsoY, 0), o.shirt));
  if (o.skirt) {
    body.push(paint(new THREE.CylinderGeometry(0.16 * s, 0.27 * s, 0.42 * s, 16, 1, true).translate(0, hipY - 0.12 * s, 0), o.skirt));
  }
  // 首・頭
  const headR = 0.112 * s * hs;
  const neckY = torsoY + 0.33 * s;
  body.push(paint(new THREE.CylinderGeometry(0.048 * s, 0.052 * s, 0.1 * s, 10).translate(0, neckY, 0), o.skin));
  const headY = neckY + 0.03 * s + headR;
  body.push(paint(new THREE.SphereGeometry(headR, 18, 14).scale(0.95, 1, 1).translate(0, headY, 0), o.skin));
  // 鼻
  body.push(paint(new THREE.SphereGeometry(headR * 0.16, 8, 6).translate(0, headY - headR * 0.1, headR * 0.95), o.skin));
  // 目
  for (const sx of [-1, 1]) {
    body.push(paint(new THREE.SphereGeometry(headR * 0.11, 8, 6).translate(sx * headR * 0.36, headY + headR * 0.08, headR * 0.88), '#2A211C'));
  }
  // 髪
  const hair = new THREE.SphereGeometry(headR * 1.07, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  hair.rotateX(-0.42);
  hair.translate(0, headY + headR * 0.02, -headR * 0.05);
  body.push(paint(hair, o.hair));
  if (o.hairStyle === 'long') {
    body.push(paint(new THREE.CapsuleGeometry(headR * 0.85, headR * 1.4, 4, 10).scale(1.05, 1, 0.55).translate(0, headY - headR * 1.0, -headR * 0.55), o.hair));
  } else if (o.hairStyle === 'bun') {
    body.push(paint(new THREE.SphereGeometry(headR * 0.45, 10, 8).translate(0, headY + headR * 0.75, -headR * 0.6), o.hair));
  }
  // 帽子
  if (o.hat === 'cap') {
    body.push(paint(new THREE.SphereGeometry(headR * 1.1, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.45).translate(0, headY + headR * 0.08, 0), o.hatColor));
    body.push(paint(new THREE.CylinderGeometry(headR * 1.0, headR * 1.0, headR * 0.09, 16, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.6).translate(0, headY + headR * 0.36, headR * 0.45), o.hatColor));
  } else if (o.hat === 'straw') {
    body.push(paint(new THREE.CylinderGeometry(headR * 2.1, headR * 2.2, headR * 0.08, 22).translate(0, headY + headR * 0.45, 0), '#E2C98C'));
    body.push(paint(new THREE.CylinderGeometry(headR * 0.95, headR * 1.08, headR * 0.75, 18).translate(0, headY + headR * 0.8, 0), '#E2C98C'));
    body.push(paint(new THREE.CylinderGeometry(headR * 1.09, headR * 1.09, headR * 0.18, 18).translate(0, headY + headR * 0.55, 0), o.hatColor || '#3D5A80'));
  }
  // リュック
  if (o.backpack) {
    body.push(paint(new RoundedBoxGeometry(0.28 * s, 0.36 * s, 0.14 * s, 2, 0.04 * s).translate(0, torsoY + 0.02 * s, -0.16 * s), o.backpack));
  }
  const bodyGeo = merge(body);
  for (const g of body) g.dispose();
  const bodyMesh = new THREE.Mesh(bodyGeo, peopleMat);
  root.add(bodyMesh);

  // 脚
  const legs = [];
  for (const sx of [-1, 1]) {
    const lg = new THREE.CapsuleGeometry(0.066 * s, 0.7 * s, 4, 10).translate(0, -0.42 * s, 0);
    const shorts = o.shorts || o.skirt;
    paint(lg, o.pants, shorts ? (x, y) => (y < -0.3 * s ? o.skin : null) : null);
    const shoe = paint(new RoundedBoxGeometry(0.1 * s, 0.075 * s, 0.25 * s, 1, 0.025 * s).translate(0, -0.8 * s, 0.045 * s), o.shoes);
    const geo = merge([lg, shoe]);
    lg.dispose(); shoe.dispose();
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.085 * s, hipY, 0);
    pivot.add(new THREE.Mesh(geo, peopleMat));
    root.add(pivot);
    legs.push(pivot);
  }
  // 腕（-x が右手側）
  const arms = [];
  for (const sx of [-1, 1]) {
    const ag = new THREE.CapsuleGeometry(0.045 * s, 0.5 * s, 4, 8).translate(0, -0.3 * s, 0);
    const sleeve = o.longSleeve ? -0.52 * s : -0.17 * s;
    paint(ag, o.skin, (x, y) => (y > sleeve ? o.shirt : null));
    const hand = paint(new THREE.SphereGeometry(0.05 * s, 8, 6).translate(0, -0.6 * s, 0), o.skin);
    const geo = merge([ag, hand]);
    ag.dispose(); hand.dispose();
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.2 * s, torsoY + 0.24 * s, 0);
    pivot.add(new THREE.Mesh(geo, peopleMat));
    root.add(pivot);
    arms.push(pivot);
  }
  // 旗（ガイドさん）
  let flag = null;
  if (o.flag) {
    const fg = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.85, 6).translate(0, 0.425, 0), metalMat);
    fg.add(pole);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(0.56, -0.17); shape.lineTo(0, -0.36); shape.closePath();
    const fgeo = new THREE.ShapeGeometry(shape);
    const fl = new THREE.Mesh(fgeo, new THREE.MeshStandardMaterial({ color: o.flag, roughness: 0.6, side: THREE.DoubleSide }));
    fl.position.y = 0.84;
    fg.add(fl);
    fg.userData.cloth = fl;
    fg.position.set(0, -0.6 * s, 0);
    fg.rotation.x = Math.PI; // 腕を上げるので逆向き
    arms[0].add(fg);
    flag = fg;
  }
  return { root, legs, arms, bodyMesh, s, flag, stride: 1.35 * s + 0.12 };
}

export function disposePerson(p) {
  p.root.traverse((o) => { if (o.isMesh && o.material === peopleMat) o.geometry.dispose(); });
}

// ---------- スーツケース ----------
export const SUITCASE = {
  L: { w: 0.52, h: 0.72, d: 0.3, timbre: 'marimba', gain: 0.17 },
  M: { w: 0.44, h: 0.6, d: 0.26, timbre: 'kalimba', gain: 0.15 },
  S: { w: 0.36, h: 0.48, d: 0.22, timbre: 'glock', gain: 0.12 },
  K: { w: 0.32, h: 0.38, d: 0.2, timbre: 'glock', gain: 0.11 },
};
const geoCache = {};
const shellMats = new Map();
function shellMat(color) {
  let m = shellMats.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.0, normalMap: ribNormal, normalScale: new THREE.Vector2(0.55, 0.55) });
    shellMats.set(color, m);
  }
  return m;
}
const WR = 0.034;
function suitcaseGeos(size) {
  if (geoCache[size]) return geoCache[size];
  const D = SUITCASE[size];
  const shell = new RoundedBoxGeometry(D.d, D.h, D.w, 3, 0.05);
  shell.translate(0, WR * 2 + 0.012 + D.h / 2, 0);
  const parts = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    parts.push(new THREE.CylinderGeometry(WR, WR, 0.03, 12).rotateZ(Math.PI / 2).translate(sx * (D.d / 2 - 0.045), WR, sz * (D.w / 2 - 0.05)));
    parts.push(new THREE.BoxGeometry(0.045, 0.035, 0.05).translate(sx * (D.d / 2 - 0.045), WR * 2 + 0.008, sz * (D.w / 2 - 0.05)));
  }
  // ファスナーの帯
  parts.push(new THREE.BoxGeometry(0.016, D.h - 0.02, D.w + 0.006).translate(0, WR * 2 + 0.012 + D.h / 2, 0));
  // 持ち手（伸ばしたハンドル）
  const topY = WR * 2 + 0.012 + D.h;
  const hl = 0.38 + D.h * 0.15;
  const handle = [];
  for (const sz of [-1, 1]) handle.push(new THREE.CylinderGeometry(0.009, 0.009, hl, 6).translate(0, hl / 2, sz * 0.09));
  handle.push(new THREE.BoxGeometry(0.035, 0.035, 0.26).translate(0, hl, 0));
  const hg = merge(handle);
  hg.rotateX(0.0);
  hg.rotateZ(0.0);
  // 進む向き(+z)へ傾ける
  hg.rotateX(0.42);
  hg.translate(0, topY, D.w * 0.18);
  parts.push(hg);
  parts.push(new THREE.BoxGeometry(0.04, 0.03, 0.14).translate(0, topY + 0.015, -D.w * 0.2));
  for (const p of parts) if (p.attributes.uv) p.deleteAttribute('uv');
  const pg = merge(parts);
  geoCache[size] = { shell, parts: pg, handleTop: new THREE.Vector3(0, topY + Math.cos(0.42) * hl, D.w * 0.18 + Math.sin(0.42) * hl) };
  return geoCache[size];
}

export function makeSuitcase(size, color) {
  const D = SUITCASE[size];
  const G = suitcaseGeos(size);
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  inner.add(new THREE.Mesh(G.shell, shellMat(color)));
  inner.add(new THREE.Mesh(G.parts, partsMat));
  return { group: g, inner, size, dims: D, front: D.w / 2 - 0.05, handleTop: G.handleTop };
}

// ---------- カート ----------
let cartGeo = null;
export function makeCart(colors) {
  if (!cartGeo) {
    const parts = [];
    parts.push(new THREE.BoxGeometry(0.6, 0.04, 0.95).translate(0, 0.2, 0));
    for (const sx of [-1, 1]) {
      parts.push(new THREE.BoxGeometry(0.03, 0.03, 0.95).translate(sx * 0.3, 0.24, 0));
      parts.push(new THREE.CylinderGeometry(0.018, 0.018, 0.86, 6).translate(sx * 0.27, 0.62, -0.47));
    }
    parts.push(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8).rotateZ(Math.PI / 2).translate(0, 1.04, -0.5));
    parts.push(new THREE.BoxGeometry(0.6, 0.42, 0.03).translate(0, 0.42, 0.46));
    for (const p of parts) if (p.attributes.uv) p.deleteAttribute('uv');
    const wheels = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      wheels.push(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 14).rotateZ(Math.PI / 2).translate(sx * 0.25, 0.075, sz * 0.38));
    }
    for (const p of wheels) if (p.attributes.uv) p.deleteAttribute('uv');
    cartGeo = { frame: merge(parts), wheels: merge(wheels) };
  }
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  inner.add(new THREE.Mesh(cartGeo.frame, metalMat));
  inner.add(new THREE.Mesh(cartGeo.wheels, partsMat));
  // 積んだスーツケース
  const big = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.28, 0.76, 2, 0.05), shellMat(colors[0]));
  big.position.set(0, 0.36, 0.02);
  inner.add(big);
  const small = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.22, 0.56, 2, 0.04), shellMat(colors[1]));
  small.position.set(0.02, 0.61, 0.05);
  small.rotation.y = 0.08;
  inner.add(small);
  return { group: g, inner, size: 'C', dims: { w: 0.95, d: 0.6, timbre: 'bass', gain: 0.2 }, front: 0.42, owned: [big.geometry, small.geometry] };
}

// ---------- 道すじ：到着口から出て、自分の列で右へ曲がる ----------
export class Path {
  constructor(lineX, laneZ, r = 0.7) {
    this.lx = lineX; this.lz = laneZ; this.r = r;
    this.LA = laneZ - r - Z_SPAWN;
    this.LB = Math.PI * r / 2;
    this.LC = X_END - lineX - r;
    this.total = this.LA + this.LB + this.LC;
  }
  // 横に歩く区間での x
  xAt(s) { return this.lx + this.r + (s - this.LA - this.LB); }
  // x になる s
  sAtX(x) { return x - this.lx - this.r + this.LA + this.LB; }
  at(s, out) {
    const { lx, lz, r, LA, LB } = this;
    if (s < LA) { out.x = lx; out.z = Z_SPAWN + s; out.hx = 0; out.hz = 1; }
    else if (s < LA + LB) {
      const phi = Math.PI - (s - LA) / r;
      out.x = lx + r + r * Math.cos(phi);
      out.z = lz - r + r * Math.sin(phi);
      out.hx = Math.sin(phi); out.hz = -Math.cos(phi);
    } else { out.x = this.xAt(s); out.z = lz; out.hx = 1; out.hz = 0; }
    return out;
  }
}

const tmpA = { x: 0, z: 0, hx: 0, hz: 1 };

// ---------- 旅行客 ----------
export class Traveler {
  // opts: person, roller (suitcase/cart or null), lane, lineX, laneZ, T (前輪が楽譜床の左端に来る拍の時刻) or W0
  constructor(scene, o) {
    this.scene = scene;
    this.p = o.person;
    this.roller = o.roller || null;
    this.lane = o.lane;
    this.path = o.path || new Path(o.lineX, o.laneZ);
    this.kind = o.kind || 'walk';
    this.gap = o.gap || 0;
    this.side = this.roller && this.kind !== 'cart' ? 0.16 : 0;
    this.W0 = o.W0;
    this.lastX = -Infinity;
    this.done = false;
    this.bump = 0;
    this.heading = 0;
    this.rHeading = 0;
    this.headingInit = false;
    scene.add(this.p.root);
    this.blob = makeBlob(0.62 * this.p.s, 0.5 * this.p.s);
    scene.add(this.blob);
    if (this.roller) {
      scene.add(this.roller.group);
      this.rblob = makeBlob((this.roller.dims.d || 0.3) + 0.3, this.roller.dims.w + 0.3);
      scene.add(this.rblob);
    }
  }

  sAt(W) { return (W - this.W0) * SPEED; }

  // 楽譜床の上の前輪の x（横区間の式をそのまま使う）
  frontX(W) {
    const s = this.sAt(W) + this.gap;
    return this.path.xAt(s) + this.roller.front;
  }

  update(W, dt) {
    const s = this.sAt(W);
    const P = this.p;
    const vis = s > -0.3;
    P.root.visible = vis; this.blob.visible = vis;
    if (this.roller) { this.roller.group.visible = vis || s + this.gap > -0.3; this.rblob.visible = this.roller.group.visible; }
    const a = this.path.at(s, tmpA);
    P.root.position.set(a.x, 0, a.z);
    const h = Math.atan2(a.hx, a.hz);
    if (!this.headingInit) { this.heading = h; this.rHeading = h; this.headingInit = true; }
    this.heading = lerpAngle(this.heading, h, 1 - Math.exp(-dt * 9));
    P.root.rotation.y = this.heading;
    // 歩くしぐさ
    const ph = (s / P.stride) * Math.PI * 2;
    const sw = Math.sin(ph);
    P.legs[0].rotation.x = sw * 0.42;
    P.legs[1].rotation.x = -sw * 0.42;
    P.root.position.y = Math.abs(Math.cos(ph)) * 0.022 * P.s;
    if (this.kind === 'cart') {
      P.arms[0].rotation.x = -0.95; P.arms[1].rotation.x = -0.95;
      P.arms[0].rotation.z = 0.12; P.arms[1].rotation.z = -0.12;
    } else if (this.kind === 'guide') {
      P.arms[0].rotation.x = -2.75 + Math.sin(W * 2.2) * 0.06;
      P.arms[0].rotation.z = 0.15;
      P.arms[1].rotation.x = sw * 0.35;
      if (P.flag) P.flag.userData.cloth.rotation.y = Math.sin(W * 5.5) * 0.35;
    } else {
      if (this.roller) {
        P.arms[0].rotation.x = 0.62; P.arms[0].rotation.z = -0.16;
      } else P.arms[0].rotation.x = sw * 0.35;
      P.arms[1].rotation.x = -sw * 0.35;
    }
    this.blob.position.set(a.x, 0.012, a.z);
    this.blob.rotation.y = this.heading;

    if (this.roller) {
      const sr = s + this.gap;
      const b = this.path.at(sr, tmpA);
      const hr = Math.atan2(b.hx, b.hz);
      if (!this.rInit) { this.rHeading = hr; this.rInit = true; }
      this.rHeading = lerpAngle(this.rHeading, hr, 1 - Math.exp(-dt * 7));
      // 右手側（手前）へ少しずらす
      const ox = -Math.cos(this.rHeading) * this.side;
      const oz = Math.sin(this.rHeading) * this.side;
      const R = this.roller;
      R.group.position.set(b.x + ox, 0, b.z + oz);
      R.group.rotation.y = this.rHeading;
      this.bump *= Math.exp(-dt * 16);
      R.inner.position.y = this.bump * 0.018;
      R.inner.rotation.x = this.bump * 0.03;
      this.rblob.position.set(R.group.position.x, 0.011, R.group.position.z);
      this.rblob.rotation.y = this.rHeading;
    }
    if (s > this.path.total + 1.5 && (!this.roller || s + this.gap > this.path.total + 1.5)) this.done = true;
  }

  dispose() {
    const sc = this.scene;
    sc.remove(this.p.root); sc.remove(this.blob);
    disposePerson(this.p);
    if (this.p.flag) this.p.flag.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== metalMat) o.material.dispose(); } });
    if (this.roller) {
      sc.remove(this.roller.group); sc.remove(this.rblob);
      if (this.roller.owned) for (const g of this.roller.owned) g.dispose();
    }
  }
}

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

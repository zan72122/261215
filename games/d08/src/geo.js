// ジオメトリ処理：GLBのローポリ形状をなめらかにするループ細分化、岩のでこぼこ、
// イワシ・ひれ・コインなど追加パーツの生成
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// 位置だけを取り出して頂点を溶接した配列を返す
export function weld(geom) {
  const g0 = new THREE.BufferGeometry();
  g0.setAttribute('position', geom.getAttribute('position').clone());
  if (geom.index) g0.setIndex(geom.index.clone());
  const g = mergeVertices(g0, 1e-4);
  g0.dispose();
  return { pos: Array.from(g.attributes.position.array), idx: Array.from(g.index.array) };
}

// 連結成分（例：魚の胴体と尾）ごとの頂点リスト
export function components(pos, idx) {
  const nv = pos.length / 3;
  const parent = new Int32Array(nv);
  for (let i = 0; i < nv; i++) parent[i] = i;
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let f = 0; f < idx.length; f += 3) {
    const a = find(idx[f]), b = find(idx[f + 1]), c = find(idx[f + 2]);
    parent[b] = a; parent[find(c)] = a;
  }
  const map = new Map();
  for (let i = 0; i < nv; i++) {
    const r = find(i);
    if (!map.has(r)) map.set(r, []);
    map.get(r).push(i);
  }
  return [...map.values()].map((verts) => {
    const c = new THREE.Vector3();
    for (const v of verts) c.x += pos[v * 3], c.y += pos[v * 3 + 1], c.z += pos[v * 3 + 2];
    c.multiplyScalar(1 / verts.length);
    return { verts, center: c };
  });
}

// ループ細分化 1 回分
function loopStep(pos, idx) {
  const nv = pos.length / 3, nf = idx.length / 3;
  const edgeMap = new Map();
  const eV0 = [], eV1 = [], eOpp = [];
  const faceEdges = new Int32Array(nf * 3);
  for (let f = 0; f < nf; f++) {
    const a = idx[f * 3], b = idx[f * 3 + 1], c = idx[f * 3 + 2];
    const tri = [a, b, c, b, c, a, c, a, b];
    for (let k = 0; k < 3; k++) {
      const u = tri[k * 3], v = tri[k * 3 + 1], o = tri[k * 3 + 2];
      const key = u < v ? u * nv + v : v * nv + u;
      let e = edgeMap.get(key);
      if (e === undefined) { e = eV0.length; edgeMap.set(key, e); eV0.push(u); eV1.push(v); eOpp.push([o]); }
      else eOpp[e].push(o);
      faceEdges[f * 3 + k] = e;
    }
  }
  const ne = eV0.length;
  const nbr = Array.from({ length: nv }, () => []);
  const bnd = Array.from({ length: nv }, () => []);
  for (let e = 0; e < ne; e++) {
    const u = eV0[e], v = eV1[e];
    nbr[u].push(v); nbr[v].push(u);
    if (eOpp[e].length !== 2) { bnd[u].push(v); bnd[v].push(u); }
  }
  const out = new Float32Array((nv + ne) * 3);
  for (let i = 0; i < nv; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (bnd[i].length === 2) {
      const b0 = bnd[i][0], b1 = bnd[i][1];
      out[i * 3] = 0.75 * x + 0.125 * (pos[b0 * 3] + pos[b1 * 3]);
      out[i * 3 + 1] = 0.75 * y + 0.125 * (pos[b0 * 3 + 1] + pos[b1 * 3 + 1]);
      out[i * 3 + 2] = 0.75 * z + 0.125 * (pos[b0 * 3 + 2] + pos[b1 * 3 + 2]);
    } else if (bnd[i].length > 2) {
      out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
    } else {
      const n = nbr[i].length;
      const beta = n === 3 ? 3 / 16 : 3 / (8 * n);
      let sx = 0, sy = 0, sz = 0;
      for (const j of nbr[i]) { sx += pos[j * 3]; sy += pos[j * 3 + 1]; sz += pos[j * 3 + 2]; }
      const w = 1 - n * beta;
      out[i * 3] = w * x + beta * sx;
      out[i * 3 + 1] = w * y + beta * sy;
      out[i * 3 + 2] = w * z + beta * sz;
    }
  }
  for (let e = 0; e < ne; e++) {
    const u = eV0[e], v = eV1[e], o = eOpp[e], k = (nv + e) * 3;
    for (let c = 0; c < 3; c++) {
      if (o.length === 2) out[k + c] = 0.375 * (pos[u * 3 + c] + pos[v * 3 + c]) + 0.125 * (pos[o[0] * 3 + c] + pos[o[1] * 3 + c]);
      else out[k + c] = 0.5 * (pos[u * 3 + c] + pos[v * 3 + c]);
    }
  }
  const nidx = new Array(nf * 12);
  for (let f = 0; f < nf; f++) {
    const a = idx[f * 3], b = idx[f * 3 + 1], c = idx[f * 3 + 2];
    const ab = nv + faceEdges[f * 3], bc = nv + faceEdges[f * 3 + 1], ca = nv + faceEdges[f * 3 + 2];
    const q = f * 12;
    nidx[q] = a; nidx[q + 1] = ab; nidx[q + 2] = ca;
    nidx[q + 3] = ab; nidx[q + 4] = b; nidx[q + 5] = bc;
    nidx[q + 6] = ca; nidx[q + 7] = bc; nidx[q + 8] = c;
    nidx[q + 9] = ab; nidx[q + 10] = bc; nidx[q + 11] = ca;
  }
  return { pos: Array.from(out), idx: nidx };
}

function bboxOf(pos) {
  const b = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.length; i += 3) b.expandByPoint(v.set(pos[i], pos[i + 1], pos[i + 2]));
  return b;
}

// geometry をなめらかにした新しい BufferGeometry を返す。
// pre(pos, idx) で細分化前に頂点を加工できる。restore=true なら元の外形サイズに戻す
export function refine(geom, { iters = 2, restore = true, pre = null, post = null } = {}) {
  let { pos, idx } = weld(geom);
  if (pre) pre(pos, idx);
  const before = bboxOf(pos);
  for (let i = 0; i < iters; i++) ({ pos, idx } = loopStep(pos, idx));
  if (restore && iters > 0) {
    const after = bboxOf(pos);
    const c0 = before.getCenter(new THREE.Vector3()), s0 = before.getSize(new THREE.Vector3());
    const c1 = after.getCenter(new THREE.Vector3()), s1 = after.getSize(new THREE.Vector3());
    const k = new THREE.Vector3(s1.x > 1e-6 ? s0.x / s1.x : 1, s1.y > 1e-6 ? s0.y / s1.y : 1, s1.z > 1e-6 ? s0.z / s1.z : 1);
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = c0.x + (pos[i] - c1.x) * k.x;
      pos[i + 1] = c0.y + (pos[i + 1] - c1.y) * k.y;
      pos[i + 2] = c0.z + (pos[i + 2] - c1.z) * k.z;
    }
  }
  if (post) post(pos, idx);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

// 3D バリューノイズ（岩のでこぼこ用）
function hash3(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  let r = 0;
  for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
    const wt = (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
    r += wt * hash3(xi + dx, yi + dy, zi + dz);
  }
  return r;
}

// 中心から外向きにノイズで押し出す（岩用）
export function bumpify(pos, amp, freq, seed = 0) {
  const c = bboxOf(pos).getCenter(new THREE.Vector3());
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    const dx = x - c.x, dy = y - c.y, dz = z - c.z;
    const l = Math.hypot(dx, dy, dz) || 1;
    const n = (noise3(x * freq + seed, y * freq, z * freq) - 0.5) * 1.0 + (noise3(x * freq * 2.7, y * freq * 2.7 + seed, z * freq * 2.7) - 0.5) * 0.45;
    const k = 1 + n * amp;
    pos[i] = c.x + dx * k; pos[i + 1] = c.y + dy * k; pos[i + 2] = c.z + dz * k;
  }
}

// イワシ：頭が +x、背が +y。頂点色で背の青と腹の銀
export function makeSardineGeometry() {
  const segL = 7, segR = 6;
  const pos = [], col = [], idx = [];
  const top = new THREE.Color(0x1f4a66), side = new THREE.Color(0xc9d6de), belly = new THREE.Color(0xf2f5f7);
  const ringStart = [];
  const x0 = 0.18, x1 = -0.12;
  for (let i = 0; i <= segL; i++) {
    const t = i / segL;
    const x = x0 + (x1 - x0) * t;
    const r = 0.012 + 0.04 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)), 0.75);
    ringStart.push(pos.length / 3);
    for (let j = 0; j < segR; j++) {
      const a = (j / segR) * Math.PI * 2;
      const y = Math.cos(a) * r, z = Math.sin(a) * r * 0.6;
      pos.push(x, y, z);
      const c = new THREE.Color();
      const yy = Math.cos(a);
      if (yy > 0.2) c.copy(side).lerp(top, Math.min(1, (yy - 0.2) / 0.6));
      else c.copy(side).lerp(belly, Math.min(1, (0.2 - yy) / 1.0));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < segL; i++) {
    for (let j = 0; j < segR; j++) {
      const a = ringStart[i] + j, b = ringStart[i] + ((j + 1) % segR);
      const c = ringStart[i + 1] + j, d = ringStart[i + 1] + ((j + 1) % segR);
      idx.push(a, c, b, b, c, d);
    }
  }
  const nose = pos.length / 3; pos.push(x0 + 0.03, 0, 0); col.push(side.r, side.g, side.b);
  for (let j = 0; j < segR; j++) idx.push(nose, ringStart[0] + j, ringStart[0] + ((j + 1) % segR));
  const tailC = pos.length / 3; pos.push(x1 - 0.005, 0, 0); col.push(side.r, side.g, side.b);
  for (let j = 0; j < segR; j++) idx.push(tailC, ringStart[segL] + ((j + 1) % segR), ringStart[segL] + j);
  // 尾びれ（V字の二枚）
  const fb = pos.length / 3;
  pos.push(x1 - 0.005, 0.01, 0, x1 - 0.1, 0.065, 0, x1 - 0.075, 0, 0, x1 - 0.005, -0.01, 0, x1 - 0.1, -0.065, 0);
  for (let k = 0; k < 5; k++) col.push(0.55, 0.62, 0.68);
  idx.push(fb, fb + 1, fb + 2, fb + 3, fb + 2, fb + 4);
  // 背びれ
  const db = pos.length / 3;
  pos.push(0.04, 0.045, 0, -0.02, 0.085, 0, -0.04, 0.04, 0);
  for (let k = 0; k < 3; k++) col.push(top.r, top.g, top.b);
  idx.push(db, db + 1, db + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ウミガメのひれ：根元が原点、+z 方向にのび、先がうしろ(-x)へ反る
export function makeFlipperGeometry(len, width, thick) {
  const g = new THREE.SphereGeometry(1, 12, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = (z + 1) / 2; // 0..1 根元→先
    const taper = 1 - t * 0.55;
    x = x * width * taper; y = y * thick * (1 - t * 0.5); z = t * len;
    x -= t * t * len * 0.45;
    p.setXYZ(i, x, y, z);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

export function makeCoinGeometry() {
  const g = new THREE.CylinderGeometry(0.07, 0.07, 0.014, 14, 1);
  g.deleteAttribute('uv');
  return g;
}

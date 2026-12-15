// 到着ロビーの建物：床・ガラスの壁・到着口・観葉植物・日だまり
import * as THREE from 'three';
import { X0, Z0, COLS, ROWS, TILE, WALL_Z, GATE_X, GATE_W, GATE_H } from './config.js';
import { makeFloorTex, makeWallTex, makeSignTex, makeFrondTex, makeSunTex, makeSeaPanelTex } from './textures.js';

export function buildLobby(scene) {
  // 床
  const ft = makeFloorTex();
  const FW = 40, FD = 24;
  ft.map.repeat.set(FW, FD); ft.normalMap.repeat.set(FW, FD);
  const floorMat = new THREE.MeshStandardMaterial({
    map: ft.map, normalMap: ft.normalMap, normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.32, metalness: 0,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW, FD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -5.0 + FD / 2);
  scene.add(floor);

  // 楽譜床のふち（濃い御影石）
  const borderMat = new THREE.MeshStandardMaterial({ color: '#56534E', roughness: 0.22, metalness: 0 });
  const bw = 0.14;
  const gw = COLS * TILE, gd = ROWS * TILE;
  const strips = [
    [gw + bw * 2, bw, 0, Z0 - bw / 2],
    [gw + bw * 2, bw, 0, Z0 + gd + bw / 2],
    [bw, gd, X0 - bw / 2, 0],
    [bw, gd, X0 + gw + bw / 2, 0],
  ];
  for (const [w, d, x, z] of strips) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), borderMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.0025, z);
    scene.add(m);
  }

  // 奥の壁（左：到着口のある壁、右：ガラス）
  const wallTex = makeWallTex();
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.8 });
  const glassStart = -3.5;
  const gL = GATE_X - GATE_W / 2, gR = GATE_X + GATE_W / 2;
  const WH = 7, WT = 0.3;
  const wallBox = (x0, x1, y0, y1) => {
    const w = x1 - x0, h = y1 - y0;
    const geo = new THREE.BoxGeometry(w, h, WT);
    const tex = wallTex.clone();
    tex.repeat.set(w / 1.2, h / 1.2);
    tex.needsUpdate = true;
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, WALL_Z - WT / 2);
    scene.add(m);
    return m;
  };
  wallBox(-16, gL, 0, WH);
  wallBox(gR, glassStart, 0, WH);
  wallBox(gL, gR, GATE_H, WH);
  // 柱
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#E9E4DA', roughness: 0.6 });
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.6, WH, 0.6), pillarMat);
  pillar.position.set(glassStart + 0.05, WH / 2, WALL_Z + 0.05);
  scene.add(pillar);
  // 巾木
  const skirtMat = new THREE.MeshStandardMaterial({ color: '#8C857A', roughness: 0.5 });
  const sk1 = new THREE.Mesh(new THREE.BoxGeometry(gL + 16, 0.12, 0.04), skirtMat);
  sk1.position.set((-16 + gL) / 2, 0.06, WALL_Z + 0.02); scene.add(sk1);
  const sk2 = new THREE.Mesh(new THREE.BoxGeometry(glassStart - gR, 0.12, 0.04), skirtMat);
  sk2.position.set((gR + glassStart) / 2, 0.06, WALL_Z + 0.02); scene.add(sk2);

  // 壁ぎわの影
  {
    const c = document.createElement('canvas'); c.width = 4; c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(60,45,30,0.35)'); gr.addColorStop(1, 'rgba(60,45,30,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
    const t = new THREE.CanvasTexture(c);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(32, 0.7), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0, 0.004, WALL_Z + 0.35);
    scene.add(sh);
  }

  // 到着口の奥の通路
  const corMat = new THREE.MeshStandardMaterial({ color: '#D8D3C8', roughness: 0.7 });
  const corFloorMat = new THREE.MeshStandardMaterial({ color: '#C9C2B4', roughness: 0.5 });
  const cd = 6.5;
  const cf = new THREE.Mesh(new THREE.PlaneGeometry(GATE_W + 1.2, cd), corFloorMat);
  cf.rotation.x = -Math.PI / 2; cf.position.set(GATE_X, 0.001, WALL_Z - cd / 2);
  scene.add(cf);
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(cd, GATE_H + 0.5), corMat);
    w.rotation.y = sx * -Math.PI / 2;
    w.position.set(GATE_X + sx * (GATE_W / 2 + 0.6), (GATE_H + 0.5) / 2, WALL_Z - cd / 2);
    scene.add(w);
  }
  const cb = new THREE.Mesh(new THREE.PlaneGeometry(GATE_W + 1.2, GATE_H + 0.5), corMat);
  cb.position.set(GATE_X, (GATE_H + 0.5) / 2, WALL_Z - cd);
  scene.add(cb);
  const cc = new THREE.Mesh(new THREE.PlaneGeometry(GATE_W + 1.2, cd), new THREE.MeshStandardMaterial({ color: '#F4F1EA', emissive: '#FFF6E0', emissiveIntensity: 0.25 }));
  cc.rotation.x = Math.PI / 2; cc.position.set(GATE_X, GATE_H + 0.3, WALL_Z - cd / 2);
  scene.add(cc);

  // ステンレスの枠
  const steel = new THREE.MeshStandardMaterial({ color: '#C8CCD0', roughness: 0.25, metalness: 0.85 });
  const fr = (w, h, x, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), steel);
    m.position.set(x, y, WALL_Z + 0.03);
    scene.add(m);
  };
  fr(GATE_W + 0.24, 0.12, GATE_X, GATE_H + 0.06);
  fr(0.12, GATE_H + 0.12, gL - 0.06, (GATE_H + 0.12) / 2);
  fr(0.12, GATE_H + 0.12, gR + 0.06, (GATE_H + 0.12) / 2);

  // 自動ドア（くもりガラス）
  const doorGlass = new THREE.MeshStandardMaterial({ color: '#D9E6EA', roughness: 0.2, metalness: 0, transparent: true, opacity: 0.72 });
  const doors = [];
  for (const sx of [-1, 1]) {
    const g = new THREE.Group();
    const pw = GATE_W / 2 + 0.04;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(pw, GATE_H - 0.02, 0.03), doorGlass);
    glass.position.y = (GATE_H - 0.02) / 2;
    g.add(glass);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.05, GATE_H - 0.02, 0.05), steel);
    edge.position.set(-sx * (pw / 2), (GATE_H - 0.02) / 2, 0);
    g.add(edge);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.06, 0.05), steel);
    bar.position.set(0, 0.03, 0); g.add(bar);
    g.position.set(GATE_X + sx * (GATE_W / 4), 0, WALL_Z - 0.14);
    g.userData.sx = sx;
    scene.add(g);
    doors.push(g);
  }
  // 案内板（ピクトグラム）
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.6), new THREE.MeshStandardMaterial({ map: makeSignTex(), roughness: 0.4, emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0 }));
  sign.position.set(GATE_X, GATE_H + 0.55, WALL_Z + 0.02);
  scene.add(sign);

  // 壁の写真パネル（海）
  {
    const pw = 5.2, ph = 0.78;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.12, ph + 0.12, 0.05), steel);
    const px = GATE_X + 0.1, py = GATE_H + 1.32;
    frame.position.set(px, py, WALL_Z + 0.03);
    scene.add(frame);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: makeSeaPanelTex(), roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.0 }));
    panel.material.emissiveMap = panel.material.map;
    panel.material.emissiveIntensity = 0.35;
    panel.position.set(px, py, WALL_Z + 0.06);
    scene.add(panel);
  }

  // ガラスの壁：方立て・無目・ガラス
  const alu = new THREE.MeshStandardMaterial({ color: '#B9BEC3', roughness: 0.35, metalness: 0.7 });
  const panes = [];
  const paneW = 1.6;
  for (let i = 0; ; i++) {
    const x = glassStart + 0.3 + i * paneW;
    if (x > 18) break;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, WH, 0.14), alu);
    m.position.set(x, WH / 2, WALL_Z - 0.05);
    scene.add(m);
    panes.push([x + 0.04, x + paneW - 0.04]);
  }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(22, 0.22, 0.2), alu);
  sill.position.set(glassStart + 11, 0.11, WALL_Z - 0.05);
  scene.add(sill);
  const transom = new THREE.Mesh(new THREE.BoxGeometry(22, 0.1, 0.16), alu);
  transom.position.set(glassStart + 11, 2.95, WALL_Z - 0.05);
  scene.add(transom);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(22, WH), new THREE.MeshBasicMaterial({ color: '#E8F6FF', transparent: true, opacity: 0.10, depthWrite: false }));
  glass.position.set(glassStart + 11, WH / 2, WALL_Z - 0.04);
  scene.add(glass);

  // 観葉植物
  const frond = makeFrondTex();
  const leafMat = new THREE.MeshStandardMaterial({ map: frond, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.7 });
  const potMat = new THREE.MeshStandardMaterial({ color: '#F2EFE9', roughness: 0.35 });
  const plant = (x, z, s) => {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.62, 20), potMat);
    pot.position.y = 0.31; g.add(pot);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16), new THREE.MeshStandardMaterial({ color: '#5B4532', roughness: 1 }));
    soil.rotation.x = -Math.PI / 2; soil.position.y = 0.6; g.add(soil);
    const leafGeo = new THREE.PlaneGeometry(0.7, 1.4, 1, 4);
    // 葉を外へしならせる
    const p = leafGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + 0.7;
      p.setZ(i, (y * y) * 0.22);
    }
    leafGeo.translate(0, 0.7, 0);
    leafGeo.computeVertexNormals();
    for (let k = 0; k < 9; k++) {
      const l = new THREE.Mesh(leafGeo, leafMat);
      l.position.y = 0.58;
      l.rotation.order = 'YXZ';
      l.rotation.y = (k / 9) * Math.PI * 2 + 0.3;
      l.rotation.x = 0.25 + (k % 3) * 0.16;
      l.scale.setScalar(0.85 + (k % 4) * 0.12);
      g.add(l);
    }
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    scene.add(g);
    return g;
  };
  plant(-3.05, WALL_Z + 0.75, 1.1);
  plant(GATE_X - GATE_W / 2 - 1.0, WALL_Z + 0.7, 1.0);

  // 日だまり（窓から差しこむ光）
  const sunTex = makeSunTex();
  const sunGeo = new THREE.BufferGeometry();
  const np = panes.length;
  const pos = new Float32Array(np * 4 * 3), uv = new Float32Array(np * 4 * 2), idx = [];
  for (let i = 0; i < np; i++) {
    uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
    const b = i * 4;
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  sunGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sunGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  sunGeo.setIndex(idx);
  const sunMat = new THREE.MeshBasicMaterial({ map: sunTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.2, color: '#FFE9C4' });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.position.y = 0.006;
  sunMesh.frustumCulled = false;
  scene.add(sunMesh);

  function setSun(kx, kz) {
    // kx, kz: 高さ1mあたりの床の上での光のずれ
    const y0 = 0.24, y1 = 2.9;
    for (let i = 0; i < np; i++) {
      const [a, b] = panes[i];
      const q = [
        [a + kx * y0, WALL_Z + kz * y0],
        [b + kx * y0, WALL_Z + kz * y0],
        [b + kx * y1, WALL_Z + kz * y1],
        [a + kx * y1, WALL_Z + kz * y1],
      ];
      for (let k = 0; k < 4; k++) {
        pos[(i * 4 + k) * 3] = q[k][0];
        pos[(i * 4 + k) * 3 + 1] = 0;
        pos[(i * 4 + k) * 3 + 2] = q[k][1];
      }
    }
    sunGeo.attributes.position.needsUpdate = true;
  }
  setSun(0.3, 0.8);

  let doorOpen = 0;
  function update(dt, wantOpen) {
    const target = wantOpen ? 1 : 0;
    const sp = wantOpen ? 2.6 : 1.4;
    doorOpen += Math.sign(target - doorOpen) * Math.min(Math.abs(target - doorOpen), sp * dt);
    const e = doorOpen * doorOpen * (3 - 2 * doorOpen);
    for (const d of doors) {
      d.position.x = GATE_X + d.userData.sx * (GATE_W / 4 + e * (GATE_W / 2 - 0.05));
    }
  }

  return { update, setSun, sunMat, floorMat };
}

// 楽譜の床：タイル・裏返し・溝の光・さそいの輪
import * as THREE from 'three';
import { X0, Z0, COLS, ROWS, TILE, NSTATES, TILE_COLORS, colX, laneZ } from './config.js';
import { makeTileFace, makeGlowTex, makeRingTex } from './textures.js';

const TS = 0.972; // タイルの大きさ（目地の分だけ小さい）
const FLIP_DUR = 0.52;

export function buildFloor(scene) {
  const faces = [];
  const faceMats = [];
  for (let s = 0; s < NSTATES; s++) {
    const f = makeTileFace(s);
    faces.push(f);
    faceMats.push(new THREE.MeshStandardMaterial({
      map: f.map, normalMap: f.normalMap, normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: s === 0 ? 0.16 : 0.34, metalness: 0,
    }));
  }
  const tileGeo = new THREE.PlaneGeometry(TS, TS);
  tileGeo.rotateX(-Math.PI / 2);

  const tiles = [];
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const mat = new THREE.MeshStandardMaterial({
        roughness: 0.3, metalness: 0,
        normalScale: new THREE.Vector2(0.8, 0.8),
        emissive: new THREE.Color('#000000'), emissiveIntensity: 1,
      });
      const mesh = new THREE.Mesh(tileGeo, mat);
      mesh.position.set(colX(c), 0.003, laneZ(r));
      if ((r * 7 + c * 3) % 2) mesh.rotation.y = Math.PI; // 模様のくり返しを目立たせない
      scene.add(mesh);
      const t = { r, c, state: 0, mesh, mat, pulse: 0, flip: null };
      row.push(t);
    }
    tiles.push(row);
  }
  const glowColors = TILE_COLORS.map((k) => new THREE.Color(k.glow));

  function applyFace(t) {
    const f = faces[t.state];
    t.mat.map = f.map;
    t.mat.normalMap = f.normalMap;
    t.mat.emissiveMap = f.emissiveMap;
    t.mat.roughness = t.state === 0 ? 0.16 : 0.34;
    t.mat.needsUpdate = true;
  }

  function setAll(states) {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const t = tiles[r][c];
      t.state = states[r][c] | 0;
      applyFace(t);
    }
  }

  // 裏返し用の箱（使い回し）
  const sideMat = new THREE.MeshStandardMaterial({ color: '#CFC6B6', roughness: 0.5 });
  const boxGeo = new THREE.BoxGeometry(TS, 0.05, TS);
  const holeMat = new THREE.MeshStandardMaterial({ color: '#8E877B', roughness: 0.9 });
  const holeGeo = new THREE.PlaneGeometry(TS, TS); holeGeo.rotateX(-Math.PI / 2);
  const pool = [];
  function getFlipper() {
    let f = pool.find((p) => !p.busy);
    if (!f) {
      const box = new THREE.Mesh(boxGeo, [sideMat, sideMat, faceMats[0], faceMats[0], sideMat, sideMat]);
      const hole = new THREE.Mesh(holeGeo, holeMat);
      scene.add(box); scene.add(hole);
      f = { box, hole, busy: false };
      pool.push(f);
    }
    f.busy = true;
    f.box.visible = true; f.hole.visible = true;
    return f;
  }

  // ひっくり返す。戻り値：新しい状態
  function flip(t, newState) {
    if (newState === undefined) newState = (t.state + 1) % NSTATES;
    const old = t.flip ? t.flip.to : t.state;
    if (t.flip) {
      // 途中ならそのまま次の面へ
      t.flip.to = newState;
      t.flip.box.material[3] = faceMats[newState];
      t.state = newState;
      return newState;
    }
    const f = getFlipper();
    f.box.material[2] = faceMats[old];
    f.box.material[3] = faceMats[newState];
    f.box.position.set(colX(t.c), 0.03, laneZ(t.r));
    f.box.rotation.set(0, 0, 0);
    f.hole.position.set(colX(t.c), 0.0015, laneZ(t.r));
    t.mesh.visible = false;
    t.flip = { f, box: f.box, t: 0, to: newState };
    t.state = newState;
    return newState;
  }

  // 溝の光（細い光の線、ゆっくり消える）
  const MAXG = 240;
  const glowMat = new THREE.MeshBasicMaterial({ map: makeGlowTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const glowGeo = new THREE.PlaneGeometry(0.16, 0.62); glowGeo.rotateX(-Math.PI / 2);
  const glows = new THREE.InstancedMesh(glowGeo, glowMat, MAXG);
  glows.frustumCulled = false;
  glows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const glowData = [];
  const _m = new THREE.Matrix4(), _c = new THREE.Color();
  for (let i = 0; i < MAXG; i++) {
    glowData.push({ life: 0, x: 0, z: 0, color: new THREE.Color() });
    _m.makeScale(0, 0, 0);
    glows.setMatrixAt(i, _m);
    glows.setColorAt(i, _c.setRGB(0, 0, 0));
  }
  scene.add(glows);
  let gi = 0;
  function glowAt(x, z, state, strength = 1) {
    const g = glowData[gi];
    gi = (gi + 1) % MAXG;
    g.life = 1; g.x = x; g.z = z; g.s = strength;
    g.color.copy(glowColors[state]);
  }

  function pulse(r, c, s = 1) {
    const t = tiles[r][c];
    t.pulse = Math.min(1.6, t.pulse + s);
  }

  // さそいの輪
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: makeRingTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  ring.position.y = 0.012;
  ring.visible = false;
  scene.add(ring);
  let ringT = 0, ringTile = null;
  function showHint(r, c) { ringTile = [r, c]; ring.visible = true; ringT = 0; ring.position.x = colX(c); ring.position.z = laneZ(r); }
  function hideHint() { ringTile = null; ring.visible = false; }

  function update(dt) {
    // 裏返し
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const t = tiles[r][c];
      if (t.flip) {
        const F = t.flip;
        F.t += dt / FLIP_DUR;
        const p = Math.min(1, F.t);
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        F.box.rotation.x = -Math.PI * e;
        F.box.position.y = 0.03 + Math.sin(Math.PI * p) * 0.62;
        if (p >= 1) {
          F.box.visible = false; F.f.hole.visible = false; F.f.busy = false;
          t.flip = null;
          applyFace(t);
          t.mesh.visible = true;
          t.pulse = 1.2;
          t.landed = 0.25;
        }
      }
      if (t.landed > 0) {
        t.landed = Math.max(0, t.landed - dt);
        const k = t.landed / 0.25;
        t.mesh.position.y = 0.003 + Math.sin(k * Math.PI) * 0.015;
      }
      if (t.pulse > 0.001) {
        t.pulse *= Math.exp(-dt * 5.5);
        t.mat.emissive.copy(glowColors[t.state]).multiplyScalar(t.pulse * (t.state === 0 ? 0.12 : 0.7));
      } else if (t.pulse !== 0) {
        t.pulse = 0;
        t.mat.emissive.setRGB(0, 0, 0);
      }
    }
    // 光
    for (let i = 0; i < MAXG; i++) {
      const g = glowData[i];
      if (g.life <= 0) continue;
      g.life -= dt / 1.3;
      if (g.life <= 0) {
        _m.makeScale(0, 0, 0);
        glows.setMatrixAt(i, _m);
        continue;
      }
      const a = g.life * g.life * g.s;
      _m.makeScale(1 + (1 - g.life) * 0.6, 1, 1);
      _m.setPosition(g.x, 0.009, g.z);
      glows.setMatrixAt(i, _m);
      glows.setColorAt(i, _c.copy(g.color).multiplyScalar(a * 1.7));
    }
    glows.instanceMatrix.needsUpdate = true;
    if (glows.instanceColor) glows.instanceColor.needsUpdate = true;
    // さそいの輪
    if (ring.visible) {
      ringT += dt;
      const p = (ringT % 1.6) / 1.6;
      ring.scale.setScalar(0.75 + p * 0.5);
      ring.material.opacity = Math.sin(p * Math.PI) * 0.9;
    }
  }

  // 床の上の点 → タイル（少し外れても一番近いタイル）
  function tileAt(x, z, slack = 0.9) {
    if (x < X0 - slack || x > X0 + COLS * TILE + slack) return null;
    if (z < Z0 - slack || z > Z0 + ROWS * TILE + slack) return null;
    const c = Math.min(COLS - 1, Math.max(0, Math.floor((x - X0) / TILE)));
    const r = Math.min(ROWS - 1, Math.max(0, Math.floor((z - Z0) / TILE)));
    return tiles[r][c];
  }

  function states() { return tiles.map((row) => row.map((t) => t.state)); }

  // 最初に一度だけ描いてシェーダーを用意しておく（あとでカクつかないように）
  function warmObjects() {
    const f = getFlipper();
    f.box.material[2] = faceMats[1]; f.box.material[3] = faceMats[3];
    f.box.position.set(0, -5, -40); f.hole.position.set(0, -5, -40);
    ring.visible = true;
    return () => { f.box.visible = false; f.hole.visible = false; f.busy = false; ring.visible = !!ringTile; };
  }

  return { tiles, flip, setAll, update, glowAt, pulse, tileAt, states, showHint, hideHint, warmObjects, get hint() { return ringTile; } };
}

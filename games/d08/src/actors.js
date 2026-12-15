// 生き物と小物のふるまい
import * as THREE from 'three';
import { clamp, damp, dampAngle, angDiff, rnd, rr } from './util.js';
import { makeSardineGeometry } from './geo.js';
import { sardineMaterial } from './mats.js';

const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
export const TANK = { x: 6.2, yMin: 0.35, yMax: 4.8, zMin: -6.0, zMax: 7.0 };

function clampTank(p, yMin = TANK.yMin) {
  p.x = clamp(p.x, -TANK.x, TANK.x);
  p.y = clamp(p.y, yMin, TANK.yMax);
  p.z = clamp(p.z, TANK.zMin, TANK.zMax);
}
const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;

// 輪の上の位置と速度
export function ringPoint(ring, th, r, h, outP, outV) {
  const c = Math.cos(th), s = Math.sin(th);
  outP.copy(ring.C).addScaledVector(ring.e1, c * r).addScaledVector(ring.e2, s * r).addScaledVector(ring.n, h);
  if (outV) outV.copy(ring.e1).multiplyScalar(-s * r * ring.omega).addScaledVector(ring.e2, c * r * ring.omega);
}

// ---------------------------------------------------------------
// GLB の魚（タップされると寄ってきて、こちらを見る）
// ---------------------------------------------------------------
export class Fish {
  constructor(W, rec, i) {
    this.W = W; this.i = i;
    this.obj = rec.obj; this.u = rec.wag; this.kind = rec.kind;
    this.obj.rotation.order = 'YZX';
    this.p = this.obj.position.clone();
    this.v = new THREE.Vector3(rr(-0.4, 0.4), 0, rr(-0.3, 0.3));
    this.size = this.obj.scale.x;
    this.yaw = Math.atan2(-this.v.z, this.v.x); this.pitch = 0; this.roll = 0;
    this.wagPh = rnd() * 6;
    this.state = 'wander';
    this.target = new THREE.Vector3();
    this.ringVel = new THREE.Vector3();
    this.timer = 0;
    this.cruise = rr(0.6, 0.85);
    this.slot = null;
    this.spin = 0;
    this.followT = -9;
    this.newWander();
  }
  get busy() { return this.state === 'come' || this.state === 'look' || this.state === 'peck' || this.state === 'follow'; }
  newWander() {
    this.target.set(rr(-5, 5), rr(0.9, 3.8), rr(-4.5, 2.6));
    this.timer = rr(5, 9);
    // ときどき砂をつつきに行く
    if (rnd() < 0.12 && !this.W.show.active) this.peckAt(V1.set(rr(-4, 4), 0, rr(-3, 3)), false);
  }
  comeTo(pt) {
    if (this.state === 'look' && this.target.distanceTo(pt) < 1.2) { this.happy(); return; }
    this.state = 'come'; this.target.copy(pt); this.timer = 7;
  }
  happy() { this.spin = 1; this.timer = Math.max(this.timer, 2.5); this.mouth(3); this.W.sound.fishCome(); }
  peckAt(pt, loud = true) {
    this.state = 'peck'; this.peckPt = pt.clone(); this.target.set(pt.x, 0.42 + 0.2 * this.size, pt.z);
    this.timer = 8; this.pecked = false; this.loud = loud;
  }
  follow(pt, t) {
    this.state = 'follow';
    this.followT = t;
    const a = t * 1.3 + this.i * 1.2566;
    const r = 0.35 + this.i * 0.12;
    this.target.set(pt.x + Math.cos(a) * r, pt.y + Math.sin(a * 0.7) * 0.2 + (this.i - 2) * 0.08, pt.z + Math.sin(a) * r * 0.6);
  }
  mouth(n) {
    const W = this.W;
    V1.set(0.5, 0, 0).applyQuaternion(this.obj.quaternion).multiplyScalar(this.size).add(this.p);
    for (let k = 0; k < n; k++) W.bubbles.spawn(V1.x + rr(-0.03, 0.03), V1.y + k * 0.06, V1.z, rr(0.025, 0.05), { vy: 0.2 });
  }
  update(dt, t) {
    const W = this.W;
    let speed = this.cruise, agility = 2.0, face = null, ring = false;
    this.timer -= dt;
    if (this.state === 'wander' && W.show.active && this.slot) this.state = 'ring';
    if (this.state === 'ring' && !W.show.active) { this.state = 'wander'; this.newWander(); }
    switch (this.state) {
      case 'wander':
        if (this.p.distanceTo(this.target) < 0.6 || this.timer < 0) this.newWander();
        break;
      case 'come':
        speed = 2.4; agility = 3.4;
        if (this.p.distanceTo(this.target) < 0.35 || this.timer < 0) {
          this.state = 'look'; this.timer = 3.4; this.mouth(3);
          W.sound.bubble(0.12, 1.3);
        }
        break;
      case 'look':
        speed = 0.15; agility = 3; face = 'cam';
        if (this.timer < 0) { this.state = 'wander'; this.newWander(); }
        break;
      case 'peck': {
        speed = 1.5; agility = 3;
        const d = this.p.distanceTo(this.target);
        if (!this.pecked && d < 0.35) {
          this.pecked = true; this.timer = 1.5;
          W.puffs.emit(this.peckPt.x, 0.02, this.peckPt.z, 14, 0.7);
          W.trace.dent(this.peckPt.x, this.peckPt.z, 0.24, 0.8);
          if (this.loud) W.sound.puff(0.1);
        }
        if (this.pecked) { speed = 0.05; face = 'down'; }
        if (this.timer < 0) { this.state = 'wander'; this.newWander(); }
        break;
      }
      case 'follow':
        speed = 2.8; agility = 4.5;
        if (t - this.followT > 0.25) { this.state = 'wander'; this.newWander(); this.target.y = Math.max(this.target.y, this.p.y); }
        break;
      case 'ring': {
        ring = true;
        const R = W.show.ring;
        const th = this.slot.th + R.omega * (t - R.t0);
        ringPoint(R, th, R.R - 0.75, this.slot.h, this.target, this.ringVel);
        break;
      }
    }
    // かじ取り
    const to = V1.subVectors(this.target, this.p);
    const d = to.length();
    const desired = V2;
    if (ring) {
      desired.copy(to).multiplyScalar(2.0).add(this.ringVel);
      const l = desired.length(); if (l > 4.2) desired.multiplyScalar(4.2 / l);
      agility = 3.0;
    } else {
      const sp = speed * Math.min(1, d / 0.9);
      if (d > 1e-4) desired.copy(to).multiplyScalar(sp / d); else desired.set(0, 0, 0);
    }
    // ぶつからないように少しはなれる
    for (const o of W.fish) {
      if (o === this) continue;
      V3.subVectors(this.p, o.p);
      const l = V3.length();
      if (l < 0.75 && l > 1e-3) desired.addScaledVector(V3, ((0.75 - l) / l) * 1.6);
    }
    this.v.lerp(desired, 1 - Math.exp(-agility * dt));
    this.p.addScaledVector(this.v, dt);
    clampTank(this.p, 0.3 + 0.2 * this.size);

    // 向き
    const spd = this.v.length();
    let yawT = this.yaw, pitchT = 0;
    if (face === 'cam') {
      const c = W.camera.position;
      // ななめ前からこちらをのぞき、ときどき反対側に向きなおる
      const side = Math.sin(t * 0.55 + this.i * 2.0) > 0 ? 1 : -1;
      yawT = Math.atan2(-(c.z - this.p.z), c.x - this.p.x) + side * 0.75 + Math.sin(t * 1.7 + this.i) * 0.2;
      pitchT = 0.05;
    } else if (spd > 0.06) {
      yawT = Math.atan2(-this.v.z, this.v.x);
      pitchT = clamp(Math.atan2(this.v.y, Math.hypot(this.v.x, this.v.z)), -0.6, 0.6);
    }
    if (face === 'down') pitchT = -0.75;
    if (this.spin > 0) { this.spin = Math.max(0, this.spin - dt * 0.9); yawT += (1 - this.spin) * Math.PI * 2; }
    const prev = this.yaw;
    this.yaw = dampAngle(this.yaw, yawT, this.spin > 0 ? 9 : face ? 5 : 4, dt);
    const yawRate = angDiff(prev, this.yaw) / Math.max(dt, 1e-4);
    this.pitch = damp(this.pitch, pitchT, 4, dt);
    this.roll = damp(this.roll, clamp(-yawRate * 0.16, -0.5, 0.5), 3, dt);
    const effort = spd + (face === 'cam' ? 1.6 : 0) + Math.min(2, Math.abs(yawRate) * 0.3);
    this.wagPh += dt * (5 + effort * 5);
    this.u.uWagPh.value = this.wagPh;
    this.u.uWag.value = 0.08 + Math.min(0.13, effort * 0.05);
    this.obj.position.copy(this.p);
    if (face === 'cam') this.obj.position.y += Math.sin(t * 3 + this.i) * 0.03;
    this.obj.rotation.set(this.roll, this.yaw + Math.sin(this.wagPh) * 0.05, this.pitch);
  }
}

// ---------------------------------------------------------------
// イワシの群れ（ふだんは奥をゆったり、ショーでは大きな輪）
// ---------------------------------------------------------------
export class School {
  constructor(W, n = 96) {
    this.W = W; this.n = n;
    const geo = makeSardineGeometry();
    const ph = new Float32Array(n);
    for (let i = 0; i < n; i++) ph[i] = rnd() * 6.283;
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 1));
    this.mesh = new THREE.InstancedMesh(geo, sardineMaterial(), n);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.name = 'SardineSchool';
    W.scene.add(this.mesh);
    this.p = []; this.v = []; this.off = []; this.s = []; this.slot = []; this.dir = [];
    const L = this.leader(0, new THREE.Vector3());
    for (let i = 0; i < n; i++) {
      const o = new THREE.Vector3(gauss() * 1.5, gauss() * 0.55, gauss() * 0.9);
      this.off.push(o);
      this.p.push(L.clone().add(o));
      this.v.push(new THREE.Vector3(0.6, 0, 0));
      this.dir.push(new THREE.Vector3(1, 0, 0));
      this.s.push(rr(0.85, 1.15));
      this.slot.push({ th: 0, dr: 0, dh: 0 });
    }
    this.mode = 'roam';
    this.L = new THREE.Vector3(); this.L2 = new THREE.Vector3();
    this.hx = new THREE.Vector3(); this.hy = new THREE.Vector3(); this.hz = new THREE.Vector3();
    this.m = new THREE.Matrix4();
  }
  leader(t, out) {
    return out.set(Math.sin(t * 0.09) * 4.0 + Math.sin(t * 0.23) * 0.8, 2.7 + Math.sin(t * 0.17) * 0.6, -5.3 + Math.sin(t * 0.13 + 1) * 0.9);
  }
  startRing(ring) {
    this.mode = 'ring';
    const list = [];
    for (let i = 0; i < this.n; i++) {
      V1.subVectors(this.p[i], ring.C);
      list.push([Math.atan2(V1.dot(ring.e2), V1.dot(ring.e1)), i]);
    }
    list.sort((a, b) => a[0] - b[0]);
    const base = list[0][0];
    list.forEach(([, i], rank) => {
      const sl = this.slot[i];
      sl.th = base + (rank / this.n) * Math.PI * 2 + rr(-0.03, 0.03);
      sl.dr = gauss() * 0.4;
      sl.dh = gauss() * 0.3;
    });
  }
  endRing() { this.mode = 'roam'; }
  update(dt, t) {
    const W = this.W;
    this.leader(t, this.L); this.leader(t + 0.5, this.L2);
    const ff = V3.subVectors(this.L2, this.L).multiplyScalar(2);
    this.hx.copy(ff).normalize();
    this.hz.crossVectors(this.hx, UP).normalize();
    this.hy.crossVectors(this.hz, this.hx);
    const ring = this.mode === 'ring' ? W.show.ring : null;
    const tgt = V1, vel = V2;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i], v = this.v[i], o = this.off[i];
      let gain, maxS, agi;
      if (ring) {
        const sl = this.slot[i];
        ringPoint(ring, sl.th + ring.omega * (t - ring.t0), ring.R + sl.dr, sl.dh, tgt, vel);
        gain = 2.0; maxS = 4.6; agi = 3.2;
      } else {
        const w = Math.sin(t * 0.7 + i) * 0.15;
        tgt.copy(this.L).addScaledVector(this.hx, o.x).addScaledVector(this.hy, o.y + w).addScaledVector(this.hz, o.z);
        vel.copy(ff);
        gain = 0.9; maxS = 2.4; agi = 1.6;
      }
      tgt.sub(p).multiplyScalar(gain).add(vel);
      const l = tgt.length(); if (l > maxS) tgt.multiplyScalar(maxS / l);
      v.lerp(tgt, 1 - Math.exp(-agi * dt));
      p.addScaledVector(v, dt);
      // 姿勢：進む向きに頭、背を上に
      const dir = this.dir[i];
      if (v.lengthSq() > 0.004) dir.lerp(V3.copy(v).normalize(), 1 - Math.exp(-8 * dt)).normalize();
      const X = dir;
      const Z = V3.crossVectors(X, UP);
      if (Z.lengthSq() < 1e-4) Z.set(0, 0, 1);
      Z.normalize();
      const Yx = Z.y * X.z - Z.z * X.y, Yy = Z.z * X.x - Z.x * X.z, Yz = Z.x * X.y - Z.y * X.x;
      const s = this.s[i];
      this.m.set(
        X.x * s, Yx * s, Z.x * s, p.x,
        X.y * s, Yy * s, Z.y * s, p.y,
        X.z * s, Yz * s, Z.z * s, p.z,
        0, 0, 0, 1,
      );
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------
// ウミガメ（ゆっくり大回り、ときどき砂の上でひと休み）
// ---------------------------------------------------------------
export class Turtle {
  constructor(W, rec) {
    this.W = W;
    this.obj = rec.obj; this.flippers = rec.flippers;
    this.obj.rotation.order = 'YZX';
    this.p = this.obj.position.clone();
    this.restY = 0.36;
    this.p.y = this.restY;
    this.v = new THREE.Vector3();
    this.yaw = 0.6; this.pitch = 0; this.roll = 0;
    this.flapPh = 0; this.act = 0.1;
    this.phi = Math.atan2((this.p.z + 0.9) / 2.5, this.p.x / 3.7);
    this.state = 'rest'; this.timer = 5; this.landed = true;
    this.nextRest = 75;
    this.target = new THREE.Vector3().copy(this.p);
    this.restPt = new THREE.Vector3();
  }
  pathPoint(phi, out) { return out.set(Math.cos(phi) * 3.7, 1.55 + Math.sin(phi * 2) * 0.45, Math.sin(phi) * 2.5 - 0.9); }
  greet(pt) {
    if (this.state === 'greet') { this.timer = Math.max(this.timer, 3); this.wave = 1.2; return; }
    this.state = 'greet'; this.target.copy(pt); this.timer = 9; this.hold = false; this.wave = 0;
  }
  goRest() {
    this.state = 'goRest';
    this.pathPoint(this.phi + 0.8, this.restPt);
    this.restPt.y = this.restY;
    this.restPt.x *= 0.8; this.restPt.z = clamp(this.restPt.z, -3.5, 2.0);
    this.target.copy(this.restPt);
  }
  update(dt, t) {
    const W = this.W;
    let speed = 0.45, face = null, act = 1;
    this.timer -= dt;
    switch (this.state) {
      case 'rest':
        speed = 0; act = 0.12;
        if (this.timer < 0) { this.state = 'cruise'; this.phi = Math.atan2((this.p.z + 0.9) / 2.5, this.p.x / 3.7); this.landed = false; W.puffs.emit(this.p.x, 0.02, this.p.z, 22, 0.8); }
        break;
      case 'cruise':
        this.phi += dt * 0.105;
        this.pathPoint(this.phi + 0.35, this.target);
        if (W.show.active) this.state = 'ring';
        else if (t > this.nextRest && !W.show.soon(t, 14)) this.goRest();
        break;
      case 'goRest':
        speed = 0.4;
        if (this.p.distanceTo(this.target) < 0.12) {
          this.state = 'rest'; this.timer = 8; this.landed = true; this.nextRest = t + 55;
          W.puffs.emit(this.p.x, 0.02, this.p.z, 30, 1.0);
          W.trace.dent(this.p.x, this.p.z, 0.75, 0.9);
          W.sound.puff(0.08);
        }
        break;
      case 'greet':
        speed = 1.0;
        if (!this.hold && this.p.distanceTo(this.target) < 0.4) { this.hold = true; this.timer = 4; this.wave = 1; }
        if (this.hold) { speed = 0.05; face = 'cam'; act = 1.8; }
        if (this.timer < 0) { this.state = W.show.active ? 'ring' : 'cruise'; this.phi = Math.atan2((this.p.z + 0.9) / 2.5, this.p.x / 3.7); }
        break;
      case 'ring': {
        const R = W.show.ring;
        if (!W.show.active) { this.state = 'cruise'; this.phi = Math.atan2((this.p.z + 0.9) / 2.5, this.p.x / 3.7); break; }
        const a = t * 0.25;
        this.target.copy(R.C).addScaledVector(R.n, -0.35).add(V1.set(Math.cos(a) * 0.7, 0, Math.sin(a) * 0.5));
        speed = 0.55;
        break;
      }
    }
    const to = V1.subVectors(this.target, this.p);
    const d = to.length();
    const sp = speed * Math.min(1, d / 1.2);
    if (d > 1e-4) V2.copy(to).multiplyScalar(sp / d); else V2.set(0, 0, 0);
    this.v.lerp(V2, 1 - Math.exp(-1.2 * dt));
    this.p.addScaledVector(this.v, dt);
    clampTank(this.p, this.restY);

    const spd = this.v.length();
    let yawT = this.yaw, pitchT = 0;
    if (face === 'cam') {
      const c = W.camera.position;
      yawT = Math.atan2(-(c.z - this.p.z), c.x - this.p.x) + Math.sin(t * 0.9) * 0.3;
    } else if (spd > 0.05) {
      yawT = Math.atan2(-this.v.z, this.v.x);
      pitchT = clamp(Math.atan2(this.v.y, Math.hypot(this.v.x, this.v.z)), -0.45, 0.45);
    }
    const prev = this.yaw;
    this.yaw = dampAngle(this.yaw, yawT, 1.5, dt);
    const yawRate = angDiff(prev, this.yaw) / Math.max(dt, 1e-4);
    this.pitch = damp(this.pitch, pitchT, 2, dt);
    this.roll = damp(this.roll, clamp(-yawRate * 0.5, -0.35, 0.35), 2, dt);
    this.act = damp(this.act, act * (0.35 + Math.min(1, spd * 1.6)), 2, dt);
    this.flapPh += dt * (1.3 + this.act * 1.6 + (this.wave > 0 ? 3 : 0));
    if (this.wave > 0) this.wave -= dt * 0.25;
    const bob = this.landed ? 0 : Math.sin(this.flapPh) * 0.04 * this.act;
    this.obj.position.set(this.p.x, this.p.y + bob, this.p.z);
    this.obj.rotation.set(this.roll, this.yaw, this.pitch + (this.landed ? 0 : Math.cos(this.flapPh) * 0.03 * this.act));
    for (const f of this.flippers) {
      const s = f.side;
      if (f.front) {
        const amp = 0.15 + 0.5 * Math.min(1.4, this.act);
        const flap = Math.sin(this.flapPh) * amp + (this.landed ? 0.15 : 0);
        const sweep = Math.cos(this.flapPh) * 0.4 * Math.min(1, this.act);
        f.pivot.rotation.set(-s * flap, s * (sweep - 0.25), 0);
      } else {
        const r = Math.sin(this.flapPh * 1.0 + 1.2) * 0.25 * Math.min(1, this.act + 0.2);
        f.pivot.rotation.set(-s * r, 0, 0);
      }
    }
  }
}

// ---------------------------------------------------------------
// 宝箱（ふたがパカッと開いて泡がぽこぽこ）
// ---------------------------------------------------------------
export class Chest {
  constructor(W, rec) {
    this.W = W; this.rec = rec;
    this.ang = 0; this.vel = 0;
    this.state = 'closed'; this.timer = 0; this.emitT = 0;
    this.nextAuto = 12;
    this.top = new THREE.Vector3();
  }
  open() {
    if (this.state !== 'closed') return false;
    this.state = 'open'; this.timer = 2.8; this.burst = 1.5;
    this.W.sound.chest();
    return true;
  }
  update(dt, t) {
    const W = this.W;
    if (this.state === 'closed' && t > this.nextAuto) {
      if (!W.show.active && !W.show.soon(t, 5)) { this.open(); this.nextAuto = t + rr(24, 30); }
      else this.nextAuto = t + 6;
    }
    const target = this.state === 'open' ? 1.15 : 0;
    const acc = (target - this.ang) * 32 - this.vel * 6.5;
    this.vel += acc * dt;
    this.ang += this.vel * dt;
    if (this.ang < 0) { if (this.vel < -1.2) { this.thud(); } this.ang = 0; this.vel = 0; }
    this.rec.pivot.rotation.x = -this.ang;
    if (this.state === 'open') {
      this.timer -= dt; this.burst -= dt; this.emitT -= dt;
      if (this.burst > 0 && this.ang > 0.3 && this.emitT < 0) {
        this.emitT = 0.07;
        this.top.copy(this.rec.openTop).add(V1.set(rr(-0.3, 0.3), 0, rr(-0.12, 0.12)));
        this.rec.obj.localToWorld(this.top);
        const big = rnd() < 0.3;
        W.bubbles.spawn(this.top.x, this.top.y, this.top.z, big ? rr(0.08, 0.12) : rr(0.035, 0.07), { vy: 0.6, wantHero: big, loud: true });
      }
      if (this.timer < 0) this.state = 'closing';
    } else if (this.state === 'closing' && this.ang <= 0.001) this.state = 'closed';
  }
  thud() {
    const p = this.rec.obj.position;
    this.W.puffs.emit(p.x, 0.02, p.z, 10, 0.5);
  }
}

// ---------------------------------------------------------------
// ヒトデ（ゆっくり歩いて砂にすじを残す。タップで腕を持ち上げる）
// ---------------------------------------------------------------
export class Star {
  constructor(W, rec, i) {
    this.W = W; this.obj = rec.obj; this.curl = rec.curl;
    this.dir = rr(0, Math.PI * 2); this.i = i;
    this.last = this.obj.position.clone();
    this.c = 0; this.hopV = 0; this.y = 0;
  }
  tap() {
    this.c = 1; this.hopV = 0.9;
    this.W.sound.star();
    const p = this.obj.position;
    this.W.puffs.emit(p.x, 0.02, p.z, 10, 0.5);
  }
  update(dt, t) {
    const W = this.W, p = this.obj.position;
    this.dir += Math.sin(t * 0.13 + this.i * 3) * 0.12 * dt;
    // 水槽の中ほどにとどまる
    const r = Math.hypot(p.x, p.z + 0.5);
    if (r > 5.0 || p.z > 3.8) this.dir = dampAngle(this.dir, Math.atan2(-(-0.5 - p.z), -p.x), 0.6, dt);
    const sp = 0.03;
    p.x += Math.cos(this.dir) * sp * dt;
    p.z -= Math.sin(this.dir) * sp * dt;
    this.obj.rotation.y = dampAngle(this.obj.rotation.y, this.dir, 0.5, dt);
    if (p.distanceTo(this.last) > 0.06) {
      W.trace.trail(this.last.x, this.last.z, p.x, p.z, 0.14, 0.5);
      this.last.copy(p);
    }
    this.c = Math.max(0, this.c - dt * 0.45);
    this.curl.value = this.c * this.c * (3 - 2 * this.c) * 0.9;
    this.hopV -= dt * 4; this.y = Math.max(0, this.y + this.hopV * dt);
    if (this.y === 0) this.hopV = Math.max(0, this.hopV);
    p.y = this.y;
  }
}

// ---------------------------------------------------------------
// 貝（タップでぴょん、着地で砂けむりとくぼみ）
// ---------------------------------------------------------------
export class Shell {
  constructor(W, rec, i) { this.W = W; this.obj = rec.obj; this.i = i; this.hopV = 0; this.y = 0; this.spinV = 0; this.air = false; }
  tap() {
    if (this.air) return;
    this.hopV = 1.6; this.air = true; this.spinV = rr(-4, 4);
    this.W.sound.shell();
    const p = this.obj.position;
    for (let k = 0; k < 4; k++) this.W.bubbles.spawn(p.x + rr(-0.1, 0.1), 0.1 + k * 0.08, p.z + rr(-0.1, 0.1), rr(0.03, 0.06), { vy: 0.4 });
    this.W.puffs.emit(p.x, 0.02, p.z, 14, 0.6);
  }
  update(dt) {
    if (!this.air) return;
    const p = this.obj.position;
    this.hopV -= dt * 4.5;
    this.y += this.hopV * dt;
    this.obj.rotation.y += this.spinV * dt;
    this.obj.rotation.z = Math.sin(this.y * 8) * 0.25;
    if (this.y <= 0) {
      this.y = 0; this.air = false; this.obj.rotation.z = 0;
      this.W.puffs.emit(p.x, 0.02, p.z, 16, 0.6);
      this.W.trace.dent(p.x, p.z, 0.36, 0.9);
    }
    p.y = this.y;
  }
}

// ---------------------------------------------------------------
// サンゴと海藻：近くを通ると押されて傾き、ばねのようにゆっくり戻る
// ---------------------------------------------------------------
export class Plants {
  constructor(W, corals, seaweeds) {
    this.list = [
      ...corals.map((c) => ({ ...c, k: 16, c: 4.5, soft: 0.4, height: 1.0 })),
      ...seaweeds.map((s) => ({ ...s, k: 5, c: 1.6, soft: 1.0 })),
    ];
  }
  impulse(pt, dir, strength, radius = 1.3) {
    for (const pl of this.list) {
      const b = pl.obj.position;
      const d = Math.hypot(pt.x - b.x, pt.z - b.z);
      if (d > radius || pt.y > pl.height + 0.6) continue;
      const k = (1 - d / radius) * strength * pl.soft;
      pl.vel.x += dir.x * k; pl.vel.z += dir.z * k;
    }
  }
  update(dt) {
    for (const pl of this.list) {
      const ax = -pl.push.x * pl.k - pl.vel.x * pl.c;
      const az = -pl.push.z * pl.k - pl.vel.z * pl.c;
      pl.vel.x += ax * dt; pl.vel.z += az * dt;
      pl.push.x += pl.vel.x * dt; pl.push.z += pl.vel.z * dt;
      const l = Math.hypot(pl.push.x, pl.push.z);
      if (l > 0.7) { pl.push.x *= 0.7 / l; pl.push.z *= 0.7 / l; }
    }
  }
}

// ---------------------------------------------------------------
// 大きな変化：みんなで一斉に大きな輪をつくって泳ぐ
// ---------------------------------------------------------------
export class RingShow {
  constructor(W) {
    this.W = W;
    this.first = 30; this.period = 80; this.dur = 24;
    this.next = this.first;
    this.active = false;
    const tilt = 0.5;
    this.ring = {
      C: new THREE.Vector3(0, 2.6, 0.2), R: 3.5, omega: (Math.PI * 2) / 10, t0: 0,
      e1: new THREE.Vector3(1, 0, 0),
      e2: new THREE.Vector3(0, -Math.sin(tilt), Math.cos(tilt)),
      n: new THREE.Vector3(0, Math.cos(tilt), Math.sin(tilt)),
    };
  }
  soon(t, within) { return !this.active && this.next - t < within && this.next - t > -1; }
  update(t) {
    if (!this.active && t >= this.next) this.start(t);
    if (this.active && t >= this.end) this.stop(t);
  }
  start(t) {
    const W = this.W;
    this.active = true;
    this.end = t + this.dur;
    this.next += this.period;
    this.ring.t0 = t;
    W.school.startRing(this.ring);
    W.fish.forEach((f, i) => { f.slot = { th: (i / W.fish.length) * Math.PI * 2, h: (i % 2 ? 0.25 : -0.25) }; });
    W.sound.ring();
    if (W.onRing) W.onRing(true);
  }
  stop() {
    const W = this.W;
    this.active = false;
    W.school.endRing();
    W.fish.forEach((f) => { f.slot = null; });
    if (W.onRing) W.onRing(false);
  }
}

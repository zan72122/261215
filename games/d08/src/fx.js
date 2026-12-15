// 粒と液体の表現：砂のへこみ・すじ（ゆっくり元に戻る）、舞い上がって沈む砂けむり、
// 浮かびながら大きくなり水面ではじけて波紋を残す泡
import * as THREE from 'three';
import { U, SURFACE_Y, addSurfaceRipple } from './env.js';
import { rnd, rr } from './util.js';

// ---------- 砂の痕跡（512px の高さマップ。128=平ら、暗い=へこみ、明るい=盛り上がり） ----------
export class SandTrace {
  constructor() {
    this.size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = this.size;
    this.canvas = c;
    this.ctx = c.getContext('2d');
    this.ctx.fillStyle = 'rgb(128,128,128)';
    this.ctx.fillRect(0, 0, this.size, this.size);
    const t = new THREE.CanvasTexture(c);
    t.flipY = false;
    t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    this.tex = t;
    U.uTrace.value = t;
    this.dirty = true;
    this.fadeT = 0;
    this.upT = 0;
  }
  px(x, z) {
    const r = U.uTraceRect.value;
    return [((x - r.x) / r.z) * this.size, ((z - r.y) / r.w) * this.size];
  }
  scale(r) { return (r / U.uTraceRect.value.z) * this.size; }

  // くぼみ（まわりが少し盛り上がる）
  dent(x, z, r, depth = 1) {
    const [px, py] = this.px(x, z);
    const R = this.scale(r);
    const ctx = this.ctx;
    let g = ctx.createRadialGradient(px, py, R * 0.55, px, py, R * 1.45);
    g.addColorStop(0, 'rgba(176,176,176,0)');
    g.addColorStop(0.45, `rgba(176,176,176,${0.55 * depth})`);
    g.addColorStop(1, 'rgba(176,176,176,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px, py, R * 1.45, 0, Math.PI * 2); ctx.fill();
    g = ctx.createRadialGradient(px, py, 0, px, py, R);
    g.addColorStop(0, `rgba(40,40,40,${0.9 * depth})`);
    g.addColorStop(0.65, `rgba(48,48,48,${0.8 * depth})`);
    g.addColorStop(1, 'rgba(96,96,96,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px, py, R, 0, Math.PI * 2); ctx.fill();
    this.dirty = true;
  }

  // すじ（指やヒトデの通り道）
  trail(x0, z0, x1, z1, w, depth = 1) {
    const [a, b] = this.px(x0, z0), [c, d] = this.px(x1, z1);
    const W = this.scale(w);
    const ctx = this.ctx;
    ctx.lineCap = 'round';
    // 溝の左右に盛り上がり（溝そのものには重ねない）
    const len = Math.hypot(c - a, d - b) || 1;
    const nx = (-(d - b) / len) * W * 0.95, ny = ((c - a) / len) * W * 0.95;
    ctx.strokeStyle = `rgba(178,178,178,${0.35 * depth})`;
    ctx.lineWidth = W * 0.7;
    ctx.beginPath();
    ctx.moveTo(a + nx, b + ny); ctx.lineTo(c + nx, d + ny);
    ctx.moveTo(a - nx, b - ny); ctx.lineTo(c - nx, d - ny);
    ctx.stroke();
    ctx.strokeStyle = `rgba(44,44,44,${0.8 * depth})`;
    ctx.lineWidth = W;
    ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
    this.dirty = true;
  }

  update(dt) {
    this.fadeT += dt;
    if (this.fadeT > 0.8) {
      // 少しずつ平らに戻す（約1分でほぼ消える）
      this.fadeT = 0;
      this.ctx.fillStyle = 'rgba(128,128,128,0.07)';
      this.ctx.fillRect(0, 0, this.size, this.size);
      this.dirty = true;
    }
    this.upT += dt;
    if (this.dirty && this.upT > 0.05) {
      this.tex.needsUpdate = true;
      this.dirty = false;
      this.upT = 0;
    }
  }
}

// ---------- 砂けむり（粒＋うすいもや） ----------
export class SandPuffs {
  constructor(scene, n = 260) {
    this.n = n;
    this.p = new Float32Array(n * 3);
    this.v = new Float32Array(n * 3);
    this.age = new Float32Array(n).fill(99);
    this.life = new Float32Array(n).fill(1);
    this.size = new Float32Array(n);
    this.alpha = new Float32Array(n);
    this.kind = new Uint8Array(n);
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage);
    this.aAlpha = new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aPos);
    g.setAttribute('aAlpha', this.aAlpha);
    g.setAttribute('aSize', this.aSize);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 400 }, uColor: { value: new THREE.Color(0xc9b088) } },
      vertexShader: `
        attribute float aAlpha; attribute float aSize; uniform float uScale; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; vA = aAlpha; }`,
      fragmentShader: `
        uniform vec3 uColor; varying float vA;
        void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, r) * vA; if (a < 0.004) discard; gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    scene.add(this.points);
    this.cursor = 0;
  }
  setScale(px) { this.mat.uniforms.uScale.value = px; }
  emit(x, y, z, count = 24, power = 1) {
    for (let k = 0; k < count; k++) {
      const i = this.cursor; this.cursor = (this.cursor + 1) % this.n;
      const haze = k % 3 === 0;
      const a = rnd() * Math.PI * 2, s = rr(0.15, 0.6) * power;
      this.p[i * 3] = x + Math.cos(a) * rr(0, 0.12);
      this.p[i * 3 + 1] = y + rr(0, 0.06);
      this.p[i * 3 + 2] = z + Math.sin(a) * rr(0, 0.12);
      this.v[i * 3] = Math.cos(a) * s;
      this.v[i * 3 + 1] = rr(0.5, 1.2) * power * (haze ? 0.7 : 1);
      this.v[i * 3 + 2] = Math.sin(a) * s;
      this.age[i] = 0;
      this.life[i] = haze ? rr(3.0, 4.5) : rr(1.8, 3.2);
      this.kind[i] = haze ? 1 : 0;
      this.size[i] = haze ? rr(0.3, 0.55) * power : rr(0.05, 0.1);
    }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.age[i] > this.life[i]) { this.alpha[i] = 0; continue; }
      this.age[i] += dt;
      const haze = this.kind[i] === 1;
      const drag = Math.exp(-(haze ? 1.6 : 2.4) * dt);
      this.v[i * 3] *= drag; this.v[i * 3 + 2] *= drag;
      this.v[i * 3 + 1] = this.v[i * 3 + 1] * drag - (haze ? 0.08 : 0.45) * dt;
      this.p[i * 3] += this.v[i * 3] * dt;
      this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt;
      this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      if (this.p[i * 3 + 1] < 0.015) { this.p[i * 3 + 1] = 0.015; this.v[i * 3] *= 0.5; this.v[i * 3 + 2] *= 0.5; this.v[i * 3 + 1] = 0; }
      const t = this.age[i] / this.life[i];
      const fadeIn = Math.min(1, this.age[i] * 10);
      this.alpha[i] = fadeIn * (1 - t) * (haze ? 0.26 : 0.9);
      if (haze) this.size[i] += dt * 0.12;
    }
    this.aPos.needsUpdate = true;
    this.aAlpha.needsUpdate = true;
    this.aSize.needsUpdate = true;
  }
}

// ---------- 泡 ----------
const BUB_R = 0.14; // GLB の泡の半径
export class Bubbles {
  constructor(scene, geo, mat, heroes) {
    this.max = 110;
    this.inst = new THREE.InstancedMesh(geo, mat, this.max);
    this.inst.frustumCulled = false;
    this.inst.renderOrder = 10;
    this.inst.count = 0;
    this.inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.inst);
    this.list = [];
    this.heroes = heroes.map((m) => ({ mesh: m, busy: false }));
    this.m4 = new THREE.Matrix4();
    this.onPop = null;
    // GLB の泡は置かれた場所からそのまま浮かび始める
    for (const h of this.heroes) {
      const p = h.mesh.position;
      this.spawn(p.x, p.y, p.z, BUB_R, { hero: h });
    }
  }
  spawn(x, y, z, r, opts = {}) {
    let hero = opts.hero || null;
    if (!hero && opts.wantHero) {
      hero = this.heroes.find((h) => !h.busy) || null;
    }
    if (!hero && this.list.filter((b) => !b.hero).length >= this.max) return null;
    if (hero) { hero.busy = true; hero.mesh.visible = true; }
    const b = {
      x, y, z, r0: r, r, vy: opts.vy ?? 0.25, vx: opts.vx ?? 0, vz: opts.vz ?? 0,
      ph: rnd() * 6.28, amp: rr(0.08, 0.22) * (0.5 + r * 6), w: rr(4, 8), hero, age: 0, loud: !!opts.loud,
    };
    this.list.push(b);
    return b;
  }
  update(dt, t) {
    const out = [];
    let n = 0;
    for (const b of this.list) {
      b.age += dt;
      const terminal = 0.42 + b.r * 5.2;
      b.vy += (terminal - b.vy) * Math.min(1, dt * 2.2);
      b.vx *= Math.exp(-2.5 * dt); b.vz *= Math.exp(-2.5 * dt);
      b.y += b.vy * dt;
      b.x += (b.vx + Math.cos(t * b.w + b.ph) * b.amp) * dt;
      b.z += (b.vz + Math.sin(t * b.w * 0.8 + b.ph) * b.amp * 0.6) * dt;
      // 浅くなるほど少しずつふくらむ
      b.r = b.r0 * (1 + 0.32 * Math.max(0, b.y) / SURFACE_Y);
      if (b.y >= SURFACE_Y - b.r * 0.4) {
        // 大きい泡ほどはっきりした波紋。小さい泡はときどき小さく
        if (b.r > 0.08 || rnd() < 0.25) addSurfaceRipple(b.x, b.z, Math.min(0.9, 0.12 + b.r * 4.5));
        if (this.onPop) this.onPop(b);
        if (b.hero) { b.hero.busy = false; b.hero.mesh.visible = false; }
        continue;
      }
      out.push(b);
      const sy = b.r * (1 + Math.sin(t * 9 + b.ph) * 0.06);
      const sx = b.r * (1 - Math.sin(t * 9 + b.ph) * 0.05);
      if (b.hero) {
        b.hero.mesh.position.set(b.x, b.y, b.z);
        b.hero.mesh.scale.set(sx / BUB_R, sy / BUB_R, sx / BUB_R);
      } else if (n < this.max) {
        this.m4.makeScale(sx / BUB_R, sy / BUB_R, sx / BUB_R);
        this.m4.setPosition(b.x, b.y, b.z);
        this.inst.setMatrixAt(n++, this.m4);
      }
    }
    this.list = out;
    this.inst.count = n;
    this.inst.instanceMatrix.needsUpdate = true;
  }
}

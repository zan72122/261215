// 水の中の環境：コースティクス（水面越しのゆらめく光）、砂の粒テクスチャ、環境マップ、
// 水面、上から差す光の筋、ライト、霧
import * as THREE from 'three';
import { rnd } from './util.js';

export const SURFACE_Y = 5.4;
export const WATER_FOG = new THREE.Color(0x5cc3dc);

// 全シェーダで共有するユニフォーム
export const U = {
  uTime: { value: 0 },
  uCaustic: { value: null },
  uSand: { value: null },
  uTrace: { value: null },
  uTraceRect: { value: new THREE.Vector4(-12, -12, 24, 24) },
  uRip: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, -99, 0)) },
};

// 周期的なボロノイの境目を明るくして、水底の光の網目をつくる
function makeCausticTexture(size = 256, cells = 6) {
  const pts = [];
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + rnd()) / cells, (j + rnd()) / cells]);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const ci = Math.floor(u * cells), cj = Math.floor(v * cells);
      let f1 = 9, f2 = 9;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = ci + di, jj = cj + dj;
        const wi = ((ii % cells) + cells) % cells, wj = ((jj % cells) + cells) % cells;
        const p = pts[wj * cells + wi];
        const px = p[0] + (ii - wi) / cells, py = p[1] + (jj - wj) / cells;
        const d = Math.hypot(px - u, py - v);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      const e = (f2 - f1) * cells; // 0 = 境目
      const val = Math.pow(Math.max(0, 1 - e / 0.55), 2.4);
      const k = (y * size + x) * 4;
      const c = Math.round(Math.min(1, val) * 255);
      data[k] = data[k + 1] = data[k + 2] = c; data[k + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// 砂粒：周期的なバリューノイズ＋細かい粒。r,g,b は明るさのゆらぎ（平均 ≈0.8）
function makeSandTexture(size = 256) {
  const g = 16;
  const grid = new Float32Array(g * g).map(() => rnd());
  const val = (u, v) => {
    const x = u * g, y = v * g;
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
    const at = (i, j) => grid[(((j % g) + g) % g) * g + (((i % g) + g) % g)];
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const n = val(u, v) * 0.6 + val(u * 2 % 1, v * 2 % 1) * 0.4;
    let b = 0.78 + (n - 0.5) * 0.3;
    const r = rnd();
    if (r < 0.12) b -= 0.32 * rnd();
    else if (r > 0.93) b += 0.2 * rnd();
    else b += (rnd() - 0.5) * 0.12;
    const k = (y * size + x) * 4;
    const warm = (rnd() - 0.5) * 0.05;
    data[k] = Math.max(0, Math.min(255, (b + warm) * 255));
    data[k + 1] = Math.max(0, Math.min(255, (n) * 255)); // g = なめらかなノイズ（模様のゆがみ用）
    data[k + 2] = Math.max(0, Math.min(255, (b - warm) * 255));
    data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// 映り込み用の環境：上が明るく、まわりは水色、下は砂色
function makeEnvironment(renderer) {
  const s = new THREE.Scene();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `varying vec3 vD; void main(){
      float y = vD.y;
      vec3 c = mix(vec3(0.55,0.48,0.32), vec3(0.32,0.68,0.80), smoothstep(-0.5, 0.0, y));
      c = mix(c, vec3(0.75,0.95,1.0), smoothstep(0.0, 0.6, y));
      c += vec3(1.6,1.55,1.4) * pow(max(dot(vD, normalize(vec3(0.3,1.0,0.35))),0.0), 24.0);
      gl_FragColor = vec4(c, 1.0); }`,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m));
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.02);
  pm.dispose();
  return rt.texture;
}

// 水面（下から見上げた面）。泡がはじけた波紋を描く
function makeSurface() {
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uDeep: { value: new THREE.Color(0x5cc6e0) },
      uBright: { value: new THREE.Color(0xe6fbff) },
    }]),
    fog: true,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vWP;
      #include <fog_pars_vertex>
      void main(){
        vec4 wp = modelMatrix * vec4(position,1.0); vWP = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime; uniform sampler2D uCaustic; uniform vec4 uRip[10];
      uniform vec3 uDeep; uniform vec3 uBright;
      varying vec3 vWP;
      #include <fog_pars_fragment>
      void main(){
        vec2 p = vWP.xz;
        float a = texture2D(uCaustic, p*0.075 + vec2(uTime*0.010, uTime*0.007)).r;
        float b = texture2D(uCaustic, p*0.105 + vec2(-uTime*0.008, uTime*0.011)).r;
        float w = a*0.55 + b*0.45;
        vec3 col = mix(uDeep, uBright, 0.15 + 0.85*w*w);
        float r = 0.0;
        for (int i = 0; i < 10; i++) {
          vec4 R = uRip[i];
          float age = uTime - R.z;
          if (age < 0.0 || age > 3.2) continue;
          float life = 1.2 + R.w * 2.0;
          if (age > life) continue;
          float d = distance(p, R.xy);
          float rad = 0.05 + age * 0.6;
          float ring = exp(-pow((d - rad) * 14.0, 2.0)) + 0.45 * exp(-pow((d - rad * 0.6) * 16.0, 2.0));
          r += ring * R.w * (1.0 - age / life);
        }
        col = mix(col, vec3(1.0), clamp(r, 0.0, 1.0) * 0.6);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.uniforms.uTime = U.uTime;
  mat.uniforms.uCaustic = U.uCaustic;
  mat.uniforms.uRip = U.uRip;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(90, 90, 1, 1), mat);
  m.rotation.x = Math.PI / 2;
  m.position.y = SURFACE_Y;
  m.name = 'WaterSurface';
  return m;
}

// 上から斜めに差しこむ光の筋（加算合成の板）
function makeShafts(camera) {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
  geo.translate(0, -0.5, 0);
  const defs = [
    [-4.2, -3.5, 1.6, 0.0], [-1.6, -2.2, 2.4, 1.3], [1.2, -4.0, 1.4, 2.1],
    [3.6, -2.0, 2.0, 3.4], [-3.0, 0.6, 1.2, 4.2], [0.4, -0.2, 1.0, 5.0],
  ];
  for (const [x, z, w, ph] of defs) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: U.uTime, uPh: { value: ph }, uK: { value: 0.075 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
      fragmentShader: `uniform float uTime; uniform float uPh; uniform float uK; varying vec2 vUv;
        void main(){
          float edge = pow(sin(3.14159*vUv.x), 3.0);
          float fall = pow(vUv.y, 1.3) * smoothstep(1.0, 0.86, vUv.y);
          float fl = 0.55 + 0.45*sin(uTime*0.35 + uPh) * sin(uTime*0.23 + uPh*1.7);
          float a = edge * fall * fl * uK;
          gl_FragColor = vec4(vec3(1.0,0.98,0.9) * a, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, SURFACE_Y + 0.2, z);
    m.scale.set(w, SURFACE_Y + 1.0, 1);
    m.rotation.order = 'YXZ';
    m.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
    m.rotation.z = 0.2;
    m.userData.base = { x, z, ph };
    m.renderOrder = 5;
    m.frustumCulled = false;
    group.add(m);
  }
  group.name = 'LightShafts';
  group.userData.update = (t) => {
    for (const m of group.children) {
      const b = m.userData.base;
      m.rotation.z = 0.2 + Math.sin(t * 0.15 + b.ph) * 0.05;
    }
  };
  return group;
}

export function setupEnvironment(renderer, scene, camera) {
  U.uCaustic.value = makeCausticTexture();
  U.uSand.value = makeSandTexture();
  scene.environment = makeEnvironment(renderer);
  scene.environmentIntensity = 0.6;
  scene.background = WATER_FOG.clone();
  scene.fog = new THREE.FogExp2(WATER_FOG.clone(), 0.04);

  const hemi = new THREE.HemisphereLight(0xe2fbff, 0xd6c08e, 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3da, 1.45);
  sun.position.set(3, 12, 6);
  scene.add(sun);

  const surface = makeSurface();
  scene.add(surface);
  const shafts = makeShafts(camera);
  scene.add(shafts);
  return { surface, shafts, sun, hemi };
}

// 水面の波紋を追加（古いものから上書き）
let ripHead = 0;
export function addSurfaceRipple(x, z, strength) {
  const r = U.uRip.value[ripHead];
  r.set(x, z, U.uTime.value, strength);
  ripHead = (ripHead + 1) % U.uRip.value.length;
}

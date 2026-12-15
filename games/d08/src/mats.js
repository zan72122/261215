// マテリアル：three.js 標準マテリアルにシェーダを差し込み、
// コースティクス・揺れ・尾びれ・模様を足す
import * as THREE from 'three';
import { U } from './env.js';

const HEAD_V = `
uniform float uTime;
varying vec3 vWPos;
varying vec3 vLPos;
varying vec3 vLNrm;
`;
const HEAD_F = `
uniform float uTime;
uniform sampler2D uCaustic;
uniform sampler2D uSand;
varying vec3 vWPos;
varying vec3 vLPos;
varying vec3 vLNrm;
vec3 srgb(vec3 c){ return pow(c, vec3(2.2)); }
float causticAt(vec3 p){
  vec2 uv = (p.xz + p.y * vec2(0.22, 0.12)) * 0.2;
  float a = texture2D(uCaustic, uv + vec2(uTime*0.019, uTime*0.011)).r;
  float b = texture2D(uCaustic, uv*1.33 + vec2(-uTime*0.015, uTime*0.017) + 0.37).r;
  float m = (a + b) * 0.5;
  return m * m * 1.5 + min(a, b) * 1.5;
}
`;

// o: { key, uniforms, vHead, vBegin, fHead, fColor, fNormal, fOut, caustic }
export function patch(mat, o) {
  const own = o.uniforms || {};
  mat.userData.u = own;
  const ck = (o.caustic ?? 0.4).toFixed(3);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.uniforms.uCaustic = U.uCaustic;
    sh.uniforms.uSand = U.uSand;
    for (const k in own) sh.uniforms[k] = own[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${HEAD_V}\n${o.vHead || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLPos = position; vLNrm = normal;\n${o.vBegin || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 wp4 = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  wp4 = instanceMatrix * wp4;
#endif
  wp4 = modelMatrix * wp4; vWPos = wp4.xyz; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD_F}\n${o.fHead || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.fColor || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fNormal || ''}`)
      .replace('#include <opaque_fragment>', `{
  vec3 wnC = inverseTransformDirection(normal, viewMatrix);
  float upC = clamp(wnC.y * 0.75 + 0.25, 0.0, 1.0);
  outgoingLight += diffuseColor.rgb * causticAt(vWPos) * upC * ${ck};
}
${o.fOut || ''}
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => o.key;
  return mat;
}

const lin = (hex) => new THREE.Color(hex); // three の Color は sRGB 16進を線形に変換して持つ

// ---------- 砂 ----------
export function sandMaterial() {
  // 砂はつや消し（浅い角度で白く光る鏡面反射を出さない）
  const m = new THREE.MeshLambertMaterial({ color: lin(0xe0cba0) });
  return patch(m, {
    key: 'sand', caustic: 1.1,
    uniforms: { uTrace: U.uTrace, uTraceRect: U.uTraceRect },
    fHead: `uniform sampler2D uTrace; uniform vec4 uTraceRect;`,
    fColor: `
      vec2 q = vWPos.xz;
      vec3 s1 = texture2D(uSand, q*0.55).rgb;
      vec3 s2 = texture2D(uSand, q*2.1 + 0.3).rgb;
      vec3 sg = (vec3(s1.r, (s1.r + s1.b) * 0.5, s1.b) + vec3(s2.r, (s2.r + s2.b) * 0.5, s2.b)) * 0.5;
      diffuseColor.rgb *= sg * 1.27;
      float rw = texture2D(uSand, q*0.045).g * 7.0;
      diffuseColor.rgb *= 0.93 + 0.07 * sin(dot(q, vec2(0.93, 0.36)) * 5.2 + rw);
      vec2 tuv = (q - uTraceRect.xy) / uTraceRect.zw;
      float tC = texture2D(uTrace, tuv).r - 0.5;
      // くぼみは湿って暗く、ふちの盛り上がりは少し明るく
      float dent = clamp(-tC * 3.0 - 0.04, 0.0, 1.0);
      float rim = clamp(tC * 4.0 - 0.04, 0.0, 1.0);
      diffuseColor.rgb *= (1.0 - 0.62 * dent) * (1.0 + 0.3 * rim);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.82, 0.8, 0.74), dent);
    `,
    fNormal: `{
      vec2 q2 = vWPos.xz;
      float warp = texture2D(uSand, q2*0.045).g * 7.0;
      vec2 dir = vec2(0.93, 0.36);
      float ph = dot(q2, dir) * 5.2 + warp;
      vec2 g = dir * cos(ph) * 0.22;
      g *= 1.0 - smoothstep(5.0, 16.0, length(q2 - cameraPosition.xz));
      vec2 tuv2 = (q2 - uTraceRect.xy) / uTraceRect.zw;
      float e = 1.5 / 512.0;
      float tx = texture2D(uTrace, tuv2 + vec2(e, 0.0)).r - texture2D(uTrace, tuv2 - vec2(e, 0.0)).r;
      float tz = texture2D(uTrace, tuv2 + vec2(0.0, e)).r - texture2D(uTrace, tuv2 - vec2(0.0, e)).r;
      g += vec2(tx, tz) * 3.5;
      vec3 nW = normalize(vec3(-g.x, 1.0, -g.y));
      normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
    }`,
  });
}

// ---------- 岩（ライブロック：ピンクの石灰藻、上面に緑のコケ） ----------
export function rockMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: lin(0x9d958a), roughness: 0.93 });
  return patch(m, {
    key: 'rock', caustic: 0.55,
    fColor: `
      vec3 an = abs(normalize(vLNrm)); an /= (an.x + an.y + an.z);
      vec3 tA = texture2D(uSand, vWPos.xy*0.7).rgb, tB = texture2D(uSand, vWPos.zy*0.7).rgb, tC = texture2D(uSand, vWPos.xz*0.7).rgb;
      vec3 fA = texture2D(uSand, vWPos.xy*2.6).rgb, fB = texture2D(uSand, vWPos.zy*2.6).rgb, fC = texture2D(uSand, vWPos.xz*2.6).rgb;
      float n = dot(vec3(tA.g, tB.g, tC.g), an);
      float g2 = dot(vec3(fA.r, fB.r, fC.r), an);
      vec3 base = diffuseColor.rgb * (0.55 + 0.6*g2);
      float up = clamp(normalize(vLNrm).y, 0.0, 1.0);
      base = mix(base, srgb(vec3(0.72, 0.52, 0.62)), smoothstep(0.62, 0.70, n) * 0.55);
      base = mix(base, srgb(vec3(0.50, 0.60, 0.36)), smoothstep(0.55, 0.9, up) * smoothstep(0.42, 0.55, n) * 0.4);
      diffuseColor.rgb = base;
    `,
  });
}

// ---------- サンゴ・海藻（ゆれ＋押されると傾いて、ゆっくり戻る） ----------
export function plantMaterial(color, { height, phase, seaweed }) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: seaweed ? 0.75 : 0.68 });
  const u = { uPush: { value: new THREE.Vector3() }, uPhase: { value: phase }, uH: { value: height } };
  const vBegin = seaweed ? `
      float hh = clamp(position.y / uH, 0.0, 1.0);
      float k = hh * hh;
      float s1 = sin(uTime*1.05 + uPhase - hh*2.2);
      float s2 = cos(uTime*0.78 + uPhase*1.7 - hh*1.7);
      transformed += (vec3(s1*0.20, 0.0, s2*0.12) + uPush) * k;
      transformed.y -= (abs(s1)*0.04 + length(uPush)*0.35) * k * uH * 0.3;
    ` : `
      float hh = clamp(position.y / uH, 0.0, 1.0);
      float k = hh * hh;
      vec3 sw = vec3(sin(uTime*0.9 + uPhase + position.x*1.3), 0.0, cos(uTime*0.7 + uPhase*1.3 + position.z*1.1)) * 0.035;
      transformed += (sw + uPush * 0.45) * k;
    `;
  const fColor = seaweed ? `
      float hh2 = clamp(vLPos.y / uH, 0.0, 1.0);
      vec3 c = diffuseColor.rgb;
      c = mix(c * 0.55, c * 1.25 + vec3(0.02, 0.04, 0.0), smoothstep(0.0, 1.0, hh2));
      float vein = texture2D(uSand, vec2(vLPos.y * 1.2, atan(vLPos.z, vLPos.x) * 0.3)).g;
      c *= 0.85 + 0.3 * vein;
      diffuseColor.rgb = c;
    ` : `
      float hh2 = clamp(vLPos.y / uH, 0.0, 1.0);
      vec3 c = diffuseColor.rgb;
      c = mix(c * 0.72, mix(c, vec3(1.0, 0.95, 0.9), 0.38), smoothstep(0.25, 1.0, hh2));
      float d = texture2D(uSand, vLPos.xz * 3.1 + vLPos.y * 1.9).r;
      c *= 0.9 + 0.3 * smoothstep(0.86, 0.96, d);
      diffuseColor.rgb = c;
    `;
  return patch(m, {
    key: seaweed ? 'seaweed' : 'coral', caustic: seaweed ? 0.3 : 0.45, uniforms: u,
    vHead: `uniform vec3 uPush; uniform float uPhase; uniform float uH;`,
    fHead: `uniform float uH;`,
    vBegin, fColor,
    fOut: seaweed ? `outgoingLight += diffuseColor.rgb * 0.22 * clamp(vLPos.y / uH, 0.0, 1.0);` : `outgoingLight += diffuseColor.rgb * 0.12;`,
  });
}

// ---------- 魚（0: カクレクマノミ 1: ナンヨウハギ 2: キイロハギ） ----------
export function fishMaterial(color, kind) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.25 });
  const u = { uWagPh: { value: 0 }, uWag: { value: 0.12 }, uKind: { value: kind } };
  return patch(m, {
    key: 'fish', caustic: 0.3, uniforms: u,
    vHead: `uniform float uWagPh; uniform float uWag;`,
    vBegin: `
      float tailK = smoothstep(0.2, -0.65, position.x);
      transformed.z += sin(uWagPh - position.x * 2.6) * uWag * tailK * (0.3 - position.x);
    `,
    fHead: `uniform float uKind;`,
    fColor: `
      float x = vLPos.x, y = vLPos.y;
      vec3 c = diffuseColor.rgb;
      if (uKind < 0.5) {
        float b1 = abs(x - 0.20 + y*y*1.6) - 0.07;
        float b2 = abs(x + 0.13 - y*y*0.9) - 0.06;
        float b3 = abs(x + 0.49) - 0.03;
        float band = min(min(b1, b2), b3);
        float white = 1.0 - smoothstep(-0.004, 0.006, band);
        float black = 1.0 - smoothstep(0.012, 0.028, band);
        c = mix(c, vec3(0.012), black * 0.92);
        c = mix(c, vec3(0.92), white);
        c = mix(c, vec3(0.012), smoothstep(-0.63, -0.72, x) * 0.9);
      } else if (uKind < 1.5) {
        float m1 = abs(y - (0.075 + 0.05 * sin(x * 5.0 + 1.2))) - 0.045 * smoothstep(-0.5, -0.1, x) * smoothstep(0.35, 0.05, x);
        float spot = length(vec2((x + 0.08) * 0.75, y + 0.01)) - 0.085;
        float blk = 1.0 - smoothstep(-0.004, 0.01, min(m1, spot));
        c = mix(c, vec3(0.006, 0.008, 0.02), blk);
        c = mix(c, srgb(vec3(1.0, 0.82, 0.12)), smoothstep(-0.47, -0.53, x));
        c = mix(c, srgb(vec3(1.0, 0.82, 0.12)), smoothstep(0.17, 0.24, -y) * 0.6 * smoothstep(0.0, 0.3, x));
      } else {
        float sp = length(vec2(x + 0.44, y * 1.6)) - 0.035;
        c = mix(c, vec3(0.95), 1.0 - smoothstep(-0.005, 0.008, sp));
        c = mix(c, c * 1.1 + 0.04, smoothstep(0.35, 0.5, x));
      }
      c = mix(c, c * 1.15 + 0.03, smoothstep(0.02, -0.2, y) * 0.35);
      diffuseColor.rgb = c;
    `,
  });
}

export function eyeMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x111111, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
  return patch(m, {
    key: 'eye', caustic: 0.0,
    uniforms: { uSide: { value: 1 } },
    fHead: `uniform float uSide;`,
    fColor: `
      vec3 n = normalize(vLNrm);
      float f = n.z * uSide;
      vec3 c = vec3(0.012);
      c = mix(srgb(vec3(0.95, 0.72, 0.25)), c, smoothstep(0.80, 0.87, f));
      c = mix(srgb(vec3(0.85, 0.85, 0.8)), c, smoothstep(0.35, 0.5, f));
      diffuseColor.rgb = c;
    `,
  });
}

// ---------- ウミガメ（甲羅の模様は甲板の区切りをボロノイで） ----------
const SCUTES = [
  [0.34, 0], [0.12, 0], [-0.1, 0], [-0.32, 0], [-0.5, 0],
  [0.25, 0.3], [0.02, 0.34], [-0.22, 0.33], [-0.42, 0.24],
  [0.25, -0.3], [0.02, -0.34], [-0.22, -0.33], [-0.42, -0.24],
].map(([x, z]) => new THREE.Vector2(x, z));

export function turtleMaterial(color, flipper = false) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  return patch(m, {
    key: flipper ? 'turtleFlip' : 'turtle', caustic: 0.4,
    uniforms: { uScutes: { value: SCUTES } },
    fHead: `uniform vec2 uScutes[13];`,
    fColor: flipper ? `
      vec3 c = srgb(vec3(0.50, 0.55, 0.40));
      float sc = texture2D(uSand, vLPos.xz * 5.0).r;
      c *= 0.75 + 0.45 * sc;
      c = mix(c, srgb(vec3(0.86, 0.84, 0.70)), smoothstep(0.0, -0.03, vLPos.y) * 0.6);
      diffuseColor.rgb = c;
    ` : `
      vec3 p = vLPos;
      float shellR = length(vec2(p.x / 0.68, p.z / 0.54));
      float shell = step(-0.03, p.y) * (1.0 - smoothstep(0.93, 1.0, shellR)) * step(p.x, 0.5);
      vec3 c;
      if (shell > 0.5) {
        float f1 = 9.0, f2 = 9.0; vec2 cc = vec2(0.0);
        for (int i = 0; i < 13; i++) {
          float d = distance(p.xz, uScutes[i]);
          if (d < f1) { f2 = f1; f1 = d; cc = uScutes[i]; } else if (d < f2) { f2 = d; }
        }
        float edge = f2 - f1;
        vec3 base = srgb(vec3(0.47, 0.42, 0.20));
        vec3 mid = srgb(vec3(0.62, 0.50, 0.24));
        float ang = atan(p.z - cc.y, p.x - cc.x);
        float streak = 0.5 + 0.5 * sin(ang * 7.0 + f1 * 30.0);
        c = mix(mid, base, smoothstep(0.02, 0.17, f1));
        c *= 0.85 + 0.25 * streak * smoothstep(0.03, 0.12, f1);
        c = mix(srgb(vec3(0.86, 0.80, 0.55)), c, smoothstep(0.008, 0.028, edge));
        c = mix(c, srgb(vec3(0.82, 0.78, 0.55)), smoothstep(0.88, 0.97, shellR));
      } else {
        c = srgb(vec3(0.55, 0.58, 0.42));
        float sc = texture2D(uSand, p.xz * 4.5 + p.y).r;
        c *= 0.72 + 0.5 * sc;
        c = mix(c, srgb(vec3(0.88, 0.86, 0.72)), smoothstep(-0.02, -0.12, p.y) * 0.7);
      }
      diffuseColor.rgb = c;
    `,
  });
}

// ---------- ヒトデ（タップで腕を持ち上げる） ----------
export function starMaterial(color, phase) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.62 });
  return patch(m, {
    key: 'star', caustic: 0.55,
    uniforms: { uCurl: { value: 0 }, uPhase: { value: phase } },
    vHead: `uniform float uCurl; uniform float uPhase;`,
    vBegin: `
      float r = length(position.xz);
      float ang = atan(position.z, position.x);
      transformed.y += uCurl * r * r * (2.2 + 0.8 * sin(uTime * 5.0 + ang * 2.0 + uPhase));
      transformed.y += 0.05 * r * r * (0.5 + 0.5 * sin(uTime * 0.5 + ang * 5.0 + uPhase));
    `,
    fColor: `
      vec3 c = diffuseColor.rgb;
      float d = texture2D(uSand, vLPos.xz * 7.0 + 0.2).r;
      c = mix(c, srgb(vec3(1.0, 0.86, 0.6)), smoothstep(0.84, 0.92, d) * 0.85);
      c *= 0.85 + 0.25 * smoothstep(0.0, 0.08, vLPos.y);
      diffuseColor.rgb = c;
    `,
  });
}

// ---------- 貝がら（ホタテ風の放射の筋と成長線） ----------
export function shellMaterial(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.45 });
  return patch(m, {
    key: 'shell', caustic: 0.5,
    fColor: `
      vec3 p = vLPos;
      float ang = atan(p.z, p.x);
      float r = length(p.xz);
      float growth = 0.5 + 0.5 * sin(r * 70.0);
      vec3 c = diffuseColor.rgb;
      c = mix(c, c * srgb(vec3(1.0, 0.78, 0.72)), smoothstep(0.55, 1.0, growth) * 0.45);
      c = mix(c, srgb(vec3(1.0, 0.97, 0.93)), smoothstep(0.08, 0.0, r) * 0.6);
      c *= 0.9 + 0.12 * cos(ang * 16.0);
      diffuseColor.rgb = c;
    `,
  });
}

// ---------- 宝箱 ----------
export function woodMaterial(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
  return patch(m, {
    key: 'wood', caustic: 0.4,
    fColor: `
      vec3 p = vLPos;
      float plank = fract(p.y * 11.0 + 0.3);
      float seam = smoothstep(0.0, 0.08, plank) * smoothstep(1.0, 0.92, plank);
      float grain = texture2D(uSand, vec2(p.x * 0.5 + p.z * 0.5, p.y * 11.0)).g;
      vec3 c = diffuseColor.rgb * (0.75 + 0.55 * grain);
      c *= 0.5 + 0.5 * seam;
      float band = smoothstep(0.40, 0.41, abs(p.x)) + smoothstep(0.035, 0.03, abs(p.x));
      c = mix(c, srgb(vec3(0.95, 0.72, 0.28)), clamp(band, 0.0, 1.0) * 0.9);
      diffuseColor.rgb = c;
    `,
  });
}

export function goldMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffc23d, roughness: 0.28, metalness: 0.9 });
  return patch(m, { key: 'gold', caustic: 0.4 });
}

// ---------- イワシ（インスタンス描画、尾をふる） ----------
export function sardineMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.55, side: THREE.DoubleSide, envMapIntensity: 1.3 });
  return patch(m, {
    key: 'sardine', caustic: 0.25,
    vHead: `attribute float aPhase;`,
    vBegin: `
      float tk = smoothstep(0.08, -0.22, position.x);
      transformed.z += sin(uTime * 13.0 + aPhase - position.x * 10.0) * 0.032 * tk;
    `,
    fColor: `
      float side = smoothstep(0.004, 0.012, abs(vLPos.z));
      float row = 1.0 - smoothstep(0.003, 0.008, abs(vLPos.y + 0.002));
      float dots = step(0.55, fract(vLPos.x * 28.0)) * step(-0.08, vLPos.x) * step(vLPos.x, 0.1);
      diffuseColor.rgb *= 1.0 - 0.85 * row * dots * side;
    `,
  });
}

// ---------- 泡（ふちが光る透明な球） ----------
export function bubbleMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: `
      varying vec3 vN; varying vec3 vWP;
      void main(){
        vec4 wp = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          n = mat3(instanceMatrix) * n;
        #endif
        wp = modelMatrix * wp;
        vN = normalize(mat3(modelMatrix) * n);
        vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vN; varying vec3 vWP;
      void main(){
        vec3 V = normalize(cameraPosition - vWP);
        vec3 N = normalize(vN);
        float ndv = abs(dot(N, V));
        float rim = pow(1.0 - ndv, 2.2);
        vec3 L = normalize(vec3(0.3, 1.0, 0.45));
        float spec = pow(max(dot(N, normalize(L + V)), 0.0), 70.0);
        float spec2 = pow(max(dot(N, normalize(vec3(-0.4, -0.6, 0.3) + V)), 0.0), 30.0) * 0.35;
        vec3 col = mix(vec3(0.80, 0.95, 1.0), vec3(1.0), rim);
        float a = 0.10 + rim * 0.8 + spec + spec2;
        gl_FragColor = vec4(col + spec + spec2, clamp(a, 0.0, 1.0) * uOpacity);
        #include <colorspace_fragment>
      }`,
  });
}

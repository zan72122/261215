'use strict';
// ---------- d07 audio: gentle WebAudio synthesis, started on the first touch ----------
const SND = { ac: null, master: null, noise: null, amb: {} };

function audioInit() {
  if (SND.ac) { if (SND.ac.state === 'suspended') SND.ac.resume(); bgmStart(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const ac = SND.ac = new AC();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 4;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000;
  const m = SND.master = ac.createGain(); m.gain.value = 0.55;
  m.connect(lp); lp.connect(comp); comp.connect(ac.destination);
  // unlock (iOS)
  const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0);
  if (ac.state === 'suspended') ac.resume();
  const len = ac.sampleRate * 2, nb = ac.createBuffer(1, len, ac.sampleRate), d = nb.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = last * 0.6 + w * 0.4; d[i] = last; }
  SND.noise = nb;
  // ambient beds: sea and wind
  SND.amb.sea = bed(420, 0.7, 'lowpass');
  SND.amb.wind = bed(520, 1.4, 'bandpass');
  bgmStart();
}
// ------------------------------------------------------------------
// Lyria BGM（追加実装：既存の音には一切触れない。配置設計 DESIGN_d07 準拠）
// ルーティング: BGM用 GainNode を既存 master の配下に接続。
// 定数: LOOP_START=0.0, LOOP_END=29.5, BGM_GAIN=0.100,
//       REVEAL_DUCK_GAIN=0.035, ANIMAL_DUCK_GAIN=0.060, PLACE_DUCK_GAIN=0.071
// ------------------------------------------------------------------
const BGM = {
  url: 'bgm_d07.mp3', base: 0.100, startOffset: 0, loopStart: 0.0, loopEnd: 29.5,
  gain: null, src: null, started: false, ducks: {}, holds: {},
};
function bgmTarget() {
  let t = BGM.base;
  for (const k in BGM.ducks) t = Math.min(t, BGM.ducks[k].g);
  for (const k in BGM.holds) t = Math.min(t, BGM.holds[k]);
  return t;
}
function bgmApply(tau) {
  if (!BGM.gain || !SND.ac) return;
  BGM.gain.gain.setTargetAtTime(bgmTarget(), SND.ac.currentTime, tau || 0.08);
}
function bgmDuckAbs(key, g, attack, hold, release) {
  BGM.ducks[key] = { g, exp: Date.now() + (attack + hold) * 1000, rel: release };
  bgmApply(Math.max(0.02, attack / 3));
  setTimeout(() => bgmDuckExpire(key), (attack + hold) * 1000 + 40);
}
function bgmDuckExpire(key) {
  const d = BGM.ducks[key]; if (!d) return;
  const remain = d.exp - Date.now();
  if (remain > 30) { setTimeout(() => bgmDuckExpire(key), remain); return; }
  delete BGM.ducks[key];
  bgmApply(Math.max(0.02, d.rel / 3));
}
function bgmStart() {
  if (BGM.started || !SND.ac || !SND.master) return;
  BGM.started = true;
  const ac = SND.ac;
  try {
    BGM.gain = ac.createGain(); BGM.gain.gain.value = 0;
    BGM.gain.connect(SND.master);
    fetch(BGM.url).then((r) => { if (!r.ok) throw new Error('http'); return r.arrayBuffer(); })
      .then((ab) => ac.decodeAudioData(ab))
      .then((buf) => {
        const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
        src.loopStart = BGM.loopStart; src.loopEnd = Math.min(BGM.loopEnd, buf.duration);
        src.connect(BGM.gain); src.start(0, BGM.startOffset); BGM.src = src;
        BGM.gain.gain.setTargetAtTime(bgmTarget(), ac.currentTime, 0.33);
        window.__lyriaBgm = { started: true, mode: 'webaudio', gainNode: BGM.gain, ctxState: () => SND.ac && SND.ac.state };
      })
      .catch(() => { BGM.started = false; BGM.gain = null; });
  } catch (e) { BGM.started = false; }
}
// 無操作が続く間は BGM をさらに -6 dB 下げる（設計書 §4 補足の提案を実装。
// 閾値 20 秒は実装側の判断）
let bgmLastInput = Date.now(), bgmIdleOn = false;
window.addEventListener('pointerdown', () => { bgmLastInput = Date.now(); }, { passive: true });
window.addEventListener('touchstart', () => { bgmLastInput = Date.now(); }, { passive: true });
setInterval(() => {
  const idle = Date.now() - bgmLastInput > 20000;
  if (idle === bgmIdleOn) return;
  bgmIdleOn = idle;
  if (idle) BGM.holds.idle = BGM.base * Math.pow(10, -6 / 20); else delete BGM.holds.idle;
  bgmApply(0.5);
}, 1000);
function bed(freq, q, type) {
  const ac = SND.ac, src = ac.createBufferSource(); src.buffer = SND.noise; src.loop = true;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain(); g.gain.value = 0;
  src.connect(f); f.connect(g); g.connect(SND.master); src.start();
  return { g, f };
}
function ambSet(name, v, t) {
  const a = SND.amb[name]; if (!a) return;
  a.g.gain.setTargetAtTime(v, SND.ac.currentTime, t || 0.8);
}
const now = () => SND.ac.currentTime;
function env(g, t, a, peak, dur) {
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
}
function osc(type, f, t, dur, peak, a, dest) {
  const ac = SND.ac, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  env(g, t, a || 0.005, peak, dur); o.connect(g); g.connect(dest || SND.master);
  o.start(t); o.stop(t + (a || 0.005) + dur + 0.05);
  return o;
}
function noiseHit(t, dur, peak, type, freq, q, dest) {
  const ac = SND.ac, s = ac.createBufferSource(); s.buffer = SND.noise;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 1;
  const g = ac.createGain(); env(g, t, 0.004, peak, dur);
  s.connect(f); f.connect(g); g.connect(dest || SND.master);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.1);
  return f;
}
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5, 1568, 1760];
function bell(f, t, peak) {
  if (!SND.ac) return; t = t || now(); peak = peak || 0.09;
  osc('sine', f, t, 1.6, peak, 0.004);
  osc('sine', f * 2.76, t, 0.6, peak * 0.22, 0.003);
  osc('sine', f * 5.4, t, 0.25, peak * 0.08, 0.002);
}
const SFX = {
  knock() { if (!SND.ac) return; const t = now(); noiseHit(t, 0.07, 0.5, 'bandpass', 900, 2.5); const o = osc('sine', 170, t, 0.16, 0.35, 0.003); o.frequency.exponentialRampToValueAtTime(105, t + 0.15); bgmDuckAbs('place', 0.071, 0.05, 0.15, 0.3); },
  lift() { if (!SND.ac) return; const t = now(); const f = noiseHit(t, 0.25, 0.05, 'bandpass', 600, 1.2); f.frequency.exponentialRampToValueAtTime(1500, t + 0.25); },
  tick() { if (!SND.ac) return; const t = now(); noiseHit(t, 0.04, 0.18, 'bandpass', 1500, 3); },
  reveal() { if (!SND.ac) return; const t = now(); [0, 2, 4, 5, 7, 9].forEach((n, i) => bell(SCALE[n], t + 0.1 + i * 0.16, 0.08)); bgmDuckAbs('reveal', 0.035, 0.1, 2.0, 1.5); },
  appear(n) { bell(SCALE[n % SCALE.length], 0, 0.075); },
  pon(n) { if (!SND.ac) return; const t = now(); const o = osc('sine', SCALE[n % SCALE.length] * 0.5, t, 0.3, 0.12, 0.004); o.frequency.exponentialRampToValueAtTime(SCALE[n % SCALE.length] * 0.75, t + 0.08); },
  sparkle() { if (!SND.ac) return; const t = now(); for (let i = 0; i < 4; i++) osc('sine', 2400 + Math.random() * 1600, t + i * 0.05, 0.25, 0.018, 0.002); },
  crunch() { if (!SND.ac) return; const t = now(); for (let i = 0; i < 3; i++) noiseHit(t + i * 0.035, 0.05, 0.08, 'bandpass', 2200 + i * 500, 1.5); },
  plop() { if (!SND.ac) return; const t = now(); const o = osc('sine', 380, t, 0.12, 0.13, 0.003); o.frequency.exponentialRampToValueAtTime(950, t + 0.1); noiseHit(t, 0.12, 0.05, 'lowpass', 1200, 0.7); },
  splash() { if (!SND.ac) return; const t = now(); noiseHit(t, 0.4, 0.12, 'lowpass', 1600, 0.8); noiseHit(t + 0.05, 0.25, 0.05, 'highpass', 3000, 0.7); },
  crane() { if (!SND.ac) return; const t = now(); for (let i = 0; i < 2; i++) { const o = osc('triangle', 980, t + i * 0.45, 0.32, 0.045, 0.03); o.frequency.linearRampToValueAtTime(1180, t + i * 0.45 + 0.08); o.frequency.linearRampToValueAtTime(860, t + i * 0.45 + 0.34); } bgmDuckAbs('animal', 0.060, 0.05, 0.6, 0.5); },
  chirp() { if (!SND.ac) return; const t = now(); for (let i = 0; i < 5; i++) { const o = osc('sine', 5200 + Math.random() * 1500, t + i * 0.07, 0.05, 0.022, 0.003); o.frequency.exponentialRampToValueAtTime(3800, t + i * 0.07 + 0.05); } bgmDuckAbs('animal', 0.060, 0.05, 0.6, 0.5); },
  seal() { if (!SND.ac) return; const t = now(); const o = osc('sine', 700, t, 0.5, 0.06, 0.06); o.frequency.linearRampToValueAtTime(1150, t + 0.18); o.frequency.linearRampToValueAtTime(880, t + 0.5); bgmDuckAbs('animal', 0.060, 0.05, 0.6, 0.5); },
  deer() { if (!SND.ac) return; const t = now(); const o = osc('sine', 1400, t, 0.7, 0.045, 0.08); o.frequency.linearRampToValueAtTime(2300, t + 0.25); o.frequency.linearRampToValueAtTime(1250, t + 0.75); bgmDuckAbs('animal', 0.060, 0.05, 0.6, 0.5); },
  moo() {
    if (!SND.ac) return; const ac = SND.ac, t = now(), o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(118, t); o.frequency.linearRampToValueAtTime(132, t + 0.4); o.frequency.linearRampToValueAtTime(104, t + 1.1);
    f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(900, t + 0.35); f.frequency.linearRampToValueAtTime(320, t + 1.1);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.2); g.gain.linearRampToValueAtTime(0.05, t + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
    o.connect(f); f.connect(g); g.connect(SND.master); o.start(t); o.stop(t + 1.3);
    bgmDuckAbs('animal', 0.060, 0.05, 0.6, 0.5);
  },
  hooves() { if (!SND.ac) return; const t = now(); [0, 0.12, 0.3, 0.42, 0.6, 0.72].forEach(d => noiseHit(t + d, 0.04, 0.09, 'bandpass', 1300, 4)); },
  trickle() { if (!SND.ac) return; const t = now(); for (let i = 0; i < 6; i++) { const o = osc('sine', 900 + Math.random() * 1400, t + i * 0.09 + Math.random() * 0.04, 0.05, 0.02, 0.003); o.frequency.exponentialRampToValueAtTime(1800 + Math.random() * 800, t + i * 0.09 + 0.05); } },
  bird() { if (!SND.ac) return; const t = now(), base = 2600 + Math.random() * 900; for (let i = 0; i < 3; i++) { const o = osc('sine', base, t + i * 0.13, 0.08, 0.02, 0.004); o.frequency.exponentialRampToValueAtTime(base * 1.4, t + i * 0.13 + 0.07); } bgmDuckAbs('animal', 0.060, 0.05, 0.6, 0.5); },
  leaves() { if (!SND.ac) return; const t = now(); for (let i = 0; i < 5; i++) noiseHit(t + i * 0.06, 0.08, 0.03, 'highpass', 3500, 0.8); },
  flower() { if (!SND.ac) return; const t = now(); [7, 9, 11].forEach((n, i) => { if (SCALE[n % SCALE.length]) bell(SCALE[Math.min(SCALE.length - 1, n - 3)], t + i * 0.07, 0.04); }); },
};

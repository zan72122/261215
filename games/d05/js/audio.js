'use strict';
// ---- やさしい音（最初のタッチで初期化）----
const Snd = {
  ctx: null, master: null, noiseBuf: null, rustleGain: null, rustleBp: null, lastPop: 0, lastRoll: 0,
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.startBgm();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
    this.master = ctx.createGain();
    this.master.gain.value = 0.3;
    this.master.connect(comp);
    comp.connect(ctx.destination);
    // ピンクっぽいノイズ
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
    }
    this.noiseBuf = buf;
    // 毛糸がこすれる「しゅるしゅる」
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start();
    this.rustleGain = g; this.rustleBp = bp;
    // iOS 解錠
    const o = ctx.createOscillator(), og = ctx.createGain();
    og.gain.value = 0.0001; o.connect(og); og.connect(this.master); o.start(); o.stop(ctx.currentTime + 0.05);
    this.startBgm();
  },
  ok() { return this.ctx && this.ctx.state === 'running'; },
  rustle(v) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.rustleGain.gain.setTargetAtTime(clamp(v, 0, 1) * 0.055, now, 0.08);
    this.rustleBp.frequency.setTargetAtTime(1200 + v * 900, now, 0.1);
  },
  env(g, now, peak, a, d) {
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + a);
    g.gain.exponentialRampToValueAtTime(0.0001, now + a + d);
  },
  // ぽ：小さな泡がはじけるような音
  pop(semi) {
    if (!this.ok()) return;
    const ctx = this.ctx, now = ctx.currentTime;
    if (now - this.lastPop < 0.06) return;
    this.lastPop = now;
    this.bgmDuckAbs('knit', 0.079, 0.05, 0.3, 0.3);
    const f = 520 * Math.pow(2, semi / 12);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 0.62, now);
    o.frequency.exponentialRampToValueAtTime(f * 1.18, now + 0.045);
    const g = ctx.createGain();
    this.env(g, now, 0.13, 0.006, 0.11);
    o.connect(g); g.connect(this.master);
    o.start(now); o.stop(now + 0.14);
  },
  noise(now, dur, type, freq, q, peak, a) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, now, peak, a || 0.01, dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(now, Math.random() * 1.5); s.stop(now + dur + 0.05);
    return f;
  },
  fluff() {
    if (!this.ok()) return;
    this.noise(this.ctx.currentTime, 0.28, 'lowpass', 900, 0.5, 0.12, 0.04);
  },
  // ころころ（木のボタン）
  roll(n) {
    if (!this.ok()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastRoll < 0.2) return;
    this.lastRoll = now;
    let t = now;
    for (let i = 0; i < (n || 7); i++) {
      this.noise(t, 0.035, 'bandpass', 2200 + Math.random() * 700, 7, 0.22, 0.002);
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'triangle'; o.frequency.value = 760 + Math.random() * 120;
      this.env(g, t, 0.05, 0.002, 0.05);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.07);
      t += 0.07 + i * 0.025;
    }
  },
  // ぽふ（フェルト・ねこの手）
  thump(pitch) {
    if (!this.ok()) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime((pitch || 190), now);
    o.frequency.exponentialRampToValueAtTime((pitch || 190) * 0.6, now + 0.12);
    this.env(g, now, 0.16, 0.008, 0.16);
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 0.2);
    this.noise(now, 0.08, 'lowpass', 500, 0.7, 0.07, 0.004);
  },
  // オルゴールの音
  chime(notes, gap) {
    if (!this.ok()) return;
    const ctx = this.ctx;
    let t = ctx.currentTime + 0.02;
    for (const n of notes) {
      const f = 523.25 * Math.pow(2, n / 12);
      [[1, 0.09], [2, 0.025], [3.01, 0.012]].forEach(([m, p]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f * m;
        this.env(g, t, p, 0.004, 1.3 / m);
        o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 1.5);
      });
      t += gap || 0.13;
    }
  },
  whoosh(dur) {
    if (!this.ok()) return;
    const now = this.ctx.currentTime;
    const f = this.noise(now, dur || 1.6, 'bandpass', 500, 1.2, 0.1, 0.6);
    f.frequency.setValueAtTime(400, now);
    f.frequency.exponentialRampToValueAtTime(1800, now + (dur || 1.6));
  },
  // ------------------------------------------------------------------
  // Lyria BGM（追加実装：既存の音には一切触れない。配置設計 DESIGN_d05 準拠）
  // ルーティング: BGM用 GainNode を既存 master の配下に接続。
  // 定数: LOOP_START=0.9, LOOP_END=96.9, BGM_GAIN=0.158,
  //       DUCK_GAIN=0.056（秘密基地完成）, KNIT_DUCK_GAIN=0.079（編む音の連打）
  // ------------------------------------------------------------------
  bgm: {
    url: 'bgm_d05.mp3', base: 0.158, startOffset: 0.4, loopStart: 0.9, loopEnd: 96.9,
    gain: null, src: null, started: false, ducks: {},
  },
  bgmTargetG() {
    let t = this.bgm.base;
    for (const k in this.bgm.ducks) t = Math.min(t, this.bgm.ducks[k].g);
    return t;
  },
  bgmApplyG(tau) {
    if (!this.bgm.gain || !this.ctx) return;
    this.bgm.gain.gain.setTargetAtTime(this.bgmTargetG(), this.ctx.currentTime, tau || 0.08);
  },
  bgmDuckAbs(key, g, attack, hold, release) {
    this.bgm.ducks[key] = { g, exp: Date.now() + (attack + hold) * 1000, rel: release };
    this.bgmApplyG(Math.max(0.02, attack / 3));
    setTimeout(() => this.bgmDuckExpireG(key), (attack + hold) * 1000 + 40);
  },
  bgmDuckExpireG(key) {
    const d = this.bgm.ducks[key]; if (!d) return;
    const remain = d.exp - Date.now();
    if (remain > 30) { setTimeout(() => this.bgmDuckExpireG(key), remain); return; }
    delete this.bgm.ducks[key];
    this.bgmApplyG(Math.max(0.02, d.rel / 3));
  },
  // 秘密基地完成時のダッキング（base.js から呼ばれる）
  duckBgmBase() { this.bgmDuckAbs('base', 0.056, 0.1, 1.4, 1.2); },
  startBgm() {
    const B = this.bgm;
    if (B.started || !this.ctx || !this.master) return;
    B.started = true;
    const ctx = this.ctx;
    try {
      B.gain = ctx.createGain(); B.gain.gain.value = 0;
      B.gain.connect(this.master);
      fetch(B.url).then((r) => { if (!r.ok) throw new Error('http'); return r.arrayBuffer(); })
        .then((ab) => ctx.decodeAudioData(ab))
        .then((buf) => {
          const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
          src.loopStart = B.loopStart; src.loopEnd = Math.min(B.loopEnd, buf.duration);
          src.connect(B.gain); src.start(0, B.startOffset); B.src = src;
          B.gain.gain.setTargetAtTime(this.bgmTargetG(), ctx.currentTime, 0.33);
          window.__lyriaBgm = { started: true, mode: 'webaudio', gainNode: B.gain, ctxState: () => this.ctx && this.ctx.state };
        })
        .catch(() => { B.started = false; B.gain = null; });
    } catch (e) { B.started = false; }
  },
};

// やさしい音：最初のタップで初期化。音は合成して使い回す。
const TIMBRES = {
  // [倍音比, 強さ, 減衰(秒)]
  marimba: { partials: [[1, 1, 0.42], [3.93, 0.32, 0.07], [9.2, 0.05, 0.025]], click: 0.16, dur: 0.85 },
  kalimba: { partials: [[1, 1, 0.7], [2.0, 0.08, 0.25], [5.9, 0.2, 0.05]], click: 0.12, dur: 0.95 },
  glock: { partials: [[1, 1, 0.75], [2.76, 0.26, 0.25], [5.4, 0.1, 0.09], [8.93, 0.05, 0.04]], click: 0.08, dur: 1.0 },
  bass: { partials: [[1, 1, 0.32], [2, 0.25, 0.12], [3.0, 0.1, 0.05]], click: 0.25, dur: 0.7 },
  vibe: { partials: [[1, 1, 1.5], [4, 0.14, 0.3], [10, 0.025, 0.08]], click: 0.0, dur: 2.2 },
};

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Sound {
  constructor() {
    this.ctx = null;
    this.cache = new Map();
    this.active = 0;
    this.ready = false;
    // Lyria BGM 用の状態（追加実装）
    this.bgmStarted = false;
    this.bgmGain = null;
    this.bgmSrc = null;
    this.bgmEl = null;
    this.bgmUseEl = false;
    this.bgmBase = 0.100;
    this.bgmLoopEnd = 50.0;
    this.bgmDucks = {};
    this.bgmHolds = {};
    this._rollOn = false;
  }

  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      const ctx = new AC({ latencyHint: 'interactive' });
      this.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -22; comp.knee.value = 14; comp.ratio.value = 4;
      comp.attack.value = 0.004; comp.release.value = 0.25;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.8);
      comp.connect(master); master.connect(ctx.destination);
      const bus = ctx.createGain(); bus.gain.value = 1;
      bus.connect(comp);
      const verb = ctx.createConvolver();
      verb.buffer = this.makeIR(2.4);
      const wet = ctx.createGain(); wet.gain.value = 0.32;
      bus.connect(verb); verb.connect(wet); wet.connect(comp);
      this.bus = bus;
      this.master = master;
      // スーツケースが転がる「ゴロゴロ」（とても小さく）
      const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const nd = nb.getChannelData(0);
      let last = 0;
      for (let i = 0; i < nd.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = last * 3.2; }
      const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.4;
      const am = ctx.createGain(); am.gain.value = 0.0;
      ns.connect(lp); lp.connect(am); am.connect(comp);
      ns.start();
      this.rumble = am;
      // iOS のための無音
      const b = ctx.createBuffer(1, 1, 22050);
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
      this.ready = true;
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
      });
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
    this.startBgm();
  }
  // ------------------------------------------------------------------
  // Lyria BGM（追加実装：既存の音には一切触れない。配置設計 DESIGN_d02 準拠）
  // 採用ファイルは編集版 bgm_d02.mp3（Cメジャーへ -2半音移調＋120→80 BPM、
  // 0〜50.0秒切り抜き＋正規化済み）。ファイルの中身を bgm_d02_alt.mp3
  // （無編集 0〜20.5秒）に差し替えれば、ループ終端は実尺で自動的に
  // 20.5秒へ切り替わる（loopEnd = min(50.0, buf.duration)）。
  // ルーティング: bgmGain を master／comp を通さず ctx.destination へ直結。
  // 基準ゲイン 0.100（-20.0 dB）。
  // ------------------------------------------------------------------
  startBgm() {
    if (this.bgmStarted || !this.ctx) return;
    this.bgmStarted = true;
    const ctx = this.ctx;
    try {
      const g = ctx.createGain(); g.gain.value = 0;
      g.connect(ctx.destination);
      this.bgmGain = g;
      fetch('bgm_d02.mp3').then((r) => { if (!r.ok) throw new Error('http'); return r.arrayBuffer(); })
        .then((ab) => ctx.decodeAudioData(ab))
        .then((buf) => {
          const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
          src.loopStart = 0; src.loopEnd = Math.min(this.bgmLoopEnd, buf.duration);
          src.connect(g); src.start(0, 0); this.bgmSrc = src;
          g.gain.setTargetAtTime(this.bgmTarget(), ctx.currentTime, 0.33);
          window.__lyriaBgm = { started: true, mode: 'webaudio', gainNode: g, ctxState: () => this.ctx && this.ctx.state };
        })
        .catch(() => this.bgmStartElement());
    } catch (e) { this.bgmStartElement(); }
  }
  bgmStartElement() {
    // file:// 直開き等で fetch が失敗した場合のフォールバック（設計書 §6）
    try {
      const a = new Audio(); a.preload = 'auto'; a.src = 'bgm_d02.mp3'; a.volume = 0;
      const end = this.bgmLoopEnd;
      a.addEventListener('timeupdate', () => { if (a.currentTime >= end) { try { a.currentTime = 0; } catch (e) {} } });
      this.bgmEl = a; this.bgmUseEl = true;
      const p = a.play();
      const done = () => { a.volume = Math.min(1, this.bgmTarget()); window.__lyriaBgm = { started: true, mode: 'element', el: a }; };
      if (p && p.then) p.then(done).catch(() => {}); else done();
    } catch (e) { /* BGM がなくても遊べる */ }
  }
  bgmTarget() {
    let t = this.bgmBase;
    for (const k in this.bgmDucks) t = Math.min(t, this.bgmDucks[k].g);
    for (const k in this.bgmHolds) t = Math.min(t, this.bgmHolds[k]);
    return t;
  }
  bgmApply(tau) {
    const t = this.bgmTarget();
    if (this.bgmUseEl) { if (this.bgmEl) this.bgmEl.volume = Math.min(1, t); return; }
    if (!this.bgmGain || !this.ctx) return;
    this.bgmGain.gain.setTargetAtTime(t, this.ctx.currentTime, tau || 0.08);
  }
  bgmDuck(key, db, attack, hold, release) {
    if (!this.bgmGain && !this.bgmUseEl) return;
    this.bgmDucks[key] = { g: this.bgmBase * Math.pow(10, db / 20), exp: Date.now() + (attack + hold) * 1000, rel: release };
    this.bgmApply(Math.max(0.02, attack / 3));
    setTimeout(() => this.bgmDuckExpire(key), (attack + hold) * 1000 + 40);
  }
  bgmDuckExpire(key) {
    const d = this.bgmDucks[key]; if (!d) return;
    const remain = d.exp - Date.now();
    if (remain > 30) { setTimeout(() => this.bgmDuckExpire(key), remain); return; }
    delete this.bgmDucks[key];
    this.bgmApply(Math.max(0.02, d.rel / 3));
  }
  bgmHoldSet(key, gainVal, tau) {
    if (gainVal === null || gainVal === undefined) {
      if (key in this.bgmHolds) { delete this.bgmHolds[key]; this.bgmApply(tau || 0.2); }
      return;
    }
    const isNew = !(key in this.bgmHolds);
    this.bgmHolds[key] = gainVal;
    if (isNew) this.bgmApply(tau || 0.1);
  }

  setRumble(n) {
    if (!this.rumble) return;
    const v = Math.min(0.16, n * 0.018);
    this.rumble.gain.setTargetAtTime(v, this.ctx.currentTime, 0.4);
    // ゴロゴロ再生中は BGM を -3.0 dB ダッキング（設計書 §4）
    const on = n > 0;
    if (on !== this._rollOn) {
      this._rollOn = on;
      if (on) this.bgmHoldSet('roll', this.bgmBase * Math.pow(10, -3.0 / 20), 0.083);
      else this.bgmHoldSet('roll', null, 0.27);
    }
  }

  whenRunning(fn) {
    if (this.running) { fn(); return; }
    if (!this.ctx) return;
    this.ctx.resume().then(() => fn()).catch(() => {});
  }

  get now() { return this.ctx ? this.ctx.currentTime : 0; }
  get running() { return this.ctx && this.ctx.state === 'running'; }

  makeIR(sec) {
    const ctx = this.ctx, sr = ctx.sampleRate, n = Math.floor(sr * sec);
    const buf = ctx.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const env = Math.pow(1 - i / n, 2.2) * Math.exp(-t * 1.6);
        lp = lp * 0.55 + (Math.random() * 2 - 1) * 0.45;
        d[i] = lp * env * (t < 0.012 ? t / 0.012 : 1);
      }
    }
    return buf;
  }

  synth(timbre, freq) {
    const T = TIMBRES[timbre];
    const ctx = this.ctx, sr = ctx.sampleRate, n = Math.floor(sr * T.dur);
    const buf = ctx.createBuffer(1, n, sr);
    const d = buf.getChannelData(0);
    let sum = 0;
    for (const [ratio, amp, tau] of T.partials) {
      const f = freq * ratio;
      if (f > sr * 0.42) continue;
      sum += amp;
      const w = 2 * Math.PI * f / sr;
      const k = Math.exp(-1 / (tau * sr));
      const c2 = 2 * Math.cos(w);
      let s1 = Math.sin(-w), s2 = Math.sin(-2 * w), env = amp;
      for (let i = 0; i < n; i++) {
        const s0 = c2 * s1 - s2; s2 = s1; s1 = s0;
        d[i] += s0 * env;
        env *= k;
      }
    }
    const norm = 0.8 / Math.max(1, sum);
    const att = Math.floor(sr * 0.003), fade = Math.floor(sr * Math.min(0.3, T.dur * 0.15));
    for (let i = 0; i < n; i++) {
      let g = norm;
      if (i < att) g *= i / att;
      if (i > n - fade) g *= (n - i) / fade;
      d[i] *= g;
    }
    // 車輪が溝に落ちる「カタッ」
    if (T.click > 0) {
      const cn = Math.floor(sr * 0.012);
      let prev = 0, env = T.click;
      const k = Math.exp(-1 / (0.0025 * sr));
      for (let i = 0; i < cn; i++) {
        const r = Math.random() * 2 - 1;
        d[i] += (r - prev) * env * 0.5;
        prev = r; env *= k;
      }
    }
    return buf;
  }

  buf(timbre, midi) {
    const key = timbre + midi;
    let b = this.cache.get(key);
    if (!b) { b = this.synth(timbre, mtof(midi)); this.cache.set(key, b); }
    return b;
  }

  play(timbre, midi, when, gain = 0.15, pan = 0) {
    if (!this.ready || !this.running) return;
    if (this.active > 56) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.buf(timbre, midi);
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    let p = null;
    if (ctx.createStereoPanner) {
      p = ctx.createStereoPanner();
      p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
      g.connect(p); p.connect(this.bus);
    } else g.connect(this.bus);
    src.start(Math.max(when, ctx.currentTime));
    this.active++;
    src.onended = () => { this.active--; src.disconnect(); g.disconnect(); if (p) p.disconnect(); };
  }

  // タイルを裏返す音：「ポン」…「コトン」
  flipSound(pan) {
    if (!this.ready || !this.running) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(760, t + 0.09);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.08, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
    let p = null;
    if (ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = pan * 0.7; o.connect(g); g.connect(p); p.connect(this.bus); }
    else { o.connect(g); g.connect(this.bus); }
    o.start(t); o.stop(t + 0.2);
    o.onended = () => { o.disconnect(); g.disconnect(); if (p) p.disconnect(); };
    this.play('marimba', 50, t + 0.5, 0.16, pan * 0.7);
  }

  // 空港のアナウンスのチャイム
  chime() {
    if (!this.ready || !this.running) return;
    const t = this.ctx.currentTime + 0.05;
    const notes = [72, 76, 79, 84];
    notes.forEach((m, i) => this.play('vibe', m, t + i * 0.42, 0.12, 0));
    this.bgmDuck('chime', -9.0, 0.08, 1.6, 1.2);
  }
}

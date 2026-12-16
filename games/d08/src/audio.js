// やさしい音：最初のタップで WebAudio を初期化。音階はペンタトニックで、どれが重なっても濁らない
const PENTA = [0, 2, 4, 7, 9];
// Lyria BGM 定数（配置設計 DESIGN_d08 §6）
const BGM_URL = 'assets/bgm.mp3';
const BGM_BASE = 0.39;
const BGM_DUCK = 0.138;
const noteHz = (i, base = 523.25) => {
  const oct = Math.floor(i / 5), k = ((i % 5) + 5) % 5;
  return base * Math.pow(2, oct + PENTA[k] / 12);
};

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.lastPlip = 0;
    this.padNodes = null;
    this.bgmStarted = false;
    this.bgmGain = null;
    this.bgmSrc = null;
    this.ringDucked = false;
  }
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        this.ctx = ctx;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -18; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.master = ctx.createGain();
        this.master.gain.value = 0.32;
        this.master.connect(comp);
        // iOS の解錠用に無音を一度鳴らす
        const b = ctx.createBuffer(1, 1, 22050);
        const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
        this.noise = this.makeNoise();
        this.startAmbient();
        this.startBgm(BGM_URL);
      }
      if (this.ctx && !this.bgmStarted) this.startBgm(BGM_URL);
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { /* 音が出なくても遊べる */ }
  }
  // Lyria BGM（追加実装：既存の音には一切触れない。配置設計 DESIGN_d08 準拠）
  // BGM用 GainNode を既存 master の配下に接続し、合算で -18.0 dB にする。
  // ループ 6.4〜108.8秒。魚の輪イベント中は setRingDuck で -9.0 dB に下げる。
  startBgm(url) {
    if (this.bgmStarted || !this.ctx) return;
    this.bgmStarted = true;
    const ctx = this.ctx;
    try {
      const g = ctx.createGain();
      g.gain.value = this.ringDucked ? BGM_DUCK : BGM_BASE;
      g.connect(this.master);
      this.bgmGain = g;
      fetch(url).then((r) => { if (!r.ok) throw new Error('http'); return r.arrayBuffer(); })
        .then((ab) => ctx.decodeAudioData(ab))
        .then((buf) => {
          const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
          src.loopStart = 6.4; src.loopEnd = Math.min(108.8, buf.duration);
          src.connect(g); src.start(0, 0); this.bgmSrc = src;
          window.__lyriaBgm = { started: true, mode: 'webaudio', gainNode: g, ctxState: () => this.ctx && this.ctx.state };
        })
        .catch(() => { this.bgmStarted = false; this.bgmGain = null; });
    } catch (e) { this.bgmStarted = false; }
  }
  setRingDuck(active) {
    this.ringDucked = !!active;
    if (!this.bgmGain || !this.ctx) return;
    const t = this.ctx.currentTime;
    const target = active ? BGM_DUCK : BGM_BASE;
    this.bgmGain.gain.cancelScheduledValues(t);
    this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, t);
    this.bgmGain.gain.linearRampToValueAtTime(target, t + (active ? 0.35 : 3.0));
  }
  get ok() { return this.ctx && this.ctx.state === 'running'; }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  makeNoise() {
    const ctx = this.ctx, len = ctx.sampleRate * 2;
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  // 水の中のかすかなざわめき
  startAmbient() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const g = ctx.createGain(); g.gain.value = 0.05;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.08;
    const lg = ctx.createGain(); lg.gain.value = 0.02;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start(); lfo.start();
  }
  env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  // ぽこっ（泡）
  bubble(vol = 0.25, pitch = 1, delay = 0) {
    if (!this.ok) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(260 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(820 * pitch, t + 0.09);
    const g = ctx.createGain(); this.env(g, t, 0.006, vol, 0.13);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.2);
  }
  // 鈴のような音
  bell(i, vol = 0.18, delay = 0, dur = 1.3) {
    if (!this.ok) return;
    const ctx = this.ctx, t = ctx.currentTime + delay, f = noteHz(i);
    const g = ctx.createGain(); this.env(g, t, 0.008, vol, dur);
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2.005;
    const g2 = ctx.createGain(); g2.gain.value = 0.18;
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.master);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
  }
  // ふわっ（砂けむり）
  puff(vol = 0.16) {
    if (!this.ok) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.7;
    const g = ctx.createGain(); this.env(g, t, 0.03, vol, 0.35);
    s.connect(bp); bp.connect(g); g.connect(this.master);
    s.start(t, Math.random()); s.stop(t + 0.45);
  }
  plip() {
    if (!this.ok) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPlip < 0.5) return;
    this.lastPlip = now;
    this.bubble(0.05, 1.6 + Math.random() * 0.4);
  }
  fishCome() { const k = Math.floor(Math.random() * 5); this.bell(5 + k, 0.17); this.bubble(0.12, 1.2, 0.12); }
  turtle() { this.bell(0, 0.2, 0, 1.8); this.bell(2, 0.14, 0.18, 1.6); }
  star() { this.bell(8, 0.12, 0); this.bell(10, 0.1, 0.1); }
  shell() { this.bell(6, 0.13); this.bell(4, 0.1, 0.12); this.bubble(0.1, 1.4, 0.05); }
  chest() { for (let i = 0; i < 7; i++) this.bubble(0.14, 0.8 + i * 0.12 + Math.random() * 0.05, 0.08 + i * 0.11); this.bell(3, 0.1, 0); }
  // 輪ができる合図：上がっていく音のつらなり＋やわらかな和音
  ring() {
    if (!this.ok) return;
    [0, 1, 2, 3, 4, 5, 6, 7].forEach((k, i) => this.bell(k + 2, 0.11, i * 0.13, 1.6));
    const ctx = this.ctx, t = ctx.currentTime + 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 2.5);
    g.gain.setValueAtTime(0.05, t + 14);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 20);
    g.connect(this.master);
    [261.63, 329.63, 392.0, 523.25].forEach((f) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 8;
      o.connect(g); o.start(t); o.stop(t + 20.5);
    });
  }
}

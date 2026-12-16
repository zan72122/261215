'use strict';
// 効果音（すべて WebAudio で合成。最初のタッチで初期化。音量は小さめ）
(function () {
  const G = window.G;
  const A = G.audio = { ctx: null, master: null, ok: false };

  function unlock() {
    // iPad の Safari で確実に音が出るよう、無音を一度鳴らす
    try {
      const b = A.ctx.createBuffer(1, 1, 22050);
      const s = A.ctx.createBufferSource(); s.buffer = b; s.connect(A.ctx.destination); s.start(0);
    } catch (e) { /* なし */ }
    if (A.ctx.state === 'suspended' && A.ctx.resume) A.ctx.resume();
  }

  A.init = function () {
    if (A.ctx) {
      if (A.ctx.state !== 'running') unlock();
      A.startBgm();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    let ctx;
    try { ctx = new AC(); } catch (e) { return; }
    A.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 4;
    comp.attack.value = 0.005; comp.release.value = 0.2;
    A.master = ctx.createGain();
    A.master.gain.setValueAtTime(0.0001, ctx.currentTime);
    A.master.gain.exponentialRampToValueAtTime(0.45, ctx.currentTime + 0.6);
    A.master.connect(comp); comp.connect(ctx.destination);

    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = b * 0.6 + w * 0.4; d[i] = b * 1.4; }
    A.noise = buf;

    // 転がすときの「ごろごろ」：ずっと鳴らして音量だけ動かす
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 0.8;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(lp); lp.connect(hp); hp.connect(g); g.connect(A.master); src.start();
    A.rollGain = g; A.rollLP = lp;
    unlock();
    A.ok = true;
    A.startBgm();
  };

  // ------------------------------------------------------------------
  // Lyria BGM（追加実装：既存の音には一切触れない。配置設計 DESIGN_d03 準拠）
  // ルーティング: bgmGain を master／comp を通さず ctx.destination へ直結。
  // ループ 8.9〜75.1秒、基準ゲイン 0.126（-18.0 dB）。
  // ------------------------------------------------------------------
  const BGM = {
    url: 'bgm_d03.mp3', base: 0.126, startOffset: 0, loopStart: 8.9, loopEnd: 75.1,
    gain: null, src: null, buf: null, started: false, el: null, useEl: false,
    ducks: {}, holds: {}, stopped: false,
  };
  function bgmTarget() {
    if (BGM.stopped) return 0;
    let t = BGM.base;
    for (const k in BGM.ducks) t = Math.min(t, BGM.ducks[k].g);
    for (const k in BGM.holds) t = Math.min(t, BGM.holds[k]);
    return t;
  }
  function bgmApply(tau) {
    const t = bgmTarget();
    if (BGM.useEl) { if (BGM.el) BGM.el.volume = Math.min(1, t); return; }
    if (!BGM.gain || !A.ctx) return;
    BGM.gain.gain.setTargetAtTime(t, A.ctx.currentTime, tau || 0.08);
  }
  function bgmDuck(key, db, attack, hold, release) {
    BGM.ducks[key] = { g: BGM.base * Math.pow(10, db / 20), exp: Date.now() + (attack + hold) * 1000, rel: release };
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
  A.bgmDuckWake = function () { bgmDuck('wake', -6.0, 0.08, 1.0, 1.0); };
  A.startBgm = function () {
    if (BGM.started || !A.ctx) return;
    BGM.started = true;
    const ctx = A.ctx;
    try {
      BGM.gain = ctx.createGain(); BGM.gain.gain.value = 0;
      BGM.gain.connect(ctx.destination);
      fetch(BGM.url).then((r) => { if (!r.ok) throw new Error('http'); return r.arrayBuffer(); })
        .then((ab) => ctx.decodeAudioData(ab))
        .then((buf) => {
          BGM.buf = buf;
          const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
          src.loopStart = BGM.loopStart; src.loopEnd = Math.min(BGM.loopEnd, buf.duration);
          src.connect(BGM.gain); src.start(0, BGM.startOffset); BGM.src = src;
          BGM.gain.gain.setTargetAtTime(bgmTarget(), ctx.currentTime, 0.33);
          window.__lyriaBgm = { started: true, mode: 'webaudio', gainNode: BGM.gain, ctxState: () => A.ctx && A.ctx.state };
        })
        .catch(() => bgmStartElement());
    } catch (e) { bgmStartElement(); }
  };
  function bgmStartElement() {
    // file:// 直開き等で fetch が失敗した場合のフォールバック（設計書 §6）
    try {
      const a = new Audio(); a.preload = 'auto'; a.src = BGM.url; a.volume = 0;
      a.addEventListener('timeupdate', () => { if (a.currentTime >= BGM.loopEnd) { try { a.currentTime = BGM.loopStart; } catch (e) {} } });
      BGM.el = a; BGM.useEl = true;
      const p = a.play();
      const done = () => { a.volume = Math.min(1, bgmTarget()); window.__lyriaBgm = { started: true, mode: 'element', el: a }; };
      if (p && p.then) p.then(done).catch(() => {}); else done();
    } catch (e) { /* BGM がなくても遊べる */ }
  }

  const now = () => A.ctx.currentTime;

  function env(g, t, peak, a, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  A.roll = function (level) {
    if (!A.ok) return;
    const t = now();
    A.rollGain.gain.setTargetAtTime(level * 0.2, t, 0.05);
    A.rollLP.frequency.setTargetAtTime(260 + level * 420, t, 0.08);
  };

  // 包丁が板に当たる「トン」
  A.knock = function (big) {
    if (!A.ok) return;
    const ctx = A.ctx, t = now();
    const o = ctx.createOscillator(); o.type = 'sine';
    const f = big ? 190 : 230;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.09);
    const g = ctx.createGain(); env(g, t, 0.26, 0.003, 0.15);
    o.connect(g); g.connect(A.master); o.start(t); o.stop(t + 0.2);
    const n = ctx.createBufferSource(); n.buffer = A.noise;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 1.4;
    const g2 = ctx.createGain(); env(g2, t, 0.16, 0.002, 0.04);
    n.connect(bp); bp.connect(g2); g2.connect(A.master); n.start(t, Math.random() * 1.5); n.stop(t + 0.06);
  };

  // ねこが生まれる「ぽこ」
  A.pop = function (small) {
    if (!A.ok) return;
    const ctx = A.ctx, t = now();
    const o = ctx.createOscillator(); o.type = 'sine';
    const f = small ? 820 : 520;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.7, t + 0.06);
    const g = ctx.createGain(); env(g, t, 0.1, 0.006, 0.1);
    o.connect(g); g.connect(A.master); o.start(t); o.stop(t + 0.15);
    bgmDuck('candy', -3.0, 0.05, 0.5, 0.7);
  };

  // いっせいに目をあける「きらん」
  A.chime = function () {
    if (!A.ok) return;
    const ctx = A.ctx, t = now();
    [[1318.5, 0], [1760, 0.07], [2637, 0.14]].forEach(([f, dt]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = ctx.createGain(); env(g, t + dt, 0.07, 0.01, 1.3);
      o.connect(g); g.connect(A.master); o.start(t + dt); o.stop(t + dt + 1.5);
    });
    bgmDuck('wake', -6.0, 0.08, 1.0, 1.0);
  };

  // 「にゃ」：のこぎり波を声道っぽいフィルターに通す
  A.meow = function (kitten) {
    if (!A.ok) return;
    const ctx = A.ctx, t = now() + 0.01;
    const dur = kitten ? G.rand(0.34, 0.44) : G.rand(0.55, 0.7);
    const f0 = (kitten ? 740 : 430) * G.rand(0.92, 1.08);
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 0.82, t);
    o.frequency.linearRampToValueAtTime(f0 * 1.12, t + dur * 0.35);
    o.frequency.linearRampToValueAtTime(f0 * 0.78, t + dur);
    const vib = ctx.createOscillator(); vib.frequency.value = 6; const vg = ctx.createGain(); vg.gain.value = f0 * 0.015;
    vib.connect(vg); vg.connect(o.frequency);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.5;
    bp.frequency.setValueAtTime(650, t);
    bp.frequency.linearRampToValueAtTime(1500, t + dur * 0.35);
    bp.frequency.linearRampToValueAtTime(800, t + dur);
    const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.Q.value = 5; bp2.frequency.value = kitten ? 3000 : 2500;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.06);
    g.gain.setValueAtTime(0.16, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = ctx.createGain(); g2.gain.value = 0.35;
    o.connect(bp); bp.connect(lp); o.connect(bp2); bp2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(A.master);
    o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
    bgmDuck('meow', -4.0, 0.03, 0.4, 0.6);
  };

  // ガラス瓶に入る「ちん」
  A.glass = function (pitch) {
    if (!A.ok) return;
    const ctx = A.ctx, t = now();
    const f = 2200 * (pitch || 1);
    [[f, 0.05], [f * 2.76, 0.02]].forEach(([fr, v]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fr;
      const g = ctx.createGain(); env(g, t, v, 0.003, 0.5);
      o.connect(g); g.connect(A.master); o.start(t); o.stop(t + 0.6);
    });
  };

  // ふたの「ことん」
  A.lid = function () {
    if (!A.ok) return;
    const ctx = A.ctx, t = now();
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.08);
    const g = ctx.createGain(); env(g, t, 0.1, 0.003, 0.12);
    o.connect(g); g.connect(A.master); o.start(t); o.stop(t + 0.18);
  };

  // 打ち粉をまく「さらさら」
  A.sprinkle = function (dur) {
    if (!A.ok) return;
    const ctx = A.ctx, t = now();
    const n = ctx.createBufferSource(); n.buffer = A.noise;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.035, t + 0.15);
    g.gain.setValueAtTime(0.035, t + dur - 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(hp); hp.connect(g); g.connect(A.master); n.start(t, 0); n.stop(t + dur + 0.05);
  };

  // ねむるときの小さな「すう」
  A.sleep = function () {
    if (!A.ok) return;
    const ctx = A.ctx, t = now();
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(660, t); o.frequency.exponentialRampToValueAtTime(440, t + 0.6);
    const g = ctx.createGain(); env(g, t, 0.05, 0.15, 0.6);
    o.connect(g); g.connect(A.master); o.start(t); o.stop(t + 0.9);
    bgmDuck('sleep', -6.0, 0.1, 1.5, 1.2);
  };
})();

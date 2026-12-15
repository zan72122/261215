// やさしい効果音（WebAudio で合成）。最初のタップで初期化。
'use strict';
var SND = (function () {
  var ctx = null, master = null, noiseBuf = null, verb = null, stretch = null;
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0.5;
    master.connect(comp); comp.connect(ctx.destination);
    // 簡易の残響
    verb = ctx.createDelay(1.0); verb.delayTime.value = 0.13;
    var fb = ctx.createGain(); fb.gain.value = 0.32;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    var vg = ctx.createGain(); vg.gain.value = 0.35;
    verb.connect(lp); lp.connect(fb); fb.connect(verb); lp.connect(vg); vg.connect(master);
    var len = ctx.sampleRate * 1.0;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // iOS の無音解除
    var b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
    s.buffer = b; s.connect(ctx.destination); s.start(0);
  }
  function ok() { return ctx && ctx.state === 'running'; }
  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function tone(freq, t, dur, vol, type, toVerb, f2) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    env(g, t, 0.006, vol, dur);
    o.connect(g); g.connect(master);
    if (toVerb) g.connect(verb);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(t, dur, vol, type, freq, q, toVerb, f2) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf;
    var f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1;
    if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    var g = ctx.createGain();
    env(g, t, 0.003, vol, dur);
    s.connect(f); f.connect(g); g.connect(master);
    if (toVerb) g.connect(verb);
    s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.05);
  }
  // ぽちゃ（ビーズ）
  function plop(kind) {
    if (!ok()) return;
    var t = ctx.currentTime + 0.005;
    if (kind === 'paper') {
      noise(t, 0.09, 0.10, 'lowpass', 1400, 0.7);
      tone(180, t, 0.08, 0.05, 'sine', false, 120);
    } else {
      var f = 520 + Math.random() * 180;
      tone(f, t, 0.12, 0.13, 'sine', true, f * 0.55);
      noise(t, 0.04, 0.05, 'bandpass', 2200, 2);
    }
  }
  // 注ぐ音（にゅるにゅる）
  var pourNode = null;
  function pour(on) {
    if (!ok()) return;
    if (on && !pourNode) {
      var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; f.Q.value = 3;
      var g = ctx.createGain(); g.gain.value = 0.0;
      g.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 0.2);
      var lfo = ctx.createOscillator(); lfo.frequency.value = 5.5;
      var lg = ctx.createGain(); lg.gain.value = 140;
      lfo.connect(lg); lg.connect(f.frequency);
      s.connect(f); f.connect(g); g.connect(master);
      s.start(); lfo.start();
      pourNode = { s: s, g: g, lfo: lfo };
    } else if (!on && pourNode) {
      var p = pourNode; pourNode = null;
      p.g.gain.cancelScheduledValues(ctx.currentTime);
      p.g.gain.setValueAtTime(p.g.gain.value, ctx.currentTime);
      p.g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
      p.s.stop(ctx.currentTime + 0.3); p.lfo.stop(ctx.currentTime + 0.3);
    }
  }
  // ぺりぺり（剥がれる細かい音）
  function crackle(n, intensity) {
    if (!ok()) return;
    var t = ctx.currentTime;
    for (var i = 0; i < n; i++) {
      var tt = t + Math.random() * 0.05;
      noise(tt, 0.006 + Math.random() * 0.012, 0.03 + 0.07 * intensity * Math.random(), 'bandpass', 1500 + Math.random() * 3000, 3);
    }
  }
  // むにーっと伸びる音
  function stretchTone(level) {
    if (!ok()) return;
    if (!stretch) {
      var o = ctx.createOscillator(); o.type = 'triangle';
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
      var g = ctx.createGain(); g.gain.value = 0;
      var vib = ctx.createOscillator(); vib.frequency.value = 6;
      var vg = ctx.createGain(); vg.gain.value = 6;
      vib.connect(vg); vg.connect(o.frequency);
      o.connect(f); f.connect(g); g.connect(master);
      o.start(); vib.start();
      stretch = { o: o, g: g };
    }
    var now = ctx.currentTime;
    stretch.g.gain.setTargetAtTime(0.06 * level, now, 0.06);
    stretch.o.frequency.setTargetAtTime(170 + 160 * level, now, 0.08);
  }
  // ぴんっ（糸が切れる）
  function snap() {
    if (!ok()) return;
    var t = ctx.currentTime;
    var f = 1300 + Math.random() * 900;
    tone(f, t, 0.09, 0.05, 'sine', true, f * 1.3);
    noise(t, 0.02, 0.04, 'highpass', 3000, 1);
  }
  // ぺりっ（最後に剥がれる）
  function release() {
    if (!ok()) return;
    var t = ctx.currentTime;
    noise(t, 0.22, 0.16, 'bandpass', 900, 1.5, true, 3800);
    tone(330, t + 0.05, 0.5, 0.06, 'sine', true, 660);
  }
  function whoosh() {
    if (!ok()) return;
    var t = ctx.currentTime;
    noise(t, 1.2, 0.06, 'bandpass', 400, 0.8, false, 1200);
  }
  // ぺたっ（窓に貼る）
  function stick() {
    if (!ok()) return;
    var t = ctx.currentTime;
    tone(150, t, 0.14, 0.16, 'sine', false, 90);
    noise(t, 0.05, 0.07, 'lowpass', 1000, 1);
  }
  // 光が床に落ちたときの和音
  function chime() {
    if (!ok()) return;
    var t = ctx.currentTime + 0.05;
    var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    for (var i = 0; i < notes.length; i++) tone(notes[i], t + i * 0.16, 1.6, 0.045, 'sine', true);
  }
  function bell(k) {
    if (!ok()) return;
    var t = ctx.currentTime;
    var scale = [783.99, 880, 1046.5, 1174.7, 1318.5, 1568];
    var f = scale[(k || 0) % scale.length];
    tone(f, t, 1.0, 0.05, 'sine', true);
    tone(f * 2.01, t, 0.5, 0.015, 'sine', true);
  }
  function tick() {
    if (!ok()) return;
    var t = ctx.currentTime;
    tone(1900, t, 0.06, 0.025, 'sine', true, 2400);
  }
  return {
    init: init, plop: plop, pour: pour, crackle: crackle, stretchTone: stretchTone, snap: snap,
    release: release, whoosh: whoosh, stick: stick, chime: chime, bell: bell, tick: tick,
    ready: function () { return !!ctx; }
  };
})();

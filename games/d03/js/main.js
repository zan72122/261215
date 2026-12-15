'use strict';
// 進行・入力・描画
(function () {
  const G = window.G;
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const SPEED = parseFloat(G.qs.get('speed')) || 1;

  let W = 0, H = 0, dpr = 1, k = 1, L = null, bg = null, jarSpr = null;
  let dprCap = G.qs.has('hq') ? 2 : 2;
  let time = 0;

  // 柄の順番（毎回ちがうねこ）
  const types = G.CAT_TYPES.slice();
  for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
  if (G.qs.has('type')) { const ti = types.findIndex((t) => t.id === G.qs.get('type')); if (ti > 0) types.unshift(types.splice(ti, 1)[0]); }

  const st = {
    phase: 'roll', t: 0, round: 0,
    rod: null, cats: [], flying: [], jars: [],
    lastInput: -99, lastRoll: -99,
    demoDone: false, demo: null, cut: null, arrive: null,
    rollLevel: 0, fullT: 0,
  };
  window.__d03 = { st, get L() { return L; }, G };

  function curType() { return types[st.round % types.length]; }

  // ---------- 画面サイズ ----------
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(dprCap, window.devicePixelRatio || 1);
    k = Math.min(H / 834, W / 1112);
    const Wd = W / k, Hd = H / k;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    G.PX = k * dpr;
    const old = L;
    L = G.computeLayout(Wd, Hd);
    G.L = L;
    bg = G.scene.bake(L, k * dpr);
    G.scene.buildNoren(L);
    G.scene.buildSun(L);
    jarSpr = G.buildJarSprites(L.JW, L.JH, Math.min(2.5, k * dpr));
    if (!st.jars.length) {
      for (let i = 0; i < L.jarSlots.length; i++) st.jars.push(new G.Jar(i, L, jarSpr));
    }
    for (const j of st.jars) { j.place(L); j.spr = jarSpr; }
    G.fx.initPowder(L);
    if (st.rod) st.rod.base = L.rodBase;
    if (old) {
      const sx = L.Wd / old.Wd;
      for (const c of st.cats) {
        c.x *= sx; c.y += L.formY - old.formY;
        if (c.state === 'born') { c.bx1 *= sx; c.by1 += L.formY - old.formY; c.bx0 *= sx; c.by0 += L.rodBase - old.rodBase; }
      }
    }
  }

  // ---------- 入力 ----------
  const pointers = new Map();
  function toD(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
  }
  function canRoll() { return (st.phase === 'roll' || st.phase === 'demo') && st.rod && st.rod.n > 0; }
  function nearRod(x, y) {
    const rod = st.rod;
    if (!rod || rod.n === 0) return false;
    if (x < rod.x0 - 40 || x > rod.right + 50) return false;
    const r = rod.rAt(x);
    return Math.abs(y - (rod.base - r)) < r + 70;
  }
  function catAt(x, y) {
    for (let i = st.cats.length - 1; i >= 0; i--) if (st.cats[i].state === 'stand' && st.cats[i].hit(x, y)) return st.cats[i];
    return null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    G.audio.init();
    const [x, y] = toD(e);
    const p = { id: e.pointerId, x, y, px: x, py: y, x0: x, y0: y, t0: time, moved: 0, acc: 0, dy: 0, mode: 'tap' };
    if (canRoll() && nearRod(x, y)) {
      p.mode = 'roll';
      if (st.phase === 'demo') endDemo(true);
    } else if (y > L.boardTop + 12 && !catAt(x, y)) {
      p.mode = 'draw';
    }
    pointers.set(e.pointerId, p);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* なし */ }
    st.lastInput = time;
  }, { passive: false });

  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const [x, y] = toD(e);
    const dx = x - p.x, dy = y - p.y;
    const d = Math.hypot(dx, dy);
    p.moved += d;
    if (p.mode !== 'roll' && canRoll() && nearRod(x, y) && p.moved > 6) {
      p.mode = 'roll';
      if (st.phase === 'demo') endDemo(true);
    }
    if (p.mode === 'roll') { p.acc += d; p.dy += dy; st.lastRoll = time; }
    else if (p.mode === 'draw' || (p.mode === 'tap' && p.moved > 16 && y > L.boardTop + 12)) {
      p.mode = 'draw';
      if (y > L.boardTop + 8 && p.y > L.boardTop + 8) G.fx.powderLine(L, p.x, p.y, x, y);
    }
    p.px = p.x; p.py = p.y; p.x = x; p.y = y;
    st.lastInput = time;
  }, { passive: false });

  function up(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    st.lastInput = time;
    if (p.mode === 'roll') st.lastRoll = time;
    if (p.moved < 18 && time - p.t0 < 0.6) tap(p.x, p.y);
  }
  canvas.addEventListener('pointerup', (e) => { G.audio.init(); up(e); });
  document.addEventListener('touchend', () => G.audio.init(), { passive: true });
  canvas.addEventListener('pointercancel', up);
  document.addEventListener('touchstart', (e) => { if (e.target === canvas) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  function tap(x, y) {
    if (canRoll() && nearRod(x, y)) {
      st.rod.rollAt(x, 70, 24, maxLen());
      G.fx.powderRoll(L, x, st.rod.base + 1, 40);
      G.audio.pop(false);
      st.lastRoll = time;
      return;
    }
    const c = catAt(x, y);
    if (c) {
      c.poke();
      if (st.phase === 'awake') st.awakeExtra = Math.min(4, (st.awakeExtra || 0) + 0.8);
      return;
    }
    for (const j of st.jars) if (j.hit(x, y) && j.wake()) return;
  }

  // ---------- 進行 ----------
  function newRod(offscreen) {
    const rod = new G.Rod(L, curType());
    if (offscreen) rod.x0 = L.Wd + 60;
    return rod;
  }

  function setPhase(ph) { st.phase = ph; st.t = 0; }

  function startDemo() {
    const rod = st.rod;
    const span = rod.total;
    st.demo = { t: 0, dur: G.rand(3.4, 4.8), c: rod.x0 + span * G.rand(0.25, 0.75), pow: G.rand(3, 6.5) };
    setPhase('demo');
  }
  function endDemo(byChild) {
    if (!st.demo) return;
    st.demo.leaving = true; st.demo.leaveT = 0;
    st.demoDone = true;
    st.demoGhost = st.demo; st.demo = null;
    setPhase('roll');
    st.lastRoll = byChild ? time : time;
  }

  function startCut() {
    const rod = st.rod;
    const slices = rod.computeSlices(18);
    // 左から右の順（棒の並びのまま）で家族の並びを決める
    const ltr = slices.slice().reverse();
    const lay = G.layoutFamily(ltr, L);
    const n = slices.length;
    st.cut = {
      slices, n, i: 0, t: 0, slots: lay.slots, fs: lay.fs,
      kx: L.Wd + 160, ky: rod.base - 2 * rod.R0 - 60, prevX: L.Wd + 160, hit: false, done: false, leaveT: 0,
      maxR: Math.max(...slices.map((s) => s.r)),
    };
    st.cats = [];
    st.rollTime = 0;
    setPhase('cut');
  }

  function spawnSlice(i) {
    const c = st.cut, rod = st.rod;
    const sl = c.slices[i];
    const xR = rod.right;
    rod.removeRightMass(sl.mass);
    const slot = c.slots[c.n - 1 - i];
    const cat = new G.Cat(rod.type, sl.r, sl.len, xR, rod.base - sl.r, -rod.theta);
    cat.parent = sl.r >= c.maxR * 0.78;
    cat.kitten = !cat.parent || sl.r < 46;
    cat.setBorn(xR + 4, rod.base - sl.r, slot.x, slot.y, c.fs, 0.8);
    st.cats.push(cat);
    G.audio.pop(sl.r < 50);
  }

  function updateCut(dt) {
    const c = st.cut, rod = st.rod;
    c.t += dt;
    const lastKnife = c.n - 2; // 包丁を入れる回数 = n-1
    if (c.n <= 1) {
      if (!c.done) { spawnSlice(0); c.done = true; }
    } else if (!c.done) {
      const first = c.i === 0;
      const D = first ? 0.85 : 0.44;
      const u = c.t / D;
      const sl = c.slices[c.i];
      const cutX = rod.right - sl.len;
      const rHere = rod.rAt(cutX - 1);
      const upY = rod.base - 2 * Math.max(rHere, rod.rAt(rod.right - 1)) - 40;
      const mv = first ? 0.6 : 0.5;
      if (u < mv) {
        const e = G.smooth(u / mv);
        c.kx = G.lerp(c.prevX, cutX, e);
        c.ky = G.lerp(c.kyFrom !== undefined ? c.kyFrom : upY, upY, e) - Math.sin(Math.PI * e) * 14;
      } else if (u < 0.78) {
        const e = G.easeIn((u - mv) / (0.78 - mv));
        c.kx = cutX;
        c.ky = G.lerp(upY, rod.base + 6, e);
      } else {
        if (!c.hit) {
          c.hit = true;
          c.ky = rod.base + 6;
          G.audio.knock(sl.r > 50);
          G.fx.spawnCrumbs(cutX, rod.base - sl.r * 0.6, rod.type, 3 + Math.floor(Math.random() * 3), rod.base);
          G.fx.powderPuff(L, cutX + 10, rod.base + 4, 26);
          spawnSlice(c.i);
          if (c.i === lastKnife) { c.restPending = 0.16; }
        }
        c.ky = rod.base + 6 - Math.sin(G.clamp((u - 0.78) / 0.22, 0, 1) * Math.PI) * 8;
      }
      if (u >= 1) {
        c.prevX = c.kx; c.kyFrom = c.ky;
        c.hit = false; c.t = 0;
        if (c.i === lastKnife) c.done = true;
        else c.i++;
      }
    }
    if (c.restPending !== undefined) {
      c.restPending -= dt;
      if (c.restPending <= 0) { spawnSlice(c.n - 1); c.restPending = undefined; }
    }
    if (c.done && c.restPending === undefined) {
      c.leaveT += dt;
      c.kx += dt * 900 * G.clamp(c.leaveT * 2, 0, 1);
      c.ky -= dt * 260;
      if (st.cats.every((ct) => ct.state === 'stand')) {
        st.gatherT = (st.gatherT || 0) + dt;
        if (st.gatherT > 0.7) { st.gatherT = 0; startAwake(); }
      }
    }
  }

  function startAwake() {
    setPhase('awake');
    st.awakeExtra = 0;
    st.cut.kx = L.Wd + 400;
    for (const c of st.cats) { c.openTarget = 1; c.glint = 0.7; c.tgx = 0; c.tgy = 0.01; c.bounce = 0.9; }
    G.audio.chime();
    st.meows = [0.9, 1.7, 2.5];
  }

  function updateAwake(dt) {
    const t = st.t;
    const parents = st.cats.filter((c) => c.parent);
    if (t > 1.3 && !st.lookSet) {
      st.lookSet = true;
      for (const c of st.cats) {
        if (!c.parent && parents.length) {
          let best = parents[0];
          for (const p of parents) if (Math.abs(p.x - c.x) < Math.abs(best.x - c.x)) best = p;
          const dir = Math.sign(best.x - c.x) || 1;
          c.tgx = dir * 0.05; c.tgy = -0.03;
          c.tiltTarget = dir * 0.12;
        } else {
          c.tgx = G.rand(-0.04, 0.04); c.tgy = 0.03;
        }
      }
    }
    while (st.meows.length && t > st.meows[0]) {
      st.meows.shift();
      const pool = st.meows.length === 2 ? parents : st.cats.filter((c) => !c.parent);
      const who = (pool.length ? G.pick(pool) : G.pick(st.cats));
      who.poke();
    }
    if (t > 4.8 + (st.awakeExtra || 0)) startToJar();
  }

  function startToJar() {
    st.lookSet = false;
    setPhase('tojar');
    const live = st.jars.filter((j) => j.posTarget >= 0).sort((a, b) => a.posTarget - b.posTarget);
    let jar = live.find((j) => j.families === 0);
    let delay = 0;
    if (!jar) {
      const roomy = live.filter((j) => j.families < 2 && j.free > j.capacity * 0.42).sort((a, b) => b.free - a.free);
      jar = roomy[0];
    }
    if (!jar) {
      // 瓶がいっぱい：古い瓶から左へ送り、右から新しい空き瓶
      for (const j of st.jars) j.posTarget -= 1;
      jar = new G.Jar(L.jarSlots.length, L, jarSpr);
      jar.posTarget = L.jarSlots.length - 1;
      st.jars.push(jar);
      delay = 1.2;
    }
    st.jar = jar;
    jar.lidTarget = 1;
    G.audio.lid();
    const area = st.cats.reduce((s, c) => s + c.r * c.r, 0);
    const kj = G.clamp(Math.sqrt(Math.max(jar.free, jar.capacity * 0.25) / (area * Math.PI)), 0.16, 0.5);
    const order = st.cats.slice().sort((a, b) => b.r - a.r);
    order.forEach((c, i) => { c.launchAt = 0.55 + delay + i * (order.length > 10 ? 0.16 : 0.24); c.kj = kj; });
    st.launchOrder = order;
  }

  function updateToJar(dt) {
    const jar = st.jar;
    for (const c of st.launchOrder) {
      if (c.state === 'stand' && st.t >= c.launchAt) {
        c.state = 'fly'; c.t = 0;
        c.jr = c.r * c.kj;
        c.tiltTarget = 0; c.tilt = 0;
        const lx = G.rand(-1, 1) * Math.max(0, jar.hw - c.jr) * 0.8;
        c.lx = lx;
        c.fx0 = c.x; c.fy0 = c.y + c.hopY; c.hopY = 0; c.hopV = 0;
        c.fx1 = jar.x + lx; c.fy1 = jar.y - jar.JH - c.jr - 2;
        c.fs0 = c.scale; c.fs1 = c.kj;
        c.dur = 0.9; c.fH = 110 + Math.random() * 50; c.spin = G.rand(-0.5, 0.5);
        c.openTarget = 1; c.tgx = 0; c.tgy = -0.04;
        st.flying.push(c);
      }
    }
    for (let i = st.flying.length - 1; i >= 0; i--) {
      const c = st.flying[i];
      c.fx1 = jar.x + c.lx; c.fy1 = jar.y - jar.JH - c.jr - 2;
      if (c.state === 'arrived') {
        st.flying.splice(i, 1);
        const idx = st.cats.indexOf(c); if (idx >= 0) st.cats.splice(idx, 1);
        c.state = 'jar'; c.scale = c.kj; c.rot = 0;
        jar.add(c, c.lx, c.fy1 - jar.y, 260);
        jar.awake = Math.max(jar.awake, 0.9);
        G.audio.glass(c.kitten ? 1.3 : 0.9);
      }
    }
    if (!st.cats.length && !st.flying.length) {
      st.sleepT = (st.sleepT || 0) + dt;
      if (st.sleepT > 1.6 && jar.lidTarget > 0) {
        jar.lidTarget = 0;
        setTimeout(() => G.audio.lid(), 180);
        G.audio.sleep();
      }
      if (st.sleepT > 2.8) {
        st.sleepT = 0;
        jar.families++;
        jar.area += st.launchOrder.reduce((s, c) => s + Math.PI * c.jr * c.jr, 0);
        st.round++;
        startArrive();
      }
    }
  }

  function startArrive() {
    st.rod = null;
    st.arrive = { t: 0, sprinkle: 1.7, roll: 1.7 };
    setPhase('arrive');
    G.audio.sprinkle(1.5);
  }

  function updateArrive(dt) {
    const a = st.arrive;
    a.t += dt;
    if (a.t < a.sprinkle) {
      const u = a.t / a.sprinkle;
      a.hx = G.lerp(L.Wd * 0.78, L.Wd * 0.22, G.smooth(u));
      a.hy = L.boardTop + 70 + Math.sin(u * 20) * 6;
      if (u > 0.08 && u < 0.92) {
        const nP = Math.round(dt * 110);
        for (let i = 0; i < nP; i++) G.fx.sprinkleAt(a.hx - 30, a.hy + 18, L);
      }
    } else {
      if (!st.rod) {
        st.rod = newRod(true); a.from = st.rod.x0; a.to = L.Wd * 0.5 - st.rod.total / 2;
        st.rod.theta = -(a.to - a.from) / st.rod.R0; // 転がり終わると顔がまっすぐ
      }
      const u = Math.min(1, (a.t - a.sprinkle) / a.roll);
      const rod = st.rod;
      const nx = G.lerp(a.from, a.to, G.easeOut(u));
      rod.theta += (nx - rod.x0) / rod.R0;
      rod.x0 = nx;
      if (u >= 1) {
        st.demoDone = false; st.lastRoll = time; st.fullT = 0;
        setPhase('roll');
      }
    }
  }

  function updateDemo(dt) {
    const d = st.demo, rod = st.rod;
    d.t += dt;
    const inT = 0.6, outT = d.dur - 0.5;
    const prog = G.clamp((d.t - inT) / (outT - inT), 0, 1);
    const sep = 30 + 60 * prog;
    const w = Math.PI * 2 * 1.6;
    const osc = Math.sin((d.t - inT) * w) * 20;
    const oscPrev = d.osc === undefined ? osc : d.osc;
    d.osc = osc;
    d.hands = [];
    const xs = [d.c - sep, d.c + sep];
    for (let h = 0; h < 2; h++) {
      const x = xs[h];
      const enter = G.easeOut(d.t / inT);
      const hx = x + (1 - enter) * (L.Wd + 200 - x);
      const hy = rod.topAt(G.clamp(x, rod.x0, rod.right)) + 16 + (d.t > inT ? osc : 0) * 0.6;
      d.hands.push({ x: hx, y: hy, side: h === 0 ? -1 : 1 });
      if (d.t > inT && d.t < outT) {
        const dy = (osc - oscPrev);
        rod.rollAt(x, Math.abs(dy) * d.pow, dy, maxLen());
        G.fx.powderRoll(L, x, rod.base + 1, 40);
        st.rollLevel = Math.max(st.rollLevel, 0.55);
      }
    }
    if (d.t >= d.dur) { endDemo(false); st.lastRoll = time; }
  }

  function maxLen() { return L.Wd - 150; }

  function update(dt) {
    time += dt;
    st.t += dt;
    G.scene.update(dt, time, L);
    const rod = st.rod;
    let level = 0;
    if (rod) {
      rod.presses.length = 0;
      for (const p of pointers.values()) {
        if (p.mode !== 'roll' || !canRoll()) continue;
        rod.presses.push({ x: p.x, a: 0.07 });
        if (p.acc > 0) {
          rod.rollAt(p.x, p.acc, p.dy, maxLen());
          G.fx.powderRoll(L, p.x, rod.base + 1, 42);
          level = Math.max(level, Math.min(1, p.acc / (dt * 700 + 1e-3)));
          p.acc = 0; p.dy = 0;
        }
      }
      if (st.phase === 'roll' || st.phase === 'demo') rod.fit(L, dt);
      rod.warm = Math.max(0, rod.warm - dt / 40);
      if (rod.n > 0 && Math.random() < dt * 9 * rod.warm) {
        const x = G.rand(rod.x0 + 10, rod.right - 10);
        G.fx.emitSteam(x, rod.topAt(x) + 4, rod.warm);
      }
    }
    st.rollLevel = Math.max(level, st.rollLevel * Math.pow(0.02, dt));
    G.audio.roll(st.rollLevel);

    const rollDown = [...pointers.values()].some((p) => p.mode === 'roll');
    const rIdle = time - st.lastRoll;
    switch (st.phase) {
      case 'roll': {
        if (rod.full) st.fullT += dt;
        if (rollDown) st.rollTime = (st.rollTime || 0) + dt;
        if (!rollDown) {
          if (rod.full && rIdle > 0.9) startCut();
          else if (rod.stretch >= 1.3 && rIdle > 2.4) startCut();
          else if (!st.demoDone && rIdle > 5.5 && st.t > 4.5) startDemo();
          else if (st.demoDone && rIdle > 3.2 && st.t > 3.2) startCut();
        } else if (rod.full && st.fullT > 2.8) startCut();
        else if (st.rollTime > 15 && rod.stretch > 1.25) startCut();
        break;
      }
      case 'demo': updateDemo(dt); break;
      case 'cut': updateCut(dt); break;
      case 'awake': updateAwake(dt); break;
      case 'tojar': updateToJar(dt); break;
      case 'arrive': updateArrive(dt); break;
    }
    if (st.demoGhost) {
      const g = st.demoGhost;
      g.leaveT += dt;
      if (g.leaveT > 0.7) st.demoGhost = null;
    }
    for (const c of st.cats) c.update(dt, time);
    for (const c of st.flying) if (st.cats.indexOf(c) < 0) c.update(dt, time);
    for (const j of st.jars) j.step(dt);
    if (st.jars.some((j) => j.pos < -0.95)) st.jars = st.jars.filter((j) => j.pos >= -0.95);
    G.fx.update(dt, L);
  }

  // ---------- 描画 ----------
  function drawHands() {
    const drawPair = (hands, off) => {
      // 左にある手は奥の腕（上から）、右にある手は手前の腕（下から）。腕が交差しない
      const order = hands.slice().sort((a, b) => a.side - b.side);
      for (const h of order) {
        const hx = h.x + off;
        const sx = L.Wd + 140, sy = h.side === -1 ? h.y - 260 : h.y + 60;
        const ang = G.clamp(Math.atan2(sy - h.y, sx - hx), -0.45, 0.2);
        G.hands.drawArmFlat(ctx, sx, sy, hx, h.y, ang, 1, h.side);
      }
    };
    if (st.demo && st.demo.hands) drawPair(st.demo.hands, 0);
    if (st.demoGhost && st.demoGhost.hands) {
      const e = G.easeIn(st.demoGhost.leaveT / 0.7);
      drawPair(st.demoGhost.hands, e * (L.Wd + 300));
    }
    if (st.phase === 'arrive') {
      const a = st.arrive;
      if (a.t < a.sprinkle + 0.4) {
        const lead = a.t < 0.3 ? (1 - a.t / 0.3) : (a.t > a.sprinkle ? (a.t - a.sprinkle) / 0.4 : 0);
        G.hands.drawPinch(ctx, L, (a.hx || L.Wd) + lead * 500, (a.hy || L.boardTop + 70) - lead * 60);
      }
      if (st.rod && a.t > a.sprinkle) {
        const u = (a.t - a.sprinkle) / a.roll;
        const rod = st.rod;
        const x = rod.right - 40;
        const out = u > 0.75 ? (u - 0.75) / 0.25 : 0;
        const hx = x + out * 600, hy = rod.topAt(x) + 16;
        G.hands.drawArmFlat(ctx, L.Wd + 140, hy - 210, hx, hy, Math.atan2(-210, L.Wd + 140 - hx), 1, 1);
      }
    }
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(bg, 0, 0);
    ctx.setTransform(G.PX, 0, 0, G.PX, 0, 0);
    G.scene.drawNoren(ctx, time);
    G.scene.drawBulbs(ctx, L, time);
    for (const j of st.jars) j.draw(ctx, time);
    G.fx.drawPowder(ctx, L);
    G.fx.drawCrumbs(ctx);
    if (st.rod) st.rod.draw(ctx);
    const standing = st.cats.filter((c) => c.state === 'stand').sort((a, b) => b.r - a.r);
    for (const c of standing) c.draw(ctx, time, true);
    for (const c of st.cats) if (c.state === 'born') c.draw(ctx, time, true);
    if (st.phase === 'cut' || (st.phase === 'awake' && st.cut && st.cut.kx < L.Wd + 300)) {
      G.hands.drawKnife(ctx, L, st.cut.kx, st.cut.ky, 1);
    }
    drawHands();
    for (const c of st.flying) c.draw(ctx, time, false);
    G.fx.drawAir(ctx);
    G.scene.drawLight(ctx, time, L);
  }

  // ---------- ループ ----------
  let last = performance.now();
  let slowAcc = 0, slowN = 0;
  function frame(now) {
    let dt = (now - last) / 1000; last = now;
    if (dt > 0.1) dt = 0.1;
    // 重いときは解像度を少し下げる
    slowAcc += dt; slowN++;
    if (slowN >= 120) {
      const avg = slowAcc / slowN;
      if (avg > 0.026 && dprCap > 1.4) { dprCap = 1.4; resize(); }
      slowAcc = 0; slowN = 0;
    }
    const sdt = dt * SPEED;
    const steps = Math.ceil(sdt / 0.034);
    const p0 = performance.now();
    for (let i = 0; i < steps; i++) update(sdt / steps);
    draw();
    st.cpu = (st.cpu || 0) * 0.95 + (performance.now() - p0) * 0.05;
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', () => { clearTimeout(resize._t); resize._t = setTimeout(resize, 120); });
  resize();
  st.rod = newRod(false);
  st.lastRoll = 0;
  requestAnimationFrame(frame);
})();

// 放課後の図工室：ボンドのレース
'use strict';
(function () {
  var Q = new URLSearchParams(location.search);
  var SPEED = parseFloat(Q.get('speed') || '1');
  var FORCE_DPR = Q.get('dpr') ? parseFloat(Q.get('dpr')) : 0;
  var canvas = document.getElementById('gl');
  var ov = document.getElementById('ov');
  var octx = ov.getContext('2d');
  var gl = canvas.getContext('webgl', { antialias: true, alpha: false, depth: true, premultipliedAlpha: false, preserveDrawingBuffer: !!Q.get('shot'), powerPreference: 'high-performance' });
  if (!gl) { document.body.style.background = '#e8dcc8'; return; }
  gl.getExtension('EXT_shader_texture_lod');

  // ---------- テクスチャ ----------
  var noiseData = new Uint8Array(256 * 256 * 4);
  (function () { var r = U.rng(12345); for (var i = 0; i < noiseData.length; i++) noiseData[i] = (r() * 256) | 0; })();
  var texNoise = GLH.texture(gl, { w: 256, h: 256, data: noiseData, repeat: true, mip: true });
  var decalData = new Uint8Array(W.DEC_W * W.DEC_H * 4);
  for (var di = 0; di < decalData.length; di += 4) { decalData[di] = 255; decalData[di + 1] = 255; decalData[di + 2] = 255; decalData[di + 3] = 128; }
  var texDecal = GLH.texture(gl, { w: W.DEC_W, h: W.DEC_H, data: decalData, mip: true });
  var texGlue = GLH.texture(gl, { w: W.GW, h: W.GH });
  var texInc = GLH.texture(gl, { w: W.IW, h: W.IH });
  var traceData = new Uint8Array(W.TR_W * W.TR_H * 4);
  var texTrace = GLH.texture(gl, { w: W.TR_W, h: W.TR_H, data: traceData });
  var texAtlas = GLH.texture(gl, { source: GLUE.atlas });
  var texPlate = GLH.texture(gl, { source: PROPS.plate() });
  var texScraps = GLH.texture(gl, { source: PROPS.scraps() });
  var texBlob = GLH.texture(gl, { source: PROPS.blob() });
  GLUE.clear(); GLUE.pack(gl, texGlue);

  // ---------- プログラム ----------
  var P = {
    room: GLH.program(gl, GLSL.ROOM_VS, GLSL.ROOM_FS, 'room'),
    glass: GLH.program(gl, GLSL.GLASS_VS, GLSL.GLASS_FS, 'glass'),
    curt: GLH.program(gl, GLSL.CURT_VS, GLSL.CURT_FS, 'curt'),
    sheet: GLH.program(gl, GLSL.SHEET_VS, GLSL.SHEET_FS, 'sheet'),
    decal: GLH.program(gl, GLSL.DECAL_VS, GLSL.DECAL_FS, 'decal'),
    mesh: GLH.program(gl, GLSL.MESH_VS, GLSL.MESH_FS, 'mesh'),
    strand: GLH.program(gl, GLSL.STRAND_VS, GLSL.STRAND_FS, 'strand'),
    pts: GLH.program(gl, GLSL.PTS_VS, GLSL.PTS_FS, 'pts')
  };

  // ---------- 形 ----------
  var room = SCENE.buildRoom();
  var bRoomV = GLH.buffer(gl, room.v), bRoomI = GLH.buffer(gl, room.i, gl.ELEMENT_ARRAY_BUFFER);
  var glassV = new Float32Array([W.WX0, W.WY0, -0.03, W.WX1, W.WY0, -0.03, W.WX1, W.WY1, -0.03, W.WX0, W.WY1, -0.03]);
  var bGlass = GLH.buffer(gl, glassV), bQuadI = GLH.buffer(gl, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.ELEMENT_ARRAY_BUFFER);
  var cg = SCENE.grid(36, 24);
  var bCurtV = GLH.buffer(gl, cg.v), bCurtI = GLH.buffer(gl, cg.i, gl.ELEMENT_ARRAY_BUFFER);
  var sg = SCENE.grid(150, 96);
  var bSheetV = GLH.buffer(gl, sg.v), bSheetI = GLH.buffer(gl, sg.i, gl.ELEMENT_ARRAY_BUFFER);
  var bot = SCENE.bottle();
  for (var bi = 0; bi < bot.v.length; bi += 9) { for (var bc = 6; bc < 9; bc++) bot.v[bi + bc] = Math.pow(bot.v[bi + bc], 2.2); }
  var bBotV = GLH.buffer(gl, bot.v), bBotI = GLH.buffer(gl, bot.i, gl.ELEMENT_ARRAY_BUFFER);
  var bDecal = GLH.buffer(gl, new Float32Array([-0.5, 0, -0.5, 0, 0, 0.5, 0, -0.5, 1, 0, 0.5, 0, 0.5, 1, 1, -0.5, 0, 0.5, 0, 1]));
  var bStrand = gl.createBuffer(), strandArr = new Float32Array(40 * 20 * 2 * 5);
  var bPts = gl.createBuffer(), ptsArr = new Float32Array(600 * 8);

  // 影を落とす箱
  var boxMin = new Float32Array(W.NBOX * 3), boxMax = new Float32Array(W.NBOX * 3);
  function setBoxes(extra) {
    var list = room.boxes.concat(extra || []);
    for (var i = 0; i < W.NBOX; i++) {
      var b = list[i] || [[-99, -99, -99], [-98.9, -98.9, -98.9]];
      boxMin.set(b[0], i * 3); boxMax.set(b[1], i * 3);
    }
  }
  setBoxes();

  // ---------- 状態 ----------
  var S = {
    t: 0, phase: 'POUR', phaseT: 0, round: 0,
    camK: 0, camKFrom: 0, camKTo: 0, peelCamK: 0, focusK: 0,
    sunEl: 20, sunAz: 18,
    lastInput: -99, lastTap: -99, lastAuto: 0,
    dry: 0, pour: null, lace: null, pourDelay: 0.6,
    peel: { pd: [0.22, -1], start: 0, p: 0, target: 0, R: 0.018, theta: 2.6, stretch: 0, len: 0.5, auto: false, lastP: 0, spawnAcc: 0, tension: 0, lastInputT: -99 },
    fly: null, decalFade: 1, sheetAlpha: 1, sheetVis: true, revealOn: 0, sheetOn: 1,
    falling: [], strands: [], sparkles: [], ripples: [],
    windowSheets: [], slotIdx: 0,
    bottle: { pos: null, k: 0 },
    deskGlow: 0, hint: { kind: null, t: 0 },
    roomTapCount: 0, sparkleBoost: 0, curtL: 0, curtR: 0, lastSnap: 0
  };
  var pdl = Math.hypot(S.peel.pd[0], S.peel.pd[1]); S.peel.pd = [S.peel.pd[0] / pdl, S.peel.pd[1] / pdl];
  var SLOTS = [[-0.7, 1.22], [-2.1, 1.22], [-3.5, 1.30], [-0.7, 1.84], [-2.1, 1.86], [-3.5, 1.88]];
  var rndG = U.rng(4242);

  // ---------- カメラ ----------
  var SC = W.SHEET_C;
  var CAMS = {
    desk: { eye: [SC[0], SC[1] + 0.86, SC[2] + 0.37], tgt: [SC[0], SC[1], SC[2] - 0.01], hf: 57, vf: 42 },
    peel: { eye: [SC[0] + 0.05, SC[1] + 0.56, SC[2] + 0.80], tgt: [SC[0] + 0.01, SC[1] + 0.07, SC[2] - 0.06], hf: 60, vf: 44 },
    room: { eye: [2.75, 1.72, 8.7], tgt: [-1.25, 0.72, 2.3], hf: 72, vf: 52 },
    focus: { eye: [1.6, 1.62, 7.6], tgt: [-1.7, 0.42, 2.9], hf: 66, vf: 48 }
  };
  var cam = { eye: [0, 0, 0], tgt: [0, 0, 0], fovy: 0.8, VP: null, iVP: null, aspect: 1, view: null, proj: null };
  function blendCam(a, b, k) {
    return { eye: U.lerp3(a.eye, b.eye, k), tgt: U.lerp3(a.tgt, b.tgt, k), hf: U.lerp(a.hf, b.hf, k), vf: U.lerp(a.vf, b.vf, k) };
  }
  function updateCamera() {
    var k = U.smoother(S.camK);
    var d = blendCam(CAMS.desk, CAMS.peel, U.smooth(S.peelCamK));
    var r = blendCam(CAMS.room, CAMS.focus, U.smooth(S.focusK));
    if (S.focusK > 0) {
      var dr = Math.sin((S.focusDrift || 0) * 0.16) * 0.45 * S.focusK;
      r.eye = U.add(r.eye, [dr, Math.sin((S.focusDrift || 0) * 0.11) * 0.08 * S.focusK, -Math.abs(dr) * 0.3]);
    }
    var c = blendCam(d, r, k);
    if (S.camOverride) { c = blendCam(S.camOverride, S.camOverride, 0); k = 0; }
    // 引きの途中で少し持ち上げる
    var arc = Math.sin(k * Math.PI) * 0.35;
    c.eye = U.add(c.eye, [0, arc, arc * 0.5]);
    // ゆっくり呼吸するような揺れ
    var sw = 0.004 + 0.02 * k;
    c.eye = U.add(c.eye, [Math.sin(S.t * 0.23) * sw, Math.sin(S.t * 0.31 + 1) * sw * 0.5, 0]);
    cam.aspect = canvas.width / canvas.height;
    var fovy = Math.max(c.vf * Math.PI / 180, 2 * Math.atan(Math.tan(c.hf * Math.PI / 360) / cam.aspect));
    cam.eye = c.eye; cam.tgt = c.tgt; cam.fovy = fovy;
    cam.proj = U.perspective(fovy, cam.aspect, 0.04, 30);
    cam.view = U.lookAt(c.eye, c.tgt, [0, 1, 0]);
    cam.VP = U.mmul(cam.proj, cam.view);
    cam.iVP = U.invert(cam.VP);
  }
  function worldToScreen(p) {
    var v = U.xform(cam.VP, p);
    return [(v[0] * 0.5 + 0.5) * ov.clientWidth, (1 - (v[1] * 0.5 + 0.5)) * ov.clientHeight, v[2]];
  }
  function screenRay(x, y) {
    var nx = x / ov.clientWidth * 2 - 1, ny = 1 - y / ov.clientHeight * 2;
    var a = U.xform(cam.iVP, [nx, ny, -1]), b = U.xform(cam.iVP, [nx, ny, 1]);
    return { o: a, d: U.norm(U.sub(b, a)) };
  }
  function rayPlaneY(r, y) { if (Math.abs(r.d[1]) < 1e-5) return null; var t = (y - r.o[1]) / r.d[1]; return t > 0 ? U.add(r.o, U.mul(r.d, t)) : null; }
  function rayPlaneZ(r, z) { if (Math.abs(r.d[2]) < 1e-5) return null; var t = (z - r.o[2]) / r.d[2]; return t > 0 ? U.add(r.o, U.mul(r.d, t)) : null; }

  // ---------- 太陽 ----------
  function sunDir() {
    var el = S.sunEl * Math.PI / 180, az = S.sunAz * Math.PI / 180;
    return [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
  }
  var SUNCOL = [1.0 * 3.3, 0.84 * 3.3, 0.66 * 3.3];
  // 窓のどこに貼るかで、床の光の模様が落ちる場所と、それを見るカメラが決まる
  function floorSpot(slot) {
    var sd = sunDir(), t = slot[1] / sd[1];
    return [slot[0] - sd[0] * t, 0, -sd[2] * t];
  }
  function setRoomCams(slot) {
    var F = floorSpot(slot);
    CAMS.room = { eye: [F[0] + 1.75, 1.58, F[2] + 3.7], tgt: [F[0] - 0.1, 0.5, F[2] - 1.0], hf: 72, vf: 52 };
    CAMS.focus = { eye: [F[0] + 0.9, 1.22, F[2] + 2.15], tgt: [F[0] - 0.1, 0.32, F[2] - 0.7], hf: 64, vf: 47 };
  }

  // ---------- シート（剥がす形） ----------
  function curlLocal(w) {
    var pk = S.peel, p = pk.p, R = pk.R, th = pk.theta, st = pk.stretch;
    var x = w, y = 0;
    if (w < p) {
      var a = p - w;
      a = a < 0.03 ? a * (1 + st) : a + 0.03 * st;
      var arc = R * th;
      if (a < arc) { var ph = a / R; x = p - R * Math.sin(ph); y = R * (1 - Math.cos(ph)); }
      else { var rem = a - arc; x = p - R * Math.sin(th) - rem * Math.cos(th); y = R * (1 - Math.cos(th)) + rem * Math.sin(th); }
    }
    return [x, y];
  }
  function curlWorld(w, e) {
    var pk = S.peel, pd = pk.pd, pe = [-pd[1], pd[0]];
    var l = curlLocal(w);
    var sx = pd[0] * (l[0] + pk.start) + pe[0] * e, sz = pd[1] * (l[0] + pk.start) + pe[1] * e;
    return [W.SHEET_O[0] + sx, W.SHEET_O[1] + l[1] + 0.0007, W.SHEET_O[2] + sz];
  }
  function sheetToWorld(x, y) { return [W.SHEET_O[0] + x, W.DESK_TOP, W.SHEET_O[2] + y]; }

  // ---------- ラウンド ----------
  function newRound() {
    S.round++;
    GLUE.clear(); GLUE.clearInc(); GLUE.uploadIncAll(gl, texInc); GLUE.pack(gl, texGlue);
    S.lace = GLUE.genLace(S.round * 31 + Math.floor(Math.random() * 1000));
    S.pour = new GLUE.Pour(S.lace, 6.0);
    S.pourDelay = 0.7;
    S.dry = 0;
    var pk = S.peel;
    pk.p = 0; pk.target = 0; pk.R = 0.018; pk.theta = 2.6; pk.stretch = 0; pk.auto = false; pk.lastP = 0; pk.spawnAcc = 0; pk.tension = 0;
    pk.start = 0; pk.len = 0.5; pk.lastInputT = -99;
    S.revealOn = 0; S.peelActive = false; S.sheetOn = 1; S.sheetVis = true; S.sheetAlpha = 1; S.fly = null;
    S.strands = []; S.falling = []; S.ripples = [];
    S.autoCount = 0;
    setPhase('POUR');
  }
  function setPhase(ph) { S.phase = ph; S.phaseT = 0; SND.setPhase(ph); }

  // ---------- 小物を落とす ----------
  var lastColor = -1;
  function pickItem() {
    var r = Math.random(), acc = 0, shape = 0;
    for (var i = 0; i < GLUE.SHAPES.length; i++) { acc += GLUE.SHAPES[i].w; if (r <= acc) { shape = i; break; } }
    var c;
    do { c = Math.floor(Math.random() * 8); } while (c === lastColor);
    lastColor = c;
    return { shape: shape, color: c, rot: Math.random() * Math.PI * 2 };
  }
  function dropItemAt(sx, sy) {
    var spot = GLUE.snapToGlue(sx, sy);
    if (!spot) return false;
    // 近くにありすぎたら少しずらす（重なって隠れないように）
    var it = pickItem();
    var its = GLUE.items(), SH = GLUE.SHAPES, r0 = SH[it.shape].size / 2;
    function crowdAt(p) {
      var worst = 0;
      function chk(o) {
        var need = (r0 + SH[o.shape].size / 2) * 0.7, d = Math.hypot(o.x - p[0], o.y - p[1]);
        if (d < need) worst = Math.max(worst, need - d);
      }
      for (var k = 0; k < its.length; k++) chk(its[k]);
      for (k = 0; k < S.falling.length; k++) chk(S.falling[k].it);
      return worst;
    }
    var best = spot, bestC = crowdAt(spot);
    for (var tries = 0; tries < 14 && bestC > 0; tries++) {
      var a = Math.random() * 6.28, rr = 0.012 + Math.random() * 0.03;
      var cand = [spot[0] + Math.cos(a) * rr, spot[1] + Math.sin(a) * rr];
      if (GLUE.sampleH(cand[0], cand[1]) <= 0.15) continue;
      var cc = crowdAt(cand);
      if (cc < bestC) { best = cand; bestC = cc; }
    }
    spot = best;
    it.x = spot[0]; it.y = spot[1];
    var to = sheetToWorld(spot[0], spot[1]);
    to[1] += 0.002;
    var from = U.add(to, [-0.05 + Math.random() * 0.03, 0.2, 0.03]);
    S.falling.push({ it: it, t: 0, dur: 0.34, from: from, to: to, spin: (Math.random() - 0.5) * 8 });
    return true;
  }
  function landItem(f) {
    var rect = GLUE.placeItem(f.it);
    GLUE.uploadIncRect(gl, texInc, rect);
    var lens = GLUE.SHAPES[f.it.shape].lens;
    SND.plop(lens || GLUE.SHAPES[f.it.shape].name === 'star' ? 'bead' : 'paper');
    S.ripples.push({ x: f.it.x, y: f.it.y, t: 0, a: lens ? 0.9 : 0.6 });
    if (S.ripples.length > 6) S.ripples.shift();
  }

  // ---------- 糸 ----------
  function spawnStrands(n) {
    var pk = S.peel;
    var spots = GLUE.frontGlueSpots(pk.pd, pk.start, pk.p, n, Math.random);
    spots.forEach(function (sp) {
      if (S.strands.length > 26) return;
      var w = pk.p;
      S.strands.push({ w: w, e: sp.e, A: curlWorld(w, sp.e), Lmax: 0.014 + Math.random() * 0.045 * (0.4 + sp.h), state: 0, k: 0, B: null, w0: 0.0022 + sp.h * 0.0032 });
    });
  }
  function updateStrands(dt) {
    for (var i = S.strands.length - 1; i >= 0; i--) {
      var s = S.strands[i];
      if (s.state === 0) {
        s.B = curlWorld(s.w, s.e);
        var L = U.len(U.sub(s.B, s.A));
        if (L > s.Lmax || S.phase === 'FLY') {
          s.state = 1; s.k = 0;
          if (S.t - S.lastSnap > 0.045) { S.lastSnap = S.t; SND.snap(); }
          if (Math.random() < 0.5) addSparkle(s.B, 0.006, [1, 0.95, 0.85], 0.35, 0.6);
        }
      } else {
        s.k += dt / 0.16;
        if (s.k >= 1) S.strands.splice(i, 1);
      }
    }
  }

  // ---------- きらめき ----------
  function addSparkle(p, size, col, life, a) {
    S.sparkles.push({ p: p, size: size, col: col, life: life, t: 0, a: a === undefined ? 1 : a });
    if (S.sparkles.length > 200) S.sparkles.shift();
  }
  // ほこり
  var dust = [];
  (function () {
    var r = U.rng(99);
    for (var i = 0; i < 260; i++) dust.push({ p: [-5 + r() * 8.5, 0.05 + r() * 2.7, 0.2 + r() * 7.5], ph: r() * 100, s: 0.5 + r() });
  })();

  // ---------- 入力 ----------
  var pointers = {};
  function onDown(e) {
    e.preventDefault();
    SND.init();
    try { ov.setPointerCapture(e.pointerId); } catch (er) { /* なし */ }
    var p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: S.t, moved: 0, lastDrop: [e.clientX, e.clientY] };
    pointers[e.pointerId] = p;
    S.lastInput = S.t;
    if (S.phase === 'POUR' || S.phase === 'MAKE') {
      tapPlace(e.clientX, e.clientY);
    }
  }
  function onMove(e) {
    var p = pointers[e.pointerId];
    if (!p) return;
    e.preventDefault();
    var dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    p.moved += Math.hypot(dx, dy);
    S.lastInput = S.t;
    if (S.phase === 'POUR' || S.phase === 'MAKE') {
      if (Math.hypot(p.x - p.lastDrop[0], p.y - p.lastDrop[1]) > 46) { p.lastDrop = [p.x, p.y]; tapPlace(p.x, p.y); }
    } else if (S.phase === 'READY' || S.phase === 'PEEL') {
      var mpp = 1.3 / ov.clientWidth;
      var adv = (Math.max(0, -dy) + 0.4 * Math.abs(dx) + 0.3 * Math.max(0, dy)) * mpp;
      peelInput(adv * 0.95);
    }
  }
  function onUp(e) {
    var p = pointers[e.pointerId];
    delete pointers[e.pointerId];
    if (!p) return;
    e.preventDefault();
    var isTap = p.moved < 14;
    if (!isTap) return;
    if (S.phase === 'READY' || S.phase === 'PEEL') peelInput(0.016);
    else if (S.phase === 'ROOM') roomTap(p.x, p.y);
  }
  function tapPlace(x, y) {
    var r = screenRay(x, y);
    var hit = rayPlaneY(r, W.DESK_TOP);
    if (!hit) return;
    var sx = hit[0] - W.SHEET_O[0], sy = hit[2] - W.SHEET_O[2];
    sx = U.clamp(sx, 0, W.SHEET_W); sy = U.clamp(sy, 0, W.SHEET_D);
    if (S.t - S.lastTap < 0.1) return;
    S.lastTap = S.t;
    dropItemAt(sx, sy);
  }
  function peelInput(adv) {
    var pk = S.peel;
    if (S.phase === 'READY') { setPhase('PEEL'); pk.target = Math.max(pk.target, pk.p); }
    pk.target = Math.min(pk.len + 0.03, pk.target + adv);
    pk.lastInputT = S.t;
    pk.auto = false;
  }
  function roomTap(x, y) {
    var r = screenRay(x, y);
    S.roomTapCount++;
    // 机
    var hd = rayPlaneY(r, W.DESK_TOP);
    if (hd && hd[0] > W.DESK_X0 && hd[0] < W.DESK_X0 + W.DESK_W && hd[2] > W.DESK_Z0 && hd[2] < W.DESK_Z0 + W.DESK_D && S.phaseT > 2.5) {
      SND.tick(); startReturn(); return;
    }
    // 窓のシート
    var hw = rayPlaneZ(r, 0);
    if (hw && hw[1] > W.WY0 && hw[1] < W.WY1 && hw[0] > W.WX0 && hw[0] < W.WX1) {
      var onSheet = S.windowSheets.some(function (ws) { return Math.abs(hw[0] - ws.slot[0]) < 0.42 && Math.abs(hw[1] - ws.slot[1]) < 0.27; });
      SND.bell(S.roomTapCount);
      for (var i = 0; i < (onSheet ? 7 : 3); i++) addSparkle([hw[0] + (Math.random() - 0.5) * 0.3, hw[1] + (Math.random() - 0.5) * 0.2, 0.02], 0.05 + Math.random() * 0.05, [1, 0.92, 0.75], 0.8, 1);
      if (onSheet) S.sparkleBoost = 1;
      return;
    }
    // 床
    var hf = rayPlaneY(r, 0.002);
    if (hf) {
      SND.bell(S.roomTapCount + 2);
      for (var k = 0; k < 6; k++) addSparkle([hf[0] + (Math.random() - 0.5) * 0.25, 0.01 + Math.random() * 0.15, hf[2] + (Math.random() - 0.5) * 0.25], 0.04 + Math.random() * 0.04, [1, 0.9, 0.7], 0.9, 1);
      S.sparkleBoost = Math.max(S.sparkleBoost, 0.6);
    }
  }
  ov.addEventListener('pointerdown', onDown, { passive: false });
  ov.addEventListener('pointermove', onMove, { passive: false });
  ov.addEventListener('pointerup', onUp, { passive: false });
  ov.addEventListener('pointercancel', onUp, { passive: false });
  ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick'].forEach(function (n) { document.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false }); });
  document.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });

  // ---------- 進行 ----------
  function startReturn() {
    setPhase('RETURN');
    S.camKFrom = S.camK;
  }
  function bottleRestMatrix() {
    var pos = [W.SHEET_O[0] + W.SHEET_W + 0.03, W.DESK_TOP + 0.032, W.SHEET_C[2] + 0.2];
    return { pos: pos, y: [0, 0, -1], x: [1, 0, 0] };
  }
  function bottlePourMatrix(tip) {
    var d = U.norm([-0.74, -0.62, -0.16]);
    var T = U.add(tip, [0, 0.03, 0]);
    var pos = U.sub(T, U.mul(d, 0.209));
    var x = U.norm(U.cross([0, 0, -1], d));
    return { pos: pos, y: d, x: x };
  }
  function bottleMatrix(a, b, k) {
    var y = U.norm(U.lerp3(a.y, b.y, k)), x0 = U.lerp3(a.x, b.x, k);
    var z = U.norm(U.cross(x0, y)), x = U.cross(y, z);
    var pos = U.lerp3(a.pos, b.pos, k);
    pos[1] += Math.sin(k * Math.PI) * 0.06;
    return U.basis(x, y, z, pos);
  }

  function update(dt) {
    S.t += dt; S.phaseT += dt;
    var pk = S.peel;
    // 太陽はゆっくり動く
    S.sunEl = 20 + 0.9 * Math.sin(S.t * 2 * Math.PI / 150);
    S.sunAz = 18 + 2.2 * Math.sin(S.t * 2 * Math.PI / 210 + 1);
    // 落下中の小物
    for (var i = S.falling.length - 1; i >= 0; i--) {
      var f = S.falling[i]; f.t += dt;
      if (f.t >= f.dur) { landItem(f); S.falling.splice(i, 1); }
    }
    S.ripples.forEach(function (r) { r.t += dt; });
    S.ripples = S.ripples.filter(function (r) { return r.t < 2.5; });
    for (i = S.sparkles.length - 1; i >= 0; i--) { S.sparkles[i].t += dt; if (S.sparkles[i].t > S.sparkles[i].life) S.sparkles.splice(i, 1); }
    S.sparkleBoost = Math.max(0, S.sparkleBoost - dt * 0.8);
    var idle = S.t - S.lastInput;

    switch (S.phase) {
      case 'POUR': {
        if (S.pourDelay > 0) {
          S.pourDelay -= dt;
          S.bottle.k = U.clamp(1 - S.pourDelay / 0.7, 0, 1);
          break;
        }
        S.pour.update(dt);
        SND.pour(S.pour.flowing);
        S.bottle.k = 1;
        if (S.pour.done) {
          SND.pour(false);
          GLUE.blur(2);
          setPhase('MAKE');
        }
        break;
      }
      case 'MAKE': {
        S.bottle.k = Math.max(0, 1 - S.phaseT / 0.8);
        S.dry = Math.min(1.2, S.dry + dt / 23);
        // 放っておいても小物が少しずつ落ちる
        var nItems = GLUE.items().length + S.falling.length;
        if (S.t - S.lastTap > 3.5 && S.t - S.lastAuto > 1.6 && nItems < 20 && S.dry < 0.8) {
          S.lastAuto = S.t;
          var sp = GLUE.randomGlueSpot(Math.random, S.lace.pools);
          dropItemAt(sp[0], sp[1]);
        }
        if (S.dry >= 0.82) {
          var rg = GLUE.peelRange(pk.pd);
          pk.start = rg[0] - 0.004; pk.len = rg[1] - rg[0] + 0.012; pk.e0 = rg[2];
          pk.p = 0; pk.target = 0;
          S.revealOn = 1; S.peelActive = true;
          setPhase('READY');
          SND.tick();
        }
        break;
      }
      case 'READY': {
        S.dry = Math.min(1.2, S.dry + dt / 23);
        // 角がそっと浮きあがる
        var pre = 0.028 + 0.005 * Math.sin(S.t * 2.2);
        pk.p += (pre - pk.p) * Math.min(1, dt * 2.5);
        pk.target = pk.p;
        pk.theta = 2.55 + 0.08 * Math.sin(S.t * 1.7); pk.R = 0.016;
        if (S.phaseT > 0.8 && Math.random() < dt * 0.8) {
          var gp = curlWorld(0.004, (Math.random() - 0.5) * 0.2);
          addSparkle(gp, 0.014, [1, 0.95, 0.85], 0.6, 0.9);
        }
        if (S.phaseT > 10 && idle > 8) { setPhase('PEEL'); pk.auto = true; }
        break;
      }
      case 'PEEL': {
        S.dry = Math.min(1.2, S.dry + dt / 23);
        if (S.t - pk.lastInputT > 4) pk.auto = true;
        if (pk.auto) pk.target = Math.min(pk.len + 0.03, pk.target + dt * 0.05);
        var before = pk.p;
        var maxV = 0.17;
        pk.p += U.clamp(pk.target - pk.p, 0, maxV * dt);
        var dp = pk.p - before;
        var speed = dp / Math.max(dt, 1e-4);
        pk.tension += (U.clamp(speed / 0.12, 0, 1) - pk.tension) * Math.min(1, dt * 6);
        pk.stretch = 0.5 * pk.tension;
        var prog = U.clamp(pk.p / pk.len, 0, 1);
        pk.theta = U.lerp(2.5, 1.72, U.smooth(prog)) + 0.05 * Math.sin(S.t * 2.3);
        pk.R = 0.016 + 0.012 * prog;
        S.peelCamK = Math.min(1, S.peelCamK + dt * 0.7);
        // 糸と音
        pk.spawnAcc += dp;
        while (pk.spawnAcc > 0.0035) { pk.spawnAcc -= 0.0035; spawnStrands(1 + (Math.random() < 0.5 ? 1 : 0)); }
        if (dp > 0) SND.crackle(Math.min(6, Math.ceil(dp * 900)), pk.tension);
        var live = S.strands.filter(function (s) { return s.state === 0; }).length;
        SND.stretchTone(Math.min(1, pk.tension * 0.6 + live * 0.06));
        if (pk.p >= pk.len) {
          setPhase('DETACH');
          SND.release();
          SND.stretchTone(0);
        }
        break;
      }
      case 'DETACH': {
        // 最後の糸がぷつっと切れて、ふわっと浮く
        pk.theta += (1.45 - pk.theta) * Math.min(1, dt * 5);
        pk.p += dt * 0.08;
        S.strands.forEach(function (s) { if (s.state === 0) { s.Lmax = 0; } });
        if (S.phaseT < 0.05) {
          GLUE.bakeTrace(traceData);
          gl.bindTexture(gl.TEXTURE_2D, texTrace);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W.TR_W, W.TR_H, gl.RGBA, gl.UNSIGNED_BYTE, traceData);
          for (var q = 0; q < 10; q++) addSparkle(curlWorld(Math.random() * pk.len, (Math.random() - 0.5) * 0.7), 0.02, [1, 0.95, 0.8], 0.7, 1);
        }
        if (S.phaseT > 0.6) startFly();
        break;
      }
      case 'FLY': {
        var fl = S.fly;
        fl.t += dt;
        var k = U.clamp(fl.t / fl.dur, 0, 1);
        S.camK = U.clamp(fl.t / 3.2, 0, 1);
        S.peelCamK = Math.max(0, S.peelCamK - dt * 0.5);
        if (k >= 1 && !fl.stuck) {
          fl.stuck = true;
          SND.stick();
          applyDecal(fl.bake);
          S.windowSheets.push({ slot: fl.slot, bake: fl.bake });
          S.decalFade = 0;
          setPhase('ROOM');
          S.focusK = 0;
          SND.chime();
          var c = fl.slot;
          for (var m = 0; m < 14; m++) addSparkle([c[0] + (Math.random() - 0.5) * 0.8, c[1] + (Math.random() - 0.5) * 0.5, 0.03], 0.05 + Math.random() * 0.06, [1, 0.93, 0.8], 1.2, 1);
        }
        break;
      }
      case 'ROOM': {
        S.camK = Math.min(1, S.camK + dt * 0.5);
        if (S.decalFade < 1) {
          S.decalFade = Math.min(1, S.decalFade + dt / 1.3);
          fadeDecal(S.decalFade);
          S.sheetAlpha = 1 - S.decalFade;
          if (S.decalFade >= 1) { S.sheetVis = false; }
          // 床に光のきらめき
          if (Math.random() < dt * 14) {
            var sd = sunDir(), c2 = S.fly.slot;
            var wx = c2[0] + (Math.random() - 0.5) * 0.7, wy = c2[1] + (Math.random() - 0.5) * 0.4;
            var t2 = wy / sd[1];
            addSparkle([wx - sd[0] * t2, 0.01 + Math.random() * 0.05, -sd[2] * t2], 0.05 + Math.random() * 0.04, [1, 0.9, 0.7], 1.0, 0.8);
          }
        }
        // 光の模様に少し寄ってから戻る
        var ft = S.phaseT;
        // 光の模様に寄ったまま、ゆっくり回り込む
        var fk = ft < 1.2 ? 0 : (ft < 15 ? U.smooth(Math.min(1, (ft - 1.2) / 3.0)) : 1 - U.smooth(Math.min(1, (ft - 15) / 3.5)));
        S.focusK = fk;
        S.focusDrift = ft;
        S.deskGlow = S.phaseT > 17 ? 0.5 + 0.5 * Math.sin(S.t * 3) : 0;
        if ((S.phaseT > 27 && idle > 10) || S.phaseT > 50) startReturn();
        break;
      }
      case 'RETURN': {
        if (S.phaseT < dt * 1.5) { S.deskGlow = 0; }
        var rk = U.clamp(S.phaseT / 2.8, 0, 1);
        S.camK = S.camKFrom * (1 - rk);
        S.focusK = Math.max(0, S.focusK - dt);
        if (rk >= 1) { newRound(); }
        break;
      }
    }
    if (S.phase !== 'PEEL' && S.phase !== 'DETACH' && S.phase !== 'FLY' && S.phase !== 'READY') S.peelCamK = Math.max(0, S.peelCamK - dt * 0.5);
    updateStrands(dt);
    GLUE.pack(gl, texGlue);
    // カーテンの揺れ
    var g1 = Math.sin(S.t * 0.53) * 0.6 + Math.sin(S.t * 1.31 + 1.2) * 0.3 + Math.max(0, Math.sin(S.t * 0.17)) * 0.6 * Math.sin(S.t * 2.1);
    var g2 = Math.sin(S.t * 0.47 + 2) * 0.6 + Math.sin(S.t * 1.13) * 0.3;
    S.curtL = g1; S.curtR = g2;
    // ヒント
    updateHint(dt);
  }

  function startFly() {
    var pk = S.peel;
    var slot = SLOTS[S.slotIdx % SLOTS.length];
    S.slotIdx++;
    var tilt = (Math.random() - 0.5) * 0.1;
    // 古いシートと同じ場所なら外す
    S.windowSheets = S.windowSheets.filter(function (ws) { return !(ws.slot[0] === slot[0] && ws.slot[1] === slot[1]); });
    var bake = GLUE.bakeSheet(decalData, slot, tilt);
    setRoomCams(slot);
    // 出発の姿勢（今の持ち上がった形の真ん中あたり）
    var mid = curlWorld(pk.len * 0.5, 0);
    var start = U.add(mid, [0, 0.05, 0]);
    var end = [slot[0], slot[1], 0.006];
    S.fly = { t: 0, dur: 2.9, slot: slot, tilt: tilt, bake: bake, p0: start, p1: U.add(start, [0, 0.45, -0.25]), p2: U.add(end, [0.3, 0.35, 0.9]), p3: end, stuck: false };
    setPhase('FLY');
    SND.whoosh();
  }
  function flyMatrix() {
    var fl = S.fly, k = U.clamp(fl.t / fl.dur, 0, 1);
    var e = U.smoother(k);
    var pos = U.bez3(fl.p0, fl.p1, fl.p2, fl.p3, e);
    var ang = U.smooth(U.clamp((k - 0.1) / 0.8, 0, 1)) * Math.PI / 2;
    var x = [1, 0, 0], y = [0, Math.cos(ang), Math.sin(ang)], z = [0, -Math.sin(ang), Math.cos(ang)];
    // 窓の上での傾き
    var tl = fl.tilt * U.smooth(k) + Math.sin(fl.t * 2.3) * 0.12 * (1 - k);
    var ct = Math.cos(tl), st = Math.sin(tl);
    var x2 = U.add(U.mul(x, ct), U.mul(z, -st)), z2 = U.add(U.mul(x, st), U.mul(z, ct));
    // 少しうねりながら回る
    var wob = Math.sin(fl.t * 3.1) * 0.25 * (1 - k);
    x2 = U.rotAxis(x2, U.norm(z2), wob * 0.3);
    var y2 = U.norm(U.cross(z2, x2));
    return U.basis(x2, y2, z2, pos);
  }

  // デカール（窓）の更新
  var decalPrev = null;
  function applyDecal(b) {
    // 置き換える範囲の元の値を保存し、フェードインする
    decalPrev = new Uint8Array(b.w * b.h * 4);
    for (var y = 0; y < b.h; y++) {
      var off = ((b.y + y) * W.DEC_W + b.x) * 4;
      decalPrev.set(decalData.subarray(off, off + b.w * 4), y * b.w * 4);
    }
    S.decalBake = b;
    fadeDecal(0);
  }
  var fadeBuf = null;
  function fadeDecal(k) {
    var b = S.decalBake;
    if (!b) return;
    if (!fadeBuf || fadeBuf.length !== b.w * b.h * 4) fadeBuf = new Uint8Array(b.w * b.h * 4);
    var kk = U.smooth(k);
    for (var i = 0; i < fadeBuf.length; i++) fadeBuf[i] = decalPrev[i] + (b.data[i] - decalPrev[i]) * kk;
    for (var y = 0; y < b.h; y++) {
      var off = ((b.y + y) * W.DEC_W + b.x) * 4;
      decalData.set(fadeBuf.subarray(y * b.w * 4, (y + 1) * b.w * 4), off);
    }
    gl.bindTexture(gl.TEXTURE_2D, texDecal);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, b.x, b.y, b.w, b.h, gl.RGBA, gl.UNSIGNED_BYTE, fadeBuf);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  // ---------- ヒント（文字なしの手の絵） ----------
  function updateHint(dt) {
    var h = S.hint, kind = null;
    var idle = S.t - S.lastInput;
    if ((S.phase === 'MAKE' || (S.phase === 'POUR' && S.pour && S.pour.done)) && S.t - S.lastTap > 4 && idle > 4 && GLUE.items().length < 4) kind = 'tap';
    if (S.phase === 'READY' && S.phaseT > 2.2 && idle > 2) kind = 'drag';
    if (S.phase === 'PEEL' && S.t - S.peel.lastInputT > 3 && idle > 3 && S.peel.p < S.peel.len * 0.5) kind = 'drag';
    if (kind !== h.kind) { h.kind = kind; h.t = 0; }
    h.t += dt;
  }
  function drawHand(x, y, sc, a) {
    octx.save();
    octx.translate(x, y); octx.scale(sc, sc); octx.globalAlpha = a;
    octx.shadowColor = 'rgba(0,0,0,0.25)'; octx.shadowBlur = 10; octx.shadowOffsetY = 3;
    octx.fillStyle = 'rgba(255,255,255,0.92)';
    octx.strokeStyle = 'rgba(120,100,80,0.55)'; octx.lineWidth = 2.5;
    octx.beginPath();
    // 指先が (0,0)
    octx.moveTo(-9, 6);
    octx.quadraticCurveTo(-10, -2, 0, -3);
    octx.quadraticCurveTo(10, -2, 9, 6);
    octx.lineTo(9, 38);
    octx.quadraticCurveTo(16, 30, 24, 36); octx.quadraticCurveTo(29, 40, 30, 50);
    octx.quadraticCurveTo(38, 44, 42, 52); octx.quadraticCurveTo(46, 58, 44, 72);
    octx.quadraticCurveTo(40, 100, 20, 104);
    octx.lineTo(-6, 104);
    octx.quadraticCurveTo(-24, 96, -30, 72);
    octx.quadraticCurveTo(-34, 58, -22, 52);
    octx.lineTo(-9, 56);
    octx.closePath();
    octx.fill(); octx.shadowColor = 'transparent'; octx.stroke();
    octx.restore();
  }
  function drawOverlay() {
    var dpr = canvas.width / ov.clientWidth;
    if (ov.width !== canvas.width || ov.height !== canvas.height) { ov.width = canvas.width; ov.height = canvas.height; }
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.clearRect(0, 0, ov.width, ov.height);
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var h = S.hint;
    if (!h.kind) return;
    var a = U.clamp(h.t / 0.6, 0, 1) * 0.9;
    if (h.kind === 'tap') {
      var pools = S.lace.pools;
      if (!pools.length) return;
      var pl = pools[Math.floor(S.t / 3) % pools.length];
      var sp = worldToScreen(sheetToWorld(pl.c[0], pl.c[1]));
      var cyc = (S.t % 1.5) / 1.5;
      octx.strokeStyle = 'rgba(255,255,255,' + (a * (1 - cyc)).toFixed(3) + ')';
      octx.lineWidth = 4;
      octx.beginPath(); octx.arc(sp[0], sp[1], 18 + cyc * 40, 0, Math.PI * 2); octx.stroke();
      var press = cyc < 0.2 ? cyc / 0.2 : 1 - U.clamp((cyc - 0.2) / 0.3, 0, 1);
      drawHand(sp[0], sp[1] + 6 - press * 4, 0.9 - press * 0.06, a);
    } else if (h.kind === 'drag') {
      var pk = S.peel;
      var p0 = worldToScreen(curlWorld(Math.min(pk.p, 0.03) + 0.01, pk.e0 || 0));
      var p1 = worldToScreen(sheetToWorld(W.SHEET_W * 0.62, W.SHEET_D * 0.08));
      var c2 = (S.t % 2.0) / 2.0;
      var m = U.smooth(U.clamp((c2 - 0.15) / 0.7, 0, 1));
      var hx = U.lerp(p0[0], p1[0], m), hy = U.lerp(p0[1], p1[1], m);
      var fade = c2 < 0.1 ? c2 / 0.1 : (c2 > 0.9 ? (1 - c2) / 0.1 : 1);
      // 軌跡
      octx.strokeStyle = 'rgba(255,255,255,' + (0.5 * a * fade).toFixed(3) + ')';
      octx.lineWidth = 6; octx.lineCap = 'round';
      octx.beginPath(); octx.moveTo(p0[0], p0[1]); octx.lineTo(hx, hy); octx.stroke();
      drawHand(hx, hy, 0.9, a * fade);
    }
  }

  // ---------- 描画 ----------
  var dprCur = FORCE_DPR || Math.min(window.devicePixelRatio || 1, 1.6);
  var ft = 16, ftAcc = 0, ftN = 0;
  function resize() {
    var w = Math.round(window.innerWidth * dprCur), h = Math.round(window.innerHeight * dprCur);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  function common(pr) {
    gl.useProgram(pr.p);
    GLH.set(gl, pr, 'uVP', cam.VP);
    GLH.set(gl, pr, 'uSunDir', S.sun);
    GLH.set(gl, pr, 'uSunCol', SUNCOL);
    GLH.set(gl, pr, 'uCamPos', cam.eye);
    GLH.set(gl, pr, 'uTime', S.t);
    GLH.set(gl, pr, 'uCurt', S.curt);
    GLH.set(gl, pr, 'uNoise', 0);
    GLH.set(gl, pr, 'uDecal', 1);
    GLH.set(gl, pr, 'uGlue', 2);
    GLH.set(gl, pr, 'uInc', 3);
    GLH.set(gl, pr, 'uTrace', 4);
    GLH.set(gl, pr, 'uExposure', 0.92 - 0.1 * U.smooth(S.camK));
    GLH.set(gl, pr, 'uHaze', 0.006 + 0.018 * U.smooth(S.camK));
    GLH.set(gl, pr, 'uBoxMin', boxMin);
    GLH.set(gl, pr, 'uBoxMax', boxMax);
    // シート
    var pk = S.peel;
    GLH.set(gl, pr, 'uSO', W.SHEET_O);
    GLH.set(gl, pr, 'uSS', [W.SHEET_W, W.SHEET_D]);
    GLH.set(gl, pr, 'uPD', pk.pd);
    GLH.set(gl, pr, 'uPeel', [pk.start, S.peelActive ? pk.p : -100, pk.R, pk.theta]);
    var liftOn = (S.phase === 'READY' || S.phase === 'PEEL' || S.phase === 'DETACH') ? 1 : 0;
    GLH.set(gl, pr, 'uPeel2', [pk.stretch, liftOn]);
    GLH.set(gl, pr, 'uDry', S.dry);
    GLH.set(gl, pr, 'uSheetOn', S.sheetOn);
    GLH.set(gl, pr, 'uRevealOn', S.revealOn);
  }
  function render() {
    resize();
    S.sun = sunDir();
    var lc = W.WX0 + 0.48, rc = W.WX1 - 0.48;
    S.curt = [lc + S.curtL * 0.05, rc - S.curtR * 0.05, S.curtL * 0.022, -S.curtR * 0.022];
    updateCamera();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.9, 0.85, 0.78, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texNoise);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texDecal);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texGlue);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texInc);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, texTrace);
    gl.activeTexture(gl.TEXTURE5);

    // 部屋
    common(P.room);
    GLH.set(gl, P.room, 'uDeskGlow', S.deskGlow * 0.6);
    GLH.bindAttrs(gl, P.room, bRoomV, [['aPos', 3], ['aNrm', 3], ['aUV', 2], ['aMat', 1]]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bRoomI);
    gl.drawElements(gl.TRIANGLES, room.count, gl.UNSIGNED_SHORT, 0);
    // 窓
    common(P.glass);
    GLH.set(gl, P.glass, 'uSparkle', S.sparkleBoost * 0.5);
    GLH.bindAttrs(gl, P.glass, bGlass, [['aPos', 3]]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bQuadI);
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    // カーテン
    common(P.curt);
    GLH.bindAttrs(gl, P.curt, bCurtV, [['aUV', 2]]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bCurtI);
    GLH.set(gl, P.curt, 'uCG', [W.WX0 - 0.14, W.WX0 + 0.48, W.WY1 - 0.04, 0.62]);
    GLH.set(gl, P.curt, 'uCSw', [S.curtL, 1]);
    gl.drawElements(gl.TRIANGLES, cg.count, gl.UNSIGNED_SHORT, 0);
    GLH.set(gl, P.curt, 'uCG', [W.WX1 - 0.48, W.WX1 + 0.14, W.WY1 - 0.04, 0.62]);
    GLH.set(gl, P.curt, 'uCSw', [S.curtR, -1]);
    gl.drawElements(gl.TRIANGLES, cg.count, gl.UNSIGNED_SHORT, 0);
    // ボンドのびん
    var bm = bottleMatrix(bottleRestMatrix(), bottlePourMatrix(sheetToWorld(S.pour ? S.pour.tip[0] : 0.4, S.pour ? S.pour.tip[1] : 0.25)), U.smooth(S.bottle.k));
    common(P.mesh);
    GLH.set(gl, P.mesh, 'uM', bm);
    GLH.bindAttrs(gl, P.mesh, bBotV, [['aPos', 3], ['aNrm', 3], ['aCol', 3]]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bBotI);
    gl.drawElements(gl.TRIANGLES, bot.count, gl.UNSIGNED_SHORT, 0);

    // 半透明
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
    common(P.decal);
    GLH.bindAttrs(gl, P.decal, bDecal, [['aPos', 3], ['aUV', 2]]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bQuadI);
    GLH.set(gl, P.decal, 'uTex', 5);
    GLH.set(gl, P.decal, 'uNrm', [0, 1, 0]);
    GLH.set(gl, P.decal, 'uUVR', [0, 0, 1, 1]);
    // びんの影
    var bc = U.xform(bm, [0, 0.1, 0]);
    var sd = S.sun, hgt = Math.max(0, bc[1] - W.DESK_TOP);
    var shc = [bc[0] - sd[0] / sd[1] * hgt, W.DESK_TOP + 0.0005, bc[2] - sd[2] / sd[1] * hgt];
    var sl = 0.08 + hgt * 2.2;
    var hz = U.norm([sd[0], 0, sd[2]]);
    gl.bindTexture(gl.TEXTURE_2D, texBlob);
    GLH.set(gl, P.decal, 'uMode', 1);
    GLH.set(gl, P.decal, 'uAlpha', 0.42 / (1 + hgt * 8));
    GLH.set(gl, P.decal, 'uM', U.basis([-hz[2] * 0.09, 0, hz[0] * 0.09], [0, 1, 0], [hz[0] * sl, 0, hz[2] * sl], shc));
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    GLH.set(gl, P.decal, 'uMode', 0);
    GLH.set(gl, P.decal, 'uAlpha', 1);
    // 紙皿と色紙
    gl.bindTexture(gl.TEXTURE_2D, texPlate);
    GLH.set(gl, P.decal, 'uM', U.basis([0.2, 0, 0], [0, 1, 0], [0, 0, 0.2], [W.SHEET_O[0] - 0.04, W.DESK_TOP + 0.0006, W.SHEET_C[2] + 0.17]));
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    gl.bindTexture(gl.TEXTURE_2D, texScraps);
    GLH.set(gl, P.decal, 'uM', U.basis([0.17, 0, 0], [0, 1, 0], [0, 0, 0.1275], [W.SHEET_O[0] - 0.02, W.DESK_TOP + 0.0005, W.SHEET_O[2] + 0.0]));
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    // ボンドのシート
    if (S.sheetVis) drawSheet();
    // 注いでいるボンドの流れ・糸
    drawStrands();
    // 落ちてくる小物
    if (S.falling.length) {
      common(P.decal);
      GLH.bindAttrs(gl, P.decal, bDecal, [['aPos', 3], ['aUV', 2]]);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bQuadI);
      GLH.set(gl, P.decal, 'uTex', 5);
      S.falling.forEach(function (f) {
        var k = U.clamp(f.t / f.dur, 0, 1), e = k * k;
        var pos = U.lerp3(f.from, f.to, e);
        pos[1] = U.lerp(f.from[1], f.to[1], e);
        var size = GLUE.SHAPES[f.it.shape].size * 1.28;
        // 影
        gl.bindTexture(gl.TEXTURE_2D, texBlob);
        GLH.set(gl, P.decal, 'uMode', 1);
        GLH.set(gl, P.decal, 'uAlpha', 0.15 + 0.35 * k);
        var hh = pos[1] - W.DESK_TOP;
        var sp = [pos[0] - sd[0] / sd[1] * hh, W.DESK_TOP + 0.003, pos[2] - sd[2] / sd[1] * hh];
        var ss = size * (0.8 + hh * 3);
        GLH.set(gl, P.decal, 'uM', U.basis([ss, 0, 0], [0, 1, 0], [0, 0, ss], sp));
        GLH.set(gl, P.decal, 'uUVR', [0, 0, 1, 1]);
        gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
        // 本体
        gl.bindTexture(gl.TEXTURE_2D, texAtlas);
        GLH.set(gl, P.decal, 'uMode', 0);
        GLH.set(gl, P.decal, 'uAlpha', 1);
        var u0 = f.it.color * 128 / 1024, v0 = f.it.shape * 128 / 1024;
        GLH.set(gl, P.decal, 'uUVR', [u0, v0, u0 + 128 / 1024, v0 + 128 / 1024]);
        var rot = f.it.rot + f.spin * (1 - k);
        var c = Math.cos(rot) * size, s2 = Math.sin(rot) * size;
        var tiltA = (1 - k) * 0.5 * Math.sin(f.t * 9);
        GLH.set(gl, P.decal, 'uM', U.basis([c, Math.sin(tiltA) * size * 0.3, s2], [0, 1, 0], [-s2, 0, c], pos));
        gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
      });
    }
    // 点（ほこり・きらめき）
    drawPoints();
    gl.depthMask(true);
    drawOverlay();
  }

  function drawSheet() {
    var pr = P.sheet;
    common(pr);
    GLH.set(gl, pr, 'uGTex', [1 / W.GW, 1 / W.GH]);
    GLH.set(gl, pr, 'uAlphaMul', S.sheetAlpha);
    var fly = 0, flut = 0, fm = U.basis([1, 0, 0], [0, 1, 0], [0, 0, 1], W.SHEET_C);
    if (S.fly) {
      var k = U.clamp(S.fly.t / S.fly.dur, 0, 1);
      fly = U.smooth(U.clamp(S.fly.t / 0.7, 0, 1));
      flut = Math.sin(Math.min(1, k * 1.3) * Math.PI) * 0.9 * (1 - k);
      fm = flyMatrix();
    }
    GLH.set(gl, pr, 'uFly', fly);
    GLH.set(gl, pr, 'uFlut', flut);
    GLH.set(gl, pr, 'uFlyM', fm);
    var rip = new Float32Array(24);
    S.ripples.forEach(function (r, i) { if (i < 6) rip.set([r.x, r.y, r.t, r.a], i * 4); });
    GLH.set(gl, pr, 'uRip', rip);
    var glint = 0;
    if (S.phase === 'DETACH') glint = Math.max(0, 1 - S.phaseT / 0.6) * 0.8;
    GLH.set(gl, pr, 'uGlint', glint);
    GLH.bindAttrs(gl, pr, bSheetV, [['aUV', 2]]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bSheetI);
    var lifting = S.phase === 'READY' || S.phase === 'PEEL' || S.phase === 'DETACH';
    if (lifting) {
      GLH.set(gl, pr, 'uPass', 0);
      gl.drawElements(gl.TRIANGLES, sg.count, gl.UNSIGNED_SHORT, 0);
      GLH.set(gl, pr, 'uPass', 1);
      gl.drawElements(gl.TRIANGLES, sg.count, gl.UNSIGNED_SHORT, 0);
    } else {
      GLH.set(gl, pr, 'uPass', 2);
      gl.drawElements(gl.TRIANGLES, sg.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  function ribbon(arr, n, A, B, w0, alpha, sagK) {
    // カメラに向いた帯
    var seg = 10;
    var dir = U.sub(B, A), L = U.len(dir);
    if (L < 1e-5) return n;
    var mid = U.mul(U.add(A, B), 0.5);
    var vd = U.norm(U.sub(cam.eye, mid));
    var side = U.norm(U.cross(dir, vd));
    for (var i = 0; i <= seg; i++) {
      var t = i / seg;
      var p = U.lerp3(A, B, t);
      p[1] -= Math.sin(t * Math.PI) * L * sagK;
      var w = w0 * (0.45 + 0.55 * Math.pow(Math.abs(2 * t - 1), 1.5));
      for (var sdx = -1; sdx <= 1; sdx += 2) {
        var q = U.add(p, U.mul(side, w * sdx));
        arr[n++] = q[0]; arr[n++] = q[1]; arr[n++] = q[2]; arr[n++] = sdx; arr[n++] = alpha;
      }
    }
    return n;
  }
  function drawStrands() {
    var lists = [];
    var n = 0, arr = strandArr;
    S.strands.forEach(function (s) {
      if (!s.B) return;
      var L = U.len(U.sub(s.B, s.A));
      var w0 = s.w0 * Math.sqrt(0.006 / Math.max(L, 0.006));
      var st = n;
      if (s.state === 0) n = ribbon(arr, n, s.A, s.B, w0, 1, 0.05);
      else {
        var k = s.k, a = 1 - k;
        var mA = U.lerp3(s.A, s.B, 0.5 * (1 - k)), mB = U.lerp3(s.B, s.A, 0.5 * (1 - k));
        lists.push([st, ribbonCount(arr, n, s.A, mA, w0 * 1.3, a)]);
        n = lists[lists.length - 1][1];
        var st2 = n;
        n = ribbon(arr, n, mB, s.B, w0 * 1.3, a, 0.1);
        lists.push([st2, n]);
        return;
      }
      lists.push([st, n]);
    });
    var milk = false;
    if (S.phase === 'POUR' && S.pour && S.pour.flowing && S.bottle.k > 0.95) {
      var tip = U.add(sheetToWorld(S.pour.tip[0], S.pour.tip[1]), [0, 0.03, 0]);
      var st3 = n;
      n = ribbon(arr, n, tip, sheetToWorld(S.pour.tip[0], S.pour.tip[1]), 0.0026, 1, 0);
      lists.push([st3, n, true]);
      milk = true;
    }
    if (!lists.length) return;
    var pr = P.strand;
    common(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, bStrand);
    gl.bufferData(gl.ARRAY_BUFFER, arr.subarray(0, n), gl.DYNAMIC_DRAW);
    GLH.bindAttrs(gl, pr, bStrand, [['aPos', 3], ['aSA', 2]]);
    lists.forEach(function (l) {
      GLH.set(gl, pr, 'uMilk', l[2] ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, l[0] / 5, (l[1] - l[0]) / 5);
    });
  }
  function ribbonCount(arr, n, A, B, w0, a) { return ribbon(arr, n, A, B, w0, a, 0.1); }

  function drawPoints() {
    var n = 0, arr = ptsArr;
    // ほこり（日なたでだけ見える）
    var tt = S.t;
    dust.forEach(function (d) {
      var p = d.p;
      var x = p[0] + Math.sin(tt * 0.07 + d.ph) * 0.3, y = p[1] + Math.sin(tt * 0.05 + d.ph * 1.3) * 0.15 + Math.sin(tt * 0.3 + d.ph) * 0.02, z = p[2] + Math.cos(tt * 0.06 + d.ph * 0.7) * 0.3;
      var tw = 0.55 + 0.45 * Math.sin(tt * (1.5 + d.s) + d.ph * 3);
      arr[n++] = x; arr[n++] = y; arr[n++] = z; arr[n++] = 0.006 * d.s;
      arr[n++] = 1.0; arr[n++] = 0.86; arr[n++] = 0.62; arr[n++] = 0.22 * tw;
    });
    var nDust = n / 8;
    S.sparkles.forEach(function (s) {
      if (n / 8 >= 590) return;
      var k = s.t / s.life;
      var a = Math.sin(Math.min(1, k) * Math.PI) * s.a;
      arr[n++] = s.p[0]; arr[n++] = s.p[1]; arr[n++] = s.p[2]; arr[n++] = s.size * (0.6 + 0.6 * Math.sin(k * Math.PI));
      arr[n++] = s.col[0] * 2.2; arr[n++] = s.col[1] * 2.2; arr[n++] = s.col[2] * 2.2; arr[n++] = a;
    });
    var pr = P.pts;
    gl.useProgram(pr.p);
    GLH.set(gl, pr, 'uVP', cam.VP);
    GLH.set(gl, pr, 'uSunDir', S.sun);
    GLH.set(gl, pr, 'uCurt', S.curt);
    GLH.set(gl, pr, 'uPx', canvas.height / (2 * Math.tan(cam.fovy / 2)));
    gl.bindBuffer(gl.ARRAY_BUFFER, bPts);
    gl.bufferData(gl.ARRAY_BUFFER, arr.subarray(0, n), gl.DYNAMIC_DRAW);
    GLH.bindAttrs(gl, pr, bPts, [['aP', 4], ['aC', 4]]);
    GLH.set(gl, pr, 'uGateOn', 1); GLH.set(gl, pr, 'uKind', 0);
    gl.drawArrays(gl.POINTS, 0, nDust);
    if (n / 8 > nDust) {
      GLH.set(gl, pr, 'uGateOn', 0); GLH.set(gl, pr, 'uKind', 1);
      gl.drawArrays(gl.POINTS, nDust, n / 8 - nDust);
    }
  }

  // ---------- ループ ----------
  var last = performance.now();
  function frame(now) {
    if (window.D04 && window.D04.paused) { last = now; requestAnimationFrame(frame); return; }
    var dtr = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dtr * SPEED);
    render();
    // 重いときは解像度を下げる
    if (!FORCE_DPR) {
      ftAcc += dtr; ftN++;
      if (ftN >= 40) {
        ft = ftAcc / ftN * 1000; ftAcc = 0; ftN = 0;
        var maxD = Math.min(window.devicePixelRatio || 1, 2);
        if (ft > 21 && dprCur > 0.8) dprCur = Math.max(0.8, dprCur - 0.15);
        else if (ft < 14.5 && dprCur < maxD) dprCur = Math.min(maxD, dprCur + 0.1);
      }
    }
    requestAnimationFrame(frame);
  }
  newRound();
  S.round = 1;
  S.sun = sunDir();
  requestAnimationFrame(frame);

  // ---------- 検証用 ----------
  window.D04 = {
    S: S,
    advance: function (sec, step) {
      step = step || 1 / 30;
      for (var t = 0; t < sec; t += step) update(step);
      render();
    },
    render: render,
    screen: function (p) { return worldToScreen(p); },
    sheetScreen: function (x, y) { updateCamera(); return worldToScreen(sheetToWorld(x, y)); },
    tap: function (x, y) { onDown({ preventDefault: function () {}, pointerId: 99, clientX: x, clientY: y }); onUp({ preventDefault: function () {}, pointerId: 99, clientX: x, clientY: y }); },
    drag: function (x0, y0, x1, y1, n) {
      onDown({ preventDefault: function () {}, pointerId: 98, clientX: x0, clientY: y0 });
      for (var i = 1; i <= n; i++) {
        onMove({ preventDefault: function () {}, pointerId: 98, clientX: U.lerp(x0, x1, i / n), clientY: U.lerp(y0, y1, i / n) });
        update(1 / 30);
      }
      onUp({ preventDefault: function () {}, pointerId: 98, clientX: x1, clientY: y1 });
      render();
    }
  };
})();

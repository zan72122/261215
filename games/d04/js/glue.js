// ボンドの高さ場・レース模様・埋め込む小物・焼き付け
'use strict';
var GLUE = (function () {
  var GW = W.GW, GH = W.GH, SW = W.SHEET_W, SD = W.SHEET_D;
  var PXM = GW / SW; // 1m あたりのピクセル
  var h = new Float32Array(GW * GH);
  var prot = new Float32Array(GW * GH);
  var packed = new Uint8Array(GW * GH * 4);
  var dirty0 = GH, dirty1 = -1;

  function markDirty(y0, y1) { if (y0 < dirty0) dirty0 = y0; if (y1 > dirty1) dirty1 = y1; }
  function clear() {
    h.fill(0); prot.fill(0);
    dirty0 = 0; dirty1 = GH - 1;
  }
  function sampleH(x, y) { // x,y: シート座標 m（双線形）
    var fx = x * PXM - 0.5, fy = y * PXM - 0.5;
    var ix = Math.floor(fx), iy = Math.floor(fy);
    if (ix < 0 || iy < 0 || ix >= GW - 1 || iy >= GH - 1) return 0;
    var tx = fx - ix, ty = fy - iy, i = iy * GW + ix;
    return (h[i] * (1 - tx) + h[i + 1] * tx) * (1 - ty) + (h[i + GW] * (1 - tx) + h[i + GW + 1] * tx) * ty;
  }
  function hAtPx(ix, iy) { if (ix < 0 || iy < 0 || ix >= GW || iy >= GH) return 0; return h[iy * GW + ix]; }

  // ドーム状（線）
  function splatDome(cx, cy, r, hg) {
    var px = cx * PXM, py = cy * PXM, pr = r * PXM;
    var x0 = Math.max(0, Math.floor(px - pr - 1)), x1 = Math.min(GW - 1, Math.ceil(px + pr + 1));
    var y0 = Math.max(0, Math.floor(py - pr - 1)), y1 = Math.min(GH - 1, Math.ceil(py + pr + 1));
    var ip = 1 / pr;
    for (var y = y0; y <= y1; y++) {
      var dy = (y + 0.5 - py) * ip;
      for (var x = x0; x <= x1; x++) {
        var dx = (x + 0.5 - px) * ip;
        var d2 = dx * dx + dy * dy;
        if (d2 >= 1) continue;
        var v = hg * Math.pow(1 - d2, 0.55);
        var i = y * GW + x;
        if (v > h[i]) h[i] = v;
      }
    }
    markDirty(y0, y1);
  }
  // 水たまり（平らな頂上と丸い縁）
  function splatPool(cx, cy, R, hg) {
    var px = cx * PXM, py = cy * PXM, pr = R * PXM, ew = 0.0065 * PXM;
    var x0 = Math.max(0, Math.floor(px - pr - 1)), x1 = Math.min(GW - 1, Math.ceil(px + pr + 1));
    var y0 = Math.max(0, Math.floor(py - pr - 1)), y1 = Math.min(GH - 1, Math.ceil(py + pr + 1));
    for (var y = y0; y <= y1; y++) {
      var dy = y + 0.5 - py;
      for (var x = x0; x <= x1; x++) {
        var dx = x + 0.5 - px;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d >= pr) continue;
        var t = Math.min(1, (pr - d) / ew);
        var v = hg * (1 - (1 - t) * (1 - t)) * (1 + 0.07 * (1 - (d * d) / (pr * pr)));
        var i = y * GW + x;
        if (v > h[i]) h[i] = v;
      }
    }
    markDirty(y0, y1);
  }
  // なめらかにする（継ぎ目の角を丸める）
  function blur(passes) {
    var tmp = new Float32Array(GW * GH);
    for (var p = 0; p < passes; p++) {
      var x, y, i;
      for (y = 0; y < GH; y++) for (x = 0; x < GW; x++) {
        i = y * GW + x;
        var l = x > 0 ? h[i - 1] : h[i], r = x < GW - 1 ? h[i + 1] : h[i];
        tmp[i] = h[i] * 0.5 + (l + r) * 0.25;
      }
      for (y = 0; y < GH; y++) for (x = 0; x < GW; x++) {
        i = y * GW + x;
        var u = y > 0 ? tmp[i - GW] : tmp[i], d = y < GH - 1 ? tmp[i + GW] : tmp[i];
        h[i] = tmp[i] * 0.5 + (u + d) * 0.25;
      }
    }
    markDirty(0, GH - 1);
  }
  function pack(gl, tex) {
    if (dirty1 < dirty0) return false;
    var y0 = dirty0, y1 = dirty1;
    for (var y = y0; y <= y1; y++) {
      for (var x = 0; x < GW; x++) {
        var i = y * GW + x, v = h[i];
        if (v < 0) v = 0; if (v > 0.999) v = 0.999;
        v *= 255;
        var r = Math.floor(v);
        var o = i * 4;
        packed[o] = r; packed[o + 1] = Math.floor((v - r) * 255); packed[o + 2] = Math.min(255, prot[i] * 255) | 0; packed[o + 3] = 255;
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, GW, y1 - y0 + 1, gl.RGBA, gl.UNSIGNED_BYTE, packed.subarray(y0 * GW * 4, (y1 + 1) * GW * 4));
    dirty0 = GH; dirty1 = -1;
    return true;
  }

  // ---------- レース模様の設計 ----------
  function genLace(seed) {
    var r = U.rng(seed * 7919 + 13);
    var cx = SW / 2, cy = SD / 2, ax = 0.335, ay = 0.192;
    var nS = 6 + Math.floor(r() * 4), ph = r() * 6.28, ph2 = r() * 6.28;
    var outer = [], N = 220, k;
    function ell(th) {
      var rr = 1 + 0.075 * Math.sin(nS * th + ph) + 0.03 * Math.sin(3 * th + ph2);
      return [cx + ax * rr * Math.cos(th), cy + ay * rr * Math.sin(th)];
    }
    var th0 = Math.PI * (0.6 + r() * 0.3);
    for (k = 0; k <= N; k++) outer.push(ell(th0 + k / N * Math.PI * 2));
    // 池
    var pools = [], tries = 0;
    while (pools.length < 8 && tries < 400) {
      tries++;
      var a = r() * Math.PI * 2, rad = Math.sqrt(r()) * 0.78;
      var p = [cx + Math.cos(a) * ax * rad, cy + Math.sin(a) * ay * rad];
      var R = 0.034 + r() * 0.016;
      var ok = true;
      for (var j = 0; j < pools.length; j++) {
        var q = pools[j];
        if (Math.hypot(p[0] - q.c[0], p[1] - q.c[1]) < R + q.R + 0.05) { ok = false; break; }
      }
      if (ok) pools.push({ c: p, R: R });
    }
    // 最小全域木 + 少しの追加の糸
    var n = pools.length, inT = [true], edges = [], i;
    for (i = 1; i < n; i++) inT.push(false);
    for (var c = 1; c < n; c++) {
      var best = null, bd = 1e9;
      for (i = 0; i < n; i++) if (inT[i]) for (j = 0; j < n; j++) if (!inT[j]) {
        var d = Math.hypot(pools[i].c[0] - pools[j].c[0], pools[i].c[1] - pools[j].c[1]);
        if (d < bd) { bd = d; best = [i, j]; }
      }
      inT[best[1]] = true; edges.push(best);
    }
    var cand = [];
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      var has = edges.some(function (e) { return (e[0] === i && e[1] === j) || (e[0] === j && e[1] === i); });
      if (!has) cand.push([i, j, Math.hypot(pools[i].c[0] - pools[j].c[0], pools[i].c[1] - pools[j].c[1])]);
    }
    cand.sort(function (A, B) { return A[2] - B[2]; });
    for (i = 0; i < Math.min(3, cand.length); i++) edges.push([cand[i][0], cand[i][1]]);
    // 外周へのつなぎ
    function nearestOuter(pt) {
      var bi = 0, bdd = 1e9;
      for (var m = 0; m < outer.length; m++) {
        var dd = Math.hypot(outer[m][0] - pt[0], outer[m][1] - pt[1]);
        if (dd < bdd) { bdd = dd; bi = m; }
      }
      return [bi, bdd];
    }
    var spokes = pools.map(function (pl, idx) { var no = nearestOuter(pl.c); return { i: idx, o: no[0], d: no[1] }; });
    spokes.sort(function (A, B) { return A.d - B.d; });
    spokes = spokes.slice(0, Math.min(4, spokes.length));

    function curve(p0, p1, bend) {
      var mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
      var dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy);
      var ctl = [mx - dy / L * bend * L, my + dx / L * bend * L];
      var pts = [], steps = Math.max(4, Math.ceil(L / 0.004));
      for (var s = 0; s <= steps; s++) {
        var t = s / steps, u = 1 - t;
        pts.push([u * u * p0[0] + 2 * u * t * ctl[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * ctl[1] + t * t * p1[1]]);
      }
      return pts;
    }
    // 筆順
    var actions = [];
    // 外周に小さな輪を挿入
    var loopsAt = {}, nl = 7;
    for (k = 0; k < nl; k++) loopsAt[Math.floor((k + 0.5) / nl * N)] = true;
    var o2 = [];
    for (k = 0; k < outer.length; k++) {
      o2.push(outer[k]);
      if (loopsAt[k]) {
        var pk = outer[k], pn = outer[Math.min(N, k + 1)];
        var tx = pn[0] - pk[0], ty = pn[1] - pk[1], tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        var nx = ty, ny = -tx; // 外向き（時計回り基準）
        var vx = pk[0] - cx, vy = pk[1] - cy;
        if (nx * vx + ny * vy < 0) { nx = -nx; ny = -ny; }
        var lr = 0.012 + r() * 0.004;
        var lc = [pk[0] + nx * lr, pk[1] + ny * lr];
        var a0 = Math.atan2(pk[1] - lc[1], pk[0] - lc[0]);
        var dir = (tx * ny - ty * nx) > 0 ? 1 : -1;
        for (var s = 1; s <= 18; s++) {
          var aa = a0 + dir * s / 18 * Math.PI * 2;
          o2.push([lc[0] + Math.cos(aa) * lr, lc[1] + Math.sin(aa) * lr]);
        }
      }
    }
    actions.push({ t: 'stroke', pts: o2 });
    var filled = {};
    function poolAct(idx) { if (!filled[idx]) { filled[idx] = true; actions.push({ t: 'pool', c: pools[idx].c, R: pools[idx].R }); } }
    // 線を近い順に
    var remaining = edges.slice(), cur = pools[0] ? pools[0].c : [cx, cy];
    while (remaining.length) {
      var bi2 = 0, bd2 = 1e9, flip = false;
      for (i = 0; i < remaining.length; i++) {
        var e0 = pools[remaining[i][0]].c, e1 = pools[remaining[i][1]].c;
        var d0 = Math.hypot(e0[0] - cur[0], e0[1] - cur[1]), d1 = Math.hypot(e1[0] - cur[0], e1[1] - cur[1]);
        if (d0 < bd2) { bd2 = d0; bi2 = i; flip = false; }
        if (d1 < bd2) { bd2 = d1; bi2 = i; flip = true; }
      }
      var ed = remaining.splice(bi2, 1)[0];
      var ia = flip ? ed[1] : ed[0], ib = flip ? ed[0] : ed[1];
      poolAct(ia);
      actions.push({ t: 'stroke', pts: curve(pools[ia].c, pools[ib].c, (r() - 0.5) * 0.5) });
      poolAct(ib);
      cur = pools[ib].c;
    }
    spokes.forEach(function (sp) {
      actions.push({ t: 'stroke', pts: curve(pools[sp.i].c, outer[sp.o], (r() - 0.5) * 0.4) });
    });
    for (i = 0; i < n; i++) poolAct(i);
    return { actions: actions, pools: pools, outer: outer };
  }

  // ---------- 注ぎ（ノズルの動き） ----------
  function Pour(lace, duration) {
    this.lace = lace;
    var segs = [], t = 0, last = null;
    var SPD = 0.75, TRV = 1.6, DW = 0.24;
    lace.actions.forEach(function (a) {
      var start = a.t === 'stroke' ? a.pts[0] : a.c;
      if (last) {
        var dl = Math.hypot(start[0] - last[0], start[1] - last[1]);
        if (dl > 0.002) { segs.push({ t: 'travel', a: last, b: start, t0: t, dur: dl / TRV }); t += dl / TRV; }
      }
      if (a.t === 'stroke') {
        var L = 0, cum = [0];
        for (var k = 1; k < a.pts.length; k++) { L += Math.hypot(a.pts[k][0] - a.pts[k - 1][0], a.pts[k][1] - a.pts[k - 1][1]); cum.push(L); }
        segs.push({ t: 'stroke', pts: a.pts, cum: cum, L: L, t0: t, dur: L / SPD, done: 0 });
        t += L / SPD;
        last = a.pts[a.pts.length - 1];
      } else {
        segs.push({ t: 'pool', c: a.c, R: a.R, t0: t, dur: DW });
        t += DW; last = a.c;
      }
    });
    var sc = duration / t;
    segs.forEach(function (s) { s.t0 *= sc; s.dur *= sc; });
    this.segs = segs; this.total = duration; this.time = 0; this.si = 0;
    this.tip = segs.length ? (segs[0].pts ? segs[0].pts[0] : segs[0].c) : [SW / 2, SD / 2];
    this.flowing = false; this.done = false;
    this.lineSeed = Math.random() * 100;
  }
  Pour.prototype.posOnStroke = function (s, dist) {
    var cum = s.cum, k = 1;
    while (k < cum.length - 1 && cum[k] < dist) k++;
    var a = s.pts[k - 1], b = s.pts[k], seg = cum[k] - cum[k - 1] || 1;
    var t = U.clamp((dist - cum[k - 1]) / seg, 0, 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  Pour.prototype.update = function (dt) {
    if (this.done) return;
    this.time += dt;
    this.flowing = false;
    while (this.si < this.segs.length) {
      var s = this.segs[this.si];
      var lt = Math.min(this.time - s.t0, s.dur);
      if (s.t === 'travel') {
        var k = U.smooth(lt / s.dur);
        this.tip = [U.lerp(s.a[0], s.b[0], k), U.lerp(s.a[1], s.b[1], k)];
      } else if (s.t === 'pool') {
        var g = U.clamp(lt / s.dur, 0, 1);
        var e = 1 - (1 - g) * (1 - g);
        splatPool(s.c[0], s.c[1], s.R * (0.35 + 0.65 * e), 0.74);
        this.tip = [s.c[0] + Math.cos(g * 9) * s.R * 0.25 * (1 - g), s.c[1] + Math.sin(g * 9) * s.R * 0.25 * (1 - g)];
        this.flowing = true;
      } else {
        var dist = s.L * U.clamp(lt / s.dur, 0, 1);
        var d0 = s.done;
        var step = 0.0011;
        for (var dd = d0; dd <= dist; dd += step) {
          var p = this.posOnStroke(s, dd);
          var wv = 0.0047 + 0.0008 * Math.sin(dd * 37 + this.lineSeed) + 0.0004 * Math.sin(dd * 113 + this.lineSeed * 2);
          splatDome(p[0], p[1], wv, 0.42 + 0.05 * Math.sin(dd * 23 + this.lineSeed));
          s.done = dd + step;
        }
        this.tip = this.posOnStroke(s, dist);
        this.flowing = true;
      }
      if (this.time >= s.t0 + s.dur) { this.si++; continue; }
      break;
    }
    if (this.si >= this.segs.length) { this.done = true; this.flowing = false; }
  };

  // ---------- 埋め込む小物 ----------
  var COLORS = ['#e8303a', '#f5902a', '#f7d23a', '#3cb85a', '#2f7fe0', '#5ec4f0', '#f070b0', '#9a5ad0'];
  var SHAPES = [
    { name: 'bead', size: 0.024, w: 0.25, lens: 1 },
    { name: 'heart', size: 0.030, w: 0.15, lens: 1 },
    { name: 'star', size: 0.032, w: 0.12, lens: 0 },
    { name: 'tri', size: 0.060, w: 0.17, lens: 0 },
    { name: 'sq', size: 0.050, w: 0.16, lens: 0 },
    { name: 'circ', size: 0.052, w: 0.15, lens: 0 }
  ];
  function hexRgb(c) { var n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgbStr(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')'; }
  function mixc(c, t, k) { return [c[0] + (t[0] - c[0]) * k, c[1] + (t[1] - c[1]) * k, c[2] + (t[2] - c[2]) * k]; }
  function heartPath(ctx, cx, cy, r) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.85);
    ctx.bezierCurveTo(cx - r * 1.25, cy + r * 0.05, cx - r * 0.85, cy - r * 0.95, cx, cy - r * 0.35);
    ctx.bezierCurveTo(cx + r * 0.85, cy - r * 0.95, cx + r * 1.25, cy + r * 0.05, cx, cy + r * 0.85);
    ctx.closePath();
  }
  function starPath(ctx, cx, cy, r, n, inner) {
    ctx.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * inner : r;
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); else ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  // r: 半径(px)
  function drawItem(ctx, shape, colHex, cx, cy, r, rot) {
    var c = hexRgb(colHex), W8 = [255, 255, 255], K = [0, 0, 0];
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(rot || 0); ctx.translate(-cx, -cy);
    var nm = SHAPES[shape].name;
    if (nm === 'bead' || nm === 'heart') {
      var g = ctx.createRadialGradient(cx + r * 0.22, cy - r * 0.28, r * 0.05, cx, cy, r * 1.05);
      g.addColorStop(0, rgbStr(mixc(c, W8, 0.5)));
      g.addColorStop(0.5, rgbStr(c));
      g.addColorStop(1, rgbStr(mixc(c, K, 0.5)));
      ctx.fillStyle = g;
      if (nm === 'bead') { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); } else heartPath(ctx, cx, cy, r);
      ctx.fill();
      ctx.save();
      ctx.clip();
      var g2 = ctx.createRadialGradient(cx - r * 0.38, cy + r * 0.42, 0, cx - r * 0.38, cy + r * 0.42, r * 0.75);
      g2.addColorStop(0, rgbStr(mixc(c, W8, 0.65), 0.75));
      g2.addColorStop(1, rgbStr(c, 0));
      ctx.fillStyle = g2; ctx.fillRect(cx - r * 1.5, cy - r * 1.5, r * 3, r * 3);
      if (nm === 'bead') {
        ctx.fillStyle = rgbStr(mixc(c, K, 0.55), 0.55);
        ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.18, r * 0.18, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.ellipse(cx + r * 0.33, cy - r * 0.38, r * 0.24, r * 0.12, -0.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(cx - r * 0.42, cy + r * 0.3, r * 0.1, r * 0.06, -0.7, 0, Math.PI * 2); ctx.fill();
    } else if (nm === 'star') {
      var lg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      lg.addColorStop(0, rgbStr(mixc(c, W8, 0.55)));
      lg.addColorStop(0.35, rgbStr(c));
      lg.addColorStop(0.55, rgbStr(mixc(c, W8, 0.35)));
      lg.addColorStop(0.75, rgbStr(mixc(c, K, 0.35)));
      lg.addColorStop(1, rgbStr(mixc(c, W8, 0.2)));
      ctx.fillStyle = lg;
      starPath(ctx, cx, cy, r, 5, 0.47); ctx.fill();
      ctx.strokeStyle = rgbStr(mixc(c, W8, 0.6), 0.9); ctx.lineWidth = Math.max(1, r * 0.06); ctx.stroke();
      ctx.fillStyle = rgbStr(mixc(c, K, 0.5), 0.8);
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.09, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = rgbStr(c);
      ctx.beginPath();
      if (nm === 'tri') { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.95, cy + r * 0.7); ctx.lineTo(cx - r * 0.95, cy + r * 0.7); ctx.closePath(); }
      else if (nm === 'sq') { ctx.rect(cx - r * 0.78, cy - r * 0.78, r * 1.56, r * 1.56); }
      else { ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2); }
      ctx.fill();
      ctx.save(); ctx.clip();
      // 紙の繊維
      for (var k = 0; k < 18; k++) {
        ctx.fillStyle = k % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(cx - r + Math.random() * 2 * r, cy - r + Math.random() * 2 * r, r * 0.5 * Math.random() + 1, 1);
      }
      var sg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      sg.addColorStop(0, 'rgba(255,255,255,0.18)'); sg.addColorStop(1, 'rgba(0,0,0,0.10)');
      ctx.fillStyle = sg; ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      ctx.restore();
      ctx.strokeStyle = rgbStr(mixc(c, K, 0.25), 0.5); ctx.lineWidth = Math.max(1, r * 0.04); ctx.stroke();
    }
    ctx.restore();
  }
  // 小物の図鑑（落下中の表示用）
  var atlas = document.createElement('canvas');
  atlas.width = 1024; atlas.height = 1024;
  (function () {
    var ctx = atlas.getContext('2d');
    for (var s = 0; s < SHAPES.length; s++) for (var c = 0; c < COLORS.length; c++) {
      drawItem(ctx, s, COLORS[c], c * 128 + 64, s * 128 + 64, 50, 0);
    }
  })();

  // 埋め込み物テクスチャ
  var inc = document.createElement('canvas');
  inc.width = W.IW; inc.height = W.IH;
  var incCtx = inc.getContext('2d');
  var IPX = W.IW / SW;
  var items = [];
  function clearInc() { incCtx.clearRect(0, 0, W.IW, W.IH); items = []; }

  // 着地：テクスチャに描き込み、高さ場に盛り上がりを足す
  function placeItem(it) {
    var r = SHAPES[it.shape].size / 2;
    var cx = it.x * IPX, cy = it.y * IPX, rp = r * IPX;
    drawItem(incCtx, it.shape, COLORS[it.color], cx, cy, rp, it.rot);
    items.push(it);
    // 盛り上がり（ビーズはドーム、紙は薄い板）
    var lens = SHAPES[it.shape].lens;
    var px = it.x * PXM, py = it.y * PXM, pr = r * PXM;
    var x0 = Math.max(0, Math.floor(px - pr - 6)), x1 = Math.min(GW - 1, Math.ceil(px + pr + 6));
    var y0 = Math.max(0, Math.floor(py - pr - 6)), y1 = Math.min(GH - 1, Math.ceil(py + pr + 6));
    var mw = 0.004 * PXM;
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var dx = x + 0.5 - px, dy = y + 0.5 - py, d = Math.sqrt(dx * dx + dy * dy);
      var i = y * GW + x;
      if (d < pr) {
        var pv = lens ? Math.sqrt(1 - (d * d) / (pr * pr)) : 0.18 * U.clamp((pr - d) / 3, 0, 1);
        if (pv > prot[i]) prot[i] = pv;
      } else if (d < pr + mw && h[i] > 0.02) {
        var k = 1 - (d - pr) / mw;
        h[i] = Math.min(0.999, h[i] + 0.10 * k * k);
      }
    }
    markDirty(y0, y1);
    // 描いた範囲
    var pad = 4;
    var rx = Math.max(0, Math.floor(cx - rp * 1.5 - pad)), ry = Math.max(0, Math.floor(cy - rp * 1.5 - pad));
    var rx1 = Math.min(W.IW, Math.ceil(cx + rp * 1.5 + pad)), ry1 = Math.min(W.IH, Math.ceil(cy + rp * 1.5 + pad));
    return [rx, ry, rx1 - rx, ry1 - ry];
  }
  function uploadIncRect(gl, tex, rect) {
    if (rect[2] <= 0 || rect[3] <= 0) return;
    var d = incCtx.getImageData(rect[0], rect[1], rect[2], rect[3]);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, rect[0], rect[1], rect[2], rect[3], gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.data.buffer));
  }
  function uploadIncAll(gl, tex) {
    var d = incCtx.getImageData(0, 0, W.IW, W.IH);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W.IW, W.IH, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.data.buffer));
  }

  // タップ位置からいちばん近いボンドの上の場所
  function snapToGlue(x, y) {
    if (sampleH(x, y) > 0.2) return [x, y];
    var best = null, bd = 1e9, step = 6;
    for (var iy = 2; iy < GH - 2; iy += step) for (var ix = 2; ix < GW - 2; ix += step) {
      var v = h[iy * GW + ix];
      if (v < 0.3) continue;
      var px = (ix + 0.5) / PXM, py = (iy + 0.5) / PXM;
      var d = Math.hypot(px - x, py - y) - v * 0.02;
      if (d < bd) { bd = d; best = [px, py]; }
    }
    return best;
  }
  function randomGlueSpot(rnd, pools) {
    if (pools && pools.length && rnd() < 0.75) {
      var p = pools[Math.floor(rnd() * pools.length)];
      var a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * p.R * 0.7;
      return [p.c[0] + Math.cos(a) * rr, p.c[1] + Math.sin(a) * rr];
    }
    for (var k = 0; k < 60; k++) {
      var x = 0.04 + rnd() * (SW - 0.08), y = 0.04 + rnd() * (SD - 0.08);
      if (sampleH(x, y) > 0.3) return [x, y];
    }
    return [SW / 2, SD / 2];
  }
  // 剥がす方向に沿った範囲
  function peelRange(pd) {
    var mn = 1e9, mx = -1e9, eMin = 0;
    for (var iy = 0; iy < GH; iy += 2) for (var ix = 0; ix < GW; ix += 2) {
      if (h[iy * GW + ix] < 0.015) continue;
      var x = (ix + 0.5) / PXM, y = (iy + 0.5) / PXM;
      var w = x * pd[0] + y * pd[1];
      if (w < mn) { mn = w; eMin = -x * pd[1] + y * pd[0]; }
      if (w > mx) mx = w;
    }
    for (var k = 0; k < items.length; k++) {
      var it = items[k], r = SHAPES[it.shape].size / 2;
      var w2 = it.x * pd[0] + it.y * pd[1];
      if (w2 - r < mn) mn = w2 - r; if (w2 + r > mx) mx = w2 + r;
    }
    if (mn > mx) { mn = 0; mx = 0.5; }
    return [mn, mx, eMin];
  }
  // 前線上のボンドがある場所（糸を引く位置）
  function frontGlueSpots(pd, start, p, count, rnd) {
    var pe = [-pd[1], pd[0]], out = [];
    for (var k = 0; k < count * 6 && out.length < count; k++) {
      var e = (rnd() - 0.5) * 1.2;
      var w = p + start;
      var x = pd[0] * w + pe[0] * e, y = pd[1] * w + pe[1] * e;
      if (x < 0 || y < 0 || x > SW || y > SD) continue;
      var hv = sampleH(x, y);
      if (hv > 0.05) out.push({ e: e, h: hv });
    }
    return out;
  }

  // ---------- 窓に貼ったシートの光（デカール）へ焼き付け ----------
  function bakeSheet(decal, slot, tilt) {
    var D = W.DEC_W / W.DEC_WM;
    var incData = incCtx.getImageData(0, 0, W.IW, W.IH).data;
    var hw = SW / 2, hd = SD / 2, ct = Math.cos(tilt), st = Math.sin(tilt);
    var ext = Math.abs(hw * ct) + Math.abs(hd * st) + 0.01, eyt = Math.abs(hw * st) + Math.abs(hd * ct) + 0.01;
    var x0 = Math.max(0, Math.floor((slot[0] - ext - W.DEC_X0) * D)), x1 = Math.min(W.DEC_W - 1, Math.ceil((slot[0] + ext - W.DEC_X0) * D));
    var y0 = Math.max(0, Math.floor((slot[1] - eyt - W.DEC_Y0) * D)), y1 = Math.min(W.DEC_H - 1, Math.ceil((slot[1] + eyt - W.DEC_Y0) * D));
    var w = x1 - x0 + 1, hh = y1 - y0 + 1;
    var out = new Uint8Array(w * hh * 4);
    var SH = 0.42; // 乾いて縮んだ厚み
    var px = 1.6 / D;
    for (var y = 0; y < hh; y++) for (var x = 0; x < w; x++) {
      var wx = W.DEC_X0 + (x0 + x + 0.5) / D - slot[0], wy = W.DEC_Y0 + (y0 + y + 0.5) / D - slot[1];
      // 窓上の座標 → シート座標（u は右、v は下）
      var lu = wx * ct + wy * st, lv = -wx * st + wy * ct;
      var su = lu + hw, sv = -lv + hd;
      var T = [1, 1, 1], caus = 1;
      if (su > 0 && sv > 0 && su < SW && sv < SD) {
        var hc = sampleH(su, sv) * SH;
        var cov = U.sstep(0.004, 0.014, hc);
        if (cov > 0) {
          var lap = (sampleH(su + px, sv) + sampleH(su - px, sv) + sampleH(su, sv + px) + sampleH(su, sv - px)) * SH - 4 * hc;
          // 盛り上がった線はレンズになって光を集め、縁は光を逃がして暗くなる
          caus = U.clamp(1 - lap * 170.0, 0.2, 1.98);
          caus = 1 + (caus - 1) * cov;
          var gm = 1 - 0.13 * cov;
          T = [gm, gm * 0.975, gm * 0.9];
        }
        var ix = Math.min(W.IW - 1, Math.max(0, Math.floor(su * IPX))), iy = Math.min(W.IH - 1, Math.max(0, Math.floor(sv * IPX)));
        var o = (iy * W.IW + ix) * 4, ia = incData[o + 3] / 255;
        if (ia > 0.01) {
          var cr = incData[o] / 255, cg = incData[o + 1] / 255, cb = incData[o + 2] / 255;
          // どの小物か
          var kind = 0, lensK = 0;
          for (var k = items.length - 1; k >= 0; k--) {
            var it = items[k], rr = SHAPES[it.shape].size / 2;
            var ddx = su - it.x, ddy = sv - it.y;
            if (ddx * ddx + ddy * ddy < rr * rr * 1.3) {
              kind = SHAPES[it.shape].name === 'star' ? 2 : (SHAPES[it.shape].lens ? 1 : 3);
              if (kind === 1) lensK = Math.sqrt(ddx * ddx + ddy * ddy) / rr;
              break;
            }
          }
          var lr = Math.pow(cr, 2.2), lg = Math.pow(cg, 2.2), lb = Math.pow(cb, 2.2);
          var ti;
          if (kind === 1) {
            ti = [lr * 1.2 + 0.02, lg * 1.2 + 0.02, lb * 1.2 + 0.02];
            var foc = lensK < 0.5 ? 1.25 + 0.7 * (1 - lensK / 0.5) : (lensK < 0.8 ? 1.0 : 0.35);
            caus *= 1 + (foc - 1) * ia;
          } else if (kind === 2) {
            ti = [0.10 + lr * 0.25, 0.10 + lg * 0.25, 0.10 + lb * 0.25];
          } else {
            ti = [0.03 + lr * 0.97, 0.03 + lg * 0.97, 0.03 + lb * 0.97];
          }
          T = [T[0] * (1 - ia + ia * ti[0]), T[1] * (1 - ia + ia * ti[1]), T[2] * (1 - ia + ia * ti[2])];
        }
      }
      var oo = (y * w + x) * 4;
      out[oo] = Math.min(255, T[0] * 255) | 0;
      out[oo + 1] = Math.min(255, T[1] * 255) | 0;
      out[oo + 2] = Math.min(255, T[2] * 255) | 0;
      out[oo + 3] = Math.min(255, caus * 128) | 0;
    }
    return { x: x0, y: y0, w: w, h: hh, data: out };
  }

  // 机に残る跡
  function bakeTrace(trace) {
    var TW = W.TR_W, TH = W.TR_H;
    for (var j = 0; j < TH; j++) {
      var z = W.DESK_Z0 + (j + 0.5) / TH * W.DESK_D - W.SHEET_O[2];
      if (z < 0 || z > SD) continue;
      for (var i = 0; i < TW; i++) {
        var x = W.DESK_X0 + (i + 0.5) / TW * W.DESK_W - W.SHEET_O[0];
        if (x < 0 || x > SW) continue;
        // 2x2 で平均して縁をなめらかに
        var dxs = 0.25 * W.DESK_W / TW, dzs = 0.25 * W.DESK_D / TH;
        var v = (U.sstep(0.010, 0.03, sampleH(x - dxs, z - dzs)) + U.sstep(0.010, 0.03, sampleH(x + dxs, z - dzs)) +
                 U.sstep(0.010, 0.03, sampleH(x - dxs, z + dzs)) + U.sstep(0.010, 0.03, sampleH(x + dxs, z + dzs))) * 0.25;
        var o = (j * TW + i) * 4;
        var nv = Math.max(trace[o], v * 255) | 0;
        trace[o] = nv; trace[o + 1] = nv; trace[o + 2] = nv; trace[o + 3] = 255;
      }
    }
  }

  return {
    PXM: PXM, h: h, clear: clear, clearInc: clearInc, sampleH: sampleH, blur: blur, pack: pack,
    genLace: genLace, Pour: Pour, SHAPES: SHAPES, COLORS: COLORS, atlas: atlas, inc: inc,
    placeItem: placeItem, uploadIncRect: uploadIncRect, uploadIncAll: uploadIncAll, snapToGlue: snapToGlue,
    randomGlueSpot: randomGlueSpot, peelRange: peelRange, frontGlueSpots: frontGlueSpots,
    bakeSheet: bakeSheet, bakeTrace: bakeTrace, items: function () { return items; }, drawItem: drawItem
  };
})();

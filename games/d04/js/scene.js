// 図工室の形（床・壁・机・角椅子・ボンドのびん）
'use strict';
var SCENE = (function () {
  // 頂点: pos3 nrm3 uv2 mat1
  function Builder() { this.v = []; this.i = []; this.n = 0; }
  Builder.prototype.quad = function (p0, p1, p2, p3, nrm, mat) {
    var b = this.n, ps = [p0, p1, p2, p3], uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (var k = 0; k < 4; k++) {
      this.v.push(ps[k][0], ps[k][1], ps[k][2], nrm[0], nrm[1], nrm[2], uv[k][0], uv[k][1], mat);
    }
    // 法線側から見て反時計回り
    var e1 = U.sub(p1, p0), e2 = U.sub(p2, p0);
    if (U.dot(U.cross(e1, e2), nrm) >= 0) this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    else this.i.push(b, b + 2, b + 1, b, b + 3, b + 2);
    this.n += 4;
  };
  // 箱（matTop: 上面, matSide: その他）
  Builder.prototype.box = function (mn, mx, matTop, matSide, skipBottom) {
    var x0 = mn[0], y0 = mn[1], z0 = mn[2], x1 = mx[0], y1 = mx[1], z1 = mx[2];
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], matTop);
    if (!skipBottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], matSide);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], matSide);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], matSide);
    this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], matSide);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], matSide);
  };

  function buildRoom() {
    var b = new Builder();
    var X0 = W.ROOM_X0, X1 = W.ROOM_X1, Z1 = W.ROOM_Z1, H = W.ROOM_H;
    var boxes = [];
    // 床・天井
    b.quad([X0, 0, 0], [X1, 0, 0], [X1, 0, Z1], [X0, 0, Z1], [0, 1, 0], 0);
    b.quad([X0, H, 0], [X1, H, 0], [X1, H, Z1], [X0, H, Z1], [0, -1, 0], 8);
    // 窓の壁 (z=0)
    var sill = W.WY0;
    b.quad([X0, 0, 0], [X1, 0, 0], [X1, sill, 0], [X0, sill, 0], [0, 0, 1], 2);
    b.quad([X0, sill, 0], [W.WX0, sill, 0], [W.WX0, H, 0], [X0, H, 0], [0, 0, 1], 1);
    b.quad([W.WX1, sill, 0], [X1, sill, 0], [X1, H, 0], [W.WX1, H, 0], [0, 0, 1], 1);
    b.quad([W.WX0, W.WY1, 0], [W.WX1, W.WY1, 0], [W.WX1, H, 0], [W.WX0, H, 0], [0, 0, 1], 1);
    // 左右の壁・後ろの壁
    b.quad([X0, 0, 0], [X0, 0, Z1], [X0, sill, Z1], [X0, sill, 0], [1, 0, 0], 2);
    b.quad([X0, sill, 0], [X0, sill, Z1], [X0, H, Z1], [X0, H, 0], [1, 0, 0], 1);
    b.quad([X1, 0, 0], [X1, 0, Z1], [X1, sill, Z1], [X1, sill, 0], [-1, 0, 0], 2);
    b.quad([X1, sill, 0], [X1, sill, Z1], [X1, H, Z1], [X1, H, 0], [-1, 0, 0], 1);
    b.quad([X0, 0, Z1], [X1, 0, Z1], [X1, H, Z1], [X0, H, Z1], [0, 0, -1], 1);
    // 幅木
    b.box([X0, 0, 0], [X1, 0.07, 0.012], 9, 9, true);
    b.box([X0, 0, 0], [X0 + 0.012, 0.07, Z1], 9, 9, true);
    b.box([X1 - 0.012, 0, 0], [X1, 0.07, Z1], 9, 9, true);
    // 窓台
    b.box([W.WX0 - 0.06, sill - 0.035, -0.02], [W.WX1 + 0.06, sill, 0.17], 4, 4, false);
    // 作業机
    var dx0 = W.DESK_X0, dz0 = W.DESK_Z0, dx1 = dx0 + W.DESK_W, dz1 = dz0 + W.DESK_D;
    var ty = W.DESK_TOP, th = W.DESK_T;
    b.box([dx0, ty - th, dz0], [dx1, ty, dz1], 5, 6, false);
    var ay = ty - th, ah = 0.075, at = 0.025, inset = 0.05, lw = 0.065;
    b.box([dx0 + inset, ay - ah, dz0 + inset], [dx1 - inset, ay, dz0 + inset + at], 6, 6, false);
    b.box([dx0 + inset, ay - ah, dz1 - inset - at], [dx1 - inset, ay, dz1 - inset], 6, 6, false);
    b.box([dx0 + inset, ay - ah, dz0 + inset], [dx0 + inset + at, ay, dz1 - inset], 6, 6, false);
    b.box([dx1 - inset - at, ay - ah, dz0 + inset], [dx1 - inset, ay, dz1 - inset], 6, 6, false);
    var legs = [[dx0 + inset, dz0 + inset], [dx1 - inset - lw, dz0 + inset], [dx0 + inset, dz1 - inset - lw], [dx1 - inset - lw, dz1 - inset - lw]];
    legs.forEach(function (l) {
      b.box([l[0], 0, l[1]], [l[0] + lw, ay, l[1] + lw], 6, 6, true);
      boxes.push([[l[0], 0, l[1]], [l[0] + lw, ay, l[1] + lw]]);
    });
    // 下の貫
    b.box([dx0 + inset, 0.16, dz0 + inset + 0.01], [dx1 - inset, 0.2, dz0 + inset + 0.045], 6, 6, false);
    b.box([dx0 + inset, 0.16, dz1 - inset - 0.045], [dx1 - inset, 0.2, dz1 - inset - 0.01], 6, 6, false);
    boxes.unshift([[dx0, ay - ah, dz0], [dx1, ty, dz1]]);
    // 角椅子
    var stools = [[0.25, 4.62], [1.38, 4.70], [1.05, 2.80], [-0.15, 2.72]];
    stools.forEach(function (s) {
      var sx = s[0], sz = s[1], sw = 0.32, sh = 0.43, st = 0.035, l = 0.038;
      b.box([sx - sw / 2, sh - st, sz - sw / 2], [sx + sw / 2, sh, sz + sw / 2], 7, 7, false);
      var o = sw / 2 - 0.03;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
        var lx = sx + c[0] * o, lz = sz + c[1] * o;
        b.box([lx - l / 2, 0, lz - l / 2], [lx + l / 2, sh - st, lz + l / 2], 7, 7, true);
      });
      b.box([sx - o, 0.12, sz - o - 0.01], [sx + o, 0.15, sz - o + 0.01], 7, 7, false);
      b.box([sx - o, 0.12, sz + o - 0.01], [sx + o, 0.15, sz + o + 0.01], 7, 7, false);
      boxes.push([[sx - sw / 2, sh - st, sz - sw / 2], [sx + sw / 2, sh, sz + sw / 2]]);
    });
    // もう一つの作業机（右奥）
    var ox0 = 2.7, oz0 = 6.4, ox1 = ox0 + 1.8, oz1 = oz0 + 1.05;
    b.box([ox0, ty - th, oz0], [ox1, ty, oz1], 6, 6, false);
    var ol = [[ox0 + inset, oz0 + inset], [ox1 - inset - lw, oz0 + inset], [ox0 + inset, oz1 - inset - lw], [ox1 - inset - lw, oz1 - inset - lw]];
    ol.forEach(function (l) { b.box([l[0], 0, l[1]], [l[0] + lw, ty - th, l[1] + lw], 6, 6, true); });
    boxes.push([[ox0, ty - th - 0.06, oz0], [ox1, ty, oz1]]);
    return { v: new Float32Array(b.v), i: new Uint16Array(b.i), count: b.i.length, boxes: boxes };
  }

  function grid(nx, ny) {
    var v = [], idx = [];
    for (var y = 0; y <= ny; y++) for (var x = 0; x <= nx; x++) v.push(x / nx, y / ny);
    for (y = 0; y < ny; y++) for (x = 0; x < nx; x++) {
      var a = y * (nx + 1) + x, b2 = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b2, b2, c, d);
    }
    return { v: new Float32Array(v), i: new Uint16Array(idx), count: idx.length };
  }

  // ボンドのびん（回転体）
  function bottle() {
    var prof = [
      [0.0, 0.0, 0], [0.026, 0.0, 0], [0.031, 0.004, 0], [0.032, 0.012, 0], [0.032, 0.118, 0],
      [0.030, 0.128, 0], [0.022, 0.140, 0], [0.0135, 0.148, 0],
      [0.0135, 0.149, 1], [0.0140, 0.152, 1], [0.0140, 0.170, 1], [0.0105, 0.174, 1],
      [0.0075, 0.180, 1], [0.0035, 0.205, 1], [0.0018, 0.209, 1], [0.0, 0.209, 1]
    ];
    var segs = 28, v = [], idx = [];
    var cols = [[0.93, 0.93, 0.91], [0.95, 0.52, 0.12]];
    for (var i = 0; i < prof.length; i++) {
      var p = prof[i];
      var pp = prof[Math.max(0, i - 1)], pn = prof[Math.min(prof.length - 1, i + 1)];
      var dr = pn[0] - pp[0], dy = pn[1] - pp[1];
      var nr = dy, ny = -dr, nl = Math.sqrt(nr * nr + ny * ny) || 1;
      nr /= nl; ny /= nl;
      for (var s = 0; s <= segs; s++) {
        var a = s / segs * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        var c = cols[p[2]];
        // 胴のまわりに淡い帯（ラベルの代わりの無地帯）
        if (p[2] === 0 && p[1] > 0.04 && p[1] < 0.10) c = [0.80, 0.89, 0.95];
        v.push(p[0] * ca, p[1], p[0] * sa, nr * ca, ny, nr * sa, c[0], c[1], c[2]);
      }
    }
    for (i = 0; i < prof.length - 1; i++) for (s = 0; s < segs; s++) {
      var a0 = i * (segs + 1) + s, b0 = a0 + 1, c0 = a0 + segs + 1, d0 = c0 + 1;
      idx.push(a0, c0, b0, b0, c0, d0);
    }
    return { v: new Float32Array(v), i: new Uint16Array(idx), count: idx.length };
  }

  return { buildRoom: buildRoom, grid: grid, bottle: bottle };
})();

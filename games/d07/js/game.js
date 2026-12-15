'use strict';
// ---------- d07 game: board, Hokkaido piece, reveal, zoom, main loop ----------
const IMG = {};
const ST = {
  phase: 'load', t: 0, pt: 0, lastInput: 0, waitStart: 0, placedAt: -1, liveAt: -1,
  piece: { x: 0, y: 0, tx: 0, ty: 0, lift: 0, seated: 0, drag: false, gx: 0, gy: 0, from: null, auto: false },
  hintT: 0, ptr: null, sparks: [], wood: null,
};
const PIECE = {};
const STATIC = {};

function slotScreen() { return w2s(VIEW.board, GEO.mc.x, GEO.mc.y); }
// outline in device pixels for a view (built from the points: no Path2D transform support needed)
function screenPath(polys, v) {
  const k = DPR * v.s, ox = DPR * (W / 2 - v.cx * v.s), oy = DPR * (H / 2 - v.cy * v.s), p = new Path2D();
  for (const pts of polys) {
    p.moveTo(pts[0].x * k + ox, pts[0].y * k + oy);
    for (let i = 1; i < pts.length; i++) p.lineTo(pts[i].x * k + ox, pts[i].y * k + oy);
    p.closePath();
  }
  return p;
}

// ---------- static layers ----------
function buildStatics() {
  const BW = Math.round(W * DPR), BH = Math.round(H * DPR);
  const wood = ST.wood || (ST.wood = makeWood(512, [222, 190, 142], 7, 3.4));
  const woodDark = ST.woodDark || (ST.woodDark = makeWood(512, [176, 136, 92], 9, 2.4));
  const woodFrame = ST.woodFrame || (ST.woodFrame = makeWood(512, [168, 118, 72], 5, 4.5));
  const bm = D.meta.board, zm = D.meta.zoom;
  // ---- board view ----
  {
    const c = mkCanvas(BW, BH), g = c.getContext('2d');
    g.fillStyle = '#3f7fbc'; g.fillRect(0, 0, BW, BH);
    applyView(g, VIEW.board);
    g.imageSmoothingQuality = 'high';
    g.drawImage(IMG.board, bm.x, bm.y, bm.w, bm.h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    // paint-on-wood grain
    g.save(); g.globalAlpha = 0.13; g.globalCompositeOperation = 'multiply'; g.fillStyle = g.createPattern(wood, 'repeat'); g.fillRect(0, 0, BW, BH); g.restore();
    // seams of the fixed land pieces
    const jp = screenPath(GEO.jp, VIEW.board), isl = screenPath(GEO.islands, VIEW.board);
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(70,52,30,0.5)'; g.lineWidth = 1.1 * DPR; g.stroke(jp); g.stroke(isl);
    // slot
    const sp = screenPath([GEO.main], VIEW.board);
    STATIC.slotPath = sp;
    g.save(); g.clip(sp);
    g.fillStyle = g.createPattern(woodDark, 'repeat'); g.fillRect(0, 0, BW, BH);
    g.fillStyle = 'rgba(60,35,15,0.18)'; g.fillRect(0, 0, BW, BH);
    const ring = new Path2D(); ring.rect(-50, -50, BW + 100, BH + 100); ring.addPath(sp);
    g.shadowColor = 'rgba(45,25,8,0.7)'; g.shadowBlur = 9 * DPR; g.shadowOffsetX = 4 * DPR; g.shadowOffsetY = 5 * DPR;
    g.fillStyle = '#000'; g.fill(ring, 'evenodd');
    g.restore();
    g.save(); g.translate(-0.8 * DPR, -0.8 * DPR); g.strokeStyle = 'rgba(255,244,220,0.55)'; g.lineWidth = 1.3 * DPR; g.stroke(sp); g.restore();
    g.strokeStyle = 'rgba(60,40,20,0.55)'; g.lineWidth = 1 * DPR; g.stroke(sp);
    STATIC.board = c;
  }
  // ---- frame (wooden edge of the board) ----
  {
    const c = mkCanvas(BW, BH), g = c.getContext('2d'), F = Math.round(Math.max(12, Math.min(W, H) * 0.028) * DPR);
    g.fillStyle = g.createPattern(woodFrame, 'repeat');
    const outer = new Path2D(); outer.rect(0, 0, BW, BH);
    const inner = new Path2D(); inner.rect(F, F, BW - 2 * F, BH - 2 * F);
    const fr = new Path2D(); fr.addPath(outer); fr.addPath(inner);
    g.fill(fr, 'evenodd');
    // bevels
    const lg = g.createLinearGradient(0, 0, BW, BH); lg.addColorStop(0, 'rgba(255,240,215,0.35)'); lg.addColorStop(1, 'rgba(60,35,15,0.25)');
    g.fillStyle = lg; g.fill(fr, 'evenodd');
    g.save(); g.clip(inner);
    g.shadowColor = 'rgba(40,20,5,0.45)'; g.shadowBlur = 10 * DPR; g.shadowOffsetX = 3 * DPR; g.shadowOffsetY = 4 * DPR;
    const r2 = new Path2D(); r2.rect(-60, -60, BW + 120, BH + 120); r2.rect(F, F, BW - 2 * F, BH - 2 * F);
    g.fillStyle = '#000'; g.fill(r2, 'evenodd'); g.restore();
    g.strokeStyle = 'rgba(255,235,200,0.5)'; g.lineWidth = 1.5 * DPR; g.strokeRect(F - 1.5 * DPR, F - 1.5 * DPR, BW - 2 * F + 3 * DPR, BH - 2 * F + 3 * DPR);
    STATIC.frame = c;
  }
  // ---- zoom view ----
  {
    const c = mkCanvas(BW, BH), g = c.getContext('2d');
    g.fillStyle = '#3f7fbc'; g.fillRect(0, 0, BW, BH);
    applyView(g, VIEW.zoom);
    g.imageSmoothingQuality = 'high';
    g.drawImage(IMG.board, bm.x, bm.y, bm.w, bm.h);
    g.drawImage(IMG.zoom, zm.x, zm.y, zm.w, zm.h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.save(); g.globalAlpha = 0.09; g.globalCompositeOperation = 'multiply'; g.fillStyle = g.createPattern(wood, 'repeat'); g.fillRect(0, 0, BW, BH); g.restore();
    const jp = screenPath(GEO.jp, VIEW.zoom);
    g.strokeStyle = 'rgba(70,52,30,0.5)'; g.lineWidth = 1.2 * DPR; g.stroke(jp);
    STATIC.zoom = c;
  }
  buildPiece();
}

function buildPiece() {
  const mb = GEO.mb, k = VIEW.board.s * DPR * 1.12, pad = 6;
  const w = mb.w * k + pad * 2, h = mb.h * k + pad * 2;
  const tf = g => g.setTransform(k, 0, 0, k, pad - mb.x0 * k, pad - mb.y0 * k);
  PIECE.k = k; PIECE.cx = (GEO.mc.x - mb.x0) * k + pad; PIECE.cy = (GEO.mc.y - mb.y0) * k + pad;
  // top (natural wood with carved relief)
  {
    const c = mkCanvas(w, h), g = c.getContext('2d');
    tf(g); g.save(); g.clip(GEO.mainPath);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = g.createPattern(ST.wood, 'repeat'); g.fillRect(0, 0, w, h);
    tf(g); const hk = D.meta.hk;
    g.globalAlpha = 0.75; g.globalCompositeOperation = 'overlay'; g.drawImage(IMG.hk_shade, hk.x, hk.y, hk.w, hk.h);
    g.globalAlpha = 0.25; g.globalCompositeOperation = 'multiply'; g.drawImage(IMG.hk_shade, hk.x, hk.y, hk.w, hk.h);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.restore();
    bevel(g, tf, k);
    PIECE.top = c;
  }
  // side
  {
    const c = mkCanvas(w, h), g = c.getContext('2d');
    tf(g); g.fillStyle = '#93693e'; g.fill(GEO.mainPath);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
    const lg = g.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, '#a77b4c'); lg.addColorStop(1, '#7d5631'); g.fillStyle = lg; g.fillRect(0, 0, w, h);
    PIECE.side = c;
  }
  // shadow + glow silhouettes
  const sil = (color, blur) => {
    const P2 = Math.ceil(blur * 2.5), c = mkCanvas(w + P2 * 2, h + P2 * 2), g = c.getContext('2d');
    g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetX = 10000;
    g.setTransform(k, 0, 0, k, P2 + pad - mb.x0 * k - 10000, P2 + pad - mb.y0 * k);
    g.fillStyle = '#000'; g.fill(GEO.mainPath);
    c.pad = P2; return c;
  };
  PIECE.shadow = sil('rgba(30,20,10,0.55)', 9 * DPR);
  PIECE.glow = sil('rgba(255,248,215,1)', 22 * DPR);
  PIECE.lit = null;
}
function bevel(g, tf, k) {
  tf(g); g.save(); g.clip(GEO.mainPath);
  g.lineJoin = 'round';
  g.translate(-1.2 / k, -1.2 / k); g.strokeStyle = 'rgba(255,248,230,0.7)'; g.lineWidth = 2.6 / k; g.stroke(GEO.mainPath);
  g.translate(2.4 / k, 2.4 / k); g.strokeStyle = 'rgba(70,45,20,0.45)'; g.lineWidth = 2.6 / k; g.stroke(GEO.mainPath);
  g.restore();
}
function buildLitPiece() {
  if (PIECE.lit || !WORLD.ready) return;
  const mb = GEO.mb, k = PIECE.k, pad = 6, c = mkCanvas(PIECE.top.width, PIECE.top.height), g = c.getContext('2d');
  const tf = q => q.setTransform(k, 0, 0, k, pad - mb.x0 * k, pad - mb.y0 * k);
  if (!WORLD.litLow) WORLD.litLow = downscale(WORLD.tex[AUT], 0.5);
  const hk = WORLD.hk;
  tf(g); g.save(); g.clip(GEO.mainPath); g.drawImage(WORLD.litLow, hk.x, hk.y, hk.w, hk.h); g.restore();
  bevel(g, tf, k);
  PIECE.lit = c;
}

// draw the piece at screen pos (CSS px) of its centroid
function drawPiece(g, sx, sy, lift, seated, litAmt, litR) {
  const L = 1 + lift * 0.07, sc = L / 1.12;
  const side = (1 - seated) * (3 + 4 * lift) * DPR, sh = (1 - seated) * (2 + 18 * lift) * DPR;
  g.setTransform(1, 0, 0, 1, 0, 0);
  // shadow
  if (seated < 1) {
    const S = PIECE.shadow;
    g.save(); g.globalAlpha = (0.55 - lift * 0.15) * (1 - seated);
    g.translate(sx * DPR + sh * 0.8, sy * DPR + sh);
    g.scale(sc * (1 + lift * 0.03), sc * (1 + lift * 0.03));
    g.drawImage(S, -PIECE.cx - S.pad, -PIECE.cy - S.pad);
    g.restore();
  }
  g.save(); g.translate(sx * DPR, sy * DPR); g.scale(sc, sc);
  if (side > 0.5) { const n = Math.ceil(side / (1.2 * DPR)); for (let i = n; i >= 1; i--) g.drawImage(PIECE.side, -PIECE.cx, -PIECE.cy + side / sc * i / n); }
  g.drawImage(PIECE.top, -PIECE.cx, -PIECE.cy);
  if (litAmt > 0 && PIECE.lit) {
    if (litAmt >= 1) g.drawImage(PIECE.lit, -PIECE.cx, -PIECE.cy);
    else {
      // radial reveal from the centroid with a soft edge
      const T = PIECE.tmp || (PIECE.tmp = mkCanvas(PIECE.lit.width, PIECE.lit.height)), tg = T.getContext('2d');
      tg.globalCompositeOperation = 'copy'; tg.drawImage(PIECE.lit, 0, 0);
      tg.globalCompositeOperation = 'destination-in';
      const r = Math.max(1, litR), rg = tg.createRadialGradient(PIECE.cx, PIECE.cy, Math.max(0, r - 50 * DPR), PIECE.cx, PIECE.cy, r);
      rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      tg.fillStyle = rg; tg.fillRect(0, 0, T.width, T.height); tg.globalCompositeOperation = 'source-over';
      g.drawImage(T, -PIECE.cx, -PIECE.cy);
      // bright wave front (piece is seated here, so the slot outline is the clip)
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clip(STATIC.slotPath); g.globalCompositeOperation = 'lighter';
      const R2 = r * sc, cx = sx * DPR, cy = sy * DPR;
      const fr = g.createRadialGradient(cx, cy, Math.max(0, R2 - 44 * DPR), cx, cy, R2 + 4 * DPR);
      fr.addColorStop(0, 'rgba(255,240,200,0)'); fr.addColorStop(0.75, 'rgba(255,246,215,0.45)'); fr.addColorStop(1, 'rgba(255,246,215,0)');
      g.fillStyle = fr; g.fillRect(cx - R2 - 10 * DPR, cy - R2 - 10 * DPR, 2 * R2 + 20 * DPR, 2 * R2 + 20 * DPR);
      g.restore();
    }
  }
  g.restore();
}
function drawGlow(g, sx, sy, a) {
  if (a <= 0) return;
  const S = PIECE.glow, sc = 1 / 1.12;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
  g.translate(sx * DPR, sy * DPR); g.scale(sc, sc); g.drawImage(S, -PIECE.cx - S.pad, -PIECE.cy - S.pad);
  g.restore();
}

// ---------- sparkle sprite ----------
const SPARK = (() => {
  const c = mkCanvas(64, 64), g = c.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,240,1)'); rg.addColorStop(0.25, 'rgba(255,250,220,0.6)'); rg.addColorStop(1, 'rgba(255,250,220,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,250,0.9)';
  g.beginPath(); g.moveTo(32, 2); g.quadraticCurveTo(34, 30, 62, 32); g.quadraticCurveTo(34, 34, 32, 62); g.quadraticCurveTo(30, 34, 2, 32); g.quadraticCurveTo(30, 30, 32, 2); g.fill();
  return c;
})();
function spark(g, x, y, size, a) { if (a <= 0) return; g.globalAlpha = a; g.drawImage(SPARK, x - size / 2, y - size / 2, size, size); g.globalAlpha = 1; }

// ---------- phases ----------
function setPhase(p) { ST.phase = p; ST.pt = 0; }
function pieceHome() {
  // resting place in the Pacific, lower right of the board
  const s = slotScreen();
  let x = W * 0.8, y = H * 0.7;
  if (W / H < 1.05) { x = W * 0.72; y = H * 0.83; }
  return { x: x - s.x, y: y - s.y };
}
function snapRadius() {
  const tw = ST.t - ST.waitStart, base = Math.hypot(GEO.mb.w, GEO.mb.h) * VIEW.board.s * 0.42;
  return base * (1 + clamp((tw - 8) / 14, 0, 1) * 1.1);
}

function update(dt) {
  ST.t += dt; ST.pt += dt;
  const P = ST.piece;
  switch (ST.phase) {
    case 'intro': {
      const u = clamp(ST.pt / 1.3, 0, 1), h = pieceHome();
      P.x = h.x + (1 - easeOut(u)) * W * 0.35; P.y = h.y - Math.sin(u * Math.PI) * 30;
      P.lift = u < 0.85 ? 1 : 1 - (u - 0.85) / 0.15;
      if (u >= 1) { P.lift = 0; setPhase('wait'); ST.waitStart = ST.t; ST.lastInput = ST.t; SFX.knock(); }
      break;
    }
    case 'wait': {
      const tw = ST.t - ST.waitStart;
      if (P.drag) {
        P.lift = Math.min(1, P.lift + dt * 6);
        let tx = P.tx, ty = P.ty;
        const d = Math.hypot(tx, ty), R = snapRadius();
        let pull = d < R * 1.6 ? Math.pow(1 - d / (R * 1.6), 2) * 0.55 : 0;
        pull = Math.max(pull, clamp((tw - 26) / 6, 0, 1));
        tx *= 1 - pull; ty *= 1 - pull;
        const f = 1 - Math.pow(0.0001, dt);
        P.x += (tx - P.x) * f; P.y += (ty - P.y) * f;
        if (Math.hypot(P.x, P.y) < R * 0.2) { P.drag = false; ST.ptr = null; startSnap(); }
      } else if (P.auto) {
        const u = clamp(ST.pt / 2.6, 0, 1), e = easeIO(u);
        P.x = P.from.x * (1 - e); P.y = P.from.y * (1 - e) - Math.sin(u * Math.PI) * 40;
        P.lift = Math.min(1, P.lift + dt * 4);
        if (u >= 1) { P.auto = false; startSnap(); }
      } else {
        P.lift = Math.max(0, P.lift - dt * 5);
        // gentle hint: lean toward the hole
        const idle = ST.t - ST.lastInput;
        if (idle > 3.5) {
          ST.hintT += dt;
          const c = ST.hintT % 6.5, u = clamp(c / 2.4, 0, 1), k = Math.sin(u * Math.PI) * 0.26;
          const h = P.rest || pieceHome();
          P.x = h.x * (1 - k); P.y = h.y * (1 - k) - Math.sin(u * Math.PI) * 16;
          P.lift = Math.max(P.lift, Math.sin(u * Math.PI));
          if (c < dt) SFX.lift();
        } else ST.hintT = 0;
        if (tw > 15 && !P.drag) { P.auto = true; P.from = { x: P.x, y: P.y }; ST.pt = 0; SFX.lift(); }
      }
      break;
    }
    case 'snap': {
      const u = clamp(ST.pt / 0.42, 0, 1), e = easeOut(u);
      P.x = P.from.x * (1 - e); P.y = P.from.y * (1 - e);
      P.lift = P.fromLift * (1 - u);
      P.seated = u;
      if (u >= 1) {
        P.x = P.y = 0; P.lift = 0; P.seated = 1; SFX.knock();
        ST.placedAt = ST.t;
        for (let i = 0; i < 26; i++) ST.sparks.push({ a: RND() * Math.PI * 2, d: rr(0.2, 0.6), t: 0, life: rr(0.6, 1.2), s: rr(10, 26) });
        setPhase('seat');
      }
      break;
    }
    case 'seat': {
      buildLitPiece();
      if (PIECE.lit && ST.pt > 0.35) { setPhase('reveal'); SFX.reveal(); }
      break;
    }
    case 'reveal': if (ST.pt > 2.3) { setPhase('zoom'); } break;
    case 'zoom': if (ST.pt > 2.5) { setPhase('live'); ST.liveAt = ST.t; LIVE.start(); } break;
    case 'live': LIVE.update(dt); break;
  }
  for (const s of ST.sparks) s.t += dt;
  ST.sparks = ST.sparks.filter(s => s.t < s.life);
}
function startSnap() {
  const P = ST.piece; P.from = { x: P.x, y: P.y }; P.fromLift = Math.max(P.lift, 0.6); P.auto = false;
  setPhase('snap'); SFX.tick();
}

// ---------- render ----------
function render() {
  const g = ctx, P = ST.piece, s = slotScreen();
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (ST.phase === 'zoom' || ST.phase === 'live') {
    renderZoomed(g);
  } else {
    g.drawImage(STATIC.board, 0, 0);
    boardLight(g);
    if (ST.phase === 'wait' || ST.phase === 'intro') slotGlow(g);
    const lit = ST.phase === 'reveal' ? 1 : 0;
    let litR = 0;
    if (ST.phase === 'reveal') litR = easeIO(clamp(ST.pt / 1.7, 0, 1)) * Math.hypot(PIECE.top.width, PIECE.top.height) * 0.75 + 1;
    drawPiece(g, s.x + P.x, s.y + P.y, P.lift, P.seated, lit && litR > 0 ? (ST.pt > 1.75 ? 1 : 0.5) : 0, litR);
    if (ST.phase === 'reveal') drawGlow(g, s.x, s.y, Math.sin(clamp(ST.pt / 2.3, 0, 1) * Math.PI) * 0.42);
    // sparkles around the seat
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const k of ST.sparks) {
      const u = k.t / k.life, r = (GEO.mb.w * VIEW.board.s) * (k.d + u * 0.25);
      spark(g, s.x + Math.cos(k.a) * r, s.y + Math.sin(k.a) * r * 0.85, k.s * (1 - u * 0.5), Math.sin(u * Math.PI));
    }
    if (ST.phase === 'wait' && !P.drag && ST.t - ST.lastInput > 3.5) hintTrail(g, s, P);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(STATIC.frame, 0, 0);
  }
  drawCorner(g);
}
function boardLight(g) {
  // soft moving window light
  g.save(); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalCompositeOperation = 'lighter';
  const t = ST.t;
  for (let i = 0; i < 3; i++) {
    const x = W * (0.25 + 0.5 * ((Math.sin(t * 0.05 + i * 2.1) + 1) / 2)), y = H * (0.2 + 0.6 * ((Math.cos(t * 0.037 + i * 1.3) + 1) / 2));
    const r = Math.min(W, H) * (0.35 + 0.1 * i), rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, 'rgba(255,248,225,0.07)'); rg.addColorStop(1, 'rgba(255,248,225,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.restore();
}
function slotGlow(g) {
  const a = 0.25 + 0.2 * Math.sin(ST.t * 2.2);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter';
  g.strokeStyle = 'rgba(255,240,190,' + (a * 0.6).toFixed(3) + ')'; g.lineWidth = 5 * DPR; g.lineJoin = 'round';
  g.stroke(STATIC.slotPath);
  g.restore();
  // twinkles in the hole
  g.save(); g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const s = slotScreen(), r = GEO.mb.w * VIEW.board.s * 0.4;
  for (let i = 0; i < 4; i++) {
    const ph = (ST.t * 0.45 + i * 0.25) % 1, ang = i * 1.7 + Math.floor(ST.t * 0.45 + i * 0.25) * 2.3;
    spark(g, s.x + Math.cos(ang) * r * 0.6, s.y + Math.sin(ang) * r * 0.45, 22, Math.sin(ph * Math.PI) * 0.8);
  }
  g.restore();
}
function hintTrail(g, s, P) {
  const c = ST.hintT % 6.5; if (c > 3.2) return;
  const h = P.rest || pieceHome();
  for (let i = 0; i < 7; i++) {
    const u = clamp((c * 1.4 - i * 0.13), 0, 1); if (u <= 0 || u >= 1) continue;
    const x = s.x + h.x * (1 - u), y = s.y + h.y * (1 - u) - Math.sin(u * Math.PI) * 40;
    spark(g, x, y, 26 - i * 1.5, Math.sin(u * Math.PI) * 0.9);
  }
}
function renderZoomed(g) {
  const zoomU = ST.phase === 'zoom' ? easeIO(clamp(ST.pt / 2.4, 0, 1)) : 1;
  if (zoomU >= 1) {
    VIEW.cur = VIEW.zoom;
    g.drawImage(STATIC.zoom, 0, 0);
    applyView(g, VIEW.zoom);
    LIVE.draw(g);
    g.setTransform(1, 0, 0, 1, 0, 0);
    LIVE.drawScreen(g);
    return;
  }
  const v = VIEW.cur = viewLerp(VIEW.board, VIEW.zoom, zoomU), bm = D.meta.board, zm = D.meta.zoom, hk = WORLD.hk;
  g.fillStyle = '#3f7fbc'; g.fillRect(0, 0, cv.width, cv.height);
  applyView(g, v);
  g.drawImage(IMG.board, bm.x, bm.y, bm.w, bm.h);
  g.drawImage(IMG.zoom, zm.x, zm.y, zm.w, zm.h);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.save(); g.globalAlpha = 0.6 * zoomU; g.drawImage(STATIC.zoom, 0, 0); g.restore();
  applyView(g, v);
  g.drawImage(v.s * DPR < 0.7 ? WORLD.litLow : WORLD.tex[AUT], hk.x, hk.y, hk.w, hk.h);
  g.strokeStyle = 'rgba(70,52,30,0.5)'; g.lineWidth = 1.1 / v.s; g.stroke(GEO.hkPath);
  // frame flies outwards
  const q = v.s / VIEW.board.s;
  g.setTransform(q, 0, 0, q, DPR * (W / 2 - v.cx * v.s) - q * DPR * (W / 2 - VIEW.board.cx * VIEW.board.s), DPR * (H / 2 - v.cy * v.s) - q * DPR * (H / 2 - VIEW.board.cy * VIEW.board.s));
  g.drawImage(STATIC.frame, 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  // remaining glow
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25 * (1 - zoomU);
  applyView(g, v); g.fillStyle = '#fff6dc'; g.fill(GEO.mainPath); g.restore();
}

// ---------- small adult corner (long-press to start again) ----------
const CORNER = { r: 22, hold: 0, down: false };
function cornerPos() { return { x: 14 + CORNER.r, y: 14 + CORNER.r }; }
function drawCorner(g) {
  const p = cornerPos();
  g.save(); g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.globalAlpha = 0.28 + CORNER.hold * 0.5;
  g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(p.x, p.y, CORNER.r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(60,70,80,0.9)'; g.lineWidth = 2.5; g.lineCap = 'round';
  g.beginPath(); g.arc(p.x, p.y, 10, -Math.PI * 0.2, Math.PI * 1.35); g.stroke();
  const a = -Math.PI * 0.2; g.beginPath(); g.moveTo(p.x + Math.cos(a) * 10 + 4, p.y + Math.sin(a) * 10 - 4); g.lineTo(p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10); g.lineTo(p.x + Math.cos(a) * 10 - 5, p.y + Math.sin(a) * 10 - 2); g.stroke();
  if (CORNER.hold > 0) { g.globalAlpha = 0.9; g.strokeStyle = '#ffb000'; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, CORNER.r - 2, -Math.PI / 2, -Math.PI / 2 + CORNER.hold * Math.PI * 2); g.stroke(); }
  g.restore();
}

// ---------- input ----------
function onDown(e) {
  e.preventDefault();
  audioInit();
  const x = e.clientX, y = e.clientY;
  ST.lastInput = ST.t;
  const cp = cornerPos();
  if (Math.hypot(x - cp.x, y - cp.y) < CORNER.r + 8) { CORNER.down = true; CORNER.id = e.pointerId; return; }
  if (ST.ptr !== null && ST.ptr !== undefined) return;
  if (ST.phase === 'wait' || ST.phase === 'intro') {
    const P = ST.piece, s = slotScreen(), cx = s.x + P.x, cy = s.y + P.y;
    const hw = GEO.mb.w * VIEW.board.s / 2 + 40, hh = GEO.mb.h * VIEW.board.s / 2 + 40;
    const bx = (GEO.mb.x0 + GEO.mb.x1) / 2, by = (GEO.mb.y0 + GEO.mb.y1) / 2, ox = (bx - GEO.mc.x) * VIEW.board.s, oy = (by - GEO.mc.y) * VIEW.board.s;
    if (Math.abs(x - (cx + ox)) < hw && Math.abs(y - (cy + oy)) < hh) {
      ST.ptr = e.pointerId; P.drag = true; P.auto = false; if (ST.phase === 'intro') setPhase('wait');
      P.gx = cx - x; P.gy = cy - y; P.tx = P.x; P.ty = P.y; SFX.lift();
    }
    return;
  }
  if (ST.phase === 'live') { ST.ptr = e.pointerId; LIVE.down(x, y); }
}
function onMove(e) {
  if (e.pointerId !== ST.ptr) return;
  e.preventDefault();
  ST.lastInput = ST.t;
  const P = ST.piece;
  if (P.drag) { const s = slotScreen(); P.tx = e.clientX + P.gx - s.x; P.ty = e.clientY + P.gy - s.y; }
  else if (ST.phase === 'live') LIVE.move(e.clientX, e.clientY);
}
function onUp(e) {
  if (CORNER.down && e.pointerId === CORNER.id) { CORNER.down = false; CORNER.hold = 0; return; }
  if (e.pointerId !== ST.ptr) return;
  ST.ptr = null; ST.lastInput = ST.t;
  const P = ST.piece;
  if (P.drag) {
    P.drag = false;
    if (Math.hypot(P.x, P.y) < snapRadius()) startSnap();
    else { P.rest = { x: P.x, y: P.y }; SFX.knock(); }
  } else if (ST.phase === 'live') LIVE.up(e.clientX, e.clientY);
}
cv.addEventListener('pointerdown', onDown, { passive: false });
window.addEventListener('pointermove', onMove, { passive: false });
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);
document.addEventListener('touchend', () => audioInit(), { passive: true });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());

// ---------- loop ----------
let lastT = 0, slowFrames = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const raw = lastT ? (ts - lastT) / 1000 : 0.016; lastT = ts;
  const dt = Math.min(0.05, raw) * SPEED;
  if (CORNER.down) { CORNER.hold = Math.min(1, CORNER.hold + raw / 1.2); if (CORNER.hold >= 1) { location.reload(); return; } }
  // adaptive resolution if the device struggles
  if (raw > 0.034) slowFrames++; else slowFrames = Math.max(0, slowFrames - 0.5);
  if (slowFrames > 90 && QUAL > 0.7 && ST.phase === 'live') { QUAL = 0.75; slowFrames = 0; resize(); }
  if (ST.phase === 'load') return;
  update(dt);
  render();
}
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2) * QUAL;
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  computeViews();
  if (IMG.board) {
    if ((ST.phase === 'wait' || ST.phase === 'intro') && !ST.piece.drag) { const h = pieceHome(); ST.piece.x = h.x; ST.piece.y = h.y; ST.piece.rest = null; }
    buildStatics(); if (PIECE.lit === null && WORLD.ready && ST.phase !== 'wait') buildLitPiece(); if (window.LIVE && LIVE.resize) LIVE.resize(); }
}
window.addEventListener('resize', () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 120); });

async function boot() {
  resize();
  const [b, z, hs, he] = await Promise.all([loadImg(D.img.board), loadImg(D.img.zoom), loadImg(D.img.hk_shade), loadImg(D.img.hk_elev)]);
  IMG.board = b; IMG.zoom = z; IMG.hk_shade = hs; IMG.hk_elev = he;
  buildStatics();
  const h = pieceHome(); ST.piece.x = h.x + W; ST.piece.y = h.y;
  setPhase('intro');
  buildWorld(hs, he).then(() => { WORLD.litLow = downscale(WORLD.tex[AUT], 0.5); LIVE.init(); });
  requestAnimationFrame(frame);
}
boot();

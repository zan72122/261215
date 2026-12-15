'use strict';
// 組み飴の太い棒。転がしたところだけ細く長く伸びる（体積はほぼ保つ）
(function () {
  const G = window.G;

  class Rod {
    constructor(L, type) {
      this.type = type;
      G.ensureCatSprites(type);
      this.R0 = 80;
      this.L0 = 270;
      this.rMin = this.R0 * 0.3;
      this.p = 1.25; // 細くなると長さが (R0/r)^p 倍
      this.N = 160;
      this.n = this.N;
      this.r = new Float32Array(this.N);
      this.m = new Float32Array(this.N);
      this.len = new Float32Array(this.N);
      this.cx = new Float32Array(this.N);
      for (let i = 0; i < this.N; i++) {
        this.r[i] = this.R0 * (1 + 0.01 * Math.sin((i / this.N) * Math.PI));
        this.m[i] = 1 / this.N;
      }
      this.base = L.rodBase;
      this.theta = 0;
      this.warm = 1;
      this.recompute();
      this.x0 = L.Wd * 0.5 - this.total / 2;
      this.presses = [];
      this.full = false;
    }

    recompute() {
      let t = 0;
      const k = this.L0, R0 = this.R0, p = this.p;
      for (let i = 0; i < this.n; i++) {
        const l = k * this.m[i] * Math.pow(R0 / this.r[i], p);
        this.len[i] = l; t += l;
      }
      this.total = t;
    }

    get right() { return this.x0 + this.total; }
    get stretch() { return this.total / this.L0; }

    updateCenters() {
      let x = this.x0;
      for (let i = 0; i < this.n; i++) { this.cx[i] = x + this.len[i] / 2; x += this.len[i]; }
    }

    // 画面の x にある材料の位置（要素番号＋端数）
    matAt(x) {
      let xx = this.x0;
      if (x <= xx) return 0;
      for (let i = 0; i < this.n; i++) {
        const l = this.len[i];
        if (x < xx + l) return i + (x - xx) / l;
        xx += l;
      }
      return this.n;
    }
    xOfMat(s) {
      let xx = this.x0;
      const si = Math.floor(s);
      for (let i = 0; i < this.n && i < si; i++) xx += this.len[i];
      if (si < this.n) xx += this.len[si] * (s - si);
      return xx;
    }
    rAt(x) {
      if (this.n === 0) return 0;
      let xx = this.x0;
      for (let i = 0; i < this.n; i++) {
        const l = this.len[i];
        if (x < xx + l) return this.r[i];
        xx += l;
      }
      return this.r[this.n - 1];
    }
    topAt(x) { return this.base - 2 * this.rAt(x); }

    // 転がす：fx の近くを細くする。amount は指の動いた量
    rollAt(fx, amount, dy, maxTotal) {
      if (this.n === 0) return 0;
      const rEff = this.rAt(fx) || this.R0;
      this.theta -= dy / rEff;
      if (fx < this.x0 - 50 || fx > this.right + 50) return 0;
      if (this.total >= maxTotal) { this.full = true; return 0; }
      const s0 = this.matAt(G.clamp(fx, this.x0, this.right));
      const sigma = 46, k = 0.05;
      let x = this.x0, changed = 0;
      let lo = -1, hi = -1;
      for (let i = 0; i < this.n; i++) {
        const c = x + this.len[i] / 2; x += this.len[i];
        const d = (c - fx) / sigma;
        if (d < -2.6) continue;
        if (d > 2.6) break;
        if (lo < 0) lo = i;
        hi = i;
        const w = Math.exp(-d * d);
        const rr = this.r[i];
        const f = 0.22 + 0.78 * (rr - this.rMin) / (this.R0 - this.rMin);
        const nr = Math.max(this.rMin, rr - k * amount * w * f);
        changed += (rr - nr) * this.m[i];
        this.r[i] = nr;
      }
      if (lo >= 0) {
        // なめらかにする
        const a = Math.max(1, lo - 2), b = Math.min(this.n - 2, hi + 2);
        let prev = this.r[a - 1];
        for (let i = a; i <= b; i++) {
          const cur = this.r[i];
          this.r[i] = cur + 0.18 * (prev + this.r[i + 1] - 2 * cur);
          prev = cur;
        }
      }
      this.recompute();
      // 指の下の材料は指の下に残す（両側へ伸びる）
      this.x0 += G.clamp(fx, this.x0, this.right) - this.xOfMat(s0);
      if (this.total >= maxTotal) this.full = true;
      return changed;
    }

    fit(L, dt) {
      const left = 46, right = L.Wd - 70;
      let target = this.x0;
      if (this.total > right - left) target = (left + right) / 2 - this.total / 2;
      else if (this.x0 < left) target = left;
      else if (this.right > right) target = right - this.total;
      this.x0 += (target - this.x0) * Math.min(1, dt * 8);
    }

    // 切り分け（右から）。何本になるかを先に決める
    computeSlices(maxCount) {
      let mult = 1;
      let out = null;
      for (let iter = 0; iter < 8; iter++) {
        out = this._slices(mult);
        if (out.length <= maxCount) break;
        mult *= Math.pow(out.length / maxCount, 0.9) * 1.02;
      }
      return out;
    }
    _slices(mult) {
      const sp = (r) => (r * 1.12 + 6) * mult;
      const slices = [];
      let j = this.n - 1, rem = 1;
      while (j >= 0) {
        let sl = 0, ms = 0, rw = 0, s = null;
        while (j >= 0) {
          const r = this.r[j], lFull = this.len[j], lAv = lFull * rem;
          if (s === null) s = sp(r);
          const need = s - sl;
          if (lAv <= need + 1e-6) {
            sl += lAv; ms += this.m[j] * rem; rw += r * lAv; j--; rem = 1;
          } else {
            const fr = need / lFull;
            sl += need; ms += this.m[j] * fr; rw += r * need; rem -= fr;
            break;
          }
        }
        if (sl > 0.01) slices.push({ len: sl, mass: ms, r: rw / sl, sp: s });
      }
      if (slices.length > 1) {
        const last = slices[slices.length - 1];
        if (last.len < 0.45 * last.sp) {
          const prev = slices[slices.length - 2];
          prev.r = (prev.r * prev.len + last.r * last.len) / (prev.len + last.len);
          prev.len += last.len; prev.mass += last.mass;
          slices.pop();
        }
      }
      return slices;
    }

    removeRightMass(mass) {
      while (mass > 1e-9 && this.n > 0) {
        const i = this.n - 1;
        if (this.m[i] <= mass + 1e-9) { mass -= this.m[i]; this.n--; }
        else { this.m[i] -= mass; mass = 0; }
      }
      this.recompute();
    }

    pressAmount(x) {
      let p = 0;
      for (const pr of this.presses) {
        const d = (x - pr.x) / 50;
        p += pr.a * Math.exp(-d * d);
      }
      return Math.min(p, 0.12);
    }

    draw(ctx, dpr) {
      if (this.n <= 0) return;
      const T = this.type, base = this.base;
      this.updateCenters();
      const n = this.n, cx = this.cx, r = this.r;
      const x0 = this.x0, xR = this.right;

      // 板に落ちる影
      ctx.fillStyle = 'rgba(80,45,20,0.16)';
      ctx.beginPath();
      ctx.moveTo(x0 - 6, base - 2);
      for (let i = 0; i < n; i += 3) ctx.lineTo(cx[i], base + 6 + r[i] * 0.22);
      ctx.lineTo(xR + r[n - 1] * 0.3 + 8, base + 4);
      ctx.lineTo(xR + 6, base - 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(70,35,15,0.3)';
      ctx.beginPath();
      ctx.moveTo(x0, base - 2);
      for (let i = 0; i < n; i += 3) ctx.lineTo(cx[i], base + 3);
      ctx.lineTo(xR, base + 3); ctx.lineTo(xR, base - 2); ctx.closePath(); ctx.fill();

      // 左の端（見えない側の端面の輪郭）
      const r0 = r[0];
      const p0 = this.pressAmount(x0);
      ctx.save();
      ctx.translate(x0, base - r0 * (1 - p0));
      ctx.scale(0.32 * r0, r0 * (1 - p0));
      ctx.fillStyle = G.sideGrad(ctx, T);
      ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // 胴：なめらかな輪郭で切り抜き、細い帯に分けて陰影の絵を引き伸ばす
      const hasPress = this.presses.length > 0;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, base + 2);
      ctx.lineTo(x0, base - 2 * r[0] * (1 - p0));
      for (let j = 0; j < n; j++) ctx.lineTo(cx[j], base - 2 * r[j] * (1 - (hasPress ? this.pressAmount(cx[j]) : 0)));
      ctx.lineTo(xR, base - 2 * r[n - 1] * (1 - (hasPress ? this.pressAmount(xR) : 0)));
      ctx.lineTo(xR, base + 2);
      ctx.closePath();
      ctx.clip();
      const step = 2.5;
      let i = 0;
      const sh = T.shade;
      const rAtX = (x) => {
        while (i < n - 1 && cx[i + 1] < x) i++;
        if (x <= cx[0]) return r[0];
        if (i >= n - 1) return r[n - 1];
        const t = (x - cx[i]) / (cx[i + 1] - cx[i]);
        return r[i] + (r[i + 1] - r[i]) * t;
      };
      let rPrev = rAtX(x0);
      for (let x = x0; x < xR; x += step) {
        const rNext = rAtX(Math.min(xR, x + step));
        const rr = Math.max(rPrev, rNext) + 0.6;
        rPrev = rNext;
        const pz = hasPress ? this.pressAmount(x) : 0;
        const ry = rr * (1 - pz);
        const w = Math.min(step + 0.8, xR - x + 0.5);
        ctx.drawImage(sh, 0, 0, 1, 128, x, base - 2 * ry, w, 2 * ry);
      }
      ctx.restore();

      // 転がると回る筋
      for (let k = 0; k < 3; k++) {
        const ph = this.theta + k * (Math.PI * 2 / 3) + 0.3;
        const cz = Math.cos(ph);
        if (cz < 0.06) continue;
        const sn = Math.sin(ph);
        ctx.fillStyle = G.rgb(T.stripeCol, 0.5 * Math.min(1, cz * 1.6));
        ctx.beginPath();
        for (let j = 0; j < n; j++) {
          const pz = hasPress ? this.pressAmount(cx[j]) : 0;
          const ry = r[j] * (1 - pz);
          const y = base - ry - ry * sn, hw = Math.max(0.6, ry * 0.075 * cz);
          if (j === 0) ctx.moveTo(x0, y - hw);
          ctx.lineTo(cx[j], y - hw);
        }
        for (let j = n - 1; j >= 0; j--) {
          const pz = hasPress ? this.pressAmount(cx[j]) : 0;
          const ry = r[j] * (1 - pz);
          const y = base - ry - ry * sn, hw = Math.max(0.6, ry * 0.075 * cz);
          if (j === n - 1) ctx.lineTo(xR, y + hw);
          ctx.lineTo(cx[j], y + hw);
        }
        ctx.closePath(); ctx.fill();
      }

      // できたての飴のつや（冷めると弱くなる）
      const ga = 0.1 + 0.28 * this.warm;
      ctx.fillStyle = 'rgba(255,255,255,' + ga.toFixed(3) + ')';
      ctx.beginPath();
      for (let j = 0; j < n; j++) {
        const pz = hasPress ? this.pressAmount(cx[j]) : 0;
        const ry = r[j] * (1 - pz);
        const y = base - ry - ry * 0.86;
        if (j === 0) ctx.moveTo(x0 + 2, y);
        ctx.lineTo(cx[j], y);
      }
      for (let j = n - 1; j >= 0; j--) {
        const pz = hasPress ? this.pressAmount(cx[j]) : 0;
        const ry = r[j] * (1 - pz);
        const y = base - ry - ry * 0.7;
        ctx.lineTo(cx[j], y);
      }
      ctx.closePath(); ctx.fill();

      // 右の端：ねこの顔の断面が見える
      const rE = r[n - 1];
      const pE = this.pressAmount(xR);
      G.drawCatFace(ctx, T, xR, base - rE * (1 - pE), rE, 0.32, (1 - pE), -this.theta, 0, 0, 0, dpr);
    }
  }
  G.Rod = Rod;
})();

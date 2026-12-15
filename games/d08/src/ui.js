// 画面の上にかさねる表示：読み込み中の泡、タップした所の波紋、指のヒント、デバッグ表示
// （文字は使わない）
const HAND_SVG = `
<svg viewBox="0 0 100 124" width="100%" height="100%">
  <path d="M40 12 c0-8 14-8 14 0 v40 c0-7 13-7 13 0 v6 c0-7 13-7 13 0 v6 c0-7 12-7 12 1 v24 c0 20-13 31-33 31 c-17 0-27-9-33-23 l-12-26 c-4-7 6-13 11-6 l15 18 z"
    fill="#ffffff" stroke="#2f6e8c" stroke-width="4.5" stroke-linejoin="round"/>
</svg>`;

export class UI {
  constructor(root) {
    this.root = root;
    this.hand = document.getElementById('hand');
    this.hand.innerHTML = `<div class="tapring"></div><div class="inner">${HAND_SVG}</div>`;
    this.loader = document.getElementById('loader');
    this.hud = document.getElementById('hud');
    this.lastInput = performance.now();
    this.hintOn = false;
    this.hintTarget = null;
    this.firstDone = false;
  }
  ready() {
    this.loader.classList.add('gone');
    setTimeout(() => this.loader.remove(), 1200);
  }
  ripple(x, y) {
    const d = document.createElement('div');
    d.className = 'ripple';
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    this.root.appendChild(d);
    setTimeout(() => d.remove(), 900);
  }
  onInput() {
    this.lastInput = performance.now();
    this.firstDone = true;
    if (this.hintOn) { this.hintOn = false; this.hand.classList.remove('on'); }
  }
  // 最初の数秒後と、しばらく触っていないときに、魚をトントンする指を出す
  update(now, sinceStart, screenPos) {
    const idle = (now - this.lastInput) / 1000;
    const want = (!this.firstDone && sinceStart > 2.0) || (this.firstDone && idle > 22);
    if (want && !this.hintOn) { this.hintOn = true; this.hand.classList.add('on'); }
    if (this.hintOn && screenPos) {
      this.hand.style.transform = `translate(${screenPos.x - 41}px, ${screenPos.y - 3}px)`;
    }
  }
  debug(text) { if (this.hud) this.hud.textContent = text; }
}

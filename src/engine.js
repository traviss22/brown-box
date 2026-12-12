// ===== Brown Box engine: 240x320 1-bit LCD, fonts, input, sound =====
'use strict';
const W = 240, H = 320;
const FB = new Uint8Array(W * H);

// ---------- graphics ----------
const G = {
  clear(c = 0) { FB.fill(c); },
  px(x, y, c = 1) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x;
    FB[i] = c === 2 ? FB[i] ^ 1 : c;
  },
  get(x, y) { x |= 0; y |= 0; return (x < 0 || y < 0 || x >= W || y >= H) ? 0 : FB[y * W + x]; },
  hline(x0, x1, y, c = 1) { if (x0 > x1) [x0, x1] = [x1, x0]; for (let x = x0 | 0; x <= x1; x++) G.px(x, y, c); },
  vline(x, y0, y1, c = 1) { if (y0 > y1) [y0, y1] = [y1, y0]; for (let y = y0 | 0; y <= y1; y++) G.px(x, y, c); },
  rect(x, y, w, h, c = 1) { G.hline(x, x + w - 1, y, c); G.hline(x, x + w - 1, y + h - 1, c); G.vline(x, y + 1, y + h - 2, c); G.vline(x + w - 1, y + 1, y + h - 2, c); },
  fill(x, y, w, h, c = 1) {
    x |= 0; y |= 0; w |= 0; h |= 0;
    const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
    for (let yy = y0; yy < y1; yy++) {
      const r = yy * W;
      if (c === 2) for (let xx = x0; xx < x1; xx++) FB[r + xx] ^= 1;
      else FB.fill(c, r + x0, r + x1);
    }
  },
  // pattern fill: 'checker','light','dense','hstripe'
  pat(x, y, w, h, kind = 'checker') {
    for (let yy = y | 0; yy < y + h; yy++) for (let xx = x | 0; xx < x + w; xx++) {
      let on = false;
      if (kind === 'checker') on = ((xx + yy) & 1) === 0;
      else if (kind === 'light') on = (xx & 1) === 0 && (yy & 1) === 0;
      else if (kind === 'sparse') on = (xx & 3) === 0 && (yy & 3) === 0;
      else if (kind === 'dense') on = !((xx & 1) && (yy & 1));
      else if (kind === 'hstripe') on = (yy & 1) === 0;
      if (on) G.px(xx, yy, 1);
    }
  },
  line(x0, y0, x1, y1, c = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, n = 0;
    for (;;) {
      G.px(x0, y0, c);
      if ((x0 === x1 && y0 === y1) || n++ > 2000) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  },
  circle(cx, cy, r, c = 1) {
    let x = r, y = 0, e = 1 - r;
    while (x >= y) {
      G.px(cx + x, cy + y, c); G.px(cx - x, cy + y, c); G.px(cx + x, cy - y, c); G.px(cx - x, cy - y, c);
      G.px(cx + y, cy + x, c); G.px(cx - y, cy + x, c); G.px(cx + y, cy - x, c); G.px(cx - y, cy - x, c);
      y++; if (e < 0) e += 2 * y + 1; else { x--; e += 2 * (y - x) + 1; }
    }
  },
  fillCircle(cx, cy, r, c = 1) {
    for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.8)); G.hline(cx - w, cx + w, cy + y, c); }
  },
  tri(x0, y0, x1, y1, x2, y2, c = 1) { // filled triangle
    const minY = Math.floor(Math.min(y0, y1, y2)), maxY = Math.ceil(Math.max(y0, y1, y2));
    const ed = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]];
    for (let y = minY; y <= maxY; y++) {
      let lo = 1e9, hi = -1e9; const yc = y + 0.5;
      for (const [ax, ay, bx, by] of ed) {
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) { const x = ax + (yc - ay) * (bx - ax) / (by - ay); lo = Math.min(lo, x); hi = Math.max(hi, x); }
      }
      if (lo <= hi) G.hline(Math.round(lo), Math.round(hi) - 1, y, c);
    }
  },
  // ---- text ----
  measure(str, f = 'm') {
    const F = FONTS[f]; let w = 0; str = String(str);
    for (let i = 0; i < str.length; i++) { const g = F.g[str.charCodeAt(i)] || F.g[63]; w += g[2]; }
    return w;
  },
  text(str, x, y, f = 'm', c = 1, align = 'left') {
    const F = FONTS[f]; str = String(str);
    let w = G.measure(str, f);
    if (align === 'center') x -= Math.round(w / 2); else if (align === 'right') x -= w;
    x = Math.round(x); y = Math.round(y);
    for (let i = 0; i < str.length; i++) {
      const g = F.g[str.charCodeAt(i)] || F.g[63];
      const gw = g[0], xo = g[1], rows = g[3];
      for (let r = 0; r < rows.length; r++) { const v = rows[r]; if (!v) continue; for (let b = 0; b < gw; b++) if (v >> b & 1) G.px(x + xo + b, y + r, c); }
      x += g[2];
    }
    return w;
  },
  fh(f = 'm') { return FONTS[f].h; },
  textBg(str, x, y, f = 'm', align = 'left') { // text on an erased plate (readable over busy graphics)
    const w = G.measure(str, f); let x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    G.fill(x0 - 2, y, w + 4, FONTS[f].h, 0); return G.text(str, x, y, f, 1, align);
  },
  // inverse label (white text on black box)
  label(str, x, y, f = 'b', align = 'left', pad = 3) {
    const w = G.measure(str, f), h = FONTS[f].h;
    if (align === 'right') x -= w + pad * 2; else if (align === 'center') x -= Math.round(w / 2) + pad;
    G.fill(x, y, w + pad * 2, h + 1, 1); G.text(str, x + pad, y, f, 0);
    return w + pad * 2;
  },
  sprite(s, x, y, c = 1, flipX = false, flipY = false) {
    x = Math.round(x); y = Math.round(y);
    for (let r = 0; r < s.h; r++) for (let q = 0; q < s.w; q++) {
      const v = s.d[r * s.w + q]; if (!v) continue;
      const px = flipX ? x + s.w - 1 - q : x + q, py = flipY ? y + s.h - 1 - r : y + r;
      if (v === 1) G.px(px, py, c); else if (v === 2) G.px(px, py, c ^ 1); // 2 = "paint opposite" (used for masks)
    }
  },
  // stamp sprite with an erased 1px halo so it reads on busy backgrounds
  spriteHalo(s, x, y, flipX = false, flipY = false) {
    x = Math.round(x); y = Math.round(y);
    for (let r = 0; r < s.h; r++) for (let q = 0; q < s.w; q++) if (s.d[r * s.w + q] === 1) {
      const px = flipX ? x + s.w - 1 - q : x + q, py = flipY ? y + s.h - 1 - r : y + r;
      G.px(px - 1, py, 0); G.px(px + 1, py, 0); G.px(px, py - 1, 0); G.px(px, py + 1, 0);
    }
    G.sprite(s, x, y, 1, flipX, flipY);
  },
};

// sprite from string rows: '#' = on, 'o' = force-off (mask), anything else = transparent
function SPR(rows) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const d = new Uint8Array(w * h);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) d[y * w + x] = r[x] === '#' ? 1 : r[x] === 'o' ? 2 : 0; });
  return { w, h, d };
}

// ---------- LCD presenter ----------
const LCD = {
  scale: 3, ghost: true, backlight: 3, // 0..3
  canvas: null, ctx: null, img: null, buf32: null, lvl: new Float32Array(W * H), lut: [],
  init(canvas) {
    this.canvas = canvas; canvas.width = W * this.scale; canvas.height = H * this.scale;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.img = this.ctx.createImageData(canvas.width, canvas.height);
    this.buf32 = new Uint32Array(this.img.data.buffer);
    this.buildLut();
  },
  theme: 0,
  THEMES: [
    { name: 'STN Green', off: [[96, 112, 92], [138, 156, 128], [172, 190, 158], [196, 212, 180]], ink: [16, 34, 24] },
    { name: 'Paper White', off: [[122, 126, 120], [168, 172, 164], [208, 212, 204], [232, 236, 228]], ink: [22, 24, 26] },
    { name: 'Amber', off: [[112, 74, 20], [160, 108, 30], [204, 140, 40], [236, 166, 52]], ink: [40, 18, 6] },
    { name: 'Blue Negative', off: [[18, 30, 96], [22, 40, 132], [28, 52, 168], [34, 64, 196]], ink: [196, 216, 255] },
  ],
  buildLut() {
    const th = this.THEMES[this.theme] || this.THEMES[0];
    const bl = th.off[this.backlight], ink = th.ink;
    const gap = bl.map(v => Math.min(255, v + 8));
    const mk = (r, g, b) => (255 << 24) | (b << 16) | (g << 8) | r;
    this.lut = []; this.gapLut = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const c = bl.map((v, k) => Math.round(v + (ink[k] - v) * t));
      this.lut.push(mk(...c));
      const g2 = gap.map((v, k) => Math.round(v + (ink[k] - v) * t * 0.8));
      this.gapLut.push(mk(...g2));
    }
  },
  present() {
    const S = this.scale, cw = W * S, b = this.buf32, lv = this.lvl, lut = this.lut, glut = this.gapLut;
    const k = this.ghost ? (SHELL.app ? 0.72 : 0.5) : 1;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x; let v = lv[i]; const t = FB[i];
        v += (t - v) * k; if (Math.abs(t - v) < 0.02) v = t; lv[i] = v;
        const q = (v * 16 + 0.5) | 0, col = lut[q], gcol = glut[q];
        let o = (y * S) * cw + x * S;
        // 3x3 dot: 2x2 solid + right/bottom gap line
        b[o] = col; b[o + 1] = col; b[o + 2] = gcol; o += cw;
        b[o] = col; b[o + 1] = col; b[o + 2] = gcol; o += cw;
        b[o] = gcol; b[o + 1] = gcol; b[o + 2] = gcol;
      }
    }
    this.ctx.putImageData(this.img, 0, 0);
  },
};

// ---------- sound (the box has a little speaker) ----------
const SND = {
  ac: null, on: true, vol: 0.18, master: null,
  ensure() {
    if (!this.ac) { try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); this.master = this.ac.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ac.destination); } catch (e) { this.ac = null; } }
    if (this.ac && this.ac.state === 'suspended') this.ac.resume();
  },
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; },
  tone(f, d = 0.05, type = 'square', when = 0, vol = 1, slideTo = 0) {
    if (!this.on || !this.ac) return;
    const t = this.ac.currentTime + when, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + d);
    g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + d * 0.8); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + 0.02);
  },
  noise(d = 0.3, vol = 0.8, when = 0, lp = 2000) {
    if (!this.on || !this.ac) return;
    const t = this.ac.currentTime + when, n = Math.floor(this.ac.sampleRate * d), buf = this.ac.createBuffer(1, n, this.ac.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ac.createBufferSource(), g = this.ac.createGain(), f = this.ac.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lp; s.buffer = buf; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
  },
  seq(notes, step = 0.1, type = 'square', vol = 0.7) { // notes: array of freq (0 = rest)
    notes.forEach((f, i) => { if (f) this.tone(f, step * 0.9, type, i * step, vol); });
  },
  click() { this.tone(2400, 0.018, 'square', 0, 0.5); },
};
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // midi -> Hz

// ---------- input ----------
// Logical keys: A..G, 0..9, DOT, CLR, PAGE, SETUP, INFO, RUN, BRT
const IN = {
  held: new Set(), handlers: [], textHook: null, // textHook: set while a text box is open, gets typed characters
  press(k) {
    if (this.held.has(k)) return;
    this.held.add(k); SND.ensure();
    document.querySelectorAll(`[data-key="${k}"]`).forEach(e => e.classList.add('down'));
    for (const h of this.handlers) h(k, true);
  },
  release(k) {
    if (!this.held.has(k)) return;
    this.held.delete(k);
    document.querySelectorAll(`[data-key="${k}"]`).forEach(e => e.classList.remove('down'));
    for (const h of this.handlers) h(k, false);
  },
  isDown(...ks) { return ks.some(k => this.held.has(k)); },
  releaseAll() { [...this.held].forEach(k => this.release(k)); },
};
const KEYMAP = {
  a: 'A', b: 'B', c: 'C', d: 'D', e: 'E', f: 'F', g: 'G',
  '.': 'DOT', ',': 'DOT', Decimal: 'DOT', Backspace: 'CLR', Delete: 'CLR', Escape: 'CLR', x: 'CLR',
  p: 'PAGE', s: 'SETUP', i: 'INFO', r: 'RUN', l: 'BRT',
  ArrowLeft: '4', ArrowRight: '6', ArrowUp: '2', ArrowDown: '8', ' ': '5', Enter: 'A', Tab: 'PAGE',
};
for (let n = 0; n <= 9; n++) KEYMAP[String(n)] = String(n);
// the Pi keypad driver sends F13-F24 for these (and number-pad codes for digits), so they never collide with typing
const FKEYS = { F13: 'A', F14: 'B', F15: 'C', F16: 'D', F17: 'E', F18: 'F', F19: 'G', F20: 'PAGE', F21: 'SETUP', F22: 'INFO', F23: 'RUN', F24: 'BRT' };
function keyFromEvent(e) {
  const c = e.code || '';
  if (FKEYS[c]) return FKEYS[c];
  let m = c.match(/^Digit(\d)$/); if (m) return m[1];
  m = c.match(/^Key([A-Z])$/); if (m) return KEYMAP[m[1].toLowerCase()] || null;
  if (e.code && e.code.startsWith('Numpad')) {
    const r = e.code.slice(6); if (/^\d$/.test(r)) return r; if (r === 'Decimal') return 'DOT'; if (r === 'Enter') return 'A';
  }
  return KEYMAP[e.key] || KEYMAP[e.key && e.key.toLowerCase()] || null;
}
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (IN.textHook && (SHELL.app ? SHELL.app.te : SHELL.overlay && SHELL.overlay.isText) && e.key && e.key.length === 1 && !/^(Numpad|F\d)/.test(e.code || '')) { e.preventDefault(); SND.ensure(); IN.textHook(e.key); SND.click(); return; }
  if (e.key === 'k' || e.key === 'K') { UI.toggleKiosk(); e.preventDefault(); return; }
  if (e.key === 'h' || e.key === 'H' || e.key === '?') { UI.toggleHelp(); e.preventDefault(); return; }
  const k = keyFromEvent(e); if (!k) return;
  e.preventDefault(); if (!e.repeat) { KDOWN[e.code || e.key] = k; IN.press(k); }
});
window.addEventListener('blur', () => { for (const k in KDOWN) delete KDOWN[k]; IN.releaseAll(); });
const KDOWN = {}; // physical key -> logical key it pressed, so Shift/layout changes can't leave a key stuck
window.addEventListener('keyup', e => {
  const id = e.code || e.key, k = KDOWN[id] || keyFromEvent(e);
  delete KDOWN[id];
  if (k) { e.preventDefault(); if (!Object.values(KDOWN).includes(k)) IN.release(k); }
});


// gamepad (handy on the Pi with a USB pad while the real keypad isn't wired yet)
const PAD = {
  prev: {}, map: { 12: '2', 13: '8', 14: '4', 15: '6', 0: '5', 1: 'A', 2: 'B', 3: 'C', 9: 'PAGE', 8: 'CLR', 4: 'SETUP', 5: 'INFO', 16: 'RUN' },
  off: false,
  poll() {
    if (this.off) return;
    let pads = [];
    try { pads = navigator.getGamepads ? navigator.getGamepads() || [] : []; } catch (e) { this.off = true; return; } // blocked in some embedded previews
    for (const p of pads) {
      if (!p) continue;
      const st = {};
      for (const [bi, k] of Object.entries(this.map)) if (p.buttons[bi] && p.buttons[bi].pressed) st[k] = 1;
      if (p.axes[0] < -0.5) st['4'] = 1; if (p.axes[0] > 0.5) st['6'] = 1; if (p.axes[1] < -0.5) st['2'] = 1; if (p.axes[1] > 0.5) st['8'] = 1;
      const keys = new Set([...Object.keys(st), ...Object.keys(this.prev)]);
      for (const k of keys) { if (st[k] && !this.prev[k]) IN.press(k); if (!st[k] && this.prev[k]) IN.release(k); }
      this.prev = st; return;
    }
    for (const k in this.prev) IN.release(k); // pad unplugged with a button down
    this.prev = {};
  },
};

// ---------- persistence (best effort) ----------
const STORE = {
  get(k, d) { try { const v = localStorage.getItem('brownbox.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('brownbox.' + k, JSON.stringify(v)); } catch (e) { } },
};

// ---------- small helpers ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const lerp = (a, b, t) => a + (b - a) * t;
const fmt = (n, d = 1) => (Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d);
const pad = (n, w, ch = '0') => String(n).padStart(w, ch);

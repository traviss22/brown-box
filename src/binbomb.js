// ===== BIN BOMBERS: QBasic Gorillas on grain bins. Lob feed sacks at the other farmer; mind the wind =====
// 2/8 angle, 4/6 power, RUN throws. Against the box or two players taking turns. First to 3 wins.
'use strict';
const BB = { W: 206, TOP: 26, GND: 286 };
const BINBOMB = {
  state: 'title', t: 0, two: false,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('binbomb') }); },
  stop() { },
  newGame() { Object.assign(this, { state: 'play', wins: [0, 0], round: 0 }); this.setup(); },
  setup() {
    const W = BB.W, H = 320; this.solid = new Uint8Array(W * H);
    // a row of grain bins (round tops), the two farmers on the 2nd and 2nd-to-last
    const bins = []; let x = 2;
    while (x < W - 20) { const w = rndi(20, 30), h = rndi(70, 190); bins.push({ x, w, h }); x += w + rndi(2, 6); }
    this.bins = bins;
    for (const b of bins) for (let xx = b.x; xx < b.x + b.w && xx < W; xx++) { const dx = (xx - b.x - b.w / 2) / (b.w / 2), cap = Math.round(Math.sqrt(Math.max(0, 1 - dx * dx)) * 8); for (let y = BB.GND - b.h - cap; y < BB.GND; y++) this.solid[y * W + xx] = 1; }
    for (let y = BB.GND; y < H; y++) for (let xx = 0; xx < W; xx++) this.solid[y * W + xx] = 1;
    const top = b => { const cx = Math.round(b.x + b.w / 2); let y = 0; while (y < H && !this.solid[y * W + cx]) y++; return { x: cx, y }; };
    this.p = [top(bins[1]), top(bins[bins.length - 2])];
    this.wind = Math.round(rnd(-1, 1) * 30); this.turn = this.round % 2; this.round++;
    this.aim = [{ a: 45, v: 55 }, { a: 45, v: 55 }]; this.shot = null; this.boom = null; this.msg = ''; this.cpuT = 0; this.cpuErr = 22;
    if (this.turn === 1 && !this.two) this.cpuT = 1.2;
  },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === 'A') this.two = !this.two; else if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.state === 'point') { if (this.t > 1) { if (Math.max(...this.wins) >= 3) return this.end(); this.state = 'play'; this.setup(); } return; }
    if (this.paused || this.shot || this.boom || (this.turn === 1 && !this.two)) return;
    const a = this.aim[this.turn];
    if (k === '2') a.a = Math.min(89, a.a + 1); if (k === '8') a.a = Math.max(1, a.a - 1);
    if (k === '6') a.v = Math.min(100, a.v + 1); if (k === '4') a.v = Math.max(5, a.v - 1);
    if (k === '3') a.v = Math.min(100, a.v + 5); if (k === '1') a.v = Math.max(5, a.v - 5);
    if (k === 'RUN' || k === '5') this.throw();
  },
  throw() {
    const a = this.aim[this.turn], dir = this.turn === 0 ? 1 : -1, r = a.a * Math.PI / 180, v = a.v * 3.4, p = this.p[this.turn];
    this.shot = { x: p.x + dir * 4, y: p.y - 16, vx: Math.cos(r) * v * dir, vy: -Math.sin(r) * v, t: 0 }; SND.tone(300, 0.1, 'square', 0, 0.4, 700);
  },
  sim(a, v, dir, from) { // where would this throw land? (for the box's aim)
    let x = from.x + dir * 4, y = from.y - 16; const r = a * Math.PI / 180; let vx = Math.cos(r) * v * 3.4 * dir, vy = -Math.sin(r) * v * 3.4;
    for (let i = 0; i < 600; i++) { const dt = 1 / 120; vx += this.wind * 1.6 * dt; vy += 260 * dt; x += vx * dt; y += vy * dt; if (x < 0 || x >= BB.W || y > 319) return { x, y }; if (y > 0 && this.solid[(y | 0) * BB.W + (x | 0)]) return { x, y }; const o = this.p[1 - this.turn]; if (Math.abs(x - o.x) < 6 && y > o.y - 16 && y < o.y) return { x, y, hit: true }; }
    return { x, y };
  },
  cpuAim() {
    const target = this.p[0], from = this.p[1]; let best = null;
    for (let a = 30; a <= 75; a += 5) for (let v = 20; v <= 100; v += 2) { const r = this.sim(a, v, -1, from), d = r.hit ? 0 : Math.hypot(r.x - target.x, r.y - target.y); if (!best || d < best.d) best = { a, v, d }; }
    this.aim[1] = { a: clamp(best.a + Math.round(rnd(-1, 1) * this.cpuErr * 0.3), 5, 85), v: clamp(best.v + Math.round(rnd(-1, 1) * this.cpuErr * 0.4), 5, 100) };
    this.cpuErr = Math.max(3, this.cpuErr * 0.6); this.throw();
  },
  update(dt) {
    KIT.tick(this, dt);
    if (this.state !== 'play' || this.paused) return;
    if (this.cpuT > 0) { this.cpuT -= dt; if (this.cpuT <= 0) this.cpuAim(); return; }
    if (this.boom) { this.boom.t -= dt; if (this.boom.t <= 0) { const hit = this.boom.hit; this.boom = null; if (hit !== undefined) { this.wins[1 - hit]++; this.state = 'point'; this.t = 0; this.who = 1 - hit; return; } this.turn = 1 - this.turn; if (this.turn === 1 && !this.two) this.cpuT = 0.9; } return; }
    const s = this.shot; if (!s) return;
    for (let i = 0; i < 4; i++) {
      const h = dt / 4; s.vx += this.wind * 1.6 * h; s.vy += 260 * h; s.x += s.vx * h; s.y += s.vy * h; s.t += h;
      if (s.x < -10 || s.x > BB.W + 10 || s.y > 330) { this.shot = null; this.boom = { x: s.x, y: s.y, t: 0.3, r: 0 }; return; }
      for (let j = 0; j < 2; j++) { const o = this.p[j]; if (s.t > 0.15 && Math.abs(s.x - o.x) < 6 && s.y > o.y - 16 && s.y < o.y + 1) { this.explode(s.x, s.y, 16); this.boom.hit = j; SND.seq([NOTE(72), NOTE(79), NOTE(84)], 0.1); return; } }
      if (s.y > 0 && this.solid[(s.y | 0) * BB.W + (s.x | 0)]) { this.explode(s.x, s.y, 9); return; }
    }
  },
  explode(x, y, r) {
    this.shot = null; this.boom = { x, y, r, t: 0.45 }; SND.noise(0.35, 0.9, 0, 1200);
    for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r) { const X = (x + xx) | 0, Y = (y + yy) | 0; if (X >= 0 && X < BB.W && Y >= 0 && Y < BB.GND) this.solid[Y * BB.W + X] = 0; }
  },
  end() { const sc = this.two ? 0 : this.wins[0] * 300 - this.wins[1] * 100 + (this.wins[0] >= 3 ? 500 : 0); this.score = Math.max(0, sc); this.state = 'over'; this.t = 0; this.newHi = this.score ? KIT.saveHi('binbomb', this.score) : false; this.hi = Math.max(this.hi, this.score); },
  farmer(o, win) {
    const x = o.x, y = o.y; G.fill(x - 3, y - 12, 7, 8, 1); G.fillCircle(x, y - 15, 3, 1); G.fill(x - 4, y - 19, 9, 2, 1); G.vline(x - 2, y - 4, y - 1); G.vline(x + 2, y - 4, y - 1);
    if (win) { G.line(x - 3, y - 11, x - 7, y - 18); G.line(x + 3, y - 11, x + 7, y - 18); } else { G.line(x - 3, y - 11, x - 6, y - 6); G.line(x + 3, y - 11, x + 6, y - 6); }
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') { const w = this.wins[0] > this.wins[1] ? 0 : 1; return KIT.results(this.two ? 'PLAYER ' + (w + 1) + ' WINS' : w === 0 ? 'YOU WIN' : 'THE BOX WINS', 'Final ' + this.wins[0] + ' to ' + this.wins[1] + '.', [['Score', this.score]], this.newHi, this.t); }
    header('RUN', this.wins[0] + ' - ' + this.wins[1], 'Bin Bombers');
    for (let y = BB.TOP; y < 320; y++) { const r = y * BB.W, rw = y * W; for (let x = 0; x < BB.W; x++) if (this.solid[r + x]) FB[rw + x] = 1; }
    for (const b of this.bins) for (let y = BB.GND - b.h + 6; y < BB.GND - 4; y += 6) for (let x = b.x + 2; x < b.x + b.w - 2; x += 2) if (this.solid[y * BB.W + x]) G.px(x, y, 0);
    this.farmer(this.p[0], this.state === 'point' && this.who === 0); this.farmer(this.p[1], this.state === 'point' && this.who === 1);
    if (this.shot) { const s = this.shot; G.fill(s.x - 2, s.y - 2, 5, 5, 1); G.px(s.x, s.y - 3); G.px(s.x - 1, s.y - 3); }
    if (this.boom) { const b = this.boom, r = Math.round(b.r * (1 - b.t)); G.circle(b.x, b.y, r + 2); G.circle(b.x, b.y, Math.max(1, r - 3)); }
    // wind and aim
    G.text('Wind ' + (this.wind < 0 ? '< ' : this.wind > 0 ? '> ' : 'calm ') + (this.wind ? Math.abs(this.wind) : ''), 4, BB.TOP + 2, 's');
    const a = this.aim[this.turn], cpu = this.turn === 1 && !this.two;
    G.textBg((this.two ? 'Player ' + (this.turn + 1) : cpu ? 'The box' : 'You') + ': angle ' + a.a + '  power ' + a.v, 103, 42, 's', 'center');
    if (!this.shot && !this.boom && !cpu && this.state === 'play') { const p = this.p[this.turn], dir = this.turn === 0 ? 1 : -1, r = a.a * Math.PI / 180; G.line(p.x, p.y - 12, p.x + Math.cos(r) * 18 * dir, p.y - 12 - Math.sin(r) * 18); }
    if (this.state === 'point') { G.label(this.two ? 'Player ' + (this.who + 1) + ' scores!' : this.who === 0 ? 'Got him!' : 'You got hit!', 103, 100, 'l', 'center'); if (this.t > 1) G.textBg('Any key', 103, 128, 's', 'center'); }
    G.text('2 8 angle  4 6 power  RUN throw', 103, 304, 's', 1, 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('BIN', 'BOMBERS', [], this.hi, this.t);
    y = wrapText('Two farmers on the grain bins and a pile of feed sacks. Set the angle and the power, mind the wind, and hit the other fella. First to 3.', 12, y, 216, 'm', 15) + 6;
    G.text('A  Players', 14, y, 'b'); G.text(this.two ? 'Two, take turns' : 'You vs the box', 226, y, 'b', 1, 'right'); y += 22;
    [['2 / 8', 'angle'], ['4 / 6', 'power (1/3 by 5)'], ['RUN', 'throw']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

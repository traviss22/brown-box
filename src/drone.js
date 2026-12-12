// ===== DRONE DROP: Lunar Lander with a spray drone. Set it down on the tender trailer, gently, before the battery quits =====
'use strict';
const DD = { W: 206, TOP: 24, GROUND: 268, G: 26, THRUST: 62, SIDE: 30 };
const DRONE = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('drone') }); },
  stop() { KIT.saveHi('drone', this.score || 0); },
  newGame() { Object.assign(this, { score: 0, level: 1, drones: 3, landed: 0 }); this.setup(); },
  setup() {
    const L = this.level;
    Object.assign(this, { state: 'play', x: rnd(30, 176), y: 40, vx: rnd(-10, 10), vy: 0, bat: 100, msgT: 0, endT: 0, result: '', parts: [], thr: false });
    this.wind = rnd(-1, 1) * Math.min(20, 3 + L * 2.2);
    this.gust = 0; this.gustT = rnd(2, 5);
    this.drain = 4.2 + L * 0.35;                           // battery % a second at full throttle
    this.padW = Math.max(22, 44 - L * 2.5);
    // terrain: rolling field with a flat spot for the trailer, trees and a power line here and there
    const pts = [], n = 18; let h = rnd(20, 50);
    for (let i = 0; i <= n; i++) { h = clamp(h + rnd(-14, 14), 8, 70); pts.push([i * DD.W / n, DD.GROUND - h]); }
    this.padX = rnd(16, DD.W - this.padW - 16);
    const padY = DD.GROUND - rnd(10, 40);
    this.padY = padY;
    this.ground = pts.map(([x, y]) => [x, x > this.padX - 8 && x < this.padX + this.padW + 8 ? padY + 10 : y]);
    this.trees = [];
    for (let i = 0; i < Math.min(6, 1 + L); i++) { const x = rnd(8, DD.W - 8); if (Math.abs(x - (this.padX + this.padW / 2)) > this.padW / 2 + 16) this.trees.push({ x, h: rnd(14, 26) }); }
    this.pole = L >= 3 ? { x1: rnd(10, 60), x2: rnd(140, 196), h: rnd(55, 85) } : null;
    SND.tone(500, 0.1, 'square', 0, 0.3, 900);
  },
  groundAt(x) { const G0 = this.ground; for (let i = 1; i < G0.length; i++) if (x <= G0[i][0]) { const [x0, y0] = G0[i - 1], [x1, y1] = G0[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return DD.GROUND; },
  wireAt(x) { const p = this.pole; if (!p || x < p.x1 || x > p.x2) return null; const t = (x - p.x1) / (p.x2 - p.x1); return this.groundAt(p.x1) - p.h + Math.sin(t * Math.PI) * 14; },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN' || k === '2') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
  },
  update(dt) {
    KIT.tick(this, dt);
    if (this.msgT > 0) this.msgT -= dt;
    for (const p of this.parts || []) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.t -= dt; }
    if (this.parts) this.parts = this.parts.filter(p => p.t > 0);
    if (this.state !== 'play' || this.paused) return;
    if (this.endT > 0) { this.endT -= dt; if (this.endT <= 0) this.next(); return; }
    this.gustT -= dt; if (this.gustT <= 0) { this.gust = rnd(-1, 1) * Math.abs(this.wind) * 0.8; this.gustT = rnd(1.5, 4); }
    const up = this.bat > 0 && IN.isDown('RUN', '2', 'INFO', '5'), side = this.bat > 0 ? (IN.isDown('6', '3', '9') ? 1 : 0) - (IN.isDown('4', '1', '7') ? 1 : 0) : 0;
    this.thr = up; this.side = side;
    let ax = (this.wind + this.gust) * 0.9 + side * DD.SIDE, ay = DD.G - (up ? DD.THRUST : 0);
    if (up) this.bat -= this.drain * dt; if (side) this.bat -= this.drain * 0.35 * dt;
    this.bat = Math.max(0, this.bat);
    this.vx += ax * dt; this.vy += ay * dt; this.vx *= 1 - 0.25 * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.x < 6) { this.x = 6; this.vx = Math.abs(this.vx) * 0.3; } if (this.x > DD.W - 6) { this.x = DD.W - 6; this.vx = -Math.abs(this.vx) * 0.3; }
    if (this.y < DD.TOP + 6) { this.y = DD.TOP + 6; this.vy = Math.max(0, this.vy); }
    if (up && ((this.t * 20) | 0) % 2) SND.tone(140 + Math.random() * 30, 0.03, 'sawtooth', 0, 0.12);
    // what did we touch?
    const feet = this.y + 5;
    for (const tr of this.trees) if (Math.abs(this.x - tr.x) < 9 && feet > this.groundAt(tr.x) - tr.h) return this.crash('Clipped a tree');
    const wy = this.wireAt(this.x); if (wy !== null && Math.abs(feet - 2 - wy) < 4) return this.crash('Caught the power line');
    const onPad = this.x - 9 >= this.padX && this.x + 9 <= this.padX + this.padW;
    if (onPad && feet >= this.padY) {
      this.y = this.padY - 5;
      if (this.vy > 24 || Math.abs(this.vx) > 14) return this.crash(this.vy > 24 ? 'Came down too hard' : 'Slid off sideways');
      return this.land();
    }
    if (feet >= this.groundAt(this.x)) return this.crash(this.bat <= 0 ? 'Battery died' : 'Missed the trailer');
  },
  land() {
    const soft = Math.max(0, 24 - this.vy), center = 1 - Math.abs(this.x - (this.padX + this.padW / 2)) / (this.padW / 2);
    const pts = Math.round(100 + this.bat * 8 + soft * 6 + center * 120) * this.level;
    this.score += pts; this.landed++; this.result = 'LANDED! +' + pts; this.msgT = 2.4; this.endT = 2.4; this.ok = true;
    SND.seq([NOTE(72), NOTE(79), NOTE(84)], 0.1, 'square', 0.5);
  },
  crash(why) {
    this.result = why; this.msgT = 2.4; this.endT = 2.4; this.ok = false; this.drones--;
    for (let i = 0; i < 14; i++) this.parts.push({ x: this.x, y: this.y, vx: rnd(-50, 50), vy: rnd(-70, -10), t: rnd(0.6, 1.4) });
    SND.noise(0.7, 0.9, 0, 1500);
  },
  next() {
    if (this.ok) { this.level++; this.setup(); return; }
    if (this.drones <= 0) { this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('drone', this.score); this.hi = Math.max(this.hi, this.score); return; }
    this.setup();
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('GROUNDED', 'Out of drones.', [['Score', this.score], ['Landings', this.landed], ['Level', this.level]], this.newHi, this.t);
    G.clear(0); header('RUN', 'LEVEL ' + this.level, 'Drone Drop');
    // ground with crop rows
    for (let x = 0; x < DD.W; x++) { const gy = Math.round(this.groundAt(x)); G.px(x, gy); G.px(x, gy + 1); if (x % 6 === 0) for (let y = gy + 4; y < DD.GROUND + 4; y += 5) G.px(x, y); }
    // tender trailer pad
    const px = this.padX, py = this.padY;
    G.fill(px, py, this.padW, 3, 1); G.rect(px + 2, py + 3, this.padW - 4, 6); G.fillCircle(px + 7, py + 10, 3, 1); G.fillCircle(px + this.padW - 8, py + 10, 3, 1);
    G.fill(px + this.padW / 2 - 1, py - 2, 2, 2, 1); G.px(px + this.padW / 2 - 5, py - 1); G.px(px + this.padW / 2 + 4, py - 1);
    for (const tr of this.trees) { const g = this.groundAt(tr.x); G.fill(tr.x - 1, g - tr.h * 0.4, 3, tr.h * 0.4, 1); G.fillCircle(tr.x, g - tr.h * 0.6, tr.h * 0.35, 1); }
    if (this.pole) { const p = this.pole; for (const x of [p.x1, p.x2]) { const g = this.groundAt(x); G.vline(x, g - p.h, g); G.hline(x - 4, x + 4, g - p.h + 2); } for (let x = p.x1; x <= p.x2; x += 2) G.px(x, this.wireAt(x)); }
    // wind sock
    const w = this.wind + this.gust, sx = 186, sy = 32; G.vline(sx, sy, sy + 16); const len = Math.min(14, Math.abs(w) * 0.8 + 3); G.tri(sx, sy, sx, sy + 6, sx + Math.sign(w || 1) * len, sy + 3, 1);
    // the drone
    if (this.endT <= 0 || this.ok) {
      const x = Math.round(this.x), y = Math.round(this.y), tilt = this.side || 0;
      G.fill(x - 4, y - 2, 9, 5, 1); G.line(x - 4, y, x - 9, y - 3 + tilt); G.line(x + 4, y, x + 9, y - 3 - tilt);
      const spin = ((this.t * 30) | 0) % 2;
      G.hline(x - 12 + spin, x - 6 - spin, y - 4 + tilt); G.hline(x + 6 + spin, x + 12 - spin, y - 4 - tilt);
      G.vline(x - 3, y + 3, y + 5); G.vline(x + 3, y + 3, y + 5); G.hline(x - 5, x - 2, y + 5); G.hline(x + 2, x + 5, y + 5);
      if (this.thr) for (let i = 0; i < 4; i++) G.px(x - 9 + rndi(-1, 1) + (i > 1 ? 18 : 0), y + 2 + rndi(0, 6));
    }
    for (const p of this.parts) G.fill(p.x, p.y, 2, 2, 1);
    // instruments
    const fy = 276; rule(fy);
    G.text('Batt', 4, fy + 4, 's'); G.rect(32, fy + 5, 52, 9); G.fill(34, fy + 7, Math.round(48 * this.bat / 100), 5, 1);
    G.text('V ' + fmt(Math.abs(this.vy), 0) + (this.vy > 0 ? ' dn' : ' up'), 92, fy + 4, 's', this.vy > 24 && ((this.t * 6) | 0) % 2 ? 1 : 1);
    G.text('H ' + fmt(Math.abs(this.vx), 0), 150, fy + 4, 's');
    if (this.vy > 24) G.text('!', 140, fy + 3, 'b');
    G.text('Wind ' + (w < 0 ? '<' : '>') + ' ' + fmt(Math.abs(w) * 0.4, 0) + ' mph', 4, fy + 19, 's'); G.text('Drones ' + this.drones, 120, fy + 19, 's'); G.text(String(this.score), 204, fy + 19, 's', 1, 'right');
    KIT.soft(0, '', 'play');
    if (this.msgT > 0) G.label(this.result, 103, 110, 'b', 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('DRONE', 'DROP', [], this.hi, this.t);
    y = wrapText('Land the spray drone on the tender trailer: slow and level, before the battery dies. Watch the wind sock.', 14, y, 212, 'm', 15) + 6;
    [['RUN, 2 or INFO', 'lift (hold)'], ['4 / 6', 'drift left / right'], ['Land under', '24 down, 14 across'], ['Trees, power line', 'stay clear'], ['Score', 'battery left + gentle']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 17; });
    KIT.titleFooter(this.hi, this.t);
  },
};

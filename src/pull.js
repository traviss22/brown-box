// ===== TRACTOR PULL: hold the throttle, work the gears, keep the tires hooked and drag the sled 300 feet =====
// The weight box slides up the sled as you go, so the pull gets harder the farther you get. Too much rpm
// and the tires spin (you lose ground) or the motor lets go. Three classes, three pullers to beat in each.
'use strict';
const TP = { FULL: 300, GND: 214 };
const TP_CLASSES = [
  { name: 'STOCK FARM', hp: 1.25, sled: 1.1, rivals: [['Big Red', 0.78], ['Ol Green', 0.83], ['The Blue Ox', 0.87]] },
  { name: 'HOT FARM', hp: 1.55, sled: 1.15, rivals: [['Midnight Hauler', 0.76], ['Smokin Joe', 0.8], ['Dirt Devil', 0.84]] },
  { name: 'SUPER FARM', hp: 1.55, sled: 1.3, rivals: [['Black Widow', 0.7], ['Rolling Thunder', 0.74], ['Sod Buster', 0.77]] },
];
const TP_GEARS = [0, 3.4, 2.3, 1.6, 1.15]; // pull per rpm unit; top speed goes the other way
const PULL = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('pull'), dirt: [], smoke: [] }); },
  stop() { },
  newGame() { Object.assign(this, { cls: 0, total: 0 }); this.setup(); },
  setup() {
    const C = TP_CLASSES[this.cls];
    this.rivals = C.rivals.map(([n, f]) => ({ n, d: Math.round(Math.min(TP.FULL, TP.FULL * f + rnd(-14, 10))) }));
    Object.assign(this, { state: 'ready', dist: 0, v: 0, rpm: 800, gear: 1, slip: 0, stall: 0, hot: 0, blown: false, done: false, endT: 0, dirt: [], smoke: [], wheel: 0, hop: 0 });
  },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.state === 'ready') { if (k === 'RUN' || k === '5' || k === '2') { this.state = 'play'; SND.tone(110, 0.3, 'sawtooth', 0, 0.5, 220); } return; }
    if (this.state === 'result') { if (this.endT <= 0) this.after(); return; }
    if (this.state !== 'play' || this.paused) return;
    if ((k === '6' || k === '3' || k === '9') && this.gear < 4) { this.gear++; this.rpm *= 0.7; SND.tone(240, 0.06); }
    if ((k === '4' || k === '1' || k === '7') && this.gear > 1) { this.gear--; this.rpm = Math.min(3600, this.rpm * 1.35); SND.tone(320, 0.06); }
  },
  update(dt) {
    KIT.tick(this, dt); dt = Math.min(dt, 0.05);
    for (const p of this.dirt) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt; p.t -= dt; } this.dirt = this.dirt.filter(p => p.t > 0);
    for (const p of this.smoke) { p.x += p.vx * dt; p.y -= 22 * dt; p.r += 7 * dt; p.t -= dt; } this.smoke = this.smoke.filter(p => p.t > 0);
    if (this.state === 'result') { this.endT -= dt; return; }
    if (this.state !== 'play' || this.paused) return;
    const C = TP_CLASSES[this.cls], thr = IN.isDown('RUN', '2', '5');
    // engine: torque peaks around 2600 rpm
    const tq = clamp(1 - ((this.rpm - 2600) / 1700) ** 2, 0.25, 1) * C.hp;
    const push = thr ? tq * TP_GEARS[this.gear] * 9 : 0;
    const drag = (2.2 + 21 * (this.dist / TP.FULL) ** 1.8) * C.sled;
    const grip = 15.5 * (1 + this.dist / 900); // the sled's weight on the hitch plants the rear tires
    let force = push;
    this.slip = push > grip ? Math.min(1, (push - grip) / 8) : Math.max(0, this.slip - dt * 3);
    if (push > grip) force = grip * (1 - this.slip * 0.45);
    const a = (force - drag) * 1.6;
    this.v = Math.max(0, this.v + a * dt); if (!thr) this.v = Math.max(0, this.v - 6 * dt);
    this.dist += this.v * dt * 3.2;
    // rpm follows the wheels, or flares when they spin
    const wheelRpm = 800 + this.v * 95 / TP_GEARS[this.gear] * 3.1;
    const target = thr ? Math.max(wheelRpm, 1200 + this.slip * 2400 + (this.v < 1 ? 900 : 0)) : 800;
    this.rpm += (Math.min(3900, target) - this.rpm) * Math.min(1, dt * 5);
    this.hot = this.rpm > 3400 ? this.hot + dt : Math.max(0, this.hot - dt * 0.5);
    this.wheel += this.v * dt * 0.7 + this.slip * dt * 14; this.hop = this.slip > 0.3 ? Math.abs(Math.sin(this.t * 25)) * 4 : Math.max(0, this.hop - dt * 20);
    if (thr && Math.random() < 0.6) this.smoke.push({ x: 156 + rnd(-1, 1), y: TP.GND - 62, vx: -10 - this.v, r: 2 + this.rpm / 900, t: 0.9 });
    if (this.slip > 0.15) for (let i = 0; i < 3; i++) this.dirt.push({ x: 124, y: TP.GND - 2, vx: rnd(-160, -60), vy: rnd(-140, -40), t: 0.7 });
    if (thr) { const hz = this.rpm / 60 * 2; if (((this.t * hz) | 0) % 2 === 0) SND.tone(hz * 1.2, 0.025, 'sawtooth', 0, 0.2); }
    if (this.hot > 1.3) { this.blown = true; SND.noise(0.9, 1, 0, 600); return this.endPull('Blew the motor!'); }
    if (this.dist >= TP.FULL) { this.dist = TP.FULL; return this.endPull('FULL PULL!'); }
    this.stall = this.v < 0.15 && this.dist > 5 ? this.stall + dt : 0;
    if (this.stall > 1.2) this.endPull('Stopped at ' + fmt(this.dist, 1) + ' ft');
  },
  endPull(msg) {
    this.state = 'result'; this.endT = 1.4; this.msg = msg; this.v = 0;
    const mine = this.blown ? 0 : Math.round(this.dist * 10) / 10, place = 1 + this.rivals.filter(r => r.d > mine).length;
    this.place = place; this.mine = mine;
    this.total += Math.round(mine * 10 * (this.cls + 1)) + (place === 1 ? 1000 * (this.cls + 1) : 0);
    SND.seq(place === 1 ? [NOTE(72), NOTE(76), NOTE(79), NOTE(84)] : [NOTE(64), NOTE(60)], 0.1, 'square', 0.5);
  },
  after() {
    if (this.place === 1 && this.cls < TP_CLASSES.length - 1) { this.cls++; this.setup(); return; }
    this.state = 'over'; this.t = 0; this.won = this.place === 1; this.newHi = KIT.saveHi('pull', this.total); this.hi = Math.max(this.hi, this.total);
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results(this.won ? 'GRAND CHAMPION' : 'OUT OF THE MONEY', this.won ? 'Won every class. They\'re putting your picture up at the co-op.' : 'Took ' + ['1st', '2nd', '3rd', '4th'][this.place - 1] + ' in ' + TP_CLASSES[this.cls].name + '.', [['Score', this.total], ['Class reached', TP_CLASSES[this.cls].name]], this.newHi, this.t);
    G.clear(0); header('RUN', TP_CLASSES[this.cls].name, 'Pull');
    const gy = TP.GND, cam = this.dist * 2.4;
    // grandstand and lights
    for (let x = -((cam * 0.3) % 40); x < 240; x += 40) { G.fill(x, 70, 36, 18, 1); for (let i = 0; i < 6; i++) G.px(x + 3 + i * 6, 68); G.vline(x + 18, 40, 70); G.fill(x + 14, 38, 9, 4, 1); }
    G.pat(0, 88, 240, 4, 'light');
    // track: clay with distance boards
    G.hline(0, 239, gy); G.hline(0, 239, gy + 1);
    for (let x = 0; x < 240; x += 3) G.px((x - cam * 1.0) % 240 < 0 ? x : x, gy + 4 + ((x * 7) % 5));
    for (let f = 0; f <= TP.FULL; f += 50) { const x = 150 + (f - this.dist) * 2.4; if (x > -20 && x < 260) { G.vline(x, gy - 22, gy); G.fill(x - 9, gy - 32, 18, 11, 1); G.text(String(f), x, gy - 32, 's', 0, 'center'); } }
    const rx = 150 + (TP.FULL - this.dist) * 2.4; if (rx < 240) for (let y = 96; y < gy; y += 4) G.px(rx, y);
    for (const r of this.rivals) { const x = 150 + (r.d - this.dist) * 2.4; if (x > 0 && x < 236) { G.vline(x, gy - 8, gy); G.tri(x, gy - 8, x + 6, gy - 6, x, gy - 4); } }
    // sled with the weight box creeping forward
    const sx = 40, frac = this.dist / TP.FULL;
    G.fill(sx - 30, gy - 10, 70, 8, 1); G.rect(sx - 34, gy - 4, 10, 4); G.line(sx + 40, gy - 8, 88, gy - 20);
    const bx = sx - 26 + frac * 46; G.fill(bx, gy - 30, 22, 20, 1); G.fill(bx + 3, gy - 27, 16, 3, 0);
    G.fill(sx + 20, gy - 18, 4, 10, 1); G.fill(sx - 26, gy - 16, 4, 8, 1);
    // the tractor
    const tx = 110, ty = gy - this.hop;
    G.fill(tx + 4, ty - 36, 52, 12, 1); G.fill(tx + 34, ty - 50, 18, 14, 1); G.fill(tx + 36, ty - 48, 14, 9, 0); G.fill(tx + 40, ty - 62, 3, 14, 1);
    G.rect(tx - 8, ty - 46, 26, 20); G.fill(tx - 8, ty - 48, 26, 3, 1);
    const wr = 17, wcx = tx + 4, wcy = gy - wr; G.fillCircle(wcx, wcy, wr, 1); G.fillCircle(wcx, wcy, 9, 0); G.fillCircle(wcx, wcy, 3, 1);
    for (let i = 0; i < 10; i++) { const a = this.wheel + i * Math.PI / 5; G.fill(wcx + Math.cos(a) * 15 - 1, wcy + Math.sin(a) * 15 - 1, 3, 3, 0); }
    const fx = tx + 52, fcy = gy - 8 - this.hop * 2.5; G.fillCircle(fx, fcy, 8, 1); G.fillCircle(fx, fcy, 3, 0);
    G.line(tx - 14, gy - 22, tx - 4, gy - 22); G.line(88, gy - 20, tx - 14, gy - 22);
    for (const p of this.smoke) G.fillCircle(p.x, p.y, Math.round(p.r), p.t > 0.4 ? 1 : 0), p.t <= 0.4 && G.circle(p.x, p.y, Math.round(p.r));
    for (const p of this.dirt) G.fill(p.x, p.y, 2, 2, 1);
    // gauges
    const hy = 230; rule(hy - 4);
    G.text(fmt(this.dist, 1), 4, hy, 'l'); G.text('ft', 8 + G.measure(fmt(this.dist, 1), 'l'), hy + 10, 'b');
    G.text('GEAR', 150, hy, 's'); G.text(String(this.gear), 150, hy + 10, 'l');
    G.text(fmt(this.v * 1.1, 1) + ' mph', 234, hy + 2, 's', 1, 'right');
    G.text('RPM', 4, hy + 40, 's'); const tw = 190, tx0 = 30; G.rect(tx0, hy + 40, tw, 12);
    G.fill(tx0 + 2, hy + 42, Math.round((tw - 4) * clamp(this.rpm / 3900, 0, 1)), 8, 1);
    const red = tx0 + (tw - 4) * 3400 / 3900; for (let y = hy + 38; y < hy + 55; y += 2) G.px(red, y);
    const peak = tx0 + (tw - 4) * 2600 / 3900; G.tri(peak - 3, hy + 56, peak + 3, hy + 56, peak, hy + 52);
    if (this.slip > 0.2) G.label('WHEELSPIN', 120, hy + 60, 's', 'center'); else if (this.hot > 0.3) G.label('OVER-REV!', 120, hy + 60, 's', 'center');
    { const top = this.rivals.reduce((a, b) => b.d > a.d ? b : a); G.text('To beat: ' + top.n + ', ' + top.d + ' ft', 120, 306, 's', 1, 'center'); }
    if (this.state === 'ready') { G.label('Hold RUN to pull', 120, 110, 'b', 'center'); G.textBg('6 shifts up, 4 down', 120, 132, 's', 'center'); }
    if (this.state === 'result') { G.label(this.msg, 120, 106, 'l', 'center'); G.textBg(['1st place!', '2nd place', '3rd place', '4th place'][this.place - 1], 120, 134, 'b', 'center'); }
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('TRACTOR', 'PULL', [], this.hi, this.t);
    y = wrapText('Drag the sled 300 feet. The weight slides forward as you go. Keep the rpm near the arrow: too much and the tires spin or the motor blows.', 12, y, 216, 'm', 15) + 6;
    [['RUN / 2', 'throttle (hold)'], ['6 / 4', 'shift up / down'], ['Win a class', 'move up a class']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

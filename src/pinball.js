// ===== PIVOT PINBALL: a pinball table with a spinning center pivot, pop bumpers, a sprayer-boom of drop targets =====
// 4 left flipper, 6 right flipper (also 1/7 and 3/9), hold RUN and let go to launch. Three balls.
'use strict';
const PB = { R: 4, G: 520, SUB: 10, PLX: 192, PLY: 304, LEN: 40 };
const PB_ARC = (() => { const P = []; for (let i = 0; i <= 14; i++) { const a = Math.PI - i * Math.PI / 14; P.push([104 + 96 * Math.cos(a), 100 - 72 * Math.sin(a)]); } return P; })();
const PB_WALLS = (() => {
  const W = [];
  for (let i = 1; i < PB_ARC.length; i++) W.push([...PB_ARC[i - 1], ...PB_ARC[i]]);
  W.push([8, 100, 8, 236], [8, 236, 56, 274]);                 // left side and in-lane
  W.push([200, 100, 200, 318], [183, 136, 183, 318]);          // plunger lane walls
  W.push([183, 236, 152, 274]);                                // right in-lane
  W.push([20, 120, 20, 200]);                                  // left lane guide
  return W;
})();
const PB_SLINGS = [[26, 214, 44, 246], [166, 214, 148, 246]];
const PB_BUMPERS = [{ x: 62, y: 116, r: 9 }, { x: 146, y: 116, r: 9 }, { x: 104, y: 92, r: 8 }];
const PINBALL = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, flash: [], msgT: 0, hi: KIT.hi('pinball') }); },
  stop() { },
  newGame() { Object.assign(this, { state: 'play', score: 0, balls: 3, mult: 1, lanes: [0, 0, 0], drops: [1, 1, 1, 1, 1], flash: [], fl: [0.52, 0.52], om: [0, 0], arm: 0, msg: '', msgT: 0 }); this.newBall(); },
  newBall() { Object.assign(this, { x: PB.PLX, y: PB.PLY, vx: 0, vy: 0, inLane: true, charge: 0, saver: 0 }); },
  say(m, t = 1.5) { this.msg = m; this.msgT = t; },
  add(n) { this.score += n * this.mult; },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (this.state === 'title') { if (down && (k === '5' || k === 'RUN')) this.newGame(); return; }
    if (this.state === 'over') { if (down && this.t > 1.2) this.start(); return; }
    if (k === 'RUN' && !down && this.inLane && this.charge > 0.05) { this.vy = -(560 + 520 * this.charge); this.charge = 0; this.inLane = false; this.saver = 4; SND.noise(0.15, 0.6, 0, 2000); }
    if (down && (k === '4' || k === '6' || k === '1' || k === '3' || k === '7' || k === '9')) SND.tone(140, 0.04, 'square', 0, 0.4);
  },
  hitSeg(ax, ay, bx, by, e, kick, sx, sy) { // ball vs segment; sx,sy = surface velocity at the contact (flippers, the pivot arm)
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, u = clamp(((this.x - ax) * dx + (this.y - ay) * dy) / l2, 0, 1);
    const qx = ax + dx * u, qy = ay + dy * u; let nx = this.x - qx, ny = this.y - qy; const d = Math.hypot(nx, ny), rr = PB.R + (sx !== undefined ? 2 : 0);
    if (d >= rr || d === 0) return false;
    nx /= d; ny /= d; this.x = qx + nx * rr; this.y = qy + ny * rr;
    const svx = sx || 0, svy = sy || 0, rvx = this.vx - svx, rvy = this.vy - svy, vn = rvx * nx + rvy * ny;
    if (vn < 0) { this.vx = rvx - (1 + e) * vn * nx + svx; this.vy = rvy - (1 + e) * vn * ny + svy; if (kick) { this.vx += nx * kick; this.vy += ny * kick; } return true; }
    return false;
  },
  flipEnds(i) { const a = this.fl[i], px = i ? 152 : 56, py = 274, s = i ? -1 : 1; return [px, py, px + s * PB.LEN * Math.cos(a), py + PB.LEN * Math.sin(a)]; },
  update(dt) {
    KIT.tick(this, dt); if (this.msgT > 0) this.msgT -= dt;
    for (const f of this.flash) f.t -= dt; this.flash = this.flash.filter(f => f.t > 0);
    if (this.state !== 'play' || this.paused) return;
    dt = Math.min(dt, 1 / 30); const h = dt / PB.SUB;
    if (this.inLane) { if (IN.isDown('RUN')) this.charge = Math.min(1, this.charge + dt); this.x = PB.PLX; this.y = PB.PLY + this.charge * 10; return; }
    if (this.saver > 0) this.saver -= dt;
    for (let s = 0; s < PB.SUB; s++) {
      // flippers swing
      for (let i = 0; i < 2; i++) { const up = IN.isDown(i ? '6' : '4') || IN.isDown(i ? '3' : '1') || IN.isDown(i ? '9' : '7'), target = up ? -0.5 : 0.52, old = this.fl[i]; this.fl[i] += clamp(target - old, -20 * h, 20 * h); this.om[i] = (this.fl[i] - old) / h; }
      this.arm += 3 * h;
      this.vy += PB.G * h; const sp = Math.hypot(this.vx, this.vy); if (sp > 950) { this.vx *= 950 / sp; this.vy *= 950 / sp; }
      this.x += this.vx * h; this.y += this.vy * h;
      for (const w of PB_WALLS) this.hitSeg(w[0], w[1], w[2], w[3], 0.45);
      for (const w of PB_SLINGS) if (this.hitSeg(w[0], w[1], w[2], w[3], 0.6, 260)) { this.add(50); SND.tone(900, 0.03); this.flash.push({ k: 'sling', w, t: 0.1 }); }
      for (let i = 0; i < 2; i++) { const [px, py, tx, ty] = this.flipEnds(i), w = this.om[i], rx = this.x - px, ry = this.y - py; // surface speed = omega x r
        if (i === 0) this.hitSeg(px, py, tx, ty, 0.35, 0, -w * ry, w * rx); else this.hitSeg(px, py, tx, ty, 0.35, 0, w * ry, -w * rx); }
      for (const b of PB_BUMPERS) { const dx = this.x - b.x, dy = this.y - b.y, d = Math.hypot(dx, dy); if (d < b.r + PB.R) { const nx = dx / d, ny = dy / d; this.x = b.x + nx * (b.r + PB.R); this.y = b.y + ny * (b.r + PB.R); const vn = this.vx * nx + this.vy * ny; this.vx -= 2 * vn * nx; this.vy -= 2 * vn * ny; this.vx += nx * 220; this.vy += ny * 220; this.add(100); this.flash.push({ k: 'b', b, t: 0.12 }); SND.tone(500 + b.x * 3, 0.05); } }
      // the center pivot: a hub and a spinning arm
      { const cx = 104, cy = 168, dx = this.x - cx, dy = this.y - cy, d = Math.hypot(dx, dy); if (d < 7 + PB.R) { const nx = dx / d, ny = dy / d; this.x = cx + nx * (7 + PB.R); this.y = cy + ny * (7 + PB.R); const vn = this.vx * nx + this.vy * ny; if (vn < 0) { this.vx -= 1.8 * vn * nx; this.vy -= 1.8 * vn * ny; } }
        for (const o of [0, Math.PI]) { const a = this.arm + o, ex = cx + Math.cos(a) * 28, ey = cy + Math.sin(a) * 28; if (this.hitSeg(cx, cy, ex, ey, 0.5, 120, -3 * (this.y - cy), 3 * (this.x - cx))) { this.add(25); SND.tone(1300, 0.02); } } }
      // sprayer boom drop targets
      this.drops.forEach((up, i) => { if (!up) return; const x = 64 + i * 20; if (this.hitSeg(x - 6, 62, x + 6, 62, 0.4)) { this.drops[i] = 0; this.add(250); SND.tone(1100, 0.06); if (!this.drops.some(Boolean)) { this.add(5000); this.say('BOOM DOWN! 5,000'); SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84)], 0.07); this.drops = [1, 1, 1, 1, 1]; } } });
      // rollover lanes across the top: light all three for a multiplier
      if (this.y < 46 && this.y > 36) [80, 104, 128].forEach((x, i) => { if (Math.abs(this.x - x) < 6 && !this.lanes[i]) { this.lanes[i] = 1; this.add(500); SND.tone(1600, 0.04); if (this.lanes.every(Boolean)) { this.mult = Math.min(5, this.mult + 1); this.lanes = [0, 0, 0]; this.say('Multiplier x' + this.mult); } } });
      if (this.x > 183 && this.y >= PB.PLY && this.vy > 0) { this.newBall(); this.saver = 0; return; } // rolled back to the plunger
      if (this.y > 330) return this.drain();
    }
  },
  drain() {
    if (this.saver > 0) { this.say('Ball saved!'); this.newBall(); return; }
    this.balls--; SND.seq([NOTE(60), NOTE(55), NOTE(48)], 0.12);
    if (this.balls <= 0) { this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('pinball', this.score); this.hi = Math.max(this.hi, this.score); return; }
    this.mult = 1; this.say('Ball ' + (4 - this.balls)); this.newBall();
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('TILT... GAME OVER', '', [['Score', this.score.toLocaleString()]], this.newHi, this.t);
    G.clear(0);
    for (const w of PB_WALLS) { G.line(w[0], w[1], w[2], w[3]); G.line(w[0] + (w[0] < 104 ? -1 : 1), w[1], w[2] + (w[0] < 104 ? -1 : 1), w[3]); }
    for (const w of PB_SLINGS) { const lit = this.flash.some(f => f.w === w); G.line(w[0], w[1], w[2], w[3]); G.line(w[0] + 1, w[1], w[2] + 1, w[3]); if (lit) G.tri(w[0], w[1], w[2], w[3], (w[0] + w[2]) / 2 + (w[0] < 104 ? -10 : 10), w[3]); }
    for (const b of PB_BUMPERS) { const lit = this.flash.some(f => f.b === b); G.fillCircle(b.x, b.y, b.r, lit ? 1 : 0); G.circle(b.x, b.y, b.r); G.circle(b.x, b.y, b.r - 3, lit ? 0 : 1); }
    // center pivot: tower, span arms, wheels
    G.fillCircle(104, 168, 7, 1); G.circle(104, 168, 33); for (let i = 0; i < 24; i += 2) { const a = i * Math.PI / 12; G.px(104 + Math.cos(a) * 31, 168 + Math.sin(a) * 31); }
    for (const o of [0, Math.PI]) { const a = this.arm + o, ex = 104 + Math.cos(a) * 28, ey = 168 + Math.sin(a) * 28; G.line(104, 168, ex, ey); G.line(104, 169, ex, ey + 1); G.fillCircle(ex, ey, 2, 1); }
    this.drops.forEach((up, i) => { const x = 64 + i * 20; up ? G.fill(x - 6, 58, 13, 5, 1) : G.hline(x - 6, x + 6, 62); });
    G.hline(58, 150, 66); G.text('SPRAYER BOOM', 104, 68, 's', 1, 'center');
    [80, 104, 128].forEach((x, i) => { G.vline(x - 8, 34, 48); G.vline(x + 8, 34, 48); this.lanes[i] ? G.fillCircle(x, 41, 3, 1) : G.circle(x, 41, 3); G.text('LEG'[i], x, 46, 's', 1, 'center'); });
    for (let i = 0; i < 2; i++) { const [px, py, tx, ty] = this.flipEnds(i); G.line(px, py, tx, ty); G.line(px, py - 1, tx, ty - 1); G.line(px, py + 1, tx, ty + 1); G.fillCircle(px, py, 3, 1); }
    // plunger
    G.fill(187, PB.PLY + 6 + this.charge * 10, 10, 318 - PB.PLY, 1);
    G.fillCircle(this.x, this.y, PB.R, 1); G.px(this.x - 1, this.y - 2, 0);
    G.textBg(this.score.toLocaleString(), 104, 222, 'b', 'center'); G.text('Ball ' + (4 - this.balls) + '  x' + this.mult, 104, 240, 's', 1, 'center');
    if (this.inLane) G.textBg('Hold RUN, let go', 104, 302, 's', 'center');
    if (this.msgT > 0) G.textBg(this.msg, 104, 196, 'b', 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('PIVOT', 'PINBALL', [], this.hi, this.t);
    y = wrapText('A pinball table on the farm: a spinning center pivot, pop bumpers, a sprayer boom of drop targets, and the L-E-G rollovers for a multiplier.', 12, y, 216, 'm', 15) + 6;
    [['4', 'left flipper'], ['6', 'right flipper'], ['RUN', 'hold to pull, release to launch'], ['Boom down', '5,000'], ['L-E-G lit', 'multiplier up']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

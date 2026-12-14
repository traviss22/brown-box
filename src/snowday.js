// ===== SNOW DAY: SkiFree on a feed sack down the back pasture. Past 2,000 feet, the Fouke Monster comes =====
// 4 6 steer (five angles), 2 dig in and slow down, RUN jumps (and does a trick in the air).
'use strict';
const SD = { PY: 92, W: 206 };
const SD_ANG = [-1.2, -0.6, 0, 0.6, 1.2]; // sled heading, radians off straight downhill
const SNOWDAY = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('snowday') }); },
  stop() { },
  newGame() {
    Object.assign(this, { state: 'play', x: 0, dist: 0, dir: 2, sp: 0, air: 0, vz: 0, trick: 0, tricks: 0, crash: 0, objs: [], nextY: 0, score: 0, mon: null, eaten: 0, msg: '', msgT: 0, trail: [] });
    for (let y = 40; y < 400; y += 14) this.spawnRow(y);
  },
  spawnRow(wy) {
    const n = Math.random() < 0.6 ? 1 : 2, deep = this.dist > 1500 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const r = Math.random(), k = r < 0.22 ? 'tree' : r < 0.36 ? 'post' : r < 0.5 ? 'bale' : r < 0.6 ? 'rock' : r < 0.72 ? 'drift' : r < 0.8 + deep * 0.05 ? 'cow' : r < 0.88 ? 'mailbox' : 'bump';
      this.objs.push({ k, x: this.x + rnd(-170, 170), y: wy, vx: k === 'cow' ? rnd(-12, 12) : 0, hit: false });
    }
  },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.5) this.start(); return; }
    if (this.paused || this.crash > 0 || this.eaten) return;
    if (k === '4' || k === '1' || k === '7') this.dir = Math.max(0, this.dir - 1);
    if (k === '6' || k === '3' || k === '9') this.dir = Math.min(4, this.dir + 1);
    if (k === '8') this.dir = 2;
    if (k === 'RUN' || k === '5') { if (!this.air) { this.air = 0.01; this.vz = 70; SND.tone(500, 0.08, 'square', 0, 0.3, 900); } else if (this.trick <= 0) { this.trick = 0.5; this.tricks++; this.score += 50; SND.tone(1200, 0.05); } }
  },
  update(dt) {
    KIT.tick(this, dt); dt = Math.min(dt, 0.05); if (this.msgT > 0) this.msgT -= dt;
    if (this.state !== 'play' || this.paused) return;
    if (this.eaten) { this.eaten += dt; if (this.eaten > 2.2) this.end(); return; }
    if (this.crash > 0) { this.crash -= dt; this.sp = 0; if (this.crash <= 0) this.dir = 2; }
    else {
      const a = SD_ANG[this.dir], target = 120 * Math.cos(a) * (IN.isDown('2') ? 0.35 : 1) + this.dist / 120;
      this.sp += (target - this.sp) * Math.min(1, dt * (target > this.sp ? 1.2 : 3));
    }
    const a = SD_ANG[this.dir], vx = Math.sin(a) * this.sp * 0.9, vy = Math.cos(a) * this.sp;
    this.x += vx * dt; this.dist += vy * dt / 3;
    if (this.air) { this.air += dt; this.vz -= 220 * dt; this.h = Math.max(0, (this.h || 0) + this.vz * dt); if (this.h <= 0 && this.air > 0.1) { this.air = 0; this.h = 0; if (this.trick > 0) this.wipe('Landed on your head'); } }
    if (this.trick > 0) this.trick -= dt;
    // world scrolls up past the sled
    for (const o of this.objs) { o.y -= vy * dt; o.x += o.vx * dt; }
    this.objs = this.objs.filter(o => o.y > -30);
    while (this.objs.length < 34) { const ly = this.objs.reduce((m, o) => Math.max(m, o.y), 200); this.spawnRow(ly + 14); }
    this.trail.push([this.x, 0]); for (const p of this.trail) p[1] -= vy * dt; this.trail = this.trail.filter(p => p[1] > -SD.PY);
    // what did we hit?
    if (this.crash <= 0) for (const o of this.objs) {
      const dx = o.x - this.x, dy = o.y - SD.PY; if (Math.abs(dy) > 7 || o.hit) continue;
      const w = { tree: 7, post: 3, bale: 8, rock: 6, drift: 9, cow: 10, mailbox: 3, bump: 6 }[o.k];
      if (Math.abs(dx) > w + 3) continue;
      if (o.k === 'drift' || o.k === 'bump') { if (!this.air) { this.air = 0.01; this.vz = o.k === 'drift' ? 110 : 60; o.hit = true; this.score += 10; SND.tone(400, 0.1, 'square', 0, 0.3, 800); } continue; }
      if (this.air && (this.h || 0) > (o.k === 'tree' ? 22 : 8)) { if (!o.hit) { o.hit = true; this.score += 25; } continue; }
      o.hit = true; this.wipe({ tree: 'Hit a cedar tree', post: 'Hit a fence post', bale: 'Plowed into a round bale', rock: 'Hit a rock', cow: 'Ran into a cow', mailbox: 'Took out the mailbox' }[o.k]);
      break;
    }
    // the monster
    if (!this.mon && this.dist > 2000) { this.mon = { x: this.x + (Math.random() < 0.5 ? -130 : 130), y: SD.PY - 160 }; this.msg = 'Something is coming out of the woods...'; this.msgT = 3; SND.seq([NOTE(45), NOTE(44), NOTE(43)], 0.25, 'sawtooth', 0.6); }
    if (this.mon) {
      const m = this.mon, msp = 118 + (this.dist - 2000) / 40, dx = this.x - m.x, dy = SD.PY - m.y, d = Math.hypot(dx, dy) || 1;
      m.x += dx / d * msp * dt; m.y += dy / d * msp * dt - vy * dt;
      if (d < 10) { this.eaten = 0.01; SND.noise(0.6, 1, 0, 800); SND.seq([NOTE(40), NOTE(35)], 0.3, 'sawtooth', 0.7); }
      if (((this.t * 4) | 0) % 8 === 0 && Math.random() < 0.05) SND.tone(90, 0.3, 'sawtooth', 0, 0.4, 60);
    }
  },
  wipe(why) { this.crash = 1.1; this.msg = why; this.msgT = 1.5; SND.noise(0.3, 0.8, 0, 1200); this.trick = 0; this.air = 0; this.h = 0; },
  end() { this.score += Math.round(this.dist); this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('snowday', this.score); this.hi = Math.max(this.hi, this.score); },
  drawObj(o) {
    const x = Math.round(o.x - this.x + SD.W / 2), y = Math.round(o.y);
    if (x < -20 || x > SD.W + 20 || y > 330) return;
    switch (o.k) {
      case 'tree': for (let i = 0; i < 3; i++) G.tri(x - 4 - i * 2, y - 14 + i * 6, x, y - 22 + i * 6, x + 4 + i * 2, y - 14 + i * 6); G.fill(x - 1, y - 2, 3, 3, 1); break;
      case 'post': G.fill(x - 1, y - 10, 3, 11, 1); G.hline(x - 8, x + 8, y - 7); G.px(x - 5, y - 8); G.px(x + 5, y - 6); break;
      case 'bale': G.fillCircle(x, y - 7, 7, 1); G.circle(x, y - 7, 4, 0); G.px(x, y - 7, 0); break;
      case 'rock': G.fill(x - 5, y - 4, 11, 5, 1); G.fill(x - 3, y - 6, 7, 2, 1); G.px(x - 1, y - 5, 0); break;
      case 'drift': for (let i = -9; i <= 9; i++) G.px(x + i, y - Math.round(5 * (1 - (i / 9) ** 2))); G.hline(x - 9, x + 9, y); break;
      case 'bump': for (let i = -6; i <= 6; i++) G.px(x + i, y - Math.round(2 * (1 - (i / 6) ** 2))); break;
      case 'cow': { const f = o.vx >= 0 ? 1 : -1; G.fill(x - 9, y - 9, 18, 7, 1); G.fill(x - 4, y - 8, 4, 3, 0); G.fill(x + f * 9 - (f < 0 ? 5 : 0), y - 12, 5, 5, 1); G.vline(x - 7, y - 2, y); G.vline(x + 6, y - 2, y); break; }
      case 'mailbox': G.vline(x, y - 8, y); G.fill(x - 3, y - 13, 8, 5, 1); G.vline(x + 5, y - 16, y - 12); G.px(x + 6, y - 16); break;
    }
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results(this.eaten ? 'THE FOUKE MONSTER GOT YOU' : 'SNOW DAY OVER', this.eaten ? 'He came out of the woods and carried you off, sled and all.' : '', [['Distance', Math.round(this.dist) + ' ft'], ['Tricks', this.tricks], ['Score', this.score]], this.newHi, this.t);
    G.clear(0);
    for (const p of this.trail) { const x = Math.round(p[0] - this.x + SD.W / 2), y = Math.round(SD.PY + p[1]); G.px(x - 3, y); G.px(x + 3, y); }
    for (const o of this.objs) if (o.y < SD.PY) this.drawObj(o);
    // the kid on the sled (a feed sack)
    const x = SD.W / 2, y = SD.PY - Math.round(this.h || 0), d = this.dir - 2;
    if (this.air) G.fill(x - 4, SD.PY + 2, 9, 2, 1); // shadow
    if (this.crash > 0) { const r = ((this.t * 12) | 0) % 4; G.fill(x - 6, y - 4, 12, 6, 1); G.fillCircle(x + [4, 0, -4, 0][r], y - 6 + [0, 4, 0, -4][r], 3, 1); G.line(x - 8, y + 2, x + 8, y - 2); }
    else {
      G.fill(x - 5 + d, y - 2, 11, 6, 1); G.fill(x - 4 + d, y - 1, 9, 2, 0); // sack
      G.fill(x - 3, y - 9, 6, 7, 1); G.fillCircle(x, y - 12, 3, 1); G.fill(x - 3, y - 16, 6, 2, 1); // kid + toboggan cap
      if (this.trick > 0) { G.line(x - 3, y - 8, x - 9, y - 14); G.line(x + 3, y - 8, x + 9, y - 14); }
      else { G.line(x - 3, y - 6, x - 6 + d, y - 2); G.line(x + 3, y - 6, x + 6 + d, y - 2); }
    }
    for (const o of this.objs) if (o.y >= SD.PY) this.drawObj(o);
    if (this.mon) { // the Fouke Monster: big, shaggy, long arms
      const mx = Math.round(this.mon.x - this.x + SD.W / 2), my = Math.round(this.mon.y), step = ((this.t * 6) | 0) % 2, arm = this.eaten ? -8 : 0;
      G.fill(mx - 7, my - 26, 14, 20, 1); G.fillCircle(mx, my - 30, 6, 1); G.px(mx - 2, my - 31, 0); G.px(mx + 2, my - 31, 0); G.hline(mx - 2, mx + 2, my - 27, 0);
      G.line(mx - 7, my - 22, mx - 13, my - 8 + arm); G.line(mx - 8, my - 22, mx - 14, my - 8 + arm); G.line(mx + 7, my - 22, mx + 13, my - 8 + arm); G.line(mx + 8, my - 22, mx + 14, my - 8 + arm);
      G.fill(mx - 6, my - 6, 4, 6 - step * 2, 1); G.fill(mx + 2, my - 6, 4, 4 + step * 2, 1);
      for (let i = -6; i < 7; i += 3) G.px(mx + i, my - 27, 0);
    }
    G.fill(0, 0, W, 22, 0); G.label('RUN', 0, 1, 'b'); G.label(Math.round(this.dist) + ' FT', W, 1, 'b', 'right'); G.text('Snow Day', 120, 2, 'm', 1, 'center'); G.fill(0, 20, W, 2, 1); G.fill(0, 300, W, 20, 0);
    G.hline(0, SD.W, 300); G.text('Speed ' + Math.round(this.sp / 4) + ' mph', 4, 304, 's'); G.text('Score ' + (this.score + Math.round(this.dist)), 202, 304, 's', 1, 'right');
    if (this.msgT > 0) G.textBg(this.msg, 103, 30, 's', 'center');
    if (this.mon && !this.eaten) G.textBg('RUN!', 103, 46, 'b', 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('SNOW', 'DAY', [], this.hi, this.t);
    y = wrapText('No school! Ride a feed sack down the back pasture. Dodge the cedars, fence posts, bales and cows, and hit the drifts for air. Don\'t go too far...', 12, y, 216, 'm', 15) + 6;
    [['4 / 6', 'steer'], ['2', 'dig in (slow down)'], ['RUN', 'jump, then trick'], ['8', 'point straight down']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

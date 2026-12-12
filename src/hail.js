// ===== HAIL CANNON — Missile Command: shoot down the hail before it flattens the farm =====
'use strict';
const HC = { GROUND: 284, CANNONS: [14, 120, 226], BLDG: [40, 64, 88, 152, 176, 200] };
const HAIL = {
  state: 'title', t: 0,
  start() { this.state = 'title'; this.t = 0; this.hi = KIT.hi('hail'); this.paused = false; this.quitArm = 0; },
  stop() { KIT.saveHi('hail', this.score || 0); },
  newGame() {
    Object.assign(this, { state: 'play', score: 0, wave: 0, nextBonus: 10000, cx: 120, cy: 150, shots: [], blasts: [], hail: [], parts: [], buildings: HC.BLDG.map((x, i) => ({ x, kind: ['house', 'bin', 'barn', 'bin', 'shop', 'house'][i], up: true })) });
    this.nextWave();
  },
  nextWave() {
    this.wave++; this.cannons = HC.CANNONS.map(x => ({ x, ammo: 10, up: true }));
    this.toSpawn = 8 + this.wave * 2; this.spawnT = 2.2; this.phase = 'intro'; this.phaseT = 2;
    SND.seq([NOTE(60), NOTE(64), NOTE(67)], 0.1, 'square', 0.4);
  },
  targets() { return [...this.buildings.filter(b => b.up).map(b => b.x), ...this.cannons.filter(c => c.up).map(c => c.x)]; },
  spawnHail(x0, y0, split) {
    const tg = this.targets(); if (!tg.length) return;
    const tx = pick(tg) + rnd(-4, 4), sp = 14 + this.wave * 3.2 + rnd(0, 6);
    const d = Math.hypot(tx - x0, HC.GROUND - y0);
    this.hail.push({ x0, y0, x: x0, y: y0, tx, vx: (tx - x0) / d * sp, vy: (HC.GROUND - y0) / d * sp, split: split && this.wave >= 2 && Math.random() < 0.25 + this.wave * 0.03 ? rnd(80, 170) : 0 });
  },
  fire(which) {
    let c;
    if (which >= 0) c = this.cannons[which];
    else c = this.cannons.filter(q => q.up && q.ammo > 0).sort((a, b) => Math.abs(a.x - this.cx) - Math.abs(b.x - this.cx))[0];
    if (!c || !c.up || c.ammo <= 0) { SND.tone(150, 0.08); return; }
    c.ammo--; const sy = HC.GROUND - 10, d = Math.hypot(this.cx - c.x, this.cy - sy);
    this.shots.push({ x0: c.x, y0: sy, x: c.x, y: sy, tx: this.cx, ty: this.cy, vx: (this.cx - c.x) / d * 280, vy: (this.cy - sy) / d * 280 });
    SND.tone(1200, 0.08, 'square', 0, 0.35, 500);
  },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused) return;
    if (k === '5' || k === '0' || k === 'RUN') this.fire(-1);
    else if (k === 'A') this.fire(0); else if (k === 'B') this.fire(1); else if (k === 'C') this.fire(2);
  },
  update(dt) {
    KIT.tick(this, dt); if (this.msgT > 0) this.msgT -= dt;
    if (this.state !== 'play' || this.paused) return;
    // crosshair: 2 8 4 6 plus diagonals
    const dx = (IN.isDown('6', '3', '9') ? 1 : 0) - (IN.isDown('4', '1', '7') ? 1 : 0), dy = (IN.isDown('8', '7', '9') ? 1 : 0) - (IN.isDown('2', '1', '3') ? 1 : 0);
    this.cx = clamp(this.cx + dx * 150 * dt, 4, 236); this.cy = clamp(this.cy + dy * 150 * dt, 34, HC.GROUND - 24);
    if (this.phase === 'intro') { this.phaseT -= dt; if (this.phaseT <= 0) this.phase = 'storm'; }
    else if (this.phase === 'storm') {
      this.spawnT -= dt;
      if (this.toSpawn > 0 && this.spawnT <= 0) { const n = Math.min(this.toSpawn, rndi(1, Math.min(4, 1 + Math.floor(this.wave / 2)))); for (let i = 0; i < n; i++) this.spawnHail(rnd(10, 230), 30, true); this.toSpawn -= n; this.spawnT = Math.max(0.7, 2.6 - this.wave * 0.15) * rnd(0.7, 1.3); }
      if (this.toSpawn <= 0 && !this.hail.length && !this.blasts.length && !this.shots.length) this.endWave();
    } else if (this.phase === 'tally') { this.phaseT -= dt; if (this.phaseT <= 0) { if (this.buildings.some(b => b.up)) this.nextWave(); else this.gameOver(); } }
    // shots fly to the crosshair spot, then burst
    for (const s of this.shots) { s.x += s.vx * dt; s.y += s.vy * dt; if ((s.vy < 0 && s.y <= s.ty) || Math.hypot(s.tx - s.x, s.ty - s.y) < 4) { s.done = true; this.blasts.push({ x: s.tx, y: s.ty, t: 0 }); SND.noise(0.25, 0.5, 0, 2500); } }
    this.shots = this.shots.filter(s => !s.done);
    for (const b of this.blasts) { b.t += dt; b.r = b.t < 0.5 ? b.t / 0.5 * 20 : Math.max(0, 20 - (b.t - 0.5) / 0.6 * 20); }
    this.blasts = this.blasts.filter(b => b.t < 1.1);
    // hail
    for (const h of this.hail) {
      h.x += h.vx * dt; h.y += h.vy * dt;
      if (h.split && h.y >= h.split) { h.dead = true; for (let i = 0; i < rndi(2, 3); i++) this.spawnHail(h.x, h.y, false); }
      if (!h.dead) for (const b of this.blasts) if (Math.hypot(h.x - b.x, h.y - b.y) < b.r + 1) { h.dead = true; this.addScore(25); this.burst(h.x, h.y, 5); break; }
      if (!h.dead && h.y >= HC.GROUND - 4) { h.dead = true; this.impact(h.x); }
    }
    this.hail = this.hail.filter(h => !h.dead);
    for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 120 * dt; q.l -= dt; }
    this.parts = this.parts.filter(q => q.l > 0);
  },
  impact(x) {
    this.burst(x, HC.GROUND - 4, 14); SND.noise(0.5, 0.9, 0, 1200);
    for (const b of this.buildings) if (b.up && Math.abs(b.x - x) < 11) { b.up = false; this.say(b.kind.toUpperCase() + ' FLATTENED'); }
    for (const c of this.cannons) if (c.up && Math.abs(c.x - x) < 10) { c.up = false; c.ammo = 0; }
    if (!this.buildings.some(b => b.up)) { this.phase = 'tally'; this.phaseT = 1.5; this.tally = null; }
  },
  burst(x, y, n) { for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(20, 70); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, l: rnd(0.3, 0.8) }); } },
  endWave() {
    const ammo = this.cannons.reduce((s, c) => s + (c.up ? c.ammo : 0), 0), standing = this.buildings.filter(b => b.up).length;
    this.tally = { ammo, standing, pts: ammo * 5 * this.wave + standing * 100 * this.wave };
    this.addScore(this.tally.pts); this.phase = 'tally'; this.phaseT = 3;
    SND.seq([NOTE(72), NOTE(76), NOTE(79)], 0.09);
  },
  addScore(n) {
    this.score += n;
    while (this.score >= this.nextBonus) { this.nextBonus += 10000; const b = this.buildings.find(q => !q.up); if (b) { b.up = true; this.say('REBUILT THE ' + b.kind.toUpperCase()); } }
  },
  say(m) { this.msg = m; this.msgT = 1.6; },
  gameOver() { this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('hail', this.score); this.hi = Math.max(this.hi, this.score); SND.seq([NOTE(64), NOTE(60), NOTE(55)], 0.22, 'triangle', 0.5); },
  // ---------- draw ----------
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('THE END', 'The hail took the farm.', [['Score', this.score], ['Waves survived', this.wave - 1]], this.newHi, this.t);
    G.clear(0); header('RUN', 'WAVE ' + this.wave, 'Hail Cannon');
    // storm cloud band
    for (let x = 0; x < W; x++) { const h = 6 + Math.round(3 * Math.sin(x * 0.11 + this.t * 0.6) + 2 * Math.sin(x * 0.27)); for (let y = 22; y < 22 + h; y++) if (((x + y) & 1) === 0 || y < 24) G.px(x, y); }
    // trails and hail
    for (const h of this.hail) { const sx = h.sx !== undefined ? h.sx : h.x0, sy = h.sy !== undefined ? h.sy : h.y0, n = Math.ceil(Math.hypot(h.x - sx, h.y - sy) / 3); for (let i = 0; i < n; i++) G.px(sx + (h.x - sx) * i / n, sy + (h.y - sy) * i / n); G.fill(h.x - 1, h.y - 1, 3, 3, 1); }
    for (const s of this.shots) { G.line(s.x0, s.y0, s.x, s.y); G.px(s.tx - 2, s.ty - 2); G.px(s.tx + 2, s.ty + 2); G.px(s.tx + 2, s.ty - 2); G.px(s.tx - 2, s.ty + 2); }
    for (const b of this.blasts) { const r = Math.round(b.r); if (r < 1) continue; G.circle(b.x, b.y, r); for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy < r * r && ((xx + yy + ((this.t * 20) | 0)) & 1) === 0) G.px(b.x + xx, b.y + yy); }
    for (const q of this.parts) G.px(q.x, q.y);
    // ground, buildings, cannons
    G.fill(0, HC.GROUND, W, 2, 1); for (let x = 0; x < W; x += 3) G.px(x, HC.GROUND + 3);
    for (const b of this.buildings) drawFarmBldg(b);
    for (const c of this.cannons) {
      if (!c.up) { G.line(c.x - 7, HC.GROUND - 1, c.x + 7, HC.GROUND - 4); continue; }
      G.tri(c.x - 9, HC.GROUND, c.x, HC.GROUND - 10, c.x + 9, HC.GROUND, 1); G.fill(c.x - 1, HC.GROUND - 15, 3, 6, 1);
      for (let i = 0; i < c.ammo; i++) G.px(c.x - 9 + (i % 5) * 4, HC.GROUND + 6 + Math.floor(i / 5) * 3);
    }
    // crosshair
    const x = Math.round(this.cx), y = Math.round(this.cy);
    G.hline(x - 6, x - 2, y, 2); G.hline(x + 2, x + 6, y, 2); G.vline(x, y - 6, y - 2, 2); G.vline(x, y + 2, y + 6, 2);
    // footer
    G.fill(0, 302, W, 18, 0); G.hline(0, W - 1, 302);
    G.text('SCORE ' + this.score, 4, 305, 'b'); G.text('HI ' + Math.max(this.hi, this.score), 236, 307, 's', 1, 'right');
    if (this.phase === 'intro') { G.label('WAVE ' + this.wave, 120, 120, 'l', 'center'); G.text('Protect the farm', 120, 150, 'm', 1, 'center'); }
    if (this.phase === 'tally' && this.tally) { G.label('WAVE ' + this.wave + ' OVER', 120, 110, 'b', 'center'); G.textBg('Shells left ' + this.tally.ammo + '   Buildings ' + this.tally.standing, 120, 134, 'm', 'center'); G.textBg('BONUS ' + this.tally.pts, 120, 152, 'b', 'center'); }
    if (this.msgT > 0) G.label(this.msg, 120, 190, 'b', 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('HAIL', 'CANNON', [], this.hi, this.t);
    for (let i = 0; i < 6; i++) drawFarmBldg({ x: 40 + i * 32, kind: ['house', 'bin', 'barn', 'bin', 'shop', 'house'][i], up: true }, y + 26);
    y += 36;
    y = wrapText('A hailstorm is rolling in. Aim the crosshair and fire the cannons to burst the hail before it hits the house, the barn and the bins.', 14, y, 212, 's', 13) + 6;
    [['2 8 4 6, 1 3 7 9', 'aim'], ['RUN or 5', 'fire nearest cannon'], ['A / B / C', 'left / middle / right'], ['PAGE / CLR', 'pause / quit']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};
function drawFarmBldg(b, gy = HC.GROUND) {
  const x = b.x;
  if (!b.up) { for (let i = -8; i < 8; i += 2) G.px(x + i, gy - 1 - (i & 2 ? 1 : 0)); G.hline(x - 8, x + 8, gy - 1); return; }
  if (b.kind === 'house') { G.fill(x - 7, gy - 9, 14, 9, 1); G.tri(x - 9, gy - 8, x, gy - 15, x + 9, gy - 8, 1); G.fill(x - 1, gy - 5, 3, 5, 0); }
  else if (b.kind === 'bin') { G.fill(x - 6, gy - 14, 12, 14, 1); for (let yy = gy - 12; yy < gy; yy += 3) G.hline(x - 5, x + 4, yy, 0); G.tri(x - 7, gy - 14, x, gy - 19, x + 7, gy - 14, 1); }
  else if (b.kind === 'barn') { G.fill(x - 9, gy - 11, 18, 11, 1); G.tri(x - 10, gy - 10, x, gy - 17, x + 10, gy - 10, 1); G.fill(x - 3, gy - 8, 6, 8, 0); G.line(x - 3, gy - 8, x + 2, gy - 1); }
  else { G.fill(x - 9, gy - 9, 18, 9, 1); G.fill(x - 9, gy - 11, 18, 2, 1); G.fill(x - 6, gy - 7, 12, 7, 0); for (let yy = gy - 6; yy < gy; yy += 2) G.hline(x - 5, x + 4, yy); }
}

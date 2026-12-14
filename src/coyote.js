// ===== COYOTE WATCH: night scope over the pasture. Coyotes slip out of the tree line after the hens =====
// Out in the dark all you see is eyeshine. The scope lights up what's under it. Don't shoot the deer, and
// that's Blue, the dog. 2 4 6 8 swing the scope, RUN or 5 fires, 0 reloads.
'use strict';
const CW = { TOP: 22, HZ: 100, BOT: 252, R: 36, COOPX: 104, COOPY: 236 };
const COYOTE = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('coyote') }); },
  stop() { },
  newGame() {
    Object.assign(this, { state: 'play', night: 1, score: 0, hens: 3, got: 0, sx: 104, sy: 150, mag: 5, reload: 0, kick: 0, animals: [], spawnT: 1.5, clock: 0, flash: 0, msg: '', msgT: 0, stars: [] });
    for (let i = 0; i < 40; i++) this.stars.push([rndi(0, 239), rndi(CW.TOP + 2, CW.HZ - 14)]);
    this.trees = []; let h = 10; for (let x = 0; x < 240; x += 2) { h = clamp(h + rnd(-3, 3), 4, 22); this.trees.push(h); }
    this.bufA = new Uint8Array(W * H); this.say('Night 1. Watch the tree line.');
  },
  say(m, t = 2) { this.msg = m; this.msgT = t; },
  nightLen() { return 70 + this.night * 10; },
  spawn() {
    const r = Math.random(), kind = r < 0.72 ? 'coyote' : r < 0.88 ? 'deer' : 'dog';
    const x = kind === 'dog' ? rnd(60, 150) : rnd(10, 200);
    this.animals.push({ kind, x, d: kind === 'dog' ? rnd(0.6, 0.9) : 0.02, vx: 0, sp: (kind === 'coyote' ? rnd(0.045, 0.075) + this.night * 0.008 : 0.03), pause: rnd(0, 1.5), face: 1, alive: true, hit: 0, look: 0 });
  },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.state === 'between') { if (this.t > 1) { this.night++; this.state = 'play'; this.clock = 0; this.animals = []; this.mag = 5; this.say('Night ' + this.night); } return; }
    if (this.paused) return;
    if (k === 'RUN' || k === '5' || k === 'A') this.fire();
    if (k === '0' || k === 'B') this.doReload();
  },
  doReload() { if (this.reload <= 0 && this.mag < 5) { this.reload = 1.4; SND.tone(300, 0.05); } },
  fire() {
    if (this.reload > 0) return;
    if (this.mag <= 0) { SND.tone(150, 0.04); this.say('Empty. 0 reloads', 1); return; }
    this.mag--; this.kick = 0.15; this.flash = 0.06; SND.noise(0.25, 1, 0, 2500);
    let hit = null;
    for (const a of this.animals) if (a.alive) { const b = this.box(a); if (this.sx >= b.x0 && this.sx <= b.x1 && this.sy >= b.y0 && this.sy <= b.y1 && (!hit || a.d > hit.d)) hit = a; }
    if (!hit) { for (const a of this.animals) if (a.alive && a.kind === 'coyote' && Math.hypot(a.x - this.sx, this.sy - this.ay(a)) < 60) a.pause = 0, a.sp *= 1.3; return; }
    if (hit.kind === 'coyote') { hit.alive = false; hit.hit = 1; this.got++; const pts = Math.round(100 + (1 - hit.d) * 200); this.score += pts; this.say('Coyote! +' + pts, 1.2); SND.tone(1200, 0.08); }
    else if (hit.kind === 'deer') { hit.alive = false; hit.run = true; this.score = Math.max(0, this.score - 300); this.say('That was a doe. -300', 1.8); SND.tone(200, 0.3); }
    else { hit.run = true; hit.alive = false; this.score = Math.max(0, this.score - 250); this.say('That\'s Blue! Missed him, thank goodness. -250', 2.2); SND.seq([NOTE(80), NOTE(76)], 0.06); }
    if (this.mag === 0) this.doReload();
  },
  ay(a) { return CW.HZ + 4 + a.d * a.d * (CW.BOT - CW.HZ - 30); },
  sc(a) { return 0.6 + a.d * 2.2; },
  box(a) { const s = this.sc(a), y = this.ay(a), w = (a.kind === 'deer' ? 9 : 7) * s, h = (a.kind === 'deer' ? 12 : 6) * s; return { x0: a.x - w, x1: a.x + w, y0: y - h, y1: y + 1 }; },
  update(dt) {
    KIT.tick(this, dt); dt = Math.min(dt, 0.05);
    if (this.msgT > 0) this.msgT -= dt;
    if (this.state !== 'play' || this.paused) return;
    this.kick -= dt; this.flash -= dt;
    if (this.reload > 0) { this.reload -= dt; if (this.reload <= 0) { this.mag = 5; SND.tone(700, 0.05); } }
    const mx = (IN.isDown('6', '3', '9') ? 1 : 0) - (IN.isDown('4', '1', '7') ? 1 : 0), my = (IN.isDown('8', '7', '9') ? 1 : 0) - (IN.isDown('2', '1', '3') ? 1 : 0);
    this.sx = clamp(this.sx + mx * 140 * dt, 6, 234); this.sy = clamp(this.sy + my * 120 * dt, CW.HZ - 20, CW.BOT - 4);
    this.clock += dt; this.spawnT -= dt;
    if (this.spawnT <= 0 && this.clock < this.nightLen() - 8) { this.spawn(); this.spawnT = rnd(2.2, 4.5) / (1 + this.night * 0.25); }
    for (const a of this.animals) {
      if (a.run) { a.x += a.face * 90 * dt; a.d -= dt * 0.2; continue; }
      if (!a.alive) { a.hit -= dt; continue; }
      a.look -= dt; if (a.look <= 0) a.look = rnd(0.5, 2.5);
      if (a.pause > 0) { a.pause -= dt; continue; }
      if (a.kind === 'coyote') {
        const tx = CW.COOPX + Math.sin(this.t * 0.7 + a.sp * 50) * 50 * (1 - a.d), dx = tx - a.x; a.face = dx >= 0 ? 1 : -1;
        a.x += clamp(dx, -40, 40) * dt * 0.8; a.d += a.sp * dt;
        if (Math.random() < dt * 0.25) a.pause = rnd(0.4, 1.6);
        if (a.d >= 1) { a.alive = false; a.gone = true; this.hens--; this.say('A coyote got a hen!', 2); SND.seq([NOTE(70), NOTE(66), NOTE(62)], 0.1); if (this.hens <= 0) return this.end(); }
      } else if (a.kind === 'deer') { a.x += a.face * 12 * dt; a.d = Math.min(0.55, a.d + 0.01 * dt); if (Math.random() < dt * 0.3) a.face *= -1; if (a.x < -20 || a.x > 260) a.gone = true; }
      else { a.x += a.face * 30 * dt; if (a.x < 30 || a.x > 180) a.face *= -1; }
    }
    this.animals = this.animals.filter(a => !a.gone && a.x > -40 && a.x < 280 && a.d > -0.1 && (a.alive || a.hit > -2 || a.run));
    if (this.clock >= this.nightLen()) { this.score += this.hens * 150; this.state = 'between'; this.t = 0; SND.seq([NOTE(72), NOTE(79), NOTE(84)], 0.12); }
  },
  end() { this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('coyote', this.score); this.hi = Math.max(this.hi, this.score); },
  drawAnimal(a, lit) { // lit: dark silhouette on the scope's light; dark: just the eyeshine
    const s = this.sc(a), x = a.x, y = this.ay(a), f = a.face;
    if (!lit) { if (a.alive && !a.run && a.look > 0.3 && a.d > 0.02) { const ex = x + f * (a.kind === 'deer' ? 7 : 6) * s, ey = y - (a.kind === 'deer' ? 11 : 6) * s; G.px(ex, ey, 0); G.px(ex + 2 + s, ey, 0); if (s > 1.6) { G.px(ex + 1, ey, 0); G.px(ex + 3 + s, ey, 0); } } return; }
    const P = (dx, dy, w, h) => G.fill(x + (f > 0 ? dx : -dx - w) * s, y + dy * s, Math.max(1, w * s), Math.max(1, h * s), 1);
    if (!a.alive && !a.run && a.kind === 'coyote') { P(-6, -2, 12, 2); P(5, -3, 3, 2); return; }
    if (a.kind === 'deer') { P(-6, -8, 12, 4); P(4, -12, 3, 5); P(5, -13, 4, 2); P(-5, -4, 1, 4); P(-3, -4, 1, 4); P(3, -4, 1, 4); P(5, -4, 1, 4); P(-7, -8, 1, 2); return; }
    const leg = ((this.t * 8) | 0) % 2;
    P(-5, -5, 10, 3); P(4, -7, 4, 3); P(7, -6, 2, 1); P(4, -9, 1, 2); P(6, -9, 1, 2);
    P(-4, -2, 1, 2 + leg); P(-2, -2, 1, 3 - leg); P(2, -2, 1, 2 + leg); P(4, -2, 1, 3 - leg);
    if (a.kind === 'dog') { P(-7, -8, 2, 3); P(4, -4, 3, 1); } else P(-9, -5, 4, 2);
  },
  drawScene(lit) {
    const c = lit ? 0 : 1, o = lit ? 1 : 0; // background colour, outline colour
    G.fill(0, CW.TOP, 240, CW.BOT - CW.TOP, c);
    if (!lit) { for (const [x, y] of this.stars) G.px(x, y, 0); G.fillCircle(200, 40, 8, 0); G.fillCircle(204, 38, 7, 1); }
    for (let i = 0; i < this.trees.length; i++) G.vline(i * 2, CW.HZ - this.trees[i], CW.HZ, lit ? 1 : 1), G.vline(i * 2 + 1, CW.HZ - this.trees[i] + 1, CW.HZ, lit ? 1 : 1);
    if (!lit) for (let i = 0; i < this.trees.length; i += 3) G.px(i * 2, CW.HZ - this.trees[i] - 1, 0);
    // fence posts, pasture texture
    for (let x = 0; x < 240; x += 26) G.vline(x, CW.HZ + 20, CW.HZ + 28, lit ? 1 : 0);
    for (let x = 0; x < 240; x += 2) G.px(x, CW.HZ + 22, lit ? 1 : 0);
    if (lit) for (let y = CW.HZ + 30; y < CW.BOT; y += 6) for (let x = (y * 3) % 7; x < 240; x += 9) G.px(x, y, 1);
    // the coop and its hens
    const X = CW.COOPX, Y = CW.COOPY;
    G.fill(X - 18, Y - 14, 36, 14, lit ? 1 : 1); G.tri(X - 21, Y - 13, X, Y - 26, X + 21, Y - 13, lit ? 1 : 1);
    if (!lit) { G.rect(X - 18, Y - 14, 36, 14, 0); G.line(X - 21, Y - 13, X, Y - 26, 0); G.line(X, Y - 26, X + 21, Y - 13, 0); G.fill(X - 4, Y - 9, 6, 5, 0); }
    else G.fill(X - 4, Y - 9, 6, 5, 0);
    const sorted = this.animals.slice().sort((a, b) => a.d - b.d);
    for (const a of sorted) this.drawAnimal(a, lit);
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('THE HENS ARE GONE', 'The coyotes cleaned out the coop on night ' + this.night + '.', [['Score', this.score], ['Coyotes', this.got], ['Nights', this.night]], this.newHi, this.t);
    header('RUN', 'NIGHT ' + this.night, 'Coyote Watch');
    if (this.state === 'between') { G.text('MORNING', 120, 60, 'l', 1, 'center'); G.text('Hens left: ' + this.hens + '   +' + this.hens * 150, 120, 100, 'm', 1, 'center'); G.text('Coyotes so far: ' + this.got, 120, 122, 'm', 1, 'center'); G.text('Score ' + this.score, 120, 150, 'b', 1, 'center'); if (this.t > 1) G.text('Any key for the next night', 120, 200, 's', 1, 'center'); return; }
    // dark view, then the scope's lit circle pasted on top
    this.drawScene(true); this.bufA.set(FB);
    this.drawScene(false);
    const R = CW.R, cx = Math.round(this.sx), cy = Math.round(this.sy + (this.kick > 0 ? -6 : 0));
    for (let y = Math.max(CW.TOP, cy - R); y <= Math.min(CW.BOT - 1, cy + R); y++) { const w = Math.floor(Math.sqrt(R * R - (y - cy) ** 2)), r = y * W; for (let x = Math.max(0, cx - w); x <= Math.min(239, cx + w); x++) FB[r + x] = this.bufA[r + x]; }
    G.circle(cx, cy, R, 1); G.circle(cx, cy, R + 1, 0); G.circle(cx, cy, R + 2, 1);
    G.hline(cx - R, cx - 6, cy); G.hline(cx + 6, cx + R, cy); G.vline(cx, cy - R, cy - 6); G.vline(cx, cy + 6, cy + R); G.px(cx, cy);
    for (let i = 1; i < 4; i++) { G.hline(cx - 2, cx + 2, cy + 6 + i * 6); }
    if (this.flash > 0) G.fillCircle(cx, cy, 8, 2);
    // status
    const y = 256; G.fill(0, y - 4, 240, 68, 0); rule(y - 4);
    for (let i = 0; i < 5; i++) i < this.mag ? (G.fill(6 + i * 9, y + 4, 5, 14, 1), G.fill(7 + i * 9, y + 2, 3, 2, 1)) : G.rect(6 + i * 9, y + 4, 5, 14);
    if (this.reload > 0) G.text('reloading', 54, y + 6, 's');
    G.text('Hens', 120, y + 2, 's'); for (let i = 0; i < 3; i++) { const hx = 150 + i * 14; i < this.hens ? (G.fillCircle(hx, y + 12, 4, 1), G.fill(hx + 3, y + 6, 3, 3, 1)) : G.circle(hx, y + 12, 4); }
    G.text('Score ' + this.score, 6, y + 26, 'b'); G.text('Coyotes ' + this.got, 234, y + 26, 's', 1, 'right');
    KIT.segbar(6, y + 46, 24, 1 - this.clock / this.nightLen(), 8); G.text('dawn', 234, y + 44, 's', 1, 'right');
    if (this.msgT > 0) G.textBg(this.msg, 120, 28, 's', 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('COYOTE', 'WATCH', [], this.hi, this.t);
    y = wrapText('Coyotes are after the hens. Out in the dark you only see their eyes; the scope lights up what\'s under it. Leave the deer alone, and don\'t shoot Blue.', 12, y, 216, 'm', 15) + 6;
    [['2 4 6 8', 'swing the scope'], ['RUN or 5', 'fire'], ['0', 'reload (5 rounds)'], ['Lose 3 hens', 'game over']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

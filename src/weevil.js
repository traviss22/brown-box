// ===== WEEVIL WARS — Galaga-style, the guidance-page tractor vs. the boll weevils =====
'use strict';
// --- spline paths ---
function buildPath(pts) {
  const P = [pts[0], ...pts, pts[pts.length - 1]], xs = [], ys = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    for (let s = 0; s < 12; s++) {
      const t = s / 12, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      xs.push(f(p0[0], p1[0], p2[0], p3[0])); ys.push(f(p0[1], p1[1], p2[1], p3[1]));
    }
  }
  const L = pts[pts.length - 1]; xs.push(L[0]); ys.push(L[1]);
  const ds = [0];
  for (let i = 1; i < xs.length; i++) ds.push(ds[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
  return { xs, ys, ds, len: ds[ds.length - 1] };
}
function pathAt(p, d, hint = 0) {
  if (d >= p.len) return [p.xs[p.xs.length - 1], p.ys[p.ys.length - 1], p.xs.length - 1];
  let i = Math.max(1, hint); while (i < p.ds.length - 1 && p.ds[i] < d) i++;
  while (i > 1 && p.ds[i - 1] > d) i--;
  const t = (d - p.ds[i - 1]) / Math.max(0.0001, p.ds[i] - p.ds[i - 1]);
  return [lerp(p.xs[i - 1], p.xs[i], t), lerp(p.ys[i - 1], p.ys[i], t), i];
}
const mirror = (pts) => pts.map(([x, y]) => [240 - x, y]);
const PATHS = {
  TOP_R: [[136, -14], [146, 40], [176, 110], [204, 168], [190, 214], [154, 226], [126, 202], [128, 162], [148, 132]],
  BOT_L: [[-14, 262], [34, 240], [84, 206], [112, 162], [106, 122], [82, 102], [56, 114], [54, 144], [78, 162], [104, 150]],
  CH_A: [[-14, 64], [60, 92], [122, 160], [178, 220], [200, 262], [160, 286], [118, 254], [128, 202], [180, 152], [256, 122]],
  CH_B: [[120, -14], [122, 70], [94, 140], [58, 184], [86, 228], [152, 230], [184, 188], [150, 148], [124, 80], [120, -24]],
  CH_C: [[-14, 286], [60, 244], [122, 202], [170, 200], [202, 168], [170, 128], [120, 140], [100, 190], [140, 232], [256, 262]],
};
PATHS.TOP_L = mirror(PATHS.TOP_R); PATHS.BOT_R = mirror(PATHS.BOT_L);
PATHS.CH_A2 = mirror(PATHS.CH_A); PATHS.CH_C2 = mirror(PATHS.CH_C);
const BUILT = {}; for (const k in PATHS) BUILT[k] = buildPath(PATHS[k]);

const COLW = 19, FORM_Y = 44, ROWH = 15;
const ESPR = { bee: ['weevilA', 'weevilB'], bfly: ['bugA', 'bugB'], boss: ['bossA', 'bossB'] };
const PTS = { bee: [50, 100], bfly: [80, 160], boss: [150, 400] };

const WEEVIL = {
  state: 'title', t: 0,
  start() { this.state = 'title'; this.t = 0; this.hi = STORE.get('hi.weevil', 0); this.initStars(); this.quitArm = 0; this.paused = false; },
  initStars() { this.stars = Array.from({ length: 36 }, () => ({ x: rndi(0, 239), y: rnd(14, 306), v: rnd(14, 46), p: rnd(0, 6) })); },
  newGame() {
    Object.assign(this, { score: 0, lives: 2, stage: 0, shotsFired: 0, hits: 0, nextExtra: 20000, extraStep: 50000 });
    this.player = { x: 120, y: 292, state: 'alive', dual: false, t: 0, inv: 0 };
    this.shots = []; this.bullets = []; this.parts = []; this.pops = []; this.enemies = []; this.rescue = null;
    this.state = 'play'; this.nextStage();
    SND.seq([NOTE(64), NOTE(67), NOTE(72), 0, NOTE(71), NOTE(67), NOTE(64), 0, NOTE(66), NOTE(69), NOTE(74), 0, NOTE(72), NOTE(76)], 0.11, 'square', 0.5);
  },
  nextStage() {
    this.stage++; this.enemies = []; this.bullets = []; this.waves = []; this.waveIx = 0; this.waveT = 0;
    this.phase = 'intro'; this.phaseT = 2.4; this.formT = 0; this.sway = 1; this.breathe = 0; this.diveT = 2.5; this.beamBoss = null;
    this.challenge = this.stage % 4 === 3; this.chHits = 0; this.chTotal = 0;
    if (this.challenge) this.buildChallenge(); else this.buildWaves();
    if (this.stage > 1) SND.seq([NOTE(72), NOTE(76), NOTE(79)], 0.09, 'square', 0.4);
  },
  // ---- formation / waves ----
  buildWaves() {
    const W = (type, row, col, path) => ({ type, row, col, path });
    const w1 = [], w2 = [], w3 = [], w4 = [], w5 = [];
    [3, 4, 5, 6].forEach(c => { w1.push(W('bfly', 1, c, 'TOP_R')); w1.push(W('bee', 3, c, 'TOP_L')); });
    [3, 4, 5, 6].forEach((c, i) => { w2.push(W('boss', 0, c, 'BOT_L')); w2.push(W('bfly', 1, [1, 2, 7, 8][i], 'BOT_L')); });
    [1, 2, 3, 4, 5, 6, 7, 8].forEach(c => w3.push(W('bfly', 2, c, 'BOT_R')));
    [0, 1, 2, 7, 8, 9].forEach(c => w4.push(W('bee', 3, c, 'TOP_L'))); [4, 5].forEach(c => w4.push(W('bee', 4, c, 'TOP_L')));
    [0, 1, 2, 3, 6, 7, 8, 9].forEach(c => w5.push(W('bee', 4, c, 'TOP_R')));
    this.waves = [w1, w2, w3, w4, w5];
  },
  buildChallenge() {
    const order = [['CH_A', 'CH_A2'], ['CH_B'], ['CH_C'], ['CH_C2'], ['CH_A2', 'CH_A']];
    const types = ['bee', 'bfly', 'boss', 'bfly', 'bee'];
    this.waves = order.map((paths, i) => Array.from({ length: 8 }, (_, j) => ({ type: types[i], path: paths[j % paths.length], row: -1, col: -1, ch: true })));
    this.chTotal = 40;
  },
  slotPos(row, col) {
    const sx = Math.sin(this.formT * 1.1) * 14 * this.sway;
    const b = 1 + 0.09 * this.breathe * (0.5 + 0.5 * Math.sin(this.formT * 1.7));
    return [120 + (col - 4.5) * COLW * b + sx, FORM_Y + row * ROWH * (1 + (b - 1) * 0.8)];
  },
  spawnWave(w) {
    w.forEach((s, i) => {
      const e = { type: s.type, row: s.row, col: s.col, ch: !!s.ch, hp: s.type === 'boss' ? 2 : 1, state: 'wait', delay: i * (s.ch ? 0.16 : 0.13), path: BUILT[s.path], pd: 0, pi: 0, x: -50, y: -50, vx: 0, vy: 0, captive: false, shootT: rnd(0.4, 2), speed: 128 + this.stage * 3, wave: this.waveIx };
      if (!s.ch && i % 2 === 1 && w.some(o => o.path !== s.path)) e.delay = (i - 1) * 0.13; // two streams fly side by side
      this.enemies.push(e);
    });
    this.waveIx++;
  },
  // ---- dives ----
  launchDive(e, escortOf) {
    const p = this.player, dir = e.x < 120 ? -1 : 1, px = p.state === 'alive' ? p.x : 120, tx = clamp(px + rnd(-30, 30), 20, 220);
    let pts;
    if (escortOf) { e.fired = 0; e.state = 'dive'; e.path = escortOf.path; e.pd = 0; e.pi = 0; e.offX = e.x - escortOf.x; e.offY = e.y - escortOf.y; e.follow = escortOf; return; }
    if (e.type === 'bfly') pts = [[e.x, e.y], [e.x + dir * 18, e.y - 14], [e.x + dir * 30, e.y + 6], [lerp(e.x, tx, 0.5), 160], [tx, 236], [tx - dir * 34, 262], [tx - dir * 52, 230], [tx - dir * 30, 190], [lerp(tx, e.x, 0.6), 130]];
    else pts = [[e.x, e.y], [e.x + dir * 18, e.y - 14], [e.x + dir * 32, e.y + 8], [lerp(e.x, tx, 0.4) + dir * 12, 140], [tx, 220], [tx - dir * 16, 280], [tx - dir * 24, 340]];
    e.path = buildPath(pts); e.pd = 0; e.pi = 0; e.state = 'dive'; e.follow = null; e.fired = 0;
    if (Math.random() < 0.5) SND.tone(1400, 0.5, 'triangle', 0, 0.25, 500);
  },
  launchBeam(e) {
    const p = this.player, tx = clamp(p.x + rnd(-24, 24), 30, 210);
    e.path = buildPath([[e.x, e.y], [e.x + (e.x < 120 ? -16 : 16), e.y - 12], [lerp(e.x, tx, 0.5), 110], [tx, 176]]);
    e.pd = 0; e.pi = 0; e.state = 'dive'; e.beamDive = true; this.beamBoss = e; e.escorts = 0; e.escortKills = 0;
  },
  returnToForm(e, fromTop) {
    if (fromTop) { e.x = clamp(e.x, 10, 230); e.y = -16; }
    e.state = 'toForm'; e.beamDive = false; e.follow = null; e.escorts = 0; e.escortKills = 0;
  },
  pickDiver() {
    const inForm = this.enemies.filter(e => e.state === 'form');
    if (!inForm.length) return;
    const p = this.player; if (p.state !== 'alive') return;
    const divers = this.enemies.filter(e => e.state === 'dive' || e.state === 'beam').length;
    const maxDivers = Math.min(7, 2 + Math.floor(this.stage / 2)) + (inForm.length < 8 ? 2 : 0);
    if (divers >= maxDivers) return;
    // prefer flank columns, like the arcade
    inForm.sort((a, b) => Math.abs(b.col - 4.5) - Math.abs(a.col - 4.5));
    const e = Math.random() < 0.6 ? inForm[Math.floor(Math.random() * Math.min(6, inForm.length))] : pick(inForm);
    if (e.type === 'boss') {
      const captiveExists = this.enemies.some(o => o.captive);
      if (!e.captive && !captiveExists && !this.beamBoss && !p.dual && Math.random() < 0.55) { this.launchBeam(e); return; }
      this.launchDive(e);
      const esc = this.enemies.filter(o => o.state === 'form' && o.type === 'bfly' && o.row === 1 && Math.abs(o.col - e.col) <= 1).slice(0, 2);
      esc.forEach(o => this.launchDive(o, e)); e.escorts = esc.length; e.escortKills = 0;
    } else this.launchDive(e);
  },
  // ---- helpers ----
  boom(x, y, n = 12, big = false) {
    for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(30, big ? 110 : 80); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: rnd(0.3, big ? 1.1 : 0.6), s: big && Math.random() < 0.4 ? 2 : 1 }); }
  },
  addScore(n) {
    this.score += n;
    if (this.score >= this.nextExtra) { this.lives++; this.nextExtra += this.extraStep; this.extraStep = 70000; SND.seq([NOTE(84), NOTE(88), NOTE(91), NOTE(96)], 0.07); this.pops.push({ x: 120, y: 160, txt: 'EXTRA TRACTOR', t: 1.5 }); }
    if (this.score > this.hi) this.hi = this.score;
  },
  sprOf(e) { const f = (Math.floor(this.t * 3) + e.col) % 2; let n = ESPR[e.type][f]; if (e.type === 'boss' && e.hp === 1) n += '2'; return SPRITES[n]; },
  // ---- input ----
  key(k, down) {
    if (k === 'BRT' && down) { SHELL.settings.backlight = (SHELL.settings.backlight + 1) % 4; SHELL.applySettings(); SHELL.saveSettings(); return; }
    if (!down) return;
    if (k === 'CLR') {
      if (this.state !== 'play' || this.quitArm > 0) { this.saveHi(); SHELL.exitApp(); return; }
      this.quitArm = 2; return;
    }
    if (this.state === 'title') { if (k === '5' || k === 'A' || k === 'RUN' || k === '2') this.newGame(); return; }
    if (this.state === 'results') { if (this.t > 1.5) { this.state = 'title'; this.t = 0; } return; }
    if (k === 'PAGE') { this.paused = !this.paused; return; }
    if (this.paused) return;
    if (k === '5' || k === 'A' || k === '2' || k === 'RUN') { this.fire(); this.fireHold = 0; }
  },
  fire() {
    const p = this.player; if (p.state !== 'alive' || this.phase === 'intro' && this.phaseT > 2) return;
    const max = p.dual ? 4 : 2; if (this.shots.length >= max) return;
    const xs = p.dual ? [p.x - 8, p.x + 8] : [p.x];
    xs.forEach(x => this.shots.push({ x, y: p.y - 9 }));
    this.shotsFired += xs.length; SND.tone(1300, 0.07, 'square', 0, 0.35, 500);
  },
  stop() { this.saveHi(); },
  saveHi() { if (this.hi > STORE.get('hi.weevil', 0)) STORE.set('hi.weevil', this.hi); },
  // ---- update ----
  update(dt) {
    this.t += dt; if (this.quitArm > 0) this.quitArm -= dt;
    for (const s of this.stars) { s.y += s.v * dt; if (s.y > 306) { s.y = 14; s.x = rndi(0, 239); } }
    if (this.state !== 'play' || this.paused) return;
    const p = this.player;
    this.formT += dt;
    // player movement
    if (p.state === 'alive') {
      const mv = (IN.isDown('6') ? 1 : 0) - (IN.isDown('4') ? 1 : 0), half = p.dual ? 15 : 7;
      p.x = clamp(p.x + mv * 118 * dt, 4 + half, 236 - half);
      if (IN.isDown('5', 'A', '2', 'RUN')) { this.fireHold = (this.fireHold || 0) + dt; if (this.fireHold > 0.28) { this.fireHold = 0; this.fire(); } }
      if (p.inv > 0) p.inv -= dt;
    }
    // phases
    if (this.phase === 'intro') { this.phaseT -= dt; if (this.phaseT <= 0) { this.phase = 'waves'; this.waveT = 0; } }
    if (this.phase === 'waves') {
      this.waveT -= dt;
      const prev = this.enemies.filter(e => e.wave === this.waveIx - 1);
      const prevDone = prev.every(e => e.state !== 'wait' && e.state !== 'enter');
      if (this.waveIx < this.waves.length && this.waveT <= 0 && (this.waveIx === 0 || prevDone || this.challenge)) {
        this.spawnWave(this.waves[this.waveIx]); this.waveT = this.challenge ? 3.2 : 0.6;
      }
      if (this.waveIx >= this.waves.length && this.enemies.every(e => e.state !== 'wait' && e.state !== 'enter')) this.phase = this.challenge ? 'chwait' : 'attack';
    }
    if (this.phase === 'attack') {
      this.sway = Math.max(0, this.sway - dt * 0.6); this.breathe = Math.min(1, this.breathe + dt * 0.6);
      this.diveT -= dt;
      const left = this.enemies.length;
      if (this.diveT <= 0) { this.pickDiver(); this.diveT = Math.max(0.45, (left < 8 ? 0.9 : 2.3) - this.stage * 0.12) * rnd(0.7, 1.3); }
    }
    if (this.challenge && (this.phase === 'chwait' || this.phase === 'waves') && this.waveIx >= this.waves.length && this.enemies.length === 0) {
      this.phase = 'chresult'; this.phaseT = 3.5;
      const bonus = this.chHits === 40 ? 10000 : this.chHits * 100; this.addScore(bonus); this.chBonus = bonus;
      SND.seq(this.chHits === 40 ? [NOTE(72), NOTE(76), NOTE(79), NOTE(84), NOTE(79), NOTE(84)] : [NOTE(67), NOTE(72), NOTE(76)], 0.1);
    }
    if (this.phase === 'chresult') { this.phaseT -= dt; if (this.phaseT <= 0) this.nextStage(); }
    else if (this.phase !== 'intro' && this.phase !== 'clear' && !this.challenge && this.waveIx >= this.waves.length && this.enemies.length === 0 && !this.rescue && p.state !== 'captured') { this.phase = 'clear'; this.phaseT = 1.4; }
    if (this.phase === 'clear') { this.phaseT -= dt; if (this.phaseT <= 0) this.nextStage(); }

    this.updateEnemies(dt);
    // shots
    for (const s of this.shots) s.y -= 300 * dt;
    this.shots = this.shots.filter(s => s.y > 10 && !s.dead);
    // enemy bullets
    for (const b of this.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
    this.bullets = this.bullets.filter(b => b.y < 312 && !b.dead);
    this.collide();
    this.updatePlayer(dt);
    // fx
    for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.96; q.vy *= 0.96; q.l -= dt; }
    this.parts = this.parts.filter(q => q.l > 0);
    for (const q of this.pops) q.t -= dt; this.pops = this.pops.filter(q => q.t > 0);
  },
  updateEnemies(dt) {
    const p = this.player;
    for (const e of this.enemies) {
      const ox = e.x, oy = e.y;
      if (e.state === 'wait') { e.delay -= dt; if (e.delay <= 0) e.state = 'enter'; else continue; }
      if (e.state === 'enter') {
        e.pd += e.speed * dt; [e.x, e.y, e.pi] = pathAt(e.path, e.pd, e.pi);
        if (!e.ch && this.stage > 1 && p.state === 'alive' && e.y > 60 && e.y < 200) { e.shootT -= dt; if (e.shootT <= 0) { this.enemyFire(e); e.shootT = 99; } }
        if (e.pd >= e.path.len) { if (e.ch) { e.gone = true; } else e.state = 'toForm'; }
      } else if (e.state === 'toForm') {
        const [tx, ty] = this.slotPos(e.row, e.col), dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy), sp = 150 * dt;
        if (d <= sp + 0.5) { e.x = tx; e.y = ty; e.state = 'form'; } else { e.x += dx / d * sp; e.y += dy / d * sp; }
      } else if (e.state === 'form') {
        [e.x, e.y] = this.slotPos(e.row, e.col);
      } else if (e.state === 'dive') {
        if (e.follow) { // escort follows its boss
          const b = e.follow;
          if (!this.enemies.includes(b) || b.state !== 'dive') { e.follow = null; e.path = buildPath([[e.x, e.y], [e.x, e.y + 40], [e.x + rnd(-40, 40), 340]]); e.pd = 0; e.pi = 0; }
          else { e.x = b.x + e.offX; e.y = b.y + e.offY; }
        }
        if (!e.follow) {
          e.pd += (e.speed + 20) * dt; [e.x, e.y, e.pi] = pathAt(e.path, e.pd, e.pi);
          if (e.pd >= e.path.len) {
            if (e.beamDive) { e.state = 'beam'; e.beamT = 0; SND.tone(300, 0.3, 'sawtooth', 0, 0.2, 900); }
            else this.returnToForm(e, e.y > 300);
          }
        }
        if (p.state === 'alive' && e.y > 110 && e.y < 230 && !e.beamDive) { e.shootT -= dt; if (e.shootT <= 0 && (e.fired || 0) < 2) { this.enemyFire(e); e.fired = (e.fired || 0) + 1; e.shootT = rnd(0.35, 0.9) / (1 + this.stage * 0.08); } }
        if (e.y > 330) this.returnToForm(e, true);
      } else if (e.state === 'beam') {
        e.beamT += dt;
        if (Math.floor(e.beamT * 8) !== Math.floor((e.beamT - dt) * 8) && e.beamT < 4) SND.tone(e.beamT % 0.25 < 0.125 ? 420 : 520, 0.1, 'triangle', 0, 0.25);
        const bw = this.beamWidth(e);
        if (p.state === 'alive' && bw > 18 && e.beamT > 0.8 && e.beamT < 3.2 && Math.abs(p.x - e.x) < bw && !p.dual) this.capture(e);
        if (e.beamT > 4 && (p.state !== 'captured' || p.capBy !== e)) {
          e.beamDive = false; if (this.beamBoss === e) this.beamBoss = null;
          e.path = buildPath([[e.x, e.y], [e.x, e.y - 40], [e.x + (e.x < 120 ? 30 : -30), 80]]); e.pd = 0; e.pi = 0; e.state = 'dive';
        }
      }
      e.vy = (e.y - oy) / Math.max(dt, 0.001); e.vx = (e.x - ox) / Math.max(dt, 0.001);
    }
    const before = this.enemies.length;
    this.enemies = this.enemies.filter(e => !e.dead && !e.gone);
    if (this.challenge && before !== this.enemies.length) { /* counted on hit */ }
  },
  beamWidth(e) { // half width of the tractor beam at the player row
    const t = e.beamT; if (t < 0.8) return 0; if (t < 1.6) return (t - 0.8) / 0.8 * 22; if (t < 3.2) return 22; if (t < 4) return (4 - t) / 0.8 * 22; return 0;
  },
  enemyFire(e) {
    const p = this.player; if (p.state !== 'alive') return;
    const sp = 150 + this.stage * 4, ty = Math.max(30, p.y - e.y), tt = ty / sp;
    this.bullets.push({ x: e.x, y: e.y + 6, vx: clamp((p.x - e.x) / tt, -55, 55), vy: sp });
  },
  capture(boss) {
    const p = this.player; p.state = 'captured'; p.capBy = boss; p.t = 0;
    this.shots = []; SND.seq([NOTE(76), NOTE(74), NOTE(72), NOTE(71), NOTE(69), NOTE(67), NOTE(65), NOTE(64)], 0.16, 'triangle', 0.5);
  },
  // ---- collisions ----
  collide() {
    const p = this.player;
    for (const s of this.shots) {
      for (const e of this.enemies) {
        if (e.state === 'wait' || e.dead) continue;
        const sp = this.sprOf(e), hw = sp.w / 2 + 1, hh = sp.h / 2 + 1;
        // the captive tractor riding on a boss can be shot too
        if (e.captive && Math.abs(s.x - e.x) < 8 && Math.abs(s.y - (e.y - 14)) < 7) {
          s.dead = true; e.captive = false; this.boom(e.x, e.y - 14, 14); SND.noise(0.3, 0.6); this.hits++; this.pops.push({ x: e.x, y: e.y - 20, txt: 'LOST', t: 1 }); break;
        }
        if (Math.abs(s.x - e.x) < hw && Math.abs(s.y - e.y) < hh) {
          s.dead = true; this.hits++; e.hp--;
          if (e.hp > 0) { SND.tone(700, 0.08, 'square', 0, 0.5, 300); break; }
          this.kill(e); break;
        }
      }
    }
    if (p.state !== 'alive' || p.inv > 0) return;
    const bodies = p.dual ? [p.x - 8, p.x + 8] : [p.x];
    for (const b of this.bullets) {
      bodies.forEach((bx, i) => { if (!b.dead && p.state === 'alive' && p.inv <= 0 && Math.abs(b.x - bx) < 6 && Math.abs(b.y - p.y) < 7) { b.dead = true; this.hitPlayer(i); } });
    }
    for (const e of this.enemies) {
      if (e.state === 'form' || e.state === 'wait' || e.dead) continue;
      const sp = this.sprOf(e);
      bodies.forEach((bx, i) => { if (p.state === 'alive' && p.inv <= 0 && !e.dead && Math.abs(e.x - bx) < sp.w / 2 + 5 && Math.abs(e.y - p.y) < sp.h / 2 + 5) { this.kill(e, true); this.hitPlayer(i); } });
    }
  },
  kill(e, rammed) {
    e.dead = true;
    let pts = PTS[e.type][e.state === 'form' ? 0 : 1];
    if (e.ch) { pts = 100; this.chHits++; }
    if (e.type === 'boss' && e.state !== 'form' && !e.ch) {
      if (e.escorts) pts = e.escortKills >= 2 ? 1600 : e.escortKills === 1 ? 800 : 400;
      this.pops.push({ x: e.x, y: e.y, txt: String(pts), t: 1.2 });
    }
    if (e.follow && e.follow.escorts) e.follow.escortKills++;
    this.addScore(pts);
    this.boom(e.x, e.y, e.type === 'boss' ? 18 : 12);
    SND.noise(0.18, 0.5, 0, 3500); SND.tone(e.type === 'boss' ? 220 : 330, 0.12, 'square', 0, 0.3, 80);
    if (this.beamBoss === e) this.beamBoss = null;
    const p = this.player;
    if (p.state === 'captured' && p.capBy === e) { // shot the boss while it was pulling the tractor up: tractor drops back down free
      p.state = 'alive'; p.y = 292; p.inv = 1; this.lives = this.lives; // no life lost
      this.pops.push({ x: 120, y: 170, txt: 'SAVED!', t: 1.2 });
    }
    if (e.captive) {
      if (e.state !== 'form' && p.state === 'alive' && !p.dual) {
        this.rescue = { x: e.x, y: e.y - 14, t: 0 }; this.pops.push({ x: 120, y: 150, txt: 'TRACTOR RESCUED', t: 2 });
        SND.seq([NOTE(72), NOTE(74), NOTE(76), NOTE(77), NOTE(79), NOTE(81), NOTE(83), NOTE(84)], 0.08, 'square', 0.5);
      } else { this.boom(e.x, e.y - 14, 10); this.pops.push({ x: e.x, y: e.y - 22, txt: 'GONE', t: 1 }); }
    }
  },
  hitPlayer(i) {
    const p = this.player;
    if (p.dual) { // lose one half of the dual tractor
      const bx = i === 0 ? p.x - 8 : p.x + 8; this.boom(bx, p.y, 22, true); SND.noise(0.6, 0.9, 0, 1200);
      p.dual = false; p.x = i === 0 ? p.x + 8 : p.x - 8; p.inv = 0.6; return;
    }
    this.boom(p.x, p.y, 30, true); SND.noise(0.9, 1, 0, 1000); SND.tone(200, 0.6, 'sawtooth', 0, 0.3, 40);
    p.state = 'dead'; p.t = 0; this.shots = [];
  },
  updatePlayer(dt) {
    const p = this.player; p.t += dt;
    if (p.state === 'captured') {
      const b = p.capBy;
      if (!this.enemies.includes(b)) { p.state = 'alive'; p.y = 292; return; }
      const ty = b.y + 14; p.x = lerp(p.x, b.x, Math.min(1, dt * 2.2)); p.y -= 46 * dt;
      if (p.y <= ty) {
        b.captive = true; this.beamBoss = null; b.beamT = 4.1; b.beamDive = false;
        b.path = buildPath([[b.x, b.y], [b.x, b.y - 40], [b.x + (b.x < 120 ? 30 : -30), 80]]); b.pd = 0; b.pi = 0; b.state = 'dive';
        this.pops.push({ x: 120, y: 160, txt: 'TRACTOR CAPTURED', t: 2.2 });
        p.state = 'dead'; p.t = 0; p.noBoom = true;
      }
    }
    if (p.state === 'dead') {
      const busy = this.enemies.some(e => e.state === 'dive' || e.state === 'beam' || e.state === 'enter');
      if (p.t > 2.2 && (!busy || p.t > 5)) {
        if (this.lives <= 0) { this.gameOver(); return; }
        this.lives--; p.state = 'alive'; p.x = 120; p.y = 292; p.inv = 1.2; p.dual = false; p.noBoom = false;
        this.pops.push({ x: 120, y: 170, txt: 'READY', t: 1.4 });
      }
    }
    if (this.rescue) { // rescued tractor drops down and docks beside the player
      const r = this.rescue; r.t += dt;
      const tx = clamp(p.x + 16, 22, 232);
      r.x = lerp(r.x, tx, Math.min(1, dt * 2)); r.y = Math.min(p.y, r.y + 70 * dt);
      if (p.state !== 'alive') { this.rescue = null; return; }
      if (r.y >= p.y - 0.5 && Math.abs(r.x - tx) < 3) { p.dual = true; p.x = clamp(p.x + 8, 19, 221); this.rescue = null; SND.tone(1600, 0.2, 'square', 0, 0.4, 2400); }
    }
  },
  gameOver() { this.state = 'results'; this.t = 0; this.saveHi(); SND.seq([NOTE(67), NOTE(64), NOTE(60), NOTE(55)], 0.22, 'triangle', 0.5); },
  // ---- draw ----
  draw() {
    G.clear(0);
    for (const s of this.stars) if (((this.t * 2 + s.p) | 0) % 4 !== 0) G.px(s.x, s.y, 1);
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'results') return this.drawResults();
    const p = this.player;
    // enemies + beams
    for (const e of this.enemies) {
      if (e.state === 'wait') continue;
      if (e.state === 'beam') this.drawBeam(e);
      const sp = this.sprOf(e), flip = e.vy < -25 && e.state !== 'form';
      G.spriteHalo(sp, e.x - sp.w / 2, e.y - sp.h / 2, false, flip);
      if (e.captive) G.spriteHalo(SPRITES.tractor, e.x - 7, e.y - 14 - 6, false, true);
    }
    for (const s of this.shots) { G.fill(s.x - 1, s.y - 3, 2, 6, 1); }
    for (const b of this.bullets) { G.fill(b.x - 1, b.y - 2, 2, 4, 1); G.px(b.x - 1, b.y + 2); }
    for (const q of this.parts) { if (q.s === 2) G.fill(q.x, q.y, 2, 2, 1); else G.px(q.x, q.y, 1); }
    // player
    const blink = p.inv > 0 && ((this.t * 12) | 0) % 2;
    if (p.state === 'alive' && !blink) {
      if (p.dual) { G.sprite(SPRITES.tractor, p.x - 8 - 7, p.y - 6); G.sprite(SPRITES.tractor, p.x + 8 - 7, p.y - 6); }
      else G.sprite(SPRITES.tractor, p.x - 7, p.y - 6);
    }
    if (p.state === 'captured') G.sprite(SPRITES.tractor, p.x - 7, p.y - 6, 1, false, ((this.t * 6) | 0) % 2 === 0);
    if (this.rescue) G.sprite(SPRITES.tractor, this.rescue.x - 7, this.rescue.y - 6, 1, false, ((this.t * 8) | 0) % 2 === 0 && this.rescue.y < 250);
    for (const q of this.pops) G.text(q.txt, q.x, q.y - 6, q.txt.length > 6 ? 'b' : 's', 1, 'center');
    // HUD
    G.fill(0, 0, W, 12, 0);
    if (((this.t * 2) | 0) % 2 === 0) G.text('1UP', 4, 0, 's');
    G.text(String(this.score), 64, 0, 'b', 1, 'right');
    G.text('HIGH', 108, 0, 's'); G.text(String(this.hi), 190, 0, 'b', 1, 'right');
    G.fill(0, 307, W, 13, 0); G.hline(0, W - 1, 306);
    for (let i = 0; i < Math.min(this.lives, 7); i++) G.sprite(SPRITES.life, 3 + i * 10, 310);
    const st = this.stage; let fx = 236;
    for (let i = 0; i < Math.min(st, 12); i++) { G.sprite(SPRITES.flag, fx - 5, 310); fx -= 7; }
    if (this.phase === 'intro') {
      G.text(this.challenge ? 'CHALLENGING STAGE' : 'STAGE ' + this.stage, 120, 150, 'b', 1, 'center');
      if (this.stage === 1 && this.phaseT > 1.2) G.text('PLAYER 1', 120, 132, 'b', 1, 'center');
    }
    if (this.phase === 'chresult') {
      G.text('NUMBER OF HITS', 120, 140, 'b', 1, 'center'); G.text(String(this.chHits), 120, 158, 'b', 1, 'center');
      G.text(this.chHits === 40 ? 'PERFECT !!  ' + this.chBonus : 'BONUS  ' + this.chBonus, 120, 180, 'b', 1, 'center');
    }
    if (this.paused) { G.fill(70, 140, 100, 30, 0); G.rect(70, 140, 100, 30); G.text('PAUSED', 120, 148, 'b', 1, 'center'); }
    if (this.quitArm > 0) { G.fill(36, 196, 168, 22, 0); G.rect(36, 196, 168, 22); G.text('CLR again to quit', 120, 200, 'm', 1, 'center'); }
  },
  drawBeam(e) {
    const bw = this.beamWidth(e); if (bw <= 0) return;
    const y0 = e.y + 7, y1 = 302, ph = (this.t * 30) | 0;
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / (y1 - y0), hw = Math.max(2, bw * (0.25 + 0.75 * t));
      const band = ((y + ph) >> 2) % 3;
      if (band === 0) G.hline(e.x - hw, e.x + hw, y, 1);
      else if (band === 1) { G.px(e.x - hw, y); G.px(e.x + hw, y); if (y % 2 === 0) for (let x = Math.ceil(e.x - hw); x < e.x + hw; x += 4) G.px(x + (y & 2), y); }
      else { G.px(e.x - hw, y); G.px(e.x + hw, y); }
    }
  },
  drawTitle() {
    const t = this.t;
    G.text('WEEVIL', 120, 26, 'l', 1, 'center'); G.text('WARS', 120, 48, 'l', 1, 'center');
    G.hline(40, 200, 74); G.hline(40, 200, 76);
    G.sprite(SPRITES.tractorBig, 120 - SPRITES.tractorBig.w / 2, 84);
    G.text('- SCORE TABLE -', 120, 132, 'b', 1, 'center');
    const rows = [['bossA', 'BOSS WEEVIL', '150 / 400+'], ['bugA', 'PLANT BUG', '80 / 160'], ['weevilA', 'BOLL WEEVIL', '50 / 100']];
    rows.forEach(([s, n, v], i) => { const y = 152 + i * 24, sp = SPRITES[s]; G.sprite(sp, 30 - sp.w / 2, y); G.text(n, 48, y + 1, 'm'); G.text(v, 228, y + 1, 's', 1, 'right'); });
    G.text('formation / diving', 228, 224, 's', 1, 'right');
    G.text('Shoot a boss that has your', 120, 240, 's', 1, 'center'); G.text('tractor to get a DUAL TRACTOR', 120, 252, 's', 1, 'center');
    if (((t * 2) | 0) % 2 === 0) G.text('PRESS 5 TO START', 120, 272, 'b', 1, 'center');
    G.text('HIGH SCORE  ' + this.hi, 120, 292, 's', 1, 'center');
    G.text('4/6 move  RUN fire  PAGE pause  CLR exit', 120, 306, 's', 1, 'center');
  },
  drawResults() {
    G.text('GAME OVER', 120, 60, 'l', 1, 'center');
    G.text('- RESULTS -', 120, 104, 'b', 1, 'center');
    const ratio = this.shotsFired ? (this.hits / this.shotsFired * 100) : 0;
    [['SCORE', this.score], ['STAGE', this.stage], ['SHOTS FIRED', this.shotsFired], ['NUMBER OF HITS', this.hits], ['HIT-MISS RATIO', fmt(ratio) + ' %']].forEach(([k, v], i) => { G.text(k, 24, 132 + i * 20, 'm'); G.text(String(v), 216, 132 + i * 20, 'b', 1, 'right'); });
    if (this.score >= this.hi && this.score > 0) G.text('NEW HIGH SCORE!', 120, 244, 'b', 1, 'center');
    if (this.t > 1.5 && ((this.t * 2) | 0) % 2 === 0) G.text('PRESS ANY KEY', 120, 280, 'm', 1, 'center');
  },
};

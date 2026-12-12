// ===== HWY 61 — Frogger-style: get the tractor across the highway and the bayou into the field gates =====
'use strict';
const H61 = { CW: 16, RH: 20, TOP: 24, ROWS: 13 };   // 15 columns x 13 rows
H61.rowY = (r) => H61.TOP + r * H61.RH;
// row 0 = gates, 1-5 = bayou, 6 = levee, 7-11 = highway, 12 = turn row (start)
const HWY = {
  state: 'title', t: 0,
  start() { this.state = 'title'; this.t = 0; this.hi = KIT.hi('hwy61'); this.paused = false; this.quitArm = 0; },
  stop() { KIT.saveHi('hwy61', this.score || 0); },
  newGame() {
    Object.assign(this, { state: 'play', score: 0, lives: 3, level: 1, crossings: 0, deaths: 0, flagsGot: 0 });
    this.setupLevel(); this.spawn();
    SND.seq([NOTE(67), NOTE(71), NOTE(74), NOTE(79)], 0.09, 'square', 0.4);
  },
  setupLevel() {
    const L = this.level, sp = (v) => v * (1 + (L - 1) * 0.15);
    this.gates = [false, false, false, false, false];
    this.flag = { gate: -1, t: 3 };
    // lanes: dir, speed px/s, item kinds and spacing
    this.lanes = {
      1: { water: true, dir: 1, v: sp(26), kinds: ['log5', 'log5'], gap: [70, 110] },
      2: { water: true, dir: -1, v: sp(34), kinds: ['bales3'], gap: [56, 90] },
      3: { water: true, dir: 1, v: sp(44), kinds: ['log6'], gap: [90, 130] },
      4: { water: true, dir: 1, v: sp(22), kinds: ['log3'], gap: [56, 90] },
      5: { water: true, dir: -1, v: sp(30), kinds: ['bales2'], gap: [50, 80] },
      7: { water: false, dir: -1, v: sp(30), kinds: ['semi', 'module'], gap: [80, 150] },
      8: { water: false, dir: 1, v: sp(56), kinds: ['pickup'], gap: [70, 150] },
      9: { water: false, dir: -1, v: sp(22), kinds: ['combine'], gap: [110, 180] },
      10: { water: false, dir: 1, v: sp(40), kinds: ['car', 'pickup'], gap: [60, 120] },
      11: { water: false, dir: -1, v: sp(28), kinds: ['sprayer', 'car'], gap: [70, 130] },
    };
    for (const r in this.lanes) { // fill each lane edge to edge
      const ln = this.lanes[r]; ln.items = [];
      let x = 0; const maxW = Math.max(...ln.kinds.map(k => HWY_ITEMS[k].w));
      while (x < 240 + maxW + 20) { const k = pick(ln.kinds), w = HWY_ITEMS[k].w; ln.items.push({ x, k, w, sink: 0, ph: rnd(0, 6) }); x += w + rnd(ln.gap[0], ln.gap[1]); }
      ln.span = x; // loop length: always longer than screen + biggest item, so wrapped items start fully off screen
      const shift = rnd(0, ln.span); for (const it of ln.items) { it.x = (it.x + shift) % ln.span; if (it.x > 240) it.x -= ln.span; }
    }
  },
  spawn() { this.p = { c: 7, r: 12, x: 7 * H61.CW, hop: 0, dir: 0, dead: 0, maxRow: 12 }; this.timer = 30; },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN' || k === 'A' || k === '2') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused || this.p.dead || this.p.hop > 0.04) return; // finish the hop before the next one
    const p = this.p;
    let dc = 0, dr = 0, dir = p.dir;
    if (k === '2') { dr = -1; dir = 0; } else if (k === '8') { dr = 1; dir = 2; } else if (k === '4') { dc = -1; dir = 3; } else if (k === '6') { dc = 1; dir = 1; } else return;
    p.dir = dir;
    const nr = p.r + dr; if (nr < 0 || nr > 12) return;
    const nx = clamp(p.x + dc * H61.CW, 0, 14 * H61.CW);
    p.r = nr; p.x = nr === 0 ? Math.round(nx / H61.CW) * H61.CW : nx; p.hop = 0.12;
    SND.tone(dr ? 900 : 700, 0.04, 'square', 0, 0.3);
    if (p.r < p.maxRow) { p.maxRow = p.r; this.score += 10; }
    if (p.r === 0) this.reachTop();
  },
  reachTop() {
    const p = this.p, col = Math.round(p.x / H61.CW), gi = [1, 4, 7, 10, 13].indexOf(col);
    if (gi < 0 || this.gates[gi]) return this.die(gi < 0 ? 'Ran into the fence row' : 'That gate is already full');
    this.gates[gi] = true; this.crossings++;
    let pts = 50 + Math.floor(this.timer) * 10;
    if (this.flag.gate === gi) { pts += 200; this.flagsGot++; this.flag.gate = -1; this.say('MARK POINT +200'); }
    this.score += pts; SND.seq([NOTE(72), NOTE(76), NOTE(79)], 0.07, 'square', 0.4);
    if (this.gates.every(Boolean)) {
      this.score += 1000; this.say('ALL GATES! +1000'); this.level++; this.setupLevel();
      SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84), NOTE(79), NOTE(84)], 0.1, 'square', 0.4);
    }
    this.spawn();
  },
  say(m) { this.msg = m; this.msgT = 1.6; },
  die(cause) {
    const p = this.p; if (p.dead) return;
    p.dead = 1.4; p.cause = cause; this.deaths++;
    SND.noise(0.4, 0.7, 0, 1500); SND.seq([NOTE(64), NOTE(60), NOTE(55)], 0.12, 'triangle', 0.4);
  },
  update(dt) {
    KIT.tick(this, dt);
    if (this.msgT > 0) this.msgT -= dt;
    if (this.state !== 'play' || this.paused) return;
    // move lanes
    for (const r in this.lanes) {
      const ln = this.lanes[r];
      for (const it of ln.items) {
        it.x += ln.dir * ln.v * dt;
        if (ln.dir > 0 && it.x > 240) it.x -= ln.span; if (ln.dir < 0 && it.x + it.w < 0) it.x += ln.span;
        if (it.k.startsWith('bales')) { it.ph += dt; const c = it.ph % 7; it.sink = c > 5.2 ? (c < 5.6 ? 1 : c < 6.6 ? 2 : 1) : 0; } // 1 = going under, 2 = under
      }
    }
    // flag bonus
    this.flag.t -= dt;
    if (this.flag.t <= 0) { const open = this.gates.map((g, i) => g ? -1 : i).filter(i => i >= 0); this.flag.gate = this.flag.gate < 0 && open.length ? pick(open) : -1; this.flag.t = this.flag.gate >= 0 ? 5 : rnd(4, 8); }
    const p = this.p;
    if (p.hop > 0) p.hop -= dt;
    if (p.dead) { p.dead -= dt; if (p.dead <= 0) { this.lives--; if (this.lives <= 0) return this.gameOver(p.cause); this.spawn(); } return; }
    this.timer -= dt; if (this.timer <= 0) return this.die('Out of time');
    const ln = this.lanes[p.r];
    if (ln && p.hop <= 0.04) {
      const x0 = p.x + 3, x1 = p.x + 13;
      if (ln.water) {
        const ride = ln.items.find(it => it.sink < 2 && x0 + 2 >= it.x && x1 - 2 <= it.x + it.w);
        if (!ride) return this.die('Went in the bayou');
        p.x += ln.dir * ln.v * dt;
        if (p.x < -4 || p.x > 14 * H61.CW + 4) return this.die('Washed down the bayou');
      } else {
        for (const it of ln.items) if (x1 > it.x + 1 && x0 < it.x + it.w - 1) return this.die('Hit by a ' + HWY_ITEMS[it.k].name);
      }
    }
  },
  gameOver(cause) {
    this.state = 'over'; this.t = 0; this.cause = cause;
    this.newHi = KIT.saveHi('hwy61', this.score); this.hi = Math.max(this.hi, this.score);
  },
  // ---------- draw ----------
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('GAME OVER', this.cause, [['Score', this.score], ['Level', this.level], ['Tractors home', this.crossings], ['Mark points', this.flagsGot]], this.newHi, this.t);
    G.clear(0);
    header('RUN', 'LEVEL ' + this.level, 'HWY 61');
    this.drawField();
    const p = this.p;
    if (p.dead) {
      if (((this.t * 8) | 0) % 2) { const y = H61.rowY(p.r) + 3; G.line(p.x + 2, y, p.x + 14, y + 14); G.line(p.x + 14, y, p.x + 2, y + 14); G.circle(p.x + 8, y + 7, 7); }
    } else {
      const s = SPRITES.tractorDir[p.dir], lift = p.hop > 0 ? 2 : 0;
      G.spriteHalo(s, p.x + 8 - s.w / 2, H61.rowY(p.r) + 10 - s.h / 2 - lift);
    }
    // footer: time lightbar, score, lives
    const fy = H61.rowY(13) + 2; G.fill(0, fy - 2, W, 2, 1);
    G.text('TIME', 4, fy + 4, 's'); KIT.segbar(34, fy + 6, 20, this.timer / 30, 7);
    G.text('SCORE', 4, fy + 18, 's'); G.text(String(this.score), 96, fy + 17, 'b', 1, 'right');
    G.text('HI ' + Math.max(this.hi, this.score), 104, fy + 19, 's');
    for (let i = 0; i < this.lives - 1; i++) G.sprite(SPRITES.life, 230 - i * 10, fy + 21);
    if (this.msgT > 0) G.label(this.msg, 120, 150, 'b', 'center');
    if (p.dead && p.cause) G.label(p.cause, 120, 150, 'b', 'center');
    KIT.overlays(this);
  },
  drawField() {
    const CW = H61.CW, RH = H61.RH, t = this.t;
    // row 0: fence row with five gates
    const y0 = H61.rowY(0);
    for (let x = 0; x < W; x += 4) { G.fill(x, y0 + 2, 3, 16, 1); }
    [1, 4, 7, 10, 13].forEach((c, i) => {
      const gx = c * CW - 4; G.fill(gx, y0, CW + 8, RH, 0); G.rect(gx, y0 + 1, CW + 8, RH - 1);
      if (this.gates[i]) G.sprite(SPRITES.tractorDir[0], gx + 5, y0 + 4);
      else if (this.flag.gate === i && ((t * 4) | 0) % 2) G.sprite(SPRITES.flag, gx + 9, y0 + 7);
    });
    // bayou rows 1-5: rippling water
    const wy0 = H61.rowY(1), wy1 = H61.rowY(6);
    for (let y = wy0; y < wy1; y += 3) for (let x = ((y >> 1) * 5 + Math.floor(t * 12)) % 9; x < W; x += 9) G.hline(x, x + 2, y);
    // levee (row 6) and turn row (row 12): grass
    for (const r of [6, 12]) { const y = H61.rowY(r); G.hline(0, W - 1, y); G.hline(0, W - 1, y + RH - 1); for (let x = (r * 3) % 6; x < W; x += 6) { G.px(x, y + 7); G.px(x + 3, y + 13); } }
    // highway rows 7-11: lane stripes
    for (let r = 8; r <= 11; r++) { const y = H61.rowY(r); if (r === 9 || r === 10) for (let x = 0; x < W; x += 12) G.hline(x, x + 5, y); else G.hline(0, W - 1, y); }
    // lane items
    for (const r in this.lanes) {
      const ln = this.lanes[r], y = H61.rowY(+r);
      for (const it of ln.items) HWY_ITEMS[it.k].draw(Math.round(it.x), y, it, ln.dir);
    }
  },
  drawTitle() {
    let y = KIT.title('HWY 61', null, [], this.hi, this.t);
    G.sprite(SPRITES.tractorRun2, 120 - 13, y + 2);
    y += 34;
    y = wrapText('Get the tractor across Highway 61 and the bayou and into all five field gates.', 14, y, 212, 'm', 15) + 6;
    [['2 8 4 6', 'hop up, down, left, right'], ['Logs, bales', 'ride them across'], ['Bales', 'sink now and then'], ['Flag in a gate', '+200 mark point'], ['PAGE / CLR', 'pause / quit']]
      .forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 17; });
    KIT.titleFooter(this.hi, this.t);
  },
};
// ---------- highway & bayou items (top-down) ----------
const HWY_ITEMS = {
  car: { w: 20, name: 'car', draw(x, y, it, d) { G.fill(x, y + 5, 20, 10, 1); G.fill(x + (d > 0 ? 11 : 4), y + 7, 5, 6, 0); G.fill(x + 2, y + 3, 4, 2, 1); G.fill(x + 14, y + 3, 4, 2, 1); G.fill(x + 2, y + 15, 4, 2, 1); G.fill(x + 14, y + 15, 4, 2, 1); } },
  pickup: { w: 26, name: 'pickup', draw(x, y, it, d) { G.fill(x, y + 4, 26, 12, 1); const cab = d > 0 ? x + 14 : x + 4; G.fill(cab, y + 6, 8, 8, 0); G.rect(cab + 1, y + 7, 6, 6); const bed = d > 0 ? x + 2 : x + 14; G.fill(bed, y + 6, 10, 8, 0); G.rect(bed, y + 6, 10, 8); } },
  semi: { w: 64, name: 'semi', draw(x, y, it, d) { const cab = d > 0 ? x + 52 : x; G.fill(cab, y + 4, 12, 12, 1); G.fill(cab + (d > 0 ? 7 : 2), y + 6, 3, 8, 0); const tr = d > 0 ? x : x + 14; G.rect(tr, y + 3, 50, 14); G.rect(tr + 1, y + 4, 48, 12); for (let i = 6; i < 48; i += 6) G.vline(tr + i, y + 5, y + 14); } },
  module: { w: 56, name: 'module truck', draw(x, y, it, d) { const cab = d > 0 ? x + 46 : x; G.fill(cab, y + 4, 10, 12, 1); const b = d > 0 ? x : x + 12; G.rect(b, y + 3, 44, 14); G.pat(b + 2, y + 5, 40, 10, 'checker'); } },
  combine: { w: 44, name: 'combine', draw(x, y, it, d) { G.fill(x + 10, y + 3, 24, 14, 1); G.fill(x + 14, y + 6, 8, 8, 0); const h = d > 0 ? x + 36 : x; G.fill(h, y, 8, 20, 1); for (let i = 2; i < 20; i += 4) G.px(h + 3, y + i, 0); G.fill(d > 0 ? x + 2 : x + 34, y + 8, 8, 4, 1); } },
  sprayer: { w: 40, name: 'sprayer', draw(x, y, it, d) { G.fill(x + 8, y + 4, 26, 12, 1); G.fill(x + 12, y + 7, 10, 6, 0); G.circle(x + 26, y + 10, 3, 0); const b = d > 0 ? x + 2 : x + 34; G.fill(b, y + 1, 4, 18, 1); } },
  log3: { w: 48, draw: (x, y) => drawLog(x, y, 48) },
  log5: { w: 80, draw: (x, y) => drawLog(x, y, 80) },
  log6: { w: 96, draw: (x, y) => drawLog(x, y, 96) },
  bales2: { w: 36, draw: (x, y, it) => drawBales(x, y, 2, it.sink) },
  bales3: { w: 54, draw: (x, y, it) => drawBales(x, y, 3, it.sink) },
};
function drawLog(x, y, w) {
  G.fill(x + 2, y + 3, w - 4, 14, 0); G.rect(x + 2, y + 3, w - 4, 14); G.rect(x + 3, y + 4, w - 6, 12);
  for (let i = 8; i < w - 8; i += 7) G.hline(x + i, x + i + 3, y + 7 + (i % 3) * 2);
  G.circle(x + w - 6, y + 10, 3);
}
function drawBales(x, y, n, sink) {
  for (let i = 0; i < n; i++) {
    const cx = x + 9 + i * 18, cy = y + 10;
    if (sink === 2) { G.circle(cx, cy, 3); continue; }
    G.fillCircle(cx, cy, 8, 0); G.circle(cx, cy, 8); G.circle(cx, cy, 5);
    if (sink === 1) G.pat(cx - 7, cy - 7, 14, 14, 'checker'); else G.px(cx, cy);
  }
}

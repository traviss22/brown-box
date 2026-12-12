// ===== WAGON TRAIN — Snake: pick up bales, each one hitches another wagon; unload at the barn =====
'use strict';
const WT = { C: 12, COLS: 17, ROWS: 20, X0: 2, Y0: 26 }; // 204 x 240 field
const WAGON = {
  state: 'title', t: 0,
  start() { this.state = 'title'; this.t = 0; this.hi = KIT.hi('wagon'); this.paused = false; this.quitArm = 0; this.crashT = 0; this.msgT = 0; },
  stop() { KIT.saveHi('wagon', this.score || 0); },
  newGame() {
    Object.assign(this, { crashT: 0, msgT: 0, state: 'play', score: 0, bales: 0, loads: 0, best: 0, level: 1, rocks: [], dir: 1, queue: [], stepT: 0, delivered: 0, bonus: null, bonusT: 6 });
    const r = 10; this.body = [{ c: 6, r }, { c: 5, r }, { c: 4, r }]; // head + 2 wagons
    this.placeBarn(); this.placeBale();
    SND.seq([NOTE(60), NOTE(64), NOTE(67), NOTE(72)], 0.08, 'square', 0.4);
  },
  rate() { return Math.min(13, 5.5 + this.bales * 0.18 + (this.level - 1) * 0.6); }, // cells per second
  free(c, r) { return !this.body.some(b => b.c === c && b.r === r) && !this.rocks.some(k => k.c === c && k.r === r) && !(this.barn && c >= this.barn.c && c < this.barn.c + 2 && r >= this.barn.r && r < this.barn.r + 2); },
  randFree(margin = 1) { for (let i = 0; i < 500; i++) { const c = rndi(margin, WT.COLS - 1 - margin), r = rndi(margin, WT.ROWS - 1 - margin); if (this.free(c, r) && Math.abs(c - this.body[0].c) + Math.abs(r - this.body[0].r) > 3) return { c, r }; } return { c: 1, r: 1 }; },
  placeBale() { this.bale = this.randFree(); },
  placeBarn() {
    this.barn = null;
    const spots = [{ c: 0, r: 0 }, { c: WT.COLS - 2, r: 0 }, { c: 0, r: WT.ROWS - 2 }, { c: WT.COLS - 2, r: WT.ROWS - 2 }, { c: 7, r: 0 }, { c: 7, r: WT.ROWS - 2 }];
    const h = this.body[0], D = [[0, -1], [1, 0], [0, 1], [-1, 0]][this.dir], ahead = { c: h.c + D[0], r: h.r + D[1] };
    const inSpot = (s, p) => p && p.c >= s.c && p.c <= s.c + 1 && p.r >= s.r && p.r <= s.r + 1;
    const okSpot = (s) => !this.body.some(b => inSpot(s, b)) && !this.rocks.some(k => inSpot(s, k)) && !inSpot(s, this.bale) && !inSpot(s, this.bonus) && !inSpot(s, ahead);
    const good = spots.filter(okSpot); this.barn = good.length ? pick(good) : spots.find(s => !this.body.some(b => inSpot(s, b))) || spots[0];
  },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN' || k === '2') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused) return;
    const last = this.queue.length ? this.queue[this.queue.length - 1] : this.dir;
    let nd = null;
    if (k === '2') nd = 0; else if (k === '6') nd = 1; else if (k === '8') nd = 2; else if (k === '4') nd = 3;
    else if (k === 'A') nd = (last + 3) % 4; else if (k === 'B') nd = (last + 1) % 4; // steer left / right like a real tractor
    if (nd === null || nd === last || (nd + 2) % 4 === last) return;
    if (this.queue.length < 3) this.queue.push(nd);
  },
  update(dt) {
    KIT.tick(this, dt);
    if (this.msgT > 0) this.msgT -= dt;
    if (this.state !== 'play' || this.paused || this.crashT) { if (this.crashT) { this.crashT -= dt; if (this.crashT <= 0) this.gameOver(); } return; }
    this.bonusT -= dt;
    if (this.bonus) { if (this.bonusT <= 0) { this.bonus = null; this.bonusT = rnd(8, 14); } } else if (this.bonusT <= 0) { this.bonus = this.randFree(); this.bonusT = 6; }
    this.stepT += dt * this.rate();
    while (this.stepT >= 1 && this.state === 'play' && !this.crashT) { this.stepT -= 1; this.step(); }
  },
  step() {
    if (this.queue.length) this.dir = this.queue.shift();
    const h = this.body[0], d = [[0, -1], [1, 0], [0, 1], [-1, 0]][this.dir];
    const n = { c: h.c + d[0], r: h.r + d[1] };
    if (n.c < 0 || n.r < 0 || n.c >= WT.COLS || n.r >= WT.ROWS) return this.crash('Drove off the field');
    if (this.rocks.some(k => k.c === n.c && k.r === n.r)) return this.crash('Hit a rock');
    const grow = n.c === this.bale.c && n.r === this.bale.r;
    const tail = this.body[this.body.length - 1];
    if (this.body.some((b, i) => b.c === n.c && b.r === n.r && !(i === this.body.length - 1 && !grow))) return this.crash('Jackknifed into the wagons');
    // barn: unload every loaded wagon
    if (this.barn && n.c >= this.barn.c && n.c < this.barn.c + 2 && n.r >= this.barn.r && n.r < this.barn.r + 2) {
      const wagons = this.body.length - 3;
      if (wagons <= 0) return this.crash('Ran into the barn empty');
      const pts = wagons * wagons * 10 + wagons * 20;
      this.score += pts; this.loads++; this.delivered += wagons; this.best = Math.max(this.best, wagons);
      this.body = [this.body[0], this.body[1], this.body[2]]; // tractor stays put, two empty wagons stay hitched
      const D = [[0, -1], [1, 0], [0, 1], [-1, 0]], opts = [(this.dir + 1) % 4, (this.dir + 3) % 4].sort(() => Math.random() - 0.5);
      const ok = (d) => { const c = h.c + D[d][0], r = h.r + D[d][1]; return c >= 0 && r >= 0 && c < WT.COLS && r < WT.ROWS && this.free(c, r); };
      const run = (d) => { let n = 0, c = h.c, r = h.r; while (n < 20) { c += D[d][0]; r += D[d][1]; if (c < 0 || r < 0 || c >= WT.COLS || r >= WT.ROWS || !this.free(c, r)) break; n++; } return n; };
      const best = run(opts[0]) >= run(opts[1]) ? opts[0] : opts[1];
      this.dir = best; this.queue = []; this.stepT = run(best) <= 2 ? -1.2 : -0.6; // pause to swing out (longer if it's tight)
      this.say(wagons + ' WAGONS UNLOADED +' + pts);
      SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84)], 0.07, 'square', 0.5);
      if (this.loads % 3 === 0) { this.level++; for (let i = 0; i < 2; i++) this.rocks.push(this.randFree(1)); this.say('LEVEL ' + this.level + '  ROCKS!'); }
      this.placeBarn(); if (!this.free(this.bale.c, this.bale.r)) this.placeBale();
      return;
    }
    this.body.unshift(n);
    if (grow) { this.bales++; this.score += 10 * this.level; this.placeBale(); SND.tone(1200, 0.05, 'square', 0, 0.4); SND.tone(1600, 0.05, 'square', 0.05, 0.4); }
    else this.body.pop();
    if (this.bonus && n.c === this.bonus.c && n.r === this.bonus.r) { this.bonus = null; this.bonusT = rnd(8, 14); this.score += 150; this.say('MARK POINT +150'); SND.tone(2000, 0.08); }
  },
  say(m) { this.msg = m; this.msgT = 1.8; },
  crash(cause) { this.crashT = 1.4; this.cause = cause; SND.noise(0.6, 0.8, 0, 1200); SND.seq([NOTE(60), NOTE(55), NOTE(48)], 0.14, 'triangle', 0.4); },
  gameOver() { this.crashT = 0; this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('wagon', this.score); this.hi = Math.max(this.hi, this.score); },
  // ---------- draw ----------
  cx(c) { return WT.X0 + c * WT.C; }, cy(r) { return WT.Y0 + r * WT.C; },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('JACKKNIFED', this.cause, [['Score', this.score], ['Bales picked up', this.bales], ['Loads to the barn', this.loads], ['Biggest load', this.best + ' wagons'], ['Level', this.level]], this.newHi, this.t);
    G.clear(0);
    header('RUN', 'LEVEL ' + this.level, 'Wagon Train');
    const C = WT.C, x0 = WT.X0, y0 = WT.Y0, fw = WT.COLS * C, fh = WT.ROWS * C;
    G.rect(x0 - 2, y0 - 2, fw + 4, fh + 4);
    for (let r = 0; r < WT.ROWS; r++) for (let c = 0; c < WT.COLS; c += 2) G.px(this.cx(c) + 6 + (r % 2) * 12, this.cy(r) + 6); // stubble
    // barn
    if (this.barn) { const bx = this.cx(this.barn.c), by = this.cy(this.barn.r); G.fill(bx, by + 6, 24, 18, 1); G.tri(bx - 1, by + 7, bx + 12, by, bx + 25, by + 7, 1); G.fill(bx + 7, by + 12, 10, 12, 0); G.line(bx + 7, by + 12, bx + 16, by + 23); G.line(bx + 16, by + 12, bx + 7, by + 23); }
    // rocks, bale, bonus flag
    for (const k of this.rocks) { const x = this.cx(k.c), y = this.cy(k.r); G.fillCircle(x + 6, y + 7, 5, 1); G.px(x + 4, y + 5, 0); G.px(x + 7, y + 8, 0); }
    { const x = this.cx(this.bale.c), y = this.cy(this.bale.r); G.fillCircle(x + 6, y + 6, 5, 0); G.circle(x + 6, y + 6, 5); G.circle(x + 6, y + 6, 3); G.px(x + 6, y + 6); }
    if (this.bonus && ((this.t * 4) | 0) % 2) G.sprite(SPRITES.flag, this.cx(this.bonus.c) + 4, this.cy(this.bonus.r) + 3);
    // train: hitch lines, then wagons, then tractor
    for (let i = this.body.length - 1; i >= 1; i--) { const a = this.body[i], b = this.body[i - 1]; G.line(this.cx(a.c) + 6, this.cy(a.r) + 6, this.cx(b.c) + 6, this.cy(b.r) + 6); }
    for (let i = this.body.length - 1; i >= 1; i--) {
      const b = this.body[i], x = this.cx(b.c), y = this.cy(b.r), loaded = i >= 3;
      G.fill(x + 1, y + 1, 10, 10, 0); G.rect(x + 1, y + 1, 10, 10);
      if (loaded) { G.circle(x + 6, y + 6, 3); G.px(x + 6, y + 6); } else G.px(x + 6, y + 6);
    }
    const h = this.body[0], s = SPRITES.tractorDir[this.dir];
    if (!this.crashT || ((this.t * 8) | 0) % 2) G.spriteHalo(s, this.cx(h.c) + 6 - s.w / 2, this.cy(h.r) + 6 - s.h / 2);
    // softkey column: steer left / right
    KIT.soft(0, '', 'back'); KIT.soft(1, '', 'arrow');
    G.text('L', ICON_X + 9, SK_Y(0) + 14, 's'); G.text('R', ICON_X + 9, SK_Y(1) + 14, 's');
    // footer like the RUN page bottom row
    const fy = y0 + fh + 4; rule(fy);
    const wagons = this.body.length - 3;
    G.text('Wagons', 4, fy + 4, 's'); G.text(String(wagons), 60, fy + 3, 'b', 1, 'right');
    G.fill(66, fy + 3, 2, 26, 1);
    G.text('Load', 72, fy + 4, 's'); G.text(String(wagons > 0 ? wagons * wagons * 10 + wagons * 20 : 0), 150, fy + 3, 'b', 1, 'right');
    G.fill(156, fy + 3, 2, 26, 1);
    G.text('Score', 162, fy + 4, 's'); G.text(String(this.score), 236, fy + 3, 'b', 1, 'right');
    G.text(fmt(this.rate() * 0.9) + ' mph', 4, fy + 18, 's'); G.text('HI ' + Math.max(this.hi, this.score), 236, fy + 18, 's', 1, 'right');
    if (this.msgT > 0) G.label(this.msg, 104, 140, 'b', 'center');
    if (this.crashT) G.label(this.cause, 104, 140, 'b', 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('WAGON', 'TRAIN', [], this.hi, this.t);
    y = wrapText('Every bale you pick up hitches another loaded wagon. Pull into the barn to unload. Bigger loads pay a lot more.', 14, y, 212, 'm', 15) + 6;
    [['2 8 4 6', 'drive up, down, left, right'], ['A / B', 'steer left / right'], ['Barn', 'wagons x wagons x 10'], ['Flag', '+150 mark point'], ['Every 3 loads', 'rocks show up']]
      .forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 17; });
    KIT.titleFooter(this.hi, this.t);
  },
};

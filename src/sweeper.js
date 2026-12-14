// ===== STUMP SWEEPER: Minesweeper on new ground. Clear the field without hitting a buried stump =====
// 2 4 6 8 move, 5 clear a square (on a number: clears around it when its flags are set), 0 or RUN flags a stump.
'use strict';
const SW_LEVELS = [{ name: 'EASY', cols: 9, rows: 11, n: 14 }, { name: 'NORMAL', cols: 10, rows: 13, n: 22 }, { name: 'HARD', cols: 10, rows: 13, n: 30 }];
const SWEEPER = {
  state: 'title', t: 0, lvl: 1,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('sweeper') }); },
  stop() { },
  newGame() {
    const L = SW_LEVELS[this.lvl];
    Object.assign(this, { state: 'play', cols: L.cols, rows: L.rows, n: L.n, cells: [], first: true, cx: L.cols >> 1, cy: L.rows >> 1, time: 0, boom: -1, cs: Math.min(Math.floor(204 / L.cols), Math.floor(250 / L.rows)) });
    for (let i = 0; i < L.cols * L.rows; i++) this.cells.push({ stump: false, open: false, flag: false, num: 0 });
    this.ox = Math.floor((206 - this.cols * this.cs) / 2); this.oy = 26;
  },
  at(x, y) { return x < 0 || y < 0 || x >= this.cols || y >= this.rows ? null : this.cells[y * this.cols + x]; },
  around(x, y, f) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) { const c = this.at(x + dx, y + dy); if (c) f(c, x + dx, y + dy); } },
  plant(sx, sy) { // stumps go in after the first click, never on or next to it
    let placed = 0;
    while (placed < this.n) { const x = rndi(0, this.cols - 1), y = rndi(0, this.rows - 1), c = this.at(x, y); if (c.stump || (Math.abs(x - sx) <= 1 && Math.abs(y - sy) <= 1)) continue; c.stump = true; placed++; }
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) { let n = 0; this.around(x, y, c => n += c.stump ? 1 : 0); this.at(x, y).num = n; }
  },
  open(x, y) {
    const c = this.at(x, y); if (!c || c.open || c.flag) return;
    if (this.first) { this.first = false; this.plant(x, y); }
    c.open = true;
    if (c.stump) return this.lose(x, y);
    if (c.num === 0) this.around(x, y, (n, nx, ny) => this.open(nx, ny));
  },
  chord(x, y) { const c = this.at(x, y); let f = 0; this.around(x, y, n => f += n.flag ? 1 : 0); if (f === c.num) this.around(x, y, (n, nx, ny) => this.open(nx, ny)); },
  lose(x, y) {
    this.boom = y * this.cols + x; this.state = 'lost'; this.t = 0; this.cells.forEach(c => { if (c.stump) c.open = true; });
    SND.noise(0.5, 1, 0, 900); SND.seq([NOTE(55), NOTE(50), NOTE(43)], 0.18);
  },
  check() {
    if (this.state === 'play' && !this.first && this.cells.every(c => c.open || c.stump)) {
      const sc = Math.max(10, Math.round((this.n * 60 - this.time * 2) * (1 + this.lvl)));
      Object.assign(this, { state: 'won', t: 0, score: sc, newHi: KIT.saveHi('sweeper', sc) }); this.hi = Math.max(this.hi, sc);
      this.cells.forEach(c => { c.flag = c.stump; });
      SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84)], 0.1, 'square', 0.5);
    }
  },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === 'A') this.lvl = (this.lvl + 1) % 3; else if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'lost' || this.state === 'won') { if (this.t > 1.2) { if (k === '5' || k === 'RUN') this.newGame(); else this.start(); } return; }
    if (this.paused) return;
    const mv = { 2: [0, -1], 8: [0, 1], 4: [-1, 0], 6: [1, 0], 1: [-1, -1], 3: [1, -1], 7: [-1, 1], 9: [1, 1] }[k];
    if (mv) { this.cx = clamp(this.cx + mv[0], 0, this.cols - 1); this.cy = clamp(this.cy + mv[1], 0, this.rows - 1); return; }
    const c = this.at(this.cx, this.cy);
    if (k === '5' || k === 'A') { if (c.open) this.chord(this.cx, this.cy); else { this.open(this.cx, this.cy); SND.tone(c.stump ? 100 : 700, 0.03); } this.check(); }
    if ((k === '0' || k === 'RUN' || k === 'B' || k === 'DOT') && !c.open) { c.flag = !c.flag; SND.tone(c.flag ? 1100 : 500, 0.04); }
  },
  update(dt) { KIT.tick(this, dt); if (this.state === 'play' && !this.first && !this.paused) this.time += dt; },
  drawCell(i) {
    const c = this.cells[i], x = this.ox + (i % this.cols) * this.cs, y = this.oy + Math.floor(i / this.cols) * this.cs, s = this.cs;
    if (!c.open) { // standing grass, raised tile
      G.fill(x, y, s - 1, s - 1, 1); G.fill(x + 1, y + 1, s - 3, s - 3, 0); G.pat(x + 2, y + 2, s - 4, s - 4, 'checker');
      G.hline(x + 1, x + s - 3, y + 1, 0); G.vline(x + 1, y + 1, y + s - 3, 0);
      if (c.flag) { G.fill(x + 3, y + 2, s - 6, s - 5, 0); G.vline(x + s / 2 - 2, y + 3, y + s - 5); G.tri(x + s / 2 - 1, y + 3, x + s / 2 + 5, y + 6, x + s / 2 - 1, y + 9); G.hline(x + s / 2 - 5, x + s / 2 + 1, y + s - 5); }
      return;
    }
    for (let xx = x; xx < x + s - 1; xx += 2) { G.px(xx, y); G.px(xx, y + s - 2); } for (let yy = y; yy < y + s - 1; yy += 2) { G.px(x, yy); G.px(x + s - 2, yy); }
    if (c.stump) { // the stump: rings on top, roots
      if (i === this.boom) G.fill(x, y, s - 1, s - 1, 1);
      const col = i === this.boom ? 0 : 1, cx = x + s / 2 - 1, cy = y + s / 2 - 1;
      G.fillCircle(cx, cy, Math.floor(s / 3), col); G.circle(cx, cy, Math.floor(s / 5), col ^ 1); G.px(cx, cy, col ^ 1);
      G.line(cx - s / 3, cy + 2, cx - s / 2 + 1, cy + s / 3, col); G.line(cx + s / 3, cy + 2, cx + s / 2 - 1, cy + s / 3, col);
      if (c.flag && this.state === 'won') G.rect(x + 1, y + 1, s - 3, s - 3);
    } else if (c.num) G.text(String(c.num), x + s / 2, y + (s - 17) / 2, 'b', 1, 'center');
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    header('RUN', SW_LEVELS[this.lvl].name, 'Stumps');
    for (let i = 0; i < this.cells.length; i++) this.drawCell(i);
    if (this.state === 'play' && ((this.t * 3) | 0) % 3) { const x = this.ox + this.cx * this.cs, y = this.oy + this.cy * this.cs; G.rect(x - 1, y - 1, this.cs + 1, this.cs + 1, 2); G.rect(x - 2, y - 2, this.cs + 3, this.cs + 3, 2); }
    const flags = this.cells.filter(c => c.flag).length, y = 286; rule(y - 6);
    G.text('Stumps ' + (this.n - flags), 4, y, 'b'); G.text(mmss(this.time), 202, y, 'b', 1, 'right');
    G.text('5 clear  0 flag  2468 move', 104, y + 18, 's', 1, 'center');
    ['CLEAR', 'FLAG', '', '', '', '', ''].forEach((t, i) => t && softLabel(i, t, false));
    if (this.state === 'lost') { G.label('HIT A STUMP!', 104, 120, 'l', 'center'); if (this.t > 1.2) G.textBg('5 tries again, CLR quits', 104, 148, 's', 'center'); }
    if (this.state === 'won') { G.label('FIELD CLEARED', 104, 110, 'l', 'center'); G.textBg(mmss(this.time) + '  score ' + this.score + (this.newHi ? '  NEW HIGH' : ''), 104, 138, 'b', 'center'); }
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('STUMP', 'SWEEPER', [], this.hi, this.t);
    y = wrapText('New ground, freshly cleared, but the dozer left stumps under the grass. A number tells how many stumps touch that square. Clear the field without hitting one.', 12, y, 216, 'm', 15) + 6;
    G.text('A  Level', 14, y, 'b'); G.text(SW_LEVELS[this.lvl].name + ', ' + SW_LEVELS[this.lvl].n + ' stumps', 226, y, 'b', 1, 'right'); y += 20;
    [['5', 'clear a square'], ['0 or RUN', 'flag a stump'], ['5 on a number', 'clear around it']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

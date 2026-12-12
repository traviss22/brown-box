// ===== DIG SAFE — Minesweeper: probe the field for buried gas, power and fiber lines before you dig =====
'use strict';
const DS = { C: 20, COLS: 10, ROWS: 12, X0: 4, Y0: 26 };
const DS_DIFF = [['Easy', 12], ['Normal', 18], ['Hard', 24]];
const DIGSAFE = {
  state: 'title', t: 0, diff: 1,
  start() { this.state = 'title'; this.t = 0; this.hi = KIT.hi('digsafe'); this.paused = false; this.quitArm = 0; this.diff = STORE.get('digsafe.diff', 1); },
  stop() { },
  newGame() {
    const n = DS_DIFF[this.diff][1];
    Object.assign(this, { state: 'play', lines: n, grid: [], cx: 4, cy: 6, first: true, flags: 0, time: 0, done: false, lost: null, score: 0 });
    for (let r = 0; r < DS.ROWS; r++) for (let c = 0; c < DS.COLS; c++) this.grid.push({ line: false, open: false, flag: false, n: 0, kind: '' });
    STORE.set('digsafe.diff', this.diff);
    SND.seq([NOTE(67), NOTE(72)], 0.08);
  },
  at(c, r) { return c >= 0 && r >= 0 && c < DS.COLS && r < DS.ROWS ? this.grid[r * DS.COLS + c] : null; },
  around(c, r) { const o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) { const g = this.at(c + dx, r + dy); if (g) o.push([c + dx, r + dy, g]); } return o; },
  bury(sc, sr) { // place lines after the first probe so it's always safe (and opens up a little area)
    let placed = 0;
    while (placed < this.lines) {
      const c = rndi(0, DS.COLS - 1), r = rndi(0, DS.ROWS - 1), g = this.at(c, r);
      if (g.line || (Math.abs(c - sc) <= 1 && Math.abs(r - sr) <= 1)) continue;
      g.line = true; g.kind = pick(['GAS', 'PWR', 'FBR', 'H2O']); placed++;
    }
    for (let r = 0; r < DS.ROWS; r++) for (let c = 0; c < DS.COLS; c++) this.at(c, r).n = this.around(c, r).filter(a => a[2].line).length;
  },
  open(c, r) {
    const g = this.at(c, r); if (!g || g.open || g.flag) return;
    if (this.first) { this.first = false; this.bury(c, r); }
    if (g.line) { g.open = true; this.lose(c, r); return; }
    const stack = [[c, r]];
    while (stack.length) {
      const [x, y] = stack.pop(), q = this.at(x, y); if (q.open || q.flag) continue;
      q.open = true;
      if (q.n === 0) for (const [ax, ay, a] of this.around(x, y)) if (!a.open && !a.line) stack.push([ax, ay]);
    }
    SND.tone(700, 0.03);
    if (this.grid.every(q => q.line || q.open)) this.win();
  },
  chord(c, r) { // dig all neighbours of a number whose flags are all placed
    const g = this.at(c, r); if (!g.open || !g.n) return;
    const nb = this.around(c, r); if (nb.filter(a => a[2].flag).length !== g.n) { SND.tone(200, 0.05); return; }
    for (const [x, y, a] of nb) if (!a.flag && !a.open) this.open(x, y);
  },
  lose(c, r) {
    this.done = true; this.lost = this.at(c, r); this.state = 'lost'; this.endT = 0;
    for (const q of this.grid) if (q.line) q.open = true;
    SND.noise(0.9, 1, 0, 900); SND.seq([NOTE(60), NOTE(55), NOTE(48)], 0.18, 'triangle', 0.5);
  },
  win() {
    this.done = true; this.state = 'won'; this.endT = 0;
    this.score = Math.max(100, Math.round((this.diff + 1) * 1500 - this.time * 4));
    this.newHi = KIT.saveHi('digsafe', this.score); this.hi = Math.max(this.hi, this.score);
    for (const q of this.grid) if (q.line) q.flag = true;
    SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84)], 0.1);
  },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') {
      if (k === 'A' || k === 'B' || k === 'C') { this.diff = 'ABC'.indexOf(k); SND.click(); return; }
      if (k === '5' || k === 'RUN') this.newGame(); return;
    }
    if (this.state === 'lost' || this.state === 'won') { if (this.endT > 1.2) { this.state = 'over'; this.t = 0; } return; }
    if (this.state === 'over') { if (this.t > 1) this.start(); return; }
    if (this.paused) return;
    const mv = { '2': [0, -1], '8': [0, 1], '4': [-1, 0], '6': [1, 0], '1': [-1, -1], '3': [1, -1], '7': [-1, 1], '9': [1, 1] }[k];
    if (mv) { this.cx = clamp(this.cx + mv[0], 0, DS.COLS - 1); this.cy = clamp(this.cy + mv[1], 0, DS.ROWS - 1); SND.tone(1500, 0.01, 'square', 0, 0.2); return; }
    const g = this.at(this.cx, this.cy);
    if (k === '5' || k === 'RUN') { if (g.open) this.chord(this.cx, this.cy); else this.open(this.cx, this.cy); }
    else if (k === 'A' || k === '0' || k === 'INFO') { if (!g.open) { g.flag = !g.flag; this.flags += g.flag ? 1 : -1; SND.tone(g.flag ? 1200 : 800, 0.04); } }
    else if (k === 'B') { if (g.open) this.chord(this.cx, this.cy); else this.open(this.cx, this.cy); }
  },
  update(dt) {
    KIT.tick(this, dt);
    if (this.state === 'play' && !this.paused && !this.first) this.time += dt;
    if (this.state === 'lost' || this.state === 'won') this.endT += dt;
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results(this.lost ? 'LINE STRUCK' : 'ALL CLEAR', this.lost ? 'You hit a ' + ({ GAS: 'gas line', PWR: 'power line', FBR: 'fiber line', H2O: 'water line' }[this.lost.kind]) + '. Call before you dig.' : 'Every line found. Safe to dig.', [['Score', this.score], ['Field', DS_DIFF[this.diff][0] + ', ' + this.lines + ' lines'], ['Time', Math.floor(this.time) + ' s']], this.newHi && !this.lost, this.t);
    G.clear(0); header('RUN', DS_DIFF[this.diff][0].toUpperCase(), 'Dig Safe');
    for (let r = 0; r < DS.ROWS; r++) for (let c = 0; c < DS.COLS; c++) {
      const g = this.at(c, r), x = DS.X0 + c * DS.C, y = DS.Y0 + r * DS.C;
      if (!g.open) {
        G.rect(x, y, DS.C, DS.C); G.pat(x + 2, y + 2, DS.C - 4, DS.C - 4, 'sparse'); G.hline(x + 1, x + DS.C - 2, y + DS.C - 2); G.vline(x + DS.C - 2, y + 1, y + DS.C - 2);
        if (g.flag) { G.fill(x + 4, y + 3, 12, 14, 0); G.sprite(SPRITES.flag, x + 7, y + 6); G.hline(x + 5, x + 14, y + 15); }
      } else if (g.line) {
        const hit = g === this.lost; if (hit) G.fill(x, y, DS.C, DS.C, 1); else G.rect(x, y, DS.C, DS.C);
        G.text(g.kind, x + DS.C / 2, y + 5, 's', hit ? 0 : 1, 'center');
      } else {
        G.px(x, y); G.px(x + DS.C - 1, y); G.px(x, y + DS.C - 1); G.px(x + DS.C - 1, y + DS.C - 1);
        if (g.n) G.text(String(g.n), x + DS.C / 2, y + 3, 'b', 1, 'center');
      }
    }
    // cursor: thick inverted frame
    if (this.state === 'play') { const x = DS.X0 + this.cx * DS.C, y = DS.Y0 + this.cy * DS.C; if (((this.t * 3) | 0) % 3) { G.rect(x - 1, y - 1, DS.C + 2, DS.C + 2, 2); G.rect(x + 1, y + 1, DS.C - 2, DS.C - 2, 2); } }
    // softkeys
    KIT.soft(0, '', 'F'); KIT.soft(1, '', 'arrow');
    G.text('flag', ICON_X + 1, SK_Y(0) + 14, 's'); G.text('dig', ICON_X + 3, SK_Y(1) + 14, 's');
    // footer
    rule(DS.Y0 + DS.ROWS * DS.C + 4);
    const fy = DS.Y0 + DS.ROWS * DS.C + 10;
    G.text('Lines ' + this.lines, 4, fy, 'b'); G.text('Flags ' + this.flags, 84, fy, 'b'); G.text('Time ' + Math.floor(this.time), 160, fy, 'b');
    G.text('2 8 4 6 move  RUN dig  INFO flag', 4, fy + 18, 's');
    if (this.state === 'lost') G.label('LINE STRUCK!', 104, 140, 'l', 'center');
    if (this.state === 'won') G.label('ALL CLEAR!', 104, 140, 'l', 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('DIG', 'SAFE', [], this.hi, this.t);
    y = wrapText('Probe the field before the ditcher goes in. Numbers tell how many buried lines touch that spot. Flag every line, dig everything else.', 14, y, 196, 's', 13) + 8;
    G.text('Field:', 14, y, 'b'); y += 16;
    DS_DIFF.forEach(([n, l], i) => { const sel = i === this.diff; const t = n + '  (' + l + ' lines)'; sel ? G.label(t, 20, y, 'm', 'left') : G.text(t, 23, y, 'm'); y += 18; });
    G.text('A / B / C picks the field size', 14, y + 2, 's');
    ['E', 'N', 'H'].forEach((t, i) => KIT.soft(i, '', t));
    G.text('Keys: 2 8 4 6 (and 1 3 7 9) move,', 14, 238, 's'); G.text('RUN or 5 dig, INFO or A flag, B clears', 14, 251, 's'); G.text('around a finished number.', 14, 264, 's');
    KIT.titleFooter(this.hi, this.t);
  },
};

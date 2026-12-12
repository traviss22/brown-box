// ===== BALE STACKER — falling-block stacking with square bales in the barn loft =====
'use strict';
const BS = { C: 12, COLS: 10, ROWS: 20, X0: 6, Y0: 34 }; // 120 x 240 well
const PIECES = { // rotation 0 cells; SRS-style rotation about a box
  I: { n: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]], tex: 0 },
  O: { n: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]], tex: 1 },
  T: { n: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]], tex: 2 },
  S: { n: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]], tex: 3 },
  Z: { n: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]], tex: 4 },
  J: { n: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]], tex: 5 },
  L: { n: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]], tex: 6 },
};
function rotCells(p, r) { let cs = PIECES[p].cells.map(c => c.slice()); const n = PIECES[p].n; for (let i = 0; i < r; i++) cs = cs.map(([x, y]) => [n - 1 - y, x]); return cs; }
function drawBale(x, y, tex, ghost) { // one 12x12 square bale; textures tell pieces apart on a 1-bit screen
  const C = BS.C;
  if (ghost) { for (let i = 0; i < C; i += 2) { G.px(x + i, y); G.px(x + i, y + C - 1); G.px(x, y + i); G.px(x + C - 1, y + i); } return; }
  G.rect(x, y, C, C);
  switch (tex) {
    case 0: G.fill(x + 2, y + 2, C - 4, C - 4, 1); G.vline(x + 4, y + 2, y + C - 3, 0); G.vline(x + 7, y + 2, y + C - 3, 0); break; // dark bale, twine
    case 1: G.vline(x + 4, y + 1, y + C - 2); G.vline(x + 7, y + 1, y + C - 2); break; // light bale, twine
    case 2: G.pat(x + 2, y + 2, C - 4, C - 4, 'checker'); break;
    case 3: for (let i = 2; i < C - 2; i += 2) G.hline(x + 2, x + C - 3, y + i); break;
    case 4: for (let i = 0; i < C - 4; i++) { G.px(x + 2 + i, y + 2 + i); G.px(x + 2 + i, y + C - 3 - i); } break;
    case 5: G.rect(x + 3, y + 3, C - 6, C - 6); G.px(x + 5, y + 5); G.px(x + 6, y + 6); break;
    case 6: G.pat(x + 2, y + 2, C - 4, C - 4, 'light'); G.vline(x + 5, y + 1, y + C - 2); break;
  }
}
const STACKER = {
  state: 'title', t: 0,
  start() { this.state = 'title'; this.t = 0; this.hi = KIT.hi('stacker'); this.paused = false; this.quitArm = 0; },
  stop() { KIT.saveHi('stacker', this.score || 0); },
  newGame() {
    Object.assign(this, { state: 'play', score: 0, lines: 0, level: 1, bag: [], grid: Array.from({ length: BS.ROWS }, () => new Array(BS.COLS).fill(-1)), hold: null, canHold: true, clearing: null, das: 0, dasKey: null, fallT: 0, lockT: 0, pieces: 0, tetrises: 0 });
    this.next = this.draw7(); this.spawn();
    SND.seq([NOTE(67), NOTE(72), NOTE(76)], 0.09, 'square', 0.4);
  },
  draw7() { if (!this.bag.length) { this.bag = Object.keys(PIECES); for (let i = this.bag.length - 1; i > 0; i--) { const j = rndi(0, i); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } return this.bag.pop(); },
  spawn(type) {
    const p = type || this.next; if (!type) this.next = this.draw7();
    this.cur = { p, r: 0, x: p === 'O' ? 4 : 3, y: p === 'I' ? -1 : 0 };
    this.lockT = 0; this.fallT = 0; this.pieces++; this.resets = 0; this.lowest = this.cur.y;
    if (!this.fits(this.cur.x, this.cur.y, this.cur.r)) this.gameOver();
  },
  fits(x, y, r, p = this.cur.p) {
    for (const [cx, cy] of rotCells(p, r)) { const gx = x + cx, gy = y + cy; if (gx < 0 || gx >= BS.COLS || gy >= BS.ROWS) return false; if (gy >= 0 && this.grid[gy][gx] >= 0) return false; }
    return true;
  },
  gravity() { return Math.max(0.05, 0.85 * Math.pow(0.82, this.level - 1)); }, // seconds per row
  move(dx) { if (this.fits(this.cur.x + dx, this.cur.y, this.cur.r)) { this.cur.x += dx; this.touch(); SND.tone(500, 0.02, 'square', 0, 0.2); return true; } return false; },
  rotate(dir) {
    const r = (this.cur.r + (dir > 0 ? 1 : 3)) % 4;
    for (const [kx, ky] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]]) if (this.fits(this.cur.x + kx, this.cur.y + ky, r)) { this.cur.x += kx; this.cur.y += ky; this.cur.r = r; this.touch(); SND.tone(800, 0.03, 'square', 0, 0.25); return; }
  },
  touch() { if (this.resets < 15) { this.lockT = 0; this.resets++; } }, // limited lock-delay resets
  ghostY() { let y = this.cur.y; while (this.fits(this.cur.x, y + 1, this.cur.r)) y++; return y; },
  hardDrop() { const y = this.ghostY(); this.score += (y - this.cur.y) * 2; this.cur.y = y; this.lock(); },
  holdPiece() {
    if (!this.canHold) return; const p = this.cur.p;
    if (this.hold) { const h = this.hold; this.hold = p; this.spawn(h); this.pieces--; } else { this.hold = p; this.spawn(); this.pieces--; }
    this.canHold = false; SND.tone(600, 0.05);
  },
  lock() {
    for (const [cx, cy] of rotCells(this.cur.p, this.cur.r)) { const gy = this.cur.y + cy; if (gy < 0) return this.gameOver(); this.grid[gy][this.cur.x + cx] = PIECES[this.cur.p].tex; }
    SND.tone(220, 0.05, 'square', 0, 0.4);
    this.canHold = true;
    const full = []; this.grid.forEach((row, i) => { if (row.every(v => v >= 0)) full.push(i); });
    if (full.length) { this.clearing = { rows: full, t: 0.35 }; this.cur = null; return; }
    this.spawn();
  },
  finishClear() {
    const n = this.clearing.rows.length;
    this.grid = this.grid.filter((_, i) => !this.clearing.rows.includes(i));
    while (this.grid.length < BS.ROWS) this.grid.unshift(new Array(BS.COLS).fill(-1));
    this.score += [0, 100, 300, 500, 800][n] * this.level; this.lines += n; if (n === 4) this.tetrises++;
    const lvl = 1 + Math.floor(this.lines / 10); if (lvl > this.level) { this.level = lvl; this.say('LEVEL ' + lvl); SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84)], 0.07); }
    if (n === 4) this.say('FULL LOFT! 4 ROWS');
    this.clearing = null; this.spawn();
  },
  say(m) { this.msg = m; this.msgT = 1.5; },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) { if (k === this.dasKey) this.dasKey = null; return; }
    if (this.state === 'title') { if (k === '5' || k === 'RUN' || k === '2') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused || !this.cur) return;
    if (k === '4' || k === '6') { this.move(k === '4' ? -1 : 1); this.dasKey = k; this.das = 0.17; }
    else if (k === 'A' || k === '5' || k === 'RUN') this.rotate(1);
    else if (k === 'B') this.rotate(-1);
    else if (k === '2' || k === 'C' || k === 'INFO') this.hardDrop();
    else if (k === 'D' || k === '0') this.holdPiece();
  },
  update(dt) {
    KIT.tick(this, dt); if (this.msgT > 0) this.msgT -= dt;
    if (this.state !== 'play' || this.paused) return;
    if (this.clearing) { this.clearing.t -= dt; if (this.clearing.t <= 0) this.finishClear(); return; }
    if (!this.cur) return;
    if (this.dasKey && IN.isDown(this.dasKey)) { this.das -= dt; while (this.das <= 0) { this.das += 0.05; this.move(this.dasKey === '4' ? -1 : 1); } }
    const soft = IN.isDown('8');
    this.fallT += dt / (soft ? Math.min(0.05, this.gravity()) : this.gravity()); // rows to fall; soft drop = 20 rows/s
    while (this.fallT >= 1) {
      this.fallT -= 1;
      if (this.fits(this.cur.x, this.cur.y + 1, this.cur.r)) { this.cur.y++; if (soft) this.score += 1; if (this.cur.y > this.lowest) { this.lowest = this.cur.y; this.resets = 0; } }
      else { this.fallT = 0; break; }
    }
    if (!this.fits(this.cur.x, this.cur.y + 1, this.cur.r)) { this.lockT += dt; if (this.lockT > 0.5) this.lock(); }
  },
  gameOver() { this.state = 'over'; this.t = 0; this.cur = null; this.newHi = KIT.saveHi('stacker', this.score); this.hi = Math.max(this.hi, this.score); SND.seq([NOTE(64), NOTE(60), NOTE(57), NOTE(52)], 0.18, 'triangle', 0.5); },
  // ---------- draw ----------
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('LOFT FULL', 'The bales reached the rafters.', [['Score', this.score], ['Rows loaded', this.lines], ['Level', this.level], ['4-row loads', this.tetrises], ['Bales stacked', this.pieces * 4]], this.newHi, this.t);
    G.clear(0); header('RUN', 'LEVEL ' + this.level, 'Bale Stacker');
    const C = BS.C, x0 = BS.X0, y0 = BS.Y0;
    // barn loft walls
    G.fill(x0 - 4, y0 - 6, 2, BS.ROWS * C + 8, 1); G.fill(x0 + BS.COLS * C + 2, y0 - 6, 2, BS.ROWS * C + 8, 1); G.fill(x0 - 4, y0 + BS.ROWS * C + 1, BS.COLS * C + 8, 2, 1);
    for (let y = y0; y < y0 + BS.ROWS * C; y += 24) { G.px(x0 - 1, y); G.px(x0 + BS.COLS * C, y); }
    for (let r = 0; r < BS.ROWS; r++) for (let c = 0; c < BS.COLS; c++) {
      const v = this.grid[r][c]; const x = x0 + c * C, y = y0 + r * C;
      if (v >= 0) { if (this.clearing && this.clearing.rows.includes(r)) { if (((this.t * 16) | 0) % 2) G.fill(x, y, C, C, 1); } else drawBale(x, y, v); }
      else if ((r + c) % 2 === 0) G.px(x + 6, y + 6);
    }
    if (this.cur) {
      const gy = this.ghostY(), tex = PIECES[this.cur.p].tex;
      for (const [cx, cy] of rotCells(this.cur.p, this.cur.r)) { if (gy + cy >= 0) drawBale(x0 + (this.cur.x + cx) * C, y0 + (gy + cy) * C, tex, true); }
      for (const [cx, cy] of rotCells(this.cur.p, this.cur.r)) { if (this.cur.y + cy >= 0) drawBale(x0 + (this.cur.x + cx) * C, y0 + (this.cur.y + cy) * C, tex); }
    }
    // side panel (INFO-style rows) — x 136..206
    const px = 136, pw = 70;
    G.text('NEXT', px, 26, 's'); G.rect(px, 38, pw, 34); this.mini(this.next, px + pw / 2, 55);
    G.text('HOLD', px, 76, 's'); G.rect(px, 88, pw, 34); if (this.hold) this.mini(this.hold, px + pw / 2, 105, !this.canHold);
    KIT.valueRow('Score', this.score, px, 128, pw);
    KIT.valueRow('Rows', this.lines, px, 158, pw);
    KIT.valueRow('Level', this.level, px, 188, pw);
    KIT.valueRow('High', Math.max(this.hi, this.score), px, 218, pw);
    G.text('Speed', px, 250, 's'); KIT.segbar(px, 262, 8, Math.min(1, this.level / 15), 9);
    // softkeys
    KIT.soft(0, '', 'cycle'); KIT.soft(1, '', 'cycle'); KIT.soft(2, '', 'down'); KIT.soft(3, '', 'H');
    G.text('R', ICON_X + 12, SK_Y(0) + 14, 's'); G.text('L', ICON_X + 12, SK_Y(1) + 14, 's');
    if (this.msgT > 0) G.label(this.msg, 66, 150, 'b', 'center');
    KIT.overlays(this);
  },
  mini(p, cx, cy, dim) { // small preview
    const cs = rotCells(p, 0), s = 8, xs = cs.map(c => c[0]), ys = cs.map(c => c[1]);
    const w = (Math.max(...xs) - Math.min(...xs) + 1) * s, h = (Math.max(...ys) - Math.min(...ys) + 1) * s;
    for (const [x, y] of cs) { const xx = cx - w / 2 + (x - Math.min(...xs)) * s, yy = cy - h / 2 + (y - Math.min(...ys)) * s; if (dim) G.rect(xx, yy, s - 1, s - 1); else { G.fill(xx, yy, s - 1, s - 1, 1); G.vline(xx + 3, yy + 1, yy + s - 3, 0); } }
  },
  drawTitle() {
    let y = KIT.title('BALE', 'STACKER', [], this.hi, this.t);
    for (let i = 0; i < 7; i++) drawBale(78 + i * 12, y, i); y += 22;
    y = wrapText('Stack square bales in the loft. Fill a row wall to wall and it gets hauled out.', 14, y, 212, 'm', 15) + 6;
    [['4 / 6', 'move'], ['RUN, 5 or A', 'turn right'], ['B', 'turn left'], ['8', 'drop faster'], ['INFO, 2 or C', 'drop now'], ['0 or D', 'hold a bale']]
      .forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

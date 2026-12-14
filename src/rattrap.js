// ===== RAT TRAP: Rodent's Revenge in the barn. You're the cat; push hay bales to box the rats in =====
// Bales slide in a line when you push them. A rat with nowhere to go is trapped; trap them all and they
// turn into corn for you to eat. 2 4 6 8 (and 1 3 7 9) move.
'use strict';
const RT = { C: 13, R: 15, S: 15, X: 6, Y: 26 };
const RATTRAP = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('rattrap') }); },
  stop() { },
  newGame() { Object.assign(this, { state: 'play', level: 1, lives: 3, score: 0 }); this.setup(); },
  setup() {
    const g = new Uint8Array(RT.C * RT.R); // 0 open, 1 bale, 2 post, 3 corn
    for (let y = 0; y < RT.R; y++) for (let x = 0; x < RT.C; x++) {
      const edge = x === 0 || y === 0 || x === RT.C - 1 || y === RT.R - 1, inner = x >= 2 && y >= 2 && x <= RT.C - 3 && y <= RT.R - 3;
      g[y * RT.C + x] = edge ? 2 : inner ? 1 : 0;
    }
    for (let i = 0; i < Math.min(14, this.level * 2); i++) { const x = rndi(2, RT.C - 3), y = rndi(2, RT.R - 3); g[y * RT.C + x] = 2; }
    this.cx = RT.C >> 1; this.cy = RT.R >> 1; g[this.cy * RT.C + this.cx] = 0;
    Object.assign(this, { g, rats: [], wave: 0, moveT: 1.2, clock: 0, dieT: 0 });
    this.spawn();
  },
  spawn() {
    this.wave++;
    const n = Math.min(6, this.level + Math.floor(this.wave / 2));
    for (let i = 0; i < n; i++) {
      let x, y, k = 0; do { const side = rndi(0, 3); x = side === 0 ? 1 : side === 1 ? RT.C - 2 : rndi(1, RT.C - 2); y = side === 2 ? 1 : side === 3 ? RT.R - 2 : rndi(1, RT.R - 2); k++; } while ((this.at(x, y) !== 0 || this.ratAt(x, y) || Math.abs(x - this.cx) + Math.abs(y - this.cy) < 5) && k < 200);
      this.rats.push({ x, y, stuck: 0 });
    }
    SND.seq([NOTE(84), NOTE(88), NOTE(84)], 0.05);
  },
  at(x, y) { return x < 0 || y < 0 || x >= RT.C || y >= RT.R ? 2 : this.g[y * RT.C + x]; },
  set(x, y, v) { this.g[y * RT.C + x] = v; },
  ratAt(x, y) { return this.rats.find(r => r.x === x && r.y === y); },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused || this.dieT > 0) return;
    const d = { 2: [0, -1], 8: [0, 1], 4: [-1, 0], 6: [1, 0], 1: [-1, -1], 3: [1, -1], 7: [-1, 1], 9: [1, 1] }[k]; if (!d) return;
    const nx = this.cx + d[0], ny = this.cy + d[1], c = this.at(nx, ny);
    if (this.ratAt(nx, ny)) return this.bit();
    if (c === 2) return;
    if (c === 1) { // push the whole line of bales if there's room at the end
      let ex = nx, ey = ny; while (this.at(ex, ey) === 1) { ex += d[0]; ey += d[1]; }
      if (this.at(ex, ey) === 2 || this.at(ex, ey) === 3 || this.ratAt(ex, ey)) { SND.tone(120, 0.04); return; }
      this.set(ex, ey, 1); this.set(nx, ny, 0); SND.noise(0.05, 0.3, 0, 900);
    }
    if (c === 3) { this.set(nx, ny, 0); this.score += 100; SND.seq([NOTE(79), NOTE(84)], 0.05); }
    this.cx = nx; this.cy = ny;
  },
  bit() {
    this.lives--; this.dieT = 1.4; SND.seq([NOTE(70), NOTE(64), NOTE(58)], 0.12);
    if (this.lives <= 0) { this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('rattrap', this.score); this.hi = Math.max(this.hi, this.score); }
  },
  free(r) { // squares a rat could step to
    const out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const x = r.x + dx, y = r.y + dy, c = this.at(x, y); if ((c === 0 || c === 3) && !this.ratAt(x, y)) out.push([x, y]); }
    return out;
  },
  update(dt) {
    KIT.tick(this, dt);
    if (this.state !== 'play' || this.paused) return;
    if (this.dieT > 0) { this.dieT -= dt; if (this.dieT <= 0) { this.rats.forEach(r => { if (Math.abs(r.x - this.cx) + Math.abs(r.y - this.cy) < 4) { r.x = 1; r.y = 1 + (r.y % (RT.R - 2)); } }); } return; }
    this.clock += dt; this.moveT -= dt;
    if (this.moveT > 0) return;
    this.moveT = Math.max(0.28, 0.75 - this.level * 0.05);
    let allStuck = this.rats.length > 0;
    for (const r of this.rats) {
      const f = this.free(r);
      if (!f.length) { r.stuck++; continue; }
      r.stuck = 0; allStuck = false;
      if (Math.max(Math.abs(r.x - this.cx), Math.abs(r.y - this.cy)) === 1) { this.bit(); return; }
      f.sort((a, b) => Math.hypot(a[0] - this.cx, a[1] - this.cy) - Math.hypot(b[0] - this.cx, b[1] - this.cy));
      const [x, y] = Math.random() < 0.85 ? f[0] : pick(f); r.x = x; r.y = y;
    }
    if (allStuck) { // every rat boxed in: they turn to corn
      for (const r of this.rats) this.set(r.x, r.y, 3);
      this.score += this.rats.length * 50; this.rats = []; SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84)], 0.08);
      if (this.wave >= 3) { this.score += Math.max(0, 600 - Math.round(this.clock) * 2); this.level++; this.setup(); } else this.spawn();
    }
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('THE RATS WON', 'Out of lives on level ' + this.level + '.', [['Score', this.score], ['Level', this.level]], this.newHi, this.t);
    header('RUN', 'LEVEL ' + this.level, 'Rat Trap');
    for (let y = 0; y < RT.R; y++) for (let x = 0; x < RT.C; x++) {
      const c = this.g[y * RT.C + x], X = RT.X + x * RT.S, Y = RT.Y + y * RT.S, S = RT.S;
      if (c === 1) { G.rect(X + 1, Y + 1, S - 2, S - 2); for (let yy = Y + 3; yy < Y + S - 2; yy += 3) G.hline(X + 3, X + S - 4, yy); G.vline(X + 5, Y + 1, Y + S - 2, 0); G.vline(X + 9, Y + 1, Y + S - 2, 0); }
      else if (c === 2) { G.fill(X + 1, Y + 1, S - 2, S - 2, 1); G.pat(X + 3, Y + 3, S - 6, S - 6, 'checker'); }
      else if (c === 3) { G.fillCircle(X + 7, Y + 7, 3, 1); G.px(X + 7, Y + 3); G.px(X + 7, Y + 11); }
    }
    for (const r of this.rats) { const X = RT.X + r.x * RT.S, Y = RT.Y + r.y * RT.S, f = r.x >= this.cx ? -1 : 1; G.fill(X + 3, Y + 6, 9, 5, 1); G.fillCircle(X + 7 + f * 4, Y + 7, 2, 1); G.px(X + 7 + f * 6, Y + 5); G.line(X + 7 - f * 4, Y + 9, X + 7 - f * 7, Y + 12); if (r.stuck) G.px(X + 7 + f * 4, Y + 7, 0); }
    // the cat
    const X = RT.X + this.cx * RT.S, Y = RT.Y + this.cy * RT.S;
    if (!(this.dieT > 0 && ((this.t * 8) | 0) % 2)) { G.fillCircle(X + 7, Y + 8, 5, 1); G.tri(X + 2, Y + 6, X + 3, Y + 1, X + 6, Y + 4); G.tri(X + 12, Y + 6, X + 11, Y + 1, X + 8, Y + 4); G.px(X + 5, Y + 7, 0); G.px(X + 9, Y + 7, 0); }
    const y = 256; rule(y - 4);
    G.text('Score ' + this.score, 4, y, 'b'); G.text('Wave ' + this.wave + ' of 3', 202, y + 2, 's', 1, 'right');
    G.text('Lives', 4, y + 22, 's'); for (let i = 0; i < this.lives; i++) G.fillCircle(42 + i * 12, y + 28, 4, 1);
    G.text('Push bales to box the rats in', 4, y + 38, 's');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('RAT', 'TRAP', [], this.hi, this.t);
    y = wrapText('You\'re the barn cat. Rats come in from the edges. Push the hay bales (a whole row slides at once) to box them in. Trap every rat and they turn to corn. Don\'t let one bite you.', 12, y, 216, 'm', 15) + 6;
    [['2 4 6 8', 'move / push'], ['1 3 7 9', 'diagonals'], ['Posts', 'don\'t move']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

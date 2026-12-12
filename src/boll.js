// ===== BOLL PATROL: Pac-Man in a cotton field. Pick every boll; weevils chase you; spray turns the tables =====
'use strict';
const BP = { C: 12, X0: 1, Y0: 23 };
const BP_MAZE = [
  '#################',
  '#.......#.......#',
  '#o##.##.#.##.##o#',
  '#...............#',
  '#.##.#.###.#.##.#',
  '#....#..#..#....#',
  '####.##.#.##.####',
  '####.#.....#.####',
  '####.#.#-#.#.####',
  '#....#.# #.#....#',
  '#.##.#.###.#.##.#',
  '#.#...........#.#',
  '#.#.##.###.##.#.#',
  '#...#...#...#...#',
  '###.#.#.#.#.#.###',
  '#.....#...#.....#',
  '#o###.#.#.#.###o#',
  '#...............#',
  '#################',
];
const BP_D = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
const BOLL = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('boll') }); },
  stop() { KIT.saveHi('boll', this.score || 0); },
  newGame() { Object.assign(this, { score: 0, lives: 3, level: 1, extra: false }); this.newLevel(); },
  newLevel() {
    this.cells = BP_MAZE.map(r => [...r]);
    this.left = this.cells.flat().filter(ch => ch === '.' || ch === 'o').length;
    this.sprays = 1; this.module = null; this.moduleDone = 0;
    this.reset(); this.say('LEVEL ' + this.level, 1.6);
    SND.seq([NOTE(64), NOTE(67), NOTE(72), NOTE(76), NOTE(72), NOTE(76)], 0.1, 'square', 0.4);
  },
  reset() {
    Object.assign(this, { state: 'play', fright: 0, chain: 0, dieT: 0, readyT: 1.6, chomp: 0 });
    this.p = { c: 8, r: 11, dir: 3, want: 3, prog: 0, moving: true };
    this.weevils = [0, 1, 2].map(i => ({ c: 8, r: 9, dir: 0, prog: 0, mode: 'pen', penT: i * 4 + 1, kind: i, eyes: false }));
  },
  say(m, t = 1.5) { this.msg = m; this.msgT = t; },
  wall(c, r, ghost) { const ch = (this.cells[r] || [])[c]; return ch === undefined || ch === '#' || (ch === '-' && !ghost); },
  speeds() { const L = this.level; return { p: Math.min(8, 6 + L * 0.25), w: Math.min(7.6, 5 + L * 0.35), f: 3.4 }; },
  // ---------- keys ----------
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN' || k === '2') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused) return;
    const d = { '2': 0, '6': 1, '8': 2, '4': 3 }[k];
    if (d !== undefined) { this.p.want = d; if (d === (this.p.dir + 2) % 4 && this.p.moving && this.p.prog > 0) this.turnAround(); return; }
    if ((k === 'RUN' || k === '5' || k === 'A') && !this.dieT) { if (this.sprays > 0) { this.sprays--; this.spray(); } else { SND.tone(150, 0.08); this.say('NO SPRAY LEFT', 0.8); } }
  },
  turnAround() { const p = this.p, D = BP_D[p.dir]; p.c += D[0]; p.r += D[1]; p.prog = 1 - p.prog; p.dir = (p.dir + 2) % 4; },
  spray() {
    this.fright = Math.max(2.5, 8 - this.level * 0.6); this.chain = 0;
    for (const w of this.weevils) if (w.mode === 'run') { w.dir = (w.dir + 2) % 4; w.prog = 1 - w.prog; const D = BP_D[(w.dir + 2) % 4]; w.c += D[0]; w.r += D[1]; }
    SND.tone(300, 0.5, 'sawtooth', 0, 0.35, 900);
  },
  // ---------- update ----------
  update(dt) {
    KIT.tick(this, dt);
    if (this.msgT > 0) this.msgT -= dt;
    if (this.state !== 'play' || this.paused) return;
    if (this.readyT > 0) { this.readyT -= dt; return; }
    if (this.dieT) { this.dieT -= dt; if (this.dieT <= 0) { this.dieT = 0; if (--this.lives < 0) return this.gameOver(); this.reset(); } return; }
    if (this.clearT) { this.clearT -= dt; if (this.clearT <= 0) { this.clearT = 0; this.level++; this.newLevel(); } return; }
    const S = this.speeds();
    if (this.fright > 0) { this.fright -= dt; if (this.fright <= 0) this.chain = 0; }
    this.movePlayer(S.p * dt);
    for (const w of this.weevils) this.moveWeevil(w, dt, S);
    this.hits();
    // a cotton module shows up twice a level for a bonus
    if (!this.module && this.moduleDone < 2 && this.left < (this.moduleDone ? 50 : 110)) { this.module = { t: 9 }; this.moduleDone++; }
    if (this.module) { this.module.t -= dt; if (this.module.t <= 0) this.module = null; }
    if (!this.extra && this.score >= 10000) { this.extra = true; this.lives++; this.say('EXTRA TRACTOR'); SND.seq([NOTE(84), NOTE(88), NOTE(91)], 0.08); }
  },
  movePlayer(step) {
    const p = this.p;
    if (!p.moving) { // stopped against a wall: go as soon as an open way is pressed
      const D = BP_D[p.want]; if (!this.wall(p.c + D[0], p.r + D[1])) { p.dir = p.want; p.moving = true; } else return;
    }
    p.prog += step;
    while (p.prog >= 1) {
      const D = BP_D[p.dir]; p.c += D[0]; p.r += D[1]; p.prog -= 1;
      this.eat(p.c, p.r);
      const W = BP_D[p.want];
      if (!this.wall(p.c + W[0], p.r + W[1])) p.dir = p.want;
      const N = BP_D[p.dir];
      if (this.wall(p.c + N[0], p.r + N[1])) { p.prog = 0; p.moving = false; break; }
    }
  },
  eat(c, r) {
    const ch = this.cells[r][c];
    if (ch === '.') { this.cells[r][c] = ' '; this.left--; this.score += 10; this.chomp ^= 1; SND.tone(this.chomp ? 700 : 520, 0.035, 'triangle', 0, 0.35); }
    else if (ch === 'o') { this.cells[r][c] = ' '; this.left--; this.score += 50; this.spray(); }
    if (this.module && c === 8 && r === 11) { this.score += 500; this.module = null; this.say('MODULE +500'); SND.seq([NOTE(76), NOTE(84)], 0.07); }
    if (this.left <= 0) { this.clearT = 2; this.score += 1000; this.say('FIELD PICKED! +1000', 2); SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84), NOTE(88)], 0.09); }
  },
  moveWeevil(w, dt, S) {
    if (w.mode === 'pen') { w.penT -= dt; if (w.penT <= 0) { w.mode = 'run'; w.c = 8; w.r = 8; w.dir = 0; w.prog = 0; } return; }
    const speed = w.eyes ? 11 : this.fright > 0 ? S.f : S.w;
    w.prog += speed * dt;
    while (w.prog >= 1) {
      const D = BP_D[w.dir]; w.c += D[0]; w.r += D[1]; w.prog -= 1;
      if (w.eyes && w.c === 8 && w.r === 7) { w.eyes = false; w.mode = 'pen'; w.c = 8; w.r = 9; w.penT = 2; return; }
      // pick a way at every cell: never straight back unless it's a dead end
      const opts = [0, 1, 2, 3].filter(d => d !== (w.dir + 2) % 4 && !this.wall(w.c + BP_D[d][0], w.r + BP_D[d][1], w.eyes || (w.c === 8 && w.r === 8)) && !(BP_D[d][1] === 1 && w.c === 8 && w.r === 7 && !w.eyes));
      if (!opts.length) { w.dir = (w.dir + 2) % 4; continue; }
      let tc, tr;
      const p = this.p;
      if (w.eyes) { tc = 8; tr = 7; }
      else if (this.fright > 0) { w.dir = pick(opts); continue; }
      else if (w.kind === 0) { tc = p.c; tr = p.r; }                                       // chaser
      else if (w.kind === 1) { tc = p.c + BP_D[p.dir][0] * 4; tr = p.r + BP_D[p.dir][1] * 4; } // cuts you off
      else { const far = Math.abs(w.c - p.c) + Math.abs(w.r - p.r) > 7; tc = far ? p.c : 0; tr = far ? p.r : 18; } // wanders off when close
      opts.sort((a, b) => Math.hypot(w.c + BP_D[a][0] - tc, w.r + BP_D[a][1] - tr) - Math.hypot(w.c + BP_D[b][0] - tc, w.r + BP_D[b][1] - tr));
      w.dir = opts[0];
    }
  },
  pos(e) { const D = BP_D[e.dir]; return [e.c + D[0] * e.prog, e.r + D[1] * e.prog]; },
  hits() {
    const [px, py] = this.pos(this.p);
    for (const w of this.weevils) {
      if (w.mode !== 'run' || w.eyes) continue;
      const [wx, wy] = this.pos(w);
      if (Math.abs(wx - px) + Math.abs(wy - py) > 0.7) continue;
      if (this.fright > 0) { const pts = 200 << Math.min(3, this.chain++); this.score += pts; w.eyes = true; this.say('+' + pts, 0.8); SND.tone(400, 0.25, 'square', 0, 0.4, 1600); }
      else { this.dieT = 1.8; this.say('CAUGHT!', 1.6); SND.tone(800, 1.2, 'square', 0, 0.4, 80); return; }
    }
  },
  gameOver() { this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('boll', this.score); this.hi = Math.max(this.hi, this.score); },
  // ---------- draw ----------
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('WEEVILS WIN', 'The weevils got the last tractor.', [['Score', this.score], ['Level', this.level]], this.newHi, this.t);
    G.clear(0); header('RUN', 'LEVEL ' + this.level, 'Boll Patrol');
    const C = BP.C, X = c => BP.X0 + c * C, Y = r => BP.Y0 + r * C;
    for (let r = 0; r < BP_MAZE.length; r++) for (let c = 0; c < 17; c++) {
      const ch = this.cells[r][c], x = X(c), y = Y(r);
      if (ch === '#') { // turn-row hedges: solid, with a rounded look where they meet open ground
        G.fill(x + (this.wall(c - 1, r) ? 0 : 2), y + (this.wall(c, r - 1) ? 0 : 2), C - (this.wall(c - 1, r) ? 0 : 2) - (this.wall(c + 1, r) ? 0 : 2), C - (this.wall(c, r - 1) ? 0 : 2) - (this.wall(c, r + 1) ? 0 : 2), 1);
      } else if (ch === '-') G.hline(x, x + C - 1, y + 6);
      else if (ch === '.') { G.px(x + 6, y + 5); G.px(x + 5, y + 6); G.px(x + 7, y + 6); G.px(x + 6, y + 7); G.px(x + 6, y + 6); }
      else if (ch === 'o' && ((this.t * 3) | 0) % 2) { G.fillCircle(x + 6, y + 6, 4, 1); G.px(x + 6, y + 4, 0); }
    }
    if (this.module) { const x = X(8), y = Y(11); G.fill(x - 2, y + 2, 16, 9, 1); G.fill(x, y + 4, 12, 2, 0); }
    // weevils
    for (const w of this.weevils) {
      const [wc, wr] = this.pos(w), x = Math.round(X(wc) + 6), y = Math.round(Y(wr) + 6);
      if (w.eyes) { G.fill(x - 3, y - 1, 2, 2, 1); G.fill(x + 2, y - 1, 2, 2, 1); continue; }
      const spr = SPRITES[((this.t * 4) | 0) % 2 ? 'weevilA' : 'weevilB'];
      const scared = this.fright > 0 && w.mode === 'run', blink = scared && this.fright < 2 && ((this.t * 6) | 0) % 2;
      if (scared && !blink) { G.fill(x - 6, y - 6, 12, 12, 1); G.sprite(spr, x - 5, y - 5, 0); }
      else G.spriteHalo(spr, x - 5, y - 5);
    }
    // tractor
    if (!this.dieT || ((this.t * 8) | 0) % 2) { const [pc, pr] = this.pos(this.p), s = SPRITES.tractorDir[this.p.dir]; G.spriteHalo(s, Math.round(X(pc) + 6 - s.w / 2), Math.round(Y(pr) + 6 - s.h / 2)); }
    // footer
    const fy = BP.Y0 + 19 * C + 2; rule(fy);
    G.text('Score', 4, fy + 4, 's'); G.text(String(this.score), 90, fy + 3, 'b', 1, 'right');
    G.text('Spray', 100, fy + 4, 's'); for (let i = 0; i < Math.min(5, this.sprays); i++) G.fill(140 + i * 8, fy + 6, 5, 9, 1);
    for (let i = 0; i < Math.min(6, this.lives); i++) G.sprite(SPRITES.tractorRun, 4 + i * 16, fy + 20);
    G.text('Bolls ' + this.left, 204, fy + 22, 's', 1, 'right');
    KIT.soft(0, '', 'play');
    if (this.readyT > 0) G.label('READY', 103, Y(11) - 1, 'b', 'center');
    if (this.msgT > 0 && !(this.readyT > 0)) G.label(this.msg, 103, Y(9) - 2, 'b', 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('BOLL', 'PATROL', [], this.hi, this.t);
    y = wrapText('Pick every boll in the field while the weevils chase you. Grab a spray jug, or use your spray rig, and the weevils run.', 14, y, 212, 'm', 15) + 6;
    [['2 8 4 6', 'drive'], ['RUN', 'spray rig (1 a level)'], ['Weevil, sprayed', '200 400 800 1600'], ['Cotton module', '+500'], ['10,000 points', 'extra tractor']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 17; });
    KIT.titleFooter(this.hi, this.t);
  },
};

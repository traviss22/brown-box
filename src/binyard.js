// ===== BIN YARD: Sokoban. Push the grain carts into the shed bays; you can push, but never pull =====
// Every level was checked with a solver, so each one can be done.
'use strict';
const BY_LEVELS = [
  ['#####', '#@$.#', '#####'],
  [' ####', '##  #', '#.$ #', '#.$@#', '#.$ #', '##  #', ' ####'],
  ['#######', '#  .  #', '# #$# #', '#.$@$.#', '# #$# #', '#  .  #', '#######'],
  ['######', '#    #', '# @$ #', '#  $.#', '#   .#', '######'],
  ['#######', '#     #', '# $#$ #', '# .@. #', '#     #', '#######'],
  ['  ######', '  #    #', '### $$ #', '#  .#. #', '# @ $ .#', '#   #  #', '########'],
  ['#######', '#.  # #', '#  $  #', '#.$@$.#', '#  $  #', '#.    #', '#######'],
  ['########', '#  #   #', '# $  $ #', '#  ##  #', '#. @  .#', '########'],
  ['##########', '#    #   #', '# $$   . #', '#  # ##  #', '#@ #  $ .#', '#  . #   #', '##########'],
  ['#########', '#   #   #', '# $ . $ #', '#  ###  #', '#.  @   #', '#  ###  #', '#   $   #', '#   .   #', '#########'],
];
const BINYARD = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('binyard') }); this.pick = Math.min(this.hi, BY_LEVELS.length - 1); },
  stop() { },
  newGame() { this.load(this.pick); },
  load(n) {
    const L = BY_LEVELS[n];
    Object.assign(this, { state: 'play', lvl: n, walls: new Set(), goals: new Set(), carts: [], undo: [], moves: 0, pushes: 0, dir: 0, done: 0, restartArm: 0, t: 0 });
    this.w = Math.max(...L.map(r => r.length)); this.h = L.length;
    L.forEach((row, r) => [...row].forEach((ch, c) => {
      const k = c + ',' + r;
      if (ch === '#') this.walls.add(k);
      if ('.*+'.includes(ch)) this.goals.add(k);
      if ('$*'.includes(ch)) this.carts.push([c, r]);
      if ('@+'.includes(ch)) this.p = [c, r];
    }));
    this.cell = Math.min(20, Math.floor(200 / this.w), Math.floor(226 / this.h));
    this.ox = Math.floor((206 - this.w * this.cell) / 2); this.oy = 26 + Math.floor((226 - this.h * this.cell) / 2);
    SND.seq([NOTE(67), NOTE(72)], 0.08, 'square', 0.4);
  },
  cartAt(c, r) { return this.carts.findIndex(([x, y]) => x === c && y === r); },
  move(dc, dr, dir) {
    this.dir = dir;
    const [c, r] = this.p, n = [c + dc, r + dr];
    if (this.walls.has(n.join(','))) { SND.tone(150, 0.04); return; }
    const ci = this.cartAt(n[0], n[1]);
    if (ci >= 0) {
      const n2 = [n[0] + dc, n[1] + dr];
      if (this.walls.has(n2.join(',')) || this.cartAt(n2[0], n2[1]) >= 0) { SND.tone(150, 0.04); return; }
      this.undo.push({ p: this.p.slice(), carts: this.carts.map(x => x.slice()), moves: this.moves, pushes: this.pushes, dir });
      this.carts[ci] = n2; this.pushes++;
      SND.tone(this.goals.has(n2.join(',')) ? 1400 : 500, 0.05, 'square', 0, 0.4);
    } else {
      this.undo.push({ p: this.p.slice(), carts: this.carts.map(x => x.slice()), moves: this.moves, pushes: this.pushes, dir });
      SND.tone(900, 0.015, 'square', 0, 0.2);
    }
    if (this.undo.length > 400) this.undo.shift();
    this.p = n; this.moves++;
    if (this.carts.every(([x, y]) => this.goals.has(x + ',' + y))) this.solved();
  },
  solved() {
    this.state = 'clear'; this.t = 0;
    const best = STORE.get('binyard.best', {}), k = this.lvl + 1, prev = best[k];
    this.newBest = !prev || this.moves < prev; if (this.newBest) { best[k] = this.moves; STORE.set('binyard.best', best); }
    KIT.saveHi('binyard', this.lvl + 1); this.hi = Math.max(this.hi, this.lvl + 1);
    SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84), NOTE(88)], 0.08, 'square', 0.5);
  },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') {
      if (k === '4' || k === '6') { this.pick = clamp(this.pick + (k === '6' ? 1 : -1), 0, Math.min(this.hi, BY_LEVELS.length - 1)); SND.click(); }
      else if (k === '5' || k === 'RUN' || k === 'A') this.newGame();
      return;
    }
    if (this.state === 'clear') { if (this.t > 0.8) { if (this.lvl + 1 < BY_LEVELS.length) { this.pick = this.lvl + 1; this.load(this.lvl + 1); } else { this.state = 'over'; this.t = 0; } } return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused) return;
    if (k === '2') this.move(0, -1, 0); else if (k === '6') this.move(1, 0, 1); else if (k === '8') this.move(0, 1, 2); else if (k === '4') this.move(-1, 0, 3);
    else if (k === 'RUN' || k === '0' || k === 'A') { const u = this.undo.pop(); if (u) { Object.assign(this, { p: u.p, carts: u.carts, moves: u.moves, pushes: u.pushes, dir: u.dir }); SND.tone(700, 0.03); } }
    else if (k === 'INFO' || k === 'B') { if (this.restartArm > 0) this.load(this.lvl); else this.restartArm = 2; }
  },
  update(dt) { KIT.tick(this, dt); if (this.restartArm > 0) this.restartArm -= dt; },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('ALL YARDS CLEAR', 'Every cart in every yard is in the shed.', [['Yards cleared', BY_LEVELS.length], ['Last yard moves', this.moves], ['Pushes', this.pushes]], false, this.t);
    G.clear(0); header('RUN', 'YARD ' + (this.lvl + 1), 'Bin Yard');
    const C = this.cell, X = c => this.ox + c * C, Y = r => this.oy + r * C;
    for (const k of this.walls) { const [c, r] = k.split(',').map(Number), x = X(c), y = Y(r); G.fill(x, y, C, C, 1); for (let yy = 2; yy < C; yy += 4) G.hline(x + ((yy >> 2) % 2) * 3, x + C - 1, y + yy, 0); } // fence boards
    for (const k of this.goals) { const [c, r] = k.split(',').map(Number), x = X(c), y = Y(r); for (let i = 2; i < C - 2; i += 2) { G.px(x + i, y + 2); G.px(x + i, y + C - 3); G.px(x + 2, y + i); G.px(x + C - 3, y + i); } }
    for (const [c, r] of this.carts) { // grain cart: box on two wheels, filled once it's parked in a bay
      const x = X(c), y = Y(r), home = this.goals.has(c + ',' + r), m = Math.max(2, C >> 3);
      home ? G.fill(x + m, y + m, C - m * 2, C - m * 2 - 3, 1) : G.rect(x + m, y + m, C - m * 2, C - m * 2 - 3);
      if (!home) { G.line(x + m, y + m, x + C - m - 1, y + C - m - 4); }
      G.fillCircle(x + m + 2, y + C - m - 2, 2, 1); G.fillCircle(x + C - m - 3, y + C - m - 2, 2, 1);
    }
    const s = SPRITES.tractorDir[this.dir]; G.spriteHalo(s, X(this.p[0]) + (C - s.w) / 2, Y(this.p[1]) + (C - s.h) / 2);
    const fy = 258; rule(fy);
    const left = this.carts.filter(([c, r]) => !this.goals.has(c + ',' + r)).length;
    G.text('Moves', 4, fy + 4, 's'); G.text(String(this.moves), 64, fy + 3, 'b', 1, 'right');
    G.text('Pushes', 74, fy + 4, 's'); G.text(String(this.pushes), 146, fy + 3, 'b', 1, 'right');
    G.text('Left', 156, fy + 4, 's'); G.text(String(left), 204, fy + 3, 'b', 1, 'right');
    const best = STORE.get('binyard.best', {})[this.lvl + 1];
    G.text(best ? 'Best ' + best + ' moves' : 'First try', 4, fy + 20, 's'); G.text('RUN undo  INFO x2 restart', 204, fy + 20, 's', 1, 'right');
    KIT.soft(0, '', 'back');
    KIT.soft(1, '', 'cycle');
    if (this.restartArm > 0) G.label('INFO again to restart', 104, 140, 'b', 'center');
    if (this.state === 'clear') { G.label('YARD CLEAR!', 104, 120, 'b', 'center'); G.label(this.moves + ' moves' + (this.newBest ? '  NEW BEST' : ''), 104, 142, 's', 'center'); if (this.t > 0.8 && ((this.t * 2) | 0) % 2) G.text('Press any key', 104, 170, 'm', 1, 'center'); }
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('BIN YARD', '', [], this.hi, this.t);
    y = wrapText('Push every grain cart into a shed bay. Tractors push, they never pull, so think before you shove one into a corner.', 14, y, 212, 'm', 15) + 6;
    [['2 8 4 6', 'drive'], ['RUN or 0', 'undo a move'], ['INFO twice', 'start the yard over'], ['4 / 6 here', 'pick a yard']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 17; });
    y += 4; G.text('Yard', 14, y, 'b');
    for (let i = 0; i < BY_LEVELS.length; i++) { const x = 60 + i * 16, on = i === this.pick, open = i <= this.hi; on ? G.fill(x, y, 14, 16, 1) : open ? G.rect(x, y, 14, 16) : null; G.text(String(i + 1), x + 7, y, 's', on ? 0 : 1, 'center'); }
    if (((this.t * 2) | 0) % 2 === 0) { G.text('Press', 52, 278, 'm'); boxed('RUN', 94, 277, 'm'); G.text('or 5 to start', 132, 278, 'm'); }
    G.text('YARDS CLEARED  ' + this.hi + ' of ' + BY_LEVELS.length, 120, 300, 's', 1, 'center');
  },
};

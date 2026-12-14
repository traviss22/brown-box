// ===== FENCE LINE: two tractors stringing fence; hit any fence and you lose the round. First to 3. =====
// Player 1 steers with 2 4 6 8. Against the box, or two players: player 2 turns left with A and right with B.
'use strict';
const FL = { C: 116, R: 134, S: 2, X: 4, Y: 32, DIRS: [[0, -1], [1, 0], [0, 1], [-1, 0]] }; // up right down left
const FENCE = {
  state: 'title', t: 0, two: false,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('fence') }); },
  stop() { },
  newGame() { Object.assign(this, { wins: [0, 0], score: 0, round: 0 }); this.newRound(); },
  newRound() {
    this.round++;
    Object.assign(this, { state: 'ready', t: 0, g: new Uint8Array(FL.C * FL.R), step: 0, acc: 0, crash: null, ticks: 0,
      p: [{ x: 28, y: FL.R >> 1, d: 1, nd: 1, alive: true }, { x: FL.C - 29, y: FL.R >> 1, d: 3, nd: 3, alive: true }] });
    this.p.forEach((q, i) => this.mark(q.x, q.y, i + 1));
    // a few fence posts in the middle from round 2 on
    for (let i = 0; i < (this.round - 1) * 3; i++) { const x = rndi(40, FL.C - 41), y = rndi(10, FL.R - 11); for (let k = 0; k < 4; k++) this.mark(x, y + k, 3); }
  },
  at(x, y) { return x < 0 || y < 0 || x >= FL.C || y >= FL.R ? 9 : this.g[y * FL.C + x]; },
  mark(x, y, v) { this.g[y * FL.C + x] = v; },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === 'A') this.two = !this.two; else if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.state === 'ready') { if (this.t > 0.4) { this.state = 'play'; this.t = 0; } }
    if (this.state === 'point') { if (this.t > 1) { if (Math.max(...this.wins) >= 3) this.end(); else this.newRound(); } return; }
    const want = { 2: 0, 6: 1, 8: 2, 4: 3 }[k], a = this.p[0];
    if (want !== undefined && (want + 2) % 4 !== a.d) a.nd = want;
    if (this.two) { const b = this.p[1]; if (k === 'A') b.nd = (b.d + 3) % 4; if (k === 'B') b.nd = (b.d + 1) % 4; }
  },
  room(x, y, cap) { // how many open cells can be reached from here (flood fill, capped)
    const seen = new Uint8Array(FL.C * FL.R), st = [[x, y]]; let n = 0;
    seen[y * FL.C + x] = 1;
    while (st.length && n < cap) { const [cx, cy] = st.pop(); n++;
      for (const [dx, dy] of FL.DIRS) { const nx = cx + dx, ny = cy + dy; if (this.at(nx, ny) || seen[ny * FL.C + nx]) continue; seen[ny * FL.C + nx] = 1; st.push([nx, ny]); } }
    return n;
  },
  think() {
    const b = this.p[1], a = this.p[0]; let best = -1, bd = b.d;
    for (const turn of [0, 3, 1]) { const d = (b.d + turn) % 4, [dx, dy] = FL.DIRS[d], nx = b.x + dx, ny = b.y + dy;
      if (this.at(nx, ny)) continue;
      let v = this.room(nx, ny, 900);
      // look a little further straight ahead, and lean toward cutting the player off
      let run = 0; for (let k = 1; k <= 6 && !this.at(b.x + dx * k, b.y + dy * k); k++) run++;
      v += run * 2 + (turn === 0 ? 3 : 0) - (Math.abs(nx - a.x) + Math.abs(ny - a.y)) * 0.15 + Math.random() * 4;
      if (v > best) { best = v; bd = d; } }
    b.nd = bd;
  },
  update(dt) {
    KIT.tick(this, dt);
    if (this.state !== 'play' || this.paused) return;
    this.acc += dt; const rate = Math.max(0.028, 0.05 - this.ticks * 0.00001);
    while (this.acc >= rate && this.state === 'play') { this.acc -= rate; this.tick(); }
  },
  tick() {
    this.ticks++;
    if (!this.two) this.think();
    const next = this.p.map(q => { q.d = q.nd; const [dx, dy] = FL.DIRS[q.d]; return [q.x + dx, q.y + dy]; });
    const hit = next.map(([x, y]) => this.at(x, y) !== 0);
    if (next[0][0] === next[1][0] && next[0][1] === next[1][1]) hit[0] = hit[1] = true;
    this.p.forEach((q, i) => { q.x = next[i][0]; q.y = next[i][1]; if (!hit[i]) this.mark(q.x, q.y, i + 1); });
    if (this.ticks % 3 === 0) SND.tone(70 + (this.ticks % 6) * 4, 0.03, 'square', 0, 0.15);
    if (hit[0] || hit[1]) {
      this.state = 'point'; this.t = 0; this.crash = hit;
      if (hit[0] && !hit[1]) this.wins[1]++; else if (hit[1] && !hit[0]) { this.wins[0]++; if (!this.two) this.score += 500 + Math.floor(this.ticks / 2); }
      SND.noise(0.5, 0.7, 0, 900);
    }
  },
  end() { this.state = 'over'; this.t = 0; this.newHi = !this.two && this.score ? KIT.saveHi('fence', this.score) : false; this.hi = Math.max(this.hi, this.score); },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') { const w = this.wins[0] > this.wins[1] ? 0 : 1; return KIT.results(this.two ? 'PLAYER ' + (w + 1) + ' WINS' : w === 0 ? 'YOU WIN' : 'THE BOX WINS', 'Final ' + this.wins[0] + ' to ' + this.wins[1] + '.', this.two ? [] : [['Score', this.score]], this.newHi, this.t); }
    G.clear(0);
    header('RUN', this.wins[0] + ' - ' + this.wins[1], 'Fence Line');
    G.rect(FL.X - 2, FL.Y - 2, FL.C * FL.S + 4, FL.R * FL.S + 4); G.rect(FL.X - 1, FL.Y - 1, FL.C * FL.S + 2, FL.R * FL.S + 2, 0);
    for (let y = 0; y < FL.R; y++) for (let x = 0; x < FL.C; x++) { const v = this.g[y * FL.C + x]; if (!v) continue;
      const sx = FL.X + x * FL.S, sy = FL.Y + y * FL.S;
      if (v === 1 || v === 3) { G.px(sx, sy); G.px(sx + 1, sy); G.px(sx, sy + 1); G.px(sx + 1, sy + 1); }
      else { G.px(sx, sy); G.px(sx + 1, sy + 1); } }
    this.p.forEach((q, i) => { const sx = FL.X + q.x * FL.S - 2, sy = FL.Y + q.y * FL.S - 2, boom = this.crash && this.crash[i];
      if (boom) { const r = 4 + Math.min(8, this.t * 20); G.circle(sx + 3, sy + 3, r); G.circle(sx + 3, sy + 3, r * 0.5); }
      else { G.fill(sx, sy, 6, 6, 1); G.rect(sx + 1, sy + 1, 4, 4, 0); if (i) G.px(sx + 2, sy + 2, 1); } });
    const names = this.two ? ['Player 1', 'Player 2'] : ['You', 'The box'];
    G.text(names[0] + ' (solid)', 4, 306, 's'); G.text(names[1] + ' (dotted)', 236, 306, 's', 1, 'right');
    if (this.state === 'ready') { G.textBg('Round ' + this.round, 120, 140, 'l', 'center'); G.textBg('Any key to go', 120, 166, 's', 'center'); }
    if (this.state === 'point') { const h = this.crash, m = h[0] && h[1] ? 'Both wrecked!' : h[0] ? (this.two ? 'Player 2 takes it' : 'You hit the fence') : (this.two ? 'Player 1 takes it' : 'The box wrecked!'); G.textBg(m, 120, 140, 'l', 'center'); if (this.t > 1) G.textBg('Any key', 120, 166, 's', 'center'); }
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('FENCE', 'LINE', [], this.hi, this.t);
    y = wrapText('Two tractors stringing wire across an open field. Run into any fence, yours or theirs, and you lose the round. First to 3.', 12, y, 216, 'm', 15) + 6;
    G.text('A  Players', 14, y, 'b'); G.text(this.two ? 'Two players' : 'You vs the box', 226, y, 'b', 1, 'right'); y += 20;
    [['2 4 6 8', 'player 1 steers'], ['A / B', 'player 2 turns left / right']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

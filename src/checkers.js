// ===== CHECKERS: against the box (three levels) or two players passing it back and forth =====
// 2 4 6 8 move, 5 picks up a checker and sets it down (one hop at a time on a double jump). Jumps are forced.
'use strict';
const CK = { X0: 8, Y0: 26, S: 24 };
const CK_LEVELS = [{ name: 'EASY', depth: 1, noise: 60 }, { name: 'NORMAL', depth: 4, noise: 8 }, { name: 'HARD', depth: 6, noise: 0 }];
const ckDirs = p => p === 1 ? [[-1, -1], [-1, 1]] : p === -1 ? [[1, -1], [1, 1]] : [[-1, -1], [-1, 1], [1, -1], [1, 1]];
function ckMoves(b, side) { // side 1 = black (you, bottom), -1 = white (top). Returns full moves, jumps forced.
  const jumps = [], steps = [];
  const jumpFrom = (b, sq, p, path, caps) => {
    const r = sq >> 3, c = sq & 7; let any = false;
    for (const [dr, dc] of ckDirs(p)) {
      const mr = r + dr, mc = c + dc, tr = r + 2 * dr, tc = c + 2 * dc;
      if (tr < 0 || tr > 7 || tc < 0 || tc > 7) continue;
      const m = mr * 8 + mc, t = tr * 8 + tc;
      if (b[t] !== 0 || Math.sign(b[m]) !== -Math.sign(p) || caps.includes(m)) continue;
      any = true;
      const nb = b.slice(); nb[t] = p; nb[sq] = 0; nb[m] = 0;
      const crowned = Math.abs(p) === 1 && (tr === 0 || tr === 7) && (p === 1 ? tr === 0 : tr === 7);
      if (crowned) jumps.push({ path: path.concat(t), caps: caps.concat(m) });
      else jumpFrom(nb, t, p, path.concat(t), caps.concat(m));
    }
    if (!any && caps.length) jumps.push({ path, caps });
  };
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq]; if (!p || Math.sign(p) !== side) continue;
    jumpFrom(b, sq, p, [sq], []);
    const r = sq >> 3, c = sq & 7;
    for (const [dr, dc] of ckDirs(p)) { const tr = r + dr, tc = c + dc; if (tr >= 0 && tr < 8 && tc >= 0 && tc < 8 && b[tr * 8 + tc] === 0) steps.push({ path: [sq, tr * 8 + tc], caps: [] }); }
  }
  return jumps.length ? jumps : steps;
}
function ckApply(b, m) {
  const nb = b.slice(), from = m.path[0], to = m.path[m.path.length - 1]; let p = nb[from];
  nb[from] = 0; for (const c of m.caps) nb[c] = 0;
  if (p === 1 && to >> 3 === 0) p = 2; if (p === -1 && to >> 3 === 7) p = -2;
  nb[to] = p; return nb;
}
function ckEval(b) { // + is good for white (the box)
  let s = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq]; if (!p) continue; const r = sq >> 3, c = sq & 7, center = (c > 1 && c < 6 && r > 1 && r < 6) ? 4 : 0;
    if (p === -1) s += 100 + r * 5 + center + (r === 0 ? 6 : 0); else if (p === -2) s += 165 + center;
    else if (p === 1) s -= 100 + (7 - r) * 5 + center + (r === 7 ? 6 : 0); else s -= 165 + center;
  }
  return s;
}
function ckSearch(b, depth, side, a, bt) {
  const ms = ckMoves(b, side);
  if (!ms.length) return side === -1 ? -10000 - depth : 10000 + depth;
  if (depth === 0) return ckEval(b);
  if (side === -1) { let v = -1e9; for (const m of ms) { v = Math.max(v, ckSearch(ckApply(b, m), depth - 1, 1, a, bt)); a = Math.max(a, v); if (a >= bt) break; } return v; }
  let v = 1e9; for (const m of ms) { v = Math.min(v, ckSearch(ckApply(b, m), depth - 1, -1, a, bt)); bt = Math.min(bt, v); if (a >= bt) break; } return v;
}
const CHECKERS = {
  state: 'title', t: 0, lvl: 1, two: false,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('checkers') }); },
  stop() { },
  newGame() {
    const b = new Array(64).fill(0);
    for (let sq = 0; sq < 64; sq++) { const r = sq >> 3, c = sq & 7; if ((r + c) % 2 === 1) { if (r < 3) b[sq] = -1; if (r > 4) b[sq] = 1; } }
    Object.assign(this, { state: 'play', b, turn: 1, cur: 5 * 8 + 0, sel: [], think: 0, last: null, moves: 0, msg: '', msgT: 0 });
    this.legal = ckMoves(b, 1);
  },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === 'A') this.lvl = (this.lvl + 1) % 3; else if (k === 'B') this.two = !this.two; else if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused || (this.turn === -1 && !this.two)) return;
    const flip = this.two && this.turn === -1 ? -1 : 1; // in two-player, the keys turn around for white
    const mv = { 2: [-1, 0], 8: [1, 0], 4: [0, -1], 6: [0, 1], 1: [-1, -1], 3: [-1, 1], 7: [1, -1], 9: [1, 1] }[k];
    if (mv) { const r = clamp((this.cur >> 3) + mv[0] * flip, 0, 7), c = clamp((this.cur & 7) + mv[1] * flip, 0, 7); this.cur = r * 8 + c; return; }
    if (k === '5' || k === 'RUN' || k === 'A') this.pickOrPlace();
    if (k === 'CLR' || k === 'B') this.sel = [];
  },
  pickOrPlace() {
    const sq = this.cur, cand = this.legal.filter(m => this.sel.every((s, i) => m.path[i] === s));
    if (!this.sel.length) {
      if (this.legal.some(m => m.path[0] === sq)) { this.sel = [sq]; SND.tone(800, 0.03); }
      else if (Math.sign(this.b[sq]) === this.turn && this.legal[0].caps.length) this.say('You have to jump');
      return;
    }
    if (sq === this.sel[this.sel.length - 1] && this.sel.length === 1) { this.sel = []; return; }
    const next = cand.filter(m => m.path[this.sel.length] === sq);
    if (!next.length) { if (this.legal.some(m => m.path[0] === sq)) { this.sel = [sq]; } return; }
    this.sel.push(sq); SND.tone(this.legal[0].caps.length ? 500 : 900, 0.04);
    const done = next.find(m => m.path.length === this.sel.length);
    if (done) this.play(done);
  },
  say(m, t = 1.5) { this.msg = m; this.msgT = t; },
  play(m) {
    this.b = ckApply(this.b, m); this.last = m; this.sel = []; this.moves++;
    if (m.caps.length) SND.seq(m.caps.map((_, i) => 600 - i * 80), 0.06);
    this.turn = -this.turn; this.legal = ckMoves(this.b, this.turn);
    if (!this.legal.length) return this.end(-this.turn);
    if (this.turn === -1 && !this.two) this.think = 0.5;
  },
  cpu() {
    const L = CK_LEVELS[this.lvl]; let best = null, bv = -1e9;
    for (const m of this.legal) { const v = ckSearch(ckApply(this.b, m), L.depth - 1, 1, -1e9, 1e9) + rnd(0, L.noise); if (v > bv) { bv = v; best = m; } }
    this.play(best);
  },
  end(winner) {
    this.state = 'over'; this.t = 0; this.winner = winner;
    const left = this.b.filter(p => p > 0).length;
    this.score = winner === 1 && !this.two ? (300 + left * 50) * (this.lvl + 1) : 0;
    this.newHi = this.score ? KIT.saveHi('checkers', this.score) : false; this.hi = Math.max(this.hi, this.score);
    SND.seq(winner === 1 || this.two ? [NOTE(72), NOTE(76), NOTE(79), NOTE(84)] : [NOTE(60), NOTE(55), NOTE(48)], 0.12);
  },
  update(dt) {
    KIT.tick(this, dt); if (this.msgT > 0) this.msgT -= dt;
    if (this.state === 'play' && !this.paused && this.turn === -1 && !this.two) { this.think -= dt; if (this.think <= 0) this.cpu(); }
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') {
      const t = this.two ? (this.winner === 1 ? 'BLACK WINS' : 'WHITE WINS') : this.winner === 1 ? 'YOU WIN' : 'THE BOX WINS';
      return KIT.results(t, this.two ? 'Good game.' : this.winner === 1 ? 'Beat the box on ' + CK_LEVELS[this.lvl].name + '.' : 'It cornered you this time.', [['Moves', this.moves], ['Your checkers left', this.b.filter(p => p > 0).length], ['Score', this.score]], this.newHi, this.t);
    }
    header('RUN', this.two ? '2 PLAYER' : CK_LEVELS[this.lvl].name, 'Checkers');
    // in two-player, white sees the board from its side
    const flip = this.two && this.turn === -1, pos = sq => { const r = flip ? 7 - (sq >> 3) : sq >> 3, c = flip ? 7 - (sq & 7) : sq & 7; return [CK.X0 + c * CK.S, CK.Y0 + r * CK.S]; };
    // preview the hops picked so far
    let b = this.b;
    if (this.sel.length > 1) { const p = b[this.sel[0]]; b = b.slice(); b[this.sel[0]] = 0; b[this.sel[this.sel.length - 1]] = p; const m = this.legal.find(m => this.sel.every((s, i) => m.path[i] === s)); if (m) m.caps.slice(0, this.sel.length - 1).forEach(c => b[c] = 0); }
    G.rect(CK.X0 - 2, CK.Y0 - 2, CK.S * 8 + 4, CK.S * 8 + 4);
    for (let sq = 0; sq < 64; sq++) {
      const [x, y] = pos(sq), dark = ((sq >> 3) + (sq & 7)) % 2 === 1;
      if (dark) G.pat(x, y, CK.S, CK.S, 'light');
      const p = b[sq], cx = x + CK.S / 2, cy = y + CK.S / 2;
      if (p) {
        if (p > 0) { G.fillCircle(cx, cy, 9, 0); G.fillCircle(cx, cy, 8, 1); G.circle(cx, cy, 5, 0); }
        else { G.fillCircle(cx, cy, 9, 1); G.fillCircle(cx, cy, 8, 0); G.circle(cx, cy, 5, 1); }
        if (Math.abs(p) === 2) { const c = p > 0 ? 0 : 1; G.hline(cx - 4, cx + 4, cy + 2, c); G.px(cx - 4, cy - 2, c); G.px(cx, cy - 3, c); G.px(cx + 4, cy - 2, c); G.line(cx - 4, cy - 2, cx - 4, cy + 2, c); G.line(cx + 4, cy - 2, cx + 4, cy + 2, c); G.line(cx, cy - 3, cx, cy + 2, c); }
      }
    }
    if (this.last) for (const sq of [this.last.path[0], this.last.path[this.last.path.length - 1]]) { const [x, y] = pos(sq); G.rect(x + 1, y + 1, CK.S - 2, CK.S - 2); }
    // where the picked-up checker can go
    if (this.sel.length) { for (const m of this.legal) if (this.sel.every((s, i) => m.path[i] === s) && m.path[this.sel.length] !== undefined) { const [x, y] = pos(m.path[this.sel.length]); G.fillCircle(x + CK.S / 2, y + CK.S / 2, 3, 2); } const [x, y] = pos(this.sel[this.sel.length - 1]); G.rect(x, y, CK.S, CK.S, 2); G.rect(x + 1, y + 1, CK.S - 2, CK.S - 2, 2); }
    if (this.turn === 1 || this.two) { const [x, y] = pos(this.cur); if (((this.t * 3) | 0) % 3) { G.rect(x - 1, y - 1, CK.S + 2, CK.S + 2, 2); G.rect(x - 2, y - 2, CK.S + 4, CK.S + 4, 2); } }
    const y = 230; rule(y);
    const me = this.b.filter(p => p > 0).length, them = this.b.filter(p => p < 0).length;
    G.text(this.two ? (this.turn === 1 ? 'Black to move' : 'White to move') : this.turn === 1 ? 'Your move' : 'The box is thinking...', 6, y + 8, 'b');
    G.text('Black ' + me + '   White ' + them, 6, y + 30, 'm');
    G.text(this.legal.length && this.legal[0].caps.length ? 'A jump is on: you must take it' : '5 pick up / set down', 6, y + 52, 's');
    G.text('2 4 6 8 move   CLR put it back', 6, y + 66, 's');
    if (this.msgT > 0) G.textBg(this.msg, 104, 120, 'b', 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('CHECKERS', '', [], this.hi, this.t);
    y = wrapText('Classic American checkers. Jumps are forced, double jumps go one hop at a time, and a checker that reaches the far row is crowned.', 12, y, 216, 'm', 15) + 6;
    G.text('A  Level', 14, y, 'b'); G.text(CK_LEVELS[this.lvl].name, 226, y, 'b', 1, 'right'); y += 18;
    G.text('B  Players', 14, y, 'b'); G.text(this.two ? 'Two, pass the box' : 'You vs the box', 226, y, 'b', 1, 'right'); y += 22;
    [['2 4 6 8', 'move'], ['5', 'pick up / set down']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

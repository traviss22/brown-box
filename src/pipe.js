// ===== PIPE PANIC: Pipe Mania with polypipe. Lay pipe from the well before it kicks on =====
'use strict';
const PP = { COLS: 8, ROWS: 9, C: 24, X0: 7, Y0: 25 };   // 192 x 216 field
const PP_N = 1, PP_E = 2, PP_S = 4, PP_W = 8;
const PP_DIRS = [[PP_N, 0, -1, PP_S], [PP_E, 1, 0, PP_W], [PP_S, 0, 1, PP_N], [PP_W, -1, 0, PP_E]]; // bit, dc, dr, opposite bit
const PP_KINDS = [PP_E | PP_W, PP_N | PP_S, PP_N | PP_E, PP_E | PP_S, PP_S | PP_W, PP_W | PP_N, 15]; // straights, elbows, cross
const PIPE = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('pipe') }); },
  stop() { KIT.saveHi('pipe', this.score || 0); },
  newGame() { Object.assign(this, { score: 0, level: 1, filledTotal: 0 }); this.setup(); },
  setup() {
    const L = this.level;
    Object.assign(this, { state: 'play', grid: [], cx: 3, cy: 4, queue: [], flow: null, filled: 0, wait: Math.max(9, 24 - L * 2), fast: false, msgT: 0, crashT: 0, endT: 0, t: 0 });
    for (let r = 0; r < PP.ROWS; r++) { this.grid.push([]); for (let c = 0; c < PP.COLS; c++) this.grid[r].push(null); }
    this.need = Math.min(26, 8 + L * 2);
    this.cellTime = Math.max(0.9, 2.6 - L * 0.18);
    // the well: an edge-ish cell with one outlet pointing into the field
    const wc = rndi(1, PP.COLS - 2), wr = rndi(1, PP.ROWS - 2), outs = PP_DIRS.filter(d => { const c = wc + d[1], r = wr + d[2]; return c >= 0 && r >= 0 && c < PP.COLS && r < PP.ROWS; });
    const out = pick(outs);
    this.grid[wr][wc] = { k: out[0], well: true, fill: [] };
    this.well = { c: wc, r: wr, out: out[0] };
    // rocks from level 3 on: cells you can't lay pipe through
    for (let i = 0; i < Math.min(6, L - 2); i++) { for (let j = 0; j < 40; j++) { const c = rndi(0, PP.COLS - 1), r = rndi(0, PP.ROWS - 1); if (!this.grid[r][c] && Math.abs(c - wc) + Math.abs(r - wr) > 2) { this.grid[r][c] = { rock: true }; break; } } }
    for (let i = 0; i < 5; i++) this.queue.push(this.randPiece());
    SND.seq([NOTE(60), NOTE(67), NOTE(72)], 0.09, 'square', 0.4);
  },
  randPiece() { const r = Math.random(); return r < 0.08 ? 15 : PP_KINDS[rndi(0, 5)]; },
  place() {
    const g = this.grid[this.cy][this.cx];
    if (g && (g.rock || g.well || g.fill.length)) { SND.tone(150, 0.08); return; }
    if (g) this.score = Math.max(0, this.score - 50); // digging up a laid pipe costs a little
    this.grid[this.cy][this.cx] = { k: this.queue.shift(), fill: [] };
    this.queue.push(this.randPiece());
    SND.tone(g ? 400 : 800, 0.04, 'square', 0, 0.4);
  },
  // water: move through the current cell, then on to the next
  startFlow() { this.flow = { c: this.well.c, r: this.well.r, from: 0, to: this.well.out, p: 0.5 }; this.say('WELL IS ON!'); SND.tone(200, 0.6, 'sawtooth', 0, 0.3, 120); },
  stepFlow(dt) {
    const f = this.flow, speed = this.fast ? 6 : 1 / this.cellTime;
    f.p += dt * speed;
    if (f.p < 1) return;
    // finished this cell
    const cell = this.grid[f.r][f.c];
    if (!cell.well) { this.filled++; this.filledTotal++; this.score += this.fast ? 100 : 50; if (cell.fill.length === 2 && cell.k === 15) { this.score += 500; this.say('DOUBLE CROSS +500'); } }
    const d = PP_DIRS.find(x => x[0] === f.to), c = f.c + d[1], r = f.r + d[2];
    const next = c >= 0 && r >= 0 && c < PP.COLS && r < PP.ROWS ? this.grid[r][c] : null;
    if (!next || next.rock || next.well || !(next.k & d[3]) || next.fill.includes(d[3]) || next.fill.includes(d[3] & 5 ? d[3] ^ 5 : d[3] ^ 10) || (next.k !== 15 && next.fill.length)) return this.spill();
    const to = next.k === 15 ? PP_DIRS.find(x => x[0] === d[3])[3] : next.k & ~d[3];
    next.fill.push(d[3]);
    Object.assign(f, { c, r, from: d[3], to, p: 0 });
    SND.tone(300 + this.filled * 20, 0.03, 'triangle', 0, 0.3);
  },
  spill() {
    this.flow.spilled = true; this.endT = 2;
    if (this.filled >= this.need) { this.say('FIELD WATERED!'); SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84)], 0.08, 'square', 0.5); }
    else { this.say('FLOODED THE TURN ROW'); SND.noise(0.8, 0.6, 0, 900); }
  },
  say(m) { this.msg = m; this.msgT = 2; },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN' || k === '2') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused || this.endT > 0) return;
    const mv = { '2': [0, -1], '8': [0, 1], '4': [-1, 0], '6': [1, 0], '1': [-1, -1], '3': [1, -1], '7': [-1, 1], '9': [1, 1] }[k];
    if (mv) { this.cx = clamp(this.cx + mv[0], 0, PP.COLS - 1); this.cy = clamp(this.cy + mv[1], 0, PP.ROWS - 1); return; }
    if (k === '5' || k === 'RUN' || k === 'A') this.place();
    else if (k === 'INFO' || k === 'B') { if (!this.flow) { this.wait = 0; } else this.fast = true; } // open the well now / pump hard (double points)
  },
  update(dt) {
    KIT.tick(this, dt);
    if (this.msgT > 0) this.msgT -= dt;
    if (this.state !== 'play' || this.paused) return;
    if (this.endT > 0) {
      this.endT -= dt;
      if (this.endT <= 0) {
        if (this.filled >= this.need) { this.score += (this.filled - this.need) * 100 + this.level * 200; this.level++; this.setup(); }
        else { this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('pipe', this.score); this.hi = Math.max(this.hi, this.score); }
      }
      return;
    }
    if (!this.flow) { this.wait -= dt; if (this.wait <= 0) this.startFlow(); return; }
    if (!this.flow.spilled) this.stepFlow(dt);
  },
  // ---------- draw ----------
  // one pipe piece. fill = the sides water came in through (a cross can be run twice);
  // flow = the water moving through this cell right now (p 0..1, from = side it came in, 0 at the well)
  pipe(x, y, k, fill, flow) {
    const C = PP.C, m = C / 2, w = 6;
    const arm = (d, wet, outward) => { // center to edge of side d; wet 0..1 filled from the center (outward) or from the edge
      const ww = d[1] ? m : w, hh = d[2] ? m : w;
      const x0 = d[1] > 0 ? x + m : d[1] < 0 ? x : x + m - w / 2, y0 = d[2] > 0 ? y + m : d[2] < 0 ? y : y + m - w / 2;
      G.rect(x0, y0, ww, hh);
      if (wet <= 0) return;
      const len = Math.round((d[1] ? ww : hh) * Math.min(1, wet)), fromStart = (d[1] > 0 || d[2] > 0) === outward; // start = left/top of the arm box
      if (d[1]) G.fill(fromStart ? x0 : x0 + ww - len, y0, len, hh, 1); else G.fill(x0, fromStart ? y0 : y0 + hh - len, ww, len, 1);
    };
    for (const d of PP_DIRS) {
      if (!(k & d[0])) continue;
      let wet = 0, out = true;
      for (const e of fill) {
        const exit = k === 15 ? PP_DIRS.find(q => q[0] === e)[3] : k & ~e, live = flow && flow.from === e;
        if (d[0] === e) { const v = live ? flow.p * 2 : 1; if (v > wet) { wet = v; out = false; } }
        if (d[0] === exit) { const v = live ? flow.p * 2 - 1 : 1; if (v > wet) { wet = v; out = true; } }
      }
      if (flow && flow.from === 0 && d[0] === flow.to) { wet = Math.max(0, flow.p * 2 - 1); out = true; } // leaving the well
      else if (!flow && fill.includes(0) && d[0] === k) wet = 1;
      arm(d, wet, out);
    }
    G.fill(x + m - w / 2, y + m - w / 2, w, w, 1);
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('FLOODED OUT', 'Water hit an open end before the field got its pipe.', [['Score', this.score], ['Level', this.level], ['Pipe filled', this.filledTotal]], this.newHi, this.t);
    G.clear(0); header('RUN', 'LEVEL ' + this.level, 'Pipe Panic');
    const C = PP.C;
    G.rect(PP.X0 - 2, PP.Y0 - 2, PP.COLS * C + 4, PP.ROWS * C + 4);
    for (let r = 0; r < PP.ROWS; r++) for (let c = 0; c < PP.COLS; c++) {
      const x = PP.X0 + c * C, y = PP.Y0 + r * C, g = this.grid[r][c];
      G.px(x, y); // grid dots
      if (!g) continue;
      if (g.rock) { G.fillCircle(x + 12, y + 13, 8, 1); G.px(x + 9, y + 10, 0); G.px(x + 14, y + 15, 0); continue; }
      const here = this.flow && this.flow.c === c && this.flow.r === r && !this.flow.spilled ? this.flow : null;
      if (g.well) { G.fillCircle(x + 12, y + 12, 7, 1); G.circle(x + 12, y + 12, 9); G.fillCircle(x + 12, y + 12, 3, 0); this.pipe(x, y, g.k, this.flow ? [0] : [], here); G.fillCircle(x + 12, y + 12, 7, 1); G.text('W', x + 12, y + 6, 's', 0, 'center'); continue; }
      this.pipe(x, y, g.k, g.fill, here);
    }
    // cursor, with the next piece ghosted in it
    if (this.endT <= 0) { const x = PP.X0 + this.cx * C, y = PP.Y0 + this.cy * C; if (((this.t * 3) | 0) % 2) G.rect(x - 1, y - 1, C + 2, C + 2); G.rect(x, y, C, C); }
    // footer: next pieces, timer, need
    const fy = PP.Y0 + PP.ROWS * C + 4; rule(fy);
    G.text('Next', 4, fy + 4, 's');
    this.queue.forEach((k, i) => { const x = 34 + i * 28, y = fy + 5; if (!i) G.rect(x - 2, y - 2, C + 4, C + 4); this.pipe(x, y, k, [], null); });
    const bx = 178; G.text(this.flow ? 'Flow' : 'Well', bx, fy + 4, 's');
    G.text(this.flow ? (this.fast ? 'FAST' : 'on') : String(Math.ceil(this.wait)), 204, fy + 15, 'b', 1, 'right');
    G.text('Pipe ' + this.filled + '/' + this.need, 4, 308, 's'); G.text('Score ' + this.score, 204, 308, 's', 1, 'right');
    KIT.soft(0, '', 'enter');
    KIT.soft(1, '', 'play');
    if (this.msgT > 0) G.label(this.msg, 104, 130, 'b', 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('PIPE', 'PANIC', [], this.hi, this.t);
    y = wrapText('Lay polypipe from the well before it kicks on. Fill enough pipe to water the field before the water reaches an open end.', 14, y, 212, 'm', 15) + 6;
    [['2 8 4 6', 'move'], ['RUN or 5', 'lay the next pipe'], ['INFO', 'start the well / pump hard'], ['Cross twice', '+500'], ['Re-lay a pipe', '-50']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 17; });
    KIT.titleFooter(this.hi, this.t);
  },
};

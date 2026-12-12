// ===== MODULE SOLITAIRE: Klondike on the LCD. Red suits are drawn hollow, black ones solid =====
'use strict';
const SOL = { X0: 2, CW: 29, W: 27, H: 38, TOP: 26, TAB: 70, BOTTOM: 290 };
const SOL_SUITS = [ // 7x7: spade, heart, diamond, club
  ['   #   ', '  ###  ', ' ##### ', '#######', '#######', '  # #  ', ' ##### '],
  [' ## ## ', '#  #  #', '#     #', '#     #', ' #   # ', '  # #  ', '   #   '],
  ['   #   ', '  # #  ', ' #   # ', '#     #', ' #   # ', '  # #  ', '   #   '],
  ['  ###  ', '  ###  ', '## # ##', '#######', '## # ##', '   #   ', ' ##### '],
];
const SOL_RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SOLITAIRE = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('solitaire'), draw3: STORE.get('sol.draw3', false) }); },
  stop() { },
  newGame() {
    const deck = []; for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ s, r, up: false });
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    this.tab = []; for (let c = 0; c < 7; c++) { this.tab.push(deck.splice(0, c + 1)); this.tab[c][c].up = true; }
    Object.assign(this, { state: 'play', stock: deck, waste: [], found: [[], [], [], []], score: 0, moves: 0, secs: 0, hold: null, undos: [], row: 1, col: 0, depth: 0, autoT: 0, newArm: 0, t: 0 });
    this.fixDepth();
    SND.seq([NOTE(72), NOTE(74), NOTE(76)], 0.06, 'square', 0.3);
  },
  red(c) { return c.s === 1 || c.s === 2; },
  // ---------- moves ----------
  snap() { this.undos.push(JSON.stringify({ stock: this.stock, waste: this.waste, found: this.found, tab: this.tab, score: this.score })); if (this.undos.length > 120) this.undos.shift(); },
  undo() { const u = this.undos.pop(); if (!u) { SND.tone(150, 0.05); return; } Object.assign(this, JSON.parse(u)); this.hold = null; this.fixDepth(); SND.tone(600, 0.04); },
  deal() {
    this.hold = null; this.snap();
    if (!this.stock.length) {
      if (!this.waste.length) { this.undos.pop(); return; }
      this.stock = this.waste.reverse().map(c => ({ ...c, up: false })); this.waste = [];
      if (!this.draw3) this.score = Math.max(0, this.score - 100);
      SND.noise(0.15, 0.3, 0, 3000); return;
    }
    for (let i = 0; i < (this.draw3 ? 3 : 1) && this.stock.length; i++) { const c = this.stock.pop(); c.up = true; this.waste.push(c); }
    this.moves++; SND.tone(1800, 0.02, 'square', 0, 0.3);
  },
  canFound(c, f) { const top = this.found[f][this.found[f].length - 1]; return top ? top.s === c.s && c.r === top.r + 1 : c.r === 1; },
  canTab(c, col) { const top = this.tab[col][this.tab[col].length - 1]; return top ? top.up && this.red(top) !== this.red(c) && c.r === top.r - 1 : c.r === 13; },
  flip() { for (const col of this.tab) { const top = col[col.length - 1]; if (top && !top.up) { top.up = true; this.score += 5; } } },
  take(src) { // remove the held cards from where they came from
    if (src.zone === 'waste') this.waste.pop();
    else if (src.zone === 'found') this.found[src.i].pop();
    else this.tab[src.i].splice(src.depth);
  },
  drop(dst) {
    const h = this.hold, c = h.cards[0];
    if (dst.zone === 'found') { if (h.cards.length !== 1 || !this.canFound(c, dst.i)) return false; }
    else if (dst.zone === 'tab') { if (dst.i === h.src.i && h.src.zone === 'tab') return false; if (!this.canTab(c, dst.i)) return false; }
    else return false;
    this.snap(); this.take(h.src);
    if (dst.zone === 'found') this.found[dst.i].push(c); else this.tab[dst.i].push(...h.cards);
    // standard scoring
    if (dst.zone === 'found') this.score += 10; else if (h.src.zone === 'waste') this.score += 5; else if (h.src.zone === 'found') this.score = Math.max(0, this.score - 15);
    this.hold = null; this.moves++; this.flip(); this.fixDepth();
    SND.tone(dst.zone === 'found' ? 1500 : 1100, 0.04, 'square', 0, 0.4);
    if (this.found.every(f => f.length === 13)) this.win();
    return true;
  },
  // the card stack the cursor points at, if it can be picked up
  here() {
    if (this.row === 0) {
      if (this.col === 1 && this.waste.length) return { zone: 'waste', i: 0, cards: [this.waste[this.waste.length - 1]] };
      if (this.col >= 3) { const f = this.found[this.col - 3]; if (f.length) return { zone: 'found', i: this.col - 3, cards: [f[f.length - 1]] }; }
      return null;
    }
    const col = this.tab[this.col]; if (!col.length || !col[this.depth] || !col[this.depth].up) return null;
    return { zone: 'tab', i: this.col, depth: this.depth, cards: col.slice(this.depth) };
  },
  dest() { return this.row === 0 ? (this.col >= 3 ? { zone: 'found', i: this.col - 3 } : null) : { zone: 'tab', i: this.col }; },
  act() {
    if (this.row === 0 && this.col === 0) return this.deal();
    if (this.hold) {
      const d = this.dest(), same = d && d.zone === this.hold.src.zone && d.i === this.hold.src.i;
      if (same) { this.hold = null; SND.tone(500, 0.03); return; }
      if (!d || !this.drop(d)) SND.tone(150, 0.08);
      return;
    }
    const h = this.here(); if (!h) { SND.tone(150, 0.05); return; }
    this.hold = { src: { zone: h.zone, i: h.i, depth: h.depth }, cards: h.cards }; SND.tone(900, 0.03, 'square', 0, 0.3);
  },
  // INFO: send the card under the cursor (or the waste card) home to a foundation
  home(quiet) {
    const tries = [];
    if (this.row === 1) { const col = this.tab[this.col]; if (col.length) tries.push({ zone: 'tab', i: this.col, depth: col.length - 1, cards: [col[col.length - 1]] }); }
    if (this.waste.length) tries.push({ zone: 'waste', i: 0, cards: [this.waste[this.waste.length - 1]] });
    for (const h of tries) for (let f = 0; f < 4; f++) if (h.cards[0].up && this.canFound(h.cards[0], f)) { this.hold = { src: h, cards: h.cards }; if (this.drop({ zone: 'found', i: f })) return true; }
    this.hold = null; if (!quiet) SND.tone(150, 0.05); return false;
  },
  autoStep() { // everything's face up and the stock's empty: finish it off
    for (let f = 0; f < 4; f++) {
      const cands = [...this.tab.map((col, i) => ({ zone: 'tab', i, depth: col.length - 1, cards: col.slice(-1) })), { zone: 'waste', i: 0, cards: this.waste.slice(-1) }].filter(h => h.cards.length);
      for (const h of cands) if (this.canFound(h.cards[0], f)) { this.hold = { src: h, cards: h.cards }; this.drop({ zone: 'found', i: f }); return; }
    }
  },
  canAuto() { return !this.stock.length && this.waste.length <= 1 && this.tab.every(col => col.every(c => c.up)) && !this.found.every(f => f.length === 13); },
  win() {
    const bonus = this.secs > 30 ? Math.round(700000 / this.secs) : 0;
    this.score += bonus; this.bonus = bonus; this.state = 'won'; this.t = 0; this.newHi = KIT.saveHi('solitaire', this.score); this.hi = Math.max(this.hi, this.score);
    this.bounce = null; this.trail = null; this.bounceN = 0;
    SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84), NOTE(79), NOTE(84), NOTE(88)], 0.09, 'square', 0.5);
  },
  fixDepth() { const col = this.tab[this.col] || []; this.depth = Math.max(0, col.length - 1); },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') {
      if (k === '4' || k === '6') { this.draw3 = !this.draw3; STORE.set('sol.draw3', this.draw3); SND.click(); }
      else if (k === '5' || k === 'RUN' || k === 'A') this.newGame();
      return;
    }
    if (this.state === 'won') { if (this.t > 2) this.start(); return; }
    if (this.paused) return;
    if (k === '4' || k === '6') { const d = k === '6' ? 1 : -1; this.col = (this.col + d + 7) % 7; if (this.row === 0 && this.col === 2) this.col += d; this.fixDepth(); return; }
    if (k === '2') {
      if (this.row === 1) { const col = this.tab[this.col]; if (this.depth > 0 && col[this.depth - 1] && col[this.depth - 1].up) this.depth--; else { this.row = 0; if (this.col === 2) this.col = 1; } }
      return;
    }
    if (k === '8') {
      if (this.row === 0) { this.row = 1; this.fixDepth(); } else { const col = this.tab[this.col]; if (this.depth < col.length - 1) this.depth++; }
      return;
    }
    if (k === '5' || k === 'RUN') return this.act();
    if (k === 'INFO' || k === 'C') return this.home();
    if (k === '0' || k === 'DOT' || k === 'B') return this.deal();
    if (k === 'A') return this.undo();
    if (k === 'D') { if (this.newArm > 0) this.newGame(); else { this.newArm = 2; } return; }
    if (k === 'E') { if (this.canAuto()) this.autoT = 0.01; }
  },
  update(dt) {
    KIT.tick(this, dt);
    if (this.newArm > 0) this.newArm -= dt;
    if (this.state === 'play' && !this.paused) {
      this.secs += dt;
      if (this.canAuto() && !this.hold) { this.autoT -= dt; if (this.autoT <= 0) { this.autoStep(); this.autoT = 0.12; } } else this.autoT = 0.6;
    }
  },
  // ---------- draw ----------
  suit(s, x, y, c, k = 1) { const S = SOL_SUITS[s]; for (let r = 0; r < 7; r++) for (let q = 0; q < 7; q++) if (S[r][q] === '#') k === 1 ? G.px(x + q, y + r, c) : G.fill(x + q * k, y + r * k, k, k, c); },
  card(card, x, y, h, inv) {
    const W = SOL.W, H = h || SOL.H;
    G.fill(x + 1, y, W - 2, H, 0); G.fill(x, y + 1, W, H - 2, 0);
    G.hline(x + 1, x + W - 2, y); G.hline(x + 1, x + W - 2, y + H - 1); G.vline(x, y + 1, y + H - 2); G.vline(x + W - 1, y + 1, y + H - 2);
    if (!card.up) { for (let yy = y + 2; yy < y + H - 2; yy++) for (let xx = x + 2; xx < x + W - 2; xx++) if ((xx + yy) % 2 === 0 || (yy - y) % 6 === 0) G.px(xx, yy); return; } // a module tarp
    if (inv) { G.fill(x + 1, y + 1, W - 2, Math.min(H, 13) - 1, 1); }
    const c = inv ? 0 : 1;
    G.text(SOL_RANK[card.r], x + 2, y, 's', c); this.suit(card.s, x + W - 9, y + 3, c);
    if (H >= SOL.H) { this.suit(card.s, x + 6, y + 16, 1, 2); }
  },
  slot(x, y, label) { for (let i = 2; i < SOL.W - 2; i += 2) { G.px(x + i, y); G.px(x + i, y + SOL.H - 1); } for (let i = 2; i < SOL.H - 2; i += 2) { G.px(x, y + i); G.px(x + SOL.W - 1, y + i); } if (label) G.text(label, x + SOL.W / 2, y + 12, 's', 1, 'center'); },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'won') return this.drawWin();
    G.clear(0); header('RUN', fmtTime(this.secs).replace(/^0:/, ''), 'Solitaire');
    const X = c => SOL.X0 + c * SOL.CW, held = this.hold;
    const isHeld = (zone, i, idx) => held && held.src.zone === zone && held.src.i === i && (zone !== 'tab' || idx >= held.src.depth);
    // top row: stock, waste, foundations
    this.stock.length ? this.card({ up: false }, X(0), SOL.TOP) : this.slot(X(0), SOL.TOP, 'O');
    if (this.waste.length) {
      const show = this.draw3 ? this.waste.slice(-3) : this.waste.slice(-1);
      show.forEach((c, i) => this.card(c, X(1) + i * 5 - (show.length - 1) * 2, SOL.TOP, 0, i === show.length - 1 && isHeld('waste', 0)));
    } else this.slot(X(1), SOL.TOP);
    for (let f = 0; f < 4; f++) { const F = this.found[f]; F.length ? this.card(F[F.length - 1], X(f + 3), SOL.TOP, 0, isHeld('found', f)) : this.slot(X(f + 3), SOL.TOP, 'A'); }
    // tableau
    for (let c = 0; c < 7; c++) {
      const col = this.tab[c], x = X(c); if (!col.length) { this.slot(x, SOL.TAB, 'K'); continue; }
      const downs = col.filter(k => !k.up).length, ups = col.length - downs, room = SOL.BOTTOM - SOL.TAB - SOL.H - downs * 4;
      const off = ups > 1 ? Math.min(13, Math.floor(room / (ups - 1))) : 13;
      let y = SOL.TAB;
      col.forEach((k, i) => { const last = i === col.length - 1; this.card(k, x, y, last ? SOL.H : (k.up ? off + 1 : 5), isHeld('tab', c, i)); y += k.up ? off : 4; });
    }
    // cursor
    const blink = ((this.t * 3) | 0) % 2;
    if (this.row === 0) { const x = X(this.col), y = SOL.TOP; G.rect(x - 2, y - 2, SOL.W + 4, SOL.H + 4); if (blink) G.rect(x - 1, y - 1, SOL.W + 2, SOL.H + 2); }
    else {
      const col = this.tab[this.col], x = X(this.col); let y = SOL.TAB;
      const downs = col.filter(k => !k.up).length, ups = col.length - downs, off = ups > 1 ? Math.min(13, Math.floor((SOL.BOTTOM - SOL.TAB - SOL.H - downs * 4) / (ups - 1))) : 13;
      for (let i = 0; i < this.depth; i++) y += col[i].up ? off : 4;
      const h = col.length ? (col.length - this.depth - 1) * off + SOL.H : SOL.H;
      G.rect(x - 2, y - 2, SOL.W + 4, h + 4); if (blink) G.rect(x - 1, y - 1, SOL.W + 2, h + 2);
    }
    // footer
    G.fill(0, 292, 206, 28, 0); rule(292);
    G.text('Score ' + this.score, 4, 296, 's'); G.text(this.draw3 ? 'Draw 3' : 'Draw 1', 204, 296, 's', 1, 'right');
    G.text(held ? 'Holding ' + SOL_RANK[held.cards[0].r] + (held.cards.length > 1 ? ' +' + (held.cards.length - 1) : '') + ': 5 drops' : 'Stock ' + this.stock.length + '   Moves ' + this.moves, 4, 308, 's');
    if (this.canAuto()) G.text('Finishing...', 204, 308, 's', 1, 'right');
    KIT.soft(0, '', 'back');
    KIT.soft(1, '', 'cycle');
    KIT.soft(2, '', 'arrow');
    KIT.soft(3, '', 'enter');
    KIT.overlays(this);
  },
  drawWin() { // the famous bouncing cards, leaving trails
    if (!this.trail) { this.trail = new Uint8Array(FB.length); this.draw.call(Object.assign(Object.create(this), { state: 'play' })); this.trail.set(FB); }
    FB.set(this.trail);
    if (!this.bounce || this.bounce.x < -30 || this.bounce.x > 210) {
      const f = this.bounceN % 4, n = 13 - Math.floor(this.bounceN / 4) % 13;
      this.bounce = { x: SOL.X0 + (f + 3) * SOL.CW, y: SOL.TOP, vx: (Math.random() < 0.5 ? -1 : 1) * rnd(1.5, 3.5), vy: rnd(-3, 0), c: { s: f, r: n, up: true } }; this.bounceN++;
    }
    const b = this.bounce; b.vy += 0.35; b.x += b.vx; b.y += b.vy;
    if (b.y + SOL.H > 292) { b.y = 292 - SOL.H; b.vy = -b.vy * 0.8; SND.tone(1200, 0.01, 'square', 0, 0.1); }
    this.card(b.c, Math.round(b.x), Math.round(b.y));
    this.trail.set(FB);
    G.fill(0, 292, W, 28, 0); rule(292);
    G.text('YOU WIN!  Score ' + this.score + (this.bonus ? '  (time +' + this.bonus + ')' : ''), 4, 296, 's');
    G.text((this.newHi ? 'NEW HIGH SCORE   ' : '') + (this.t > 2 ? 'Press any key' : ''), 4, 308, 's');
  },
  drawTitle() {
    let y = KIT.title('MODULE', 'SOLITAIRE', [], this.hi, this.t);
    y = wrapText('Klondike. Build the four suits up from the ace. Red suits are hollow, black ones solid.', 14, y, 212, 'm', 15) + 4;
    [['4 6 / 2 8', 'pick a pile / card'], ['RUN or 5', 'pick up, put down'], ['INFO', 'send it home'], ['0', 'deal from the stock'], ['A undo  D twice', 'new deal']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    y += 2; G.text('Deal', 14, y, 'b'); ['Draw 1', 'Draw 3'].forEach((t, i) => { const x = 70 + i * 66, on = (i === 1) === this.draw3; on ? G.fill(x, y, 60, 16, 1) : G.rect(x, y, 60, 16); G.text(t, x + 30, y, 's', on ? 0 : 1, 'center'); });
    G.text('4 / 6 to switch', 226, y + 1, 's', 1, 'right');
    KIT.titleFooter(this.hi, this.t);
  },
};

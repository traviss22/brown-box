// ===== BACK FORTY: a small farm sim. 20 years to grow the place from 320 acres and a land note =====
// Winter: buy and sell ground, drill wells, deal with the bank, buy a bigger planter. Spring: plant.
// Summer: weather, hail and bugs. Harvest: haul it in and sell it. Score is what the farm's worth at the end.
'use strict';
const B4 = { COLS: 7, ROWS: 6, CW: 29, CH: 33, X0: 2, Y0: 24, AC: 80, YEARS: 20 };
const B4_CROPS = {
  C: { name: 'Cotton', cost: 540, yld: 1150, unit: 'lb', price: 0.72, irr: 1.2, pat: 'light' },
  R: { name: 'Rice', cost: 690, yld: 175, unit: 'bu', price: 6.2, irr: 1.0, needsWater: true, pat: 'hstripe' },
  S: { name: 'Soybeans', cost: 310, yld: 56, unit: 'bu', price: 10.5, irr: 1.15, pat: 'sparse' },
  K: { name: 'Corn', cost: 590, yld: 205, unit: 'bu', price: 4.4, irr: 1.25, pat: 'vrows' },
};
const B4_ORDER = ['', 'C', 'R', 'S', 'K'];
const B4_PHASES = ['WINTER', 'SPRING', 'SUMMER', 'HARVEST'];
const B4_GEAR = [{ name: '8-row planter', fields: 6 }, { name: '12-row planter', fields: 12, cost: 180000 }, { name: '24-row + 2nd crew', fields: 42, cost: 420000 }];
const BACK40 = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('back40') }); },
  stop() { },
  newGame() {
    this.plots = [];
    for (let r = 0; r < B4.ROWS; r++) for (let c = 0; c < B4.COLS; c++) {
      const soil = clamp(Math.round(rnd(0.6, 3.4)), 1, 3);
      this.plots.push({ c, r, own: false, soil, well: false, crop: '', last: '', stage: 0, cond: 1, home: false, val: 2400 + soil * 900 + rnd(-300, 300) });
    }
    const home = this.plots[2 * B4.COLS + 3]; home.home = true; home.own = true;
    [[2, 2], [2, 4], [3, 3], [1, 3]].forEach(([r, c]) => { const p = this.plots[r * B4.COLS + c]; p.own = true; p.soil = Math.max(p.soil, 2); });
    this.plots[1 * B4.COLS + 3].well = true;
    Object.assign(this, { state: 'play', year: 1, phase: 0, cash: 150000, debt: 200000, gear: 0, cur: 2 * B4.COLS + 2, rate: 0.07, popups: [], log: [], wx: null, landMkt: 1,
      prices: { C: 0.72, R: 6.2, S: 10.5, K: 4.4 }, hist: [] });
    this.pop('Welcome to the Back Forty', ['You start with 320 acres, one irrigation well, a $200,000 land note and $150,000 in the bank.', 'Each year: buy ground in WINTER, plant in SPRING, ride out SUMMER, haul it in at HARVEST.', 'A moves to the next season. 5 works the field under the cursor.']);
  },
  pop(title, lines, choices) { this.popups.push({ title, lines, choices }); },
  P() { return this.plots[this.cur]; },
  owned() { return this.plots.filter(p => p.own && !p.home); },
  landValue() { return this.owned().reduce((s, p) => s + p.val * B4.AC * this.landMkt, 0) + (this.plots.find(p => p.home) ? 250000 : 0); },
  worth() { return Math.round(this.cash + this.landValue() + this.gear * 120000 - this.debt); },
  borrowMax() { return Math.max(0, Math.round(this.landValue() * 0.6 - this.debt)); },
  planted() { return this.plots.filter(p => p.crop).length; },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused) return;
    if (this.popups.length) { // answering a question or reading a message
      const p = this.popups[0];
      if (p.choices) { const i = 'AB'.indexOf(k); if (i < 0 && k !== 'RUN' && k !== '5') return; this.popups.shift(); p.choices[i < 0 ? 0 : i][1](); }
      else if (k === 'RUN' || k === '5' || k === 'A' || k === 'CLR') this.popups.shift();
      return;
    }
    if (this.view) { this.view = null; return; }
    const mv = { 2: -B4.COLS, 8: B4.COLS, 4: -1, 6: 1 }[k];
    if (mv !== undefined) { const n = this.cur + mv; if (n >= 0 && n < this.plots.length && !(Math.abs(mv) === 1 && Math.floor(n / B4.COLS) !== Math.floor(this.cur / B4.COLS))) this.cur = n; return; }
    if (k === '5') return this.work();
    if (k === 'A' || k === 'RUN') return this.next();
    if (k === 'B') return this.view = 'market';
    if (k === 'C') return this.bank();
    if (k === 'D') return this.phase === 0 ? this.buyGear() : this.phase === 1 ? this.plantAll() : null;
    if (k === 'E' && this.phase === 0) return this.drill();
    if (k === 'INFO' || k === 'F') return this.view = 'report';
  },
  work() {
    const p = this.P(); if (p.home) return SHELL.say('The homeplace', 1);
    if (this.phase === 0) { // winter: land deals
      const price = Math.round(p.val * B4.AC * this.landMkt / 1000) * 1000;
      if (!p.own) this.pop('Buy this 80?', [B4soil(p) + ' ground' + (p.well ? ' with a well' : ''), 'Price $' + price.toLocaleString() + ' ($' + Math.round(price / B4.AC) + '/ac)', 'Cash $' + this.cash.toLocaleString()], [['Buy it', () => this.buy(p, price)], ['Pass', () => { }]]);
      else this.pop('Sell this 80?', [B4soil(p) + ' ground' + (p.well ? ' with a well' : ''), 'Brings $' + price.toLocaleString()], [['Sell it', () => { p.own = false; p.crop = ''; this.cash += price; SND.tone(500, 0.1); }], ['Keep it', () => { }]]);
      return;
    }
    if (this.phase === 1) { // spring: pick the crop
      if (!p.own) return SHELL.say('Not your ground', 1);
      let i = (B4_ORDER.indexOf(p.crop) + 1) % B4_ORDER.length;
      p.crop = B4_ORDER[i];
      if (p.crop && this.planted() > B4_GEAR[this.gear].fields) { p.crop = ''; SHELL.say('Planter maxed: ' + B4_GEAR[this.gear].fields + ' fields'); return; }
      SND.tone(600 + i * 80, 0.04); return;
    }
    SHELL.say(this.phase === 2 ? 'Crops are growing' : 'Harvest runs when you press A', 1.2);
  },
  buy(p, price) {
    if (this.cash < price) {
      const need = price - this.cash;
      if (need > this.borrowMax() + price * 0.6) return this.pop('Not enough', ['The bank won\'t go that far.'], null);
      return this.pop('Finance it?', ['Short $' + need.toLocaleString() + '.', 'Put it on the land note at ' + fmt(this.rate * 100, 1) + '%?'], [['Borrow', () => { this.debt += need; this.cash += need; this.buy(p, price); }], ['Pass', () => { }]]);
    }
    this.cash -= price; p.own = true; SND.seq([NOTE(72), NOTE(79)], 0.07);
  },
  drill() {
    const p = this.P();
    if (!p.own || p.home) return SHELL.say('Pick one of your fields', 1.2);
    if (p.well) return SHELL.say('Already has a well', 1);
    this.pop('Drill a well?', ['$85,000 for a well and pipe on this 80.', 'Irrigated ground beats a drought, and rice needs it.'], [['Drill', () => { if (this.cash < 85000) return SHELL.say('Not enough cash'); this.cash -= 85000; p.well = true; p.val += 700; SND.noise(0.6, 0.6, 0, 400); }], ['Not now', () => { }]]);
  },
  buyGear() {
    const g = B4_GEAR[this.gear + 1]; if (!g) return SHELL.say('Already the biggest outfit', 1.2);
    this.pop('Bigger planter?', [g.name + ' for $' + g.cost.toLocaleString(), 'Lets you plant ' + (g.fields >= 42 ? 'every field' : g.fields + ' fields') + ' a year (now ' + B4_GEAR[this.gear].fields + ').'], [['Buy it', () => { if (this.cash < g.cost) return SHELL.say('Not enough cash'); this.cash -= g.cost; this.gear++; SND.seq([NOTE(67), NOTE(72), NOTE(76)], 0.07); }], ['No', () => { }]]);
  },
  bank() {
    const max = this.borrowMax();
    this.pop('The bank', ['Land note $' + this.debt.toLocaleString() + ' at ' + fmt(this.rate * 100, 1) + '%', 'Cash $' + this.cash.toLocaleString(), 'You could borrow $' + max.toLocaleString() + ' more.'],
      [['Pay $50,000', () => { const a = Math.min(50000, this.cash, this.debt); this.cash -= a; this.debt -= a; SHELL.say(a ? 'Paid $' + a.toLocaleString() : 'Nothing to pay'); }], ['Borrow $50,000', () => { if (max < 50000) return SHELL.say('Bank says no'); this.debt += 50000; this.cash += 50000; }]]);
  },
  plantAll() { // same as last year
    let n = 0; for (const p of this.owned()) if (!p.crop && p.last && this.planted() < B4_GEAR[this.gear].fields) { p.crop = p.last; n++; }
    SHELL.say(n ? 'Planted ' + n + ' like last year' : 'Nothing to repeat', 1.2);
  },
  next() {
    if (this.phase === 0) { this.phase = 1; SHELL.say('SPRING: plant', 1.2); return; }
    if (this.phase === 1) return this.plant();
    if (this.phase === 2) return this.harvest();
    return this.yearEnd();
  },
  plant() {
    const fields = this.plots.filter(p => p.crop), cost = fields.reduce((s, p) => s + B4_CROPS[p.crop].cost * B4.AC, 0);
    if (!fields.length) return this.pop('Nothing planted', ['Press 5 on your fields to pick a crop (or D for last year\'s), then A.'], null);
    if (cost > this.cash) {
      const need = cost - this.cash;
      if (need > this.borrowMax()) return this.pop('Can\'t cover it', ['Seed, fertilizer and chemical run $' + cost.toLocaleString() + '. Plant less, or sell something.'], null);
      return this.pop('Operating loan?', ['Inputs run $' + cost.toLocaleString() + '.', 'Borrow $' + need.toLocaleString() + ' to cover it?'], [['Borrow', () => { this.debt += need; this.cash += need; this.plant(); }], ['Plant less', () => { }]]);
    }
    this.cash -= cost;
    for (const p of fields) { p.stage = 1; p.cond = Math.min(1, 0.9 + p.soil * 0.035 + rnd(-0.04, 0.04)); p.last = p.crop; }
    SND.seq([NOTE(64), NOTE(67), NOTE(72)], 0.08);
    this.phase = 2; this.summer();
  },
  summer() {
    // the year's weather
    const roll = Math.random(), wx = roll < 0.18 ? { name: 'DROUGHT', r: 0.55 } : roll < 0.33 ? { name: 'WET YEAR', r: 0.82, wet: true } : roll < 0.75 ? { name: 'GOOD YEAR', r: 1.05 } : { name: 'FAIR YEAR', r: 0.9 };
    this.wx = wx;
    const lines = [wx.name + ': ' + { DROUGHT: 'not a drop in July. The wells will earn their keep.', 'WET YEAR': 'rain every week. Low ground drowned out.', 'GOOD YEAR': 'rain when you needed it.', 'FAIR YEAR': 'dry spells, but it made.' }[wx.name]];
    for (const p of this.plots) if (p.crop) {
      const c = B4_CROPS[p.crop];
      let f = p.well ? Math.min(1.06, 0.9 + 0.15 * wx.r) * c.irr / 1.0 : wx.r;
      if (c.needsWater && !p.well) f *= 0.35;
      if (wx.wet && p.soil === 1 && p.crop !== 'R') f *= 0.75;
      p.cond *= f; p.stage = 2;
    }
    this.pop('Summer, year ' + this.year, lines, null);
    // hail
    if (Math.random() < 0.3) { const hit = this.plots.filter(p => p.crop).sort(() => Math.random() - 0.5).slice(0, rndi(1, 3)); hit.forEach(p => p.cond *= 0.55); if (hit.length) this.pop('HAIL', ['A storm shredded ' + hit.length + ' field' + (hit.length > 1 ? 's' : '') + '.', 'Crop insurance covers half the loss.'], null), hit.forEach(p => p.hailed = true); }
    // bugs
    const kinds = [...new Set(this.plots.filter(p => p.crop).map(p => p.crop))];
    if (kinds.length && Math.random() < 0.55) {
      const k = pick(kinds), bug = { C: 'Bollworms', R: 'Stink bugs', S: 'Loopers', K: 'Corn earworms' }[k], f = this.plots.filter(p => p.crop === k), cost = f.length * B4.AC * 22;
      this.pop(bug.toUpperCase(), [bug + ' in your ' + B4_CROPS[k].name.toLowerCase() + ' (' + f.length * B4.AC + ' acres).', 'Spray for $' + cost.toLocaleString() + '? Skip it and they\'ll take a third.'], [['Spray', () => { this.cash -= cost; SND.noise(0.4, 0.5, 0, 3000); }], ['Skip', () => f.forEach(p => p.cond *= 0.67)]]);
    }
  },
  harvest() {
    const rows = {}; let total = 0, ins = 0;
    for (const p of this.plots) if (p.crop) {
      const c = B4_CROPS[p.crop], y = c.yld * p.cond, rev = y * B4.AC * this.prices[p.crop];
      if (p.hailed) { ins += c.yld * B4.AC * this.prices[p.crop] * 0.45 * 0.5; p.hailed = false; }
      const r = rows[p.crop] || (rows[p.crop] = { ac: 0, units: 0, rev: 0 }); r.ac += B4.AC; r.units += y * B4.AC; r.rev += rev; total += rev;
      if (p.well) this.cash -= 55 * B4.AC; // pumping
      p.stage = 3;
    }
    ins = Math.round(ins); this.cash += Math.round(total) + ins;
    const lines = Object.entries(rows).map(([k, r]) => B4_CROPS[k].name + ': ' + Math.round(r.units / r.ac).toLocaleString() + ' ' + B4_CROPS[k].unit + '/ac, $' + Math.round(r.rev).toLocaleString());
    if (ins) lines.push('Hail insurance: $' + ins.toLocaleString());
    lines.push('Total: $' + Math.round(total + ins).toLocaleString());
    this.lastYear = Math.round(total + ins);
    SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84)], 0.09, 'square', 0.5);
    this.pop('Harvest, year ' + this.year, lines.length > 1 ? lines : ['Nothing to cut this year.'], null);
    this.phase = 3;
  },
  yearEnd() {
    const interest = Math.round(this.debt * this.rate), tax = Math.round(this.owned().length * B4.AC * 18), living = 40000;
    this.cash -= interest + tax + living;
    this.hist.push(this.worth());
    // next year's markets
    const news = [];
    for (const k of Object.keys(this.prices)) { const base = B4_CROPS[k].price, ch = rnd(-0.16, 0.16); this.prices[k] = clamp(this.prices[k] * (1 + ch), base * 0.6, base * 1.6); }
    if (Math.random() < 0.25) { const k = pick(Object.keys(this.prices)), up = Math.random() < 0.5; this.prices[k] *= up ? 1.25 : 0.8; news.push((up ? 'Big export sales: ' : 'Glut on the market: ') + B4_CROPS[k].name.toLowerCase() + (up ? ' up.' : ' down.')); }
    this.landMkt *= 1 + rnd(-0.03, 0.08); this.rate = clamp(this.rate + rnd(-0.008, 0.01), 0.04, 0.11);
    for (const p of this.plots) { p.crop = ''; p.stage = 0; }
    if (Math.random() < 0.3) { const f = this.plots.filter(p => !p.own); if (f.length) { const p = pick(f); p.val *= 0.85; news.push('A neighbor retired: an 80 is priced to sell.'); } }
    this.pop('Year ' + this.year + ' closed', ['Interest $' + interest.toLocaleString() + ', taxes $' + tax.toLocaleString() + ', living $' + living.toLocaleString(), 'Cash $' + this.cash.toLocaleString() + ', note $' + this.debt.toLocaleString(), 'The farm is worth $' + this.worth().toLocaleString()].concat(news), null);
    if (this.cash < 0) {
      if (-this.cash <= this.borrowMax()) { this.debt -= this.cash; this.pop('Carryover loan', ['The bank rolled $' + (-this.cash).toLocaleString() + ' into the note.'], null); this.cash = 0; }
      else return this.end('The bank called the note.');
    }
    if (this.year >= B4.YEARS) return this.end('Twenty years on the place.');
    this.year++; this.phase = 0;
  },
  end(why) {
    const w = this.worth(), sc = Math.max(0, Math.round(w / 1000));
    this.state = 'over'; this.t = 0; this.why = why; this.final = w; this.newHi = KIT.saveHi('back40', sc); this.hi = Math.max(this.hi, sc);
  },
  update(dt) { KIT.tick(this, dt); },
  // ---------------------------------------------------------------- drawing
  drawPlot(p, sel) {
    const x = B4.X0 + p.c * B4.CW, y = B4.Y0 + p.r * B4.CH, w = B4.CW - 2, h = B4.CH - 2;
    if (p.home) { // house, barn and shop
      G.rect(x, y, w, h); G.tri(x + 3, y + 12, x + 9, y + 5, x + 15, y + 12); G.rect(x + 4, y + 12, 11, 8); G.fill(x + 8, y + 15, 3, 5, 1);
      G.fill(x + 17, y + 8, 9, 12, 1); G.tri(x + 16, y + 9, x + 21, y + 4, x + 27, y + 9); G.fill(x + 3, y + 24, 22, 5, 1); G.fill(x + 6, y + 23, 3, 2, 0);
    } else if (p.own) {
      G.rect(x, y, w, h); G.rect(x + 1, y + 1, w - 2, h - 2);
      if (p.crop && p.stage > 0) {
        const c = B4_CROPS[p.crop];
        if (p.stage === 3) { for (let yy = y + 4; yy < y + h - 3; yy += 4) for (let xx = x + 3; xx < x + w - 3; xx += 3) G.px(xx, yy); }
        else if (c.pat === 'vrows') { for (let xx = x + 4; xx < x + w - 3; xx += 4) for (let yy = y + 3; yy < y + h - 3; yy += p.stage === 1 ? 3 : 1) G.px(xx, yy); }
        else if (c.pat === 'sparse') { for (let xx = x + 4; xx < x + w - 3; xx += 3) for (let yy = y + 3; yy < y + h - 3; yy += p.stage === 1 ? 4 : 2) G.px(xx, yy); }
        else G.pat(x + 3, y + 3, w - 6, h - 6, p.stage === 1 ? 'sparse' : c.pat);
      } else if (p.crop) G.text(p.crop, x + w / 2, y + h / 2 - 7, 'b', 1, 'center');
      else for (let yy = y + 6; yy < y + h - 4; yy += 5) for (let xx = x + 5; xx < x + w - 5; xx += 2) G.px(xx, yy);
      if (p.well) { G.circle(x + w - 7, y + 7, 4); G.fill(x + w - 8, y + 6, 2, 2, 1); }
    } else { // somebody else's ground: dotted fence, soil grade
      for (let xx = x; xx < x + w; xx += 3) { G.px(xx, y); G.px(xx, y + h - 1); } for (let yy = y; yy < y + h; yy += 3) { G.px(x, yy); G.px(x + w - 1, yy); }
      for (let i = 0; i < p.soil; i++) G.fill(x + 4 + i * 5, y + h - 7, 3, 3, 1);
      if (p.well) G.circle(x + w - 7, y + 7, 4);
    }
    if (sel && ((this.t * 3) | 0) % 2 === 0) G.rect(x - 1, y - 1, w + 2, h + 2, 2);
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('BACK FORTY', this.why, [['Farm worth', '$' + this.final.toLocaleString()], ['Acres', (this.owned().length * B4.AC).toLocaleString()], ['Years', this.year], ['Score', Math.max(0, Math.round(this.final / 1000)) + 'k']], this.newHi, this.t);
    header('RUN', 'YEAR ' + this.year, B4_PHASES[this.phase]);
    if (this.view === 'market') return this.drawMarket();
    if (this.view === 'report') return this.drawReport();
    for (let i = 0; i < this.plots.length; i++) this.drawPlot(this.plots[i], i === this.cur);
    const p = this.P(), y = 225; rule(y);
    let info = p.home ? 'The homeplace' : (p.own ? 'Yours: ' : 'For sale: ') + B4soil(p) + (p.well ? ', well' : '');
    if (!p.home && !p.own) info += ', $' + Math.round(p.val * this.landMkt).toLocaleString() + '/ac';
    if (p.own && p.crop) info = B4_CROPS[p.crop].name + (p.stage ? (p.stage === 3 ? ' (cut)' : ' (' + Math.round(p.cond * 100) + '%)') : '') + (p.well ? ', irrigated' : ', dryland');
    G.text(fitText(info, 202, 's'), 4, y + 4, 's');
    G.text('Cash', 4, y + 20, 's'); G.text('$' + Math.round(this.cash / 1000).toLocaleString() + 'k', 100, y + 18, 'b', 1, 'right');
    G.text('Note', 110, y + 20, 's'); G.text('$' + Math.round(this.debt / 1000).toLocaleString() + 'k', 204, y + 18, 'b', 1, 'right');
    G.text('Acres ' + (this.owned().length * B4.AC).toLocaleString(), 4, y + 38, 's'); G.text('Worth $' + Math.round(this.worth() / 1000).toLocaleString() + 'k', 204, y + 38, 's', 1, 'right');
    const hint = ['5 buy/sell  E well  D planter  C bank', '5 pick crop  D like last year  A plant', 'Growing. A to harvest.', 'A to close out the year'][this.phase];
    G.text(hint, 4, y + 54, 's');
    if (this.phase === 1) G.text('Planting ' + this.planted() + ' of ' + (B4_GEAR[this.gear].fields >= 42 ? 'any' : B4_GEAR[this.gear].fields) + '  (C cot R rice S soy K corn)', 4, y + 68, 's');
    const softs = [['NEXT', 'MKT', 'BANK', this.phase === 0 ? 'GEAR' : this.phase === 1 ? 'SAME' : '', this.phase === 0 ? 'WELL' : '', 'RPT', '']];
    softs[0].forEach((t, i) => t && softLabel(i, t, false));
    if (this.popups.length) this.drawPopup(this.popups[0]);
    KIT.overlays(this);
  },
  drawPopup(p) {
    const x = 8, w = 224; let h = 40 + p.lines.reduce((s, l) => s + Math.ceil(G.measure(l, 's') / (w - 16)) * 13, 0) + (p.choices ? 34 : 18), y = Math.max(28, 150 - h / 2);
    G.fill(x - 2, y - 2, w + 4, h + 4, 0); G.rect(x, y, w, h); G.rect(x + 2, y + 2, w - 4, h - 4);
    G.fill(x + 2, y + 2, w - 4, 20, 1); G.text(p.title, x + w / 2, y + 4, 'b', 0, 'center');
    let yy = y + 28; for (const l of p.lines) yy = wrapText(l, x + 8, yy, w - 16, 's', 13);
    if (p.choices) { G.text('A  ' + p.choices[0][0], x + 10, yy + 6, 'b'); G.text('B  ' + p.choices[1][0], x + w - 10, yy + 6, 'b', 1, 'right'); }
    else G.text('5 or RUN to go on', x + w / 2, yy + 2, 's', 1, 'center');
  },
  drawMarket() {
    G.text('Prices this year', 6, 26, 'b');
    let y = 48;
    for (const k of Object.keys(B4_CROPS)) {
      const c = B4_CROPS[k], p = this.prices[k], d = p / c.price - 1;
      G.text(c.name, 6, y, 'm'); G.text((c.unit === 'lb' ? fmt(p * 100, 1) + ' c/lb' : '$' + fmt(p, 2) + '/bu'), 200, y, 'b', 1, 'right');
      G.text((d >= 0 ? '+' : '') + Math.round(d * 100) + '% vs normal', 6, y + 17, 's'); G.text('Inputs $' + c.cost + '/ac', 200, y + 17, 's', 1, 'right');
      G.hline(4, 202, y + 33); y += 40;
    }
    G.text('Land ' + (this.landMkt >= 1 ? '+' : '') + Math.round((this.landMkt - 1) * 100) + '%   Interest ' + fmt(this.rate * 100, 1) + '%', 6, y + 2, 's');
    G.text('Rice needs a well. Wells beat drought.', 6, y + 18, 's');
    G.text('Any key to go back', 104, 292, 's', 1, 'center');
  },
  drawReport() {
    G.text('Farm report', 6, 26, 'b');
    const own = this.owned(), irr = own.filter(p => p.well).length;
    const rows = [['Acres owned', (own.length * B4.AC).toLocaleString()], ['Irrigated', (irr * B4.AC).toLocaleString() + ' ac'], ['Planter', B4_GEAR[this.gear].name], ['Land value', '$' + Math.round(this.landValue()).toLocaleString()], ['Cash', '$' + this.cash.toLocaleString()], ['Land note', '$' + this.debt.toLocaleString()], ['Net worth', '$' + this.worth().toLocaleString()], ['Last harvest', '$' + (this.lastYear || 0).toLocaleString()]];
    let y = 48; for (const [a, b] of rows) { G.text(a, 6, y, 's'); G.text(b, 202, y, 'b', 1, 'right'); y += 18; }
    if (this.hist.length > 1) { // net worth over the years
      const bx = 6, by = y + 6, bw = 196, bh = 60, lo = Math.min(...this.hist), hi = Math.max(...this.hist); G.rect(bx, by, bw, bh);
      this.hist.forEach((v, i) => { if (!i) return; const X = j => bx + 3 + j * (bw - 6) / Math.max(1, this.hist.length - 1), Y = v => by + bh - 4 - (v - lo) / Math.max(1, hi - lo) * (bh - 8); G.line(X(i - 1), Y(this.hist[i - 1]), X(i), Y(v)); });
      G.text('Net worth by year', bx + 4, by + 2, 's');
    }
    G.text('Any key to go back', 104, 292, 's', 1, 'center');
  },
  drawTitle() {
    let y = KIT.title('BACK', 'FORTY', [], this.hi, this.t);
    y = wrapText('Twenty years to build a farm. Buy ground, drill wells, pick your crops, ride out drought, hail and bugs, and keep the bank happy.', 12, y, 216, 'm', 15) + 6;
    [['2 4 6 8', 'move around the map'], ['5', 'work the field'], ['A', 'next season'], ['B / C', 'markets / bank'], ['Score', 'net worth at the end']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};
const B4soil = p => ['', 'Light', 'Fair', 'Good'][p.soil];

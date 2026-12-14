// ===== SELL SIGNAL: market a soybean crop from April to the next May, one week at a time =====
// Easy: cash and forward sales. Normal: + HTAs, basis contracts, on-farm storage, crop insurance.
// Hard: + put options, wilder markets. You're graded on the price you got against the season average.
'use strict';
const SS = { ACRES: 1000, APH: 55, WEEKS: 60, HARVEST: 28, PUTEXP: 30, PRICEBY: 56, BINS: 0.6 };
const SS_LEVELS = [{ name: 'EASY', vol: 0.018, sig: 0.18 }, { name: 'NORMAL', vol: 0.026, sig: 0.24 }, { name: 'HARD', vol: 0.034, sig: 0.32 }];
const SS_INS = [0, 70, 75, 80, 85], SS_PREM = { 70: 9, 75: 13, 80: 19, 85: 30 }; // $/ac
const SS_SCEN = [ // how the year tends to play out (you don't get told)
  { name: 'drought', shape: w => (w > 8 && w < 18 ? 0.018 : w >= 18 && w < 30 ? -0.008 : 0), yld: 0.78 },
  { name: 'big crop', shape: w => (w > 10 && w < 30 ? -0.009 : w > 34 ? 0.004 : 0), yld: 1.12 },
  { name: 'spring high', shape: w => (w < 8 ? 0.012 : w < 30 ? -0.006 : 0.002), yld: 1.0 },
  { name: 'export rally', shape: w => (w > 30 && w < 46 ? 0.011 : 0), yld: 1.03 },
  { name: 'choppy', shape: () => 0, yld: 1.0 },
];
const SS_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ssDate = w => { const d = new Date(2027, 3, 1 + w * 7); return SS_MON[d.getMonth()] + ' ' + d.getDate(); };
const ssc = v => (v < 0 ? '-' : '') + '$' + Math.abs(v).toFixed(2);
const SELLSIG = {
  state: 'title', t: 0, lvl: 1, ins: 2,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('sellsig') }); },
  stop() { },
  newGame() {
    const L = SS_LEVELS[this.lvl];
    Object.assign(this, { state: 'play', week: 0, F: rnd(10.2, 11.2), deals: [], hist: [], cashHist: [], msg: '', msgT: 0, ff: 0, view: null, done: false,
      scen: pick(SS_SCEN), cond: 64, stored: 0, storeCost: 0, buyback: 0, insPaid: 0, insCover: this.lvl ? SS_INS[this.ins] : 0, made: 0, harvestSold: 0, putsPaid: 0, putsBack: 0 });
    this.F0 = this.F; this.basis = this.basisAt(0); this.expect = SS.ACRES * SS.APH;
    this.premium = this.insCover ? SS_PREM[this.insCover] * SS.ACRES : 0;
    this.record();
    this.say(this.insCover ? 'Bought ' + this.insCover + '% revenue insurance' : 'No crop insurance this year', 2);
  },
  say(m, t = 2.2) { this.msg = m; this.msgT = t; },
  // harvest basis is wide, spring is tight
  basisAt(w) { const seas = w < 20 ? -0.55 : w < 26 ? -0.62 : w < 34 ? -0.7 : w < 46 ? -0.45 : -0.28; return seas + rnd(-0.06, 0.06); },
  pre() { return this.week < SS.HARVEST; },
  cash() { return this.F + this.basis; },
  record() { this.hist.push(this.F); this.cashHist.push(this.F + this.fwdBasis()); }, // the bid you could have taken that week
  bu(pct) { return Math.round((this.pre() ? this.expect : this.made) * pct); },
  committed() { return this.deals.filter(d => d.t !== 'put').reduce((s, d) => s + d.bu, 0); },
  open() { return (this.pre() ? this.expect : this.made) - this.committed() - (this.pre() ? 0 : this.harvestSold); },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (k === 'RUN' && !down) { this.ff = 0; return; }
    if (!down) return;
    if (this.state === 'title') {
      if (k === 'A') this.lvl = (this.lvl + 1) % 3;
      else if (k === 'B' && this.lvl) this.ins = (this.ins + 1) % SS_INS.length;
      else if (k === '5' || k === 'RUN') this.newGame();
      return;
    }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused) return;
    if (this.view) { this.view = null; return; }
    if (k === 'RUN' || k === 'F') { this.step(); this.ff = -0.5; return; }
    if (k === 'INFO' || k === 'G') { this.view = 'book'; return; }
    if (k === 'A') return this.sell('cash');
    if (k === 'B') return this.lvl ? this.sell('hta') : this.say('HTAs on Normal and Hard');
    if (k === 'C') return this.lvl ? this.sell('basis') : this.say('Basis contracts on Normal and Hard');
    if (k === 'D') return this.lvl === 2 ? this.buyPut() : this.say('Put options on Hard');
    if (k === 'E') return this.set();
  },
  sell(t) {
    const bu = this.bu(0.1), room = this.pre() ? this.expect * 1.1 - this.committed() : this.stored;
    if (!this.pre() && t !== 'cash') return this.say('After harvest it\'s cash sales');
    if (bu > room + 1) return this.say(this.pre() ? 'That\'s more than you\'ll grow' : 'Nothing left in the bin');
    const d = { t, bu: Math.min(bu, Math.round(room)), w: this.week };
    if (t === 'cash') { d.price = this.pre() ? this.F + this.fwdBasis() : this.cash(); if (!this.pre()) this.stored -= d.bu; this.say((this.pre() ? 'Forward sold ' : 'Sold ') + d.bu.toLocaleString() + ' bu at ' + ssc(d.price)); }
    if (t === 'hta') { d.fut = this.F; d.basis = null; this.say('HTA: futures locked at ' + ssc(this.F) + ', basis open'); }
    if (t === 'basis') { d.basis = this.fwdBasis(); d.fut = null; this.say('Basis locked at ' + ssc(d.basis) + ', futures open'); }
    this.deals.push(d); SND.seq([NOTE(76), NOTE(81)], 0.05);
  },
  fwdBasis() { return this.pre() ? -0.62 + (this.basis + 0.55) * 0.3 : this.basis; }, // harvest-delivery basis bid
  putPrem(K) { const T = Math.max(0.02, (SS.PUTEXP - this.week) / 52), s = SS_LEVELS[this.lvl].sig * this.F * Math.sqrt(T), z = (K - this.F) / s; return Math.max(0.02, Math.max(0, K - this.F) + 0.4 * s * Math.exp(-z * z / 2)); },
  buyPut() {
    if (this.week >= SS.PUTEXP) return this.say('November puts have expired');
    const K = Math.floor(this.F * 10) / 10 - 0.2, prem = this.putPrem(K), bu = this.bu(0.1);
    if (this.deals.filter(d => d.t === 'put').reduce((s, d) => s + d.bu, 0) + bu > this.expect * 1.01) return this.say('You\'re covered on every bushel');
    this.deals.push({ t: 'put', bu, K, prem, w: this.week }); this.putsPaid += prem * bu;
    this.say('Bought ' + ssc(K) + ' puts for ' + fmt(prem * 100, 0) + ' cents'); SND.tone(900, 0.06);
  },
  set() { // set basis on open HTAs, or price open basis contracts
    const hta = this.deals.filter(d => d.t === 'hta' && d.basis === null), bas = this.deals.filter(d => d.t === 'basis' && d.fut === null);
    if (hta.length) { const b = this.fwdBasis(); hta.forEach(d => d.basis = b); return this.say('Set basis ' + ssc(b) + ' on ' + hta.reduce((s, d) => s + d.bu, 0).toLocaleString() + ' bu'); }
    if (bas.length) { bas.forEach(d => d.fut = this.F); return this.say('Priced futures at ' + ssc(this.F) + ' on ' + bas.reduce((s, d) => s + d.bu, 0).toLocaleString() + ' bu'); }
    this.say('Nothing open to set');
  },
  step() {
    if (this.state !== 'play') return;
    const w = ++this.week, L = SS_LEVELS[this.lvl];
    let move = this.scen.shape(w) + rnd(-1, 1) * L.vol;
    const report = w % 4 === 2 || w === 13; // WASDE about once a month, the June acreage report
    if (report) { const shock = rnd(-1, 1) * L.vol * 2.2; move += shock; this.say('USDA report: ' + (shock > 0.02 ? 'bullish, beans jump' : shock < -0.02 ? 'bearish, beans drop' : 'no surprises'), 2); }
    if (w > 8 && w < 22) { this.cond = clamp(this.cond + (this.scen.yld - 1) * 6 + rnd(-2, 2), 35, 80); }
    this.F = clamp(this.F * (1 + move), 7, 16.5); this.basis = this.basisAt(w);
    if (w === SS.HARVEST) this.harvest();
    if (w === SS.PUTEXP) this.expirePuts();
    if (w > SS.HARVEST && this.stored > 0) this.storeCost += this.stored * 0.005;
    if (w === SS.PRICEBY) { const bas = this.deals.filter(d => d.t === 'basis' && d.fut === null); if (bas.length) { bas.forEach(d => d.fut = this.F); this.say('Basis contracts auto-priced at ' + ssc(this.F)); } }
    this.record(); SND.tone(report ? 700 : 400, 0.03);
    if (w >= SS.WEEKS) this.finish();
  },
  harvest() {
    this.made = Math.round(SS.ACRES * SS.APH * this.scen.yld * rnd(0.94, 1.06) * (0.8 + this.cond / 320));
    const hp = this.F; // harvest price for insurance
    this.deals.filter(d => d.t === 'hta' && d.basis === null).forEach(d => d.basis = this.basis);
    const owed = this.committed();
    if (owed > this.made) { const short = owed - this.made; this.buyback = short * (this.cash() + 0.15); this.say('Short ' + short.toLocaleString() + ' bu: bought back at a loss', 3); }
    let left = Math.max(0, this.made - owed);
    const bins = Math.round(this.made * (this.lvl ? SS.BINS : 1)); // easy: room for it all
    this.stored = Math.min(left, bins); this.harvestSold = left - this.stored;
    if (this.harvestSold > 0) { this.deals.push({ t: 'cash', bu: this.harvestSold, price: this.cash(), w: this.week, auto: true }); }
    if (this.insCover) { const guar = SS.APH * SS.ACRES * this.insCover / 100 * Math.max(this.F0, hp), rev = this.made * hp; this.insPaid = Math.max(0, guar - rev); }
    this.yieldAc = this.made / SS.ACRES;
    this.say('Harvest: ' + fmt(this.yieldAc, 1) + ' bu/ac' + (this.harvestSold ? ', ' + this.harvestSold.toLocaleString() + ' bu sold off the combine' : '') + (this.insPaid ? ', insurance pays' : ''), 3.5);
    SND.seq([NOTE(67), NOTE(72), NOTE(76)], 0.08);
  },
  expirePuts() { for (const d of this.deals) if (d.t === 'put') { d.paid = Math.max(0, d.K - this.F) * d.bu; this.putsBack += d.paid; } if (this.deals.some(d => d.t === 'put')) this.say('Puts expired: ' + (this.putsBack ? 'paid $' + Math.round(this.putsBack).toLocaleString() : 'worthless'), 2.5); },
  revenue() { // money in for the crop so far (priced bushels), plus side deals
    let r = 0;
    for (const d of this.deals) {
      if (d.t === 'cash') r += d.bu * d.price;
      else if (d.t === 'hta' && d.basis !== null) r += d.bu * (d.fut + d.basis);
      else if (d.t === 'basis' && d.fut !== null) r += d.bu * (d.fut + d.basis);
    }
    return r - this.buyback + this.insPaid - this.premium + this.putsBack - this.putsPaid - this.storeCost;
  },
  pricedBu() { return this.deals.reduce((s, d) => s + (d.t === 'cash' || (d.t === 'hta' && d.basis !== null) || (d.t === 'basis' && d.fut !== null) ? d.bu : 0), 0); },
  finish() {
    if (this.stored > 0) { this.deals.push({ t: 'cash', bu: this.stored, price: this.cash(), w: this.week, auto: true }); this.stored = 0; }
    this.deals.filter(d => d.t === 'basis' && d.fut === null).forEach(d => d.fut = this.F);
    const rev = this.revenue(), avg = (rev + this.premium - this.insPaid) / Math.max(1, this.made); // graded on marketing; insurance shows in the net
    const bench = this.cashHist.reduce((a, b) => a + b, 0) / this.cashHist.length;
    const edge = (avg - bench) * 100, grade = edge > 40 ? 'A+' : edge > 25 ? 'A' : edge > 10 ? 'B' : edge > -5 ? 'C' : edge > -20 ? 'D' : 'F';
    const sc = Math.max(0, Math.round(500 + edge * 10 * (1 + this.lvl * 0.5)));
    Object.assign(this, { state: 'over', t: 0, avg, bench, edge, grade, rev, score: sc, newHi: KIT.saveHi('sellsig', sc) }); this.hi = Math.max(this.hi, sc);
    SND.seq(grade[0] <= 'B' ? [NOTE(72), NOTE(76), NOTE(79), NOTE(84)] : [NOTE(60), NOTE(55)], 0.12);
  },
  update(dt) {
    KIT.tick(this, dt); if (this.msgT > 0) this.msgT -= dt;
    if (this.state === 'play' && !this.paused && !this.view && IN.isDown('RUN')) { this.ff += dt; if (this.ff > 0.22) { this.ff = 0; this.step(); } }
  },
  // ---------------------------------------------------------------- drawing
  drawChart(x, y, w, h) {
    const H = this.hist, lo = Math.min(...H, 9) - 0.2, hi = Math.max(...H, 12) + 0.2;
    G.rect(x, y, w, h);
    const X = i => x + 2 + i * (w - 4) / SS.WEEKS, Y = v => y + h - 2 - (v - lo) / (hi - lo) * (h - 4);
    for (let v = Math.ceil(lo); v <= hi; v++) { for (let xx = x + 2; xx < x + w - 2; xx += 4) G.px(xx, Y(v)); G.text(String(v), x + 3, Y(v) - 6, 's'); }
    for (let yy = y + 2; yy < y + h - 2; yy += 2) G.px(X(SS.HARVEST), yy);
    G.text('harvest', X(SS.HARVEST) + 2, y + 2, 's');
    for (let i = 1; i < H.length; i++) { G.line(X(i - 1), Y(H[i - 1]), X(i), Y(H[i])); G.line(X(i - 1), Y(H[i - 1]) + 1, X(i), Y(H[i]) + 1); }
    for (const d of this.deals) if (d.t !== 'put' && !d.auto) G.fill(X(d.w) - 1, Y(this.hist[d.w]) - 5, 3, 3, 1);
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('GRADE: ' + this.grade, 'You averaged ' + ssc(this.avg) + ' a bushel. The average bid all season was ' + ssc(this.bench) + '.', [['Crop', this.made.toLocaleString() + ' bu (' + fmt(this.yieldAc, 1) + '/ac)'], ['Net for the crop', '$' + Math.round(this.rev).toLocaleString()], ['Beat the average by', fmt(this.edge, 0) + ' cents'], ['Year was a', this.scen.name], ['Score', this.score]], this.newHi, this.t);
    header('RUN', 'WK ' + this.week, ssDate(this.week));
    if (this.view === 'book') return this.drawBook();
    this.drawChart(2, 24, 202, 92);
    const y = 120, ch = this.week ? this.F - this.hist[this.week - 1] : 0;
    G.text(this.pre() ? 'Nov futures' : 'Futures', 4, y, 's'); G.text(ssc(this.F), 4, y + 11, 'l'); G.text((ch >= 0 ? '+' : '') + fmt(ch * 100, 0) + 'c', 96, y + 20, 's');
    G.text(this.pre() ? 'Harvest bid' : 'Cash bid', 204, y, 's', 1, 'right'); G.text(ssc(this.F + this.fwdBasis()), 204, y + 11, 'l', 1, 'right');
    G.text('basis ' + fmt(this.fwdBasis() * 100, 0), 204, y + 36, 's', 1, 'right');
    rule(y + 50);
    const crop = this.pre() ? this.expect : this.made, priced = this.pricedBu(), pct = v => Math.round(v / Math.max(1, crop) * 100) + '%';
    const hta = this.deals.filter(d => d.t === 'hta' && d.basis === null).reduce((s, d) => s + d.bu, 0), bas = this.deals.filter(d => d.t === 'basis' && d.fut === null).reduce((s, d) => s + d.bu, 0), puts = this.deals.filter(d => d.t === 'put' && d.paid === undefined).reduce((s, d) => s + d.bu, 0);
    let yy = y + 56;
    G.text(this.pre() ? 'Expected crop' : 'Crop', 4, yy, 's'); G.text(crop.toLocaleString() + ' bu' + (this.pre() ? '  cond ' + Math.round(this.cond) + '% G/E' : ''), 204, yy, 's', 1, 'right'); yy += 14;
    G.text('Priced', 4, yy, 's'); G.text(pct(priced) + (priced ? ' avg ' + ssc((this.deals.reduce((s, d) => s + (d.t === 'cash' ? d.bu * d.price : (d.t !== 'put' && d.basis !== null && d.fut !== null) ? d.bu * (d.fut + d.basis) : 0), 0)) / priced) : ''), 204, yy, 's', 1, 'right'); yy += 14;
    if (hta || bas) { G.text('Open', 4, yy, 's'); G.text((hta ? pct(hta) + ' HTA (basis) ' : '') + (bas ? pct(bas) + ' basis (fut)' : ''), 204, yy, 's', 1, 'right'); yy += 14; }
    if (puts) { G.text('Puts', 4, yy, 's'); G.text(pct(puts) + ' covered', 204, yy, 's', 1, 'right'); yy += 14; }
    if (!this.pre()) { G.text('In the bin', 4, yy, 's'); G.text(this.stored.toLocaleString() + ' bu', 204, yy, 's', 1, 'right'); yy += 14; }
    else { G.text('Unpriced', 4, yy, 's'); G.text(pct(Math.max(0, this.open())), 204, yy, 's', 1, 'right'); yy += 14; }
    G.text('RUN next week (hold to fast forward)', 4, 298, 's');
    ['CASH', this.lvl ? 'HTA' : '', this.lvl ? 'BASIS' : '', this.lvl === 2 ? 'PUT' : '', this.lvl ? 'SET' : '', 'WEEK', 'BOOK'].forEach((t, i) => t && softLabel(i, t, false));
    if (this.msgT > 0) G.textBg(this.msg, 104, 104, 's', 'center');
    KIT.overlays(this);
  },
  drawBook() {
    G.text('Your contracts', 4, 26, 'b');
    const names = { cash: 'Cash', hta: 'HTA', basis: 'Basis', put: 'Put' }; let y = 46;
    const list = this.deals.slice(-14);
    if (!list.length) G.text('Nothing yet. Each softkey sells 10%.', 4, y, 's');
    for (const d of list) {
      const det = d.t === 'cash' ? ssc(d.price) + (d.auto ? ' auto' : '') : d.t === 'put' ? 'K ' + fmt(d.K, 2) + ' @' + fmt(d.prem * 100, 0) + 'c' + (d.paid ? ' +$' + Math.round(d.paid / 1000) + 'k' : '') : 'F ' + (d.fut === null ? 'open' : fmt(d.fut, 2)) + ' B ' + (d.basis === null ? 'open' : fmt(d.basis * 100, 0));
      G.text(ssDate(d.w), 4, y, 's'); G.text(names[d.t], 48, y, 's'); G.text(d.bu.toLocaleString(), 116, y, 's', 1, 'right'); G.text(fitText(det, 84, 's'), 204, y, 's', 1, 'right'); y += 15;
    }
    y = Math.max(y + 6, 262);
    G.text('Insurance: ' + (this.insCover ? this.insCover + '% RP' + (this.insPaid ? ', paid $' + Math.round(this.insPaid).toLocaleString() : '') : 'none'), 4, y, 's');
    G.text('Net so far: $' + Math.round(this.revenue()).toLocaleString(), 4, y + 14, 's');
    G.text('Any key to go back', 104, 300, 's', 1, 'center');
  },
  drawTitle() {
    let y = KIT.title('SELL', 'SIGNAL', [], this.hi, this.t);
    y = wrapText('Market a 1,000-acre soybean crop from April to next May. Beat the season average price.', 12, y, 216, 'm', 15) + 4;
    G.text('A  Level', 14, y, 'b'); G.text(SS_LEVELS[this.lvl].name, 226, y, 'b', 1, 'right'); y += 18;
    G.text('B  Insurance', 14, y, 'b'); G.text(this.lvl ? (SS_INS[this.ins] ? SS_INS[this.ins] + '% RP, $' + SS_PREM[SS_INS[this.ins]] + '/ac' : 'none') : 'n/a on Easy', 226, y, 'b', 1, 'right'); y += 22;
    y = wrapText(['Easy: cash and forward sales, room in the bins for the whole crop.', 'Normal: adds HTAs, basis contracts and insurance. Bins hold 60%.', 'Hard: adds put options. Markets swing harder.'][this.lvl], 12, y, 216, 's', 13);
    KIT.titleFooter(this.hi, this.t);
  },
};

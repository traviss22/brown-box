// ===== PRODUCE STAND: Lemonade Stand at the end of the turn row. Two summer weeks of tomatoes and watermelons =====
// Each morning: read the forecast, decide how much to pick, set your prices and signs. Then open up and see who stops.
'use strict';
const PS_WX = [['Sunny', 1.0, 1.0], ['Hot', 0.9, 1.45], ['Cloudy', 0.8, 0.8], ['Rain likely', 0.45, 0.4], ['Thunderstorms', 0.2, 0.15]];
const PS_EVENTS = [null, null, null, null, ['Church picnic in town today', 1.4], ['Road crew has the highway torn up', 0.5], ['County fair this week', 1.6], ['A tour bus stopped at the gin', 1.3], ['Big auction down the road', 1.3]];
const STAND = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('stand') }); },
  stop() { },
  newGame() { Object.assign(this, { state: 'plan', day: 1, cash: 40, tomCarry: 0, melCarry: 0, rep: 1, sel: 0, plan: { tom: 20, tomP: 3, mel: 10, melP: 5, signs: 1 }, hist: [] }); this.morning(); },
  morning() {
    this.wx = Math.random() < 0.3 ? rndi(2, 4) : rndi(0, 1); this.wxTrue = Math.random() < 0.8 ? this.wx : clamp(this.wx + pick([-1, 1]), 0, 4);
    this.ev = pick(PS_EVENTS); this.weekend = [6, 7].includes((this.day - 1) % 7 + 1);
  },
  cost() { const p = this.plan; return p.tom * 0.6 + p.mel * 1.5 + p.signs * 2; },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.state === 'open') return;
    if (this.state === 'report') { if (this.t > 0.6) { if (this.day > 14) return this.end(); this.state = 'plan'; this.morning(); } return; }
    if (this.paused) return;
    const rows = ['tom', 'tomP', 'mel', 'melP', 'signs'], step = { tom: 5, tomP: 0.25, mel: 2, melP: 0.5, signs: 1 }, max = { tom: 100, tomP: 10, mel: 60, melP: 15, signs: 6 };
    if (k === '2' || k === '8') this.sel = clamp(this.sel + (k === '8' ? 1 : -1), 0, rows.length - 1);
    if (k === '4' || k === '6') { const r = rows[this.sel], v = this.plan[r] + (k === '6' ? step[r] : -step[r]); this.plan[r] = clamp(Math.round(v * 100) / 100, 0, max[r]); if (this.cost() > this.cash) { this.plan[r] -= (k === '6' ? step[r] : -step[r]); SND.tone(200, 0.1); } }
    if (k === 'RUN' || k === '5') this.open();
  },
  open() {
    const p = this.plan; this.cash -= this.cost();
    const [, foot, melF] = PS_WX[this.wxTrue], evF = this.ev ? this.ev[1] : 1, base = 38 * PS_WX[this.wxTrue][1] * (this.weekend ? 1.5 : 1) * evF * (1 + Math.min(p.signs, 6) * 0.14 - Math.max(0, p.signs - 4) * 0.05) * this.rep;
    const traffic = Math.round(base * rnd(0.85, 1.15));
    const tomHave = p.tom + this.tomCarry, melHave = p.mel + this.melCarry;
    const demand = (price, fair, f) => Math.max(0, traffic * f * Math.max(0, 1.9 - price / fair) * 0.55);
    const tomSold = Math.min(tomHave, Math.round(demand(p.tomP, 3, 1))), melSold = Math.min(melHave, Math.round(demand(p.melP, 5, 0.6 * melF)));
    const rev = tomSold * p.tomP + melSold * p.melP;
    this.tomCarry = Math.floor((tomHave - tomSold) * 0.5); this.melCarry = melHave - melSold; // half the tomatoes go soft overnight
    this.cash += rev;
    this.rep = clamp(this.rep + (tomSold < tomHave && melSold < melHave ? 0.02 : -0.03) + (p.tomP > 4.5 || p.melP > 8 ? -0.04 : 0.01), 0.6, 1.4);
    this.day_ = { traffic, tomSold, melSold, tomHave, melHave, rev, spent: this.cost(), wx: PS_WX[this.wxTrue][0] };
    this.hist.push(this.cash); this.state = 'open'; this.t = 0; this.cars = [];
    SND.tone(700, 0.05);
  },
  end() { this.score = Math.round(this.cash * 10); this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('stand', this.score); this.hi = Math.max(this.hi, this.score); },
  update(dt) {
    KIT.tick(this, dt);
    if (this.state === 'open') {
      if (Math.random() < dt * Math.min(6, this.day_.traffic / 8)) this.cars.push({ x: -30, stop: Math.random() < 0.55, st: 0 });
      for (const c of this.cars) { if (c.stop && c.x > 60 && c.x < 70 && c.st < 0.8) { c.st += dt; if (c.st >= 0.8) SND.tone(1400, 0.03); } else c.x += 120 * dt; }
      this.cars = this.cars.filter(c => c.x < 240);
      if (this.t > 3.2) { this.state = 'report'; this.t = 0; this.day++; }
    }
  },
  drawScene(y0) {
    G.hline(0, 205, y0 + 52); G.hline(0, 205, y0 + 68); for (let x = 0; x < 206; x += 12) G.hline(x, x + 5, y0 + 60);
    G.fill(50, y0 + 18, 50, 6, 1); G.vline(52, y0 + 24, y0 + 50); G.vline(97, y0 + 24, y0 + 50); G.rect(50, y0 + 36, 48, 14);
    for (let i = 0; i < 4; i++) G.fillCircle(56 + i * 6, y0 + 33, 3, 1); for (let i = 0; i < 2; i++) { G.fillCircle(80 + i * 10, y0 + 31, 5, 1); G.hline(76 + i * 10, 84 + i * 10, y0 + 31, 0); }
    G.fill(110, y0 + 26, 30, 16, 0); G.rect(110, y0 + 26, 30, 16); G.text('FRESH', 125, y0 + 28, 's', 1, 'center'); G.vline(125, y0 + 42, y0 + 52);
    for (let i = 0; i < 9; i++) G.fill(i * 24, y0 + 74 + (i % 2) * 6, 12, 4, 1);
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('SUMMER\'S OVER', 'Two weeks at the stand.', [['Started with', '$40.00'], ['Ended with', '$' + this.cash.toFixed(2)], ['Score', this.score]], this.newHi, this.t);
    header('RUN', 'DAY ' + Math.min(14, this.day) + '/14', 'Produce Stand');
    if (this.state === 'open') {
      this.drawScene(60);
      for (const c of this.cars) { const x = Math.round(c.x), y = 116; G.fill(x, y + 4, 26, 9, 1); G.fill(x + 6, y, 12, 5, 1); G.fill(x + 8, y + 1, 8, 3, 0); G.fillCircle(x + 6, y + 13, 3, 1); G.fillCircle(x + 20, y + 13, 3, 1); }
      G.text('Open for business...', 103, 200, 'b', 1, 'center'); G.text(this.day_.wx, 103, 220, 's', 1, 'center'); return;
    }
    if (this.state === 'report') {
      const d = this.day_; let y = 30;
      G.text('Day ' + (this.day - 1) + ': ' + d.wx, 6, y, 'b'); y += 22;
      [['Folks who came by', d.traffic], ['Tomatoes sold', d.tomSold + ' of ' + d.tomHave], ['Watermelons sold', d.melSold + ' of ' + d.melHave], ['Took in', '$' + d.rev.toFixed(2)], ['Spent', '$' + d.spent.toFixed(2)], ['Profit', (d.rev - d.spent >= 0 ? '$' : '-$') + Math.abs(d.rev - d.spent).toFixed(2)], ['Cash now', '$' + this.cash.toFixed(2)]]
        .forEach(([a, b]) => { G.text(a, 6, y, 'm'); G.text(String(b), 200, y, 'b', 1, 'right'); y += 20; });
      y += 6; if (this.tomCarry || this.melCarry) G.text('Carried over: ' + this.tomCarry + ' tomatoes, ' + this.melCarry + ' melons', 6, y, 's');
      if (this.hist.length > 1) { const bx = 6, by = 220, bw = 196, bh = 50, lo = Math.min(0, ...this.hist), hi = Math.max(...this.hist, 50); G.rect(bx, by, bw, bh); this.hist.forEach((v, i) => { if (i) G.line(bx + (i - 1) * bw / 13, by + bh - (this.hist[i - 1] - lo) / (hi - lo) * bh, bx + i * bw / 13, by + bh - (v - lo) / (hi - lo) * bh); }); }
      if (this.t > 0.6) G.text(this.day > 14 ? 'Any key for the final tally' : 'Any key for tomorrow', 103, 290, 's', 1, 'center'); return;
    }
    // planning
    let y = 28;
    G.text('Forecast: ' + PS_WX[this.wx][0], 6, y, 'b'); G.text((this.weekend ? 'Weekend' : 'Weekday'), 200, y + 2, 's', 1, 'right'); y += 18;
    if (this.ev) { G.text(fitText(this.ev[0], 196, 's'), 6, y, 's'); } y += 18;
    this.drawScene(y - 14);
    y += 74;
    const p = this.plan, rows = [['Tomatoes, 60c a basket', p.tom + ' bsk'], ['Tomato price', '$' + p.tomP.toFixed(2)], ['Melons, $1.50 apiece', String(p.mel)], ['Melon price', '$' + p.melP.toFixed(2)], ['Road signs, $2 each', String(p.signs)]];
    rows.forEach(([a, b], i) => { const on = i === this.sel; if (on) G.fill(2, y - 2, 202, 18, 1); G.text(a, 6, y, 's', on ? 0 : 1); G.text(b, 200, y - 1, 'b', on ? 0 : 1, 'right'); y += 20; });
    if (this.tomCarry || this.melCarry) { G.text('Still have ' + this.tomCarry + ' tomatoes, ' + this.melCarry + ' melons', 6, y, 's'); } y += 16;
    G.text('Cash $' + this.cash.toFixed(2) + '   Cost today $' + this.cost().toFixed(2), 6, y, 's');
    G.text('2 8 pick  4 6 change  RUN open up', 103, 304, 's', 1, 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('PRODUCE', 'STAND', [], this.hi, this.t);
    y = wrapText('Two weeks of summer with a stand at the end of the turn row. Watch the forecast, pick the right amount, set fair prices, and put up signs. Hot days sell melons; rain keeps folks home.', 12, y, 216, 'm', 15) + 6;
    [['2 / 8', 'pick a line'], ['4 / 6', 'more or less'], ['RUN', 'open the stand']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

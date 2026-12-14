// ===== DELTA TRAIL: Oregon Trail with a mule wagon and a load of cotton, 160 miles to the river landing, fall of 1890 =====
'use strict';
const DT_STOPS = [['Home place', 0], ['Mill Creek', 18, 'creek'], ['Pine Ridge store', 44, 'store'], ['Cypress Brake', 67], ['Long Bayou', 92, 'creek'], ['Sandbar Slough', 121, 'creek'], ['Ferry Road', 140], ['The River Landing', 160, 'end']];
const DT_ITEMS = [['Mules', 40, 'mules', 1], ['Mule feed (100 lb)', 5, 'feed', 100], ['Food (50 lb)', 6, 'food', 50], ['Shells (box of 20)', 2, 'ammo', 20], ['Spare wheel', 10, 'wheels', 1], ['Wagon sheet (tarp)', 8, 'tarp', 1]];
const DT_PACE = [['steady', 11], ['strenuous', 15], ['grueling', 19]], DT_RATIONS = [['bare bones', 1], ['meager', 2], ['filling', 3]];
const DTRAIL = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('trail') }); },
  stop() { },
  newGame() {
    Object.assign(this, { state: 'store', money: 400, mules: 0, feed: 0, food: 0, ammo: 0, wheels: 0, tarp: 0, bales: 10, cotton: 1, miles: 0, day: 0, pace: 0, rations: 1, weather: 'clear', stop: 0, sel: 0, cart: {}, popups: [], log: [], hunt: null, scroll: 0,
      party: ['You', 'Ma', 'Junior', 'Sis'].map(n => ({ n, hp: 100, sick: null, dead: false })) });
    this.storeName = 'General Store'; this.storePrices = 1;
  },
  pop(title, lines, choices) { this.popups.push({ title, lines, choices }); },
  alive() { return this.party.filter(p => !p.dead); },
  date() { const d = new Date(1890, 9, 1 + this.day); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate() + ', 1890'; },
  nextStop() { return DT_STOPS.find(s => s[1] > this.miles) || DT_STOPS[DT_STOPS.length - 1]; },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused) return;
    if (this.popups.length) { const p = this.popups[0]; if (p.choices) { const i = 'ABCD'.indexOf(k); if (i < 0 || !p.choices[i]) return; this.popups.shift(); p.choices[i][1](); } else if (k === 'RUN' || k === '5' || k === 'A') this.popups.shift(); return; }
    if (this.state === 'store') return this.storeKey(k);
    if (this.state === 'hunt') return this.huntKey(k);
    if (this.view) { this.view = null; return; }
    if (k === 'RUN' || k === '5') this.travel();
    else if (k === 'A') this.pace = (this.pace + 1) % 3;
    else if (k === 'B') this.rations = (this.rations + 1) % 3;
    else if (k === 'C') this.rest();
    else if (k === 'D') this.startHunt();
    else if (k === 'E' || k === 'INFO') this.view = 'status';
  },
  storeKey(k) {
    if (k === '2' || k === '8') this.sel = clamp(this.sel + (k === '8' ? 1 : -1), 0, DT_ITEMS.length - 1);
    else if (k === '6' || k === '4') { const it = DT_ITEMS[this.sel], q = (this.cart[it[2]] || 0) + (k === '6' ? 1 : -1); if (q >= 0 && (k === '4' || this.cost() + it[1] * this.storePrices <= this.money)) this.cart[it[2]] = q; else if (k === '6') SND.tone(200, 0.1); }
    else if (k === 'RUN' || k === 'A') {
      if (this.mules + (this.cart.mules || 0) < 1) return this.pop('No mules', ['You can\'t pull a wagon without mules. Two or more is better.'], null);
      this.money -= this.cost(); for (const it of DT_ITEMS) this[it[2]] += (this.cart[it[2]] || 0) * it[3]; this.cart = {};
      this.state = 'trail'; SND.seq([NOTE(67), NOTE(72)], 0.08);
      if (this.day === 0) this.pop('Off to the landing', ['You hitch up and pull out with ' + this.bales + ' bales of cotton. 160 miles to the River Landing, where the buyers pay cash.', 'RUN travels a day. A pace, B rations, C rest, D hunt, E status.'], null);
    }
  },
  cost() { return DT_ITEMS.reduce((s, it) => s + (this.cart[it[2]] || 0) * it[1] * this.storePrices, 0); },
  sick(p, what) { if (p.sick || p.dead) return; p.sick = what; this.pop('Trouble', [p.n + ' has ' + what + '.'], null); },
  hurt(p, n, why) { p.hp -= n; if (p.hp <= 0 && !p.dead) { p.dead = true; p.hp = 0; this.pop('A sad day', [p.n + ' has died' + (why ? ' of ' + why : '') + '.'], null); SND.seq([NOTE(57), NOTE(53), NOTE(50)], 0.3, 'triangle', 0.5); if (p.n === 'You' || !this.alive().length) this.end(false); } },
  passDay(moving) {
    this.day++;
    const al = this.alive(), eat = DT_RATIONS[this.rations][1] * al.length;
    this.food = Math.max(0, this.food - eat); this.feed = Math.max(0, this.feed - this.mules * 10);
    const w = Math.random(); this.weather = this.day > 40 ? (w < 0.3 ? 'cold rain' : w < 0.5 ? 'frost' : 'clear') : w < 0.22 ? 'rain' : w < 0.3 ? 'storm' : w < 0.5 ? 'cloudy' : 'clear';
    for (const p of al) {
      let d = (2 - this.rations) * 2 + (moving ? this.pace * 2 : -6) + (this.weather.includes('rain') || this.weather === 'storm' ? 2 : 0) + (this.food <= 0 ? 8 : 0);
      if (p.sick) { d += 6; if (Math.random() < (moving ? 0.12 : 0.3)) { this.pop('Good news', [p.n + ' is over the ' + p.sick + '.'], null); p.sick = null; } }
      p.hp = Math.min(100, p.hp - d + 3);
      if (p.hp <= 0) this.hurt(p, 1, p.sick || (this.food <= 0 ? 'starvation' : 'exhaustion'));
    }
    if (this.feed <= 0 && this.mules > 0 && Math.random() < 0.25) { this.mules--; this.pop('Out of feed', ['A mule went down for lack of feed. ' + this.mules + ' left.'], null); }
    if ((this.weather === 'rain' || this.weather === 'storm' || this.weather === 'cold rain') && !this.tarp && Math.random() < 0.5) { this.cotton = Math.max(0.5, this.cotton - 0.04); this.pop('Wet cotton', ['Rain soaked the bales. They\'ll grade lower at the landing. (A wagon sheet would\'ve kept them dry.)'], null); }
  },
  travel() {
    if (this.mules < 1) return this.pop('Stuck', ['No mules to pull the wagon. Rest and hope someone comes by, or trade for one.'], null);
    const ns = this.nextStop(), mud = this.weather.includes('rain') || this.weather === 'storm' ? 0.6 : 1, mf = Math.min(1, 0.55 + this.mules * 0.15);
    let mi = Math.round(DT_PACE[this.pace][1] * mud * mf * rnd(0.85, 1.1));
    if (this.miles + mi >= ns[1]) mi = ns[1] - this.miles;
    this.miles += mi; this.scroll += mi * 6; this.passDay(true); SND.tone(150, 0.08);
    if (this.state !== 'trail') return;
    if (this.miles === ns[1]) return this.arrive(ns);
    if (Math.random() < 0.38) this.event();
  },
  rest() { this.passDay(false); for (const p of this.alive()) p.hp = Math.min(100, p.hp + 8); this.pop('Resting', ['You rest a day. Everybody feels a little better.'], null); },
  event() {
    const al = this.alive(), who = pick(al), r = Math.random();
    if (r < 0.12) { if (this.wheels) { this.wheels--; this.pop('Broken wheel', ['A wheel split on a stump. You put on the spare.'], null); } else { this.day += 2; this.pop('Broken wheel', ['A wheel split and you had no spare. Lost two days patching it.'], null); } }
    else if (r < 0.22) this.sick(who, 'dysentery');
    else if (r < 0.29) { this.sick(who, 'a snakebite'); }
    else if (r < 0.36) this.sick(who, 'swamp fever');
    else if (r < 0.43) { const l = Math.min(this.food, rndi(15, 40)); this.food -= l; this.pop('Thief!', ['Somebody got into the wagon in the night and took ' + l + ' lb of food.'], null); }
    else if (r < 0.52) { const g = rndi(10, 30); this.food += g; this.pop('Found food', ['Muscadines and pecans along the road: +' + g + ' lb of food.'], null); }
    else if (r < 0.6) { if (this.mules > 1 && Math.random() < 0.6) { this.mules--; this.pop('Lame mule', ['A mule threw a shoe and went lame. You had to leave it. ' + this.mules + ' left.'], null); } else this.pop('Lame mule', ['A mule\'s limping, but it\'ll make it.'], null); }
    else if (r < 0.68) { this.day++; this.pop('Stuck in the mud', ['The wagon sank to the hubs. Lost a day getting out.'], null); }
    else if (r < 0.75) { this.pop('A neighbor', ['A family heading home shares supper with you. Everyone eats well.'], null); for (const p of al) p.hp = Math.min(100, p.hp + 10); }
    else if (r < 0.82) { this.day++; this.pop('Wrong turn', ['You took the wrong fork and lost a day.'], null); }
    else this.pop('Good road', ['Dry road, cool weather. The mules are making good time.'], null);
  },
  arrive(s) {
    if (s[2] === 'end') return this.end(true);
    if (s[2] === 'store') { this.pop(s[0], ['A crossroads store. Prices are higher out here.'], [['Shop', () => { this.state = 'store'; this.storeName = s[0]; this.storePrices = 1.5; this.sel = 0; }], ['Keep going', () => { }]]); return; }
    if (s[2] === 'creek') {
      const depth = fmt(rnd(1.5, 5.5) + (this.weather.includes('rain') ? 1.5 : 0), 1);
      this.pop(s[0], ['The creek is ' + depth + ' feet deep here.', 'A ford it, B float the wagon, C wait a day, D pay the ferry ($5)'], [
        ['Ford', () => this.cross(+depth, 'ford')], ['Float', () => this.cross(+depth, 'float')], ['Wait', () => { this.passDay(false); this.arrive(s); }],
        ['Ferry', () => { if (this.money < 5) return this.pop('No money', ['The ferryman wants $5.'], null); this.money -= 5; this.pop('Across', ['The ferry takes you over dry.'], null); }]]);
      return;
    }
    this.pop(s[0], ['You reach ' + s[0] + '. ' + (160 - this.miles) + ' miles to the landing.'], null);
  },
  cross(depth, how) {
    const risk = how === 'ford' ? (depth < 2.5 ? 0.05 : depth < 3.5 ? 0.3 : 0.7) : (depth < 2.5 ? 0.25 : 0.2);
    if (Math.random() > risk) return this.pop('Across', ['You made it across fine.'], null);
    const lostB = Math.min(this.bales, rndi(1, 3)), lostF = Math.min(this.food, rndi(10, 40)); this.bales -= lostB; this.food -= lostF;
    const lines = ['The wagon tipped! Lost ' + lostB + ' bale' + (lostB > 1 ? 's' : '') + ' of cotton and ' + lostF + ' lb of food.'];
    if (Math.random() < 0.3 && this.mules > 1) { this.mules--; lines.push('A mule was swept away.'); }
    this.pop('Bad crossing', lines, null); SND.noise(0.6, 0.6, 0, 600);
    if (Math.random() < 0.15) this.hurt(pick(this.alive()), 40, 'drowning');
  },
  // ---- hunting: game crosses the woods, 2468 aim, RUN shoots, 20 seconds
  startHunt() {
    if (this.ammo <= 0) return this.pop('No shells', ['Buy shells at a store first.'], null);
    this.passDay(false); if (this.state !== 'trail') return;
    this.state = 'hunt'; this.hunt = { t: 20, ax: 103, ay: 150, game: [], meat: 0, shots: 0, flash: 0 };
  },
  huntKey(k) {
    const h = this.hunt;
    if (k === 'RUN' || k === '5') {
      if (this.ammo <= 0) return; this.ammo--; h.shots++; h.flash = 0.08; SND.noise(0.2, 0.9, 0, 2500);
      for (const g of h.game) if (!g.dead && Math.abs(g.x - h.ax) < g.w && Math.abs(g.y - 4 - h.ay) < g.h) { g.dead = true; h.meat += g.meat; SND.tone(900, 0.08); break; }
    }
    if (k === 'CLR' || k === 'A') this.endHunt();
  },
  endHunt() { const h = this.hunt, got = Math.min(h.meat, 100); this.food += got; this.state = 'trail'; this.pop('Hunting', [got ? 'You brought back ' + got + ' lb of meat' + (h.meat > 100 ? ' (all you could carry)' : '') + '.' : 'Nothing but sore feet.', h.shots + ' shells used.'], null); },
  update(dt) {
    KIT.tick(this, dt);
    if (this.state === 'hunt' && !this.paused) {
      const h = this.hunt; h.t -= dt; h.flash -= dt;
      const mx = (IN.isDown('6', '3', '9') ? 1 : 0) - (IN.isDown('4', '1', '7') ? 1 : 0), my = (IN.isDown('8', '7', '9') ? 1 : 0) - (IN.isDown('2', '1', '3') ? 1 : 0);
      h.ax = clamp(h.ax + mx * 130 * dt, 4, 202); h.ay = clamp(h.ay + my * 110 * dt, 60, 250);
      if (Math.random() < dt * 0.9) { const r = Math.random(), k = r < 0.45 ? 'squirrel' : r < 0.8 ? 'rabbit' : 'deer', d = Math.random() < 0.5 ? 1 : -1; h.game.push({ k, x: d > 0 ? -10 : 216, y: k === 'squirrel' ? rnd(70, 130) : rnd(170, 245), vx: d * (k === 'deer' ? 60 : k === 'rabbit' ? 80 : 50), w: k === 'deer' ? 12 : 6, h: k === 'deer' ? 12 : 6, meat: k === 'deer' ? 60 : k === 'rabbit' ? 4 : 2 }); }
      for (const g of h.game) { if (!g.dead) { g.x += g.vx * dt; if (g.k === 'rabbit') g.y += Math.sin(this.t * 12 + g.x) * 0.6; } } h.game = h.game.filter(g => g.dead || (g.x > -20 && g.x < 230));
      if (h.t <= 0) this.endHunt();
    }
  },
  end(made) {
    const price = 42 + rndi(-4, 8), cash = made ? Math.round(this.bales * price * this.cotton) : 0;
    this.final = { made, price, cash, live: this.alive().length };
    this.score = made ? this.money + cash + this.alive().length * 150 + this.mules * 30 : 0;
    this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('trail', this.score); this.hi = Math.max(this.hi, this.score);
    SND.seq(made ? [NOTE(72), NOTE(76), NOTE(79), NOTE(84)] : [NOTE(55), NOTE(50)], 0.15);
  },
  drawScene() { // the road: trees and fields scroll by, the wagon in the middle
    const sc = this.scroll, gy = 112, rain = this.weather.includes('rain') || this.weather === 'storm';
    G.hline(0, T2W, gy); G.hline(0, T2W, gy + 14);
    for (let x = -((sc) % 30); x < T2W; x += 30) { G.px(x, gy + 7); G.px(x + 1, gy + 7); }
    for (let i = 0; i < 8; i++) { const x = ((i * 53 - sc * 0.7) % 260 + 260) % 260 - 30; G.vline(x, gy - 18, gy); G.fillCircle(x, gy - 24, 8, 1); }
    for (let i = 0; i < 12; i++) { const x = ((i * 31 - sc * 1.2) % 240 + 240) % 240 - 20; for (let j = 0; j < 3; j++) G.circle(x + j * 6, gy + 26 + (i % 2) * 6, 2); }
    const wx = 92, bob = ((this.t * 4) | 0) % 2;
    G.rect(wx, gy - 22, 34, 14); G.tri(wx + 2, gy - 22, wx + 17, gy - 34, wx + 32, gy - 22, 0); for (let i = 0; i < 3; i++) G.line(wx + 4 + i * 2, gy - 22, wx + 17, gy - 33 - i); G.line(wx + 30 - 0, gy - 22, wx + 17, gy - 33);
    G.circle(wx + 6, gy - 5, 5); G.circle(wx + 28, gy - 5, 5);
    for (let m = 0; m < Math.min(2, this.mules); m++) { const mx = wx + 40 + m * 24; G.fill(mx, gy - 14 + bob, 16, 6, 1); G.fill(mx + 14, gy - 18 + bob, 4, 6, 1); G.vline(mx + 16, gy - 22 + bob, gy - 18 + bob); G.vline(mx + 2, gy - 8, gy - 1); G.vline(mx + 13, gy - 8, gy - 1); }
    G.line(wx + 34, gy - 12, wx + 40, gy - 12);
    if (rain) for (let i = 0; i < 40; i++) { const x = (i * 37 + this.t * 60) % T2W, y = 24 + (i * 53 + this.t * 140) % 80; G.line(x, y, x - 2, y + 5); }
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') { const f = this.final; return KIT.results(f.made ? 'MADE THE LANDING' : 'END OF THE TRAIL', f.made ? 'Sold ' + this.bales + ' bales at $' + f.price + ' each' + (this.cotton < 1 ? ' (wet ones graded down)' : '') + '.' : 'You didn\'t make it to the landing.', [['Cotton', '$' + f.cash], ['Cash left', '$' + this.money], ['Folks alive', f.live + ' of 4'], ['Days', this.day], ['Score', this.score]], this.newHi, this.t); }
    if (this.state === 'store') return this.drawStore();
    if (this.state === 'hunt') return this.drawHunt();
    header('RUN', 'MILE ' + this.miles, 'Delta Trail');
    if (this.view === 'status') return this.drawStatus();
    this.drawScene();
    const ns = this.nextStop(); let y = 162; rule(y - 4);
    G.text(this.date(), 4, y, 'b'); G.text(this.weather, 202, y + 2, 's', 1, 'right');
    G.text('Next: ' + ns[0] + ', ' + (ns[1] - this.miles) + ' mi', 4, y + 20, 's');
    G.text('Food ' + this.food + ' lb   Feed ' + this.feed + ' lb   Mules ' + this.mules, 4, y + 34, 's');
    G.text('Pace: ' + DT_PACE[this.pace][0] + '   Rations: ' + DT_RATIONS[this.rations][0], 4, y + 48, 's');
    this.party.forEach((p, i) => { const x = 4 + (i % 2) * 102, yy = y + 66 + Math.floor(i / 2) * 26; G.text(p.n + (p.dead ? ' (died)' : p.sick ? ' (sick)' : ''), x, yy, 's'); if (!p.dead) { G.rect(x, yy + 13, 90, 7); G.fill(x + 1, yy + 14, Math.round(88 * p.hp / 100), 5, 1); } });
    // trail map along the bottom
    const my = 296; G.hline(4, 202, my); for (const s of DT_STOPS) { const x = 4 + s[1] / 160 * 198; G.vline(x, my - 3, my + 3); } G.fillCircle(4 + this.miles / 160 * 198, my, 3, 1);
    ['GO', 'PACE', 'FOOD', 'REST', 'HUNT', 'INFO', ''].forEach((t, i) => t && softLabel(i, t, false));
    if (this.popups.length) this.drawPopup(this.popups[0]);
    KIT.overlays(this);
  },
  drawPopup(p) { BACK40.drawPopup.call(this, p.choices && p.choices.length > 2 ? { ...p, choices: null, lines: p.lines.concat([p.choices.map((c, i) => 'ABCD'[i] + ' ' + c[0]).join('   ')]) } : p); },
  drawStatus() {
    let y = 28; G.text('Supplies', 4, y, 'b'); y += 20;
    [['Money', '$' + this.money], ['Mules', this.mules], ['Mule feed', this.feed + ' lb'], ['Food', this.food + ' lb'], ['Shells', this.ammo], ['Spare wheels', this.wheels], ['Wagon sheet', this.tarp ? 'yes' : 'no'], ['Cotton', this.bales + ' bales' + (this.cotton < 1 ? ' (' + Math.round(this.cotton * 100) + '% grade)' : '')]].forEach(([a, b]) => { G.text(a, 6, y, 's'); G.text(String(b), 202, y, 's', 1, 'right'); y += 16; });
    y += 6; G.text('Your party', 4, y, 'b'); y += 20;
    for (const p of this.party) { G.text(p.n, 6, y, 's'); G.text(p.dead ? 'died' : (p.sick ? p.sick + ', ' : '') + (p.hp > 70 ? 'good' : p.hp > 40 ? 'fair' : 'poor') + ' health', 202, y, 's', 1, 'right'); y += 16; }
    G.text('Any key to go back', 104, 300, 's', 1, 'center');
  },
  drawStore() {
    header('RUN', '$' + (this.money - this.cost()), this.storeName);
    let y = 30; G.text('2 8 pick   4 6 how many   RUN done', 4, y, 's'); y += 18;
    DT_ITEMS.forEach((it, i) => {
      const on = i === this.sel, q = this.cart[it[2]] || 0, have = this[it[2]];
      if (on) G.fill(2, y - 2, 202, 34, 1);
      G.text(it[0], 6, y, 'm', on ? 0 : 1); G.text('$' + Math.round(it[1] * this.storePrices) + ' each   have ' + have, 6, y + 16, 's', on ? 0 : 1); G.text(q ? '+' + q : '', 198, y + 6, 'b', on ? 0 : 1, 'right'); y += 38;
    });
    G.text('Bill $' + Math.round(this.cost()), 4, y + 4, 'b');
    if (this.day === 0) G.text('Get 2+ mules, feed, food, a wheel', 4, y + 24, 's');
    softLabel(0, 'DONE', false);
    if (this.popups.length) this.drawPopup(this.popups[0]);
  },
  drawHunt() {
    const h = this.hunt; header('RUN', Math.ceil(h.t) + ' SEC', 'Hunting');
    for (let i = 0; i < 9; i++) { const x = 10 + i * 24; G.fill(x, 40, 5, 220, 1); G.fillCircle(x + 2, 46, 12, 1); }
    G.hline(0, T2W, 252); for (let x = 0; x < T2W; x += 5) G.px(x, 254 + (x % 3));
    for (const g of h.game) {
      const x = Math.round(g.x), y = Math.round(g.y), f = g.vx > 0 ? 1 : -1;
      if (g.dead) { G.fill(x - g.w, y - 2, g.w * 2, 3, 1); continue; }
      G.fill(x - g.w - 1, y - g.h - 1, g.w * 2 + 2, g.h + 2, 0);
      if (g.k === 'deer') { G.fill(x - 10, y - 10, 20, 7, 1); G.fill(x + f * 9 - 2, y - 16, 5, 7, 1); G.vline(x - 8, y - 3, y + 2); G.vline(x + 7, y - 3, y + 2); G.line(x + f * 10, y - 16, x + f * 13, y - 21); }
      else if (g.k === 'rabbit') { G.fillCircle(x, y - 3, 4, 1); G.fillCircle(x + f * 4, y - 6, 2, 1); G.vline(x + f * 4, y - 11, y - 7); G.px(x - f * 5, y - 4); }
      else { G.fill(x - 4, y - 4, 8, 4, 1); G.fillCircle(x - f * 6, y - 6, 3, 1); G.px(x + f * 5, y - 5); }
    }
    G.circle(h.ax, h.ay, 9, 2); G.hline(h.ax - 13, h.ax + 13, h.ay, 2); G.vline(h.ax, h.ay - 13, h.ay + 13, 2);
    if (h.flash > 0) G.fillCircle(h.ax, h.ay, 4, 2);
    G.text('Meat ' + h.meat + ' lb   Shells ' + this.ammo, 4, 290, 's'); G.text('A to quit', 202, 290, 's', 1, 'right');
  },
  drawTitle() {
    let y = KIT.title('DELTA', 'TRAIL', [], this.hi, this.t);
    y = wrapText('Fall of 1890. Haul ten bales by mule wagon 160 miles to the River Landing. Ford the creeks, keep everybody fed, and try not to get dysentery.', 12, y, 216, 'm', 15) + 6;
    [['RUN', 'travel a day'], ['A / B', 'pace / rations'], ['C / D', 'rest / hunt'], ['E', 'supplies and party']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

// ===== MORE TOYS: Barn Cat, Snow Globe, Keypad Organ, Barnyard Soundboard, Crop Circles, Campfire, Dice & Coin =====
'use strict';
const T2W = 206; // toys draw left of the softkey column

// ---------------------------------------------------------------- BARN CAT
// A pet that lives on the box. Gets hungry and lonesome in real time (even with the box off), naps,
// chases the laser, and now and then strolls across the bottom of the RUN pages.
const CAT_NAMES = ['Biscuit', 'Tater', 'Mouser', 'Smokey', 'Patches', 'Boots', 'Ginny', 'Cotton'];
const CAT = {
  d: null,
  load() {
    if (this.d) return this.d;
    const d = STORE.get('cat', null) || { name: pick(CAT_NAMES), hunger: 30, happy: 70, energy: 80, born: Date.now(), seen: Date.now(), fed: 0 };
    const hrs = clamp((Date.now() - d.seen) / 3.6e6, 0, 72); // time passes while you're away
    d.hunger = clamp(d.hunger + hrs * 4, 0, 100); d.happy = clamp(d.happy - hrs * 2.5, 0, 100); d.energy = clamp(d.energy + hrs * 6, 0, 100);
    d.seen = Date.now(); this.d = d; return d;
  },
  save() { if (this.d) { this.d.seen = Date.now(); STORE.set('cat', this.d); } },
};
const BARNCAT = {
  start() {
    const d = CAT.load(); CAT.save();
    Object.assign(this, { t: 0, x: 100, tx: 100, face: 1, act: 'idle', actT: 2, bowl: 0, laser: null, lights: true, hearts: [], zz: 0, toastT: 0, pounce: 0 });
    TOY.msg(this, d.hunger > 70 ? d.name + ' is hungry' : d.happy < 30 ? d.name + ' missed you' : 'Hi, ' + d.name, 1.6);
  },
  stop() { CAT.save(); },
  key(k, down) {
    if (TOY.key(k, down)) return; if (!down) return;
    const d = CAT.d;
    if (this.laser && '2468'.includes(k)) { const m = { 2: [0, -12], 8: [0, 12], 4: [-12, 0], 6: [12, 0] }[k]; this.laser.x = clamp(this.laser.x + m[0], 6, 196); this.laser.y = clamp(this.laser.y + m[1], 150, 250); return; }
    if (k === 'A') { this.bowl = 1; this.act = 'toBowl'; this.tx = 30; SND.seq([NOTE(84), NOTE(88)], 0.05); TOY.msg(this, 'Supper!', 1); }
    else if (k === 'B' || k === 'RUN') { this.act = 'petted'; this.actT = 2.5; d.happy = clamp(d.happy + 12, 0, 100); for (let i = 0; i < 3; i++) this.hearts.push({ x: this.x + rnd(-14, 14), y: 196, t: 1.5 }); this.purr = 2; }
    else if (k === 'C') { this.laser = this.laser ? null : { x: 150, y: 230 }; if (this.laser) TOY.msg(this, '2 4 6 8 move the dot', 1.4); }
    else if (k === 'D') { this.lights = !this.lights; if (!this.lights) { this.act = 'sleep'; this.actT = 999; } else { this.act = 'idle'; this.actT = 1; } }
    else if (k === 'E') { d.name = CAT_NAMES[(CAT_NAMES.indexOf(d.name) + 1) % CAT_NAMES.length]; TOY.msg(this, 'Now called ' + d.name, 1.2); }
  },
  update(dt) {
    this.t += dt; const d = CAT.d; if (this.toastT > 0) this.toastT -= dt;
    d.hunger = clamp(d.hunger + dt * 4 / 3600 * 60, 0, 100); // a minute here is like an hour, so it stays lively
    d.energy = clamp(d.energy + (this.act === 'sleep' ? dt * 3 : -dt * 0.15), 0, 100);
    for (const h of this.hearts) { h.y -= 30 * dt; h.t -= dt; } this.hearts = this.hearts.filter(h => h.t > 0);
    if (this.purr > 0) { this.purr -= dt; if (((this.t * 20) | 0) % 3 === 0) SND.tone(38 + Math.random() * 6, 0.05, 'sawtooth', 0, 0.12); }
    if (this.pounce > 0) this.pounce -= dt;
    const walk = sp => { const dx = this.tx - this.x; if (Math.abs(dx) < 2) return true; this.face = Math.sign(dx); this.x += this.face * Math.min(Math.abs(dx), sp * dt); return false; };
    if (this.laser && this.act !== 'sleep' && this.act !== 'eat') { this.tx = this.laser.x; this.act = 'chase'; if (walk(90) && this.pounce <= 0 && Math.random() < dt * 2) { this.pounce = 0.4; d.happy = clamp(d.happy + 4, 0, 100); d.energy -= 2; SND.tone(900, 0.05); } return; }
    if (this.act === 'chase') { this.act = 'idle'; this.actT = 1; }
    if (this.act === 'toBowl') { if (walk(60)) { this.act = 'eat'; this.actT = 4; } return; }
    if (this.act === 'eat') { this.actT -= dt; if (((this.t * 6) | 0) % 2) SND.tone(1500, 0.01, 'square', 0, 0.1); if (this.actT <= 0) { d.hunger = clamp(d.hunger - 60, 0, 100); d.happy = clamp(d.happy + 8, 0, 100); this.bowl = 0; this.act = 'idle'; this.actT = 2; TOY.msg(this, d.name + ' is full', 1.2); } return; }
    if (this.act === 'sleep') { this.zz += dt; if (this.lights && d.energy > 95) { this.act = 'idle'; this.actT = 1; } return; }
    this.actT -= dt;
    if (this.act === 'walk' && !walk(35)) return;
    if (this.actT <= 0) {
      if (d.energy < 25) { this.act = 'sleep'; this.actT = 999; return; }
      const r = Math.random(); if (r < 0.45) { this.act = 'walk'; this.tx = rnd(30, 180); this.actT = 0; } else if (r < 0.7) { this.act = 'sit'; this.actT = rnd(2, 5); } else if (r < 0.85) { this.act = 'groom'; this.actT = rnd(2, 4); } else { this.act = 'idle'; this.actT = rnd(1, 3); }
      if (this.act === 'idle' && d.hunger > 75 && Math.random() < 0.5) { SND.tone(700, 0.25, 'triangle', 0, 0.4, 520); TOY.msg(this, 'Meow! (hungry)', 1); }
    }
  },
  draw() {
    const d = CAT.d, night = !this.lights;
    G.clear(0); header('TOOLS', 'BARN CAT', d.name);
    // the barn: plank wall, window, hay
    for (let y = 30; y < 200; y += 14) G.hline(0, T2W - 1, y);
    for (let x = 20; x < T2W; x += 46) for (let y = 30; y < 200; y += 28) G.vline(x + (y % 28 ? 23 : 0), y, y + 13);
    G.fill(130, 44, 50, 40, 0); G.rect(130, 44, 50, 40); G.vline(155, 44, 84); G.hline(130, 180, 64);
    const hr = new Date().getHours(); if (hr >= 7 && hr < 19) G.circle(146, 54, 5); else { G.fill(131, 45, 48, 38, 1); G.fillCircle(166, 54, 5, 0); }
    G.fill(146, 166, 58, 34, 0); G.rect(146, 166, 58, 34); for (let yy = 170; yy < 198; yy += 3) for (let xx = 149 + (yy % 2); xx < 202; xx += 4) G.hline(xx, xx + 1, yy); G.vline(160, 166, 199); G.vline(190, 166, 199);
    G.fill(0, 200, T2W, 2, 1); for (let x = 3; x < T2W; x += 7) G.px(x, 206 + (x % 3) * 9);
    if (this.bowl) { G.fill(20, 244, 22, 6, 1); G.fill(22, 241, 18, 3, 1); if (this.act !== 'eat' || this.actT > 2) G.pat(23, 239, 16, 2, 'checker'); }
    if (this.laser) { G.fillCircle(this.laser.x, this.laser.y, 2, 1); G.circle(this.laser.x, this.laser.y, 4); }
    drawCat(Math.round(this.x), this.act === 'chase' && this.pounce > 0 ? 238 : 250, this.face, this.act, this.t, 2);
    if (this.act === 'sleep') for (let i = 0; i < 3; i++) { const p = ((this.zz * 0.6 + i / 3) % 1); G.text('z', this.x + 18 + p * 24, 214 - p * 50, p > 0.5 ? 'b' : 's'); }
    for (const h of this.hearts) { const x = h.x, y = h.y; G.fillCircle(x - 2, y, 2, 1); G.fillCircle(x + 2, y, 2, 1); G.tri(x - 4, y + 1, x + 4, y + 1, x, y + 6); }
    if (night) for (let y = 22; y < 258; y++) for (let x = (y & 1); x < T2W; x += 2) G.px(x, y, 1);
    // how it's doing
    const y = 262; G.fill(0, y - 4, T2W, 60, 0); rule(y - 4);
    [['Full', 100 - d.hunger], ['Happy', d.happy], ['Rested', d.energy]].forEach(([n, v], i) => { const x = 4 + i * 68; G.text(n, x, y, 's'); G.rect(x, y + 14, 62, 8); G.fill(x + 2, y + 16, Math.round(58 * v / 100), 4, 1); });
    G.text(fitText(['Ready to play', 'Feeling fine', 'Needs some attention'][d.hunger > 70 || d.happy < 30 ? 2 : d.happy > 70 ? 0 : 1] + ', ' + Math.max(1, Math.floor((Date.now() - d.born) / 864e5)) + ' days old', 200, 's'), 4, y + 28, 's');
    ['FEED', 'PET', 'LASER', night ? 'LIGHT' : 'DARK', 'NAME', '', ''].forEach((t, i) => t && softLabel(i, t, (i === 2 && !!this.laser) || (i === 3 && night)));
    TOY.drawMsg(this);
  },
};
function drawCat(x, y, f, act, t, k = 1) { // a 1-bit tabby, 30 px long at k = 1. y = where the feet are
  const X = dx => x + dx * f * k, Y = dy => y + dy * k;
  const R = (dx, dy, w, h, c = 1) => G.fill(Math.min(X(dx), X(dx + w)), Y(dy), Math.abs(w) * k, h * k, c);
  const C = (dx, dy, r, c = 1) => G.fillCircle(X(dx), Y(dy), Math.round(r * k), c);
  const L = (a, b, c, d) => { G.line(X(a), Y(b), X(c), Y(d)); if (k > 1) G.line(X(a) + 1, Y(b), X(c) + 1, Y(d)); };
  const T = (a, b, c, d, e, g) => G.tri(X(a), Y(b), X(c), Y(d), X(e), Y(g));
  const P = (dx, dy, c = 0) => G.fill(X(dx) - (k > 1 ? 1 : 0), Y(dy) - (k > 1 ? 1 : 0), k, k, c);
  const head = (hx, hy, eyes, shut) => { C(hx, hy, 5); T(hx - 5, hy - 2, hx - 3, hy - 9, hx, hy - 4); T(hx + 5, hy - 2, hx + 3, hy - 9, hx, hy - 4); if (eyes) { if (shut) { R(hx - 3, hy - 1, 2, 1, 0); R(hx + 1, hy - 1, 2, 1, 0); } else { P(hx - 2, hy - 1); P(hx + 2, hy - 1); } } };
  if (act === 'sleep') { C(0, -6, 8); C(7, -8, 5); T(5, -12, 8, -17, 10, -12); L(-8, -2, 6, -1); R(5, -8, 4, 1, 0); return; }
  const sit = act === 'sit' || act === 'groom' || act === 'eat' || act === 'petted', step = (act === 'walk' || act === 'chase') ? ((t * 8) | 0) % 2 : 0;
  if (sit) {
    C(0, -8, 7); R(-6, -8, 12, 8); R(1, -18, 5, 12);
    if (act === 'eat') head(10, -6, false); else head(6, -20, true, act === 'petted');
    const tw = Math.sin(t * 3) * 3; L(-7, -2, -12, -8 + tw); L(-12, -8 + tw, -11, -14 + tw);
    if (act === 'groom' && ((t * 3) | 0) % 2) R(7, -16, 3, 4);
    return;
  }
  R(-10, -12, 20, 7); C(-9, -9, 3); C(9, -9, 3);
  for (let i = -6; i < 8; i += 4) R(i, -12, 1, 3, 0); // stripes
  head(13, -15, true);
  for (const [lx, ph] of [[-8, 0], [-5, 1], [6, 1], [9, 0]]) R(lx, -6, 1, step === ph ? 5 : 6);
  const tw = Math.sin(t * 4) * 2; L(-11, -10, -17, -16 + tw); L(-17, -16 + tw, -15, -21 + tw);
}
// the cat crossing the bottom of the RUN pages every few minutes, if you've met it
const CATWALK = {
  next: 240, x: -30,
  draw() {
    if (!(SHELL.page && RUN_PAGES.includes(SHELL.page)) || SHELL.overlay || !CAT.d && !STORE.get('cat', null)) return;
    if (SHELL.t < this.next) return;
    if (this.x === -30) this.face = Math.random() < 0.5 ? 1 : -1;
    this.x += 0.7; const x = this.face > 0 ? this.x : 270 - this.x;
    G.fill(Math.min(x, x - this.face * 20) - 14, 294, 48, 26, 0); drawCat(Math.round(x), 318, this.face, 'walk', SHELL.t);
    if (this.x > 300) { this.x = -30; this.next = SHELL.t + rnd(300, 600); }
  },
};

// ---------------------------------------------------------------- SNOW GLOBE
const SG = { CX: 103, CY: 148, R: 92 };
const SNOWGLOBE = {
  page2: true,
  start() {
    this.t = 0; this.night = STORE.get('globe.night', false); this.flakes = [];
    for (let i = 0; i < 260; i++) this.flakes.push(this.newFlake(true));
    this.pile = new Float32Array(T2W); // settled snow on everything
  },
  stop() { STORE.set('globe.night', this.night); },
  newFlake(settled) { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * (SG.R - 8); return { x: SG.CX + Math.cos(a) * r, y: settled ? SG.CY + SG.R - 20 : SG.CY + Math.sin(a) * r, vx: 0, vy: 0, on: settled }; },
  surface(x) { // top of the scene at x: ground, barn roof, silo, tree
    let y = SG.CY + 56;
    if (x > 60 && x < 108) y = Math.min(y, SG.CY + 8 - Math.max(0, 24 - Math.abs(x - 84)));
    if (x >= 112 && x < 130) y = Math.min(y, SG.CY - 28 - Math.sqrt(Math.max(0, 81 - (x - 121) ** 2)));
    if (x > 136 && x < 166) y = Math.min(y, SG.CY + 30 - Math.max(0, 15 - Math.abs(x - 151)) * 3);
    return y - this.pile[x | 0];
  },
  shake(dx, dy) {
    for (const f of this.flakes) { f.on = false; f.vx += rnd(-60, 60) + dx * 80; f.vy += rnd(-140, -20) + dy * 80; }
    this.pile.fill(0); SND.noise(0.3, 0.4, 0, 4000);
  },
  key(k, down) {
    if (TOY.key(k, down)) return; if (!down) return;
    if (k === 'RUN' || k === 'A' || k === '5') this.shake(0, 0);
    else if ('2468'.includes(k)) this.shake(k === '4' ? -1 : k === '6' ? 1 : 0, k === '2' ? -1 : k === '8' ? 1 : 0);
    else if (k === 'B') this.night = !this.night;
  },
  update(dt) {
    this.t += dt;
    for (const f of this.flakes) {
      if (f.on) continue;
      f.vx *= 1 - 1.6 * dt; f.vy = f.vy * (1 - 1.6 * dt) + 14 * dt; f.vx += Math.sin(this.t * 2 + f.y * 0.1) * 6 * dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      const dx = f.x - SG.CX, dy = f.y - SG.CY, r = Math.hypot(dx, dy); if (r > SG.R - 3) { f.x = SG.CX + dx / r * (SG.R - 3); f.y = SG.CY + dy / r * (SG.R - 3); f.vx *= -0.3; f.vy *= -0.3; }
      if (f.vy > 0 && f.y >= this.surface(f.x)) { f.on = true; const i = f.x | 0; if (this.pile[i] < 6) { this.pile[i] += 0.5; if (i > 0) this.pile[i - 1] += 0.2; if (i < T2W - 1) this.pile[i + 1] += 0.2; } f.y = this.surface(f.x); }
    }
  },
  draw() {
    G.clear(0); header('TOOLS', 'GLOBE', 'Snow Globe');
    const { CX, CY, R } = SG, n = this.night;
    if (n) G.fillCircle(CX, CY, R, 1);
    if (n) for (let i = 0; i < 20; i++) G.px(CX - 60 + (i * 37) % 120, CY - 70 + (i * 23) % 50, 0);
    const c = n ? 0 : 1;
    // ground, barn, silo, cedar tree
    G.fill(CX - R, CY + 56, R * 2, R, c); if (!n) G.fill(CX - R, CY + 58, R * 2, R, 0);
    G.fill(64, CY - 8, 40, 64, c); G.tri(60, CY - 6, 84, CY - 32, 108, CY - 6, c);
    G.fill(76, CY + 28, 16, 28, n ? 1 : 0); G.rect(76, CY + 28, 16, 28, c); G.line(76, CY + 28, 92, CY + 56, c); G.line(92, CY + 28, 76, CY + 56, c); G.fill(80, CY + 4, 8, 8, n ? 1 : 0); G.rect(80, CY + 4, 8, 8, c);
    if (!n) { G.fill(66, CY - 6, 36, 32, 0); G.rect(64, CY - 8, 40, 64); for (let y = CY - 4; y < CY + 26; y += 4) G.hline(66, 101, y); G.fill(76, CY + 28, 16, 28, 0); G.rect(76, CY + 28, 16, 28); G.line(76, CY + 28, 92, CY + 56); G.line(92, CY + 28, 76, CY + 56); G.fill(80, CY + 4, 8, 8, 0); G.rect(80, CY + 4, 8, 8); }
    G.fill(112, CY - 28, 18, 84, c); G.fillCircle(121, CY - 28, 9, c); if (!n) { G.fill(114, CY - 28, 14, 82, 0); G.fillCircle(121, CY - 28, 7, 0); for (let y = CY - 24; y < CY + 56; y += 8) G.hline(113, 128, y); }
    for (let i = 0; i < 3; i++) G.tri(151 - 9 - i * 5, CY + 30 - i * 14 + 14, 151, CY + 30 - i * 14 - 6, 151 + 9 + i * 5, CY + 30 - i * 14 + 14, c);
    G.fill(149, CY + 44, 4, 12, c);
    // settled snow drawn as white caps over the scene
    for (let x = CX - R; x < CX + R; x++) { const p = this.pile[x]; if (p > 0.4) { const top = this.surface(x); G.vline(x, top, top + p, n ? 0 : 0); G.px(x, top - 1, n ? 0 : 1); } }
    for (const f of this.flakes) { if (n) { G.px(f.x, f.y, 0); G.px(f.x + 1, f.y, 0); } else { G.px(f.x, f.y, 1); if (!f.on) G.px(f.x + 1, f.y + 1, 1); } }
    // glass and base
    G.circle(CX, CY, R); G.circle(CX, CY, R + 1); G.line(CX - 54, CY - 62, CX - 38, CY - 74); G.line(CX - 58, CY - 54, CX - 54, CY - 58);
    G.fill(CX - 70, CY + R - 12, 140, 6, 0); G.fill(CX - 64, CY + R - 6, 128, 22, 1); G.tri(CX - 78, CY + R + 22, CX - 64, CY + R - 6, CX - 64, CY + R + 22); G.tri(CX + 78, CY + R + 22, CX + 64, CY + R - 6, CX + 64, CY + R + 22);
    G.fill(CX - 78, CY + R + 22, 156, 4, 1); G.text('BROWN BOX', CX, CY + R - 3, 'b', 0, 'center');
    ['SHAKE', n ? 'DAY' : 'NIGHT', '', '', '', '', ''].forEach((t, i) => t && softLabel(i, t, false));
    G.text('RUN shakes, 2 4 6 8 shake that way', 103, 300, 's', 1, 'center');
  },
};

// ---------------------------------------------------------------- KEYPAD ORGAN
const ORG_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'DOT'];
const ORG_SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17]; // major scale from 1 up
const ORG_VOICES = [['Organ', 'square'], ['Flute', 'sine'], ['Reed', 'triangle'], ['Fiddle', 'sawtooth']];
const ORG_SONGS = [ // [scale step (index into the keys), beats]; -1 = rest. All public domain.
  { n: 'Old MacDonald', s: [[4, 1], [4, 1], [4, 1], [0, 1], [5, 1], [5, 1], [4, 2], [9, 1], [9, 1], [8, 1], [8, 1], [7, 3], [-1, 1], [4, 1], [4, 1], [4, 1], [0, 1], [5, 1], [5, 1], [4, 2], [9, 1], [9, 1], [8, 1], [8, 1], [7, 3]] },
  { n: 'Turkey in the Straw', s: [[2, 0.5], [1, 0.5], [0, 1], [0, 0.5], [0, 0.5], [0, 0.5], [1, 0.5], [2, 1], [4, 1], [4, 1], [4, 0.5], [2, 0.5], [4, 0.5], [5, 0.5], [7, 1], [7, 1], [7, 1], [5, 0.5], [4, 0.5], [2, 0.5], [1, 0.5], [0, 1], [1, 1], [2, 2]] },
  { n: 'Oh! Susanna', s: [[0, 0.5], [1, 0.5], [2, 1], [4, 1], [4, 1.5], [5, 0.5], [4, 1], [2, 1], [0, 1.5], [1, 0.5], [2, 1], [2, 1], [1, 1], [0, 1], [1, 3], [-1, 1], [0, 0.5], [1, 0.5], [2, 1], [4, 1], [4, 1.5], [5, 0.5], [4, 1], [2, 1], [0, 1.5], [1, 0.5], [2, 1], [2, 1], [1, 1], [1, 1], [0, 3]] },
  { n: 'Home on the Range', s: [[4, 1], [4, 1], [7, 1], [8, 2], [7, 1], [6, 1], [5, 1], [3, 1], [3, 1], [3, 1], [4, 1], [5, 2], [3, 1], [3, 1], [2, 1], [1, 1], [2, 1], [4, 3]] },
  { n: 'Amazing Grace', s: [[0, 1], [3, 2], [5, 0.5], [3, 0.5], [5, 2], [4, 1], [3, 2], [1, 1], [0, 2], [0, 1], [3, 2], [5, 0.5], [3, 0.5], [5, 2], [4, 1], [7, 3]] },
];
const ORGAN = {
  page2: true,
  start() { Object.assign(this, { t: 0, voice: STORE.get('organ.voice', 0), oct: STORE.get('organ.oct', 0), rec: false, tape: STORE.get('organ.tape', []), song: -1, songI: 0, songT: 0, lit: {}, roll: [], playTape: -1, recT0: 0, pick: 0 }); },
  stop() { STORE.set('organ.voice', this.voice); STORE.set('organ.oct', this.oct); STORE.set('organ.tape', this.tape.slice(0, 400)); },
  note(i, dur = 0.35) {
    const f = NOTE(60 + this.oct * 12 + ORG_SCALE[i]), v = ORG_VOICES[this.voice][1];
    SND.tone(f, dur, v, 0, v === 'square' ? 0.45 : 0.8); if (v === 'square') SND.tone(f * 2, dur, 'square', 0, 0.15);
    this.lit[i] = 0.25; this.roll.push({ i, t: 0 });
  },
  key(k, down) {
    if (TOY.key(k, down)) return; if (!down) return;
    const i = ORG_KEYS.indexOf(k);
    if (i >= 0) { this.note(i); if (this.rec) this.tape.push([i, this.t - this.recT0]); return; }
    if (k === 'A') this.voice = (this.voice + 1) % ORG_VOICES.length;
    else if (k === 'B') this.oct = this.oct >= 1 ? -1 : this.oct + 1;
    else if (k === 'C') { this.rec = !this.rec; if (this.rec) { this.tape = []; this.recT0 = this.t; this.song = -1; } SND.tone(this.rec ? 1200 : 500, 0.06); }
    else if (k === 'D') { if (this.tape.length) { this.rec = false; this.playTape = 0; this.playT0 = this.t; this.song = -1; } else TOY.msg(this, 'Nothing recorded (C records)'); }
    else if (k === 'E') { this.pick = (this.pick + 1) % ORG_SONGS.length; TOY.msg(this, ORG_SONGS[this.pick].n, 1); }
    else if (k === 'RUN' || k === 'F') { if (this.song >= 0) this.song = -1; else { this.song = this.pick; this.songI = 0; this.songT = 0; this.playTape = -1; } }
  },
  update(dt) {
    this.t += dt; if (this.toastT > 0) this.toastT -= dt;
    for (const k in this.lit) this.lit[k] -= dt;
    for (const r of this.roll) r.t += dt; this.roll = this.roll.filter(r => r.t < 2.4);
    if (this.song >= 0) { this.songT -= dt; if (this.songT <= 0) { const S = ORG_SONGS[this.song].s; if (this.songI >= S.length) { this.song = -1; return; } const [n, b] = S[this.songI++]; if (n >= 0) this.note(n, b * 0.3); this.songT = b * 0.34; } }
    if (this.playTape >= 0) { const el = this.t - this.playT0; while (this.playTape < this.tape.length && this.tape[this.playTape][1] <= el) this.note(this.tape[this.playTape++][0]); if (this.playTape >= this.tape.length) this.playTape = -1; }
  },
  draw() {
    G.clear(0); header('TOOLS', 'ORGAN', ORG_VOICES[this.voice][0]);
    // piano roll: notes rise up the screen as you play
    G.rect(2, 26, 202, 120);
    for (const r of this.roll) { const x = 6 + r.i * 18, y = 140 - r.t * 50; if (y > 28) G.fill(x, y, 14, 6, 1); }
    // keys laid out like the keypad
    const pos = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'DOT', '0'], names = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C', 'D', 'E', 'F'];
    pos.forEach((k, j) => { const i = ORG_KEYS.indexOf(k), x = 12 + (j % 3) * 62, y = 156 + Math.floor(j / 3) * 30, on = this.lit[i] > 0; on ? G.fill(x, y, 56, 26, 1) : G.rect(x, y, 56, 26); G.text((k === 'DOT' ? '.' : k), x + 6, y + 5, 'b', on ? 0 : 1); G.text(names[i], x + 50, y + 6, 'm', on ? 0 : 1, 'right'); });
    G.text('Octave ' + (this.oct > 0 ? '+' : '') + this.oct + (this.rec ? '   REC ' + this.tape.length : this.tape.length ? '   tape: ' + this.tape.length + ' notes' : ''), 4, 278, 's');
    G.text(this.song >= 0 ? 'Playing ' + ORG_SONGS[this.song].n : 'Song: ' + ORG_SONGS[this.pick].n + ' (RUN plays)', 4, 292, 's');
    if (this.rec && ((this.t * 2) | 0) % 2) G.fillCircle(196, 34, 4, 1);
    ['VOICE', 'OCTAVE', 'REC', 'PLAY', 'SONG', this.song >= 0 ? 'STOP' : 'GO', ''].forEach((t, i) => t && softLabel(i, t, (i === 2 && this.rec) || (i === 5 && this.song >= 0)));
    TOY.drawMsg(this);
  },
};

// ---------------------------------------------------------------- BARNYARD SOUNDBOARD
const SB_ICON = {
  rooster(x, y) { G.fillCircle(x, y + 4, 6, 1); G.fillCircle(x + 6, y - 4, 3, 1); G.tri(x + 8, y - 4, x + 12, y - 3, x + 8, y - 2); G.fill(x + 4, y - 9, 4, 3, 1); G.line(x - 6, y + 2, x - 10, y - 6); G.line(x - 6, y + 4, x - 11, y - 2); G.vline(x - 1, y + 10, y + 13); G.vline(x + 2, y + 10, y + 13); },
  cow(x, y) { G.fill(x - 10, y - 2, 18, 9, 1); G.fill(x + 6, y - 6, 7, 7, 1); G.fill(x - 4, y, 4, 4, 0); G.vline(x - 9, y + 7, y + 12); G.vline(x + 6, y + 7, y + 12); G.px(x + 7, y - 8); G.px(x + 12, y - 8); },
  pig(x, y) { G.fillCircle(x, y + 2, 8, 1); G.fill(x + 7, y, 4, 4, 1); G.px(x + 9, y + 1, 0); G.vline(x - 4, y + 9, y + 12); G.vline(x + 4, y + 9, y + 12); G.circle(x - 10, y - 1, 2); G.tri(x + 2, y - 5, x + 6, y - 9, x + 6, y - 4); },
  sheep(x, y) { for (let i = 0; i < 5; i++) G.fillCircle(x - 7 + i * 3, y + 1 + (i % 2) * 2, 4, 1); G.fill(x + 7, y - 3, 5, 6, 1); G.vline(x - 6, y + 6, y + 11); G.vline(x + 4, y + 6, y + 11); },
  horse(x, y) { G.fill(x - 9, y, 16, 7, 1); G.line(x + 6, y, x + 10, y - 8); G.line(x + 7, y, x + 11, y - 8); G.fill(x + 9, y - 9, 5, 3, 1); G.vline(x - 8, y + 7, y + 13); G.vline(x + 5, y + 7, y + 13); G.line(x - 9, y, x - 12, y + 7); },
  dog(x, y) { G.fill(x - 8, y, 13, 6, 1); G.fill(x + 4, y - 5, 6, 6, 1); G.fill(x + 9, y - 3, 3, 2, 1); G.vline(x + 4, y - 7, y - 4); G.vline(x - 7, y + 6, y + 11); G.vline(x + 3, y + 6, y + 11); G.line(x - 8, y, x - 11, y - 4); },
  hen(x, y) { G.fillCircle(x - 1, y + 3, 7, 1); G.fillCircle(x + 6, y - 4, 3, 1); G.tri(x + 8, y - 4, x + 11, y - 3, x + 8, y - 2); G.fill(x + 5, y - 8, 3, 2, 1); G.vline(x - 2, y + 9, y + 12); G.vline(x + 1, y + 9, y + 12); },
  tractor(x, y) { G.fill(x - 4, y - 4, 13, 7, 1); G.rect(x - 6, y - 12, 8, 8); G.fillCircle(x - 4, y + 6, 6, 1); G.fillCircle(x - 4, y + 6, 2, 0); G.fillCircle(x + 9, y + 8, 4, 1); G.vline(x + 6, y - 10, y - 4); },
  semi(x, y) { G.fill(x - 12, y - 6, 15, 12, 1); G.fill(x + 4, y - 2, 8, 8, 1); G.fill(x + 6, y, 4, 3, 0); for (const wx of [-9, 0, 9]) G.fillCircle(x + wx, y + 8, 3, 1); G.vline(x + 3, y - 10, y - 2); },
  train(x, y) { G.fill(x - 10, y - 4, 16, 9, 1); G.fill(x + 4, y - 9, 6, 14, 1); G.fill(x - 8, y - 9, 4, 5, 1); G.tri(x - 14, y + 5, x - 10, y - 1, x - 10, y + 5); for (const wx of [-6, 0, 6]) G.fillCircle(x + wx, y + 7, 3, 1); },
  gavel(x, y) { G.fill(x - 4, y - 8, 12, 7, 1); G.line(x + 2, y - 1, x - 6, y + 10); G.line(x + 3, y - 1, x - 5, y + 10); G.fill(x - 10, y + 10, 16, 3, 1); },
  bell(x, y) { G.tri(x - 8, y + 6, x, y - 8, x + 8, y + 6); G.fill(x - 9, y + 5, 18, 3, 1); G.fillCircle(x, y + 10, 2, 1); G.vline(x, y - 12, y - 8); },
};
const SOUNDS = [
  ['1', 'Rooster', 'rooster', () => { [[600, 900], [900, 720], [720, 1100], [1100, 760]].forEach(([a, b], i) => SND.tone(a, i === 3 ? 0.7 : 0.18, 'sawtooth', i * 0.17, 0.5, b)); }],
  ['2', 'Cow', 'cow', () => { SND.tone(150, 1.2, 'sawtooth', 0, 0.6, 120); SND.tone(300, 1.2, 'triangle', 0, 0.2, 230); }],
  ['3', 'Pig', 'pig', () => { for (let i = 0; i < 4; i++) { SND.noise(0.12, 0.6, i * 0.16, 700); SND.tone(220 - i * 10, 0.12, 'sawtooth', i * 0.16, 0.3, 160); } }],
  ['4', 'Sheep', 'sheep', () => { for (let i = 0; i < 10; i++) SND.tone(i % 2 ? 420 : 380, 0.07, 'sawtooth', i * 0.07, 0.4); }],
  ['5', 'Horse', 'horse', () => { for (let i = 0; i < 14; i++) SND.tone(1000 - i * 45 + (i % 2) * 60, 0.06, 'sawtooth', i * 0.06, 0.4); SND.noise(0.3, 0.4, 0.9, 900); }],
  ['6', 'Dog', 'dog', () => { for (const w of [0, 0.3]) { SND.noise(0.08, 0.8, w, 1500); SND.tone(320, 0.12, 'square', w, 0.4, 220); } }],
  ['7', 'Hen', 'hen', () => { [0, 0.15, 0.3].forEach(w => SND.tone(700, 0.06, 'square', w, 0.4, 600)); SND.tone(900, 0.35, 'square', 0.5, 0.4, 1200); }],
  ['8', 'Tractor', 'tractor', () => { SND.noise(0.5, 0.5, 0, 300); for (let i = 0; i < 24; i++) SND.tone(42 + Math.min(i, 10) * 3, 0.06, 'square', 0.4 + i * 0.07, 0.5); }],
  ['9', 'Air horn', 'semi', () => { SND.tone(220, 1.1, 'sawtooth', 0, 0.5); SND.tone(277, 1.1, 'sawtooth', 0, 0.4); SND.tone(330, 1.1, 'sawtooth', 0, 0.3); }],
  ['0', 'Train', 'train', () => { for (const w of [0, 0.9]) [311, 370, 466].forEach(f => SND.tone(f, 0.7, 'sine', w, 0.4)); }],
  ['DOT', 'Auction', 'gavel', () => { for (let i = 0; i < 28; i++) SND.tone(rnd(180, 420), 0.05, 'square', i * 0.065, 0.35); SND.tone(140, 0.1, 'square', 1.95, 0.8); SND.noise(0.06, 1, 1.95, 3000); }],
  ['RUN', 'Dinner bell', 'bell', () => { for (let i = 0; i < 6; i++) { SND.tone(1320, 0.4, 'triangle', i * 0.22, 0.5 - i * 0.07); SND.tone(1980, 0.3, 'sine', i * 0.22, 0.2); } }],
];
const SOUNDBOARD = {
  page2: true,
  start() { this.t = 0; this.hit = -1; this.hitT = 0; },
  stop() { },
  key(k, down) {
    if (TOY.key(k, down)) return; if (!down) return;
    const i = SOUNDS.findIndex(s => s[0] === k); if (i < 0) return;
    SND.ensure(); SOUNDS[i][3](); this.hit = i; this.hitT = 1.2;
  },
  update(dt) { this.t += dt; this.hitT -= dt; },
  draw() {
    G.clear(0); header('TOOLS', 'BARNYARD', '');
    SOUNDS.forEach(([k, name, icon], i) => {
      const x = 4 + (i % 3) * 78, y = 26 + Math.floor(i / 3) * 70, w = 74, h = 66, on = i === this.hit && this.hitT > 0;
      G.rect(x, y, w, h); if (on) G.rect(x + 1, y + 1, w - 2, h - 2);
      const wob = on ? Math.round(Math.sin(this.t * 30) * 2) : 0;
      SB_ICON[icon](x + w / 2 + wob, y + 24);
      G.text(name, x + w / 2, y + 44, 's', 1, 'center'); G.text(k === 'DOT' ? '.' : k, x + 4, y + 2, 's');
    });
  },
};

// ---------------------------------------------------------------- CROP CIRCLES (Conway's Game of Life)
const LIFE_N = 66, LIFE_C = 3;
const LIFE_PATS = [
  ['Glider', [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]]],
  ['R-pentomino', [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]]],
  ['Pulsar', (() => { const o = []; for (const s of [1, -1]) for (const t of [1, -1]) for (const [a, b] of [[2, 1], [3, 1], [4, 1], [1, 2], [1, 3], [1, 4], [6, 2], [6, 3], [6, 4], [2, 6], [3, 6], [4, 6]]) o.push([6 + s * a, 6 + t * b]); return o; })()],
  ['Glider gun', [[0, 4], [0, 5], [1, 4], [1, 5], [10, 4], [10, 5], [10, 6], [11, 3], [11, 7], [12, 2], [12, 8], [13, 2], [13, 8], [14, 5], [15, 3], [15, 7], [16, 4], [16, 5], [16, 6], [17, 5], [20, 2], [20, 3], [20, 4], [21, 2], [21, 3], [21, 4], [22, 1], [22, 5], [24, 0], [24, 1], [24, 5], [24, 6], [34, 2], [34, 3], [35, 2], [35, 3]]],
  ['Acorn', [[1, 0], [3, 1], [0, 2], [1, 2], [4, 2], [5, 2], [6, 2]]],
];
const LIFE = {
  page2: true,
  start() { this.t = 0; this.run = true; this.speed = 1; this.cx = 33; this.cy = 33; this.pat = 0; this.gen = 0; this.acc = 0; this.a = new Uint8Array(LIFE_N * LIFE_N); this.b = new Uint8Array(LIFE_N * LIFE_N); this.seed(); },
  stop() { },
  seed() { for (let i = 0; i < this.a.length; i++) this.a[i] = Math.random() < 0.22 ? 1 : 0; this.gen = 0; },
  stamp() { for (const [x, y] of LIFE_PATS[this.pat][1]) this.a[((this.cy + y) % LIFE_N) * LIFE_N + (this.cx + x) % LIFE_N] = 1; },
  step() {
    const N = LIFE_N, a = this.a, b = this.b;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) n += a[((y + dy + N) % N) * N + (x + dx + N) % N];
      const i = y * N + x; b[i] = n === 3 || (n === 2 && a[i]) ? 1 : 0;
    }
    [this.a, this.b] = [b, a]; this.gen++;
  },
  key(k, down) {
    if (TOY.key(k, down)) return; if (!down) return;
    const mv = { 2: [0, -1], 8: [0, 1], 4: [-1, 0], 6: [1, 0] }[k];
    if (mv) { this.cx = (this.cx + mv[0] * 2 + LIFE_N) % LIFE_N; this.cy = (this.cy + mv[1] * 2 + LIFE_N) % LIFE_N; return; }
    if (k === 'RUN') this.run = !this.run;
    else if (k === '5') { const i = this.cy * LIFE_N + this.cx; this.a[i] ^= 1; }
    else if (k === 'A') this.seed();
    else if (k === 'B') { this.a.fill(0); this.gen = 0; }
    else if (k === 'C') this.stamp();
    else if (k === 'D') this.pat = (this.pat + 1) % LIFE_PATS.length;
    else if (k === 'E') this.speed = this.speed >= 4 ? 1 : this.speed * 2;
    else if (k === '0' && !this.run) this.step();
  },
  update(dt) { this.t += dt; if (!this.run) return; this.acc += dt * this.speed * 8; while (this.acc >= 1) { this.acc--; this.step(); } },
  draw() {
    G.clear(0); header('TOOLS', 'LIFE', 'Crop Circles');
    const ox = 4, oy = 24;
    G.rect(ox - 2, oy - 2, LIFE_N * LIFE_C + 3, LIFE_N * LIFE_C + 3);
    let pop = 0;
    for (let y = 0; y < LIFE_N; y++) for (let x = 0; x < LIFE_N; x++) if (this.a[y * LIFE_N + x]) { pop++; G.fill(ox + x * LIFE_C, oy + y * LIFE_C, LIFE_C - 1, LIFE_C - 1, 1); }
    if (((this.t * 3) | 0) % 2) G.rect(ox + this.cx * LIFE_C - 2, oy + this.cy * LIFE_C - 2, LIFE_C + 3, LIFE_C + 3, 2);
    const y = 228; G.text('Generation ' + this.gen, 4, y, 's'); G.text('Plants ' + pop, 200, y, 's', 1, 'right');
    G.text('Stamp: ' + LIFE_PATS[this.pat][0] + '   speed x' + this.speed, 4, y + 14, 's');
    G.text((this.run ? 'RUN pauses' : 'RUN grows, 0 steps') + '   5 plant/pull one', 4, y + 30, 's');
    G.text('Each square lives on with 2 or 3', 4, y + 50, 's'); G.text('neighbors; a bare one sprouts with 3.', 4, y + 63, 's');
    ['SEED', 'CLEAR', 'STAMP', 'NEXT', 'SPEED', '', ''].forEach((t, i) => t && softLabel(i, t, false));
  },
};

// ---------------------------------------------------------------- CAMPFIRE
const CF = { W: 100, H: 64, X: 3, Y: 120, S: 2 }; // fire grid, drawn 2x
const CAMPFIRE = {
  page2: true,
  start() { this.t = 0; this.heat = 36; this.fire = new Uint8Array(CF.W * CF.H); this.sparks = []; this.stick = false; this.mallow = 0; this.burning = 0; this.logs = 3; this.stars = []; for (let i = 0; i < 30; i++) this.stars.push([rndi(0, 204), rndi(24, 90)]); },
  stop() { },
  key(k, down) {
    if (TOY.key(k, down)) return; if (!down) return;
    if (k === 'RUN' || k === 'A') { this.heat = Math.min(44, this.heat + 8); this.logs = Math.min(6, this.logs + 1); SND.noise(0.4, 0.6, 0, 600); for (let i = 0; i < 30; i++) this.sparks.push(this.spark()); }
    else if (k === 'B' || k === '5') { for (let i = 0; i < 18; i++) this.sparks.push(this.spark()); SND.noise(0.15, 0.7, 0, 3000); }
    else if (k === 'C') { this.stick = !this.stick; if (this.stick) { this.mallow = 0; this.burning = 0; } }
  },
  spark() { return { x: rnd(60, 150), y: CF.Y + CF.H * CF.S - rnd(20, 60), vx: rnd(-15, 15), vy: rnd(-90, -40), t: rnd(0.6, 1.6) }; },
  update(dt) {
    this.t += dt; this.heat = Math.max(26, this.heat - dt * 0.4); if (this.heat < 20 && this.logs > 1 && Math.random() < dt * 0.1) this.logs--;
    const F = this.fire, W = CF.W, H = CF.H;
    for (let x = 0; x < W; x++) { const e = Math.abs(x - W / 2) / (W / 2); F[(H - 1) * W + x] = e > 0.62 ? 0 : Math.max(0, this.heat * (1 - e * e * 1.6) * rnd(0.75, 1)) | 0; }
    for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) { const s = y * W + x, r = (Math.random() * 3) | 0, d = s - r + 1 - W, q = Math.random(); if (d >= 0) F[d] = Math.max(0, F[s] - (q < 0.42 ? 1 : q < 0.52 ? 2 : 0)); }
    for (const s of this.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt; } this.sparks = this.sparks.filter(s => s.t > 0);
    if (Math.random() < dt * 1.5) this.sparks.push(this.spark());
    if (Math.random() < dt * 2.5) SND.noise(rnd(0.02, 0.08), rnd(0.2, 0.6), 0, rnd(1500, 4000));
    if (this.stick) { if (this.burning > 0) this.burning += dt; else { this.mallow += dt * (this.heat / 36) * 0.18; if (this.mallow > 1.25) { this.burning = 0.01; TOY.msg(this, 'It caught fire! Blow it out (C)', 2); } } }
    if (this.toastT > 0) this.toastT -= dt;
  },
  draw() {
    G.clear(0); header('TOOLS', 'CAMPFIRE', '');
    G.fill(0, 22, T2W, 260, 1);
    for (const [x, y] of this.stars) G.px(x, y, ((this.t * 2 + x) | 0) % 7 ? 0 : 1);
    G.fillCircle(170, 46, 9, 0); G.fillCircle(175, 43, 8, 1);
    for (let x = 0; x < T2W; x += 2) { const h = 8 + ((x * 7) % 13) + ((x * 3) % 5); G.vline(x, 110 - h, 110, 1); }
    // fire: intensity to dither
    const F = this.fire;
    for (let y = 0; y < CF.H; y++) for (let x = 0; x < CF.W; x++) {
      const v = F[y * CF.W + x]; if (v < 4) continue;
      for (let sy = 0; sy < CF.S; sy++) for (let sx = 0; sx < CF.S; sx++) { const px = CF.X + x * CF.S + sx, py = CF.Y + y * CF.S + sy; if (bayer(px, py) < (v - 3) * 0.9) G.px(px, py, 0); }
    }
    for (const s of this.sparks) G.px(s.x, s.y, 0);
    // logs and rocks
    const by = CF.Y + CF.H * CF.S;
    for (let i = 0; i < this.logs; i++) { const y = by - 4 - (i % 3) * 5, x = 48 + (i % 2) * 22; G.fill(x, y, 70, 7, 0); G.rect(x, y, 70, 7, 1); G.hline(x + 4, x + 30, y + 3, 1); G.circle(x + 66, y + 3, 2, 1); }
    G.fill(0, by + 2, T2W, 80, 1); for (let x = 30; x < 180; x += 13) { G.fillCircle(x, by + 4, 6, 0); G.fillCircle(x, by + 4, 4, 1); }
    // the marshmallow on a stick
    if (this.stick) {
      G.line(196, 270, 112, CF.Y + 40, 0); G.line(197, 270, 113, CF.Y + 40, 0);
      const mx = 104, my = CF.Y + 36; G.fill(mx - 6, my - 5, 12, 10, 0); if (this.mallow > 0.4) G.pat(mx - 5, my - 4, 10, 8, this.mallow > 0.9 ? 'dense' : this.mallow > 0.65 ? 'checker' : 'sparse'); if (this.burning > 0) for (let i = 0; i < 6; i++) G.px(mx + rnd(-5, 5), my - 6 - rnd(0, 8), 0);
      G.textBg(this.burning > 0 ? 'Burnt!' : this.mallow > 0.9 ? 'Golden. Perfect.' : this.mallow > 0.6 ? 'Toasty' : 'Roasting...', 104, 290, 's', 'center');
    } else G.textBg('RUN adds a log', 104, 290, 's', 'center');
    ['LOG', 'POKE', this.stick ? 'EAT' : 'ROAST', '', '', '', ''].forEach((t, i) => t && softLabel(i, t, false));
    TOY.drawMsg(this);
  },
};

// ---------------------------------------------------------------- DICE & COIN
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
const DICE = {
  page2: true,
  start() { Object.assign(this, { t: 0, mode: 0, n: STORE.get('dice.n', 2), vals: [3, 4], roll: 0, coin: 0, flip: 0, side: 1, people: STORE.get('dice.people', 4), spin: 0, ang: 0, vang: 0, pickd: -1, heads: 0, tails: 0 }); },
  stop() { STORE.set('dice.n', this.n); STORE.set('dice.people', this.people); },
  go() {
    if (this.mode === 0) { this.roll = 0.9; SND.noise(0.5, 0.5, 0, 2500); }
    else if (this.mode === 1) { this.flip = 1.2; this.side = Math.random() < 0.5 ? 1 : 0; SND.tone(1800, 0.05); }
    else { this.vang = rnd(9, 14); this.pickd = -1; }
  },
  key(k, down) {
    if (TOY.key(k, down)) return; if (!down) return;
    if (k === 'RUN' || k === '5') this.go();
    else if (k === 'A') this.mode = 0; else if (k === 'B') this.mode = 1; else if (k === 'C') this.mode = 2;
    else if (k === '2' || k === '8') { if (this.mode === 0) this.n = clamp(this.n + (k === '2' ? 1 : -1), 1, 5); if (this.mode === 2) this.people = clamp(this.people + (k === '2' ? 1 : -1), 2, 8); }
  },
  update(dt) {
    this.t += dt;
    if (this.roll > 0) { this.roll -= dt; this.vals = Array.from({ length: this.n }, () => rndi(1, 6)); if (this.roll <= 0) SND.tone(500, 0.05); }
    if (this.flip > 0) { this.flip -= dt; if (this.flip <= 0) { this.side ? this.heads++ : this.tails++; SND.tone(this.side ? 1200 : 800, 0.1); } }
    if (this.vang > 0) { const a0 = this.ang; this.ang += this.vang * dt; this.vang = Math.max(0, this.vang - dt * 4.5); if (Math.floor(a0 / (Math.PI * 2 / this.people)) !== Math.floor(this.ang / (Math.PI * 2 / this.people))) SND.tone(1600, 0.01); if (this.vang === 0) { this.pickd = Math.floor(((this.ang % (Math.PI * 2)) / (Math.PI * 2)) * this.people); SND.seq([NOTE(72), NOTE(79)], 0.08); } }
  },
  draw() {
    G.clear(0); header('TOOLS', ['DICE', 'COIN', 'SPINNER'][this.mode], 'Dice & Coin');
    if (this.mode === 0) {
      const s = 44, n = this.vals.length, tot = this.vals.reduce((a, b) => a + b, 0);
      this.vals.forEach((v, i) => { const x = 103 + (i - (n - 1) / 2) * (s + 6) - s / 2 + (this.roll > 0 ? rnd(-3, 3) : 0), y = 100 + (i % 2) * 20 + (this.roll > 0 ? rnd(-6, 6) : 0); G.fill(x, y, s, s, 0); G.rect(x, y, s, s); G.rect(x + 1, y + 1, s - 2, s - 2); for (const [px, py] of PIPS[v]) G.fillCircle(x + s / 2 + px * 12, y + s / 2 + py * 12, 4, 1); });
      if (this.roll <= 0) G.text('Total ' + tot, 103, 190, 'l', 1, 'center');
      G.text(this.n + ' dice (2/8 more or fewer)', 103, 240, 's', 1, 'center');
    } else if (this.mode === 1) {
      const sq = this.flip > 0 ? Math.abs(Math.cos(this.flip * 18)) : 1, side = this.flip > 0 ? Math.cos(this.flip * 18) > 0 : this.side, cy = 130 - (this.flip > 0 ? Math.sin(this.flip / 1.2 * Math.PI) * 60 : 0), rx = 40, ry = Math.max(3, 40 * sq);
      for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y / ry) ** 2)); G.hline(103 - w, 103 + w, cy + y); }
      if (sq > 0.5) { if (side) { G.fillCircle(103, cy - 8 * sq, 10 * sq, 0); G.fill(91, cy + 2, 24, 14 * sq, 0); G.text('HEADS', 103, cy + 18 * sq, 's', 0, 'center'); } else { G.fill(90, cy - 10 * sq, 22, 12 * sq, 0); G.fillCircle(92, cy + 8 * sq, 8 * sq, 0); G.fillCircle(116, cy + 10 * sq, 5 * sq, 0); G.text('TAILS', 103, cy + 20 * sq, 's', 0, 'center'); } }
      if (this.flip <= 0) G.text(this.side ? 'HEADS' : 'TAILS', 103, 196, 'l', 1, 'center');
      G.text('Heads ' + this.heads + '   Tails ' + this.tails, 103, 240, 's', 1, 'center');
    } else {
      const cx = 103, cy = 128, R = 78, n = this.people;
      G.circle(cx, cy, R); G.circle(cx, cy, R + 1);
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2; G.line(cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R); const am = a + Math.PI / n; G.text(String(i + 1), cx + Math.cos(am) * R * 0.7, cy + Math.sin(am) * R * 0.7 - 8, 'b', 1, 'center'); }
      const a = this.ang - Math.PI / 2; G.tri(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8), cx + Math.cos(a + 2.6) * 12, cy + Math.sin(a + 2.6) * 12, cx + Math.cos(a - 2.6) * 12, cy + Math.sin(a - 2.6) * 12); G.fillCircle(cx, cy, 4, 1);
      G.text(this.pickd >= 0 ? 'Number ' + (this.pickd + 1) + ' is buying lunch' : n + ' people (2/8 changes)', 103, 216, 'b', 1, 'center');
      G.text('Who drives? Who buys? Spin it.', 103, 240, 's', 1, 'center');
    }
    G.text('RUN ' + ['rolls', 'flips', 'spins'][this.mode], 103, 280, 'm', 1, 'center');
    ['DICE', 'COIN', 'SPIN', '', '', '', ''].forEach((t, i) => t && softLabel(i, t, i === this.mode));
  },
};

// ---------------------------------------------------------------- the second toys page
const TOYS_PAGE2 = new ListPage({
  left: 'TOOLS', right: 'TOYS 2', back: () => TOYS_PAGE, next: () => TOYS_PAGE,
  items: () => [
    { label: 'Snow Globe', icon: 'play', act: () => SHELL.launch(SNOWGLOBE) },
    { label: 'Keypad Organ', icon: 'play', act: () => SHELL.launch(ORGAN) },
    { label: 'Barnyard Sounds', icon: 'play', act: () => SHELL.launch(SOUNDBOARD) },
    { label: 'Crop Circles', icon: 'play', act: () => SHELL.launch(LIFE) },
    { label: 'Campfire', icon: 'play', act: () => SHELL.launch(CAMPFIRE) },
    { label: 'Dice & Coin', icon: 'play', act: () => SHELL.launch(DICE) },
    backItem(() => TOYS_PAGE),
  ],
});

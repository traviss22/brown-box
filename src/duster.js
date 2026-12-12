// ===== DELTA DUSTER — aerial application side-scroller =====
'use strict';
const GY = 262, PX = 46, HUD_H = 45;
const FIELD_NAMES = ['Pump 3', 'Big Ditch', 'Gin Field', 'Levee 40', 'Back 80', 'Shop Field', 'Bayou 20', 'Pecan Row', 'Railroad', 'Slough', 'Sandy 60', 'Section 9', 'Well 4', 'Tower Fld', 'Mud Hole', 'County Rd'];
const CROPS_D = ['cotton', 'rice', 'soy'];

const DUSTER = {
  state: 'title', t: 0,
  start() { this.state = 'title'; this.t = 0; this.hi = STORE.get('hi.duster', 0); this.paused = false; this.quitArm = 0; this.titleX = 0; this.titleParts = []; },
  newGame() {
    Object.assign(this, {
      state: 'play', cam: 0, genX: 0, objs: [], fields: [], parts: [], fx: [], msgs: [], clouds: [],
      y: 120, vy: 0, speed: 0, cruise: 80, throttle: 0, fuel: 100, chem: 100, lives: 2, inv: 2, ps: 'fly', psT: 0,
      score: 0, fieldsDone: 0, acres: 0, covSum: 0, complaints: 0, level: 1, sinceStrip: 0, stripEvery: 3, fieldIx: rndi(0, 15),
      wind: rndi(-10, 10), sprayT: 0, cause: '', birdT: 4, perfect: 0,
    });
    this.speed = this.cruise;
    for (let i = 0; i < 5; i++) this.clouds.push({ x: rnd(0, 400), y: rnd(80, 150), w: rndi(24, 46) });
    // opening: a little gap then the first field
    this.genX = 120;
    while (this.genX < 800) this.genChunk();
    this.say('SPRAY THE FIELDS - FLY LOW', 2.5);
    this.engine(true);
  },
  say(txt, t = 1.8) { this.msgs.push({ txt, t }); if (this.msgs.length > 3) this.msgs.shift(); },
  // ---------- world generation ----------
  genChunk() {
    if (this.sinceStrip >= this.stripEvery) { this.genStrip(); this.sinceStrip = 0; this.stripEvery = rndi(3, 5); return; }
    this.genGap(); this.genField(); this.sinceStrip++;
  },
  add(o) { this.objs.push(o); return o; },
  genGap() {
    const lvl = this.level, L = rndi(70, 150), x0 = this.genX;
    const kinds = ['trees', 'trees', 'power', 'power', 'house', 'bins', 'pond', 'road'];
    if (lvl >= 2) kinds.push('tower', 'power');
    const k = pick(kinds);
    if (k === 'trees') { let x = x0 + 8; while (x < x0 + L - 10) { this.add({ t: 'tree', x, r: rndi(7, 12), h: rndi(20, 30 + lvl * 4) }); x += rndi(14, 22); } }
    else if (k === 'power') this.genPower(x0 + 8, x0 + L - 8);
    else if (k === 'house') { this.add({ t: 'house', x: x0 + L / 2 - 8, w: 16, h: 14, drift: 0, sens: true }); this.add({ t: 'tree', x: x0 + 10, r: 9, h: 26 }); if (L > 100) this.add({ t: 'tree', x: x0 + L - 12, r: 10, h: 30 }); }
    else if (k === 'bins') { let x = x0 + 14; const n = rndi(2, 3); for (let i = 0; i < n; i++) { const h = rndi(26, 40 + lvl * 3); this.add({ t: 'bin', x, w: 16, h }); x += 22; } if (Math.random() < 0.5) this.add({ t: 'leg', x: x + 4, w: 4, h: rndi(60, 80) }); }
    else if (k === 'pond') this.add({ t: 'pond', x: x0 + 12, w: L - 24, drift: 0, sens: true });
    else if (k === 'road') { this.add({ t: 'road', x: x0 + L / 2 - 6, w: 12 }); this.add({ t: 'tree', x: x0 + 8, r: 8, h: 22 }); }
    else if (k === 'tower') { this.add({ t: 'tower', x: x0 + L / 2, h: rndi(110, 150) }); }
    this.genX += L;
  },
  genPower(xa, xb) {
    const h = rndi(42, 56); const p1 = this.add({ t: 'pole', x: xa, h }), p2 = this.add({ t: 'pole', x: xb, h });
    this.add({ t: 'wire', xa, xb, ya: GY - h + 2, yb: GY - h + 2, sag: Math.min(18, (xb - xa) * 0.12) });
    this.add({ t: 'wire', xa, xb, ya: GY - h + 7, yb: GY - h + 7, sag: Math.min(18, (xb - xa) * 0.12) });
  },
  genField() {
    const L = rndi(200, 360), x0 = this.genX + 6;
    const f = { t: 'field', x: x0, w: L, crop: pick(CROPS_D), name: FIELD_NAMES[this.fieldIx++ % FIELD_NAMES.length], cov: new Uint8Array(Math.ceil(L / 2)), done: false };
    this.objs.push(f); this.fields.push(f);
    if (this.level >= 2 && Math.random() < 0.4) { const a = x0 + rndi(30, L - 160); this.genPower(a, a + rndi(110, 150)); }
    if (this.level >= 3 && Math.random() < 0.3) this.add({ t: 'tree', x: x0 + rndi(40, L - 40), r: 10, h: rndi(26, 36), lone: true });
    this.genX += L + 12;
  },
  genStrip() {
    const x0 = this.genX + 20, L = 300;
    this.add({ t: 'strip', x: x0, w: L });
    this.add({ t: 'sock', x: x0 + 30 });
    this.add({ t: 'hangar', x: x0 + L + 30, w: 34, h: 24 });
    this.genX = x0 + L + 80;
  },
  // ---------- helpers ----------
  wireY(o, x) { const t = (x - o.xa) / (o.xb - o.xa); return lerp(o.ya, o.yb, t) + o.sag * 4 * t * (1 - t); },
  stripUnder(wx) { return this.objs.find(o => o.t === 'strip' && wx >= o.x && wx <= o.x + o.w); },
  fieldAt(wx) { return this.fields.find(f => wx >= f.x && wx < f.x + f.w); },
  engine(on) {
    if (!SND.ac || !SND.on) return;
    if (on && !this.eng) {
      const o = SND.ac.createOscillator(), g = SND.ac.createGain(), f = SND.ac.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 70; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0.12;
      o.connect(f); f.connect(g); g.connect(SND.master); o.start(); this.eng = { o, g };
    } else if (!on && this.eng) { try { this.eng.o.stop(); } catch (e) { } this.eng = null; }
  },
  // ---------- input ----------
  key(k, down) {
    if (k === 'BRT' && down) { SHELL.settings.backlight = (SHELL.settings.backlight + 1) % 4; SHELL.applySettings(); SHELL.saveSettings(); return; }
    if (!down) return;
    if (k === 'CLR') {
      if (this.state !== 'play' || this.quitArm > 0) { this.engine(false); this.saveHi(); SHELL.exitApp(); return; }
      this.quitArm = 2; return;
    }
    if (this.state === 'title') { if (k === '5' || k === 'A' || k === '2' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.5) this.start(); return; }
    if (k === 'PAGE') { this.paused = !this.paused; this.engine(!this.paused && this.fuel > 0 && (this.ps === 'fly' || this.ps === 'takeoff' || this.ps === 'roll')); }
  },
  stop() { this.engine(false); this.saveHi(); },
  saveHi() { if (this.score > STORE.get('hi.duster', 0)) STORE.set('hi.duster', this.score); },
  // ---------- update ----------
  update(dt) {
    this.t += dt; if (this.quitArm > 0) this.quitArm -= dt;
    if (this.state === 'title') return this.updateTitle(dt);
    if (this.state !== 'play' || this.paused) return;
    const climb = IN.isDown('2', 'A', 'INFO'), dive = IN.isDown('8'), spray = IN.isDown('5', 'B', 'RUN');
    this.level = Math.min(8, 1 + Math.floor((this.worked || 0) / 4));
    this.cruise = 78 + (this.level - 1) * 5;
    // plane state machine
    if (this.ps === 'fly') {
      const thr = (IN.isDown('6') ? 1 : 0) - (IN.isDown('4') ? 1 : 0);
      const target = this.fuel > 0 ? this.cruise + thr * 26 : this.cruise * 0.8;
      this.speed = lerp(this.speed, target, Math.min(1, dt * 1.5));
      let ay = 112; if (climb && this.fuel > 0 && this.speed > 45) ay = -205; if (dive) ay += 140;
      if (this.fuel <= 0) ay = climb ? 18 : 70; // engine out: hold 2 to stretch the glide
      this.vy = clamp(this.vy + ay * dt, -92, this.fuel <= 0 && climb ? 60 : 112); this.vy *= (1 - dt * 0.6);
      this.y += this.vy * dt;
      if (this.y < HUD_H + 3) { this.y = HUD_H + 3; this.vy = Math.max(0, this.vy); }
      this.fuel = Math.max(0, this.fuel - dt * (1.7 + Math.max(0, thr) * 0.8));
      if (this.fuel <= 0 && !this.fuelOut) { this.fuelOut = true; this.say('ENGINE OUT - FIND THE STRIP', 3); this.engine(false); }
    } else if (this.ps === 'roll') {
      this.speed = Math.max(0, this.speed - 75 * dt); this.y = GY - 9; this.vy = 0;
      if (this.speed === 0) { this.ps = 'reload'; this.psT = 0; this.say('FUELING & LOADING', 2); }
    } else if (this.ps === 'reload') {
      this.psT += dt; this.fuel = Math.min(100, this.fuel + 60 * dt); this.chem = Math.min(100, this.chem + 60 * dt);
      if (this.psT > 0.4 && Math.floor(this.psT * 6) !== Math.floor((this.psT - dt) * 6)) SND.tone(500 + this.chem * 6, 0.04, 'square', 0, 0.2);
      if (this.fuel >= 100 && this.chem >= 100 && this.psT > 1.6) { this.ps = 'ready'; this.fuelOut = false; this.say('PRESS 2 TO TAKE OFF', 99); this.wind = rndi(-14, 14); }
    } else if (this.ps === 'ready') {
      if (climb) { this.ps = 'takeoff'; this.msgs = []; this.engine(true); }
    } else if (this.ps === 'takeoff') {
      this.speed = Math.min(this.cruise, this.speed + 55 * dt); this.y = GY - 9;
      if (this.speed > 50) { this.ps = 'fly'; this.vy = -40; }
    } else if (this.ps === 'crash') {
      this.psT += dt; this.speed = Math.max(0, this.speed - 120 * dt);
      if (this.psT > 2.6) {
        if (this.lives <= 0) return this.gameOver();
        this.lives--; this.ps = 'fly'; this.y = 110; this.vy = 0; this.inv = 2.2; this.speed = this.cruise;
        this.fuel = Math.max(this.fuel, 45); this.chem = Math.max(this.chem, 35); this.fuelOut = false; this.engine(true);
      }
    }
    if (this.eng) { this.eng.o.frequency.value = 50 + this.speed * 0.5 + (climb ? 12 : 0); }
    this.cam += this.speed * dt;
    if (this.inv > 0) this.inv -= dt;
    // spraying
    this.sprayT -= dt;
    if (spray && this.chem > 0 && (this.ps === 'fly')) {
      this.chem = Math.max(0, this.chem - dt * 6.5);
      for (let i = 0; i < 3; i++) this.parts.push({ x: this.cam + PX + 3 + rnd(-2, 6), y: this.y + 8 + rnd(0, 2), vx: this.speed * 0.35 + rnd(-6, 6), vy: rnd(18, 30), l: rnd(0.36, 0.76) });
      if (this.sprayT <= 0) { SND.noise(0.09, 0.08, 0, 6000); this.sprayT = 0.09; }
      if (this.chem <= 0) this.say('HOPPER EMPTY - LAND TO RELOAD', 2.5);
    }
    const windPx = this.wind * 2.2;
    for (const p of this.parts) {
      p.vx += (windPx - p.vx) * dt * 1.6 + rnd(-1, 1) * 90 * dt; p.vy = Math.min(55, p.vy + 60 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt;
      if (p.y >= GY - 2) { p.l = 0; this.land(p.x); }
    }
    this.parts = this.parts.filter(p => p.l > 0);
    // fx
    for (const q of this.fx) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.g || 0) * dt; q.l -= dt; }
    this.fx = this.fx.filter(q => q.l > 0);
    for (const m of this.msgs) m.t -= dt; this.msgs = this.msgs.filter(m => m.t > 0);
    // birds
    this.birdT -= dt;
    if (this.birdT <= 0 && this.ps === 'fly') { this.birdT = rnd(3, 7) / Math.min(this.level, 4); const by = rnd(70, GY - 50); for (let i = 0; i < rndi(1, 3); i++) this.add({ t: 'bird', x: this.cam + 260 + i * 12, y: by + i * 6, vx: -rnd(18, 34) }); }
    for (const o of this.objs) if (o.t === 'bird') { o.x += o.vx * dt; o.y += Math.sin(this.t * 3 + o.x) * 6 * dt; }
    // world upkeep
    while (this.genX < this.cam + 700) this.genChunk();
    this.objs = this.objs.filter(o => (o.x + (o.w || 0) + (o.xb ? o.xb - o.x : 0) + 60) > this.cam || o.t === 'wire' && o.xb > this.cam - 10);
    // finish fields we have flown past
    for (const f of this.fields) if (!f.done && f.x + f.w < this.cam + PX - 30) this.scoreField(f);
    this.fields = this.fields.filter(f => !f.done || f.x + f.w > this.cam - 40);
    if (this.ps === 'fly' || this.ps === 'roll' || this.ps === 'takeoff') this.collide();
  },
  land(wx) { // a spray droplet reached the ground
    const f = this.fieldAt(wx);
    if (f) { const i = Math.floor((wx - f.x) / 2); for (let j = i - 1; j <= i + 1; j++) if (j >= 0 && j < f.cov.length && f.cov[j] < 250) f.cov[j]++; return; }
    for (const o of this.objs) {
      if (o.sens && wx >= o.x - 4 && wx <= o.x + o.w + 4) {
        o.drift++;
        if (o.drift === 14) {
          this.complaints++; this.score = Math.max(0, this.score - 250); SND.seq([NOTE(60), NOTE(54)], 0.18, 'square', 0.5);
          this.say(o.t === 'house' ? 'DRIFT COMPLAINT! -250' : 'SPRAYED THE POND! -250', 2.2);
          if (this.complaints >= 3) { this.cause = 'LICENSE SUSPENDED - 3 DRIFT COMPLAINTS'; this.crashFx(); this.lives = 0; this.ps = 'crash'; this.psT = 1.5; }
        }
        return;
      }
    }
  },
  scoreField(f) {
    f.done = true;
    const pct = this.covPct(f), ac = Math.round(f.w / 4);
    this.fieldsDone++; if (pct >= 0.3) this.worked = (this.worked || 0) + 1; this.covSum += pct; this.acres += ac * pct;
    let pts = Math.round(ac * pct) * 10;
    if (pct >= 0.95) { pts += 250; this.perfect++; this.say(f.name + ' ' + Math.round(pct * 100) + '% CLEAN +' + pts, 2.2); SND.seq([NOTE(76), NOTE(79), NOTE(84)], 0.08); }
    else if (pct < 0.3) this.say(f.name + ' MISSED ' + Math.round(pct * 100) + '%', 2);
    else { this.say(f.name + ' ' + Math.round(pct * 100) + '%  +' + pts, 2); SND.tone(1200, 0.08); }
    this.score += pts;
  },
  covPct(f) { let c = 0; for (const v of f.cov) if (v >= 5) c++; return c / f.cov.length; },
  collide() {
    const x0 = this.cam + PX + 1, x1 = this.cam + PX + 22, y0 = this.y + 1, y1 = this.y + 8;
    const hit = (cause) => this.crash(cause);
    // ground
    if (y1 >= GY && this.ps === 'fly') {
      const s = this.stripUnder(x0) && this.stripUnder(x1);
      if (s && this.vy < 80) { this.ps = 'roll'; this.y = GY - 9; this.vy = 0; SND.tone(180, 0.15, 'square', 0, 0.4); this.say('NICE LANDING', 1.4); this.score += 100; return; }
      return hit(s ? 'HARD LANDING' : this.fieldAt(x0) ? 'PLOWED INTO THE CROP' : 'HIT THE GROUND');
    }
    if (this.ps === 'roll' || this.ps === 'takeoff') { if (!this.stripUnder(x1 - 4)) return hit('RAN OFF THE STRIP'); }
    if (this.inv > 0 && this.ps === 'fly') return; // spawn protection covers obstacles only
    for (const o of this.objs) {
      if (o.x > x1 + 20 && o.t !== 'wire') continue;
      if (o.t === 'tree') { const cy = GY - o.h + o.r; if (x1 > o.x - o.r + 2 && x0 < o.x + o.r - 2 && y1 > cy - o.r + 2) return hit('CLIPPED A TREE'); }
      else if (o.t === 'pole' || o.t === 'leg') { if (x1 > o.x - 2 && x0 < o.x + 2 + (o.w || 0) && y1 > GY - o.h) return hit(o.t === 'pole' ? 'HIT A POWER POLE' : 'HIT THE GRAIN LEG'); }
      else if (o.t === 'wire') { for (let x = Math.max(x0, o.xa); x <= Math.min(x1, o.xb); x += 2) { const wy = this.wireY(o, x); if (wy >= y0 && wy <= y1) return hit('CAUGHT A POWER LINE'); } }
      else if (o.t === 'house' || o.t === 'bin' || o.t === 'hangar') { const top = GY - o.h - (o.t === 'bin' ? 6 : o.t === 'house' ? 0 : 0); if (x1 > o.x && x0 < o.x + o.w && y1 > top) return hit(o.t === 'house' ? 'HIT A HOUSE' : o.t === 'bin' ? 'HIT A GRAIN BIN' : 'HIT THE HANGAR'); }
      else if (o.t === 'tower') { if (x1 > o.x - 4 && x0 < o.x + 4 && y1 > GY - o.h) return hit('HIT THE TOWER'); for (const s of [-1, 1]) { const gx = o.x + s * 40, gyTop = GY - o.h * 0.6; for (let x = Math.max(x0, Math.min(o.x, gx)); x <= Math.min(x1, Math.max(o.x, gx)); x += 2) { const t = (x - o.x) / (gx - o.x), wy = lerp(gyTop, GY, t); if (wy >= y0 && wy <= y1) return hit('CAUGHT A GUY WIRE'); } } }
      else if (o.t === 'bird') { if (o.x > x0 - 3 && o.x < x1 + 3 && o.y > y0 - 3 && o.y < y1 + 3) return hit('BIRD STRIKE'); }
    }
  },
  crash(cause) { this.cause = cause; this.ps = 'crash'; this.psT = 0; this.crashFx(); this.say(cause, 2.6); this.engine(false); },
  crashFx() {
    SND.noise(1.1, 1, 0, 900); SND.tone(160, 0.6, 'sawtooth', 0, 0.3, 40);
    const cx = this.cam + PX + 12, cy = this.y + 4;
    for (let i = 0; i < 40; i++) { const a = rnd(0, Math.PI * 2), v = rnd(20, 110); this.fx.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, g: 140, l: rnd(0.5, 1.4) }); }
    for (let i = 0; i < 8; i++) this.fx.push({ x: cx + rnd(-8, 8), y: cy, vx: rnd(-8, 8), vy: rnd(-30, -12), l: rnd(1.2, 2.4), smoke: rndi(3, 6) });
  },
  gameOver() {
    this.state = 'over'; this.t = 0; this.engine(false);
    this.newHi = this.score > STORE.get('hi.duster', 0); this.saveHi(); this.hi = Math.max(this.hi, this.score);
    SND.seq([NOTE(67), NOTE(64), NOTE(60), NOTE(55)], 0.22, 'triangle', 0.5);
  },
  updateTitle(dt) {
    this.titleX += 60 * dt;
    if (Math.random() < 0.8) this.titleParts.push({ x: 70, y: 196 + Math.sin(this.t * 2) * 6, vx: -40 + rnd(-10, 10), vy: rnd(15, 30), l: 1.2 });
    for (const p of this.titleParts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; p.l -= dt; if (p.y > 228) p.l = 0; }
    this.titleParts = this.titleParts.filter(p => p.l > 0);
  },
  // ---------- draw ----------
  draw() {
    G.clear(0);
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return this.drawOver();
    const cam = this.cam, sx = (wx) => Math.round(wx - cam);
    // clouds (parallax)
    for (const c of this.clouds) {
      let x = ((c.x - cam * 0.25) % 420 + 420) % 420 - 60;
      this.cloud(x, c.y, c.w);
    }
    // ground
    G.fill(0, GY, W, 2, 1);
    for (let y = GY + 6; y < 300; y += 4) for (let x = ((-Math.floor(cam) % 4) + 4) % 4 + ((y >> 2) & 1) * 2; x < W; x += 4) G.px(x, y);
    // objects
    for (const o of this.objs) {
      const x = sx(o.x);
      if (o.t === 'field') this.drawField(o, x);
      else if (o.t === 'strip') { if (x > W || x + o.w < 0) continue; G.fill(x, GY, o.w, 6, 1); for (let d = 6; d < o.w - 6; d += 16) G.fill(x + d, GY + 2, 8, 2, 0); G.text('STRIP', x + o.w / 2, GY + 8, 's', 1, 'center'); }
      else if (o.t === 'pond') { G.fill(x, GY, o.w, 2, 0); for (let y = GY + 1; y < GY + 9; y += 2) { const ins = (y - GY) * 1.2; for (let xx = x + ins; xx < x + o.w - ins; xx += 3) G.px(xx + (y & 2), y); } G.line(x, GY, x + 8, GY + 9); G.line(x + o.w, GY, x + o.w - 8, GY + 9); }
      else if (o.t === 'road') { G.fill(x, GY - 1, o.w, 3, 1); G.fill(x + 2, GY, o.w - 4, 1, 0); }
    }
    for (const o of this.objs) {
      const x = sx(o.x);
      if (x < -60 && o.t !== 'wire') continue; if (x > W + 60) continue;
      if (o.t === 'tree') this.tree(x, o);
      else if (o.t === 'pole') { G.fill(x - 1, GY - o.h, 3, o.h, 1); G.fill(x - 7, GY - o.h + 1, 15, 2, 1); G.fill(x - 4, GY - o.h + 6, 9, 1, 1); }
      else if (o.t === 'wire') { let px = null, py = null; for (let wx = o.xa; wx <= o.xb; wx += 4) { const yy = this.wireY(o, wx); if (px !== null) G.line(px, py, sx(wx), yy); px = sx(wx); py = yy; } G.line(px, py, sx(o.xb), o.yb); }
      else if (o.t === 'house') G.sprite(SPRITES.house, x, GY - 14);
      else if (o.t === 'bin') { G.fill(x, GY - o.h, o.w, o.h, 1); for (let yy = GY - o.h + 3; yy < GY; yy += 3) G.hline(x + 2, x + o.w - 3, yy, 0); G.tri(x - 1, GY - o.h, x + o.w / 2, GY - o.h - 7, x + o.w + 1, GY - o.h, 1); }
      else if (o.t === 'leg') { G.fill(x, GY - o.h, o.w, o.h, 1); G.fill(x - 3, GY - o.h - 4, o.w + 6, 5, 1); G.line(x, GY - o.h + 6, x - 26, GY - 32); }
      else if (o.t === 'tower') { const top = GY - o.h; G.line(x - 4, GY, x, top); G.line(x + 4, GY, x, top); for (let yy = top + 6; yy < GY; yy += 8) { const w = (yy - top) / o.h * 4; G.line(x - w, yy, x + w, yy + 8); G.line(x + w, yy, x - w, yy + 8); } if (((this.t * 2) | 0) % 2) G.fill(x - 1, top - 3, 3, 3, 1); G.line(x, GY - o.h * 0.6, x - 40, GY); G.line(x, GY - o.h * 0.6, x + 40, GY); }
      else if (o.t === 'hangar') { G.fill(x, GY - o.h + 6, o.w, o.h - 6, 1); G.tri(x - 2, GY - o.h + 7, x + o.w / 2, GY - o.h, x + o.w + 2, GY - o.h + 7, 1); G.fill(x + 8, GY - 14, o.w - 16, 14, 0); for (let yy = GY - 12; yy < GY; yy += 3) G.hline(x + 9, x + o.w - 10, yy); }
      else if (o.t === 'sock') { G.fill(x, GY - 22, 2, 22, 1); const len = 4 + Math.abs(this.wind) * 0.8, dir = Math.sign(this.wind) || 1; for (let i = 0; i < len; i++) { const hh = 3 - i / len * 2; G.vline(x + 1 + dir * (i + 1), GY - 22 - hh, GY - 22 + hh * 0.5 + (Math.abs(this.wind) < 3 ? i * 0.6 : 0)); } }
      else if (o.t === 'bird') { const f = ((this.t * 8 + o.x) | 0) % 2; if (f) { G.line(x - 3, o.y - 2, x, o.y); G.line(x, o.y, x + 3, o.y - 2); } else { G.line(x - 3, o.y + 1, x, o.y); G.line(x, o.y, x + 3, o.y + 1); } }
    }
    // spray
    for (const p of this.parts) G.px(sx(p.x), p.y, 1);
    // plane
    if (this.ps !== 'crash') {
      const blink = this.inv > 0 && ((this.t * 10) | 0) % 2;
      if (!blink) { G.spriteHalo(SPRITES.plane, PX, this.y); if (this.fuel > 0 && this.ps !== 'reload' && this.ps !== 'ready') { const ph = ((this.t * 30) | 0) % 2; G.vline(PX + 24, this.y + (ph ? 1 : 4), this.y + (ph ? 4 : 7)); } }
    }
    for (const q of this.fx) { const x = sx(q.x); if (q.smoke) { G.circle(x, q.y, q.smoke + (2.4 - q.l) * 3); } else G.fill(x, q.y, 2, 2, 1); }
    this.drawHud();
  },
  cloud(x, y, w) {
    const lobes = [[0, 4, 7], [w * 0.3, 0, 9], [w * 0.6, 2, 8], [w * 0.85, 5, 6]];
    for (const [dx, dy, r] of lobes) G.fillCircle(x + dx, y + dy, r, 1);
    for (const [dx, dy, r] of lobes) G.fillCircle(x + dx, y + dy, r - 1, 0);
    G.fill(x - 6, y + 8, w + 12, 4, 0); G.hline(x - 6, x + w + 5, y + 11, 1);
  },
  tree(x, o) {
    const cy = GY - o.h + o.r;
    G.fill(x - 1, cy, 3, GY - cy, 1);
    G.fillCircle(x, cy, o.r, 1); G.fillCircle(x, cy, o.r - 1, 0);
    for (let yy = cy - o.r + 2; yy < cy + o.r - 1; yy++) for (let xx = x - o.r + 1; xx < x + o.r; xx++) if (((xx + yy) & 1) === 0 && (xx - x) ** 2 + (yy - cy) ** 2 < (o.r - 1.5) ** 2) G.px(xx, yy);
  },
  drawField(f, x) {
    if (x > W || x + f.w < 0) return;
    // furrows + coverage line
    for (let i = 0; i < f.w; i += 4) {
      const px = x + i; if (px < -4 || px > W + 4) continue;
      const covered = f.cov[i >> 1] >= 5;
      if (f.crop === 'cotton') { G.fill(px, GY - 4, 3, 3, 1); G.px(px + 1, GY - 5, covered ? 1 : 0); if (!covered) G.px(px + 1, GY - 3, 0); }
      else if (f.crop === 'rice') { G.vline(px, GY - 6, GY - 1); G.vline(px + 2, GY - 4, GY - 1); if (covered) G.px(px + 1, GY - 5); }
      else { G.fill(px, GY - 3, 3, 2, 1); G.px(px + 1, GY - 4); if (covered) G.px(px + 1, GY - 6); }
    }
    for (let i = 0; i < f.cov.length; i++) { const px = x + i * 2; if (px < 0 || px >= W) continue; const v = f.cov[i]; if (v >= 5) G.fill(px, GY + 3, 2, 2, 1); else if (v > 0) G.px(px, GY + 3); else if ((i & 1) === 0) G.px(px, GY + 4); }
    G.vline(x, GY + 2, GY + 6); G.vline(x + f.w, GY + 2, GY + 6);
  },
  drawHud() {
    G.fill(0, 0, W, HUD_H, 0); G.fill(0, HUD_H - 2, W, 2, 1);
    G.text('SCORE', 3, 1, 's'); G.text(String(this.score), 96, 0, 'b', 1, 'right');
    G.text('HI ' + Math.max(this.hi, this.score), 237, 1, 's', 1, 'right');
    const bar = (lbl, x, v) => { G.text(lbl, x, 16, 's'); const bx = x + 34; G.rect(bx, 18, 60, 8); G.fill(bx + 2, 20, Math.round(56 * v / 100), 4, 1); if (v < 20 && ((this.t * 4) | 0) % 2) G.fill(bx, 18, 60, 8, 2); };
    bar('FUEL', 3, this.fuel); bar('CHEM', 122, this.chem);
    const w = this.wind, arrow = w === 0 ? '-' : (w > 0 ? '>' : '<').repeat(Math.min(3, Math.ceil(Math.abs(w) / 5)));
    G.text('WIND ' + Math.abs(w) + ' ' + arrow, 3, 30, 's');
    G.text('LEVEL ' + this.level, 122, 30, 's');
    for (let i = 0; i < Math.min(this.lives, 5); i++) { G.fill(236 - i * 12 - 9, 35, 9, 2, 1); G.fill(236 - i * 12 - 9, 33, 2, 2, 1); G.fill(236 - i * 12 - 6, 37, 3, 1, 1); }
    // status line
    G.fill(0, 301, W, 19, 0); G.hline(0, W - 1, 301);
    const f = this.fieldAt(this.cam + PX + 10);
    let st;
    if (this.ps === 'reload' || this.ps === 'ready') st = 'ON THE STRIP';
    else if (f) st = f.name.toUpperCase() + '  ' + Math.round(this.covPct(f) * 100) + '%';
    else { const s = this.objs.find(o => o.t === 'strip' && o.x + o.w > this.cam + PX); st = s && s.x - this.cam < 600 ? 'STRIP AHEAD' : 'FERRYING'; }
    G.text(st, 3, 305, 'm');
    const agl = Math.max(0, Math.round((GY - this.y - 9) * 0.6));
    G.text('ALT ' + agl, 237, 305, 'm', 1, 'right');
    if (agl > 0 && agl <= 12 && f) G.text('IN RANGE', 178, 308, 's', 1, 'right');
    // messages
    this.msgs.forEach((m, i) => { const y = 52 + i * 15, wdt = G.measure(m.txt, 'b'); G.fill(120 - wdt / 2 - 3, y - 1, wdt + 6, 15, 0); G.text(m.txt, 120, y, 'b', 1, 'center'); });
    if (this.paused) { G.fill(70, 140, 100, 30, 0); G.rect(70, 140, 100, 30); G.text('PAUSED', 120, 148, 'b', 1, 'center'); }
    if (this.quitArm > 0) { G.fill(36, 196, 168, 22, 0); G.rect(36, 196, 168, 22); G.text('CLR again to quit', 120, 200, 'm', 1, 'center'); }
  },
  drawTitle() {
    G.text('DELTA', 120, 22, 'l', 1, 'center'); G.text('DUSTER', 120, 44, 'l', 1, 'center');
    G.hline(40, 200, 70); G.hline(40, 200, 72);
    G.text('Aerial application, Delta style', 120, 80, 's', 1, 'center');
    // little animated scene
    this.cloud(150 - (this.titleX * 0.3) % 280 + 60, 120, 40);
    G.fill(0, 228, W, 2, 1);
    for (let i = 0; i < 70; i++) { const x = ((i * 4 - this.titleX) % 280 + 280) % 280 - 20; G.fill(x, 224, 3, 3, 1); }
    G.spriteHalo(SPRITES.plane, 70, 188 + Math.sin(this.t * 2) * 6);
    for (const p of this.titleParts) G.px(p.x, p.y);
    G.text('2/INFO climb  8 dive  RUN spray', 120, 238, 's', 1, 'center');
    G.text('4/6 throttle   PAGE pause', 120, 250, 's', 1, 'center');
    G.text('Fly low to cover. Land on the strip', 120, 262, 's', 1, 'center');
    G.text('to refuel. Mind the wires & drift!', 120, 274, 's', 1, 'center');
    if (((this.t * 2) | 0) % 2 === 0) G.text('PRESS 5 TO START', 120, 290, 'b', 1, 'center');
    G.text('HIGH SCORE ' + this.hi, 120, 307, 's', 1, 'center');
  },
  drawOver() {
    G.text('GAME OVER', 120, 40, 'l', 1, 'center');
    wrapText(this.cause || '', 20, 72, 200, 'm', 15);
    const avg = this.fieldsDone ? this.covSum / this.fieldsDone * 100 : 0;
    [['Fields worked', this.fieldsDone], ['Acres covered', Math.round(this.acres)], ['Avg coverage', fmt(avg) + ' %'], ['Clean passes', this.perfect], ['Drift complaints', this.complaints], ['Score', this.score]]
      .forEach(([k, v], i) => { G.text(k, 24, 120 + i * 20, 'm'); G.text(String(v), 216, 120 + i * 20, 'b', 1, 'right'); });
    if (this.newHi && this.score > 0) G.text('NEW HIGH SCORE!', 120, 250, 'b', 1, 'center');
    if (this.t > 1.5 && ((this.t * 2) | 0) % 2 === 0) G.text('PRESS ANY KEY', 120, 284, 'm', 1, 'center');
  },
};

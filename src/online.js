// ===== ON THE LINE — hold the guidance line on RUN page 3: lightbar, error, shift track, mark point, end-row turns =====
'use strict';
const OL = { HZ: 50, BY: 236, CX: 103, ZN: 7, S0: 7.5, PASS: 640, SPACING: 30 };
const ONLINE = {
  state: 'title', t: 0,
  start() { this.state = 'title'; this.t = 0; this.hi = KIT.hi('online'); this.paused = false; this.quitArm = 0; },
  stop() { KIT.saveHi('online', Math.round(this.score || 0)); },
  newGame() {
    Object.assign(this, {
      state: 'play', score: 0, lives: 3, track: 1, mph: 6, s: 0, e: 0, h: 0, wheel: 0, shift: 0, autoT: 0, autos: 2,
      errSum: 0, errN: 0, marked: 0, passes: 0, offT: 0, turning: 0, slowT: 0, hitT: 0, msgT: 0, mult: 0, endT: 0, cause: '',
    });
    this.newPass();
    SND.seq([NOTE(72), NOTE(79), NOTE(84)], 0.1, 'square', 0.4);
  },
  newPass() {
    this.s = 0; this.curves = []; this.hazards = [];
    let s = 60;
    while (s < OL.PASS + 400) { const len = rnd(90, 220), k = Math.random() < 0.35 ? 0 : rnd(0.0015, Math.min(0.009, 0.0035 + this.track * 0.0003)) * (Math.random() < 0.5 ? -1 : 1); this.curves.push({ s0: s, s1: s + len, k }); s += len + rnd(20, 80); }
    if (this.track > 1) { let hs = 160; while (hs < OL.PASS - 120) { this.hazards.push({ s: hs, lat: rnd(-1.5, 1.5), kind: pick(this.track > 3 ? ['rock', 'stump', 'wet', 'rock'] : ['rock', 'wet']), hit: false, marked: false }); hs += rnd(170, 300) - Math.min(90, this.track * 8); } }
    this.turnDir = this.track % 2 ? 1 : -1; this.turnDone = false;
  },
  curv(s) { for (const c of this.curves) if (s >= c.s0 && s < c.s1) { const t = (s - c.s0) / (c.s1 - c.s0); return c.k * Math.sin(Math.PI * t); } return 0; },
  vel() { return this.mph * 1.4667 * 4 * (this.slowT > 0 ? 0.5 : 1); }, // game ft/s (sped up)
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN' || k === '2') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused || this.turning) return;
    if (k === '1') { this.shift = Math.max(-1, this.shift - 1); SND.tone(900, 0.04); }
    else if (k === '3') { this.shift = Math.min(1, this.shift + 1); SND.tone(900, 0.04); }
    else if (k === '2') { this.shift = 0; SND.tone(700, 0.04); }
    else if (k === 'C') { if (this.autoT > 0) { this.autoT = 0; } else if (this.autos > 0) { this.autos--; this.autoT = 6; SND.tone(1500, 0.12); this.say('AUTO STEER ENGAGED'); } else this.say('NO AUTO STEER LEFT'); }
    else if (k === 'F') this.markPoint();
    else if (k === '7' || k === '9') this.tryTurn(k === '9' ? 1 : -1);
  },
  markPoint() {
    const hz = this.hazards.find(z => !z.marked && z.s < this.s + 8 && z.s > this.s - 60);
    if (hz) { hz.marked = true; this.marked++; this.score += 100; this.say('POINT MARKED +100'); SND.tone(1800, 0.06); SND.tone(2400, 0.06, 'square', 0.07); }
    else { this.say('NOTHING TO MARK'); SND.tone(300, 0.1); }
  },
  tryTurn(dir) {
    const d = OL.PASS - this.s;
    if (d > 40) { this.say('NOT AT THE END ROW YET'); return; }
    if (dir !== this.turnDir) { this.hurt('WRONG WAY AT THE END ROW'); }
    this.startTurn(dir === this.turnDir);
  },
  startTurn(good) {
    this.turning = 1.5; this.turnGood = good; this.passes++;
    if (good) { const bonus = 250 + Math.max(0, Math.round(40 - Math.abs(OL.PASS - this.s)) * 10); this.score += bonus; this.say('NICE TURN +' + bonus); SND.seq([NOTE(76), NOTE(79), NOTE(84)], 0.08); }
  },
  say(m) { this.msg = m; this.msgT = 1.6; },
  hurt(cause) {
    if (this.hitT > 0) return;
    this.lives--; this.hitT = 1.2; this.cause = cause; this.say(cause);
    SND.noise(0.4, 0.8, 0, 1400); SND.tone(160, 0.3, 'sawtooth', 0, 0.3, 60);
    if (this.lives <= 0) { this.endT = 1.4; }
  },
  update(dt) {
    KIT.tick(this, dt); if (this.msgT > 0) this.msgT -= dt; if (this.hitT > 0) this.hitT -= dt;
    if (this.state !== 'play' || this.paused) return;
    if (this.endT > 0) { this.endT -= dt; if (this.endT <= 0) this.gameOver(); return; }
    if (this.turning) {
      this.turning -= dt;
      if (this.turning <= 0) { this.turning = 0; this.track++; this.mph = Math.min(12, this.mph + 0.35); if (this.passes % 2 === 0) this.autos++; this.e = rnd(-1.5, 1.5); this.h = 0; this.shift = 0; this.newPass(); }
      return;
    }
    const ds = this.vel() * dt, k = this.curv(this.s);
    // steering wheel eases toward the held direction
    const want = (IN.isDown('6') ? 1 : 0) - (IN.isDown('4') ? 1 : 0);
    this.wheel += (want - this.wheel) * Math.min(1, dt * 6);
    const target = this.shift * 5; // shifted line, ft
    if (this.autoT > 0) {
      this.autoT -= dt;
      const err = this.e - target; this.wheel = clamp(-(err * 0.35 + this.h * 30) + k / 0.012, -1, 1);
    }
    this.h += (this.wheel * 0.012 - k) * ds; this.h *= (1 - dt * 0.5); this.h = clamp(this.h, -0.35, 0.35);
    this.e += Math.sin(this.h) * ds;
    this.s += ds; if (this.slowT > 0) this.slowT -= dt;
    // accuracy & scoring
    const err = Math.abs(this.e - target);
    this.errSum += err; this.errN++;
    this.mult = err < 0.5 ? 3 : err < 1 ? 2 : err < 2 ? 1 : 0;
    this.score += Math.round(ds * this.mult * (this.shift ? 0.5 : 1) * 0.5 * 10) / 10;
    if (Math.abs(this.e) > 9) { this.offT += dt; if (this.offT > 1.2) { this.offT = 0; this.e = 0; this.h = 0; this.hurt('OFF TRACK - SKIPPED ROWS'); } } else this.offT = 0;
    // hazards: you hit one if your tractor is within 3 ft of it as you pass
    for (const z of this.hazards) {
      if (!z.hit && z.s <= this.s && z.s > this.s - ds - 0.01) {
        if (Math.abs(this.e - z.lat) < 3) {
          z.hit = true;
          if (z.kind === 'wet') { this.slowT = 2; this.say('STUCK IN A WET SPOT'); SND.tone(120, 0.4, 'sawtooth', 0, 0.3); }
          else this.hurt(z.kind === 'rock' ? 'HIT A ROCK' : 'HIT A STUMP');
        }
      }
    }
    // end row
    if (this.s > OL.PASS + 25 && !this.turning) { this.hurt('MISSED THE TURN'); this.startTurn(false); }
  },
  gameOver() {
    this.endT = 0; this.score = Math.round(this.score);
    this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('online', Math.round(this.score)); this.hi = Math.max(this.hi, Math.round(this.score));
    SND.seq([NOTE(67), NOTE(64), NOTE(60), NOTE(55)], 0.2, 'triangle', 0.5);
  },
  // ---------- draw ----------
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('SHIFT OVER', this.cause, [['Score', Math.round(this.score)], ['Passes', this.passes], ['Avg error', fmt(this.errN ? this.errSum / this.errN : 0, 2) + ' ft'], ['Points marked', this.marked], ['Top speed', fmt(this.mph) + ' mph']], this.newHi, this.t);
    G.clear(0);
    header('RUN', 'PAGE 3', 'Tracking');
    const target = this.shift * 5, err = this.e - target;
    KIT.lightbar(5, 25, 15, -err / 3, 13);
    if (this.turning) return this.drawTurn();
    this.drawScene(target);
    // readouts over the scene
    G.textBg('Error (ft)', 150, 40, 's'); G.textBg(fmt(Math.abs(err)) + (Math.abs(err) >= 0.05 ? (err > 0 ? ' >' : ' <') : ''), 150, 52, 'b');
    G.textBg('Track No.', 4, 40, 's'); G.textBg(this.track + '-' + (this.track % 2 ? 'w' : 'e'), 4, 52, 'b');
    G.textBg(this.mult ? 'x' + this.mult : '--', 4, 70, 'l');
    const d = Math.round(OL.PASS - this.s);
    if (d < 90) { const blink = ((this.t * 4) | 0) % 2; if (blink || d < 40) G.label(this.turnDir > 0 ? 'TURN RIGHT: 9 >' : '< 7 :TURN LEFT', 103, 92, 'b', 'center'); }
    // softkeys: C steer, F mark point
    G.fill(ICON_X - 50, SK_Y(2) - 18, 50, 38, 0);
    G.text('Steer', ICON_X - 6, SK_Y(2) - 16, 'm', 1, 'right'); boxed(this.autoT > 0 ? 'ON' : 'OFF', ICON_X - 6, SK_Y(2), 'm', 'right'); iconCycle(SK_Y(2));
    G.textBg('Auto x' + this.autos, ICON_X - 4, SK_Y(2) + 19, 's', 'right');
    // bottom panel like RUN page 3
    G.fill(0, 238, 206, 2, 1);
    G.text('Speed', 4, 244, 's'); G.text(fmt(this.mph) + ' mph', 4, 258, 's');
    G.fill(44, 240, 2, 38, 1);
    G.text('Shift Track', 50, 244, 'm');
    [['1', '<', -1], ['2', '|', 0], ['3', '>', 1]].forEach(([n, a, v], j) => { const x = 54 + j * 34, on = this.shift === v; on ? G.fill(x, 260, 28, 14, 1) : G.rect(x, 260, 28, 14); G.text(n, x + 3, 260, 's', on ? 0 : 1); G.text(a, x + 18, 260, 's', on ? 0 : 1); });
    G.fill(158, 240, 2, 38, 1);
    G.text('Mark', 166, 244, 'm'); G.text('Point', 166, 260, 'm'); iconArrow(SK_Y(5));
    rule(279);
    G.text('Score', 4, 286, 's'); G.text(String(Math.round(this.score)), 100, 284, 'b', 1, 'right');
    G.text('End row ' + Math.max(0, d) + ' ft', 108, 286, 's');
    for (let i = 0; i < this.lives; i++) G.sprite(SPRITES.life, 4 + i * 10, 304);
    G.text('HI ' + Math.max(this.hi, Math.round(this.score)), 236, 304, 's', 1, 'right');
    if (this.msgT > 0) G.label(this.msg, 103, 120, 'b', 'center');
    if (this.hitT > 0 && ((this.t * 10) | 0) % 2) G.fill(0, OL.HZ, 206, OL.BY - OL.HZ, 2);
    KIT.overlays(this);
  },
  drawScene(target) {
    const { HZ, BY, CX, ZN, S0 } = OL, K = ZN * (BY - HZ);
    const zOf = (y) => K / (y - HZ), sc = (y) => (y - HZ) / (BY - HZ) * S0;
    G.hline(0, 205, HZ);
    // integrate the line ahead, bottom row first
    let off = -this.e, ang = -this.h, zPrev = 0;
    const xs = new Float32Array(BY + 1);
    for (let y = BY; y > HZ; y--) {
      const z = zOf(y), dz = z - zPrev; zPrev = z;
      ang += this.curv(this.s + z) * dz; off += ang * dz;
      xs[y] = off; // line offset (ft) at this row, relative to tractor
    }
    const endZ = OL.PASS - this.s;
    for (let y = BY; y > HZ + 1; y--) {
      const z = zOf(y); if (z > endZ) continue; // past the end row: headland
      const s = sc(y), xl = CX + xs[y] * s;
      // guidance line (+ shifted target) and neighbouring passes
      G.px(xl, y); G.px(xl + 1, y);
      if (this.shift) { if (y % 3 === 0) G.px(CX + (xs[y] + target) * s, y); }
      for (const p of [-1, 1, -2, 2]) if (y % 2 === 0) G.px(xl + p * OL.SPACING * s, y);
      // crop row ticks scroll toward you
      if (((this.s + z) / 12 | 0) % 2 === 0 && y % 1 === 0) { for (const r of [-12, -6, 6, 12]) G.px(xl + r * s, y); }
    }
    // end row band
    if (endZ < zOf(HZ + 2)) {
      const yE = Math.round(HZ + K / Math.max(endZ, 0.1)); if (yE <= BY && yE > HZ + 6) { G.fill(0, yE - 1, 206, 3, 1); G.textBg('END ROW', 103, Math.max(HZ + 2, yE - 14), 's', 'center'); }
    }
    // hazards
    for (const z of this.hazards) {
      const dz = z.s - this.s; if (dz < ZN * 0.8 || dz > endZ || dz > K / 2) continue;
      const y = Math.round(HZ + K / dz); if (y > BY || y <= HZ) continue;
      const s = sc(y), x = CX + (xs[y] + z.lat) * s, r = Math.max(1, Math.round(2.4 * s));
      if (z.kind === 'rock') { G.fillCircle(x, y - r, r, 1); if (r > 3) G.px(x - 1, y - r - 1, 0); }
      else if (z.kind === 'stump') { G.fill(x - r, y - 2 * r, 2 * r, 2 * r, 1); if (r > 2) G.hline(x - r + 1, x + r - 2, y - 2 * r + 1, 0); }
      else { for (let yy = -r; yy <= 0; yy++) for (let xx = -2 * r; xx <= 2 * r; xx++) if (((xx + yy) & 1) === 0 && (xx * xx) / 4 + yy * yy <= r * r) G.px(x + xx, y + yy); }
      if (z.marked && r > 1) G.sprite(SPRITES.flag, x + r, y - 2 * r - 6);
    }
    // tractor
    const tb = SPRITES.tractorBig; G.fill(CX - tb.w / 2 - 2, BY - tb.h - 1, tb.w + 4, tb.h + 2, 0); G.sprite(tb, CX - tb.w / 2, BY - tb.h);
  },
  drawTurn() {
    const t = 1.5 - this.turning, dir = this.turnDir;
    G.text('Turn: ' + (dir > 0 ? 'RIGHT' : 'LEFT'), 103, 60, 'b', 1, 'center');
    // a little U-turn diagram with the tractor going around it
    const cx = 103, cy = 150, r = 34, a = Math.PI * clamp(t / 1.3, 0, 1);
    G.vline(cx - dir * r, cy, 230); G.vline(cx + dir * r, cy, 230);
    for (let i = 0; i <= 40; i++) { const q = Math.PI * i / 40; G.px(cx - dir * r * Math.cos(q), cy - r * Math.sin(q)); }
    const tx = cx - dir * r * Math.cos(a), ty = cy - r * Math.sin(a);
    G.sprite(SPRITES.tractorRun, tx - 6, ty - 6);
    G.text('Track ' + this.track + '  >  ' + (this.track + 1), 103, 200, 'm', 1, 'center');
    if (!this.turnGood) G.text('Turn was late', 103, 216, 's', 1, 'center');
  },
  drawTitle() {
    let y = KIT.title('ON THE', 'LINE', [], this.hi, this.t);
    KIT.lightbar(22, y, 15, Math.sin(this.t * 1.5) * 0.6, 13); y += 18;
    y = wrapText('Hold the guidance line pass after pass. Smaller error scores more.', 14, y, 212, 'm', 15) + 4;
    [['4 / 6', 'steer'], ['1 2 3', 'shift track around rocks'], ['C', 'auto steer (limited)'], ['F', 'mark a rock you passed'], ['7 / 9', 'turn left / right at end row']]
      .forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 17; });
    KIT.titleFooter(this.hi, this.t);
  },
};

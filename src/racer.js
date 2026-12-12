// ===== ROW RACER — Rad Racer on the RUN page 3 screen: the guidance view becomes a racing road =====
'use strict';
const RR = { HZ: 62, BY: 236, CX: 103, SW: 206, SEG: 200, RW: 1000, ZN: 300, DRAW: 70, STAGE: 1400, CHECK: 350, MAXV: 6000, PZ: 380, PW: 0.2 };
const RR_W = { car: 0.26, pickup: 0.27, semi: 0.31, module: 0.3, combine: 0.4 };
const RR_LANES = [-0.62, 0, 0.62];
const RR_CARS = ['pickup', 'pickup', 'car', 'car', 'semi', 'module', 'combine'];
const RR_SIGNS = ['61', 'STOP', 'XING', '55', 'MAIL', 'TREE'];
const RACER = {
  state: 'title', t: 0,
  start() { this.state = 'title'; this.t = 0; this.hi = KIT.hi('racer'); this.paused = false; this.quitArm = 0; this.engine(false); },
  stop() { KIT.saveHi('racer', Math.round(this.score || 0)); this.engine(false); },
  newGame() {
    Object.assign(this, { state: 'play', score: 0, stage: 1, passed: 0, crashes: 0, msgT: 0 });
    this.setupStage(); this.engine(true);
    SND.seq([NOTE(60), 0, NOTE(60), 0, NOTE(72)], 0.25, 'square', 0.5);
  },
  setupStage() {
    const st = this.stage, segs = [];
    // build the road from sections: straights and eased curves, sharper on later stages
    while (segs.length < RR.STAGE + RR.DRAW + 10) {
      const len = rndi(40, 110), straight = Math.random() < 0.35, c = straight ? 0 : (Math.random() < 0.5 ? -1 : 1) * rnd(1.5, 3.2 + st * 0.6);
      for (let i = 0; i < len; i++) { const e = Math.sin(Math.PI * i / len); segs.push({ curve: c * e, cars: [], signs: [] }); }
    }
    for (let i = 0; i < 30; i++) segs[i].curve = 0;
    // roadside signs
    for (let i = 60; i < segs.length; i += rndi(14, 40)) segs[i].signs.push({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(1.25, 1.55), kind: pick(RR_SIGNS) });
    this.segs = segs;
    // traffic moving the same way, slower than you
    this.cars = [];
    for (let i = 0; i < 10 + st * 4; i++) this.cars.push({ z: rnd(40, RR.STAGE) * RR.SEG, x: pick(RR_LANES) + rnd(-0.1, 0.1), v: rnd(0.25, 0.55) * RR.MAXV, kind: pick(RR_CARS), shift: 0 });
    Object.assign(this, { z: 0, px: 0, v: 0, time: 48 + st * 4, nextCheck: RR.CHECK, turbo: 3, turboT: 0, crashT: 0, bumpT: 0, bgX: 0, finished: 0 });
    this.say('STAGE ' + st + '  GO!');
  },
  engine(on) {
    if (!SND.ac || !SND.on) return;
    if (on && !this.eng) { const o = SND.ac.createOscillator(), g = SND.ac.createGain(); o.type = 'square'; o.frequency.value = 40; g.gain.value = 0.05; o.connect(g); g.connect(SND.master); o.start(); this.eng = { o, g }; }
    else if (!on && this.eng) { try { this.eng.o.stop(); } catch (e) { } this.eng = null; }
  },
  onPause(p) { this.engine(!p && this.state === 'play'); },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN' || k === 'A' || k === '2') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused) return;
    if (k === 'C' && this.turbo > 0 && this.turboT <= 0 && !this.crashT) { this.turbo--; this.turboT = 4; this.say('TURBO!'); SND.tone(400, 0.5, 'sawtooth', 0, 0.3, 1600); }
    if (k === 'F') this.horn();
  },
  horn() { // honk: the vehicle just ahead in your lane pulls over
    SND.tone(440, 0.25, 'square', 0, 0.5); SND.tone(554, 0.25, 'square', 0, 0.4);
    const ahead = this.cars.filter(c => c.z > this.z && c.z - this.z < 25 * RR.SEG && Math.abs(c.x - this.px) < 0.45).sort((a, b) => a.z - b.z)[0];
    if (ahead && !ahead.shift) ahead.shift = (ahead.x >= 0 ? -0.62 : 0.62) - ahead.x; // pull over to the other side
  },
  seg(z) { return this.segs[Math.floor(z / RR.SEG) % this.segs.length]; },
  say(m, t = 1.5) { this.msg = m; this.msgT = t; },
  update(dt) {
    KIT.tick(this, dt); if (this.msgT > 0) this.msgT -= dt;
    if (this.state !== 'play' || this.paused) return;
    const gas = IN.isDown('RUN', '2', 'A'), brake = IN.isDown('8', 'B', 'INFO'), steer = (IN.isDown('6') ? 1 : 0) - (IN.isDown('4') ? 1 : 0);
    if (this.finished) { this.finished -= dt; this.v *= 0.97; this.z += this.v * dt; if (this.finished <= 0) { this.stage++; this.setupStage(); } return; }
    // timer
    this.time -= dt;
    if (this.time <= 0) { this.time = 0; return this.gameOver('TIME UP'); }
    const offroad = Math.abs(this.px) > 1.05, turbo = this.turboT > 0;
    if (this.turboT > 0) this.turboT -= dt;
    const vmax = (turbo ? 1.25 : 1) * RR.MAXV * (offroad ? 0.45 : 1);
    if (this.crashT > 0) { // spun out on a sign: sit still, then drop back on the road
      this.crashT -= dt; this.v = Math.max(0, this.v - RR.MAXV * 2 * dt);
      if (this.crashT <= 0) { this.px = clamp(this.px, -0.6, 0.6); }
    } else {
      if (gas) this.v += RR.MAXV * (turbo ? 0.9 : 0.42) * dt; else if (brake) this.v -= RR.MAXV * 1.4 * dt; else this.v -= RR.MAXV * 0.12 * dt;
      if (this.v > vmax) this.v = Math.max(vmax, this.v - RR.MAXV * 0.8 * dt);
      this.v = clamp(this.v, 0, RR.MAXV * 1.25);
      const sp = this.v / RR.MAXV;
      this.px += steer * dt * 2.2 * Math.min(1, sp * 1.6 + 0.2);
      this.px -= this.seg(this.z).curve * sp * sp * dt * 0.42; // the curve pushes you to the outside
      this.px = clamp(this.px, -2.2, 2.2);
      if (offroad && sp > 0.3) this.bumpT = 0.1;
    }
    if (this.bumpT > 0) this.bumpT -= dt;
    const oldZ = this.z;
    this.z += this.v * dt;
    this.bgX += this.seg(this.z).curve * (this.v / RR.MAXV) * dt * 6;
    this.score += this.v * dt / RR.SEG * (turbo ? 1.5 : 1);
    if (this.eng) this.eng.o.frequency.value = 40 + (this.v / RR.MAXV) * 90 + (this.v / RR.MAXV * 3 % 1) * 20;
    // traffic
    for (const c of this.cars) {
      c.z += c.v * dt;
      if (c.shift) { const d = Math.sign(c.shift) * Math.min(Math.abs(c.shift), dt * 1.2); c.x += d; c.shift -= d; if (Math.abs(c.shift) < 0.01) c.shift = 0; }
      if (c.z < this.z - 4 * RR.SEG) { c.z += rnd(40, 70) * RR.SEG; c.x = pick(RR_LANES); c.v = rnd(0.25, 0.55) * RR.MAXV; c.kind = pick(RR_CARS); this.passed++; this.score += 20; }
      // collision: car in your segment window and lanes overlap
      const dz = c.z - (this.z + RR.PZ); // the tractor sits about two segments ahead of the camera
      if (!this.crashT && Math.abs(dz) < RR.SEG * 0.5 && Math.abs(c.x - this.px) < RR_W[c.kind] + RR.PW && this.v > c.v) {
        this.v = c.v * 0.6; this.z = c.z - RR.PZ - RR.SEG * 0.7; this.px += this.px < c.x ? -0.25 : 0.25; this.bumpT = 0.3; this.crashes++;
        SND.noise(0.25, 0.6, 0, 1500); this.say('BUMP!', 0.8);
      }
    }
    // signs: only if you're off the road far enough to reach them
    for (let s = Math.floor((oldZ + RR.PZ) / RR.SEG); s <= Math.floor((this.z + RR.PZ) / RR.SEG); s++) {
      for (const sg of this.segs[s % this.segs.length].signs) if (!this.crashT && Math.abs(sg.x - this.px) < 0.28) { this.crashT = 2; this.crashes++; SND.noise(0.8, 1, 0, 900); SND.tone(220, 0.6, 'sawtooth', 0, 0.3, 50); this.say('CRASHED INTO A ' + (sg.kind === 'TREE' ? 'TREE' : 'SIGN'), 2); }
    }
    // checkpoints and finish
    const segNo = (this.z + RR.PZ) / RR.SEG;
    if (segNo >= this.nextCheck && this.nextCheck < RR.STAGE) { this.nextCheck += RR.CHECK; const add = 18 - Math.min(8, this.stage); this.time += add; this.say('CHECKPOINT +' + add + ' SEC'); SND.seq([NOTE(76), NOTE(83)], 0.08); }
    if (segNo >= RR.STAGE) { this.finished = 3; this.score += Math.round(this.time) * 50; this.say('STAGE CLEAR!  TIME BONUS ' + Math.round(this.time) * 50, 3); SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84), NOTE(79), NOTE(84)], 0.12, 'square', 0.5); }
  },
  gameOver(cause) { this.state = 'over'; this.t = 0; this.cause = cause; this.engine(false); this.score = Math.round(this.score); this.newHi = KIT.saveHi('racer', this.score); this.hi = Math.max(this.hi, this.score); SND.seq([NOTE(67), NOTE(64), NOTE(60), NOTE(55)], 0.22, 'triangle', 0.5); },
  // ---------- draw ----------
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('TIME UP', 'You ran out of time on stage ' + this.stage + '.', [['Score', this.score], ['Stage', this.stage], ['Traffic passed', this.passed], ['Crashes', this.crashes]], this.newHi, this.t);
    G.clear(0);
    header('RUN', 'PAGE 3', 'Racing');
    const sp = this.v / RR.MAXV, mph = Math.round(sp * 96);
    // lightbar = tachometer
    const segs = 15, lit = Math.round(clamp(sp / 1.25, 0, 1) * segs);
    for (let s = 0; s < segs; s++) { const x = 5 + s * 13; s < lit ? G.fill(x + 1, 25, 11, 10, 1) : G.rect(x + 2, 27, 9, 6); }
    this.drawRoad();
    // readouts, same places as the guidance page
    G.textBg('Stage No.', 4, 66, 's'); G.textBg(this.stage + '-' + (this.stage % 2 ? 'w' : 'e'), 4, 78, 'b');
    const nextCurve = this.segs[(Math.floor(this.z / RR.SEG) + 25) % this.segs.length].curve;
    G.textBg('Turn: ' + (Math.abs(nextCurve) < 0.5 ? 'NONE' : nextCurve > 0 ? 'RIGHT' : 'LEFT'), 4, 225, 's');
    G.textBg('Speed (mph)', 140, 66, 's'); G.textBg(String(mph), 140, 78, 'l');
    // C = turbo (where Steer ON/OFF lives)
    G.fill(ICON_X - 52, SK_Y(2) - 18, 52, 40, 0);
    G.text('Turbo', ICON_X - 6, SK_Y(2) - 16, 'm', 1, 'right'); boxed(this.turboT > 0 ? 'ON' : 'OFF', ICON_X - 6, SK_Y(2), 'm', 'right'); iconCycle(SK_Y(2));
    G.textBg('x' + this.turbo + ' left', ICON_X - 4, SK_Y(2) + 19, 's', 'right');
    // bottom panel, same layout as RUN page 3
    G.fill(0, 238, 206, 2, 1);
    G.text('3D GPS', 4, 249, 's'); G.text('RTK', 12, 262, 's');
    G.fill(44, 240, 2, 38, 1);
    G.text('Gear', 50, 244, 'm');
    const gear = sp < 0.35 ? 1 : sp < 0.75 ? 2 : 3;
    [['1', 'L'], ['2', 'M'], ['3', 'H']].forEach(([n, a], j) => { const x = 54 + j * 34, on = gear === j + 1; on ? G.fill(x, 260, 28, 14, 1) : G.rect(x, 260, 28, 14); G.text(n, x + 3, 260, 's', on ? 0 : 1); G.text(a, x + 18, 260, 's', on ? 0 : 1); });
    G.fill(158, 240, 2, 38, 1);
    G.text('Horn', 166, 252, 'm'); iconArrow(SK_Y(5));
    rule(279);
    const tl = Math.ceil(this.time);
    G.text('Time', 4, 282, 's'); if (!(tl <= 10 && ((this.t * 4) | 0) % 2)) G.text(String(tl), 4, 294, 'l');
    G.text('Score ' + Math.round(this.score), 64, 286, 's');
    const left = Math.max(0, RR.STAGE - (this.z + RR.PZ) / RR.SEG) * 0.004;
    G.text('Finish ' + fmt(left, 1) + ' mi', 64, 300, 's');
    G.text('HI ' + Math.max(this.hi, Math.round(this.score)), 236, 304, 's', 1, 'right');
    if (this.msgT > 0) G.label(this.msg, 103, 104, 'b', 'center');
    KIT.overlays(this);
  },
  drawRoad() {
    const { HZ, BY, CX, SW, SEG, RW, ZN } = RR;
    const px = (x, y) => { if (x >= 0 && x < SW && y > HZ && y <= BY) G.px(x, y); };
    const line = (x0, y0, x1, y1, dash) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (let i = 0; i <= n; i++) { if (dash && i % dash) continue; px(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)); } };
    // horizon scenery slides with the curves
    G.hline(0, SW - 1, HZ);
    const sky = ((this.bgX % 240) + 240) % 240;
    for (let k = -1; k < 2; k++) {
      const o = k * 240 - sky;
      for (const [x, kind] of [[10, 't'], [24, 't'], [40, 's'], [52, 's'], [80, 't'], [96, 'w'], [130, 't'], [144, 't'], [160, 'b'], [190, 't'], [214, 's'], [226, 't']]) {
        const xx = Math.round(x + o); if (xx < -10 || xx > SW + 10) continue;
        const clip = (a, b, w, h) => { for (let y = b; y < b + h; y++) for (let x2 = a; x2 < a + w; x2++) if (x2 >= 0 && x2 < SW) G.px(x2, y); };
        if (kind === 't') { if (xx > 3 && xx < SW - 4) G.fillCircle(xx, HZ - 5, 3, 1); clip(xx, HZ - 2, 1, 2); }
        else if (kind === 's') { clip(xx - 3, HZ - 10, 7, 10); clip(xx - 2, HZ - 12, 5, 2); }
        else if (kind === 'w') { clip(xx - 4, HZ - 16, 9, 4); clip(xx - 3, HZ - 12, 1, 12); clip(xx + 3, HZ - 12, 1, 12); }
        else { clip(xx - 6, HZ - 8, 13, 8); }
      }
    }
    // project the road segment by segment, near to far
    const base = Math.floor(this.z / SEG), frac = (this.z % SEG) / SEG;
    let x = 0, dx = -this.segs[base % this.segs.length].curve * 8 * frac;
    const pts = [];
    for (let n = 0; n < RR.DRAW; n++) {
      const s = this.segs[(base + n) % this.segs.length], zr = (n + 1 - frac) * SEG;
      const sc = ZN / zr, y = HZ + (BY - HZ) * sc;
      const cx = CX + ((x - this.px * RW) * sc) * 95 / RW;
      pts.push({ y, cx, w: 95 * sc, n: base + n, s });
      x += dx; dx += s.curve * 8;
    }
    const near = { y: BY + 40, cx: CX - this.px * 95 * (ZN / (SEG * 0.6)), w: 95 * ZN / (SEG * 0.6) };
    let prev = near;
    for (const p of pts) {
      if (p.y >= prev.y - 0.2) { prev = p; continue; }
      // centre guidance line (solid), road edges, and the passes beyond (dotted) like the guidance view
      line(prev.cx, prev.y, p.cx, p.y); line(prev.cx + 1, prev.y, p.cx + 1, p.y);
      line(prev.cx - prev.w, prev.y, p.cx - p.w, p.y); line(prev.cx + prev.w, prev.y, p.cx + p.w, p.y);
      line(prev.cx - 2 * prev.w, prev.y, p.cx - 2 * p.w, p.y, 2); line(prev.cx + 2 * prev.w, prev.y, p.cx + 2 * p.w, p.y, 2);
      // row marks: alternating stripes scrolling toward you
      if (p.n % 4 === 0) { const yy = Math.round(p.y); for (const side of [-1, 1]) { const a = p.cx + side * p.w * 1.08, b = p.cx + side * p.w * 1.5; line(Math.min(a, b), yy, Math.max(a, b), yy); } }
      if (p.n % 2 === 0) { const yy = Math.round(p.y); for (const lane of [-0.5, 0.5]) { const lx = p.cx + lane * p.w; line(lx - p.w * 0.03, yy, lx + p.w * 0.03, yy); } }
      prev = p;
    }
    // objects far to near so close ones sit on top
    const items = [];
    for (const p of pts) {
      for (const sg of p.s.signs) items.push({ kind: 'sign', p, x: sg.x, label: sg.kind });
    }
    for (const c of this.cars) {
      const n = Math.floor(c.z / SEG) - base; if (n < 0 || n >= pts.length) continue;
      items.push({ kind: 'car', p: pts[n], x: c.x, label: c.kind });
    }
    items.sort((a, b) => b.p.n - a.p.n);
    for (const it of items) {
      const p = it.p; if (p.y > BY + 30) continue;
      const sx = p.cx + it.x * p.w, k = Math.min(2.2, p.w / 95); // k = 1 at the near plane
      if (it.kind === 'sign') drawRoadSign(sx, p.y, k, it.label, px);
      else drawTraffic(sx, p.y, k, it.label, px);
    }
    // the tractor (shakes on gravel, spins after a crash)
    const tb = SPRITES.tractorBig, shake = this.bumpT > 0 ? rndi(-1, 1) : 0;
    const flip = this.crashT > 0 && ((this.t * 10) | 0) % 2;
    G.fill(CX - tb.w / 2 - 2, BY - tb.h - 3, tb.w + 4, tb.h + 3, 0);
    G.sprite(tb, CX - tb.w / 2 + shake, BY - tb.h - 1 + (shake & 1), 1, flip, false);
  },
  drawTitle() {
    let y = KIT.title('ROW', 'RACER', [], this.hi, this.t);
    G.sprite(SPRITES.tractorRun2, 120 - 13, y); y += 32;
    y = wrapText('Race the tractor down the county roads. Beat the clock to each checkpoint, dodge the traffic and stay off the signs.', 14, y, 212, 's', 13) + 6;
    [['4 / 6', 'steer'], ['RUN, 2 or A', 'gas'], ['INFO, 8 or B', 'brake'], ['C', 'turbo (3 per stage)'], ['F', 'horn: slow traffic moves over']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};
// back views of traffic, scaled by k (1 = right in front of you)
function drawTraffic(sx, y, k, kind, px) {
  const W2 = Math.max(1, Math.round((kind === 'combine' ? 46 : kind === 'semi' ? 34 : kind === 'module' ? 32 : kind === 'car' ? 24 : 28) * k));
  const H = Math.max(1, Math.round((kind === 'semi' || kind === 'module' ? 34 : kind === 'combine' ? 32 : kind === 'car' ? 14 : 18) * k));
  const x0 = Math.round(sx - W2), y0 = Math.round(y - H);
  const fill = (a, b, w, h, c = 1) => { for (let yy = b; yy < b + h; yy++) for (let xx = a; xx < a + w; xx++) if (xx >= 0 && xx < RR.SW && yy > RR.HZ && yy <= RR.BY) G.px(xx, yy, c); };
  if (W2 < 2) { px(Math.round(sx), Math.round(y) - 1); return; }
  if (kind === 'semi' || kind === 'module') {
    fill(x0, y0, W2 * 2, H, 1);
    if (W2 > 6) { fill(x0 + 2, y0 + 2, W2 * 2 - 4, H - 6, 0); if (kind === 'module') { for (let yy = y0 + 3; yy < y0 + H - 5; yy += 2) for (let xx = x0 + 3 + (yy & 2); xx < x0 + W2 * 2 - 3; xx += 4) px(xx, yy); } else { fill(x0 + W2 - 1, y0 + 2, 2, H - 6, 1); } }
  } else if (kind === 'combine') {
    fill(x0, y + -Math.round(8 * k), W2 * 2, Math.max(1, Math.round(5 * k)), 1);              // header
    fill(x0 + Math.round(W2 * 0.45), y0, Math.round(W2 * 1.1), H - Math.round(8 * k), 1);   // body
    if (W2 > 10) fill(x0 + Math.round(W2 * 0.7), y0 + 3, Math.round(W2 * 0.6), Math.round(H * 0.3), 0); // cab window
  } else {
    fill(x0, y0 + Math.round(H * 0.4), W2 * 2, Math.ceil(H * 0.6), 1);
    fill(x0 + Math.round(W2 * 0.3), y0, Math.round(W2 * 1.4), Math.ceil(H * 0.45), 1);
    if (W2 > 8) { fill(x0 + Math.round(W2 * 0.45), y0 + 2, Math.round(W2 * 1.1), Math.max(1, Math.round(H * 0.25)), 0); fill(x0 + 2, y0 + Math.round(H * 0.55), 3, 2, 0); fill(x0 + W2 * 2 - 5, y0 + Math.round(H * 0.55), 3, 2, 0); }
  }
  if (W2 > 4) { fill(x0, Math.round(y) - 1, Math.max(1, Math.round(5 * k)), 2, 1); fill(x0 + W2 * 2 - Math.max(1, Math.round(5 * k)), Math.round(y) - 1, Math.max(1, Math.round(5 * k)), 2, 1); }
}
function drawRoadSign(sx, y, k, label, px) {
  const h = Math.round(30 * k), w = Math.round(13 * k);
  if (h < 3) { px(Math.round(sx), Math.round(y) - 1); return; }
  for (let yy = Math.round(y - h); yy <= Math.round(y); yy++) px(Math.round(sx), yy);
  if (label === 'TREE') { const r = Math.max(2, Math.round(11 * k)), cy = Math.round(y - h - r * 0.6); for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r && ((xx + yy) & 1 || xx * xx + yy * yy > (r - 1) * (r - 1))) px(Math.round(sx) + xx, cy + yy); return; }
  if (label === 'MAIL') { const bw = Math.max(2, Math.round(7 * k)); for (let yy = 0; yy < bw; yy++) for (let xx = -bw; xx <= bw; xx++) px(Math.round(sx) + xx, Math.round(y - h) - yy); return; }
  const top = Math.round(y - h - w), left = Math.round(sx - w);
  for (let yy = top; yy < top + w * 1.4; yy++) for (let xx = left; xx < left + w * 2; xx++) {
    const edge = yy === top || yy >= Math.floor(top + w * 1.4) - 1 || xx === left || xx === left + w * 2 - 1;
    if (label === 'XING') { const dxx = Math.abs(xx - sx), dyy = Math.abs(yy - (top + w * 0.7)); if (dxx + dyy <= w * 0.75) px(xx, yy); continue; }
    if (edge || label === 'STOP') px(xx, yy);
  }
  if (w >= 9) { const f = w >= 14 ? 'b' : 's', ty = top + Math.round(w * 0.7) - (f === 'b' ? 8 : 6); if (Math.round(sx) + 15 < RR.SW) G.text(label === 'XING' ? '' : label, Math.round(sx), ty, f, label === 'STOP' ? 0 : 1, 'center'); }
}

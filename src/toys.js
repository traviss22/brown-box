// ===== TOYS — things no tractor display ever needed: Magic 8-Ball, Lava Lamp, Fish Tank, Sketch Box =====
'use strict';
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => BAYER4[((y & 3) << 2) | (x & 3)];
const TOY = {
  // shared keys: BRT backlight, CLR / SETUP / INFO back to Toys. True when used. RUN is each toy's main action.
  key(k, down) {
    if (k === 'BRT') { if (down) { SHELL.settings.backlight = (SHELL.settings.backlight + 1) % 4; SHELL.applySettings(); SHELL.saveSettings(); } return true; }
    if (!down) return false;
    if (k === 'CLR' || k === 'SETUP' || k === 'INFO') { SND.click(); SHELL.exitApp(SHELL.app && SHELL.app.page2 ? TOYS_PAGE2 : TOYS_PAGE); return true; }
    return false;
  },
  msg(app, s, t = 1.4) { app.toast = s; app.toastT = t; },
  drawMsg(app, dt) {
    if (!(app.toastT > 0)) return;
    const w = Math.max(110, G.measure(app.toast, 'b') + 16);
    G.fill(104 - w / 2 - 2, 138, w + 4, 30, 0); G.rect(104 - w / 2, 140, w, 26); G.text(app.toast, 104, 145, 'b', 1, 'center');
  },
};

// ---------------------------------------------------------------- MAGIC 8-BALL
const EIGHT_ANSWERS = [
  'It is certain.', 'Plant it.', 'Wait on rain.', 'Ask your banker.', 'Too wet.', 'Spray it again.', 'Call the gin.',
  'Hold your crop.', 'Sell half.', 'Not this year.', 'Signs point to yes.', 'Outlook not so good.', 'Reply hazy. Check radar.',
  'Ask again after harvest.', "Don't count on it.", 'Better not tell you now.', 'Fix the picker first.', 'Yes, if it dries out.',
  'Without a doubt.', 'My sources say no.', 'Run it wide open.', 'Cotton says maybe.', 'Ask Daddy.', 'Most likely.',
];
const EIGHTBALL = {
  start() { this.state = 'face'; this.t = 0; this.shakeT = 0; this.rev = 0; this.ans = ''; this.last = -1; this.bub = []; this.count = STORE.get('8ball.n', 0); },
  stop() { },
  shake() {
    if (this.state === 'shaking') return;
    this.state = 'shaking'; this.shakeT = 0.9; this.rev = 0;
    SND.noise(0.45, 0.7, 0, 900); SND.noise(0.3, 0.5, 0.4, 600);
    let i; do i = rndi(0, EIGHT_ANSWERS.length - 1); while (i === this.last); this.last = i;
    this.ans = EIGHT_ANSWERS[i]; this.count++; STORE.set('8ball.n', this.count);
  },
  key(k, down) {
    if (TOY.key(k, down)) return; if (!down) return;
    if (k === 'B') { this.state = 'face'; SND.click(); return; }
    if (k === 'A' || k === '5' || k === 'RUN' || k === 'DOT' || k === 'PAGE' || /^\d$/.test(k)) this.shake();
  },
  update(dt) {
    this.t += dt;
    if (this.state === 'shaking') {
      this.shakeT -= dt;
      if (this.shakeT <= 0) {
        this.state = 'reveal'; this.rev = 0; this.bub = [];
        for (let i = 0; i < 9; i++) this.bub.push({ x: rnd(-34, 34), y: rnd(-10, 44), r: rndi(1, 3), v: rnd(14, 34), ph: rnd(0, 6) });
        SND.tone(180, 0.5, 'sine', 0, 0.5, 300);
      }
    } else if (this.state === 'reveal') this.rev = Math.min(1, this.rev + dt / 1.7);
    for (const b of this.bub) b.y -= b.v * dt;
    this.bub = this.bub.filter(b => b.y > -60);
  },
  // lay the answer out inside the triangle; returns { f, lines, y0 } or null
  layout(str, top, H, Wd) {
    const words = str.split(' ');
    for (const f of ['b', 's']) {
      let best = null;
      for (const off of [2, 5, 8, 11, 14]) {
        const lh = f === 'b' ? 14 : 12, lines = []; let line = '', row = 0, ok = true;
        const cap = r => { const yb = off + r * lh + lh; return Wd * (1 - yb / H) - 8; };
        for (const w of words) {
          const t = line ? line + ' ' + w : w;
          if (G.measure(t, f) <= cap(row)) line = t;
          else { if (!line) { ok = false; break; } lines.push(line); row++; line = w; if (G.measure(w, f) > cap(row)) { ok = false; break; } }
        }
        if (ok && line) lines.push(line);
        if (ok && lines.length && cap(lines.length - 1) > 0 && (!best || lines.length <= best.lines.length)) best = { f, lines, y0: top + off, lh };
      }
      if (best) return best;
    }
    return null;
  },
  draw() {
    header('TOOLS', '8-BALL', 'Magic 8-Ball');
    let cx = 100, cy = 140; const R = 86;
    if (this.state === 'shaking') { const a = this.shakeT * 38; cx += Math.round(Math.sin(a) * 7); cy += Math.round(Math.cos(a * 1.3) * 4); }
    G.fillCircle(cx, cy, R, 1);
    // dithered shine, upper left
    const hx = -R * 0.42, hy = -R * 0.5, hr = R * 0.36;
    for (let y = Math.floor(hy - hr); y <= hy + hr; y++) for (let x = Math.floor(hx - hr); x <= hx + hr; x++) {
      const d = Math.hypot(x - hx, y - hy) / hr;
      if (d < 1 && x * x + y * y < (R - 3) * (R - 3) && bayer(cx + x, cy + y) > d * 14 + 2) G.px(cx + x, cy + y, 0);
    }
    if (this.state === 'face') {
      G.fillCircle(cx, cy, 40, 0);
      for (const [oy, r] of [[-13, 11], [12, 14]]) { G.fillCircle(cx, cy + oy, r, 1); G.fillCircle(cx, cy + oy, r - 5, 0); }
    } else {
      const wr = 58; G.fillCircle(cx, cy, wr, 0); G.fillCircle(cx, cy, wr - 4, 1);
      if (this.state === 'reveal') {
        const drift = Math.round((1 - this.rev) * 12), tw = 96, th = 82, top = cy - 28 + drift;
        G.tri(cx - tw / 2, top, cx + tw / 2, top, cx, top + th, 0);
        const L = this.layout(this.ans, top, th, tw);
        if (L) L.lines.forEach((ln, i) => G.text(ln, cx, L.y0 + i * L.lh, L.f, 1, 'center'));
        // the liquid clears slowly: dither the window back to dark where the reveal hasn't reached
        const thr = this.rev * 17, r2 = (wr - 4) * (wr - 4);
        for (let y = -wr; y <= wr; y++) for (let x = -wr; x <= wr; x++) if (x * x + y * y < r2 && bayer(cx + x, cy + y) >= thr) G.px(cx + x, cy + y, 1);
      }
      for (const b of this.bub) { const x = cx + b.x + Math.sin(this.t * 3 + b.ph) * 2, y = cy + b.y; if ((x - cx) ** 2 + (y - cy) ** 2 < (wr - 7) ** 2) G.circle(Math.round(x), Math.round(y), b.r, 0); }
    }
    KIT.soft(0, 'Shake', 'cycle'); KIT.soft(1, 'Flip', '8');
    rule(238);
    if (this.state === 'face') { G.text('Think of a question,', 6, 246, 'm'); G.text('then press 5 to shake it.', 6, 263, 'm'); }
    else if (this.state === 'shaking') G.text('Shaking...', 6, 246, 'm');
    else { G.text('5 or A  shake again', 6, 246, 's'); G.text('B  turn it back to the 8', 6, 259, 's'); }
    G.text('Questions asked: ' + this.count, 6, 288, 's'); G.text('CLR back', 206, 288, 's', 1, 'right');
  },
};

// ---------------------------------------------------------------- LAVA LAMP
const LAVA_STYLES = ['Glow', 'Solid', 'Outline', 'Night'];
const LV = { X: 88, GT: 46, GB: 246 };
const lavaHW = t => 22 + 30 * Math.sin(t * Math.PI * 0.69); // glass half-width along its height (t 0 top .. 1 bottom)
const LAVA = {
  start() {
    this.t = 0; this.warm = 0; this.full = false;
    this.heat = STORE.get('lava.heat', 1); this.n = STORE.get('lava.n', 6); this.style = STORE.get('lava.style', 0);
    if (!(this.heat >= 0 && this.heat < 3)) this.heat = 1; if (!(this.n >= 3 && this.n <= 9)) this.n = 6; if (!(this.style >= 0 && this.style < 4)) this.style = 0;
    this.blobs = []; for (let i = 0; i < this.n; i++) this.blobs.push(this.newBlob());
  },
  stop() { STORE.set('lava.heat', this.heat); STORE.set('lava.n', this.n); STORE.set('lava.style', this.style); },
  newBlob() { return { x: rnd(-22, 22), y: rnd(0.86, 0.93), vy: 0, r: rnd(9, 15), temp: rnd(0, 0.45), k: rnd(0.6, 1.5), ph: rnd(0, 6.28) }; },
  key(k, down) {
    if (TOY.key(k, down)) return; if (!down) return;
    SND.click();
    if (k === 'A' || k === 'RUN') this.heat = (this.heat + 1) % 3;
    else if (k === 'B') { this.n = this.n >= 9 ? 3 : this.n + 1; while (this.blobs.length < this.n) this.blobs.push(this.newBlob()); this.blobs.length = this.n; }
    else if (k === 'C') this.style = (this.style + 1) % 4;
    else if (k === 'D' || k === 'PAGE') this.full = !this.full;
    else if (this.full) this.full = false;
  },
  update(dt) {
    this.t += dt; this.warm = Math.min(1, this.warm + dt / 18);
    const heatRate = [0.05, 0.09, 0.15][this.heat] * (0.15 + 0.85 * this.warm);
    for (const b of this.blobs) {
      if (b.y > 0.84) b.temp += heatRate * b.k * dt; else if (b.y < 0.28) b.temp -= 0.08 * dt; else b.temp -= 0.018 * dt;
      b.temp = clamp(b.temp, 0, 1);
      b.vy -= (b.temp - 0.5) * 0.16 * dt; b.vy *= 1 - 1.3 * dt; b.y += b.vy * dt;
      if (b.y < 0.1) { b.y = 0.1; b.vy = 0; } if (b.y > 0.94) { b.y = 0.94; b.vy = 0; }
      b.x += Math.sin(this.t * 0.31 + b.ph) * 3 * dt;
      const lim = Math.max(0, lavaHW(b.y) - b.r * 0.7); b.x = clamp(b.x, -lim, lim);
    }
    // blobs nudge each other apart a little, so they don't all ride up as one lump
    for (let i = 0; i < this.blobs.length; i++) for (let j = i + 1; j < this.blobs.length; j++) {
      const a = this.blobs[i], c = this.blobs[j], dx = c.x - a.x, dy = (c.y - a.y) * (LV.GB - LV.GT), d = Math.hypot(dx, dy) || 0.01, m = (a.r + c.r) * 1.05;
      if (d < m) { const p = (m - d) * 0.6 * dt; a.x -= dx / d * p; c.x += dx / d * p; a.vy -= dy / d * p * 0.002; c.vy += dy / d * p * 0.002; }
    }
  },
  draw() {
    G.clear(0);
    if (!this.full) header('TOOLS', 'LAVA', 'Lava Lamp');
    const { X, GT, GB } = LV, HGT = GB - GT, night = this.style === 3, st = this.style;
    // metaball field: blobs plus the melted pool at the bottom
    const B = this.blobs.map(b => ({ x: X + b.x, y: GT + b.y * HGT, r2: (b.r * (1 + 0.08 * Math.sin(this.t * 1.3 + b.ph))) ** 2, sy: 1 + Math.min(0.6, Math.abs(b.vy) * 9) }));
    B.push({ x: X, y: GB + 6, r2: 28 * 28, sy: 0.42 });
    for (let py = GT; py < GB; py++) {
      const hw = Math.floor(lavaHW((py - GT) / HGT));
      // only blobs within reach of this row matter (the field falls off fast)
      const R = []; for (const b of B) { const dy = (py - b.y) / b.sy; if (dy * dy < b.r2 * 7) R.push(b.x, dy * dy, b.r2); }
      const row = py * W;
      for (let px = X - hw + 2; px <= X + hw - 2; px++) {
        let f = 0;
        for (let i = 0; i < R.length; i += 3) { const dx = px - R[i], q = R[i + 2] / (dx * dx + R[i + 1] + 1); f += q * q; }
        let on;
        if (st === 0) on = f >= 1 || (f > 0.3 && bayer(px, py) < (f - 0.3) / 0.7 * 16);
        else if (st === 1) on = f >= 1;
        else if (st === 2) on = f >= 1 && f < 1.3;
        else on = !(f >= 1 || (f > 0.3 && bayer(px, py) < (f - 0.3) / 0.7 * 16));
        if (on) FB[row + px] = 1;
      }
      G.px(X - hw, py); G.px(X - hw + 1, py); G.px(X + hw, py); G.px(X + hw - 1, py); // glass
      const hx = Math.round(X - hw * 0.62), tt = (py - GT) / HGT; // reflection streak
      if (tt > 0.08 && tt < 0.86 && py % 3 === 0) G.px(hx, py, night ? 0 : 1);
    }
    // cap
    for (let y = 24; y < GT; y++) { const hw = Math.round(lerp(12, 23, (y - 24) / (GT - 24))); G.hline(X - hw, X + hw, y, 1); G.px(X - Math.round(hw * 0.5), y, 0); G.px(X - Math.round(hw * 0.5) + 1, y, 0); }
    // base
    for (let y = GB; y < 300; y++) {
      const hw = y < 266 ? Math.round(lerp(47, 30, (y - GB) / 20)) : Math.round(lerp(30, 58, (y - 266) / 34));
      G.hline(X - hw, X + hw, y, 1);
      if (y > GB + 2) { G.px(X - Math.round(hw * 0.55), y, 0); G.px(X - Math.round(hw * 0.55) - 1, y, 0); }
    }
    G.hline(X - 58, X + 58, 300, 1);
    if (this.full) return;
    KIT.soft(0, 'Heat', String(this.heat + 1)); KIT.soft(1, 'Wax', String(this.n)); KIT.soft(2, LAVA_STYLES[st], 'cycle'); KIT.soft(3, 'Full', 'arrow');
    if (this.warm < 1) { G.text('Warming', 206, 196, 's', 1, 'right'); G.text('up' + '...'.slice(0, 1 + (this.t * 2 | 0) % 3), 206, 209, 's', 1, 'right'); }
    G.text('CLR back', 206, 306, 's', 1, 'right');
  },
};

// ---------------------------------------------------------------- FISH TANK
const FISH_SPR = {
  catfish: SPR([
    '         ##          ',
    '      #######        ',
    '##  ############     ',
    ' ## ##############o# ',
    '  ##################  #',
    ' ## ################ # ',
    '##      ##   ##   #  # ',
  ]),
  bass: SPR([
    '      ####       ',
    '   #########     ',
    '## ###########o# ',
    ' ###############',
    '## ########### ##',
    '     ######      ',
  ]),
  bluegill: SPR([
    '     ###    ',
    '   ######   ',
    '#  ######## ',
    '## #####o###',
    ' ###########',
    '## ######## ',
    '#  ######   ',
    '    ####    ',
  ]),
  minnow: SPR([
    '#  ### ',
    '######o',
    '#  ### ',
  ]),
};
const FISH_KINDS = ['bass', 'bluegill', 'catfish', 'minnow', 'bluegill', 'minnow', 'bass', 'minnow', 'bluegill', 'catfish'];
const TRUCK_SPR = SPR([
  '        ########         ',
  '       #   #    #        ',
  '      #    #     ########',
  '   ######################',
  '  ##o###################o',
  '  ######################o',
  '    ###          ###     ',
  '   #####        #####    ',
  '    ###          ###     ',
]);
function sprX(s, x, y, sc = 1, flip = false, c = 1) { // sprite drawn at a whole-number scale
  x = Math.round(x); y = Math.round(y);
  for (let r = 0; r < s.h; r++) for (let q = 0; q < s.w; q++) {
    const v = s.d[r * s.w + q]; if (!v) continue;
    G.fill(x + (flip ? s.w - 1 - q : q) * sc, y + r * sc, sc, sc, v === 1 ? c : c ^ 1);
  }
}
const FT = { X0: 2, X1: 168, TOP: 26, WS: 44, GRAV: 256, BOT: 282 };
const FISHTANK = {
  start() {
    this.t = 0; this.night = false; this.air = true; this.toastT = 0;
    this.fed = STORE.get('fish.fed', 0);
    const n = clamp(STORE.get('fish.n', 6) | 0, 3, 10);
    this.fish = []; for (let i = 0; i < n; i++) this.addFish(FISH_KINDS[i]);
    this.flakes = []; this.bubbles = []; this.drops = []; this.bubT = 0; this.jumpT = rnd(25, 50);
    this.gravel = []; for (let i = 0; i < 260; i++) this.gravel.push([rndi(FT.X0 + 2, FT.X1 - 2), rndi(FT.GRAV + 1, FT.BOT - 3), rndi(0, 2)]);
    this.plants = [[16, 96, 0], [30, 70, 1.7], [128, 84, 3.1], [146, 58, 4.4]];
  },
  stop() { STORE.set('fish.n', this.fish.length); STORE.set('fish.fed', this.fed); },
  addFish(kind) {
    const sp = FISH_SPR[kind], bottom = kind === 'catfish', sc = kind === 'minnow' ? 1 : 2;
    this.fish.push({ kind, sp, sc, w: sp.w * sc, h: sp.h * sc, x: rnd(20, 140), y: bottom ? rnd(220, 236) : rnd(70, 200), vx: rnd(-10, 10), vy: 0, tx: 80, ty: 120, face: 1, wait: 0, bottom,
      top: kind === 'minnow' ? 9 + 22 : 25, max: kind === 'minnow' ? 34 : kind === 'catfish' ? 16 : 26, jump: null });
  },
  key(k, down) {
    if (TOY.key(k, down)) return; if (!down) return;
    if (k === 'A' || k === '5' || k === 'RUN') this.feed();
    else if (k === 'B') { this.night = !this.night; SND.click(); TOY.msg(this, this.night ? 'Lights off' : 'Lights on', 0.9); }
    else if (k === 'C') {
      SND.click();
      if (this.fish.length >= 10) { this.fish.length = 3; TOY.msg(this, 'Back to 3 fish'); }
      else { const kind = FISH_KINDS[this.fish.length]; this.addFish(kind); TOY.msg(this, 'Added a ' + kind, 1); }
    }
    else if (k === 'D') { this.air = !this.air; SND.click(); TOY.msg(this, this.air ? 'Bubbler on' : 'Bubbler off', 0.9); }
    else if (k === 'E' || k === '2') this.startJump();
  },
  feed() {
    const x0 = rnd(30, 130);
    for (let i = 0; i < 6; i++) this.flakes.push({ x: x0 + rnd(-14, 14), y: FT.WS - 1 + rnd(0, 2), vy: rnd(7, 12), ph: rnd(0, 6), sit: 0 });
    this.fed++; SND.tone(900, 0.03); SND.tone(1200, 0.03, 'square', 0.05);
  },
  startJump() {
    const c = this.fish.filter(f => f.kind === 'bass' && !f.jump);
    const f = c.length ? pick(c) : pick(this.fish.filter(f => !f.bottom && !f.jump));
    if (f) f.jump = { st: 'rise' };
  },
  splash(x) {
    for (let i = 0; i < 9; i++) this.drops.push({ x: x + rnd(-4, 4), y: FT.WS - 1, vx: rnd(-26, 26), vy: rnd(-70, -30) });
    SND.noise(0.25, 0.5, 0, 1800);
  },
  update(dt) {
    this.t += dt; if (this.toastT > 0) this.toastT -= dt;
    this.jumpT -= dt; if (this.jumpT < 0) { this.jumpT = rnd(30, 60); this.startJump(); }
    // food
    for (const f of this.flakes) {
      if (f.y < FT.GRAV - 1) { f.y += f.vy * dt; f.x += Math.sin(this.t * 2 + f.ph) * 6 * dt; if (f.y >= FT.GRAV - 1) f.y = FT.GRAV - 1; }
      else f.sit += dt;
    }
    this.flakes = this.flakes.filter(f => f.sit < 40);
    // bubbler
    if (this.air) { this.bubT -= dt; if (this.bubT < 0) { this.bubT = rnd(0.08, 0.2); this.bubbles.push({ x: 156, y: FT.GRAV - 6, r: rndi(0, 2), vy: rnd(22, 36), ph: rnd(0, 6) }); } }
    for (const b of this.bubbles) { b.y -= b.vy * dt; b.x += Math.sin(this.t * 5 + b.ph) * 8 * dt; }
    this.bubbles = this.bubbles.filter(b => b.y > FT.WS + 1);
    for (const d of this.drops) { d.vy += 240 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    this.drops = this.drops.filter(d => d.y < FT.WS);
    // fish
    for (const f of this.fish) {
      const j = f.jump;
      if (j && j.st === 'air') {
        f.vy += 260 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
        if (f.vy > 0 && f.y > FT.WS + 2) { j.st = 'done'; f.jump = null; this.splash(f.x + f.w / 2); f.vy = 30; }
        continue;
      }
      let tx = f.tx, ty = f.ty, hungry = false;
      if (j) { tx = f.x + f.face * 30; ty = FT.WS + 6; if (f.y < FT.WS + 10) { j.st = 'air'; f.vy = -98; f.vx = f.face * 30; this.splash(f.x + f.w / 2); continue; } }
      else {
        let best = null, bd = 1e9;
        for (const fl of this.flakes) {
          if (f.bottom && fl.y < FT.GRAV - 40) continue;
          const d = Math.hypot(fl.x - (f.x + f.w / 2), fl.y - (f.y + f.h / 2)); if (d < bd) { bd = d; best = fl; }
        }
        if (best && bd < 140) {
          hungry = true; tx = best.x - f.w / 2; ty = best.y - f.h / 2;
          if (bd < 5) { this.flakes.splice(this.flakes.indexOf(best), 1); SND.tone(1700, 0.02, 'square', 0, 0.4); }
        } else {
          f.wait -= dt;
          if (f.wait < 0 || Math.hypot(tx - f.x, ty - f.y) < 4) {
            f.wait = rnd(2, 6); f.tx = rnd(FT.X0 + 4, FT.X1 - f.w - 4);
            f.ty = f.bottom ? rnd(FT.GRAV - 26, FT.GRAV - f.h - 1) : f.kind === 'minnow' ? rnd(FT.WS + 6, 150) : rnd(FT.WS + 14, FT.GRAV - 30);
            tx = f.tx; ty = f.ty;
          }
        }
      }
      const sp = j ? f.max * 1.4 : hungry ? f.max * 1.5 : f.max, dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1;
      const want = Math.min(sp, d * 2);
      f.vx += (dx / d * want - f.vx) * Math.min(1, dt * 2); f.vy += (dy / d * want * 0.6 - f.vy) * Math.min(1, dt * 2);
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (Math.abs(f.vx) > 2) f.face = Math.sign(f.vx);
      f.x = clamp(f.x, FT.X0 + 3, FT.X1 - f.w - 3); f.y = clamp(f.y, FT.WS + 3, FT.GRAV - f.h - 1);
    }
  },
  draw() {
    header('TOOLS', 'FISH', 'Fish Tank');
    const { X0, X1, TOP, WS, GRAV, BOT } = FT;
    // hood + glass
    G.fill(X0, TOP, X1 - X0 + 1, 5, 1); G.pat(X0 + 2, TOP + 1, X1 - X0 - 3, 3, 'hstripe');
    G.rect(X0, TOP, X1 - X0 + 1, BOT - TOP + 1); G.rect(X0 + 1, TOP, X1 - X0 - 1, BOT - TOP);
    // water surface
    for (let x = X0 + 2; x < X1 - 1; x++) G.px(x, WS + Math.round(Math.sin(x * 0.13 + this.t * 2) * 1.2));
    // plants sway
    for (const [bx, h, ph] of this.plants) for (let s = 0; s < h; s += 2) {
      const x = bx + Math.sin(this.t * 1.1 + s * 0.05 + ph) * (s / h) * 7, y = GRAV - s;
      G.px(x, y); G.px(x, y - 1);
      if (s % 10 === 4) { const dir = (s / 10 | 0) % 2 ? 1 : -1; G.px(x + dir, y - 1); G.px(x + dir * 2, y - 2); G.px(x + dir * 3, y - 2); }
    }
    // sunken pickup, half in the gravel
    sprX(TRUCK_SPR, 52, GRAV - 12, 2);
    // bubbler stone + bubbles
    G.fill(150, GRAV - 4, 12, 4, 1);
    for (const b of this.bubbles) b.r ? G.circle(Math.round(b.x), Math.round(b.y), b.r) : G.px(b.x, b.y);
    // food
    for (const f of this.flakes) { G.px(f.x, f.y); G.px(f.x + 1, f.y); }
    // fish
    for (const f of this.fish) {
      const bob = f.jump && f.jump.st === 'air' ? 0 : Math.round(Math.sin(this.t * 3 + f.x * 0.05));
      G.fill(Math.round(f.x) - 1, Math.round(f.y) + bob - 1, f.w + 2, f.h + 2, 0);
      sprX(f.sp, f.x, f.y + bob, f.sc, f.face < 0);
    }
    for (const d of this.drops) G.px(d.x, d.y);
    // gravel
    G.fill(X0 + 2, GRAV, X1 - X0 - 3, BOT - GRAV, 0); G.hline(X0 + 2, X1 - 2, GRAV);
    for (const [x, y, s] of this.gravel) { G.px(x, y); if (s) G.px(x + 1, y); if (s > 1) G.px(x, y + 1); }
    if (this.night) G.fill(X0 + 2, TOP + 5, X1 - X0 - 3, BOT - TOP - 6, 2);
    KIT.soft(0, 'Feed', 'arrow'); KIT.soft(1, this.night ? 'Off' : 'Light', 'cycle'); KIT.soft(2, '+Fish', 'arrow');
    KIT.soft(3, this.air ? 'Air on' : 'Air off', 'cycle'); KIT.soft(4, 'Jump', 'arrow');
    G.text('Fish ' + this.fish.length + '   Fed ' + this.fed + 'x', 4, 288, 's');
    G.text('Water ' + (73 + Math.round(Math.sin(this.t / 40) * 1.5)) + ' F', 4, 302, 's');
    G.text('5 feed  CLR back', 236, 302, 's', 1, 'right');
    TOY.drawMsg(this);
  },
};

// ---------------------------------------------------------------- SKETCH BOX (the two-knob drawing toy)
const SK = { X: 14, Y: 36, W: 180, H: 210 };
const SKETCH = {
  start() {
    this.t = 0; this.shakeT = 0; this.speed = STORE.get('sketch.speed', 1); this.pen = true; this.dirty = false; this.saveT = 0; this.tick = 0;
    if (!(this.speed >= 0 && this.speed < 3)) this.speed = 1;
    this.bmp = new Uint8Array(SK.W * SK.H);
    const s = STORE.get('sketch.bmp', null);
    if (typeof s === 'string' && s.length === SK.W * SK.H / 4) for (let i = 0; i < s.length; i++) { const v = parseInt(s[i], 16) || 0; for (let b = 0; b < 4; b++) this.bmp[i * 4 + b] = v >> b & 1; }
    const p = STORE.get('sketch.pos', null);
    this.x = p ? clamp(p[0], 0, SK.W - 1) : SK.W / 2; this.y = p ? clamp(p[1], 0, SK.H - 1) : SK.H / 2;
    this.plot(this.x, this.y);
  },
  stop() { this.save(); STORE.set('sketch.speed', this.speed); },
  save() {
    let s = ''; for (let i = 0; i < this.bmp.length; i += 4) s += (this.bmp[i] | this.bmp[i + 1] << 1 | this.bmp[i + 2] << 2 | this.bmp[i + 3] << 3).toString(16);
    STORE.set('sketch.bmp', s); STORE.set('sketch.pos', [Math.round(this.x), Math.round(this.y)]); this.dirty = false;
  },
  plot(x, y) { if (this.pen) this.bmp[(y | 0) * SK.W + (x | 0)] = 1; },
  key(k, down) {
    if (TOY.key(k, down)) return; if (!down) return;
    if (k === 'A' || k === '0') { this.shakeT = 0.8; SND.noise(0.35, 0.7, 0, 1200); SND.noise(0.3, 0.6, 0.38, 1000); }
    else if (k === 'B') { this.speed = (this.speed + 1) % 3; SND.click(); }
    else if (k === 'C' || k === '5' || k === 'RUN') { this.pen = !this.pen; SND.click(); }
  },
  update(dt) {
    this.t += dt;
    const h = (...ks) => IN.isDown(...ks) ? 1 : 0;
    const dx = h('6', '3', '9') - h('4', '1', '7'), dy = h('8', '7', '9') - h('2', '1', '3');
    if ((dx || dy) && this.shakeT <= 0) {
      const v = [25, 50, 100][this.speed] * dt;
      const nx = clamp(this.x + dx * v, 0, SK.W - 1), ny = clamp(this.y + dy * v, 0, SK.H - 1);
      // draw every pixel crossed between the old and new position
      const steps = Math.ceil(Math.max(Math.abs(nx - this.x), Math.abs(ny - this.y)) * 2) || 1;
      for (let i = 1; i <= steps; i++) this.plot(Math.round(lerp(this.x, nx, i / steps)), Math.round(lerp(this.y, ny, i / steps)));
      this.tick += Math.abs(nx - this.x) + Math.abs(ny - this.y);
      if (this.tick > 3) { this.tick = 0; SND.tone(rnd(2600, 3400), 0.006, 'square', 0, 0.12); }
      this.x = nx; this.y = ny; this.dirty = true;
    }
    if (this.shakeT > 0) { // shaking lets the powder fall back over the lines
      this.shakeT -= dt; const p = Math.min(1, dt * 1.25);
      for (let i = 0; i < this.bmp.length; i++) if (this.bmp[i] && Math.random() < p) this.bmp[i] = 0;
      this.dirty = true;
    }
    this.saveT += dt; if (this.saveT > 5) { this.saveT = 0; if (this.dirty) this.save(); }
  },
  draw() {
    G.clear(0);
    const sh = this.shakeT > 0, ox = sh ? Math.round(Math.sin(this.t * 60) * 4) : 0, oy = sh ? Math.round(Math.cos(this.t * 47) * 2) : 0;
    const fx = 2 + ox, fy = 22 + oy, fw = 204, fh = 282;
    G.fill(fx, fy, fw, fh, 1); G.pat(fx + 3, fy + 3, fw - 6, fh - 6, 'checker'); G.rect(fx + 2, fy + 2, fw - 4, fh - 4, 0);
    for (const [cx, cy] of [[fx, fy], [fx + fw - 1, fy], [fx, fy + fh - 1], [fx + fw - 1, fy + fh - 1]]) { G.px(cx, cy, 0); G.px(cx + (cx > 100 ? -1 : 1), cy, 0); G.px(cx, cy + (cy > 160 ? -1 : 1), 0); }
    // screen
    const sx = SK.X + ox, sy = SK.Y + oy;
    G.fill(sx - 2, sy - 2, SK.W + 4, SK.H + 4, 1); G.fill(sx, sy, SK.W, SK.H, 0);
    for (let y = 0; y < SK.H; y++) { const r = y * SK.W; for (let x = 0; x < SK.W; x++) if (this.bmp[r + x]) G.px(sx + x, sy + y); }
    if ((this.t * 3 | 0) % 2) G.px(sx + Math.round(this.x), sy + Math.round(this.y), 2);
    G.textBg('SKETCH BOX', 104 + ox, 23 + oy, 's', 'center');
    // knobs: knurled, and they turn as you draw
    const knob = (cx, cy, a) => {
      G.fillCircle(cx, cy, 17, 0); G.circle(cx, cy, 17); G.circle(cx, cy, 16); G.fillCircle(cx, cy, 11, 1); G.fillCircle(cx, cy, 8, 0);
      for (let i = 0; i < 14; i++) { const t = a + i * Math.PI * 2 / 14; G.line(cx + Math.cos(t) * 12, cy + Math.sin(t) * 12, cx + Math.cos(t) * 15, cy + Math.sin(t) * 15); }
      G.fillCircle(Math.round(cx + Math.cos(a) * 4), Math.round(cy + Math.sin(a) * 4), 1, 1);
    };
    knob(30 + ox, 276 + oy, this.x * 0.12); knob(178 + ox, 276 + oy, this.y * 0.12);
    G.textBg('4 6', 30 + ox, 254 + oy, 's', 'center'); G.textBg('2 8', 178 + ox, 254 + oy, 's', 'center');
    G.textBg(this.pen ? 'Pen down' : 'Pen up', 104 + ox, 262 + oy, 's', 'center');
    G.textBg('Speed ' + [1, 2, 4][this.speed] + 'x', 104 + ox, 278 + oy, 's', 'center');
    KIT.soft(0, '', 'cycle'); KIT.soft(1, '', ['1', '2', '4'][this.speed]); KIT.soft(2, '', this.pen ? 'DN' : 'UP');
    G.text('A shake to erase  B speed  C pen', 2, 307, 's');
  },
};

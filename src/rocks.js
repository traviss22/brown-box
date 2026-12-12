// ===== ROCK PICKER — Breakout: bounce a rock with the tractor's front bucket and clear the field =====
'use strict';
const RP = { L: 3, R: 237, TOP: 24, PY: 282, BW: 25, BH: 11, COLS: 9, BX0: 8, BY0: 40 };
const RP_LAYOUTS = [
  (r, c) => r < 7,                                   // full field
  (r, c) => (r + c) % 2 === 0 && r < 7,              // checkerboard
  (r, c) => r < 7 && Math.abs(c - 4) <= r,           // pyramid
  (r, c) => r < 7 && Math.abs(c - 4) + Math.abs(r - 3) <= 4, // diamond
  (r, c) => r < 7 && (c % 3 !== 1 || r % 2 === 0),   // terraces
];
const ROCKS = {
  state: 'title', t: 0,
  start() { this.state = 'title'; this.t = 0; this.hi = KIT.hi('rocks'); this.paused = false; this.quitArm = 0; },
  stop() { KIT.saveHi('rocks', this.score || 0); },
  newGame() { Object.assign(this, { state: 'play', score: 0, lives: 3, level: 1, picked: 0 }); this.setupLevel(); SND.seq([NOTE(64), NOTE(67), NOTE(71), NOTE(76)], 0.08, 'square', 0.4); },
  setupLevel() {
    const lay = RP_LAYOUTS[(this.level - 1) % RP_LAYOUTS.length];
    this.bricks = [];
    for (let r = 0; r < 7; r++) for (let c = 0; c < RP.COLS; c++) if (lay(r, c)) {
      const kind = r < 2 ? 'stump' : r < 5 ? 'rock' : 'clod';
      this.bricks.push({ x: RP.BX0 + c * RP.BW, y: RP.BY0 + r * RP.BH, kind, hp: kind === 'stump' ? 2 : 1 });
    }
    this.paddle = { x: 120, w: 32, wideT: 0 }; this.drops = []; this.parts = []; this.slowT = 0;
    this.serve();
  },
  serve() { this.ball = { x: this.paddle.x, y: RP.PY - 5, vx: 0, vy: 0, stuck: true }; this.speed = 130 + this.level * 12; },
  launch() { const b = this.ball; if (!b.stuck) return; b.stuck = false; const a = rnd(-0.5, 0.5); b.vx = Math.sin(a) * this.speed; b.vy = -Math.cos(a) * this.speed; SND.tone(900, 0.05); },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN' || k === '2') this.newGame(); return; }
    if (this.state === 'over') { if (this.t > 1.2) this.start(); return; }
    if (this.paused) return;
    if (k === '5' || k === '2' || k === 'A' || k === 'RUN') this.launch();
  },
  update(dt) {
    KIT.tick(this, dt); if (this.msgT > 0) this.msgT -= dt;
    if (this.state !== 'play' || this.paused) return;
    const p = this.paddle;
    if (p.wideT > 0) { p.wideT -= dt; p.w = 48; } else p.w = 32;
    const mv = (IN.isDown('6') ? 1 : 0) - (IN.isDown('4') ? 1 : 0);
    p.x = clamp(p.x + mv * 190 * dt, RP.L + p.w / 2, RP.R - p.w / 2);
    if (this.slowT > 0) this.slowT -= dt;
    const b = this.ball;
    if (b.stuck) { b.x = p.x; b.y = RP.PY - 5; }
    else {
      const sp = this.slowT > 0 ? 0.65 : 1, steps = Math.ceil(Math.hypot(b.vx, b.vy) * dt * sp / 2);
      for (let s = 0; s < steps && !b.stuck; s++) this.stepBall(dt * sp / steps);
    }
    for (const d of this.drops) d.y += 55 * dt;
    for (const d of this.drops) if (!d.got && d.y > RP.PY - 6 && d.y < RP.PY + 6 && Math.abs(d.x - p.x) < p.w / 2 + 4) {
      d.got = true; SND.seq([NOTE(76), NOTE(83)], 0.06);
      if (d.kind === 'W') { p.wideT = 12; this.say('BIG BUCKET'); } else if (d.kind === 'S') { this.slowT = 10; this.say('LOW GEAR'); } else { this.lives++; this.say('EXTRA TRACTOR'); }
    }
    this.drops = this.drops.filter(d => !d.got && d.y < 320);
    for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 200 * dt; q.l -= dt; }
    this.parts = this.parts.filter(q => q.l > 0);
    if (!this.bricks.length) { this.score += 500; this.level++; this.say('FIELD CLEAR! +500'); SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84)], 0.09); this.setupLevel(); }
  },
  stepBall(dt) {
    const b = this.ball, p = this.paddle;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < RP.L + 2) { b.x = RP.L + 2; b.vx = Math.abs(b.vx); SND.tone(400, 0.02); }
    if (b.x > RP.R - 2) { b.x = RP.R - 2; b.vx = -Math.abs(b.vx); SND.tone(400, 0.02); }
    if (b.y < RP.TOP + 2) { b.y = RP.TOP + 2; b.vy = Math.abs(b.vy); SND.tone(400, 0.02); }
    // bucket
    if (b.vy > 0 && b.y >= RP.PY - 3 && b.y <= RP.PY + 2 && Math.abs(b.x - p.x) <= p.w / 2 + 2) {
      const off = clamp((b.x - p.x) / (p.w / 2), -1, 1), a = off * 1.05, sp = Math.min(this.speed + this.picked * 0.6, 300);
      const a2 = Math.abs(a) < 0.18 ? (a < 0 || (a === 0 && Math.random() < 0.5) ? -0.18 : 0.18) : a; // never straight up and down
      b.vx = Math.sin(a2) * sp; b.vy = -Math.abs(Math.cos(a2) * sp); b.y = RP.PY - 3; SND.tone(600, 0.03);
    }
    if (b.y > 320) { // dropped it
      this.lives--; SND.seq([NOTE(60), NOTE(55)], 0.15, 'triangle', 0.5);
      if (this.lives <= 0) return this.gameOver();
      this.say('MISSED IT'); this.serve(); return;
    }
    // rocks
    for (const k of this.bricks) {
      if (b.x + 2 < k.x || b.x - 2 > k.x + RP.BW - 1 || b.y + 2 < k.y || b.y - 2 > k.y + RP.BH - 1) continue;
      const ox = Math.min(b.x + 2 - k.x, k.x + RP.BW - 1 - (b.x - 2)), oy = Math.min(b.y + 2 - k.y, k.y + RP.BH - 1 - (b.y - 2));
      if (ox < oy) b.vx = -b.vx; else b.vy = -b.vy;
      if (Math.abs(b.vx) < Math.abs(b.vy) * 0.18) b.vx = (b.vx < 0 ? -1 : 1) * Math.abs(b.vy) * 0.18;
      k.hp--;
      if (k.hp <= 0) {
        k.dead = true; this.picked++;
        this.score += { stump: 50, rock: 30, clod: 10 }[k.kind] * this.level;
        for (let i = 0; i < 8; i++) this.parts.push({ x: k.x + RP.BW / 2, y: k.y + RP.BH / 2, vx: rnd(-60, 60), vy: rnd(-80, 10), l: rnd(0.3, 0.7) });
        SND.noise(0.08, 0.4, 0, 3000);
        if (Math.random() < 0.12) this.drops.push({ x: k.x + RP.BW / 2, y: k.y + RP.BH, kind: pick(['W', 'W', 'S', 'S', 'L']) });
      } else SND.tone(250, 0.05);
      break;
    }
    this.bricks = this.bricks.filter(k => !k.dead);
  },
  say(m) { this.msg = m; this.msgT = 1.5; },
  gameOver() { this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('rocks', this.score); this.hi = Math.max(this.hi, this.score); },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('FIELD CLOSED', 'Out of tractors.', [['Score', this.score], ['Level', this.level], ['Rocks picked', this.picked]], this.newHi, this.t);
    G.clear(0); header('RUN', 'LEVEL ' + this.level, 'Rock Picker');
    G.vline(RP.L - 1, RP.TOP, RP.PY + 20); G.vline(RP.R + 1, RP.TOP, RP.PY + 20);
    for (const k of this.bricks) rockBrick(k);
    for (const d of this.drops) { G.fill(d.x - 6, d.y - 5, 13, 11, 0); G.rect(d.x - 6, d.y - 5, 13, 11); G.text(d.kind, d.x, d.y - 6, 's', 1, 'center'); }
    for (const q of this.parts) G.px(q.x, q.y);
    // tractor with a front bucket
    const p = this.paddle, x0 = Math.round(p.x - p.w / 2);
    G.fill(x0, RP.PY, p.w, 3, 1); G.vline(x0, RP.PY - 3, RP.PY + 2); G.vline(x0 + p.w - 1, RP.PY - 3, RP.PY + 2);
    G.sprite(SPRITES.tractorRun, p.x - 6, RP.PY + 4);
    const b = this.ball; G.fill(b.x - 2, b.y - 2, 4, 4, 1); G.px(b.x - 2, b.y - 2, 0); G.px(b.x + 1, b.y + 1, 0);
    // footer
    G.fill(0, 300, W, 20, 0); G.hline(0, W - 1, 300);
    G.text('SCORE ' + this.score, 4, 304, 'b'); G.text('HI ' + Math.max(this.hi, this.score), 150, 306, 's');
    for (let i = 0; i < Math.min(this.lives - 1, 4); i++) G.sprite(SPRITES.life, 230 - i * 10, 307);
    if (this.ball.stuck && ((this.t * 2) | 0) % 2 === 0) G.text('Press 5 to launch', 120, 250, 'm', 1, 'center');
    if (this.msgT > 0) G.label(this.msg, 120, 200, 'b', 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('ROCK', 'PICKER', [], this.hi, this.t);
    [['stump', 'Stump  2 hits', '50'], ['rock', 'Rock', '30'], ['clod', 'Dirt clod', '10']].forEach(([kind, n, v], i) => { rockBrick({ x: 20, y: y + i * 18, kind, hp: 2 }); G.text(n, 52, y + i * 18, 'm'); G.text(v, 224, y + i * 18 + 1, 's', 1, 'right'); });
    y += 60;
    y = wrapText('Bounce the rock off the bucket and clear the field. Catch what falls: W wide bucket, S low gear, L extra tractor.', 14, y, 212, 's', 13) + 6;
    [['4 / 6', 'move'], ['RUN or 5', 'launch'], ['PAGE / CLR', 'pause / quit']].forEach(([a, b2]) => { G.text(a, 14, y, 'b'); G.text(b2, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};
function rockBrick(k) {
  const x = k.x + 1, y = k.y + 1, w = RP.BW - 2, h = RP.BH - 2;
  if (k.kind === 'stump') { G.fill(x, y, w, h, 1); G.rect(x + 3, y + 2, w - 6, h - 4, 0); if (k.hp > 1) G.fill(x + 8, y + 4, w - 16, 1, 0); else { G.line(x + 2, y + 1, x + 9, y + h - 2, 0); } }
  else if (k.kind === 'rock') { G.fill(x + 1, y, w - 2, h, 1); G.vline(x, y + 1, y + h - 2); G.vline(x + w - 1, y + 1, y + h - 2); G.px(x + 5, y + 2, 0); G.px(x + 14, y + 5, 0); G.px(x + 9, y + 6, 0); }
  else { G.rect(x + 1, y + 1, w - 2, h - 2); G.pat(x + 2, y + 2, w - 4, h - 4, 'light'); }
}

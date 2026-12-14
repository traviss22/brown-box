// ===== BIN CRAWLER: a first-person shooter through the shop, the grain elevator and the gin =====
// Raycast 3D at 1 bit: dithered fog, textured walls (block, bin steel, barn wood, doors), billboard varmints.
// 2/8 walk, 4/6 turn, 1/3 or 7/9 sidestep, RUN fire, 5 open doors, 0 swap guns, INFO the map.
'use strict';
const BC = { VW: 240, VH: 200, HZ: 100, FOV: 0.66 };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
// sprites: '#' black, '.' white, ' ' see-through. Mirrored ones are written as their left half.
const bcSpr = (rows, mirror) => {
  if (mirror) rows = rows.map(r => r + r.split('').reverse().join(''));
  const w = Math.max(...rows.map(r => r.length));
  return { w, h: rows.length, rows: rows.map(r => r.padEnd(w, ' ')) };
};
const BCS = {
  rat: bcSpr([
    '  ##   ', ' #..#  ', ' #..###', '  #....', '  #.##.', '  #.##.', '   #...', '    #..', '     #.', '      #',
  ], true),
  rat2: bcSpr([
    '  ##   ', ' #..#  ', ' #..###', '  #....', '  #....', '  #.##.', '   #...', '    #..', '    #..', '     ##',
  ], true),
  coon: bcSpr([
    '  ##     ', ' #..#    ', ' #...####', '#........', '#.#######', '#.##.####', '#.#######', ' #.......', '  #......', '   #.....',
    '    #....', '     #...', '      #..', '     ####', '    #....', '   #.#...', '   #.#...', '   ##.##.', '   ## ## ',
  ], true),
  hog: bcSpr([
    '   ##        ', '  #..#       ', '  #...#######', ' #...........', '#.....##.....', '#....#..#....', '#.....##.....', '#............',
    ' #.....######', ' #....#......', '#....#.##..##', '#....#.##..##', ' #....#......', '  #....######', '   #.........', '  #.#........',
    '  #.#........', '  #.#...#....', '  ###...#....', '   ##  ##  ##',
  ], true),
  dead: bcSpr(['   ########   ', ' ##........## ', '#..#..##..#..#', ' ############# ']),
  key: bcSpr(['  ###        ', ' #...#####   ', '#.###......# ', ' #...####.#.#', '  ###    # # ']),
  bisc: bcSpr([' ###### ', '#......#', '#.#..#.#', '#......#', ' ###### ']),
  shells: bcSpr(['##########', '#........#', '#.##.##..#', '#.##.##..#', '#........#', '##########']),
  gun: bcSpr(['######         ', '#....##########', '######........#', '   ## #########', '   ##          ']),
  exit: bcSpr(['#############', '#...........#', '#.##.#.#.#.#.', '#.#...#..#..#', '#.##..#..#..#', '#.#..#.#.#..#', '#.##.#.#.#..#', '#...........#', '#############', '     #.#     ', '     #.#     ', '     ###     ']),
};
// The levels. # block, = bin steel, W barn wood, d door, L locked door, P start, r rat, c coon, H hog,
// k key, + biscuit (health), s shells, G shotgun, X the way out.
const BC_LEVELS = [
  { name: 'THE SHOP', map: [
    '################',
    '#P..#......r...#',
    '#...d....c.....#',
    '#...#......#####',
    '##d####....#...#',
    '#...+.#....d.s.#',
    '#.r...#....#...#',
    '#.....#..###...#',
    '###d###..#k..r.#',
    '#........#.....#',
    '#..WWWW..###L###',
    '#..W.G...#.....#',
    '#..W.....#..c..#',
    '#.r......#...X.#',
    '#....s...#.....#',
    '################'] },
  { name: 'THE ELEVATOR', map: [
    '####################',
    '#P.....#==========.#',
    '#......d=...r....=.#',
    '#..r...#=........=.#',
    '####d###===d======.#',
    '#......#.......#...#',
    '#.c....#...c...#.k.#',
    '#......#.......#...#',
    '#..s...####d####...#',
    '#+.....d.......d.r.#',
    '########.......#####',
    '#=====.#...+...#...#',
    '#=...=.#.......L.X.#',
    '#=.c.d.d..c....#...#',
    '#=...=.#.......#.c.#',
    '#=====.####s########',
    '#.......r..........#',
    '####################'] },
  { name: 'THE GIN', map: [
    '####################',
    '#P..#.......#......#',
    '#...d...c...d...r..#',
    '#...#.......#......#',
    '##d######d####WWdWW#',
    '#......#.....W.....#',
    '#.r..+.#..s..W..c..#',
    '#......d.....d.....#',
    '#..c...#.....W..k..#',
    '########.....WWWWWW#',
    '#==========d=======#',
    '#..................#',
    '#..c.....H......c..#',
    '#..................#',
    '#=======L==========#',
    '#.......s..+.......#',
    '#.........X........#',
    '####################'] },
];
const BC_FOES = { r: { hp: 1, spd: 1.9, dmg: 5, size: 0.32, pts: 50, spr: 'rat', reach: 0.7 }, c: { hp: 4, spd: 1.3, dmg: 12, size: 0.62, pts: 150, spr: 'coon', reach: 0.8 }, H: { hp: 26, spd: 1.05, dmg: 22, size: 0.9, pts: 2000, spr: 'hog', reach: 1.0 } };
const BC_ITEMS = { k: { spr: 'key', size: 0.16 }, '+': { spr: 'bisc', size: 0.16 }, s: { spr: 'shells', size: 0.18 }, G: { spr: 'gun', size: 0.16 }, X: { spr: 'exit', size: 0.55 } };
const BCRAWL = {
  state: 'title', t: 0,
  start() { Object.assign(this, { state: 'title', t: 0, paused: false, quitArm: 0, hi: KIT.hi('bincrawl') }); },
  stop() { KIT.saveHi('bincrawl', this.score || 0); },
  newGame() { Object.assign(this, { score: 0, hp: 100, shells: 0, hasGun: false, weapon: 0, level: 0 }); this.load(0); this.state = 'play'; },
  load(n) {
    const L = BC_LEVELS[n]; this.level = n; this.grid = L.map.map(r => r.split('')); this.mh = this.grid.length; this.mw = this.grid[0].length;
    this.seen = this.grid.map(r => r.map(() => false));
    this.foes = []; this.items = []; this.hasKey = false; this.kills = 0; this.flash = 0; this.hurt = 0; this.fireT = 0; this.bob = 0; this.map = false;
    for (let y = 0; y < this.mh; y++) for (let x = 0; x < this.mw; x++) {
      const ch = this.grid[y][x];
      if (ch === 'P') { this.px = x + 0.5; this.py = y + 0.5; this.grid[y][x] = '.'; }
      else if (BC_FOES[ch]) { const f = BC_FOES[ch]; this.foes.push({ ...f, kind: ch, x: x + 0.5, y: y + 0.5, hp: f.hp, awake: false, cool: 0, hitT: 0, step: Math.random() }); this.grid[y][x] = '.'; }
      else if (BC_ITEMS[ch]) { this.items.push({ kind: ch, x: x + 0.5, y: y + 0.5, ...BC_ITEMS[ch] }); this.grid[y][x] = '.'; }
    }
    // face down the longest open run from the start
    let best = 0; this.ang = 0;
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { let d = 0; while (!this.solid(this.px + Math.cos(a) * d, this.py + Math.sin(a) * d) && d < 20) d += 0.5; if (d > best) { best = d; this.ang = a; } }
    this.total = this.foes.length; this.intro = 2.4; this.msg = ''; this.msgT = 0;
    SND.seq([NOTE(57), NOTE(60), NOTE(64), NOTE(57)], 0.12, 'square', 0.4);
  },
  cell(x, y) { x |= 0; y |= 0; return (x < 0 || y < 0 || x >= this.mw || y >= this.mh) ? '#' : this.grid[y][x]; },
  solid(x, y) { const c = this.cell(x, y); return c !== '.'; },
  say(m, t = 1.8) { this.msg = m; this.msgT = t; },
  key(k, down) {
    if (KIT.common(this, k, down)) return;
    if (!down) return;
    if (this.state === 'title') { if (k === '5' || k === 'RUN') this.newGame(); return; }
    if (this.state === 'over' || this.state === 'won') { if (this.t > 1.2) this.start(); return; }
    if (this.paused) return;
    if (k === 'INFO') { this.map = !this.map; return; }
    if (k === '5') this.use();
    if (k === '0' && this.hasGun) { this.weapon = 1 - this.weapon; this.say(this.weapon ? 'Shotgun' : 'BB gun', 0.8); SND.tone(300, 0.05); }
  },
  use() { // open the door you're facing
    const tx = this.px + Math.cos(this.ang) * 0.9, ty = this.py + Math.sin(this.ang) * 0.9, c = this.cell(tx, ty);
    if (c === 'd') { this.grid[ty | 0][tx | 0] = '.'; SND.tone(160, 0.25, 'sawtooth', 0, 0.4, 90); }
    else if (c === 'L') { if (this.hasKey) { this.grid[ty | 0][tx | 0] = '.'; this.say('Unlocked'); SND.seq([NOTE(72), NOTE(67), NOTE(79)], 0.06); } else { this.say('Locked. Find the key.'); SND.tone(120, 0.15); } }
    else SND.tone(90, 0.04);
  },
  fire() {
    const sg = this.weapon === 1 && this.shells > 0;
    if (this.weapon === 1 && !sg) { this.say('Out of shells'); this.weapon = 0; }
    this.fireT = sg ? 0.75 : 0.32; this.flash = sg ? 0.12 : 0.06;
    if (sg) { this.shells--; SND.noise(0.35, 1, 0, 1400); } else SND.tone(900, 0.04, 'square', 0, 0.5, 300);
    const spread = sg ? 0.16 : 0.05, dmg = sg ? 3 : 1, maxHits = sg ? 3 : 1;
    const hits = [];
    for (const f of this.foes) {
      if (f.hp <= 0) continue;
      const dx = f.x - this.px, dy = f.y - this.py, d = Math.hypot(dx, dy);
      let a = Math.atan2(dy, dx) - this.ang; a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) > spread + Math.atan(f.size * 0.4 / d)) continue;
      if (!this.los(this.px, this.py, f.x, f.y)) continue;
      hits.push([d, f]);
    }
    hits.sort((a, b) => a[0] - b[0]);
    for (const [d, f] of hits.slice(0, maxHits)) {
      f.hp -= sg ? (d < 2.5 ? dmg + 2 : dmg) : dmg; f.hitT = 0.15; f.awake = true;
      if (f.hp <= 0) { this.kills++; this.score += f.pts; SND.tone(f.kind === 'r' ? 1400 : 500, 0.15, 'square', 0, 0.5, 100); if (f.kind === 'H') this.say('Got the big hog!', 2.5); }
      else SND.tone(700, 0.05);
    }
    // the noise wakes up anything within earshot
    for (const f of this.foes) if (Math.hypot(f.x - this.px, f.y - this.py) < 7) f.awake = true;
  },
  los(x0, y0, x1, y1) { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d * 4); for (let i = 1; i < n; i++) { const t = i / n; if (this.solid(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false; } return true; },
  move(dx, dy) {
    const r = 0.22;
    if (!this.solid(this.px + dx + Math.sign(dx) * r, this.py) && !this.solid(this.px + dx + Math.sign(dx) * r, this.py + r * 0.9) && !this.solid(this.px + dx + Math.sign(dx) * r, this.py - r * 0.9)) this.px += dx;
    if (!this.solid(this.px, this.py + dy + Math.sign(dy) * r) && !this.solid(this.px + r * 0.9, this.py + dy + Math.sign(dy) * r) && !this.solid(this.px - r * 0.9, this.py + dy + Math.sign(dy) * r)) this.py += dy;
  },
  update(dt) {
    KIT.tick(this, dt); dt = Math.min(dt, 0.05);
    if (this.state !== 'play' || this.paused) return;
    if (this.msgT > 0) this.msgT -= dt; if (this.intro > 0) this.intro -= dt;
    this.flash -= dt; this.hurt -= dt; this.fireT -= dt;
    const fw = IN.isDown('2') ? 1 : IN.isDown('8') ? -1 : 0, turn = (IN.isDown('6') ? 1 : 0) - (IN.isDown('4') ? 1 : 0), side = (IN.isDown('3', '9') ? 1 : 0) - (IN.isDown('1', '7') ? 1 : 0);
    this.ang += turn * 2.4 * dt;
    const sp = 2.6 * dt, ca = Math.cos(this.ang), sa = Math.sin(this.ang);
    if (fw || side) { this.move((ca * fw - sa * side) * sp, (sa * fw + ca * side) * sp); this.bob += dt * 9; }
    if (IN.isDown('RUN') && this.fireT <= 0) this.fire();
    // pick things up
    for (const it of this.items) {
      if (it.got || Math.hypot(it.x - this.px, it.y - this.py) > 0.5) continue;
      if (it.kind === 'X') { if (this.foes.some(f => f.kind === 'H' && f.hp > 0)) { if (this.msgT <= 0) this.say('The hog is still loose'); continue; } return this.nextLevel(); }
      if (it.kind === '+' && this.hp >= 100) continue;
      it.got = true;
      if (it.kind === 'k') { this.hasKey = true; this.say('Picked up the key'); }
      if (it.kind === '+') { this.hp = Math.min(100, this.hp + 25); this.say('Sausage biscuit +25'); }
      if (it.kind === 's') { this.shells += 8; this.say('Shells +8'); }
      if (it.kind === 'G') { this.hasGun = true; this.weapon = 1; this.shells += 8; this.say('SHOTGUN! 0 swaps guns', 2.4); }
      this.score += 10; SND.seq([NOTE(76), NOTE(83)], 0.05);
    }
    // varmints
    for (const f of this.foes) {
      if (f.hp <= 0) continue;
      f.hitT -= dt; f.cool -= dt;
      const dx = this.px - f.x, dy = this.py - f.y, d = Math.hypot(dx, dy);
      if (!f.awake && d < 6 && this.los(f.x, f.y, this.px, this.py)) { f.awake = true; SND.tone(f.kind === 'r' ? 1800 : 260, 0.08); }
      if (!f.awake) continue;
      f.step += dt * f.spd * 3;
      if (d > f.reach) {
        const s = f.spd * dt, wig = f.kind === 'r' ? Math.sin(this.t * 7 + f.x) * 0.6 : 0, nx = dx / d - dy / d * wig, ny = dy / d + dx / d * wig;
        if (!this.solid(f.x + nx * s * 3, f.y)) f.x += nx * s; if (!this.solid(f.x, f.y + ny * s * 3)) f.y += ny * s;
      } else if (f.cool <= 0) {
        f.cool = f.kind === 'H' ? 1.3 : 0.9; this.hp -= f.dmg; this.hurt = 0.25; SND.noise(0.15, 0.7, 0, 500);
        if (this.hp <= 0) { this.hp = 0; this.state = 'over'; this.t = 0; this.newHi = KIT.saveHi('bincrawl', this.score); this.hi = Math.max(this.hi, this.score); SND.seq([NOTE(52), NOTE(48), NOTE(43)], 0.25, 'square', 0.5); }
      }
    }
  },
  nextLevel() {
    this.score += 500 + this.hp * 5;
    SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84)], 0.1, 'square', 0.5);
    if (this.level + 1 >= BC_LEVELS.length) { this.state = 'won'; this.t = 0; this.newHi = KIT.saveHi('bincrawl', this.score); this.hi = Math.max(this.hi, this.score); return; }
    const keep = { hp: this.hp, shells: this.shells, hasGun: this.hasGun, weapon: this.weapon }; this.load(this.level + 1); Object.assign(this, keep);
  },
  // ---------------------------------------------------------------- drawing
  tex(c, u, v) { // 1 = dark pixel on the wall
    const tu = (u * 32) | 0, tv = (v * 32) | 0;
    if (c === '=') return (tu & 3) === 0 || (tv === 15 && (tu & 3) === 2) || tv === 0 || tv === 31;
    if (c === 'W') return tv % 8 === 0 || (tv % 8 === 3 && (tu === 4 || tu === 27)) || ((tu + (tv >> 3) * 9) % 32 === 0);
    if (c === 'd' || c === 'L') {
      const fr = tu < 2 || tu > 29 || tv < 2, br = Math.abs(tu - tv) < 2 || Math.abs(tu - (31 - tv)) < 2, rail = tv === 15 || tv === 16;
      const lock = c === 'L' && tu >= 13 && tu <= 18 && tv >= 13 && tv <= 20 && !(tu === 15 && tv === 17);
      return fr || br || rail || lock || (c === 'd' && tu === 25 && tv === 15);
    }
    const row = tv >> 3; return tv % 8 === 0 || ((tu + (row & 1) * 8) % 16 === 0); // cinder block
  },
  drawView() {
    const { VW, VH, HZ, FOV } = BC, zb = this.zb || (this.zb = new Float32Array(VW));
    const dx = Math.cos(this.ang), dy = Math.sin(this.ang), plx = -dy * FOV, ply = dx * FOV;
    // ceiling: black; floor: dithered, brighter as it comes closer
    for (let y = 0; y < VH; y++) {
      const r = y * W;
      if (y < HZ) { FB.fill(1, r, r + VW); continue; }
      const near = (y - HZ) / (VH - HZ), lit = near * near * 0.85;
      for (let x = 0; x < VW; x++) FB[r + x] = BAYER[(y & 3) * 4 + (x & 3)] < lit ? 0 : 1;
    }
    for (let x = 0; x < VW; x++) {
      const cam = 2 * x / VW - 1, rx = dx + plx * cam, ry = dy + ply * cam;
      let mx = this.px | 0, my = this.py | 0;
      const ddx = Math.abs(1 / rx), ddy = Math.abs(1 / ry), sx = rx < 0 ? -1 : 1, sy = ry < 0 ? -1 : 1;
      let sdx = (rx < 0 ? this.px - mx : mx + 1 - this.px) * ddx, sdy = (ry < 0 ? this.py - my : my + 1 - this.py) * ddy, side = 0, c = '#';
      const seen = this.seen; if (seen[my]) seen[my][mx] = true;
      for (let i = 0; i < 64; i++) { if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; } else { sdy += ddy; my += sy; side = 1; } if (seen[my] && mx >= 0 && mx < this.mw) seen[my][mx] = true; c = this.cell(mx, my); if (c !== '.') break; }
      const pd = Math.max(0.05, side ? sdy - ddy : sdx - ddx); zb[x] = pd;
      let u = side ? this.px + pd * rx : this.py + pd * ry; u -= Math.floor(u); if ((side === 0 && rx > 0) || (side === 1 && ry < 0)) u = 1 - u;
      const lh = VH / pd, top = HZ - lh / 2, y0 = Math.max(0, Math.ceil(top)), y1 = Math.min(VH - 1, Math.floor(HZ + lh / 2));
      const fog = clamp((pd - 1.2) / 7, 0, 1) * 0.92 + (side ? 0.1 : 0);
      for (let y = y0; y <= y1; y++) {
        const v = (y - top) / lh, on = this.tex(c, u, v) || BAYER[(y & 3) * 4 + (x & 3)] < fog;
        FB[y * W + x] = on ? 1 : 0;
      }
    }
    // sprites, far to near
    const list = [];
    for (const f of this.foes) list.push({ x: f.x, y: f.y, size: f.hp > 0 ? f.size : 0.14, s: BCS[f.hp > 0 ? (f.kind === 'r' && (f.step | 0) % 2 ? 'rat2' : f.spr) : 'dead'], inv: f.hitT > 0, wide: f.hp > 0 ? 1 : 1.6 });
    for (const it of this.items) if (!it.got) list.push({ x: it.x, y: it.y, size: it.size, s: BCS[it.spr], bob: it.kind !== 'X' });
    for (const o of list) o.d = (o.x - this.px) ** 2 + (o.y - this.py) ** 2;
    list.sort((a, b) => b.d - a.d);
    const inv = 1 / (plx * dy - dx * ply);
    for (const o of list) {
      const rx = o.x - this.px, ry = o.y - this.py, tx = inv * (dy * rx - dx * ry), tz = inv * (-ply * rx + plx * ry);
      if (tz < 0.15) continue;
      const scx = (VW / 2) * (1 + tx / tz), s = o.s, hgt = (VH / tz) * o.size, wid = hgt * s.w / s.h * (o.wide || 1);
      const floorY = HZ + (VH / tz) / 2 - (o.bob ? (VH / tz) * (0.05 + Math.sin(this.t * 3 + o.x) * 0.02) : 0), topY = floorY - hgt;
      const x0 = Math.round(scx - wid / 2), x1 = Math.round(scx + wid / 2), fog = clamp((tz - 1.5) / 8, 0, 1) * 0.8;
      for (let x = Math.max(0, x0); x < Math.min(VW, x1); x++) {
        if (tz >= zb[x]) continue;
        const col = ((x - x0) / (x1 - x0) * s.w) | 0;
        for (let y = Math.max(0, Math.round(topY)); y < Math.min(VH, Math.round(floorY)); y++) {
          const ch = s.rows[((y - topY) / hgt * s.h) | 0][col];
          if (ch === ' ' || ch === undefined) continue;
          let on = ch === '#'; if (o.inv) on = !on; if (!on && BAYER[(y & 3) * 4 + (x & 3)] < fog) on = true;
          FB[y * W + x] = on ? 1 : 0;
        }
      }
    }
    // the gun
    const bobX = Math.round(Math.sin(this.bob) * 4), bobY = Math.round(Math.abs(Math.cos(this.bob)) * 4) + (this.fireT > 0.15 ? 6 : 0), cx = 120 + bobX, by = VH + bobY;
    if (this.weapon === 1) {
      G.fill(cx - 15, by - 58, 30, 60, 0); G.rect(cx - 15, by - 58, 30, 60); G.rect(cx - 11, by - 58, 9, 50); G.rect(cx + 2, by - 58, 9, 50);
      G.fill(cx - 9, by - 57, 5, 3, 1); G.fill(cx + 4, by - 57, 5, 3, 1); G.fill(cx - 15, by - 14, 30, 4, 1); G.pat(cx - 13, by - 9, 26, 9, 'checker');
    } else {
      G.fill(cx - 6, by - 52, 12, 54, 0); G.rect(cx - 6, by - 52, 12, 54); G.fill(cx - 2, by - 52, 4, 3, 1); G.vline(cx, by - 48, by - 20);
      G.fill(cx - 10, by - 18, 20, 18, 0); G.rect(cx - 10, by - 18, 20, 18); G.pat(cx - 8, by - 16, 16, 15, 'light');
    }
    if (this.flash > 0) { const fy = by - (this.weapon ? 66 : 58); G.fillCircle(cx, fy, this.weapon ? 10 : 5, 0); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; G.line(cx, fy, cx + Math.cos(a) * 14, fy + Math.sin(a) * 10, 0); } }
    G.hline(116, 124, HZ, 2); G.vline(120, HZ - 4, HZ + 4, 2); // cross-hair, inverted so it shows on anything
    if (this.hurt > 0) for (let i = 0; i < 4; i++) G.rect(i, i, VW - 2 * i, VH - 2 * i, 2);
  },
  drawMap() {
    const s = Math.min(Math.floor(230 / this.mw), Math.floor(180 / this.mh)), ox = (240 - this.mw * s) >> 1, oy = 16 + ((182 - this.mh * s) >> 1);
    G.fill(0, 0, 240, 200, 0);
    for (let y = 0; y < this.mh; y++) for (let x = 0; x < this.mw; x++) {
      if (!this.seen[y][x]) continue; const c = this.grid[y][x], X = ox + x * s, Y = oy + y * s;
      if (c === '.') { G.pat(X, Y, s, s, 'sparse'); continue; }
      if (c === 'd' || c === 'L') { G.rect(X, Y, s, s); if (c === 'L') G.fill(X + 2, Y + 2, s - 4, s - 4, 1); } else G.fill(X, Y, s, s, 1);
    }
    for (const it of this.items) if (!it.got && this.seen[it.y | 0][it.x | 0]) { const X = ox + it.x * s, Y = oy + it.y * s; it.kind === 'X' ? G.rect(X - 4, Y - 4, 9, 9) : G.px(X, Y); }
    const X = ox + this.px * s, Y = oy + this.py * s; G.fillCircle(X, Y, 2, 1); G.line(X, Y, X + Math.cos(this.ang) * 7, Y + Math.sin(this.ang) * 7);
    G.textBg('MAP  (INFO closes)', 120, 2, 's', 'center');
  },
  drawHud() {
    const y = 202; G.fill(0, 200, 240, 120, 0); G.fill(0, 200, 240, 2, 1);
    // the farmer's face: cap, and it looks worse as you get hurt
    const fx = 108, fy = 210, mood = this.hp > 66 ? 0 : this.hp > 33 ? 1 : 2, look = Math.floor(this.t / 1.3) % 3 - 1;
    G.fill(fx + 2, fy, 20, 6, 1); G.fill(fx - 1, fy + 5, 18, 3, 1); G.rect(fx + 2, fy + 7, 20, 20);
    G.fill(fx + 7 + look, fy + 12, 2, 2 + (mood === 2 ? 0 : 1), 1); G.fill(fx + 15 + look, fy + 12, 2, 2 + (mood === 2 ? 0 : 1), 1);
    if (mood === 0) { G.hline(fx + 8, fx + 16, fy + 21); G.px(fx + 7, fy + 20); G.px(fx + 17, fy + 20); }
    else if (mood === 1) G.hline(fx + 8, fx + 16, fy + 21);
    else { G.hline(fx + 8, fx + 16, fy + 22); G.px(fx + 7, fy + 23); G.px(fx + 17, fy + 23); G.line(fx + 4, fy + 9, fx + 10, fy + 15); }
    if (this.hurt > 0) G.fill(fx + 3, fy + 8, 18, 18, 2);
    G.text('HEALTH', 6, y + 4, 's'); G.text(String(Math.max(0, Math.round(this.hp))), 6, y + 16, 'l');
    G.text(this.hasGun ? 'SHELLS' : 'BB GUN', 154, y + 4, 's'); G.text(this.hasGun ? String(this.shells) : 'INF', 154, y + 16, 'l');
    G.hline(0, 239, y + 46);
    G.text(BC_LEVELS[this.level].name, 6, y + 52, 'b'); G.text('Level ' + (this.level + 1) + ' of ' + BC_LEVELS.length, 234, y + 54, 's', 1, 'right');
    G.text('Kills ' + this.kills + '/' + this.total, 6, y + 72, 's'); G.text('Score ' + this.score, 234, y + 72, 's', 1, 'right');
    if (this.hasKey) { G.text('KEY', 120, y + 72, 's', 1, 'center'); G.rect(102, y + 71, 37, 14); }
    G.text('2 8 walk  4 6 turn  1 3 step  RUN fire', 120, y + 92, 's', 1, 'center');
    G.text('5 open door' + (this.hasGun ? '  0 gun' : '') + '  INFO map', 120, y + 104, 's', 1, 'center');
  },
  draw() {
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'over') return KIT.results('YOU GOT BIT', 'The varmints won this round.', [['Score', this.score], ['Made it to', BC_LEVELS[this.level].name], ['Kills', this.kills]], this.newHi, this.t);
    if (this.state === 'won') return KIT.results('ALL CLEAR', 'The shop, the elevator and the gin are varmint-free. Supper\'s ready.', [['Score', this.score], ['Health left', this.hp]], this.newHi, this.t);
    G.clear(0);
    if (this.map) this.drawMap(); else this.drawView();
    this.drawHud();
    if (this.intro > 0) { G.label('LEVEL ' + (this.level + 1), 120, 60, 'b', 'center'); G.label(BC_LEVELS[this.level].name, 120, 82, 'l', 'center'); }
    else if (this.msgT > 0) G.textBg(this.msg, 120, 6, 'b', 'center');
    KIT.overlays(this);
  },
  drawTitle() {
    let y = KIT.title('BIN', 'CRAWLER', [], this.hi, this.t);
    y = wrapText('Rats and coons took over the shop, the elevator and the gin, and a big hog runs the place. Clear them out, find the keys, get to the exit.', 12, y, 216, 'm', 15) + 6;
    [['2 / 8', 'walk'], ['4 / 6', 'turn'], ['1 / 3', 'sidestep'], ['RUN', 'shoot'], ['5', 'open a door'], ['INFO', 'map']].forEach(([a, b]) => { G.text(a, 14, y, 'b'); G.text(b, 226, y + 1, 's', 1, 'right'); y += 16; });
    KIT.titleFooter(this.hi, this.t);
  },
};

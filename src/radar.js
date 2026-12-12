// ===== WEATHER RADAR — late-90s monochrome NEXRAD-style display: dithered reflectivity, loop, sweep, storm ETA =====
'use strict';
const RAD = { X0: 0, Y0: 22, W: 206, H: 216, CX: 103, CY: 130, B: 2 }; // map window, block size for the echo field
const DBZ_LEVELS = [20, 30, 40, 50, 58]; // light .. extreme
const RANGES = [50, 100, 200];   // miles across half the window (radius shown)

const RADAR = {
  start() {
    Object.assign(this, { t: 0, rangeIx: 1, loop: true, sweep: true, tracks: true, centerSite: false, src: 'SIM', frame: 7, frameT: 0, sweepA: 0, scanT: 0, msg: '', msgT: 0, warned: false });
    this.simInit(); this.frames = []; for (let i = 0; i < 8; i++) { this.simStep(5); this.frames.push(this.simFrame()); }
    this.liveStatus = '';
    this.lastScan = new Date();
  },
  stop() { },
  // ---------- geometry (equirectangular miles from the view center; plenty accurate at this range) ----------
  center() { return this.centerSite ? SITE : HOME; },
  miPerPx() { return RANGES[this.rangeIx] / (RAD.W / 2); },
  toMi(lat, lon, c = HOME) { return [(lon - c.lon) * Math.cos(c.lat * Math.PI / 180) * 69.17, (lat - c.lat) * 69.05]; },
  toPx(lat, lon) { const c = this.center(), [mx, my] = this.toMi(lat, lon, c), k = 1 / this.miPerPx(); return [RAD.CX + mx * k, RAD.CY - my * k]; },
  // ---------- simulated weather: drifting, growing, decaying storm cells plus a squall line ----------
  simInit() {
    this.cells = []; this.simClock = 0;
    const sw = (dx, dy) => ({ x: dx, y: dy }); // miles from HOME
    for (let i = 0; i < 9; i++) this.cells.push(this.newCell(rnd(-140, 40), rnd(-120, 60)));
    const lx = rnd(-120, -80), ly = rnd(-90, -40); // squall line to the west/southwest
    for (let i = 0; i < 9; i++) this.cells.push(Object.assign(this.newCell(lx + i * 6, ly + i * 13), { peak: rnd(48, 62), r: rnd(10, 15), life: rnd(140, 220), line: true }));
    void sw;
  },
  newCell(x, y) { return { x, y, vx: rnd(18, 32), vy: rnd(10, 22), r: rnd(8, 17), peak: rnd(34, 58), age: rnd(0, 40), life: rnd(70, 170) }; },
  simStep(min) {
    this.simClock += min;
    for (const c of this.cells) { c.x += c.vx * min / 60; c.y += c.vy * min / 60; c.age += min; }
    this.cells = this.cells.filter(c => c.age < c.life && c.x < 220 && c.y < 220);
    while (this.cells.length < 14) this.cells.push(Object.assign(this.newCell(rnd(-170, -60), rnd(-160, 40)), { age: 0 }));
  },
  cellDbz(c) { const p = c.age / c.life; return c.peak * Math.min(1, p * 4) * Math.min(1, (1 - p) * 3); }, // grow, mature, decay
  simFrame() { // snapshot of every cell, in miles from HOME
    return { time: new Date(), cells: this.cells.map(c => ({ x: c.x, y: c.y, r: c.r * (0.7 + 0.3 * Math.min(1, c.age / 20)), dbz: this.cellDbz(c), vx: c.vx, vy: c.vy })) };
  },
  // echo field for one frame at the current view: Uint8Array of levels 0..5 per block
  field(fr) {
    const B = RAD.B, cols = Math.ceil(RAD.W / B), rows = Math.ceil(RAD.H / B), out = new Uint8Array(cols * rows), mpp = this.miPerPx();
    const [ox, oy] = this.toMi(this.center().lat, this.center().lon, HOME); // view center in HOME miles
    if (fr.live) { // sample the live grid
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        const mx = ox + (q * B + B / 2 - RAD.CX) * mpp, my = oy - (RAD.Y0 + r * B + B / 2 - RAD.CY) * mpp;
        out[r * cols + q] = fr.sample(mx, my);
      }
      return out;
    }
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      const mx = ox + (q * B + B / 2 - RAD.CX) * mpp, my = oy - (RAD.Y0 + r * B + B / 2 - RAD.CY) * mpp;
      let d = 0;
      for (const c of fr.cells) { const dx = mx - c.x, dy = my - c.y, dd = (dx * dx + dy * dy) / (c.r * c.r); if (dd < 6) d = Math.max(d, c.dbz * Math.exp(-dd * 0.75)); }
      d += (Math.sin(mx * 0.9 + my * 0.7) + Math.sin(mx * 0.31 - my * 1.3)) * 1.6; // ragged edges
      let lvl = 0; for (let i = 0; i < DBZ_LEVELS.length; i++) if (d >= DBZ_LEVELS[i]) lvl = i + 1;
      out[r * cols + q] = lvl;
    }
    return out;
  },
  // ---------- live radar (RainViewer tiles) when the box has internet; falls back to SIM ----------
  async goLive() {
    if (this.liveStatus) return; // already trying
    this.liveStatus = 'CONNECTING...';
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8000);
    try {
      const api = await (await fetch('https://api.rainviewer.com/public/weather-maps.json', { cache: 'no-store', signal: ctl.signal })).json();
      const past = (api.radar && api.radar.past || []).slice(-8);
      if (!past.length) throw new Error('no frames');
      const z = 6, n = 2 ** z;
      const wx = (HOME.lon + 180) / 360 * n * 256, s = Math.sin(HOME.lat * Math.PI / 180), wy = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n * 256;
      const tx0 = Math.floor(wx / 256 - 0.5), ty0 = Math.floor(wy / 256 - 0.5);
      const load = (url) => new Promise((ok, bad) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = bad; im.src = url; ctl.signal.addEventListener('abort', () => bad(new Error('timeout'))); });
      const frames = [];
      for (const p of past) {
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const cx = cv.getContext('2d');
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
          const im = await load(`${api.host}${p.path}/256/${z}/${tx0 + dx}/${ty0 + dy}/0/0_0.png`);
          cx.drawImage(im, dx * 256, dy * 256);
        }
        const px = cx.getImageData(0, 0, 512, 512).data; // throws if CORS is refused
        const toWorld = (mx, my) => { // HOME miles -> pixel in our 512x512 grid
          const lat = HOME.lat + my / 69.05, lon = HOME.lon + mx / (Math.cos(HOME.lat * Math.PI / 180) * 69.17);
          const X = (lon + 180) / 360 * n * 256, S = Math.sin(lat * Math.PI / 180), Y = (0.5 - Math.log((1 + S) / (1 - S)) / (4 * Math.PI)) * n * 256;
          return [Math.floor(X - tx0 * 256), Math.floor(Y - ty0 * 256)];
        };
        frames.push({
          live: true, time: new Date(p.time * 1000), cells: [],
          sample(mx, my) {
            const [X, Y] = toWorld(mx, my); if (X < 0 || Y < 0 || X >= 512 || Y >= 512) return 0;
            const i = (Y * 512 + X) * 4; if (px[i + 3] < 20) return 0;
            const v = px[i]; // scheme 0 = grayscale reflectivity; brighter = stronger
            return v > 200 ? 5 : v > 160 ? 4 : v > 120 ? 3 : v > 80 ? 2 : 1;
          },
        });
      }
      this.frames = frames; this.src = 'LIVE'; this.frame = frames.length - 1; this.lastScan = frames[frames.length - 1].time;
      this.liveStatus = ''; this.say('LIVE RADAR LOADED');
    } catch (e) {
      this.src = 'SIM'; this.liveStatus = ''; this.say('NO DATA LINK - SIM MODE'); // keep the sim frames we already have
    }
    clearTimeout(timer);
    this.cache = null;
  },
  say(m) { this.msg = m; this.msgT = 2.4; },
  // ---------- input ----------
  key(k, down) {
    if (k === 'BRT') { if (down) { SHELL.settings.backlight = (SHELL.settings.backlight + 1) % 4; SHELL.applySettings(); SHELL.saveSettings(); } return; }
    if (!down) return;
    if (k === 'SETUP' || k === 'INFO' || k === 'CLR' || k === 'G') { SHELL.exitApp(TOOLS_PAGE); return; }
    SND.click();
    if (k === 'A' || k === '5') { this.rangeIx = (this.rangeIx + 1) % RANGES.length; this.cache = null; }
    else if (k === 'B' || k === 'PAGE' || k === 'RUN') { this.loop = !this.loop; this.frame = this.frames.length - 1; }
    else if (k === 'C') { this.centerSite = !this.centerSite; this.cache = null; }
    else if (k === 'D') { if (this.src === 'SIM') this.goLive(); else { this.src = 'SIM'; this.start(); } }
    else if (k === 'E') this.sweep = !this.sweep;
    else if (k === 'F') this.tracks = !this.tracks;
    else if (k === '4' || k === '6') { this.loop = false; this.frame = clamp(this.frame + (k === '6' ? 1 : -1), 0, this.frames.length - 1); }
  },
  update(dt) {
    this.t += dt; this.sweepA = (this.sweepA + dt * Math.PI * 2 / 4) % (Math.PI * 2);
    if (this.msgT > 0) this.msgT -= dt;
    if (this.loop) { this.frameT += dt; const hold = this.frame === this.frames.length - 1 ? 1.6 : 0.45; if (this.frameT > hold) { this.frameT = 0; this.frame = (this.frame + 1) % this.frames.length; } }
    // a new volume scan every 30 s (5 sim minutes)
    this.scanT += dt;
    if (this.src === 'SIM' && this.scanT > 30) { this.scanT = 0; this.simStep(5); this.frames.push(this.simFrame()); this.frames.shift(); this.cache = null; this.lastScan = new Date(); }
  },
  // nearest strong cell heading for home, for the ETA line and warning banner
  threat() {
    const fr = this.frames[this.frames.length - 1]; if (!fr || fr.live) return null;
    let best = null;
    for (const c of fr.cells) {
      if (c.dbz < 45) continue;
      const d = Math.hypot(c.x, c.y), sp = Math.hypot(c.vx, c.vy), closing = -(c.x * c.vx + c.y * c.vy) / Math.max(d, 0.1);
      if (closing <= 2) continue;
      const miss = Math.abs(c.x * c.vy - c.y * c.vx) / sp; // closest approach to home
      if (miss > c.r + 6) continue;
      const eta = (d - c.r) / closing * 60;
      if (!best || eta < best.eta) best = { d, eta: Math.max(0, eta), dir: dirName(Math.atan2(c.x, c.y)), dbz: c.dbz };
    }
    return best;
  },
  // ---------- draw ----------
  draw() {
    header('RADAR', this.src === 'LIVE' ? 'LIVE' : 'SIM', 'Base Refl');
    const fr = this.frames[this.frame];
    // echoes
    if (!this.cache || this.cache.length !== this.frames.length) this.cache = this.frames.map(() => null);
    if (!this.cache[this.frame]) this.cache[this.frame] = this.field(fr);
    const lv = this.cache[this.frame], B = RAD.B, cols = Math.ceil(RAD.W / B);
    for (let i = 0; i < lv.length; i++) {
      const l = lv[i]; if (!l) continue;
      const x = (i % cols) * B, y = RAD.Y0 + Math.floor(i / cols) * B;
      for (let yy = y; yy < y + B && yy < RAD.Y0 + RAD.H; yy++) for (let xx = x; xx < x + B && xx < RAD.W; xx++) {
        const on = l === 5 ? 1 : l === 4 ? !((xx & 1) && (yy & 1)) : l === 3 ? ((xx + yy) & 1) === 0 : l === 2 ? ((xx & 1) === 0 && (yy & 1) === 0) : ((xx & 3) === 0 && (yy & 3) === 0);
        if (on) FB[yy * W + xx] = 1;
      }
    }
    this.drawMap();
    // sweep from the radar site
    if (this.sweep) {
      const [sx, sy] = this.toPx(SITE.lat, SITE.lon), R = 400;
      for (let k = 0; k < 4; k++) { const a = this.sweepA - k * 0.05; const ex = sx + Math.sin(a) * R, ey = sy - Math.cos(a) * R; if (k === 0) this.clipLine(sx, sy, ex, ey, 2); else this.clipLine(sx, sy, ex, ey, 2, 3 + k); }
    }
    // storm tracks: arrows showing where cells will be in 30 min
    if (this.tracks && !fr.live) {
      for (const c of fr.cells) {
        if (c.dbz < 40) continue;
        const [x0, y0] = this.cellPx(c.x, c.y), [x1, y1] = this.cellPx(c.x + c.vx / 2, c.y + c.vy / 2);
        if (x0 < 2 || x0 > RAD.W - 2 || y0 < RAD.Y0 + 2 || y0 > RAD.Y0 + RAD.H - 2) continue;
        this.clipLine(x0, y0, x1, y1, 1, 2);
        const a = Math.atan2(y1 - y0, x1 - x0);
        for (const s of [-0.5, 0.5]) this.clipLine(x1, y1, x1 - Math.cos(a + s) * 5, y1 - Math.sin(a + s) * 5, 1);
      }
    }
    // frame border
    G.vline(RAD.W, RAD.Y0, RAD.Y0 + RAD.H - 1);
    // softkeys (terse codes, like the era's terminals)
    ['RNG', 'LP', 'CTR', 'SRC', 'SWP', 'TRK'].forEach((t, i) => { iconBase(SK_Y(i)); G.text(t, ICON_X + 10, SK_Y(i) - 6, 's', 0, 'center'); });
    iconBack(SK_Y(6));
    // warning banner
    const th = this.threat();
    if (th && th.eta < 45 && ((this.t * 2) | 0) % 2 === 0) { G.label(th.dbz >= 52 ? 'SVR TSTM WARNING' : 'STORM APPROACHING', 103, 25, 'b', 'center'); }
    if (th && th.eta < 45 && !this.warned) { this.warned = true; SND.seq([1050, 0, 1050, 0, 1050], 0.12, 'square', 0.5); }
    if (!th || th.eta > 60) this.warned = false;
    if (this.msgT > 0) G.label(this.msg, 103, 120, 'b', 'center');
    if (this.liveStatus) G.label(this.liveStatus, 103, 140, 'b', 'center');
    // bottom panel: legend, loop position, time, ETA
    rule(RAD.Y0 + RAD.H);
    const ly = 244;
    ['20', '30', '40', '50', '58'].forEach((t, i) => {
      const x = 4 + i * 30;
      for (let yy = ly; yy < ly + 9; yy++) for (let xx = x; xx < x + 12; xx++) { const l = i + 1; const on = l === 5 ? 1 : l === 4 ? !((xx & 1) && (yy & 1)) : l === 3 ? ((xx + yy) & 1) === 0 : l === 2 ? ((xx & 1) === 0 && (yy & 1) === 0) : ((xx & 3) === 0 && (yy & 3) === 0); if (on) G.px(xx, yy); }
      G.rect(x - 1, ly - 1, 14, 11); G.text(t, x + 14, ly - 1, 's');
    });
    G.text('dBZ', 154, ly - 1, 's');
    for (let i = 0; i < this.frames.length; i++) { const x = 4 + i * 9; i === this.frame ? G.fill(x, 258, 7, 7, 1) : G.rect(x, 258, 7, 7); }
    G.text(this.loop ? 'LOOP' : 'HOLD', 80, 256, 's');
    const age = this.frames.length - 1 - this.frame, latest = this.frames[this.frames.length - 1];
    const tm = fr && fr.live ? fr.time : new Date((latest && latest.time ? latest.time.getTime() : Date.now()) - age * 5 * 60000);
    G.text(radarTime(tm) + (age ? '' : ' LATEST'), 116, 256, 's');
    G.text('RNG ' + RANGES[this.rangeIx] + ' MI   CTR ' + (this.centerSite ? SITE.id : 'HOME'), 4, 270, 's');
    if (th) G.text('CELL ' + Math.round(th.d) + 'MI ' + th.dir + '  ETA ' + Math.round(th.eta) + 'MIN', 4, 286, 'm');
    else G.text(fr && fr.live ? 'LIVE COMPOSITE' : 'NO STORMS FOR HOME', 4, 286, 'm');
    G.text(fitText(SITE.id + ' ' + SITE.name + '  VCP 21', 150, 's'), 4, 304, 's'); G.text('SETUP exit', 204, 304, 's', 1, 'right');
  },
  cellPx(mx, my) { const c = this.center(), [ox, oy] = this.toMi(c.lat, c.lon, HOME), k = 1 / this.miPerPx(); return [RAD.CX + (mx - ox) * k, RAD.CY - (my - oy) * k]; },
  clipLine(x0, y0, x1, y1, c = 1, dash = 0) { // line clipped to the map window, optionally dashed
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); if (!n) return;
    for (let i = 0; i <= n; i++) {
      if (dash && (i % dash) !== 0) continue;
      const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n);
      if (x >= 0 && x < RAD.W && y >= RAD.Y0 && y < RAD.Y0 + RAD.H) G.px(x, y, c);
    }
  },
  poly(pts, dash) { for (let i = 1; i < pts.length; i++) { const [a, b] = this.toPx(pts[i - 1][0], pts[i - 1][1]), [c, d] = this.toPx(pts[i][0], pts[i][1]); this.clipLine(a, b, c, d, 1, dash); } },
  drawMap() {
    // range rings around the radar site, every 25 or 50 miles
    const [sx, sy] = this.toPx(SITE.lat, SITE.lon), step = RANGES[this.rangeIx] >= 100 ? 50 : 25;
    for (let r = step; r <= 250; r += step) {
      const pr = r / this.miPerPx(), n = Math.ceil(pr * 2);
      for (let i = 0; i < n; i++) { if (i % 3) continue; const a = i / n * Math.PI * 2; const x = Math.round(sx + Math.cos(a) * pr), y = Math.round(sy + Math.sin(a) * pr); if (x >= 0 && x < RAD.W && y >= RAD.Y0 && y < RAD.Y0 + RAD.H) G.px(x, y); }
    }
    // radar site and home
    const [hx, hy] = this.toPx(HOME.lat, HOME.lon);
    G.circle(hx, hy, 4); G.hline(hx - 7, hx + 7, hy); G.vline(hx, hy - 7, hy + 7);
    if (hx > 3 && hx < RAD.W - 3 && hy > RAD.Y0 + 3 && hy < RAD.Y0 + RAD.H - 3) G.textBg(HOME.name, hx + 6 + G.measure(HOME.name, 's') > RAD.W ? hx - 6 - G.measure(HOME.name, 's') : hx + 6, hy - 14, 's');
    if (sx > 0 && sx < RAD.W - 30 && sy > RAD.Y0 + 10 && sy < RAD.Y0 + RAD.H && Math.hypot(sx - hx, sy - hy) > 40) G.textBg(SITE.id, sx + 5, sy - 12, 's');
    if (sx > 0 && sx < RAD.W && sy > RAD.Y0 && sy < RAD.Y0 + RAD.H) { G.rect(sx - 3, sy - 3, 7, 7); G.px(sx, sy); }
  },
};
function dirName(a) { return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]; }
function radarTime(d) { let h = d.getHours(); const m = pad(d.getMinutes(), 2), ap = h >= 12 ? 'P' : 'A'; h = h % 12 || 12; return h + ':' + m + ap; }

// ===== TOOLS PAGE 2: Acre Meter, Timers, Field Notes, Bin Calc, Sprayer Check, Unit Convert =====
'use strict';
const toolKeys = (app, k, down) => { // shared: backlight, leave to Tools page 2. True when used.
  if (k === 'BRT') { if (down) { SHELL.settings.backlight = (SHELL.settings.backlight + 1) % 4; SHELL.applySettings(); SHELL.saveSettings(); } return true; }
  if (!down) return true;
  if (k === 'SETUP') { SHELL.exitApp(SETUP_PAGES[0]); return true; }
  if (k === 'INFO_EXIT') { SHELL.exitApp(INFO_PAGES[0]); return true; }
  if (SHELL.settings.beep) SND.click();
  return false;
};
const softLabel = (i, t, on) => { // a softkey tab with a short word in it, inside the right-hand column
  const cy = SK_Y(i), x = 208, y = cy - 13, w = 31;
  on ? G.fill(x, y, w, 26, 1) : G.rect(x, y, w, 26);
  G.text(t, x + w / 2, y + 6, 's', on ? 0 : 1, 'center');
};
const clock = d => String(d.getHours() % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0');
const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), q = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(q).padStart(2, '0'); };

// ---------------------------------------------------------------- ACRE METER
// Drive (or walk) the edge of a field with the USB GPS: RUN traces as you go, INFO drops a corner.
// No GPS? It drives a pretend 20-acre field so you can see how it works.
const ACRES = {
  start() {
    Object.assign(this, { t: 0, view: 'meter', sel: 0, delArm: 0, clrArm: 0 });
    if (!this.pts) this.reset();
  },
  stop() { },
  reset() { Object.assign(this, { pts: [], origin: null, rec: false, simT: 0 }); },
  live() { return LIVE.gpsActive() && LIVE.gps.fix; },
  here() { // current spot as {lat, lon}
    if (this.live()) return { lat: LIVE.gps.lat, lon: LIVE.gps.lon };
    // pretend field: 400 m x 200 m loop at a fast-forward pace
    const per = 1200, d = (this.simT * 22) % per, o = { lat: HOME.lat, lon: HOME.lon }, mLat = 110950, mLon = 90550;
    let x, y; if (d < 400) { x = d; y = 0; } else if (d < 600) { x = 400; y = d - 400; } else if (d < 1000) { x = 1000 - d; y = 200; } else { x = 0; y = 1200 - d; }
    return { lat: o.lat + y / mLat, lon: o.lon + x / mLon };
  },
  xy(p) { return LIVE.local(p, this.origin); },
  add(p, force) {
    if (!this.origin) this.origin = p;
    const q = this.xy(p), last = this.pts[this.pts.length - 1];
    if (!force && last && Math.hypot(q[0] - last[0], q[1] - last[1]) < 3) return;
    this.pts.push(q);
  },
  area() { const P = this.pts; let a = 0; for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a) / 2 / 4046.86; },
  perim() { const P = this.pts; let d = 0; for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length]; if (P.length > 2 || i < P.length - 1) d += Math.hypot(x2 - x1, y2 - y1); } return d * 3.28084; },
  saved() { return STORE.get('acres.saved', []); },
  save() {
    if (this.pts.length < 3) { SHELL.say('Need 3 or more points'); return; }
    const L = this.saved(), d = new Date();
    L.unshift({ n: 'Field ' + (L.length + 1), ac: +this.area().toFixed(2), ft: Math.round(this.perim()), d: d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: '2-digit' }) + ' ' + clock(d), gps: this.live() });
    STORE.set('acres.saved', L.slice(0, 30)); SHELL.say('Saved ' + L[0].n + ': ' + fmt(L[0].ac, 2) + ' ac'); SND.seq([NOTE(76), NOTE(84)], 0.07);
  },
  key(k, down) {
    if (toolKeys(this, k, down)) return;
    if (k === 'CLR' || k === 'G') { if (this.view === 'list') { this.view = 'meter'; return; } SHELL.exitApp(TOOLS_PAGE2); return; }
    if (this.view === 'list') {
      const L = this.saved();
      if (k === '2' || k === '8') this.sel = clamp(this.sel + (k === '8' ? 1 : -1), 0, Math.max(0, L.length - 1));
      else if (k === 'D') { if (this.delArm > 0 && L[this.sel]) { L.splice(this.sel, 1); STORE.set('acres.saved', L); this.sel = Math.min(this.sel, Math.max(0, L.length - 1)); this.delArm = 0; } else this.delArm = 2; }
      else if (k === 'C') this.view = 'meter';
      return;
    }
    if (k === 'RUN' || k === '5' || k === 'A') { this.rec = !this.rec; if (this.rec) this.add(this.here(), true); SND.tone(this.rec ? 1200 : 600, 0.08); }
    else if (k === 'INFO' || k === 'B') { this.add(this.here(), true); SND.tone(1500, 0.05); SHELL.say('Corner ' + this.pts.length, 0.8); }
    else if (k === 'E') this.save();
    else if (k === 'F') { if (this.clrArm > 0 || !this.pts.length) { this.reset(); this.clrArm = 0; SHELL.say('Cleared', 0.8); } else this.clrArm = 2; }
    else if (k === 'C') { this.view = 'list'; this.sel = 0; }
    else if (k === 'DOT' || k === '0') { if (this.pts.length) { this.pts.pop(); SND.tone(500, 0.04); } }
  },
  update(dt) {
    this.t += dt; this.delArm -= dt; this.clrArm -= dt;
    if (!this.live()) this.simT += dt;
    if (this.rec) this.add(this.here());
  },
  draw() {
    G.clear(0); header('TOOLS', 'ACRES', '');
    if (this.view === 'list') return this.drawList();
    const ac = this.pts.length > 2 ? this.area() : 0, live = this.live();
    G.text(fmt(ac, ac >= 100 ? 1 : 2), 6, 24, 'l'); G.text('acres', 10 + G.measure(fmt(ac, ac >= 100 ? 1 : 2), 'l'), 34, 'b');
    G.text(fmt(ac * 0.404686, 2) + ' ha', 202, 26, 's', 1, 'right');
    G.text(Math.round(this.perim()).toLocaleString() + ' ft around', 202, 40, 's', 1, 'right');
    const st = live ? 'GPS ' + LIVE.quality(LIVE.gps.q)[0] + ', ' + LIVE.gps.sats + ' sats' : LIVE.gpsActive() ? 'GPS searching...' : 'No GPS: practice field';
    G.text(st, 6, 54, 's'); G.text(this.pts.length + ' pts', 202, 54, 's', 1, 'right');
    // map
    const bx = 4, by = 70, bw = 198, bh = 196; G.rect(bx, by, bw, bh);
    const all = this.pts.concat(this.origin ? [this.xy(this.here())] : []);
    if (all.length) {
      const xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const s = Math.min((bw - 20) / Math.max(10, x1 - x0), (bh - 20) / Math.max(10, y1 - y0)), cx = bx + bw / 2 - (x0 + x1) / 2 * s, cy = by + bh / 2 + (y0 + y1) / 2 * s;
      const P = ([x, y]) => [Math.round(cx + x * s), Math.round(cy - y * s)];
      for (let i = 1; i < this.pts.length; i++) { const a = P(this.pts[i - 1]), b = P(this.pts[i]); G.line(a[0], a[1], b[0], b[1]); G.line(a[0] + 1, a[1], b[0] + 1, b[1]); }
      if (this.pts.length > 2) { const a = P(this.pts[this.pts.length - 1]), b = P(this.pts[0]); for (let i = 0; i <= 20; i += 2) { const t = i / 20; G.px(Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t)); } }
      if (this.pts.length) { const a = P(this.pts[0]); G.rect(a[0] - 3, a[1] - 3, 7, 7); }
      if (this.origin) { const h = P(this.xy(this.here())); if (((this.t * 3) | 0) % 2) G.fillCircle(h[0], h[1], 3, 1); else G.circle(h[0], h[1], 3); }
    } else wrapText('RUN starts tracing as you drive the edge. INFO drops a corner instead. The square is where you started.', bx + 8, by + 60, bw - 16, 's', 13);
    if (this.rec) { G.fill(bx + 4, by + 4, 34, 13, 1); G.text('REC', bx + 21, by + 3, 's', 0, 'center'); }
    G.text('RUN trace  INFO corner  0 undo', 4, 270, 's');
    G.text(this.clrArm > 0 ? 'F again clears it' : 'E save  C saved  F clear', 4, 284, 's');
    ['REC', 'PT', 'LIST', '', 'SAVE', 'NEW', 'EXIT'].forEach((t, i) => t && softLabel(i, t, i === 0 && this.rec));
  },
  drawList() {
    const L = this.saved();
    G.text('Saved fields', 6, 24, 'b');
    if (!L.length) { G.text('None yet. E saves the one on screen.', 6, 50, 's'); }
    L.slice(0, 13).forEach((f, i) => {
      const y = 44 + i * 17, on = i === this.sel; if (on) G.fill(2, y - 1, 202, 16, 1);
      G.text(f.n, 6, y, 's', on ? 0 : 1); G.text(fmt(f.ac, 2) + ' ac', 120, y, 's', on ? 0 : 1, 'right'); G.text(f.d, 202, y, 's', on ? 0 : 1, 'right');
    });
    G.text(this.delArm > 0 ? 'D again deletes it' : '2 8 pick  D delete  CLR back', 4, 284, 's');
    ['', '', 'BACK', 'DEL', '', '', 'EXIT'].forEach((t, i) => t && softLabel(i, t, false));
  },
};

// ---------------------------------------------------------------- TIMERS
// A big clock, a stopwatch and three countdown timers that keep running while you do other things.
const TIMERS = {
  d: Object.assign({ sw: { run: false, t0: 0, acc: 0, laps: [] }, cd: [{ min: 15, end: 0, left: 0, run: false }, { min: 30, end: 0, left: 0, run: false }, { min: 120, end: 0, left: 0, run: false }] }, STORE.get('timers', {})),
  alarm: 0, beepT: 0, which: -1,
  save() { STORE.set('timers', this.d); },
  // called every frame from SHELL.update, so timers ring wherever you are
  bg(dt) {
    const now = Date.now();
    this.d.cd.forEach((c, i) => { if (c.run && now >= c.end) { c.run = false; c.left = 0; this.save(); this.alarm = 8; this.which = i; if (SHELL.app !== this) SHELL.say('TIMER ' + (i + 1) + ' DONE', 5); } });
    if (this.alarm > 0) { this.alarm -= dt; this.beepT -= dt; if (this.beepT <= 0) { this.beepT = 0.5; SND.seq([NOTE(88), NOTE(84), NOTE(88)], 0.07, 'square', 0.6); } }
  },
  start() { Object.assign(this, { t: 0, sel: 0, buf: '' }); },
  stop() { this.save(); },
  swTime() { const s = this.d.sw; return s.acc + (s.run ? (Date.now() - s.t0) / 1000 : 0); },
  left(c) { return c.run ? (c.end - Date.now()) / 1000 : c.left || c.min * 60; },
  toggle(i) {
    const c = this.d.cd[i];
    if (c.run) { c.left = (c.end - Date.now()) / 1000; c.run = false; }
    else { const secs = c.left > 0 ? c.left : c.min * 60; c.end = Date.now() + secs * 1000; c.run = true; }
    this.save(); SND.tone(c.run ? 1200 : 600, 0.06);
  },
  key(k, down) {
    if (k === 'INFO' && !down) return;
    if (toolKeys(this, k, down)) return;
    if (this.alarm > 0) { this.alarm = 0; return; } // any key hushes it
    if (k === 'CLR' || k === 'G') { SHELL.exitApp(TOOLS_PAGE2); return; }
    const sw = this.d.sw, c = this.d.cd[this.sel];
    if (k === 'RUN') { if (sw.run) { sw.acc = this.swTime(); sw.run = false; } else { sw.t0 = Date.now(); sw.run = true; } }
    else if (k === 'INFO') { if (sw.run) { sw.laps.unshift(this.swTime()); sw.laps.length = Math.min(3, sw.laps.length); } else { sw.acc = 0; sw.laps = []; } }
    else if (k === '2' || k === '8') { this.sel = clamp(this.sel + (k === '8' ? 1 : -1), 0, 2); this.buf = ''; }
    else if (/^\d$/.test(k)) { if (c.run) return; this.buf = (this.buf + k).slice(-4); c.min = Math.max(1, +this.buf); c.left = 0; }
    else if (k === 'A' || k === 'B' || k === 'C') { this.sel = SOFT.indexOf(k); this.buf = ''; this.toggle(this.sel); }
    else if (k === 'D' || k === 'DOT') { c.run = false; c.left = 0; this.buf = ''; SND.tone(500, 0.05); }
    this.save();
  },
  update(dt) { this.t += dt; },
  draw() {
    G.clear(0); header('TOOLS', 'TIMERS', '');
    const now = new Date();
    G.text(clock(now), 104, 24, 'l', 1, 'center'); G.text(now.getHours() < 12 ? 'AM' : 'PM', 178, 30, 'b');
    G.text(now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }), 104, 50, 's', 1, 'center');
    // stopwatch
    let y = 68; G.fill(0, y, 206, 13, 1); G.text('STOPWATCH', 4, y, 's', 0); G.text('RUN go  INFO lap', 202, y, 's', 0, 'right'); y += 16;
    const sw = this.swTime(); G.text(mmss(Math.floor(sw)) + '.' + Math.floor(sw * 10 % 10), 8, y, 'l');
    this.d.sw.laps.forEach((l, i) => G.text('Lap ' + (this.d.sw.laps.length - i) + '  ' + mmss(Math.floor(l)) + '.' + Math.floor(l * 10 % 10), 202, y + i * 12, 's', 1, 'right'));
    y += 38;
    // countdowns
    G.fill(0, y, 206, 13, 1); G.text('TIMERS', 4, y, 's', 0); G.text('type minutes, A B C go', 202, y, 's', 0, 'right'); y += 16;
    this.d.cd.forEach((c, i) => {
      const on = i === this.sel, ring = this.alarm > 0 && this.which === i && ((this.t * 4) | 0) % 2;
      if (on) G.rect(0, y - 2, 206, 44);
      if (ring) G.fill(1, y - 1, 204, 42, 1);
      const col = ring ? 0 : 1;
      G.text('Timer ' + (i + 1), 6, y, 'b', col); G.text(c.run ? 'running' : c.left > 0 ? 'paused' : this.buf && on ? 'set ' + this.buf + ' min' : c.min + ' min', 202, y + 2, 's', col, 'right');
      G.text(mmss(this.left(c)), 6, y + 16, 'l', col);
      y += 46;
    });
    ['T1', 'T2', 'T3', 'RESET', '', '', 'EXIT'].forEach((t, i) => t && softLabel(i, t, i < 3 && this.d.cd[i].run));
  },
};

// ---------------------------------------------------------------- FIELD NOTES
// Quick notes typed on the keypad (or a USB keyboard), stamped with the date and the GPS spot.
const NOTES = {
  start() { Object.assign(this, { t: 0, view: 'list', sel: 0, delArm: 0, te: null, teHook: null }); },
  stop() { this.closeText(); },
  all() { return STORE.get('notes', []); },
  openText(title, val, done) { this.te = new TextEntry(title, val, false, v => { this.te = null; done(v); }, 240); this.teHook = IN.textHook; },
  closeText() { if (this.te) { if (IN.textHook === this.teHook) IN.textHook = null; this.te = null; } },
  add(text, i) {
    const L = this.all(), g = LIVE.gpsActive() && LIVE.gps.fix ? { lat: +LIVE.gps.lat.toFixed(6), lon: +LIVE.gps.lon.toFixed(6) } : {};
    if (i === undefined) L.unshift(Object.assign({ t: Date.now(), s: text }, g)); else L[i].s = text;
    STORE.set('notes', L.slice(0, 200)); SND.tone(1200, 0.05);
  },
  key(k, down) {
    if (k === 'BRT' || !down) return toolKeys(this, k, down);
    if (this.te) { if (SHELL.settings.beep) SND.click(); this.te.key(k); if (this.te && IN.textHook !== this.teHook) this.te = null; return; }
    if (toolKeys(this, k, down)) return;
    const L = this.all();
    if (k === 'CLR' || k === 'G') { if (this.view === 'read') { this.view = 'list'; return; } SHELL.exitApp(TOOLS_PAGE2); return; }
    if (k === 'A') return this.openText('New note', '', v => { if (v.trim()) { this.add(v.trim()); this.sel = 0; this.view = 'list'; } });
    if (!L.length) return;
    if (k === '2' || k === '8') { this.sel = clamp(this.sel + (k === '8' ? 1 : -1), 0, L.length - 1); return; }
    if (k === '5' || k === 'RUN' || k === 'B') { this.view = this.view === 'read' ? 'list' : 'read'; return; }
    if (k === 'E') { const i = this.sel; return this.openText('Edit note', L[i].s, v => { if (v.trim()) this.add(v.trim(), i); }); }
    if (k === 'D') { if (this.delArm > 0) { L.splice(this.sel, 1); STORE.set('notes', L); this.sel = Math.min(this.sel, Math.max(0, L.length - 1)); this.delArm = 0; this.view = 'list'; SHELL.say('Deleted', 0.8); } else this.delArm = 2; }
  },
  update(dt) { this.t += dt; this.delArm -= dt; },
  stamp(n) { const d = new Date(n.t); return d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: '2-digit' }) + ' ' + clock(d) + (d.getHours() < 12 ? 'a' : 'p'); },
  draw() {
    G.clear(0); header('TOOLS', 'NOTES', '');
    if (this.te) { this.te.draw(); return; }
    const L = this.all();
    if (this.view === 'read' && L[this.sel]) {
      const n = L[this.sel]; G.text(this.stamp(n), 6, 24, 'b');
      if (n.lat) G.text(fmt(n.lat, 5) + ', ' + fmt(n.lon, 5), 6, 42, 's');
      G.hline(0, 205, 56); wrapText(n.s, 6, 62, 196, 'm', 16);
    } else {
      if (!L.length) wrapText('No notes yet. Press A to write one. A USB keyboard types straight in.', 8, 40, 192, 'm', 16);
      const top = Math.max(0, this.sel - 7);
      L.slice(top, top + 8).forEach((n, j) => {
        const i = top + j, y = 24 + j * 32, on = i === this.sel; if (on) G.fill(0, y, 206, 31, 1);
        const c = on ? 0 : 1; G.text(this.stamp(n) + (n.lat ? '  GPS' : ''), 4, y + 1, 's', c); G.text(fitText(n.s, 196, 'm'), 4, y + 14, 'm', c);
      });
    }
    G.fill(0, 284, 206, 36, 0); G.hline(0, 205, 284);
    G.text(this.delArm > 0 ? 'D again deletes it' : this.view === 'read' ? 'E edit  D delete  5 back' : 'A new  5 read  E edit  D delete', 4, 288, 's');
    G.text(L.length + ' note' + (L.length === 1 ? '' : 's'), 4, 302, 's');
    ['NEW', 'READ', '', 'DEL', 'EDIT', '', 'EXIT'].forEach((t, i) => t && softLabel(i, t, false));
  },
};

// ---------------------------------------------------------------- BIN CALC (bushels in a round bin)
const BIN_CROPS = [['Corn', 56, 15.5], ['Soybeans', 60, 13], ['Rice', 45, 12.5], ['Wheat', 60, 13.5]]; // name, lb/bu, dry target %
const BIN = Object.assign({ dia: 36, depth: 24, top: 1, crop: 0, moist: 17 }, STORE.get('bincalc', {}));
const binSave = () => STORE.set('bincalc', BIN);
const BIN_CALC = new ListPage({
  left: 'TOOLS', right: 'BIN CALC', back: () => TOOLS_PAGE2, tool: true,
  items: () => [
    { label: 'Diameter', value: () => BIN.dia + ' ft', icon: 'arrow', act: () => SHELL.number('Bin Diameter (ft)', BIN.dia, 6, 200, 1, v => { BIN.dia = v; binSave(); }) },
    { label: 'Grain Depth', value: () => BIN.depth + ' ft', icon: 'arrow', act: () => SHELL.number('Grain Depth at the Wall (ft)', BIN.depth, 0, 200, 1, v => { BIN.depth = v; binSave(); }) },
    { label: 'Top', value: () => ['Level', 'Peaked', 'Coned'][BIN.top], icon: 'cycle', act: () => { BIN.top = (BIN.top + 1) % 3; binSave(); } },
    { label: 'Crop', value: () => BIN_CROPS[BIN.crop][0], icon: 'cycle', act: () => { BIN.crop = (BIN.crop + 1) % BIN_CROPS.length; binSave(); } },
    { label: 'Moisture', value: () => BIN.moist + ' %', icon: 'arrow', act: () => SHELL.number('Grain Moisture (%)', BIN.moist, 5, 40, 1, v => { BIN.moist = v; binSave(); }) },
    { slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(TOOLS_PAGE2) },
  ],
  extra() {
    const r = BIN.dia / 2, base = Math.PI * r * r, cone = base * r * Math.tan(24 * Math.PI / 180) / 3; // ~24 deg angle of repose
    const ft3 = base * BIN.depth + (BIN.top === 1 ? cone : BIN.top === 2 ? -cone : 0), bu = Math.max(0, ft3 / 1.2445);
    const [, lb, dry] = BIN_CROPS[BIN.crop], dryBu = BIN.moist > dry ? bu * (100 - BIN.moist) / (100 - dry) : bu;
    G.fill(0, 236, 206, 50, 0); G.rect(2, 237, 204, 48);
    G.text('Bushels', 8, 239, 'm'); G.text(Math.round(bu).toLocaleString(), 200, 239, 'b', 1, 'right');
    G.text('Dry at ' + dry + '%', 8, 254, 'm'); G.text(Math.round(dryBu).toLocaleString(), 200, 254, 'b', 1, 'right');
    G.text('Tons (wet)', 8, 269, 'm'); G.text(fmt(bu * lb / 2000, 0), 200, 269, 'b', 1, 'right');
  },
});

// ---------------------------------------------------------------- SPRAYER CHECK (nozzle size and catch test)
const SPRCK = Object.assign({ space: 20, mph: 12, gpa: 15, noz: 60 }, STORE.get('sprayck', {}));
const sprckSave = () => STORE.set('sprayck', SPRCK);
const TIP_GPM = [0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0, 1.5, 2.0]; // 110-degree flat fan ratings at 40 psi
const SPRAY_CHECK = new ListPage({
  left: 'TOOLS', right: 'SPRAYER', back: () => TOOLS_PAGE2, tool: true,
  items: () => [
    { label: 'Nozzle Spacing', value: () => SPRCK.space + ' in', icon: 'arrow', act: () => SHELL.number('Nozzle Spacing (in)', SPRCK.space, 5, 60, 0, v => { SPRCK.space = v; sprckSave(); }) },
    { label: 'Speed', value: () => SPRCK.mph + ' mph', icon: 'arrow', act: () => SHELL.number('Ground Speed (mph)', SPRCK.mph, 1, 30, 1, v => { SPRCK.mph = v; sprckSave(); }) },
    { label: 'Spray Rate', value: () => SPRCK.gpa + ' GPA', icon: 'arrow', act: () => SHELL.number('Target Rate (gal/ac)', SPRCK.gpa, 0.5, 100, 1, v => { SPRCK.gpa = v; sprckSave(); }) },
    { label: 'Nozzles', value: () => String(SPRCK.noz), icon: 'arrow', act: () => SHELL.number('Nozzles on the Boom', SPRCK.noz, 1, 300, 0, v => { SPRCK.noz = v; sprckSave(); }) },
    { slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(TOOLS_PAGE2) },
  ],
  extra() {
    const gpm = SPRCK.gpa * SPRCK.mph * SPRCK.space / 5940;
    let best = null; for (const r of TIP_GPM) { const psi = 40 * (gpm / r) ** 2; if (psi >= 20 && psi <= 70 && (!best || Math.abs(psi - 40) < Math.abs(best.psi - 40))) best = { r, psi }; }
    const t = best ? Math.round(best.r * 100) : 0, code = best ? '110' + (t % 10 === 0 ? String(t / 10).padStart(2, '0') : String(t).padStart(3, '0')) : '--'; // 0.4 -> 11004, 0.15 -> 110015
    G.fill(0, 214, 206, 72, 0); G.rect(2, 215, 204, 70);
    G.text('Per nozzle', 8, 217, 'm'); G.text(fmt(gpm, 2) + ' GPM', 200, 217, 'b', 1, 'right');
    G.text('Catch test', 8, 232, 'm'); G.text(fmt(gpm * 128, 1) + ' oz/min', 200, 232, 'b', 1, 'right');
    G.text('Boom total', 8, 247, 'm'); G.text(fmt(gpm * SPRCK.noz, 1) + ' GPM', 200, 247, 'b', 1, 'right');
    G.text('Tip', 8, 262, 'm'); G.text(best ? code + ' at ' + Math.round(best.psi) + ' psi' : 'none fits', 200, 262, 'b', 1, 'right');
  },
});

// ---------------------------------------------------------------- UNIT CONVERT
const CONV = [
  ['Acres', 'Hectares', 0.404686], ['Gallons', 'Liters', 3.78541], ['Pounds', 'Kilograms', 0.453592], ['Miles', 'Kilometers', 1.60934],
  ['Feet', 'Meters', 0.3048], ['Inches', 'Centimeters', 2.54], ['Deg F', 'Deg C', 'temp'], ['MPH', 'KM/H', 1.60934], ['PSI', 'Bar', 0.0689476],
  ['Fl oz', 'Milliliters', 29.5735], ['Pints/ac', 'Liters/ha', 1.16924], ['Lb/ac', 'Kg/ha', 1.12085], ['Gal/ac', 'Liters/ha', 9.35396],
  ['Bu corn', 'Pounds', 56], ['Bu soybeans', 'Pounds', 60], ['Bu rice', 'Pounds', 45], ['Bu wheat', 'Pounds', 60], ['Bu/ac corn', 'Tonnes/ha', 0.0627664],
  ['Cwt', 'Pounds', 100], ['Cotton bales', 'Pounds', 480], ['Tons', 'Pounds', 2000], ['Cubic yards', 'Cubic feet', 27],
];
const CV = Object.assign({ i: 0, v: 1, rev: false }, STORE.get('convert', {}));
const cvSave = () => STORE.set('convert', CV);
const cvCalc = () => { const [, , f] = CONV[CV.i], v = CV.v; if (f === 'temp') return CV.rev ? v * 9 / 5 + 32 : (v - 32) * 5 / 9; return CV.rev ? v / f : v * f; };
const CONVERT = new ListPage({
  left: 'TOOLS', right: 'CONVERT', back: () => TOOLS_PAGE2, tool: true,
  items: () => [
    { label: 'Convert', two: true, value: () => { const [a, b] = CONV[CV.i]; return CV.rev ? b + ' > ' + a : a + ' > ' + b; }, icon: 'cycle', act: () => { CV.i = (CV.i + 1) % CONV.length; cvSave(); } },
    { label: 'Back a Step', icon: 'back', act: () => { CV.i = (CV.i + CONV.length - 1) % CONV.length; cvSave(); } },
    { label: 'Amount', value: () => fmt(CV.v, CV.v % 1 ? 2 : 0), icon: 'arrow', act: () => SHELL.number('Amount', CV.v, -9999999, 99999999, 2, v => { CV.v = v; cvSave(); }) },
    { label: 'Flip Direction', icon: 'cycle', act: () => { CV.rev = !CV.rev; cvSave(); } },
    { slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(TOOLS_PAGE2) },
  ],
  extra() {
    const [a, b] = CONV[CV.i], from = CV.rev ? b : a, to = CV.rev ? a : b, r = cvCalc();
    G.fill(0, 214, 206, 72, 0); G.rect(2, 215, 204, 70);
    G.text(fmt(CV.v, CV.v % 1 ? 2 : 0) + ' ' + from + ' =', 8, 219, 'm');
    const rs = Math.abs(r) >= 1000 ? Math.round(r).toLocaleString() : fmt(r, Math.abs(r) < 10 ? 3 : 2);
    G.text(rs, 200, 238, 'l', 1, 'right'); G.text(to, 200, 268, 'm', 1, 'right');
  },
});

// ---------------------------------------------------------------- the page itself
const TOOLS_PAGE2 = new ListPage({
  left: 'TOOLS', right: 'PAGE 2', back: () => SETUP2, next: () => TOOLS_PAGE3,
  items: () => [
    { label: 'Acre Meter', icon: 'play', act: () => SHELL.launch(ACRES) },
    { label: 'Timers', two: true, value: () => { const n = TIMERS.d.cd.filter(c => c.run).length; return n ? n + ' running' : clock(new Date()); }, icon: 'play', act: () => SHELL.launch(TIMERS) },
    { label: 'Field Notes', two: true, value: () => { const n = STORE.get('notes', []).length; return n ? n + ' notes' : ''; }, icon: 'play', act: () => SHELL.launch(NOTES) },
    { label: 'Bin Calc', icon: 'arrow', act: () => SHELL.go(BIN_CALC) },
    { label: 'Sprayer Check', icon: 'arrow', act: () => SHELL.go(SPRAY_CHECK) },
    { label: 'Unit Convert', icon: 'arrow', act: () => SHELL.go(CONVERT) },
    backItem(() => SETUP2),
  ].map((x, i) => x.slot === undefined ? { ...x, slot: i } : x),
  extra() { G.text('PAGE: more tools', 120, 4, 's', 1, 'center'); },
});

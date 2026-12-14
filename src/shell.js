// ===== Brown Box shell: late-90s guidance display software =====
'use strict';
// Softkey A..G vertical centers on the LCD (lined up with the bezel buttons)
const SK_Y = (i) => Math.round(50 + i * 41.4);
const SOFT = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const ICON_X = 213;

// ---------- softkey icons ----------
function iconBase(cy) { // black tab with pointed right edge (like the original)
  G.fill(ICON_X, cy - 13, 20, 27, 1);
  G.tri(ICON_X + 19, cy - 13, W, cy, ICON_X + 19, cy + 14, 1);
}
function iconArrow(cy) {
  iconBase(cy);
  G.fill(ICON_X + 3, cy - 2, 11, 5, 0);
  G.tri(ICON_X + 12, cy - 9, ICON_X + 23, cy, ICON_X + 12, cy + 10, 0);
}
function iconBack(cy) {
  iconBase(cy);
  G.fill(ICON_X + 10, cy - 2, 11, 5, 0);
  G.tri(ICON_X + 12, cy - 9, ICON_X + 1, cy, ICON_X + 12, cy + 10, 0);
}
function iconCycle(cy) {
  iconBase(cy);
  const cx = ICON_X + 11;
  for (let r = 6; r <= 8; r++) G.circle(cx, cy, r, 0);
  G.fill(cx + 1, cy - 9, 9, 6, 1); G.fill(cx - 9, cy + 4, 9, 6, 1); // gaps
  G.tri(cx + 2, cy - 11, cx + 2, cy - 3, cx - 3, cy - 7, 0);            // top head
  G.tri(cx - 2, cy + 11, cx - 2, cy + 3, cx + 3, cy + 7, 0);            // bottom head
}
function iconEnter(cy) {
  iconBase(cy);
  G.fill(ICON_X + 15, cy - 8, 3, 10, 0); G.fill(ICON_X + 7, cy, 11, 3, 0);
  G.tri(ICON_X + 8, cy - 5, ICON_X + 2, cy + 1, ICON_X + 8, cy + 7, 0);
}
function iconPlay(cy) {
  iconBase(cy);
  G.tri(ICON_X + 6, cy - 8, ICON_X + 17, cy, ICON_X + 6, cy + 9, 0);
}
const ICONS = { arrow: iconArrow, back: iconBack, cycle: iconCycle, enter: iconEnter, play: iconPlay };

// ---------- page chrome ----------
function header(left, right, center) {
  G.clear(0);
  if (left) G.label(left, 0, 1, 'b');
  if (right) G.label(right, W, 1, 'b', 'right');
  if (center) G.text(center, 120, 2, 'm', 1, 'center');
  G.fill(0, 20, W, 2, 1);
  if (typeof LIVE !== 'undefined') LIVE.badge(left);
}
function rule(y) { G.fill(0, y, W, 2, 1); }
function boxed(str, x, y, f = 'm', align = 'left') { // value in a little box, like "ON"
  const w = G.measure(str, f) + 6;
  if (align === 'right') x -= w; else if (align === 'center') x -= w / 2;
  G.rect(x, y, w, G.fh(f) + 2); G.text(str, x + 3, y + 1, f); return w;
}
function wrapText(str, x, y, maxW, f = 'm', lh = 15) {
  const words = String(str).split(' '); let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (G.measure(t, f) > maxW && line) { G.text(line, x, y, f); y += lh; line = w; } else line = t;
  }
  if (line) { G.text(line, x, y, f); y += lh; }
  return y;
}

// ---------- simulated machine (drives the RUN pages) ----------
const FARMS = ['North Farm', 'River Farm', 'Home Place', 'Creek Farm'];
const FIELDS = ['Pump 3', 'Big Ditch', 'Barn Field', 'Levee 40', 'Back 80', 'Shop Field'];
const CLIENTS = ['Home Farms', 'Custom Work'];
const OPS = ['Harvest', 'Planting', 'Application', 'Tillage'];
const CROPS = ['Cotton', 'Rice', 'Soybeans', 'Corn'];
const SIM = {
  speed: 4.0, heading: 0, err: 0, errV: 0, track: 3, trackSide: 'w', steer: true, rec: false,
  dist: 0, area: 0, recTime: 0, points: 0, width: 30, spacing: 30, mode: 0, sens: 100,
  weather: 0, wind: 5, windDir: 'North', operator: 'Operator 1', client: 0, farm: 0, field: 0, op: 0, crop: 0,
  flags: [true, false, false], signal: 0, sats: 11, pdop: 1.6, lat: 42.0347, lon: -93.6199, alt: 290,
  passFt: 0, turn: 'NONE', speedSrc: 0, recvHt: 120, foreAft: 0, tcm: true, monitors: [0, 1], shift: 0,
  t: 0, hours: 1843.6, fuel: 78,
  update(dt) {
    this.t += dt;
    const fps = this.speed * 1.4667; // ft/s
    // steering error: random walk; auto steer pulls it tight
    const noise = (this.signal === 0 ? 0.25 : this.signal === 1 ? 0.9 : 2.2) * (this.steer ? 0.35 : 1.6);
    this.errV += (Math.random() - 0.5) * noise * dt * 6 - this.err * (this.steer ? 2.6 * this.sens / 100 : 0.25) * dt - this.errV * 1.5 * dt;
    this.err = clamp(this.err + this.errV * dt, -6, 6);
    this.passFt += fps * dt;
    if (this.passFt > 1320) { // end of pass: turn and pick up next track
      this.passFt = 0; this.track++; this.err = (Math.random() - 0.5) * 2; this.turn = 'RIGHT';
      setTimeout(() => this.turn = 'NONE', 3000);
    }
    if (this.rec) { this.dist += fps * dt; this.area += fps * dt * this.width / 43560; this.recTime += dt; }
    this.lat += Math.cos(this.track) * fps * dt / 364000 * 0.2; this.lon += fps * dt / 288200 * 0.05;
    this.sats = 10 + Math.round(Math.sin(this.t / 23) * 2);
    this.pdop = 1.4 + Math.abs(Math.sin(this.t / 17)) * 0.6;
    this.hours += dt / 3600; this.fuel = Math.max(5, this.fuel - dt * 0.002);
  },
  sigName() { return ['RTK', 'SF2', 'SF1', 'WAAS'][this.signal]; },
};
SIM.speed = STORE.get('sim.speed', SIM.speed); SIM.spacing = STORE.get('sim.spacing', SIM.spacing); // SETUP > Perf Mon > Target Speed

// ---------- shell state ----------
const SHELL = {
  page: null, last: { RUN: null }, overlay: null, toast: null, toastT: 0, app: null, settings: null, t: 0,
  go(p) { if (p !== this.page && !(this.page && this.page.boot)) p._from = this.page; this.page = p; if (p.enter) p.enter(); },
  say(msg, t = 1.6) { this.toast = msg; this.toastT = t; },
  number(title, val, min, max, decimals, done) { this.overlay = new NumEntry(title, val, min, max, decimals, done); },
  saveSettings() { STORE.set('settings', this.settings); },
  applySettings() {
    const s = this.settings;
    LCD.backlight = s.backlight; LCD.ghost = s.ghost; LCD.theme = s.theme || 0; LCD.buildLut();
    SND.on = s.vol > 0; SND.setVol([0, 0.05, 0.1, 0.18, 0.28, 0.4][s.vol]);
  },
  // The half-circle BRT key: tap it for the backlight; hold it and press 2 / 8 for volume up / down.
  // Works everywhere, games included, so it's handled before anything else sees the key.
  brtKey(k, down) {
    if (k === 'BRT') {
      if (down) { this.brtHeld = true; this.brtUsed = false; return true; }
      this.brtHeld = false;
      if (!this.brtUsed) { this.settings.backlight = (this.settings.backlight + 1) % 4; this.applySettings(); this.saveSettings(); this.say('Backlight ' + (this.settings.backlight + 1) + ' of 4', 1); this.volT = 0; this.lightT = 1.2; }
      return true;
    }
    if (this.brtHeld && (k === '2' || k === '8')) {
      if (down) {
        const s = this.settings; s.vol = clamp(s.vol + (k === '2' ? 1 : -1), 0, 5); this.applySettings(); this.saveSettings();
        SND.ensure(); if (s.vol) SND.tone(1000, 0.08);
        this.brtUsed = true; this.volT = 1.6;
      }
      return true;
    }
    return false;
  },
  volBar() { // the on-screen volume bar after BRT + 2 / 8
    if (!(this.volT > 0)) return;
    const v = this.settings.vol, x = 40, y = 128, w = 160, h = 56;
    G.fill(x - 2, y - 2, w + 4, h + 4, 0); G.rect(x, y, w, h); G.rect(x + 2, y + 2, w - 4, h - 4);
    G.text(v ? 'VOLUME ' + v + ' OF 5' : 'SOUND OFF', x + w / 2, y + 6, 'b', 1, 'center');
    for (let i = 0; i < 5; i++) { const bx = x + 18 + i * 26, bh = 6 + i * 4, by = y + h - 8 - bh; i < v ? G.fill(bx, by, 20, bh, 1) : G.rect(bx, by, 20, bh); }
  },
  key(k, down) {
    if (!(this.page === BUTTON_TEST && !this.app && !this.overlay) && this.brtKey(k, down)) return;
    if (this.app) { this.app.key(k, down); return; }
    if (this.page === BUTTON_TEST && !this.overlay) { BUTTON_TEST.hook(k, down); return; }
    if (!down) return;
    if (this.settings.beep && k !== 'BRT') SND.click();
    if (k === 'BRT') { this.settings.backlight = (this.settings.backlight + 1) % 4; this.applySettings(); this.saveSettings(); this.say('Backlight ' + (this.settings.backlight + 1) + ' of 4', 1); return; }
    if (this.overlay) { this.overlay.key(k); return; }
    if (this.page && this.page.boot) { this.page.skip(); return; }
    if (k === 'RUN' && !(this.page && this.page.tool)) return this.go(RUN1); // RUN goes home to the main RUN page, except inside a tool
    if (k === 'SETUP') return this.go(SETUP_PAGES[0]);
    if (k === 'INFO') return this.go(INFO_PAGES[0]);
    const p = this.page; if (!p) return;
    if (k === 'PAGE') { if (p.next) this.go(p.next()); return; }
    if (k === 'CLR') { if (p.back) this.go(p.back()); return; }
    const si = SOFT.indexOf(k);
    if (si >= 0 && p.soft) { p.soft(si); return; }
    if (p.keyIn) p.keyIn(k);
  },
  update(dt) {
    this.t += dt; SIM.update(dt); TIMERS.bg(dt); if (this.volT > 0) this.volT -= dt; // timers ring wherever you are
    if (this.app) { this.app.update(dt); return; }
    if (this.page && this.page.update) this.page.update(dt);
    if (this.toastT > 0) this.toastT -= dt;
  },
  draw() {
    if (this.app) { this.app.draw(); if (LIVE.power.ok && LIVE.power.shutdown_in > 0) { G.fill(0, 140, W, 30, 1); G.text('Battery flat: off in ' + LIVE.power.shutdown_in + ' s', 120, 148, 'b', 0, 'center'); } this.volBar(); return; }
    if (this.page) this.page.draw();
    if (typeof CATWALK !== 'undefined') CATWALK.draw();
    if (this.overlay) this.overlay.draw();
    if (this.toastT > 0 && this.toast) {
      const w = Math.max(150, G.measure(this.toast, 'b') + 20);
      G.fill(120 - w / 2 - 2, 136, w + 4, 34, 0); G.fill(120 - w / 2, 138, w, 30, 1); G.fill(120 - w / 2 + 2, 140, w - 4, 26, 0);
      G.text(this.toast, 120, 146, 'b', 1, 'center');
    }
    this.volBar();
  },
  launch(app) { IN.textHook = null; if (this.overlay && this.overlay.isText) this.overlay = null; this.app = app; IN.releaseAll(); app.start(); },
  exitApp(to) { const a = this.app; this.app = null; if (a && a.stop) a.stop(); IN.releaseAll(); this.go(to || (ARCADE_GAMES4.some(g => g.app() === a) ? GAMES_PAGE4 : ARCADE_GAMES3.some(g => g.app() === a) ? GAMES_PAGE3 : ARCADE_GAMES2.some(g => g.app() === a) ? GAMES_PAGE2 : GAMES_PAGE)); },
  fault(err) { const a = this.app; this.app = null; try { if (a && a.stop) a.stop(); } catch (e) { } this.overlay = null; IN.textHook = null; FAULT.msg = String(err && err.message || err); this.go(FAULT); },
};

// ---------- numeric entry popup ----------
class NumEntry {
  constructor(title, val, min, max, dec, done) { Object.assign(this, { title, val, min, max, dec, done }); this.buf = ''; this.err = ''; }
  key(k) {
    if (/^\d$/.test(k)) { if (this.buf.length < 7) this.buf += k; this.err = ''; }
    else if (k === 'DOT') { if (this.dec && !this.buf.includes('.')) this.buf += this.buf ? '.' : '0.'; }
    else if (k === 'CLR') { if (this.buf) this.buf = this.buf.slice(0, -1); else SHELL.overlay = null; }
    else if (k === 'A' || k === 'RUN') {
      if (!this.buf) { SHELL.overlay = null; return; }
      const v = parseFloat(this.buf);
      if (isNaN(v) || v < this.min || v > this.max) { this.err = 'Out of range, try again'; this.buf = ''; SND.tone(300, 0.15); return; }
      SHELL.overlay = null; this.done(v);
    } else if (k === 'G') SHELL.overlay = null;
  }
  draw() {
    G.fill(10, 72, 196, 150, 0); G.rect(10, 72, 196, 150); G.rect(12, 74, 192, 146);
    G.fill(12, 74, 192, 20, 1); G.text(this.title, 108, 76, 'b', 0, 'center');
    G.text('Current: ' + fmt(this.val, this.dec), 22, 102, 'm');
    G.rect(22, 124, 172, 26); G.rect(23, 125, 170, 24);
    const blink = (SHELL.t * 2 | 0) % 2 === 0;
    const w = G.text(this.buf || '', 30, 129, 'l');
    if (blink) G.fill(31 + w, 130, 2, 17, 1);
    G.text(this.err || 'Use keypad. CLR = erase', 22, 160, 's');
    G.text('Range ' + this.min + ' - ' + this.max, 22, 176, 's');
    G.fill(150, SK_Y(0) - 18, 90, 37, 0); G.text('Enter', ICON_X - 4, SK_Y(0) - 7, 'm', 1, 'right'); iconEnter(SK_Y(0));
    G.fill(150, SK_Y(6) - 18, 90, 37, 0); G.text('Cancel', ICON_X - 4, SK_Y(6) - 7, 'm', 1, 'right'); iconBack(SK_Y(6));
  }
}

// ---------- generic list page ----------
// items: { label, value: () => string, icon, act, boxed }
class ListPage {
  constructor(o) { Object.assign(this, o); }
  draw() {
    header(this.left, this.right, this.center);
    const items = typeof this.items === 'function' ? this.items() : this.items;
    items.forEach((it, i) => {
      if (!it) return;
      const slot = it.slot !== undefined ? it.slot : i, cy = SK_Y(slot);
      const val = it.value ? it.value() : null;
      if (val !== null && val !== undefined && it.two) {
        G.text(it.label, 6, cy - 16, 'm'); G.text(val, ICON_X - 6, cy + 1, 'b', 1, 'right');
      } else {
        G.text(it.label, 6, cy - 8, 'm');
        if (val !== null && val !== undefined) {
          if (it.boxed) boxed(val, ICON_X - 6, cy - 9, 'b', 'right'); else G.text(val, ICON_X - 6, cy - 8, 'b', 1, 'right');
        }
      }
      if (it.icon) ICONS[it.icon](cy);
      if (!this.noRules) rule(cy + 19);
    });
    if (this.footer) { const y = SK_Y(Math.min(6, items.length)) - 12; if (y < 300) { G.text('Press', 8, y, 'm'); const x = 8 + G.measure('Press ', 'm'); boxed('RUN', x, y - 1, 'm'); G.text('to operate', x + G.measure('RUN', 'm') + 10, y, 'm'); G.text('Display.', 8, y + 16, 'm'); } }
    if (this.extra) this.extra();
  }
  soft(i) {
    const items = typeof this.items === 'function' ? this.items() : this.items;
    const it = items.find((x, j) => x && (x.slot !== undefined ? x.slot : j) === i);
    if (it && it.act) it.act(); else if (i === 6 && this.backBtn !== false && this.back) SHELL.go(this.back());
  }
}
const backItem = (to) => ({ slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(to()) });
const cycleOf = (obj, key, list, after) => () => { obj[key] = (obj[key] + 1) % list.length; if (after) after(); };

// ---------- RUN pages ----------
const RUN_STATE = { page: 0 };
function tractorIcon(x, y, big = false) { // the blocky top-down tractor from the guidance page
  const s = big ? SPRITES.tractorRun2 : SPRITES.tractorRun; G.sprite(s, x - (s.w >> 1), y - (s.h >> 1));
}
const RUN1 = {
  enter() { RUN_STATE.page = 0; },
  next: () => RUN2,
  draw() {
    header('RUN', 'PAGE 1', SHELL.settings.clock ? clockStr() : '');
    // guidance graphic
    const lx = 92, off = clamp(SIM.err * 6, -40, 40);
    G.fill(lx - off, 26, 2, 124, 1);
    G.fill(92 - 15, 104, 30, 28, 0); tractorIcon(92, 118, true);
    G.text('Track', 8, 102, 'm'); G.text('No.', 8, 117, 'm'); G.text(SIM.track + '-' + SIM.trackSide, 8, 132, 'm');
    G.text('Error', 122, 98, 'm'); G.text('(ft)', 122, 113, 'm'); G.text(fmt(Math.abs(SIM.err)), 122, 130, 'm');
    if (Math.abs(SIM.err) > 0.05) G.text(SIM.err > 0 ? '>' : '<', 150, 130, 'm');
    G.text('Full', ICON_X - 6, SK_Y(0) - 15, 'm', 1, 'right'); G.text('Page', ICON_X - 6, SK_Y(0), 'm', 1, 'right'); iconArrow(SK_Y(0));
    G.text('Mark', ICON_X - 6, SK_Y(1) - 15, 'm', 1, 'right'); G.text('Point', ICON_X - 6, SK_Y(1), 'm', 1, 'right'); iconArrow(SK_Y(1));
    G.text('Steer', ICON_X - 6, SK_Y(2) - 16, 'm', 1, 'right'); boxed(SIM.steer ? 'ON' : 'OFF', ICON_X - 6, SK_Y(2), 'm', 'right'); iconCycle(SK_Y(2));
    rule(155);
    G.text('Farm:', 6, SK_Y(3) - 16, 'm'); G.text(FARMS[SIM.farm], 56, SK_Y(3) - 16, 'm');
    G.text('Field:', 6, SK_Y(3) + 1, 'm'); G.text(FIELDS[SIM.field], 56, SK_Y(3) + 1, 'm'); iconArrow(SK_Y(3));
    rule(197);
    G.text('Flags On:', 6, SK_Y(4) - 16, 'm');
    const fl = ['Rocks', 'Weeds', 'Wet'].filter((n, i) => SIM.flags[i]).join(', ');
    G.text(fl, 76, SK_Y(4) - 16, 'm'); G.text('Points marked: ' + SIM.points, 6, SK_Y(4) + 2, 's'); iconArrow(SK_Y(4));
    rule(238);
    // GPS status block
    G.text('3D GPS', 4, SK_Y(5) - 13, 's'); G.text(SIM.sigName(), 12, SK_Y(5) + 1, 's');
    G.rect(46, SK_Y(5) - 16, 8, 32); G.fill(48, SK_Y(5) - 14 + (SIM.signal * 7), 4, 28 - SIM.signal * 7, 1);
    G.fill(58, 240, 2, 38, 1);
    G.text('Recording', 66, SK_Y(5) - 17, 'b'); G.text('is:', 66, SK_Y(5) + 1, 'b'); boxed(SIM.rec ? 'ON' : 'OFF', ICON_X - 8, SK_Y(5) - 1, 'b', 'right');
    iconCycle(SK_Y(5));
    rule(279);
    G.text(fmt(SIM.speed) + ' mph', 6, 288, 'm'); G.text(fmt(SIM.area, 2) + ' ac', 120, 288, 'm', 1, 'center');
    G.text(SHELL.settings.clock ? '' : clockStr(), ICON_X - 6, 288, 's', 1, 'right');
  },
  soft(i) {
    if (i === 0) SHELL.go(RUN3);
    else if (i === 1) { SIM.points++; SND.tone(1800, 0.06); SND.tone(2400, 0.06, 'square', 0.07); SHELL.say('Point ' + SIM.points + ' marked'); }
    else if (i === 2) { SIM.steer = !SIM.steer; SND.tone(SIM.steer ? 1500 : 700, 0.12); SHELL.say(SIM.steer ? 'Auto Steer engaged' : 'Auto Steer off'); }
    else if (i === 3) SHELL.go(FIELDDOC_SETUP);
    else if (i === 4) SHELL.go(FLAGS_PAGE);
    else if (i === 5) { SIM.rec = !SIM.rec; SHELL.say(SIM.rec ? 'Recording ON' : 'Recording OFF', 1.2); }
  },
};
const RUN2 = {
  enter() { RUN_STATE.page = 1; },
  next: () => RUN3,
  draw() {
    header('RUN', 'PAGE 2', SHELL.settings.clock ? clockStr() : '');
    const wx = ['Sunny', 'Cloudy', 'Rain', 'Windy'][SIM.weather];
    G.text('Weather:', 6, SK_Y(0) - 16, 'm'); G.text(wx, ICON_X - 6, SK_Y(0) - 16, 'm', 1, 'right');
    G.text(SIM.windDir + '  ' + SIM.wind + ' mph', ICON_X - 6, SK_Y(0) + 1, 'm', 1, 'right'); iconArrow(SK_Y(0)); rule(SK_Y(0) + 19);
    // distance / area / reset
    const cy = SK_Y(1);
    G.text('Distance(ft)', 4, cy - 17, 's'); G.text(Math.round(SIM.dist), 34, cy + 2, 'm', 1, 'center');
    G.fill(78, cy - 19, 2, 39, 1);
    G.text('Area(ac)', 86, cy - 17, 's'); G.text(fmt(SIM.area), 120, cy + 2, 'm', 1, 'center');
    G.fill(150, cy - 19, 2, 39, 1);
    G.text('Reset', 158, cy - 15, 'm'); G.text('to 0', 158, cy + 1, 'm'); iconArrow(cy); rule(cy + 19);
    G.text('Implement Width:', 6, SK_Y(2) - 16, 'm'); G.text(SIM.width + ' (ft)', ICON_X - 6, SK_Y(2) + 1, 'm', 1, 'right'); iconArrow(SK_Y(2)); rule(SK_Y(2) + 19);
    const mons = MONITORS;
    for (let n = 0; n < 2; n++) {
      const m = mons[SIM.monitors[n]], y = SK_Y(3 + n);
      G.fillCircle(12, y - 10, 5, 1); G.text(String(n + 1), 10, y - 16, 's', 0);
      G.text(m.name, 22, y - 16, 'm'); G.text(m.val(), ICON_X - 6, y + 1, 'b', 1, 'right'); iconCycle(y); rule(y + 19);
    }
    G.text('Operator:', 6, SK_Y(5) - 16, 'm'); G.text(SIM.operator, ICON_X - 6, SK_Y(5) + 1, 'm', 1, 'right'); iconArrow(SK_Y(5)); rule(SK_Y(5) + 19);
    G.text('Hours ' + fmt(SIM.hours), 6, 288, 's'); G.text('Fuel ' + Math.round(SIM.fuel) + '%', ICON_X - 6, 288, 's', 1, 'right');
  },
  soft(i) {
    if (i === 0) { SIM.weather = (SIM.weather + 1) % 4; SIM.wind = rndi(0, 18); SIM.windDir = pick(['North', 'South', 'East', 'West', 'NW', 'SE']); }
    else if (i === 1) { SIM.dist = 0; SIM.area = 0; SIM.recTime = 0; SHELL.say('Counters reset'); }
    else if (i === 2) SHELL.number('Implement Width (ft)', SIM.width, 5, 120, 0, v => SIM.width = v);
    else if (i === 3 || i === 4) { const n = i - 3; SIM.monitors[n] = (SIM.monitors[n] + 1) % MONITORS.length; }
    else if (i === 5) { const ops = ['Operator 1', 'Operator 2', 'Operator 3', 'Day Hand']; SIM.operator = ops[(ops.indexOf(SIM.operator) + 1) % ops.length]; }
  },
};
const MONITORS = [
  { name: 'Ground Speed', val: () => fmt(SIM.speed) + ' mph' },
  { name: 'Productivity', val: () => fmt(SIM.speed * SIM.width / 8.25) + ' ac/h' },
  { name: 'Engine Hours', val: () => fmt(SIM.hours) },
  { name: 'Fuel Level', val: () => Math.round(SIM.fuel) + ' %' },
  { name: 'Satellites', val: () => String(SIM.sats) },
  { name: 'Undefined Setup', val: () => '' },
];
const RUN3 = { // full-page tracking view
  enter() { RUN_STATE.page = 2; },
  next: () => RUN1,
  draw() {
    header('RUN', 'PAGE 3', 'Tracking');
    // light bar
    const seg = 15, segw = 12, x0 = 120 - (seg * segw) / 2, lit = clamp(Math.round(SIM.err / (LIVE.gpsActive() ? LIVE.scale : 0.5)), -7, 7); // live GPS: SETUP > Receiver > A-B Line > Lightbar
    for (let s = 0; s < seg; s++) {
      const x = x0 + s * segw, d = s - 7, on = d === 0 || (lit !== 0 && Math.sign(d) === -Math.sign(lit) && Math.abs(d) <= Math.abs(lit));
      if (d === 0) G.fill(x + 1, 25, segw - 2, 10, 1); else if (on) G.fill(x + 2, 27, segw - 4, 6, 1); else G.rect(x + 2, 27, segw - 4, 6);
    }
    // perspective field: guidance lines converge to horizon, row marks scroll
    const hz = 50, by = 238, cx = 106 - clamp(SIM.err * 5, -30, 30);
    for (let k = -3; k <= 3; k++) {
      const bx = cx + k * 70, tx = 106 + k * 9;
      if (k === 0) { G.line(tx, hz, bx, by); G.line(tx + 1, hz, bx + 1, by); } else for (let y = hz; y < by; y += 3) { const t = (y - hz) / (by - hz); G.px(lerp(tx, bx, t), y); }
    }
    const scroll = (SIM.passFt / 12) % 1; // one ground mark every 12 ft, so it rolls by at a believable pace
    for (let r = 0; r < 9; r++) { // ground marks
      const t = Math.pow((r + scroll) / 9, 2), y = hz + t * (by - hz);
      G.hline(lerp(106 - 25, cx - 210, t), lerp(106 - 22, cx - 205, t) + 2 + t * 6, y);
      G.hline(lerp(106 + 22, cx + 205, t) - 2 - t * 6, lerp(106 + 25, cx + 210, t), y);
    }
    G.hline(0, 205, hz);
    // tractor
    G.sprite(SPRITES.tractorBig, 106 - SPRITES.tractorBig.w / 2, 182);
    G.fill(206, 22, 34, 218, 0); // keep the softkey column clear
    G.fill(0, 240, 206, 2, 1);
    G.textBg('Track No.', 4, 138, 's'); G.textBg(SIM.track + '-' + SIM.trackSide, 4, 150, 'b');
    G.textBg('Turn: ' + SIM.turn, 4, 225, 's');
    G.textBg('Error (ft)', 4, 92, 's'); G.textBg(fmt(Math.abs(SIM.err)) + (Math.abs(SIM.err) > 0.05 ? (SIM.err > 0 ? ' >' : ' <') : ''), 4, 104, 'b');
    if (LIVE.gpsActive()) { // real GPS: set the A-B line from here
      const ab = LIVE.ab, a = LIVE.pendingA;
      [[0, 'Set A', a || ab ? 'set' : ''], [1, 'Set B', ab ? 'set' : ''], [3, 'Clear', 'A-B']].forEach(([i, t1, t2]) => {
        G.fill(ICON_X - 50, SK_Y(i) - 17, 50, 36, 0); G.text(t1, ICON_X - 6, SK_Y(i) - 16, 'm', 1, 'right');
        if (t2) G.text(t2, ICON_X - 6, SK_Y(i) + 1, 's', 1, 'right'); ICONS[i === 3 ? 'back' : 'enter'](SK_Y(i));
      });
      if (!ab) { G.textBg(a ? 'Drive on,' : 'Press A to', 4, 168, 's'); G.textBg(a ? 'then B' : 'start a line', 4, 180, 's'); }
    }
    G.fill(ICON_X - 50, SK_Y(2) - 17, 50, 36, 0);
    G.text('Steer', ICON_X - 6, SK_Y(2) - 16, 'm', 1, 'right'); boxed(SIM.steer ? 'ON' : 'OFF', ICON_X - 6, SK_Y(2), 'm', 'right'); iconCycle(SK_Y(2));
    G.text('3D GPS', 4, 249, 's'); G.text(SIM.sigName(), 8, 262, 's');
    G.fill(44, 242, 2, 36, 1);
    G.text('Shift Track', 50, 246, 'm');
    [['1', '<'], ['2', '|'], ['3', '>']].forEach(([n, a], j) => { const x = 54 + j * 34; G.fill(x, 262, 28, 14, 1); G.text(n, x + 3, 262, 's', 0); G.text(a, x + 18, 262, 's', 0); });
    G.fill(158, 242, 2, 36, 1);
    G.text('Mark', 166, 246, 'm'); G.text('Point', 166, 262, 'm'); iconArrow(SK_Y(5));
    rule(279); G.text('Shift: ' + (SIM.shift > 0 ? '+' : '') + fmt(SIM.shift) + ' ft', 6, 288, 's');
    G.text('Back', ICON_X - 6, 288, 's', 1, 'right');
  },
  keyIn(k) {
    if (k === '1') { SIM.shift -= 0.5; SIM.err += 0.5; } else if (k === '3') { SIM.shift += 0.5; SIM.err -= 0.5; } else if (k === '2') SIM.shift = 0;
  },
  soft(i) {
    if (LIVE.gpsActive() && i === 0) LIVE.setA();
    else if (LIVE.gpsActive() && i === 1) LIVE.setB();
    else if (LIVE.gpsActive() && i === 3) LIVE.clearAB();
    else if (i === 2) { SIM.steer = !SIM.steer; SHELL.say(SIM.steer ? 'Auto Steer engaged' : 'Auto Steer off'); }
    else if (i === 5) { SIM.points++; SND.tone(1800, 0.06); SHELL.say('Point ' + SIM.points + ' marked'); }
    else if (i === 6) SHELL.go(RUN1);
  },
  back: () => RUN1,
};
const RUN_PAGES = [RUN1, RUN2, RUN3];
function clockStr() {
  const d = new Date(); let h = d.getHours(); const m = pad(d.getMinutes(), 2);
  if (!SHELL.settings.h24) { const ap = h >= 12 ? 'p' : 'a'; h = h % 12 || 12; return h + ':' + m + ap; }
  return pad(h, 2) + ':' + m;
}
const FLAGS_PAGE = new ListPage({
  left: 'RUN', right: 'FLAGS', back: () => RUN1,
  items: () => ['Rocks', 'Weeds', 'Wet Spot'].map((n, i) => ({ label: n, value: () => SIM.flags[i] ? 'ON' : 'OFF', boxed: true, icon: 'cycle', act: () => SIM.flags[i] = !SIM.flags[i] }))
    .concat([{ slot: 4, label: 'Clear Points (' + SIM.points + ')', icon: 'arrow', act: () => { SIM.points = 0; SHELL.say('Points cleared'); } }, backItem(() => RUN1)]),
});

// ---------- SETUP ----------
const SETUP1 = new ListPage({
  left: 'SETUP', right: 'PAGE 1', next: () => SETUP2, back: () => RUN_PAGES[RUN_STATE.page],
  items: [
    { label: 'Tracking', icon: 'arrow', act: () => SHELL.go(TRACK_SETUP) },
    { label: 'Field Doc', icon: 'arrow', act: () => SHELL.go(FIELDDOC_SETUP) },
    { label: 'Receiver', icon: 'arrow', act: () => SHELL.go(RECV_SETUP) },
    { label: 'KeyCard', icon: 'arrow', act: () => SHELL.go(KEYCARD) },
    { label: 'Perf Monitor', icon: 'arrow', act: () => SHELL.go(PERF_SETUP) },
    { label: 'System Settings', icon: 'arrow', act: () => SHELL.go(SYS_SETUP) },
    { label: 'More...', icon: 'arrow', act: () => SHELL.go(SETUP2) },
  ],
});
const SETUP2 = new ListPage({
  left: 'SETUP', right: 'PAGE 2', next: () => SETUP1, back: () => SETUP1,
  items: [
    { label: 'Arcade', icon: 'play', act: () => SHELL.go(GAMES_PAGE) },
    { label: 'Tools', icon: 'arrow', act: () => SHELL.go(TOOLS_PAGE) },
    { label: 'Wi-Fi', value: () => NET.wifiSummary(), icon: 'arrow', act: () => SHELL.go(WIFI_PAGE) },
    { label: 'Bluetooth', value: () => NET.btSummary(), icon: 'arrow', act: () => SHELL.go(BT_PAGE) },
    { label: 'Screen Test', icon: 'arrow', act: () => SHELL.go(SCREEN_TEST) },
    { label: 'Button Test', icon: 'arrow', act: () => SHELL.go(BUTTON_TEST) },
    { label: 'About', icon: 'arrow', act: () => SHELL.go(ABOUT) },
  ],
  enter() { if (NET.mode !== 'probe') NET.refresh(); },
});
const TRACK_SETUP = new ListPage({
  left: 'SETUP', right: 'TRACKING', back: () => SETUP1,
  items: [
    { label: 'Tracking Mode', value: () => ['Straight', 'Curves', 'Circles'][SIM.mode], icon: 'cycle', act: cycleOf(SIM, 'mode', [0, 1, 2]) },
    { label: 'Track Spacing (ft)', value: () => String(SIM.spacing), icon: 'arrow', act: () => SHELL.number('Track Spacing (ft)', SIM.spacing, 5, 200, 1, v => { SIM.spacing = v; STORE.set('sim.spacing', v); }) },
    { label: 'Track 0', value: () => 'Set A-B', icon: 'arrow', act: () => { SIM.track = 0; SHELL.say('Track 0 set (A-B)'); } },
    { label: 'Steer Sensitivity', value: () => String(SIM.sens), icon: 'arrow', act: () => SHELL.number('Steer Sensitivity', SIM.sens, 50, 200, 0, v => SIM.sens = v) },
    { label: 'Track Side', value: () => SIM.trackSide === 'w' ? 'West' : 'East', icon: 'cycle', act: () => SIM.trackSide = SIM.trackSide === 'w' ? 'e' : 'w' },
    { label: 'Clear Track Shift', icon: 'arrow', act: () => { SIM.shift = 0; SHELL.say('Shift cleared'); } },
    backItem(() => SETUP1),
  ],
});
function backToFrom() { return this._from && this._from !== this && this._from !== FAULT ? this._from : SETUP1; }
const FIELDDOC_SETUP = new ListPage({
  left: 'SETUP', right: 'FIELD DOC', back: backToFrom,
  items: [
    { label: 'Client', value: () => CLIENTS[SIM.client], icon: 'cycle', act: cycleOf(SIM, 'client', CLIENTS) },
    { label: 'Farm', value: () => FARMS[SIM.farm], icon: 'cycle', act: cycleOf(SIM, 'farm', FARMS) },
    { label: 'Field', value: () => FIELDS[SIM.field], icon: 'cycle', act: cycleOf(SIM, 'field', FIELDS) },
    { label: 'Operation', value: () => OPS[SIM.op], icon: 'cycle', act: cycleOf(SIM, 'op', OPS) },
    { label: 'Crop', value: () => CROPS[SIM.crop], icon: 'cycle', act: cycleOf(SIM, 'crop', CROPS) },
    { label: 'Reset Totals', icon: 'arrow', act: () => { SIM.dist = SIM.area = SIM.recTime = 0; SHELL.say('Totals reset'); } },
    { slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(FIELDDOC_SETUP.back()) },
  ],
});
const RECV_SETUP = new ListPage({
  left: 'SETUP', right: 'RECEIVER', back: () => SETUP1,
  items: [
    { label: 'GPS', value: () => LIVE.use ? 'USB' : 'Simulator', boxed: true, icon: 'cycle', act: () => LIVE.setUse(!LIVE.use) },
    { label: 'Status', two: true, value: () => LIVE.use ? LIVE.status() : 'Simulator on', icon: 'arrow', act: () => SHELL.go(INFO_RECV) },
    { label: 'A-B Line', value: () => LIVE.ab ? 'Set' : LIVE.pendingA ? 'A only' : 'None', icon: 'arrow', act: () => SHELL.go(AB_SETUP) },
    { label: 'Sim Signal', value: () => ['RTK', 'SF2', 'SF1', 'WAAS'][SIM.signal], icon: 'cycle', act: cycleOf(SIM, 'signal', [0, 1, 2, 3]) },
    { label: 'Height (in)', value: () => String(SIM.recvHt), icon: 'arrow', act: () => SHELL.number('Receiver Height (in)', SIM.recvHt, 40, 200, 0, v => SIM.recvHt = v) },
    { label: 'Home Location', value: () => HOME.name, icon: 'arrow', act: () => HOME.ask() },
    backItem(() => SETUP1),
  ].map((x, i) => x.slot === undefined ? { ...x, slot: i } : x),
});
const AB_SETUP = new ListPage({ // the GPS lightbar's line and settings (also on RUN page 3)
  left: 'RECEIVER', right: 'A-B LINE', back: () => RECV_SETUP,
  items: [
    { label: 'Set A here', value: () => LIVE.pendingA || LIVE.ab ? 'set' : '', icon: 'enter', act: () => LIVE.gpsActive() ? LIVE.setA() : SHELL.say('Plug in the USB GPS first') },
    { label: 'Set B here', value: () => LIVE.ab ? 'set' : '', icon: 'enter', act: () => LIVE.gpsActive() ? LIVE.setB() : SHELL.say('Plug in the USB GPS first') },
    { label: 'Clear A-B Line', icon: 'back', act: () => LIVE.clearAB() },
    { label: 'Swath (ft)', value: () => String(SIM.spacing), icon: 'arrow', act: () => SHELL.number('Track Spacing (ft)', SIM.spacing, 5, 200, 1, v => { SIM.spacing = v; STORE.set('sim.spacing', v); }) },
    { label: 'Lightbar', value: () => LIVE.scale + ' ft/light', icon: 'cycle', act: () => LIVE.cycleScale() },
    { label: 'Terrain Comp.', value: () => SIM.tcm ? 'ON' : 'OFF', boxed: true, icon: 'cycle', act: () => SIM.tcm = !SIM.tcm },
    backItem(() => RECV_SETUP),
  ].map((x, i) => x.slot === undefined ? { ...x, slot: i } : x),
});
const PERF_SETUP = new ListPage({
  left: 'SETUP', right: 'PERF MON', back: () => SETUP1,
  items: [
    { label: 'Speed Source', value: () => ['GPS', 'Radar', 'Wheel'][SIM.speedSrc], icon: 'cycle', act: cycleOf(SIM, 'speedSrc', [0, 1, 2]) },
    { label: 'Implement Width', value: () => SIM.width + ' ft', icon: 'arrow', act: () => SHELL.number('Implement Width (ft)', SIM.width, 5, 120, 0, v => SIM.width = v) },
    { label: 'Target Speed', value: () => fmt(SIM.speed) + ' mph', icon: 'arrow', act: () => SHELL.number('Ground Speed (mph)', SIM.speed, 0.5, 20, 1, v => { SIM.speed = v; STORE.set('sim.speed', v); }) },
    { label: 'Area Counter', value: () => fmt(SIM.area, 2) + ' ac', icon: 'arrow', act: () => { SIM.area = 0; SHELL.say('Area reset'); } },
    backItem(() => SETUP1),
  ].map((x, i) => x.slot === undefined ? { ...x, slot: i } : x),
});
const KEYCARD = new ListPage({
  left: 'SETUP', right: 'KEYCARD', back: backToFrom, noRules: true,
  items: [{ slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(KEYCARD.back()) }],
  extra() {
    const acts = [['Parallel Tracking', 1], ['Auto Steer', 1], ['Field Doc Basic', 1], ['Harvest Doc', 1], ['Swath Control', 0], ['Map Prescription', 0], ['Arcade', 1]];
    G.text('Activations on Data Card:', 6, 28, 'm');
    acts.forEach(([n, on], i) => {
      const y = 50 + i * 22; G.rect(8, y, 13, 13);
      if (on) { G.line(10, y + 6, 13, y + 10); G.line(13, y + 10, 19, y + 2); G.line(10, y + 7, 13, y + 11); G.line(13, y + 11, 19, y + 3); }
      G.text(n, 28, y, 'm'); G.text(on ? 'Active' : 'Not active', ICON_X - 6, y + 2, 's', 1, 'right');
    });
    G.text('Card Serial  PCGS0' + '42117', 6, 214, 's');
  },
});
const SYS_SETUP = new ListPage({
  left: 'SETUP', right: 'SYSTEM', back: () => SETUP1,
  items: () => {
    const s = SHELL.settings, save = () => { SHELL.applySettings(); SHELL.saveSettings(); };
    return [
      { label: 'Backlight', value: () => (s.backlight + 1) + ' of 4', icon: 'cycle', act: () => { s.backlight = (s.backlight + 1) % 4; save(); } },
      { label: 'LCD Ghosting', value: () => s.ghost ? 'ON' : 'OFF', boxed: true, icon: 'cycle', act: () => { s.ghost = !s.ghost; save(); } },
      { label: 'LCD Color', value: () => LCD.THEMES[s.theme || 0].name, icon: 'cycle', act: () => { s.theme = ((s.theme || 0) + 1) % LCD.THEMES.length; save(); } },
      { label: 'Key Beep', value: () => s.beep ? 'ON' : 'OFF', boxed: true, icon: 'cycle', act: () => { s.beep = !s.beep; save(); } },
      { label: 'Speaker Volume', value: () => s.vol ? String(s.vol) : 'Mute', icon: 'cycle', act: () => { s.vol = (s.vol + 1) % 6; save(); SND.ensure(); SND.tone(1000, 0.1); } },
      { label: 'Clock', value: () => !s.clock ? 'OFF' : s.h24 ? '24 hr' : '12 hr', icon: 'cycle', act: () => { if (!s.clock) { s.clock = true; s.h24 = false; } else if (!s.h24) s.h24 = true; else s.clock = false; save(); } },
      backItem(() => SETUP1),
    ];
  },
});

// ---------- INFO ----------
const infoDetail = (right, rows) => new ListPage({
  left: 'INFO', right, back: () => INFO_PAGES[0], noRules: true, items: [backItem(() => INFO_PAGES[0])],
  extra() { rows().forEach(([k, v], i) => { const y = 30 + i * 21; G.text(k, 6, y, 'm'); G.text(v, ICON_X - 4, y, 'b', 1, 'right'); G.hline(6, ICON_X - 4, y + 17); for (let x = 6; x < ICON_X - 4; x += 2) G.px(x, y + 17, 0); }); },
});
const INFO_TRACK = infoDetail('TRACKING', () => [['Mode', ['Straight', 'Curves', 'Circles'][SIM.mode]], ['Track', SIM.track + '-' + SIM.trackSide], ['Spacing', SIM.spacing + ' ft'], ['Error', fmt(SIM.err, 2) + ' ft'], ['Auto Steer', SIM.steer ? 'Engaged' : 'Off'], ['Shift', fmt(SIM.shift) + ' ft'], ['Pass Length', Math.round(SIM.passFt) + ' ft'], ['Sensitivity', String(SIM.sens)]]);
const INFO_DOC = infoDetail('FIELD DOC', () => [['Client', CLIENTS[SIM.client]], ['Farm', FARMS[SIM.farm]], ['Field', FIELDS[SIM.field]], ['Operation', OPS[SIM.op]], ['Crop', CROPS[SIM.crop]], ['Area', fmt(SIM.area, 2) + ' ac'], ['Distance', Math.round(SIM.dist) + ' ft'], ['Time', fmtTime(SIM.recTime)], ['Points', String(SIM.points)]]);
const INFO_RECV = infoDetail('RECEIVER', () => LIVE.gpsActive() ? LIVE.recvRows() : [['Signal', SIM.sigName()], ['Position', '3D Fix'], ['Satellites', String(SIM.sats)], ['PDOP', fmt(SIM.pdop)], ['Latitude', fmt(SIM.lat, 5) + ' N'], ['Longitude', fmt(-SIM.lon, 5) + ' W'], ['Altitude', SIM.alt + ' ft'], ['Heading', ['N', 'S'][SIM.track % 2]], ['Corr. Age', (1 + Math.round(Math.abs(Math.sin(SIM.t)) * 2)) + ' s']]);
const INFO_PERF = infoDetail('PERF MON', () => [['Ground Speed', fmt(SIM.speed) + ' mph'], ['Source', ['GPS', 'Radar', 'Wheel'][SIM.speedSrc]], ['Width', SIM.width + ' ft'], ['Productivity', fmt(SIM.speed * SIM.width / 8.25) + ' ac/h'], ['Engine Hours', fmt(SIM.hours)], ['Fuel', Math.round(SIM.fuel) + ' %']]);
const INFO_DISP = infoDetail('DISPLAY', () => [['Software', 'Brown Box OS 1.1'], ['Screen', '240 x 320 mono'], ['Frame rate', Math.round(MAIN.fps) + ' fps'], ['Uptime', fmtTime(SHELL.t)], ['Backlight', (SHELL.settings.backlight + 1) + ' of 4'], ['Keys pressed', String(MAIN.keyCount)], ['Weevil Wars hi', String(STORE.get('hi.weevil', 0))], ['Duster hi', String(STORE.get('hi.duster', 0))]].concat(LIVE.powerRows()));
const INFO1 = new ListPage({
  left: 'INFO', footer: true, back: () => RUN_PAGES[RUN_STATE.page],
  items: [
    { label: 'Tracking', icon: 'arrow', act: () => SHELL.go(INFO_TRACK) },
    { label: 'Field Doc', icon: 'arrow', act: () => SHELL.go(INFO_DOC) },
    { label: 'Receiver', icon: 'arrow', act: () => SHELL.go(INFO_RECV) },
    { label: 'KeyCard', icon: 'arrow', act: () => SHELL.go(KEYCARD) },
    { label: 'Perf Monitor', icon: 'arrow', act: () => SHELL.go(INFO_PERF) },
    { label: 'Display', icon: 'arrow', act: () => SHELL.go(INFO_DISP) },
  ],
});
const INFO_PAGES = [INFO1];
const SETUP_PAGES = [SETUP1, SETUP2];
function fmtTime(s) { s = Math.floor(s); return Math.floor(s / 3600) + ':' + pad(Math.floor(s / 60) % 60, 2) + ':' + pad(s % 60, 2); }

// ---------- utility pages ----------
const SCREEN_TEST = {
  n: 0, names: ['All pixels on', 'All pixels off', 'Checkerboard', '8 px grid', 'Dither ramp', 'Border + text'],
  back: () => SETUP2,
  draw() {
    const n = this.n; G.clear(0);
    if (n === 0) G.clear(1);
    else if (n === 2) G.pat(0, 0, W, H, 'checker');
    else if (n === 3) { for (let x = 0; x < W; x += 8) G.vline(x, 0, H - 1); for (let y = 0; y < H; y += 8) G.hline(0, W - 1, y); G.vline(W - 1, 0, H - 1); G.hline(0, W - 1, H - 1); }
    else if (n === 4) { ['sparse', 'light', 'checker', 'dense'].forEach((p, i) => G.pat(0, i * 80, W, 80, p)); }
    else if (n === 5) { G.rect(0, 0, W, H); G.rect(2, 2, W - 4, H - 4); G.text('ABCDEFGHIJKLM', 8, 10, 'l'); G.text('nopqrstuvwxyz 0123', 8, 36, 'm'); G.text('The quick brown fox jumps', 8, 56, 's'); G.text('over the lazy dog. 1234567890', 8, 70, 's'); G.text('BOLD Text 13px', 8, 90, 'b'); }
    G.fill(0, 296, W, 24, 0); G.hline(0, W - 1, 296); G.text((n + 1) + '/6  ' + this.names[n], 4, 301, 'm'); G.text('A: next  CLR: back', W - 4, 303, 's', 1, 'right');
  },
  soft(i) { if (i === 0) this.n = (this.n + 1) % 6; else if (i === 6) SHELL.go(SETUP2); },
  keyIn(k) { if (k === 'PAGE') this.n = (this.n + 1) % 6; },
  next() { this.n = (this.n + 1) % 6; return this; },
};
const BUTTON_TEST = {
  last: '-', count: 0, back: () => SETUP2,
  enter() { this.exitArm = 0; },
  draw() {
    header('SETUP', 'BUTTONS');
    G.text('Press any key. Every key', 6, 26, 's'); G.text('lights up here when it works.', 6, 38, 's');
    G.text('Hold CLR 2 sec to exit.', 6, 50, 's');
    // softkeys column
    SOFT.forEach((k, i) => { const y = 68 + i * 26, on = IN.held.has(k); on ? G.fill(176, y, 30, 22, 1) : G.rect(176, y, 30, 22); G.text(k, 191, y + 4, 'b', on ? 0 : 1, 'center'); });
    const on = IN.held.has('BRT'); on ? G.fill(212, 68, 24, 22, 1) : G.rect(212, 68, 24, 22); G.text('*', 224, 72, 'b', on ? 0 : 1, 'center');
    const pad = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['DOT', '0', 'CLR']];
    pad.forEach((row, r) => row.forEach((k, c) => { const x = 8 + c * 40, y = 68 + r * 32, on = IN.held.has(k); on ? G.fill(x, y, 34, 26, 1) : G.rect(x, y, 34, 26); G.text(k === 'DOT' ? '.' : k, x + 17, y + 6, 'b', on ? 0 : 1, 'center'); }));
    ['PAGE', 'SETUP', 'INFO', 'RUN'].forEach((k, i) => { const x = 8 + (i % 2) * 80, y = 204 + Math.floor(i / 2) * 30, on = IN.held.has(k); on ? G.fill(x, y, 74, 24, 1) : G.rect(x, y, 74, 24); G.text(k, x + 37, y + 5, 'b', on ? 0 : 1, 'center'); });
    rule(266); G.text('Last key: ' + this.last, 6, 274, 'b'); G.text('Presses: ' + this.count, 6, 292, 'm');
  },
  hook(k, down) { if (down) { this.last = k; this.count++; this.clrT = k === 'CLR' ? SHELL.t : this.clrT; } },
  update() { if (IN.held.has('CLR') && this.clrT && SHELL.t - this.clrT > 2) { this.clrT = 0; SHELL.go(SETUP2); } },
};
const ABOUT = new ListPage({
  left: 'SETUP', right: 'ABOUT', back: () => SETUP2, noRules: true, items: [{ slot: 5, label: '', icon: 'arrow', act: () => SHELL.go(BOOT) }, backItem(() => SETUP2)],
  extra() {
    G.text('BROWN BOX', 120, 34, 'l', 1, 'center');
    G.text('Display Software 1.0', 120, 60, 'm', 1, 'center');
    G.text('Designed by', 104, 82, 's', 1, 'center');
    G.text('Travis Senter', 104, 96, 'b', 1, 'center');
    G.text('and Jean "Claude"', 104, 114, 'b', 1, 'center');
    G.hline(30, 178, 136); G.hline(30, 178, 138);
    let y = wrapText('A tribute to the late-90s farm guidance display: Raspberry Pi inside, factory keypad outside.', 8, 146, 196, 's', 13);
    y = wrapText('240 x 320 monochrome dot matrix, CCFL-style backlight, slow-LCD ghosting.', 8, y + 6, 196, 's', 13);
    wrapText('Free and open source: github.com', 8, y + 6, 196, 's', 13);
    G.text('Restart Display', ICON_X - 6, SK_Y(5) - 8, 'm', 1, 'right');
  },
});

// ---------- arcade menu ----------
const ARCADE_GAMES = [
  { name: 'Weevil Wars', key: 'weevil', app: () => WEEVIL, icon: () => G.sprite(SPRITES.weevilA, 6, 0) },
  { name: 'Row Racer', key: 'racer', app: () => RACER, icon: () => { G.line(0, 11, 8, 0); G.line(20, 11, 12, 0); G.line(10, 11, 10, 7); G.line(10, 4, 10, 1); } },
  { name: 'Delta Duster', key: 'duster', app: () => DUSTER, icon: () => G.sprite(SPRITES.plane, 0, 0) },
  { name: 'Hwy 61', key: 'hwy61', app: () => HWY, icon: () => G.sprite(SPRITES.tractorRun, 4, 0) },
  { name: 'Bale Stacker', key: 'stacker', app: () => STACKER, icon: () => drawBale(6, -1, 1) },
  { name: 'Wagon Train', key: 'wagon', app: () => WAGON, icon: () => { G.rect(0, 3, 6, 6); G.fill(8, 3, 6, 6, 1); G.rect(16, 3, 6, 6); G.hline(6, 8, 6); G.hline(14, 16, 6); } },
  { name: 'Dig Safe', key: 'digsafe', app: () => DIGSAFE, icon: () => { G.rect(0, 0, 11, 11); G.rect(10, 0, 11, 11); G.text('2', 3, -1, 's'); G.sprite(SPRITES.flag, 13, 2); } },
];
// Arcade page 2 (PAGE flips between the two)
const ARCADE_GAMES2 = [
  { name: 'On The Line', key: 'online', app: () => ONLINE, icon: () => { for (let i = 0; i < 7; i++) i === 3 ? G.rect(i * 3, 2, 3, 7) : G.px(i * 3 + 1, 5); } },
  { name: 'Hail Cannon', key: 'hail', app: () => HAIL, icon: () => { G.rect(6, 6, 9, 5); G.line(10, 6, 15, 1); G.px(3, 1); G.px(18, 3); G.px(1, 4); } },
  { name: 'Solitaire', key: 'solitaire', app: () => SOLITAIRE, icon: () => { G.rect(2, 0, 9, 12); G.rect(9, 1, 9, 12); G.px(4, 2); G.px(11, 3); } },
  { name: 'Pipe Panic', key: 'pipe', app: () => PIPE, icon: () => { G.rect(0, 4, 12, 4); G.rect(10, 4, 4, 9); G.fill(1, 5, 6, 2, 1); } },
  { name: 'Boll Patrol', key: 'boll', app: () => BOLL, icon: () => G.sprite(SPRITES.weevilA, 6, 0) },
  { name: 'Drone Drop', key: 'drone', app: () => DRONE, icon: () => { G.fill(7, 4, 7, 3, 1); G.hline(0, 6, 2); G.hline(14, 20, 2); G.line(7, 5, 3, 2); G.line(13, 5, 17, 2); G.hline(6, 14, 10); } },
  { name: 'Bin Yard', key: 'binyard', app: () => BINYARD, icon: () => { G.rect(3, 1, 13, 8); G.line(3, 1, 15, 8); G.fillCircle(6, 10, 1, 1); G.fillCircle(13, 10, 1, 1); } },
];
// Arcade page 3
const ARCADE_GAMES3 = [
  { name: 'Bin Crawler', key: 'bincrawl', app: () => BCRAWL, icon: () => { G.line(0, 0, 6, 4); G.line(0, 12, 6, 8); G.vline(6, 4, 8); G.line(20, 0, 14, 4); G.line(20, 12, 14, 8); G.vline(14, 4, 8); G.hline(6, 14, 4); G.hline(6, 14, 8); } },
  { name: 'Back Forty', key: 'back40', app: () => BACK40, icon: () => { G.rect(0, 1, 9, 5); G.rect(11, 1, 9, 5); G.rect(0, 7, 20, 5); for (let x = 2; x < 9; x += 2) G.vline(x, 2, 4); } },
  { name: 'Sell Signal', key: 'sellsig', app: () => SELLSIG, icon: () => { G.line(0, 10, 5, 6); G.line(5, 6, 9, 8); G.line(9, 8, 15, 2); G.line(15, 2, 20, 4); G.hline(0, 20, 12); } },
  { name: 'Tractor Pull', key: 'pull', app: () => PULL, icon: () => { G.rect(0, 5, 7, 5); G.fillCircle(3, 9, 2, 1); G.rect(8, 6, 12, 4); G.line(7, 8, 8, 8); G.vline(14, 2, 6); } },
  { name: 'Stump Sweeper', key: 'sweeper', app: () => SWEEPER, icon: () => { G.rect(0, 0, 7, 7); G.rect(6, 0, 7, 7); G.rect(12, 0, 7, 7); G.hline(8, 10, 2); G.hline(8, 10, 3); G.hline(8, 10, 4); G.text('1', 1, -2, 's'); } },
  { name: 'Coyote Watch', key: 'coyote', app: () => COYOTE, icon: () => { G.circle(10, 6, 5); G.hline(3, 17, 6); G.vline(10, 0, 12); } },
  { name: 'Checkers', key: 'checkers', app: () => CHECKERS, icon: () => { G.rect(0, 0, 20, 12); for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) if ((x + y) % 2) for (let i = 0; i < 4; i++) G.hline(x * 4, x * 4 + 3, y * 4 + i); } },
];
// Arcade page 4
const ARCADE_GAMES4 = [
  { name: 'Snow Day', key: 'snowday', app: () => SNOWDAY, icon: () => { G.line(1, 11, 5, 1); G.line(5, 1, 9, 11); G.hline(1, 9, 11); G.circle(15, 2, 2); G.vline(15, 4, 8); G.line(15, 8, 13, 11); G.line(15, 8, 17, 11); G.line(12, 12, 20, 9); } },
  { name: 'Delta Trail', key: 'trail', app: () => DTRAIL, icon: () => { G.rect(2, 5, 15, 4); G.line(3, 5, 5, 1); G.hline(5, 14, 1); G.line(14, 1, 16, 5); G.circle(5, 10, 2); G.circle(14, 10, 2); } },
  { name: 'Rat Trap', key: 'rattrap', app: () => RATTRAP, icon: () => { G.rect(0, 0, 6, 6); G.rect(6, 0, 6, 6); G.rect(0, 6, 6, 6); G.circle(16, 8, 3); G.px(14, 4); G.px(18, 4); G.line(19, 9, 21, 12); } },
  { name: 'Bin Bombers', key: 'binbomb', app: () => BINBOMB, icon: () => { G.rect(0, 5, 6, 7); G.line(0, 5, 3, 2); G.line(3, 2, 5, 5); G.rect(14, 5, 6, 7); G.line(14, 5, 17, 2); G.line(17, 2, 19, 5); G.px(6, 2); G.px(8, 0); G.px(10, 0); G.px(12, 1); } },
  { name: 'Produce Stand', key: 'stand', app: () => STAND, icon: () => { G.hline(0, 20, 0); G.hline(0, 20, 3); for (let x = 0; x <= 20; x += 4) G.vline(x, 0, 3); G.rect(2, 7, 17, 3); G.vline(3, 10, 12); G.vline(17, 10, 12); G.circle(7, 6, 1); G.circle(12, 6, 1); } },
  { name: 'Pivot Pinball', key: 'pinball', app: () => PINBALL, icon: () => { G.circle(10, 4, 4); G.line(1, 8, 7, 11); G.line(19, 8, 13, 11); G.circle(3, 2, 1); G.circle(17, 2, 1); } },
  { name: 'Fence Line', key: 'fence', app: () => FENCE, icon: () => { G.hline(0, 9, 2); G.vline(9, 2, 9); G.hline(9, 14, 9); G.rect(13, 8, 3, 3); for (let x = 20; x > 8; x -= 2) G.px(x, 5); G.vline(9, 5, 5); } },
];
// Retired from the menu (code kept, still reachable with ?app=rocks): Rock Picker
const EXTRA_GAMES = [{ name: 'Rock Picker', key: 'rocks', app: () => ROCKS }];
const gamesPage = (list, n) => new ListPage({
  left: 'ARCADE', right: 'PAGE ' + n, back: () => SETUP2, next: () => n === 1 ? GAMES_PAGE2 : n === 2 ? GAMES_PAGE3 : n === 3 ? GAMES_PAGE4 : GAMES_PAGE,
  items: () => list.map((g, i) => ({ slot: i, label: g.name, two: true, value: () => g.key === 'binyard' ? STORE.get('hi.binyard', 0) + ' of ' + BY_LEVELS.length : 'HI ' + STORE.get('hi.' + g.key, 0), icon: 'play', act: () => SHELL.launch(g.app()) })),
  extra() {
    list.forEach((g, i) => {
      const y = SK_Y(i), ox = 122, oy = y - 13, op = G.px; // small icon drawn through an offset px()
      G.px = (x, yy, c) => op(x + ox, yy + oy, c);
      try { g.icon(); } finally { G.px = op; }
    });
    G.text('PAGE: more games', 120, 4, 's', 1, 'center');
  },
});
const GAMES_PAGE = gamesPage(ARCADE_GAMES, 1), GAMES_PAGE2 = gamesPage(ARCADE_GAMES2, 2), GAMES_PAGE3 = gamesPage(ARCADE_GAMES3, 3), GAMES_PAGE4 = gamesPage(ARCADE_GAMES4, 4);

// ---------- tools ----------
const TANK = { tank: 500, gpa: 10, rate: 32, unit: 0, acres: 80 };
const TANK_UNITS = [['oz', 128], ['pt', 8], ['qt', 4], ['gal', 1], ['lb', 0]]; // per gallon (dry lb has none)
const TANK_MIX = new ListPage({
  left: 'TOOLS', right: 'TANK MIX', back: () => TOOLS_PAGE, tool: true,
  items: () => [
    { label: 'Tank Size', value: () => TANK.tank + ' gal', icon: 'arrow', act: () => SHELL.number('Tank Size (gal)', TANK.tank, 10, 5000, 0, v => { TANK.tank = v; tankSave(); }) },
    { label: 'Spray Rate', value: () => fmt(TANK.gpa, TANK.gpa % 1 ? 1 : 0) + ' GPA', icon: 'arrow', act: () => SHELL.number('Spray Rate (gal/ac)', TANK.gpa, 0.5, 100, 1, v => { TANK.gpa = v; tankSave(); }) },
    { label: 'Product Rate', value: () => String(Math.round(TANK.rate * 100) / 100) + ' ' + TANK_UNITS[TANK.unit][0] + '/ac', icon: 'arrow', act: () => SHELL.number('Product per Acre (' + TANK_UNITS[TANK.unit][0] + ')', TANK.rate, 0.1, 999, 2, v => { TANK.rate = v; tankSave(); }) },
    { label: 'Product Unit', value: () => TANK_UNITS[TANK.unit][0], icon: 'cycle', act: () => { TANK.unit = (TANK.unit + 1) % TANK_UNITS.length; tankSave(); } },
    { label: 'Field Acres', value: () => fmt(TANK.acres, TANK.acres % 1 ? 1 : 0) + ' ac', icon: 'arrow', act: () => SHELL.number('Field Acres', TANK.acres, 1, 99999, 1, v => { TANK.acres = v; tankSave(); }) },
    { slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(TOOLS_PAGE) },
  ],
  noRules: false,
  extra() {
    const apt = TANK.tank / TANK.gpa, ppt = TANK.rate * apt, u = TANK_UNITS[TANK.unit][0], loads = TANK.acres / apt;
    const full = Math.floor(loads + 1e-9), part = loads - full, lastGal = part * TANK.tank;
    G.fill(0, 236, 206, 50, 0); G.rect(2, 237, 204, 48);
    G.text('Acres per tank', 8, 239, 'm'); G.text(fmt(apt, 1), 200, 239, 'b', 1, 'right');
    G.text(u + ' per tank', 8, 254, 'm'); G.text(fmt(ppt, ppt >= 100 ? 0 : 1) + (TANK_UNITS[TANK.unit][1] > 1 && ppt >= TANK_UNITS[TANK.unit][1] ? ' (' + fmt(ppt / TANK_UNITS[TANK.unit][1], 1) + ' gal)' : ''), 200, 254, 'b', 1, 'right');
    G.text('Loads', 8, 269, 'm'); G.text(full + ' full' + (part > 0.01 ? ' + ' + Math.round(lastGal) + ' gal' : ''), 200, 269, 'b', 1, 'right');
  },
});
function tankSave() { STORE.set('tank', TANK); }
Object.assign(TANK, STORE.get('tank', {}));
const TOOL_APPS = [
  { name: 'Calculator', key: 'calc', app: () => CALC },
  { name: 'Weather Radar', key: 'radar', app: () => RADAR },
  { name: 'Magic 8-Ball', key: 'eightball', app: () => EIGHTBALL },
  { name: 'Lava Lamp', key: 'lava', app: () => LAVA },
  { name: 'Fish Tank', key: 'fish', app: () => FISHTANK },
  { name: 'Sketch Box', key: 'sketch', app: () => SKETCH },
  { name: 'Barn Cat', key: 'cat', app: () => BARNCAT },
  { name: 'Snow Globe', key: 'globe', app: () => SNOWGLOBE },
  { name: 'Keypad Organ', key: 'organ', app: () => ORGAN },
  { name: 'Barnyard Sounds', key: 'sounds', app: () => SOUNDBOARD },
  { name: 'Crop Circles', key: 'life', app: () => LIFE },
  { name: 'Campfire', key: 'fire', app: () => CAMPFIRE },
  { name: 'Dice & Coin', key: 'dice', app: () => DICE },
  { name: 'Web Browser', key: 'web', app: () => WEB },
  { name: 'FarmDash', key: 'farmdash', app: () => FDASH },
  { name: 'Acre Meter', key: 'acres', app: () => ACRES },
  { name: 'Timers', key: 'timers', app: () => TIMERS },
  { name: 'Field Notes', key: 'notes', app: () => NOTES },
  { name: 'Flag It', key: 'flags', app: () => FLAGIT },
  { name: 'Cab Radio', key: 'radio', app: () => CABRADIO },
  { name: 'Almanac', key: 'almanac', app: () => ALMANAC },
];
const TOOLS_PAGE = new ListPage({
  left: 'TOOLS', right: 'PAGE 1', back: () => SETUP2, next: () => TOOLS_PAGE2,
  extra() { G.text('PAGE: more tools', 120, 4, 's', 1, 'center'); },
  items: () => [
    { label: 'FarmDash', icon: 'play', act: () => SHELL.launch(FDASH) },
    { label: 'Calculator', icon: 'arrow', act: () => SHELL.launch(CALC) },
    { label: 'Weather Radar', icon: 'arrow', act: () => SHELL.launch(RADAR) },
    { label: 'Tank Mix', icon: 'arrow', act: () => SHELL.go(TANK_MIX) },
    { label: 'Web Browser', icon: 'play', act: () => SHELL.launch(WEB) },
    { label: 'Toys', icon: 'arrow', act: () => SHELL.go(TOYS_PAGE) },
    backItem(() => SETUP2),
  ],
});
const TOYS_PAGE = new ListPage({
  left: 'TOOLS', right: 'TOYS', back: () => TOOLS_PAGE, next: () => TOYS_PAGE2,
  items: () => [
    { label: 'Magic 8-Ball', icon: 'play', act: () => SHELL.launch(EIGHTBALL) },
    { label: 'Lava Lamp', icon: 'play', act: () => SHELL.launch(LAVA) },
    { label: 'Fish Tank', icon: 'play', act: () => SHELL.launch(FISHTANK) },
    { label: 'Sketch Box', icon: 'play', act: () => SHELL.launch(SKETCH) },
    { label: 'Barn Cat', two: true, value: () => { const d = STORE.get('cat', null); return d ? d.name : 'adopt one'; }, icon: 'play', act: () => SHELL.launch(BARNCAT) },
    { label: 'More Toys', icon: 'arrow', act: () => SHELL.go(TOYS_PAGE2) },
    backItem(() => TOOLS_PAGE),
  ],
});

// ---------- fault screen (waits for RUN) ----------
const FAULT = {
  msg: '', back: () => RUN1,
  draw() {
    header('FAULT', '', ''); G.text('SOFTWARE FAULT', 120, 60, 'l', 1, 'center');
    wrapText(this.msg.slice(0, 120), 12, 100, 216, 's', 13);
    G.text('Press', 60, 200, 'm'); boxed('RUN', 104, 199, 'm'); G.text('to continue', 144, 200, 'm');
  },
};

// ---------- boot ----------
const BOOT = {
  boot: true, t: 0, lines: ['Checking memory ...... OK', 'Keypad ............... OK', 'Speaker .............. OK', 'Vehicle CAN .......... OK', 'Implement CAN ........ OK', 'Reading Data Card ...', 'Loading applications ...'],
  enter() { this.t = 0; SND.ensure(); },
  skip() { if (this.t > 0.3) SHELL.go(RUN1); },
  update(dt) { const p = this.t; this.t += dt; if (p < 0.25 && this.t >= 0.25) SND.tone(1200, 0.08); if (this.t > 5.2) { SND.seq([NOTE(72), NOTE(76), NOTE(79), NOTE(84)], 0.07); SHELL.go(RUN1); } },
  draw() {
    const t = this.t; G.clear(0);
    if (t < 0.25) { G.clear(1); return; }
    G.text('BROWN BOX', 120, 70, 'l', 1, 'center');
    G.hline(40, 200, 98); G.hline(40, 200, 100);
    G.text('Display Software 1.0', 120, 108, 'm', 1, 'center');
    const n = Math.min(this.lines.length, Math.floor((t - 0.6) / 0.55));
    for (let i = 0; i < n; i++) G.text(this.lines[i], 18, 150 + i * 14, 's');
    const prog = clamp((t - 0.6) / 4.4, 0, 1);
    G.rect(30, 268, 180, 14); G.fill(32, 270, Math.round(176 * prog), 10, 1);
    G.text('Press any key to skip', 120, 292, 's', 1, 'center');
  },
};

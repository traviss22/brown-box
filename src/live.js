// ===== LIVE: real battery and GPS from the Pi helper (pi/brownbox_live.py) =====
// With a USB GPS plugged in, the RUN pages show real speed, position and heading, and RUN page 3
// becomes a working lightbar: set an A-B line, and it guides you along it and every pass beside it.
// With no GPS (or on a PC), everything stays on the built-in simulation.
'use strict';
const LIVE = {
  power: { ok: false }, gps: { device: '' }, busy: false, lastPoll: -9, lastGood: -9, lowWarned: false, edgeT: 0, dir: 1, saved: null,
  ab: STORE.get('gps.ab', null), // { a: {lat, lon}, b: {lat, lon} } once set
  pendingA: null,
  use: STORE.get('gps.use', true),          // SETUP > Receiver > GPS: USB (on) or Simulator (off)
  scale: STORE.get('gps.scale', 1),         // lightbar feet per light
  gpsActive() { return this.use && !!this.gps.device; },
  setUse(on) { this.use = on; STORE.set('gps.use', on); SHELL.say(on ? 'Using the USB GPS' : 'Using the simulator'); },
  cycleScale() { const L = [0.5, 1, 2, 3], i = L.indexOf(this.scale); this.scale = L[(i + 1) % L.length]; STORE.set('gps.scale', this.scale); },
  status() { // one line for the Receiver menu
    if (NET.mode !== 'live') return 'No helper (PC)';
    const g = this.gps; if (!g.device) return 'None plugged in';
    if (!g.fix) return 'Searching, ' + (g.sats || 0) + ' sats';
    return this.quality(g.q)[0] + ', ' + g.sats + ' sats';
  },
  update() {
    if (NET.mode === 'probe') { if (!NET.probing) NET.probe(); return; } // off the Pi this settles on 'demo' at once, with no network call
    if (NET.mode === 'live' && SHELL.t - this.lastGood > 4 && (this.gps.device || this.power.ok)) { this.gps = { device: '' }; this.power = { ok: false }; } // helper stopped answering: drop stale data
    if (NET.mode !== 'live' || this.busy || SHELL.t - this.lastPoll < 1) return;
    this.lastPoll = SHELL.t; this.busy = true;
    NET.http('/api/live', null, 4000).then(r => {
      if (r && r.ok) { this.lastGood = SHELL.t; this.power = r.power || { ok: false }; this.gps = r.gps || { device: '' }; this.warn(); }
    }).catch(() => { }).finally(() => { this.busy = false; });
  },
  warn() {
    const p = this.power; if (!p.ok) return;
    if (p.shutdown_in > 0) SHELL.say('Battery flat: off in ' + p.shutdown_in + ' s', 1.2);
    else if (p.low && !this.lowWarned) { this.lowWarned = true; SHELL.say('Battery low: ' + p.pct + '%', 2.5); SND.tone(500, 0.2); }
    if (p.charging || p.pct > 25) this.lowWarned = false;
  },
  // ---- battery icon, drawn by header() beside the left label ----
  badge(left) {
    const p = this.power; if (!p.ok) return;
    const x = (left ? G.measure(left, 'b') + 6 : 0) + 5, y = 6;
    if (p.low && !p.charging && (SHELL.t * 2 | 0) % 2) return; // blink when low
    G.rect(x, y, 16, 9); G.fill(x + 16, y + 2, 2, 5, 1);
    const f = p.charging ? Math.round(12 * ((SHELL.t * 1.5) % 1)) : Math.round(12 * p.pct / 100);
    G.fill(x + 2, y + 2, Math.max(0, f), 5, 1);
    if (p.charging) { G.fill(x + 7, y - 1, 2, 3, 0); G.fill(x + 6, y + 7, 2, 3, 0); }
  },
  // ---- GPS drives the machine model ----
  quality(q) { return { 4: ['RTK', 0], 5: ['FLOAT', 1], 2: ['WAAS', 2], 1: ['GPS', 3], 6: ['DR', 3] }[q] || ['NO FIX', 3]; },
  local(p, o) { // metres east/north of o
    const f = o.lat * Math.PI / 180;
    const mLat = 111132.95 - 559.82 * Math.cos(2 * f), mLon = 111412.84 * Math.cos(f) - 93.5 * Math.cos(3 * f);
    return [(p.lon - o.lon) * mLon, (p.lat - o.lat) * mLat];
  },
  drive(sim, dt) {
    const g = this.gps;
    sim.t += dt;
    if (!g.fix) { sim.speed = 0; sim.sats = g.sats || 0; sim.err = 0; return; }
    sim.speed = g.speed_mph; sim.lat = g.lat; sim.lon = g.lon; sim.alt = g.alt_ft; sim.sats = g.sats;
    sim.pdop = g.hdop; sim.heading = g.course; sim.signal = this.quality(g.q)[1];
    const fps = sim.speed * 1.4667;
    sim.passFt += fps * dt;
    if (sim.rec) { sim.dist += fps * dt; sim.area += fps * dt * sim.width / 43560; sim.recTime += dt; }
    if (!this.ab) { sim.err = 0; sim.track = ''; sim.trackSide = '-'; return; }
    // cross-track distance from the A-B line, snapped to the nearest parallel pass
    const A = this.ab.a, [bx, by] = this.local(this.ab.b, A), len = Math.hypot(bx, by) || 1, ux = bx / len, uy = by / len;
    const [px, py] = this.local(g, A);
    const rightFt = -(ux * py - uy * px) * 3.28084;           // + = right of the line looking from A to B
    const sp = Math.max(1, sim.spacing || sim.width || 30);
    // which way we're driving along the line; only trusted when moving, so slowing at a pass end doesn't flip it
    if (sim.speed > 1.5) { const hx = Math.sin(g.course * Math.PI / 180), hy = Math.cos(g.course * Math.PI / 180); this.dir = hx * ux + hy * uy < 0 ? -1 : 1; }
    const shiftAB = sim.shift * this.dir;                      // Shift Track is in the driver's left/right
    const n = Math.round((rightFt - shiftAB) / sp);
    const err = (rightFt - shiftAB - n * sp) * this.dir;       // + = driver is right of the pass
    sim.err = clamp(err, -sp / 2, sp / 2);
    sim.track = Math.abs(n); sim.trackSide = n === 0 ? 'c' : n > 0 ? 'r' : 'l';
    // a soft beep when you're past the end of the lightbar
    this.edgeT -= dt;
    if (Math.abs(sim.err) > 7 * this.scale && sim.speed > 1 && this.edgeT <= 0) { this.edgeT = 2; SND.tone(900, 0.08); }
  },
  setA() {
    if (!this.gps.fix) { SHELL.say('No GPS fix yet'); return; }
    this.pendingA = { lat: this.gps.lat, lon: this.gps.lon };
    SND.tone(1500, 0.08); SHELL.say('A set. Drive on, then B', 2);
  },
  setB() {
    if (!this.gps.fix) { SHELL.say('No GPS fix yet'); return; }
    if (!this.pendingA) { SHELL.say('Set A first'); return; }
    const b = { lat: this.gps.lat, lon: this.gps.lon }, [dx, dy] = this.local(b, this.pendingA);
    if (Math.hypot(dx, dy) < 30) { SHELL.say('Drive at least 100 ft from A'); return; }
    this.ab = { a: this.pendingA, b }; this.pendingA = null; STORE.set('gps.ab', this.ab);
    SIM.shift = 0; SND.seq([NOTE(76), NOTE(83)], 0.08); SHELL.say('A-B line set', 1.5);
  },
  clearAB() { this.ab = null; this.pendingA = null; STORE.set('gps.ab', null); SHELL.say('A-B line cleared'); },
  compass(deg) { return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((deg % 360) + 360) % 360 / 45) % 8]; },
  recvRows() {
    const g = this.gps, [sig] = this.quality(g.q);
    const ll = (v, pos, neg) => g.fix ? fmt(Math.abs(v), 5) + ' ' + (v >= 0 ? pos : neg) : '--';
    return [['Signal', sig], ['Position', g.fix ? '3D Fix' : 'Searching'], ['Satellites', String(g.sats || 0)], ['HDOP', fmt(g.hdop || 0)],
      ['Latitude', ll(g.lat, 'N', 'S')], ['Longitude', ll(g.lon, 'E', 'W')], ['Altitude', g.fix ? g.alt_ft + ' ft' : '--'],
      ['Heading', g.fix ? Math.round(g.course) + ' ' + this.compass(g.course) : '--'], ['Speed', fmt(g.speed_mph || 0) + ' mph'],
      ['A-B Line', this.ab ? 'Set' : this.pendingA ? 'A only' : 'None'], ['Receiver', 'USB ' + g.device.replace('/dev/', '')]];
  },
  powerRows() {
    const p = this.power; if (!p.ok) return [];
    return [['Battery', p.pct + ' %' + (p.charging ? ' chg' : '')], ['Pack', fmt(p.v, 2) + ' V  ' + fmt(Math.abs(p.amps), 2) + ' A']];
  },
};
// The simulation stays in charge until a GPS shows up.
(() => {
  const simUpdate = SIM.update, simSig = SIM.sigName;
  const KEEP = ['speed', 'signal', 'track', 'trackSide', 'lat', 'lon', 'alt', 'sats', 'pdop', 'err', 'errV', 'passFt'];
  SIM.update = function (dt) {
    LIVE.update();
    const on = LIVE.gpsActive();
    if (on && !LIVE.saved) LIVE.saved = Object.fromEntries(KEEP.map(k => [k, this[k]]));   // GPS plugged in: park the simulation
    if (!on && LIVE.saved) { Object.assign(this, LIVE.saved); LIVE.saved = null; }      // unplugged: pick the simulation back up
    if (on) LIVE.drive(this, dt); else simUpdate.call(this, dt);
  };
  SIM.sigName = function () { return LIVE.gpsActive() ? LIVE.quality(LIVE.gps.fix ? LIVE.gps.q : 0)[0] : simSig.call(this); };
})();

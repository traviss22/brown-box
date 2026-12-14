// ===== TOOLS PAGE 3: Seed Rate, Yield Check, Shrink & Drying, Delta T, Heat Units, Flag It, Service Due =====
// Delta T and Heat Units pull live weather for HOME (lat/lon) straight from Open-Meteo: free, no key.
'use strict';
const t3save = (k, o) => STORE.set(k, o);
const t3box = (y0, rows) => { // the results box at the bottom of a tool page
  const h = rows.length * 15 + 6; G.fill(0, y0, 206, h + 2, 0); G.rect(2, y0 + 1, 204, h);
  rows.forEach(([a, b], i) => { G.text(a, 8, y0 + 4 + i * 15, 'm'); G.text(b, 200, y0 + 4 + i * 15, 'b', 1, 'right'); });
};
const T3_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function t3fetch(url, ms = 15000) { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(url, { signal: c.signal }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).finally(() => clearTimeout(t)); }

// ---------------------------------------------------------------- SEED RATE
const SEED_CROPS = [
  { n: 'Soybeans', pop: 140000, per: 2800, unit: 'lb', bag: 140000, bagName: 'units' },
  { n: 'Corn', pop: 34000, per: 0, unit: 'bag', bag: 80000, bagName: 'bags' },
  { n: 'Cotton', pop: 38000, per: 0, unit: 'bag', bag: 250000, bagName: 'bags' },
  { n: 'Rice (hybrid)', pop: 600000, per: 18000, unit: 'lb', bag: 900000, bagName: 'bags' },
];
const SEED = Object.assign({ crop: 0, row: 30, pop: 140000, acres: 80 }, STORE.get('seed', {}));
const SEED_RATE = new ListPage({
  left: 'TOOLS', right: 'SEED RATE', back: () => TOOLS_PAGE3, tool: true,
  items: () => [
    { label: 'Crop', value: () => SEED_CROPS[SEED.crop].n, icon: 'cycle', act: () => { SEED.crop = (SEED.crop + 1) % SEED_CROPS.length; SEED.pop = SEED_CROPS[SEED.crop].pop; t3save('seed', SEED); } },
    { label: 'Row Spacing', value: () => SEED.row + ' in', icon: 'arrow', act: () => SHELL.number('Row Spacing (in)', SEED.row, 5, 60, 1, v => { SEED.row = v; t3save('seed', SEED); }) },
    { label: 'Population', value: () => Math.round(SEED.pop).toLocaleString(), icon: 'arrow', act: () => SHELL.number('Seeds per Acre', SEED.pop, 1000, 2000000, 0, v => { SEED.pop = v; t3save('seed', SEED); }) },
    { label: 'Field Acres', value: () => fmt(SEED.acres, SEED.acres % 1 ? 1 : 0), icon: 'arrow', act: () => SHELL.number('Field Acres', SEED.acres, 1, 99999, 1, v => { SEED.acres = v; t3save('seed', SEED); }) },
    { slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(TOOLS_PAGE3) },
  ],
  extra() {
    const c = SEED_CROPS[SEED.crop], rowFt = 43560 * 12 / SEED.row, perFt = SEED.pop / rowFt, need = SEED.pop * SEED.acres;
    t3box(214, [['Seeds per foot', fmt(perFt, perFt < 10 ? 1 : 0)], ['Inches apart', fmt(12 / perFt, 1)], ['1/1000 ac row', fmt(rowFt / 1000, 1) + ' ft'],
      [c.per ? 'Seed per acre' : 'For the field', c.per ? fmt(SEED.pop / c.per, 0) + ' lb' : fmt(need / c.bag, 1) + ' ' + c.bagName]]);
  },
});

// ---------------------------------------------------------------- YIELD CHECK
// The quick in-field estimates extension uses. Always a ballpark: weigh what you cut.
const YC = Object.assign({ crop: 0, row: 30, ears: 32, krows: 16, kern: 34, plants: 8, pods: 35, beans: 2.5, sdlb: 2800, bolls: 30, panic: 45, grains: 90 }, STORE.get('yieldchk', {}));
const YC_CROPS = ['Corn', 'Soybeans', 'Cotton', 'Rice'];
const ycNum = (label, key, min, max, dec) => ({ label, value: () => fmt(YC[key], dec), icon: 'arrow', act: () => SHELL.number(label, YC[key], min, max, dec, v => { YC[key] = v; t3save('yieldchk', YC); }) });
const YIELD_CHECK = new ListPage({
  left: 'TOOLS', right: 'YIELD', back: () => TOOLS_PAGE3, tool: true,
  items: () => [
    { label: 'Crop', value: () => YC_CROPS[YC.crop], icon: 'cycle', act: () => { YC.crop = (YC.crop + 1) % 4; t3save('yieldchk', YC); } },
    ...[
      [ycNum('Ears in 1/1000 ac', 'ears', 1, 80, 0), ycNum('Kernel rows', 'krows', 8, 24, 0), ycNum('Kernels per row', 'kern', 5, 60, 0), ycNum('Row spacing (in)', 'row', 5, 60, 0)],
      [ycNum('Plants per foot', 'plants', 0.5, 30, 1), ycNum('Pods per plant', 'pods', 1, 150, 0), ycNum('Seeds per lb', 'sdlb', 1500, 4500, 0), ycNum('Row spacing (in)', 'row', 5, 60, 0)],
      [ycNum('Bolls per foot', 'bolls', 1, 120, 0), ycNum('Row spacing (in)', 'row', 5, 60, 0)],
      [ycNum('Panicles per sq ft', 'panic', 5, 120, 0), ycNum('Grains per panicle', 'grains', 20, 250, 0)],
    ][YC.crop],
    { slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(TOOLS_PAGE3) },
  ].map((x, i) => x.slot === undefined ? { ...x, slot: i } : x),
  extra() {
    const rowFt = 43560 * 12 / YC.row;
    let rows;
    if (YC.crop === 0) { const bu = YC.ears * YC.krows * YC.kern / 90; rows = [['Estimate', fmt(bu, 0) + ' bu/ac'], ['Factor', '90 (normal kernels)']]; }
    else if (YC.crop === 1) { const seeds = YC.plants * rowFt * YC.pods * YC.beans, bu = seeds / YC.sdlb / 60; rows = [['Estimate', fmt(bu, 0) + ' bu/ac'], ['Plants per acre', Math.round(YC.plants * rowFt).toLocaleString()]]; }
    else if (YC.crop === 2) { const lb = YC.bolls * rowFt * 1.6 / 453.6; rows = [['Estimate', fmt(lb, 0) + ' lb lint/ac'], ['Bales per acre', fmt(lb / 480, 2)]]; }
    else { const lb = YC.panic * YC.grains * 0.022 * 43560 / 453.6 * 0.85; rows = [['Estimate', fmt(lb / 45, 0) + ' bu/ac'], ['Pounds', fmt(lb, 0) + ' lb/ac']]; }
    t3box(236, rows);
  },
});

// ---------------------------------------------------------------- SHRINK & DRYING
const SHRINK_CROPS = [['Corn', 15.5, 56], ['Soybeans', 13, 60], ['Rice', 12.5, 45], ['Wheat', 13.5, 60], ['Grain sorghum', 14, 56]];
const SHR = Object.assign({ crop: 0, bu: 1000, mst: 21, rate: 4, hand: 0.5 }, STORE.get('shrink', {}));
const SHRINK = new ListPage({
  left: 'TOOLS', right: 'SHRINK', back: () => TOOLS_PAGE3, tool: true,
  items: () => [
    { label: 'Crop', value: () => SHRINK_CROPS[SHR.crop][0] + ' ' + SHRINK_CROPS[SHR.crop][1] + '%', icon: 'cycle', act: () => { SHR.crop = (SHR.crop + 1) % SHRINK_CROPS.length; t3save('shrink', SHR); } },
    { label: 'Wet Bushels', value: () => Math.round(SHR.bu).toLocaleString(), icon: 'arrow', act: () => SHELL.number('Wet Bushels', SHR.bu, 1, 9999999, 0, v => { SHR.bu = v; t3save('shrink', SHR); }) },
    { label: 'Moisture', value: () => fmt(SHR.mst, 1) + '%', icon: 'arrow', act: () => SHELL.number('Moisture (%)', SHR.mst, 5, 40, 1, v => { SHR.mst = v; t3save('shrink', SHR); }) },
    { label: 'Drying Charge', value: () => fmt(SHR.rate, 1) + 'c/pt', icon: 'arrow', act: () => SHELL.number('Cents per Point per Bu', SHR.rate, 0, 30, 1, v => { SHR.rate = v; t3save('shrink', SHR); }) },
    { label: 'Handling Shrink', value: () => fmt(SHR.hand, 1) + '%', icon: 'arrow', act: () => SHELL.number('Handling Shrink (%)', SHR.hand, 0, 5, 1, v => { SHR.hand = v; t3save('shrink', SHR); }) },
    { slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(TOOLS_PAGE3) },
  ],
  extra() {
    const [, dry] = SHRINK_CROPS[SHR.crop], pts = Math.max(0, SHR.mst - dry), water = pts / (100 - dry) * 100, total = water + (pts > 0 ? SHR.hand : 0);
    const dryBu = SHR.bu * (1 - total / 100), cost = SHR.bu * pts * SHR.rate / 100;
    t3box(250, [['Shrink', fmt(total, 1) + '%  (' + fmt(water, 1) + ' water)'], ['Dry bushels', Math.round(dryBu).toLocaleString()], ['Drying cost', '$' + Math.round(cost).toLocaleString() + (pts ? ' (' + fmt(cost / SHR.bu * 100, 0) + 'c/bu)' : '')]]);
  },
});

// ---------------------------------------------------------------- DELTA T (spray conditions, live)
// Delta T = air temp minus wet-bulb temp. 2-8 C (about 4-14 F) is the spray window. Below that the air's near
// saturated and fine drops hang (drift). Above it drops evaporate. An inversion (warmer at 80 m than at 2 m) with a
// light wind is the big drift risk, and it's real data here, not a guess.
const DT = { st: 'idle', cur: null, hrs: [], err: '' };
const wetBulbC = (t, rh) => t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) + Math.atan(t + rh) - Math.atan(rh - 1.676331) + 0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) - 4.686035;
const dtOf = (tF, rh) => { const c = (tF - 32) * 5 / 9; return (c - wetBulbC(c, rh)) * 9 / 5; }; // in deg F
const sprayCall = (tF, rh, wind, inv) => { const d = dtOf(tF, rh); if (inv && wind < 5) return ['NO', 'Inversion: drift will hang']; if (wind > 12) return ['NO', 'Too windy']; if (wind < 3) return ['CAUTION', 'Too calm: check for inversion']; if (d < 3.6) return ['CAUTION', 'Humid: drops drift far']; if (d > 18) return ['NO', 'Drops evaporate']; if (d > 14.4) return ['CAUTION', 'Hot and dry: coarse drops']; if (tF > 90) return ['CAUTION', 'Over 90 F: volatility']; return ['GO', 'Good spray conditions']; };
function dtLoad() {
  DT.st = 'load';
  const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + HOME.lat + '&longitude=' + HOME.lon + '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,temperature_80m&hourly=temperature_2m,temperature_80m,relative_humidity_2m,wind_speed_10m&wind_speed_unit=mph&temperature_unit=fahrenheit&forecast_days=2&timezone=auto';
  t3fetch(u).then(d => {
    const c = d.current, h = d.hourly; DT.cur = { t: c.temperature_2m, rh: c.relative_humidity_2m, w: c.wind_speed_10m, g: c.wind_gusts_10m, inv: c.temperature_80m > c.temperature_2m + 0.5, at: c.time };
    const now = c.time.slice(0, 13); let i0 = h.time.findIndex(x => x.slice(0, 13) >= now); if (i0 < 0) i0 = 0;
    DT.hrs = []; for (let i = i0; i < Math.min(h.time.length, i0 + 12); i++) DT.hrs.push({ hr: +h.time[i].slice(11, 13), t: h.temperature_2m[i], rh: h.relative_humidity_2m[i], w: h.wind_speed_10m[i], inv: h.temperature_80m[i] > h.temperature_2m[i] + 0.5 });
    DT.st = 'ok'; DT.when = SHELL.t;
  }).catch(e => { DT.st = 'err'; DT.err = 'No weather. Needs Wi-Fi.'; });
}
const DELTA_T = new ListPage({
  left: 'TOOLS', right: 'DELTA T', back: () => TOOLS_PAGE3, tool: true, noRules: true,
  enter() { if (DT.st !== 'load' && (DT.st !== 'ok' || SHELL.t - DT.when > 600)) dtLoad(); },
  items: () => [{ slot: 5, label: 'Refresh', icon: 'cycle', act: dtLoad }, { slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(TOOLS_PAGE3) }],
  extra() {
    G.fill(0, 22, 206, 216, 0); G.fill(0, 238, 206, 4, 0);
    G.text(fitText('Spray check: ' + (HOME.name || ''), 200, 'b'), 4, 26, 'b');
    if (DT.st === 'load') { G.text('Getting the weather...', 6, 60, 'm'); return; }
    if (DT.st !== 'ok') { wrapText(DT.err || 'No weather yet.', 6, 60, 196, 'm'); wrapText('Delta T is air temp minus wet-bulb. 4 to 14 F is the window for most sprays.', 6, 100, 196, 's', 13); return; }
    const c = DT.cur, d = dtOf(c.t, c.rh), [call, why] = sprayCall(c.t, c.rh, c.w, c.inv);
    G.label(call, 6, 48, 'l'); G.text(why, 6, 78, 's');
    G.text('Delta T', 120, 46, 's'); G.text(fmt(d, 1) + ' F', 200, 56, 'b', 1, 'right');
    const rows = [['Temp', fmt(c.t, 0) + ' F'], ['Humidity', Math.round(c.rh) + '%'], ['Wind', fmt(c.w, 0) + ' mph, gust ' + fmt(c.g, 0)], ['Inversion', c.inv ? 'YES (warmer aloft)' : 'no']];
    rows.forEach(([a, b], i) => { G.text(a, 6, 96 + i * 15, 's'); G.text(b, 200, 96 + i * 15, 's', 1, 'right'); });
    // next 12 hours
    G.text('Next 12 hours', 6, 162, 's');
    DT.hrs.forEach((h, i) => {
      const [cl] = sprayCall(h.t, h.rh, h.w, h.inv), x = 6 + i * 16, y = 178;
      if (cl === 'GO') G.fill(x, y, 14, 22, 1); else if (cl === 'CAUTION') G.pat(x, y, 14, 22, 'checker'); G.rect(x, y, 14, 22);
      if (i % 3 === 0) G.text(String(h.hr % 12 || 12) + (h.hr < 12 ? 'a' : 'p'), x, y + 24, 's');
    });
    G.fill(6, 216, 10, 8, 1); G.text('go', 18, 213, 's'); G.pat(46, 216, 10, 8, 'checker'); G.rect(46, 216, 10, 8); G.text('caution', 58, 213, 's'); G.rect(114, 216, 10, 8); G.text('no', 126, 213, 's');
  },
});

// ---------------------------------------------------------------- HEAT UNITS
// DD60s for cotton, GDDs (50/86) for corn, DD50s (capped 94/70, the Arkansas rice method) for rice.
const HU_CROPS = [
  { n: 'Cotton DD60', f: (hi, lo) => Math.max(0, (hi + lo) / 2 - 60), marks: [[50, 'Emergence'], [500, 'Pinhead square'], [1000, 'First flower'], [1800, 'Cutout'], [2400, 'Open bolls']] },
  { n: 'Corn GDD', f: (hi, lo) => Math.max(0, (Math.min(86, Math.max(50, hi)) + Math.min(86, Math.max(50, lo))) / 2 - 50), marks: [[120, 'Emergence'], [475, 'V6'], [1350, 'Tassel'], [2200, 'Dent'], [2700, 'Black layer']] },
  { n: 'Rice DD50', f: (hi, lo) => Math.max(0, (Math.min(94, hi) + Math.min(70, lo)) / 2 - 50), marks: [] },
];
const HU = Object.assign({ crop: 0, md: 501 }, STORE.get('heat', {}));
const HUD = { st: 'idle', days: [], err: '' };
const huPlant = () => { const now = new Date(), m = Math.floor(HU.md / 100) - 1, d = HU.md % 100; let p = new Date(now.getFullYear(), m, d); if (p > now) p = new Date(now.getFullYear() - 1, m, d); return p; };
function huLoad() {
  HUD.st = 'load'; const p = huPlant(), now = new Date(), endA = new Date(now - 6 * 864e5);
  const base = 'latitude=' + HOME.lat + '&longitude=' + HOME.lon + '&daily=temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&timezone=auto';
  const arch = p < endA ? t3fetch('https://archive-api.open-meteo.com/v1/archive?' + base + '&start_date=' + ymd(p) + '&end_date=' + ymd(endA), 25000) : Promise.resolve(null);
  const fc = t3fetch('https://api.open-meteo.com/v1/forecast?' + base + '&past_days=10&forecast_days=7');
  Promise.all([arch, fc]).then(([a, f]) => {
    const m = new Map();
    for (const d of [a, f]) if (d && d.daily) d.daily.time.forEach((t, i) => { if (d.daily.temperature_2m_max[i] !== null && t >= ymd(p)) m.set(t, [d.daily.temperature_2m_max[i], d.daily.temperature_2m_min[i]]); });
    HUD.days = [...m.entries()].sort((x, y) => x[0] < y[0] ? -1 : 1); HUD.st = 'ok';
  }).catch(() => { HUD.st = 'err'; HUD.err = 'No weather. Needs Wi-Fi.'; });
}
const HEAT_UNITS = new ListPage({
  left: 'TOOLS', right: 'HEAT UNITS', back: () => TOOLS_PAGE3, tool: true,
  enter() { if (HUD.st !== 'load') huLoad(); },
  items: () => [
    { label: 'Crop', value: () => HU_CROPS[HU.crop].n, icon: 'cycle', act: () => { HU.crop = (HU.crop + 1) % HU_CROPS.length; t3save('heat', HU); } },
    { label: 'Planted', value: () => { const p = huPlant(); return T3_MON[p.getMonth()] + ' ' + p.getDate() + ', ' + p.getFullYear(); }, icon: 'arrow', act: () => SHELL.number('Planted (month+day, 415 = Apr 15)', HU.md, 101, 1231, 0, v => { const m = Math.floor(v / 100), d = v % 100; if (m < 1 || m > 12 || d < 1 || d > 31) return SHELL.say('Like 415 for April 15'); HU.md = v; t3save('heat', HU); huLoad(); }) },
    { slot: 5, label: 'Refresh', icon: 'cycle', act: huLoad },
    { slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(TOOLS_PAGE3) },
  ],
  extra() {
    G.fill(0, 108, 206, 128, 0);
    if (HUD.st === 'load') { G.text('Adding up the weather...', 6, 120, 'm'); return; }
    if (HUD.st !== 'ok') { wrapText(HUD.err || '', 6, 120, 196, 'm'); return; }
    const C = HU_CROPS[HU.crop], today = ymd(new Date());
    let tot = 0, wk = 0, fut = 0, nWk = 0;
    for (const [d, [hi, lo]] of HUD.days) { const u = C.f(hi, lo); if (d <= today) { tot += u; if (d > ymd(new Date(Date.now() - 7 * 864e5))) { wk += u; nWk++; } } else fut += u; }
    G.text('Since planting', 6, 112, 's'); G.text(Math.round(tot).toLocaleString(), 6, 124, 'l');
    G.text('Last 7 days', 200, 112, 's', 1, 'right'); G.text(Math.round(wk) + ' (' + fmt(wk / Math.max(1, nWk), 0) + '/day)', 200, 126, 'b', 1, 'right');
    G.text('Next 7 days: +' + Math.round(fut), 200, 146, 's', 1, 'right');
    let y = 162;
    if (C.marks.length) for (const [u, name] of C.marks) {
      if (y > 222) break; const done = tot >= u; G.text((done ? '* ' : '  ') + name, 6, y, 's'); G.text(done ? 'reached' : u + ' (' + Math.round(u - tot) + ' to go)', 200, y, 's', 1, 'right'); y += 14;
    } else wrapText('Rice: compare with your variety\'s DD50 card (days to first internode, heading).', 6, y, 196, 's', 13);

  },
});

// ---------------------------------------------------------------- FLAG IT
// Drop a pin where you are (rock, washout, weeds...) and get walked back to it later. Uses the USB GPS;
// without one it's a practice field you walk around with the keypad.
const FLAG_KINDS = ['Rock', 'Washout', 'Weeds', 'Stump', 'Wet spot', 'Tile hole', 'Fence', 'Other'];
const FLAGIT = {
  start() { Object.assign(this, { t: 0, view: 'map', kind: 0, sel: 0, go: null, delArm: 0 }); if (!this.sim) this.sim = { lat: HOME.lat, lon: HOME.lon, hdg: 0 }; },
  stop() { },
  live() { return LIVE.gpsActive() && LIVE.gps.fix; },
  here() { return this.live() ? { lat: LIVE.gps.lat, lon: LIVE.gps.lon, hdg: LIVE.gps.course || 0, mph: LIVE.gps.speed_mph || 0 } : { ...this.sim, mph: 0 }; },
  list() { return STORE.get('flags', []); },
  key(k, down) {
    if (toolKeys(this, k, down)) return;
    const L = this.list();
    if (k === 'CLR' || k === 'G') { if (this.view !== 'map') { this.view = 'map'; this.go = null; return; } SHELL.exitApp(TOOLS_PAGE3); return; }
    if (!this.live() && this.view !== 'list' && '2468'.includes(k)) { // practice walk: 3 metres a press
      const a = { 2: 0, 6: 90, 8: 180, 4: 270 }[k], r = a * Math.PI / 180; this.sim.lat += Math.cos(r) * 3 / 110950; this.sim.lon += Math.sin(r) * 3 / (111320 * Math.cos(HOME.lat * Math.PI / 180)); this.sim.hdg = a; return;
    }
    if (this.view === 'list') {
      if (k === '2' || k === '8') this.sel = clamp(this.sel + (k === '8' ? 1 : -1), 0, Math.max(0, L.length - 1));
      else if ((k === '5' || k === 'A' || k === 'RUN') && L[this.sel]) { this.go = this.sel; this.view = 'go'; }
      else if (k === 'D' && L[this.sel]) { if (this.delArm > 0) { L.splice(this.sel, 1); STORE.set('flags', L); this.sel = Math.min(this.sel, Math.max(0, L.length - 1)); this.delArm = 0; } else this.delArm = 2; }
      return;
    }
    if (k === 'A' || k === 'RUN' || k === '5') { const h = this.here(), d = new Date(); L.unshift({ k: FLAG_KINDS[this.kind], lat: h.lat, lon: h.lon, d: (d.getMonth() + 1) + '/' + d.getDate(), gps: !!this.live() }); STORE.set('flags', L.slice(0, 60)); SHELL.say(FLAG_KINDS[this.kind] + ' flagged', 1); SND.seq([NOTE(79), NOTE(86)], 0.05); }
    else if (k === 'B') this.kind = (this.kind + 1) % FLAG_KINDS.length;
    else if (k === 'C' || k === 'INFO') { this.view = 'list'; this.sel = 0; }
  },
  update(dt) { this.t += dt; this.delArm -= dt; },
  rel(f) { const h = this.here(), [x, y] = LIVE.local(f, h); return { x, y, d: Math.hypot(x, y), b: (Math.atan2(x, y) * 180 / Math.PI + 360) % 360 }; },
  draw() {
    G.clear(0); header('TOOLS', 'FLAG IT', '');
    const L = this.list(), h = this.here();
    G.text(this.live() ? 'GPS ' + LIVE.quality(LIVE.gps.q)[0] + ', ' + LIVE.gps.sats + ' sats' : LIVE.gpsActive() ? 'GPS searching...' : 'No GPS: practice (2468 walks)', 4, 24, 's');
    if (this.view === 'list') {
      G.text('Flags (' + L.length + ')', 4, 40, 'b');
      if (!L.length) G.text('None yet.', 6, 62, 's');
      L.slice(0, 12).forEach((f, i) => { const y = 60 + i * 17, on = i === this.sel, r = this.rel(f); if (on) G.fill(2, y - 1, 202, 16, 1); G.text(f.k, 6, y, 's', on ? 0 : 1); G.text(f.d, 90, y, 's', on ? 0 : 1); G.text(ftDist(r.d), 200, y, 's', on ? 0 : 1, 'right'); });
      G.text(this.delArm > 0 ? 'D again deletes it' : '5 go to it   D delete', 4, 284, 's');
      ['GO', '', '', 'DEL', '', '', 'BACK'].forEach((t, i) => t && softLabel(i, t, false)); return;
    }
    if (this.view === 'go' && L[this.go]) {
      const f = L[this.go], r = this.rel(f), turn = ((r.b - h.hdg + 540) % 360) - 180;
      G.text('Going to: ' + f.k + ' (' + f.d + ')', 4, 40, 'b');
      const cx = 104, cy = 150, R = 64; G.circle(cx, cy, R); G.circle(cx, cy, R - 1);
      if (r.d < 4) { G.text('HERE', cx, cy - 12, 'l', 1, 'center'); if (((this.t * 4) | 0) % 2) SND.tone(1400, 0.02); }
      else { const a = turn * Math.PI / 180, tx = cx + Math.sin(a) * (R - 10), ty = cy - Math.cos(a) * (R - 10), bx = cx - Math.sin(a) * 20, by = cy + Math.cos(a) * 20; G.tri(tx, ty, tx - Math.cos(a) * 14 - Math.sin(a) * 18, ty - Math.sin(a) * 14 + Math.cos(a) * 18, tx + Math.cos(a) * 14 - Math.sin(a) * 18, ty + Math.sin(a) * 14 + Math.cos(a) * 18); G.line(bx, by, tx, ty); G.line(bx + 1, by, tx + 1, ty); G.line(bx - 1, by, tx - 1, ty); }
      G.text(ftDist(r.d), cx, cy + R + 8, 'l', 1, 'center');
      G.text(Math.abs(turn) < 15 ? 'straight ahead' : (turn > 0 ? 'bear right ' : 'bear left ') + Math.round(Math.abs(turn)) + ' deg', cx, cy + R + 36, 'm', 1, 'center');
      G.text('Arrow is from the way you\'re heading', 4, 284, 's'); softLabel(6, 'BACK', false); return;
    }
    // map: you in the middle, north up, flags around you
    const bx = 4, by = 40, bw = 198, bh = 200, cx = bx + bw / 2, cy = by + bh / 2; G.rect(bx, by, bw, bh);
    const rel = L.map(f => this.rel(f)), far = Math.max(50, ...rel.filter(r => r.d < 3000).map(r => r.d)), s = (bh / 2 - 12) / far;
    for (const rr of [far / 2, far]) G.circle(cx, cy, Math.round(rr * s));
    G.text(ftDist(far), bx + bw - 4, by + 3, 's', 1, 'right'); G.text('N', cx, by + 3, 's', 1, 'center');
    L.forEach((f, i) => { const r = rel[i]; if (r.d > far * 1.05) return; const x = cx + r.x * s, y = cy - r.y * s; G.vline(x, y - 8, y); G.tri(x, y - 8, x + 6, y - 6, x, y - 4); if (i < 3) G.text(f.k, x + 7, y - 4, 's'); });
    const a = h.hdg * Math.PI / 180; G.tri(cx + Math.sin(a) * 7, cy - Math.cos(a) * 7, cx - Math.sin(a + 0.8) * 5, cy + Math.cos(a + 0.8) * 5, cx - Math.sin(a - 0.8) * 5, cy + Math.cos(a - 0.8) * 5);
    G.text('Flag: ' + FLAG_KINDS[this.kind], 4, 246, 'b'); G.text(L.length + ' saved', 200, 248, 's', 1, 'right');
    G.text('RUN drop  B kind  C list', 4, 270, 's');
    ['DROP', 'KIND', 'LIST', '', '', '', 'EXIT'].forEach((t, i) => t && softLabel(i, t, false));
  },
};
const ftDist = m => { const ft = m * 3.28084; return ft < 1000 ? Math.round(ft) + ' ft' : fmt(ft / 5280, 2) + ' mi'; };

// ---------------------------------------------------------------- SERVICE DUE
const SVC_TYPES = {
  Tractor: { u: 'h', items: [['Engine oil', 500], ['Fuel filters', 500], ['Air filter', 1000], ['Hydraulic oil', 1500]] },
  Combine: { u: 'h', items: [['Engine oil', 500], ['Fuel filters', 500], ['Hydraulic oil', 1000], ['Grease', 10]] },
  'Cotton picker': { u: 'h', items: [['Engine oil', 500], ['Fuel filters', 500], ['Spindle grease', 10], ['Hydraulic oil', 1000]] },
  Sprayer: { u: 'h', items: [['Engine oil', 500], ['Fuel filters', 500], ['Nozzle check', 100], ['Hydraulic oil', 1000]] },
  'Skid steer': { u: 'h', items: [['Engine oil', 500], ['Hyd filter', 500], ['Grease', 8], ['Hydraulic oil', 1000]] },
  Semi: { u: 'mi', items: [['Engine oil', 25000], ['Fuel filters', 25000], ['Air filter', 50000], ['Grease chassis', 10000]] },
  Pickup: { u: 'mi', items: [['Oil change', 7500], ['Rotate tires', 7500], ['Air filter', 15000], ['Trans fluid', 60000]] },
};
const SVC_NAMES = Object.keys(SVC_TYPES);
const SVC = { list: STORE.get('service', null) || [{ type: 'Tractor', n: 1, hrs: 0, last: [0, 0, 0, 0] }, { type: 'Combine', n: 1, hrs: 0, last: [0, 0, 0, 0] }, { type: 'Sprayer', n: 1, hrs: 0, last: [0, 0, 0, 0] }], cur: 0 };
const svcSave = () => STORE.set('service', SVC.list);
const svcName = m => m.type + (SVC.list.filter(x => x.type === m.type).length > 1 ? ' ' + m.n : '');
const svcNext = m => { const T = SVC_TYPES[m.type]; let best = null; T.items.forEach(([n, ev], i) => { const left = m.last[i] + ev - m.hrs; if (!best || left < best.left) best = { n, left }; }); return best; };
const SERVICE = new ListPage({
  left: 'TOOLS', right: 'SERVICE', back: () => TOOLS_PAGE3,
  items: () => [
    ...SVC.list.slice(0, 5).map(m => ({ label: svcName(m), two: true, value: () => { const nx = svcNext(m), u = SVC_TYPES[m.type].u; return nx.left <= 0 ? nx.n + ' OVERDUE' : nx.n + ' in ' + Math.round(nx.left).toLocaleString() + ' ' + u; }, icon: 'arrow', act: () => { SVC.cur = SVC.list.indexOf(m); SHELL.go(SERVICE_ONE); } })),
    SVC.list.length < 5 ? { slot: 5, label: 'Add a Machine', icon: 'arrow', act: () => { const t = 'Tractor'; SVC.list.push({ type: t, n: SVC.list.filter(x => x.type === t).length + 1, hrs: 0, last: [0, 0, 0, 0] }); svcSave(); SVC.cur = SVC.list.length - 1; SHELL.go(SERVICE_ONE); } } : null,
    { slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(TOOLS_PAGE3) },
  ].map((x, i) => x && x.slot === undefined ? { ...x, slot: i } : x),
});
const SERVICE_ONE = new ListPage({
  left: 'SERVICE', right: '', back: () => SERVICE, tool: true,
  enter() { this.center = svcName(SVC.list[SVC.cur] || SVC.list[0]); },
  items: () => {
    const m = SVC.list[SVC.cur]; if (!m) return [{ slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(SERVICE) }];
    const T = SVC_TYPES[m.type];
    return [
      { slot: 0, label: T.u === 'h' ? 'Hours Now' : 'Miles Now', value: () => Math.round(m.hrs).toLocaleString(), icon: 'arrow', act: () => SHELL.number(T.u === 'h' ? 'Hour Meter' : 'Odometer', m.hrs, 0, 9999999, 0, v => { if (!m.hrs && !m.last.some(x => x)) m.last = m.last.map(() => v); m.hrs = v; svcSave(); }) },
      ...T.items.map(([n, ev], i) => ({ slot: i + 1, label: n + ' (' + ev.toLocaleString() + ')', two: true, value: () => { const left = m.last[i] + ev - m.hrs; return left <= 0 ? 'DUE NOW, press when done' : 'next at ' + Math.round(m.last[i] + ev).toLocaleString(); }, icon: 'enter', act: () => { m.last[i] = m.hrs; svcSave(); SHELL.say(n + ' done at ' + Math.round(m.hrs).toLocaleString(), 1.4); SND.seq([NOTE(76), NOTE(83)], 0.05); } })),
      { slot: 5, label: 'Machine Type', value: () => m.type, icon: 'cycle', act: () => {
        const i = SVC_NAMES.indexOf(m.type);
        if (i === SVC_NAMES.length - 1 && SVC.list.length > 1) { SVC.list.splice(SVC.cur, 1); svcSave(); SHELL.say('Machine removed', 1.2); SHELL.go(SERVICE); return; }
        m.type = SVC_NAMES[(i + 1) % SVC_NAMES.length]; m.n = SVC.list.filter(x => x.type === m.type && x !== m).length + 1; m.last = [m.hrs, m.hrs, m.hrs, m.hrs]; svcSave(); SERVICE_ONE.center = svcName(m);
        if (i + 1 === SVC_NAMES.length - 1 && SVC.list.length > 1) SHELL.say('Press again to remove it', 1.4);
      } },
      { slot: 6, label: 'Back', icon: 'back', act: () => SHELL.go(SERVICE) },
    ];
  },
});

// ---------------------------------------------------------------- the page itself
const TOOLS_PAGE3 = new ListPage({
  left: 'TOOLS', right: 'PAGE 3', back: () => SETUP2, next: () => TOOLS_PAGE4,
  items: () => [
    { label: 'Seed Rate', icon: 'arrow', act: () => SHELL.go(SEED_RATE) },
    { label: 'Yield Check', icon: 'arrow', act: () => SHELL.go(YIELD_CHECK) },
    { label: 'Shrink & Drying', icon: 'arrow', act: () => SHELL.go(SHRINK) },
    { label: 'Delta T', two: true, value: () => DT.st === 'ok' ? sprayCall(DT.cur.t, DT.cur.rh, DT.cur.w, DT.cur.inv)[0] : 'spray check', icon: 'arrow', act: () => SHELL.go(DELTA_T) },
    { label: 'Heat Units', icon: 'arrow', act: () => SHELL.go(HEAT_UNITS) },
    { label: 'Flag It', two: true, value: () => { const n = STORE.get('flags', []).length; return n ? n + ' flags' : ''; }, icon: 'play', act: () => SHELL.launch(FLAGIT) },
    { label: 'Service Due', two: true, value: () => { const n = SVC.list.filter(m => svcNext(m).left <= 0).length; return n ? n + ' due' : 'all good'; }, icon: 'arrow', act: () => SHELL.go(SERVICE) },
  ].map((x, i) => ({ ...x, slot: i })),
  extra() { G.text('PAGE: more tools', 120, 4, 's', 1, 'center'); },
});

// ===== TOOLS PAGE 4: Cab Radio, Almanac, Screensaver =====
'use strict';

// ---------------------------------------------------------------- CAB RADIO
// Internet radio through an old dial. Station lists come from the free Radio Browser directory
// (radio-browser.info, no key): LOCAL means stations within about 100 miles of HOME.
const RADIO_BANDS = [
  { n: 'LOCAL', q: () => 'geo_lat=' + HOME.lat + '&geo_long=' + HOME.lon + '&geo_distance=160000' },
  { n: 'COUNTRY', q: () => 'tag=classic%20country&countrycode=US' },
  { n: 'NEW CTRY', q: () => 'tag=country&countrycode=US' },
  { n: 'BLUEGRASS', q: () => 'tag=bluegrass' },
  { n: 'NEWS', q: () => 'tag=news&countrycode=US' },
  { n: 'GOSPEL', q: () => 'tag=southern%20gospel' },
];
const RADIO_HOSTS = ['de1.api.radio-browser.info', 'nl1.api.radio-browser.info', 'at1.api.radio-browser.info'];
const RADIO = {
  band: STORE.get('radio.band', 1), lists: {}, i: 0, st: 'off', au: null, needle: 0.5, tuneT: 0,
  load(b) {
    if (this.lists[b] && this.lists[b].length) return Promise.resolve(this.lists[b]);
    const https = location.protocol === 'https:';
    const tryHost = n => t3fetch('https://' + RADIO_HOSTS[n] + '/json/stations/search?' + RADIO_BANDS[b].q() + '&order=clickcount&reverse=true&limit=60&hidebroken=true', 12000)
      .catch(e => { if (n + 1 < RADIO_HOSTS.length) return tryHost(n + 1); throw e; });
    return tryHost(0).then(d => {
      const seen = new Set(), L = [];
      for (const s of d) {
        const u = s.url_resolved || s.url, name = String(s.name || '').replace(/\s+/g, ' ').trim();
        if (!u || !/mp3|aac/i.test(s.codec || 'mp3') || (https && !u.startsWith('https:')) || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase()); L.push({ name: name.slice(0, 40), url: u, where: [s.state, s.countrycode].filter(Boolean).join(', '), kbps: s.bitrate || 0, tags: (s.tags || '').split(',').slice(0, 3).join(', ') });
        if (L.length >= 24) break;
      }
      this.lists[b] = L; return L;
    });
  },
  list() { return this.lists[this.band] || []; },
  cur() { return this.list()[this.i]; },
  play() {
    const s = this.cur(); if (!s) return;
    if (!this.au) {
      this.au = new Audio(); this.au.preload = 'none';
      this.au.addEventListener('playing', () => this.st = 'on');
      this.au.addEventListener('waiting', () => { if (this.st !== 'off') this.st = 'tune'; });
      this.au.addEventListener('error', () => { if (this.st !== 'off') this.st = 'bad'; });
    }
    this.st = 'tune'; this.tuneT = 0.8; SND.noise(0.5, 0.25, 0, 3500); // a little static between stations
    this.au.src = s.url; this.au.volume = clamp((SHELL.settings.vol || 0) / 5, 0, 1);
    this.au.play().catch(() => { this.st = 'bad'; });
    STORE.set('radio.last', { band: this.band, name: s.name });
  },
  stop() { this.st = 'off'; if (this.au) { this.au.pause(); this.au.removeAttribute('src'); this.au.load(); } },
  playing() { return this.st === 'on' || this.st === 'tune'; },
};
const CABRADIO = {
  start() { this.t = 0; this.err = ''; this.fetch(); },
  stop() { STORE.set('radio.band', RADIO.band); },
  fetch() {
    this.err = ''; this.busy = true;
    RADIO.load(RADIO.band).then(L => { this.busy = false; if (!L.length) this.err = 'No stations on this band.'; const last = STORE.get('radio.last', null); if (last && last.band === RADIO.band) { const j = L.findIndex(s => s.name === last.name); if (j >= 0) RADIO.i = j; } RADIO.i = clamp(RADIO.i, 0, Math.max(0, L.length - 1)); })
      .catch(() => { this.busy = false; this.err = 'No signal. Needs Wi-Fi.'; });
  },
  key(k, down) {
    if (toolKeys(this, k, down)) return;
    if (k === 'CLR' || k === 'G') { SHELL.exitApp(TOOLS_PAGE4); return; }
    const L = RADIO.list();
    if ((k === '4' || k === '6') && L.length) { RADIO.i = (RADIO.i + (k === '6' ? 1 : -1) + L.length) % L.length; if (RADIO.playing()) RADIO.play(); else SND.tone(800, 0.02); return; }
    if (k === 'RUN' || k === '5') { if (RADIO.playing()) RADIO.stop(); else RADIO.play(); return; }
    if (k === 'A' || k === 'B') { const was = RADIO.playing(); RADIO.band = (RADIO.band + (k === 'A' ? -1 : 1) + RADIO_BANDS.length) % RADIO_BANDS.length; RADIO.i = 0; this.fetch(); if (was) RADIO.stop(); SND.tone(400, 0.04); }
  },
  update(dt) {
    this.t += dt; RADIO.tuneT -= dt;
    const L = RADIO.list(), target = L.length ? (RADIO.i + 0.5) / L.length : 0.5; RADIO.needle += (target - RADIO.needle) * Math.min(1, dt * 6);
    if (RADIO.au) RADIO.au.volume = clamp((SHELL.settings.vol || 0) / 5, 0, 1);
  },
  draw() {
    G.clear(0); header('TOOLS', 'RADIO', RADIO_BANDS[RADIO.band].n);
    // the dial: a lit glass strip with a frequency scale and the needle
    const x0 = 8, x1 = 196, y = 34;
    G.rect(x0 - 4, y - 4, x1 - x0 + 8, 64); G.rect(x0 - 2, y - 2, x1 - x0 + 4, 60);
    for (let i = 0; i <= 20; i++) { const x = x0 + i * (x1 - x0) / 20; G.vline(x, y + 2, y + (i % 5 ? 8 : 14)); if (i % 5 === 0) G.text(String(88 + i), x, y + 16, 's', 1, 'center'); }
    const L = RADIO.list(); L.forEach((s, j) => { const x = x0 + (j + 0.5) / L.length * (x1 - x0); G.px(x, y + 34); G.px(x, y + 35); });
    const nx = Math.round(x0 + RADIO.needle * (x1 - x0)); G.fill(nx - 1, y - 1, 3, 56, 1);
    // station and signal
    const s = RADIO.cur(), sy = 112;
    if (this.busy) G.text('Scanning the band...', 8, sy, 'm');
    else if (this.err) wrapText(this.err, 8, sy, 196, 'm');
    else if (s) {
      wrapText(s.name, 8, sy, 196, 'b', 18);
      G.text(fitText(s.where || 'Internet', 196, 's'), 8, sy + 40, 's'); G.text(fitText(s.tags, 196, 's'), 8, sy + 54, 's');
      G.text((s.kbps ? s.kbps + ' kbps  ' : '') + (RADIO.i + 1) + ' of ' + L.length, 8, sy + 68, 's');
    }
    const st = { off: 'OFF', tune: 'TUNING', on: 'PLAYING', bad: 'NO SIGNAL' }[RADIO.st];
    G.text(st, 8, 206, 'b');
    for (let i = 0; i < 8; i++) { const h = 4 + i * 3, on = RADIO.st === 'on' && i < 5 + Math.round(Math.sin(this.t * 7 + i) * 2 + 1); on ? G.fill(110 + i * 11, 222 - h, 8, h, 1) : G.rect(110 + i * 11, 222 - h, 8, h); }
    // speaker grille
    for (let yy = 236; yy < 272; yy += 4) for (let xx = 14; xx < 192; xx += 4) if (((xx - 103) ** 2) / 8100 + ((yy - 254) ** 2) / 400 < 1) G.fill(xx, yy, 2, 2, 1);
    G.text('4 6 tune  RUN on/off  A B band', 104, 282, 's', 1, 'center');
    G.text('Volume: hold the backlight key + 2 or 8', 104, 296, 's', 1, 'center');
    ['<BND', 'BND>', '', '', '', '', 'EXIT'].forEach((t, i) => t && softLabel(i, t, false));
  },
};

// ---------------------------------------------------------------- ALMANAC
// Sunrise and sunset (worked out right here, no internet), the moon, average frost dates for HOME
// (from ten years of Open-Meteo history), and a saying for the day.
const ALM_SAYINGS = [
  'Red sky at night, farmer\'s delight. Red sky in the morning, farmer take warning.', 'When the wind is in the east, it\'s neither good for man nor beast.',
  'Rain before seven, clear by eleven.', 'A ring around the moon means rain soon.', 'When the dew is on the grass, rain will never come to pass.',
  'Mackerel sky and mares\' tails make lofty ships carry low sails.', 'When cows lie down in the field, rain is on the way.', 'Plant your corn when the oak leaves are the size of a squirrel\'s ear.',
  'Make hay while the sun shines.', 'If the rooster crows on going to bed, he\'ll get up with a wet head.', 'Short notice, soon past. Long foretold, long last.',
  'Frost and fog, then rain on the hog.', 'When smoke hangs low, the weather turns bad.', 'Swallows fly high, clear blue sky. Swallows fly low, rain to blow.',
  'A dry spring, a rainy fall.', 'Thunder in the morning, sailors take warning. Thunder at night, sailors delight.', 'If the March winds blow, crops will grow.',
  'When the wind\'s in the south, the rain\'s in its mouth.', 'Clear moon, frost soon.', 'Don\'t plant cotton till the pecan trees leaf out.',
  'A sunshiny shower won\'t last half an hour.', 'Cold is the night when the stars shine bright.', 'Corn should be knee high by the Fourth of July.',
  'When leaves show their backs, rain is coming.', 'Count the crickets for 14 seconds and add 40: that\'s the temperature.', 'Year of snow, crops will grow.',
  'Morning fog will burn away; it\'ll be a fair day.', 'When ditches and ponds offend the nose, look for rain and stormy blows.', 'The higher the clouds, the finer the weather.',
  'An early bird gets the worm, but the second mouse gets the cheese.', 'If you don\'t like the weather, wait a minute.',
];
function sunTimes(date, lat, lon) { // NOAA sunrise equation; returns local Date objects (or null in polar day/night)
  const rad = Math.PI / 180, d0 = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12));
  const n = Math.round(d0 / 864e5 + 2440587.5 - 2451545.0 + 0.0008), J = n - lon / 360;
  const M = (357.5291 + 0.98560028 * J) % 360, C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const L = (M + C + 180 + 102.9372) % 360, Jt = 2451545.0 + J + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
  const dec = Math.asin(Math.sin(L * rad) * Math.sin(23.44 * rad)), cw = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
  if (cw < -1 || cw > 1) return null;
  const w = Math.acos(cw) / rad, toDate = j => new Date((j - 2440587.5) * 864e5);
  return { rise: toDate(Jt - w / 360), set: toDate(Jt + w / 360), noon: toDate(Jt) };
}
const moonAge = d => (((d - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530588 + 29.530588) % 29.530588;
const moonName = a => a < 1.8 ? 'New moon' : a < 5.5 ? 'Waxing crescent' : a < 9.2 ? 'First quarter' : a < 12.9 ? 'Waxing gibbous' : a < 16.6 ? 'Full moon' : a < 20.3 ? 'Waning gibbous' : a < 24 ? 'Last quarter' : a < 27.7 ? 'Waning crescent' : 'New moon';
const hm = d => { const h = d.getHours(), m = d.getMinutes(); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? 'a' : 'p'); };
const ALMANAC = {
  start() {
    this.t = 0; this.frost = STORE.get('almanac.frost', null);
    if (!this.frost || Math.abs(this.frost.lat - HOME.lat) > 0.2 || Math.abs(this.frost.lon - HOME.lon) > 0.2 || this.frost.year !== new Date().getFullYear()) this.loadFrost();
  },
  stop() { },
  loadFrost() {
    this.fst = 'load'; const y = new Date().getFullYear();
    t3fetch('https://archive-api.open-meteo.com/v1/archive?latitude=' + HOME.lat + '&longitude=' + HOME.lon + '&start_date=' + (y - 10) + '-01-01&end_date=' + (y - 1) + '-12-31&daily=temperature_2m_min&temperature_unit=fahrenheit&timezone=auto', 30000).then(d => {
      const T = d.daily.time, V = d.daily.temperature_2m_min, by = {};
      T.forEach((t, i) => { if (V[i] === null || V[i] > 32) return; const yr = t.slice(0, 4), doy = Math.round((new Date(t) - new Date(yr + '-01-01')) / 864e5); const o = by[yr] || (by[yr] = { last: -1, first: 999 }); if (doy < 182) o.last = Math.max(o.last, doy); else o.first = Math.min(o.first, doy); });
      const med = a => { a = a.filter(x => x >= 0 && x < 999).sort((p, q) => p - q); return a.length ? a[a.length >> 1] : null; };
      const Y = Object.values(by); this.frost = { lat: HOME.lat, lon: HOME.lon, year: y, last: med(Y.map(o => o.last)), first: med(Y.map(o => o.first)), years: Y.length };
      STORE.set('almanac.frost', this.frost); this.fst = 'ok';
    }).catch(() => { this.fst = 'err'; });
  },
  key(k, down) { if (toolKeys(this, k, down)) return; if (k === 'CLR' || k === 'G' || k === 'RUN') SHELL.exitApp(TOOLS_PAGE4); },
  update(dt) { this.t += dt; },
  draw() {
    const now = new Date(); G.clear(0); header('TOOLS', 'ALMANAC', '');
    G.text(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][now.getDay()] + ', ' + T3_MON[now.getMonth()] + ' ' + now.getDate(), 6, 26, 'b');
    G.text(fitText(HOME.full || HOME.name || '', 100, 's'), 202, 28, 's', 1, 'right');
    // sun
    const s = sunTimes(now, HOME.lat, HOME.lon), sy = sunTimes(new Date(now - 864e5), HOME.lat, HOME.lon);
    let y = 48; rule(y - 2);
    if (s) {
      const len = (s.set - s.rise) / 6e4, lenY = sy ? (sy.set - sy.rise) / 6e4 : len, ch = Math.round(len - lenY);
      G.fillCircle(18, y + 16, 7, 1); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; G.line(18 + Math.cos(a) * 9, y + 16 + Math.sin(a) * 9, 18 + Math.cos(a) * 12, y + 16 + Math.sin(a) * 12); }
      G.text('Up ' + hm(s.rise), 38, y + 2, 'b'); G.text('Down ' + hm(s.set), 202, y + 2, 'b', 1, 'right');
      G.text(Math.floor(len / 60) + 'h ' + Math.round(len % 60) + 'm of daylight', 38, y + 20, 's'); G.text((ch >= 0 ? '+' : '') + ch + ' min', 202, y + 20, 's', 1, 'right');
    }
    // moon
    y = 92; rule(y - 2);
    const age = moonAge(now), ill = (1 - Math.cos(age / 29.530588 * 2 * Math.PI)) / 2, mx = 20, my = y + 18, r = 12;
    G.circle(mx, my, r);
    for (let yy = -r; yy <= r; yy++) { const w = Math.sqrt(r * r - yy * yy), lit = (ill * 2 - 1) * w; for (let xx = -Math.floor(w); xx <= w; xx++) { const onLit = age < 14.77 ? xx >= -lit : xx <= lit; if (onLit) G.px(mx + xx, my + yy, 1); } }
    const toFull = ((14.765 - age) + 29.530588) % 29.530588, toNew = 29.530588 - age;
    G.text(moonName(age), 40, y + 2, 'b'); G.text(Math.round(ill * 100) + '% lit', 202, y + 4, 's', 1, 'right');
    G.text('Full in ' + Math.round(toFull) + ' days, new in ' + Math.round(toNew), 40, y + 22, 's');
    // frost
    y = 142; rule(y - 2);
    G.text('Frost (10-year average)', 6, y + 2, 'b');
    const doyDate = d => { const x = new Date(now.getFullYear(), 0, 1 + d); return T3_MON[x.getMonth()] + ' ' + x.getDate(); };
    if (this.frost && this.frost.last !== undefined) {
      const f = this.frost, today = Math.round((now - new Date(now.getFullYear(), 0, 1)) / 864e5);
      G.text('Last in spring', 6, y + 22, 's'); G.text(f.last === null ? 'rarely frosts' : 'around ' + doyDate(f.last), 202, y + 22, 's', 1, 'right');
      G.text('First in fall', 6, y + 36, 's'); G.text(f.first === null ? 'rarely frosts' : 'around ' + doyDate(f.first), 202, y + 36, 's', 1, 'right');
      if (f.last !== null && f.first !== null) { const grow = f.first - f.last; G.text('Growing season about ' + grow + ' days', 6, y + 52, 's'); if (today < f.last) G.text(f.last - today + ' days to safe planting', 202, y + 52, 's', 1, 'right'); }
    } else G.text(this.fst === 'load' ? 'Looking up ten years of weather...' : 'Needs Wi-Fi the first time.', 6, y + 24, 's');
    // saying
    y = 218; rule(y - 2);
    const doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
    G.text('Saying for the day', 6, y + 2, 'b');
    wrapText('"' + ALM_SAYINGS[doy % ALM_SAYINGS.length] + '"', 6, y + 22, 196, 's', 13);
    softLabel(6, 'EXIT', false);
  },
};

// ---------------------------------------------------------------- SCREENSAVER
// After a few idle minutes on the menus: Flying Tractors, Pipes, a Starfield, or a bouncing clock.
// Any key wakes it (that key does nothing else).
const SAVER_STYLES = ['Mix it up', 'Flying Tractors', 'Pipes', 'Starfield', 'Bouncing Clock'];
const SAVER_WAITS = [0, 2, 5, 10, 30];
const SAVER = {
  on: false, idle: 0, wait: STORE.get('saver.wait', 10), style: STORE.get('saver.style', 0), cur: 1, t: 0,
  begin(style) {
    this.on = true; this.t = 0; this.cur = style || (this.style ? this.style : 1 + Math.floor(Math.random() * 4));
    this.flyers = []; for (let i = 0; i < 9; i++) this.flyers.push(this.flyer(true));
    this.stars = []; for (let i = 0; i < 170; i++) this.stars.push(this.star(true));
    this.pipeReset(); this.cx = 40; this.cy = 80; this.vx = 38; this.vy = 27;
  },
  flyer(any) { return { x: any ? rnd(0, 300) : rnd(120, 320), y: any ? rnd(-40, 300) : -30, k: Math.random() < 0.7 ? 't' : 'b', sp: rnd(30, 60), ph: rnd(0, 6) }; },
  star(any) { return { x: rnd(-1, 1), y: rnd(-1, 1), z: any ? rnd(0.1, 1) : 1 }; },
  pipeReset() { this.grid = new Uint8Array(24 * 32); this.pipes = []; this.segs = []; this.pipeN = 0; this.newPipe(); },
  newPipe() { let x, y, n = 0; do { x = rndi(0, 23); y = rndi(0, 31); n++; } while (this.grid[y * 24 + x] && n < 50); this.grid[y * 24 + x] = 1; this.pipes.push({ x, y, d: rndi(0, 3), len: 0, w: pick([3, 4, 5]) }); this.pipeN++; },
  update(dt) {
    const mins = SAVER_WAITS.includes(this.wait) ? this.wait : 10;
    if (!this.on) { this.idle += dt; if (mins && !SHELL.app && !SHELL.overlay && this.idle > mins * 60) this.begin(); return; }
    this.t += dt;
    if (this.cur === 1) { for (const f of this.flyers) { f.x -= f.sp * dt; f.y += f.sp * 0.6 * dt; if (f.x < -40 || f.y > 340) Object.assign(f, this.flyer(false)); } }
    else if (this.cur === 3) { for (const s of this.stars) { s.z -= dt * 0.35; if (s.z <= 0.02) Object.assign(s, this.star(false)); } }
    else if (this.cur === 4) { this.cx += this.vx * dt; this.cy += this.vy * dt; if (this.cx < 0 || this.cx > 240 - 150) { this.vx *= -1; this.cx = clamp(this.cx, 0, 90); } if (this.cy < 0 || this.cy > 320 - 60) { this.vy *= -1; this.cy = clamp(this.cy, 0, 260); } }
    else if (this.cur === 2) {
      this.acc = (this.acc || 0) + dt * 14;
      while (this.acc >= 1) {
        this.acc--; const p = this.pipes[this.pipes.length - 1];
        if (Math.random() < 0.25) p.d = (p.d + (Math.random() < 0.5 ? 1 : 3)) % 4;
        let ok = false;
        for (let tries = 0; tries < 4; tries++) { const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][p.d], nx = p.x + dx, ny = p.y + dy; if (nx >= 0 && nx < 24 && ny >= 0 && ny < 32 && !this.grid[ny * 24 + nx]) { this.segs.push([p.x, p.y, nx, ny, p.w]); p.x = nx; p.y = ny; this.grid[ny * 24 + nx] = 1; p.len++; ok = true; break; } p.d = (p.d + 1) % 4; }
        if (!ok || p.len > 60) { if (this.pipeN >= 7) { this.pipeReset(); break; } this.newPipe(); }
      }
    }
  },
  draw() {
    const c = this.cur; G.clear(c === 2 || c === 4 ? 0 : 1);
    if (c === 1) {
      for (const f of this.flyers) {
        const x = Math.round(f.x), y = Math.round(f.y), flap = Math.sin(this.t * 8 + f.ph);
        if (f.k === 't') { G.fill(x, y, 18, 9, 0); G.fillCircle(x + 3, y + 11, 5, 0); G.fillCircle(x + 3, y + 11, 2, 1); G.fillCircle(x + 15, y + 12, 3, 0); G.fill(x + 1, y - 6, 8, 6, 0); G.vline(x + 13, y - 6, y, 0); G.fill(x + 2, y - 5, 6, 4, 1); }
        else { G.fill(x, y, 18, 12, 0); G.hline(x + 1, x + 16, y + 4, 1); G.hline(x + 1, x + 16, y + 8, 1); }
        const wy = y + (f.k === 't' ? 1 : 2), tip = wy - 10 * flap; G.line(x + 6, wy, x - 6, tip, 0); G.line(x + 6, wy + 1, x - 4, tip + 2, 0); G.line(x + 12, wy, x + 22, tip, 0); G.line(x + 12, wy + 1, x + 20, tip + 2, 0);
      }
    } else if (c === 3) {
      for (const s of this.stars) { const x = 120 + s.x / s.z * 120, y = 160 + s.y / s.z * 160, sz = s.z < 0.15 ? 3 : s.z < 0.4 ? 2 : 1; if (x >= 0 && x < 240 && y >= 0 && y < 320) G.fill(x, y, sz, sz, 0); }
    } else if (c === 2) {
      for (const [x0, y0, x1, y1, w] of this.segs) { const X = v => v * 10 + 5, Y = v => v * 10 + 5, hw = w; G.fill(Math.min(X(x0), X(x1)) - hw, Math.min(Y(y0), Y(y1)) - hw, Math.abs(X(x1) - X(x0)) + hw * 2, Math.abs(Y(y1) - Y(y0)) + hw * 2, 1); if (y0 === y1) G.hline(Math.min(X(x0), X(x1)) - hw + 1, Math.max(X(x0), X(x1)) + hw - 1, Y(y0) - hw + 1, 0); else G.vline(X(x0) - hw + 1, Math.min(Y(y0), Y(y1)) - hw + 1, Math.max(Y(y0), Y(y1)) + hw - 1, 0); }
      for (const p of this.pipes) G.fillCircle(p.x * 10 + 5, p.y * 10 + 5, p.w + 2, 1);
    } else {
      const d = new Date(), s = (d.getHours() % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0');
      G.rect(this.cx, this.cy, 150, 60); G.rect(this.cx + 2, this.cy + 2, 146, 56); G.text(s, this.cx + 75, this.cy + 10, 'l', 1, 'center'); G.text(T3_MON[d.getMonth()] + ' ' + d.getDate(), this.cx + 75, this.cy + 38, 's', 1, 'center');
    }
  },
};
// hook the screensaver into the shell without touching the menus' own code
(() => {
  const k0 = SHELL.key.bind(SHELL), u0 = SHELL.update.bind(SHELL), d0 = SHELL.draw.bind(SHELL);
  SHELL.key = (k, down) => { SAVER.idle = 0; if (SAVER.on) { if (down) SAVER.on = false; return; } k0(k, down); };
  SHELL.update = dt => { u0(dt); SAVER.update(dt); };
  SHELL.draw = () => { if (SAVER.on) SAVER.draw(); else d0(); };
})();
const SAVER_PAGE = new ListPage({
  left: 'TOOLS', right: 'SAVER', back: () => TOOLS_PAGE4,
  items: () => [
    { label: 'Start After', value: () => SAVER.wait ? SAVER.wait + ' min idle' : 'Never', icon: 'cycle', act: () => { SAVER.wait = SAVER_WAITS[(SAVER_WAITS.indexOf(SAVER.wait) + 1) % SAVER_WAITS.length]; STORE.set('saver.wait', SAVER.wait); } },
    { label: 'Style', value: () => SAVER_STYLES[SAVER.style], icon: 'cycle', act: () => { SAVER.style = (SAVER.style + 1) % SAVER_STYLES.length; STORE.set('saver.style', SAVER.style); } },
    { label: 'Try It Now', icon: 'play', act: () => SAVER.begin(SAVER.style || 0) },
    backItem(() => TOOLS_PAGE4),
  ].map((x, i) => x.slot === undefined ? { ...x, slot: i } : x),
  extra() { wrapText('Runs on the menus and RUN pages when nobody touches a key. Any key wakes it up.', 6, 150, 196, 's', 13); },
});

// ---------------------------------------------------------------- the page itself
const TOOLS_PAGE4 = new ListPage({
  left: 'TOOLS', right: 'PAGE 4', back: () => SETUP2, next: () => TOOLS_PAGE,
  items: () => [
    { label: 'Cab Radio', two: true, value: () => RADIO.playing() && RADIO.cur() ? fitText(RADIO.cur().name, 150, 'b') : 'off', icon: 'play', act: () => SHELL.launch(CABRADIO) },
    { label: 'Almanac', two: true, value: () => { const s = sunTimes(new Date(), HOME.lat, HOME.lon); return s ? 'sun down ' + hm(s.set) : ''; }, icon: 'play', act: () => SHELL.launch(ALMANAC) },
    { label: 'Screensaver', two: true, value: () => SAVER.wait ? SAVER_STYLES[SAVER.style] : 'off', icon: 'arrow', act: () => SHELL.go(SAVER_PAGE) },
    backItem(() => SETUP2),
  ].map((x, i) => x.slot === undefined ? { ...x, slot: i } : x),
  extra() { G.text('PAGE: more tools', 120, 4, 's', 1, 'center'); },
});

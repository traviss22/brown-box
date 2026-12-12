// ===== FARMDASH: a farm dashboard, DTN-terminal style, on the 1-bit LCD =====
// Data comes from the Pi helper (pi/brownbox_farmdash.py), which pulls free public feeds for your
// Home Location: futures, weather and spray window, NWS alerts, nearby river gauges, USDA report
// dates and ag news. It rotates pages on its own; touch any key and it holds for a minute.
'use strict';
const FD = { CW: 204, Y0: 24, TICK: 307, ROT: 20, HOLD: 60 };
const FD_PAGES = [['MKT', 'Markets'], ['WX', 'Weather'], ['RIVR', 'Rivers'], ['DATE', 'Key Dates'], ['NEWS', 'Ag News']];
const FD_WMO = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Fog', 48: 'Freezing fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
  56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow',
  75: 'Heavy snow', 77: 'Snow grains', 80: 'Showers', 81: 'Showers', 82: 'Heavy showers', 85: 'Snow showers', 86: 'Snow showers', 95: 'T-storms', 96: 'T-storms, hail', 99: 'T-storms, hail' };
const FDASH = {
  start() {
    Object.assign(this, { t: 0, page: 0, sel: 0, top: 0, scroll: 0, rotT: 0, holdT: 0, auto: STORE.get('fd.auto', true), busy: false, lastPoll: -99, tickX: 0, err: '' });
    this.page = STORE.get('fd.page', 0) % FD_PAGES.length;
    this.buildTicker(); this.poll(true);
  },
  stop() { STORE.set('fd.page', this.page); },
  // ---------- data ----------
  poll(force) {
    if (NET.mode !== 'live' || this.busy || (!force && this.t - this.lastPoll < (this.d && !this.demo ? 60 : 10))) return; // retry every 10 s until the first data arrives
    this.busy = true; this.lastPoll = this.t;
    NET.http('/api/farmdash?' + HOME.query(), null, 60000).then(r => {
      if (r && r.ok) { this.d = r; this.demo = false; this.err = ''; this.buildTicker(); }
      else this.err = (r && r.msg) || 'FarmDash not answering';
    }).catch(() => { this.err = 'Lost touch with the helper'; }).finally(() => { this.busy = false; });
  },
  // grain quotes the old way: 1224'2 = 1224 and 2/8 cents
  price(m, v, chg) {
    if (v === null || v === undefined) return '--';
    if (m.f === 'cents') { const a = Math.abs(v), w = Math.floor(a + 1e-9), e = Math.round((a - w) * 8); return (chg ? (v > 0 ? '+' : v < 0 ? '-' : ' ') : '') + (e === 8 ? w + 1 + "'0" : w + "'" + e); }
    const dec = Math.abs(v) >= 10000 ? 0 : Math.abs(v) >= 1000 ? Math.min(1, m.dec) : m.dec;
    return (chg && v > 0 ? '+' : '') + (+v).toFixed(dec);
  },
  buildTicker() {
    const d = this.d, items = [];
    if (d) {
      (d.markets || []).forEach(m => items.push((m.l.toUpperCase()) + ' ' + this.price(m, m.p) + ' ' + this.price(m, m.c, true)));
      if (d.wx) items.push('WEATHER ' + d.wx.t + 'F ' + (FD_WMO[d.wx.wc] || '') + ', WIND ' + this.compass(d.wx.wd) + ' ' + d.wx.ws + ' G' + d.wx.wg);
      (d.alerts || []).forEach(a => items.push('*** ' + a.e.toUpperCase() + ' ***'));
      (d.news || []).slice(0, 12).forEach(n => items.push(n.t));
    }
    this.tick = items.map(s => ({ s: '  ' + s + '   *', w: 0 }));
    this.tick.forEach(x => x.w = G.measure(x.s, 's'));
    this.tickW = this.tick.reduce((a, x) => a + x.w, 0) || 1;
  },
  compass(deg) { return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((deg || 0) % 360) / 45) % 8]; },
  // ---------- keys ----------
  touch() { this.holdT = FD.HOLD; },
  go(p) { this.page = (p + FD_PAGES.length) % FD_PAGES.length; this.scroll = 0; this.rotT = 0; },
  key(k, down) {
    if (k === 'BRT') { if (down) { SHELL.settings.backlight = (SHELL.settings.backlight + 1) % 4; SHELL.applySettings(); SHELL.saveSettings(); } return; }
    if (!down) return;
    if (SHELL.settings.beep) SND.click();
    if (k === 'SETUP') return SHELL.exitApp(SETUP_PAGES[0]);
    if (k === 'INFO') return SHELL.exitApp(INFO_PAGES[0]);
    if (k === 'CLR') return SHELL.exitApp(TOOLS_PAGE);
    this.touch();
    const si = SOFT.indexOf(k);
    if (si >= 0) return this.go(si);
    if (k === 'PAGE' || k === '6' || k === 'RUN') return this.go(this.page + 1);
    if (k === '4') return this.go(this.page - 1);
    if (k === '2' || k === '8') { const dn = k === '8'; if (this.page === 0) this.sel = clamp(this.sel + (dn ? 1 : -1), 0, Math.max(0, ((this.d && this.d.markets) || []).length - 1)); else this.scroll = Math.max(0, this.scroll + (dn ? 13 : -13)); return; }
    if (k === '0') { this.auto = !this.auto; STORE.set('fd.auto', this.auto); SHELL.say(this.auto ? 'Pages turn on their own' : 'Pages hold still'); return; }
    if (k === '5') { this.poll(true); SHELL.say('Updating...', 1); }
  },
  update(dt) {
    this.t += dt; this.holdT -= dt;
    if (NET.mode === 'demo' && !this.d) { this.d = FD_DEMO; this.demo = true; this.buildTicker(); } // a PC: no helper, show the saved snapshot
    if (NET.mode === 'live' && this.lastPoll < 0) this.poll(true); else this.poll(false);
    if (this.auto && this.holdT <= 0) { this.rotT += dt; if (this.rotT >= FD.ROT) this.go(this.page + 1); }
    this.tickX = (this.tickX + dt * 32) % this.tickW;
  },
  // ---------- drawing ----------
  draw() {
    const P = FD_PAGES[this.page], d = this.d, alert = d && d.alerts && d.alerts.length;
    G.clear(0);
    if (!d) { G.text(this.err || 'Calling FarmDash...', 102, 140, 'm', 1, 'center'); if (!this.err) this.spinner(102, 170); }
    else {
      const y0 = FD.Y0 - this.scroll;
      const end = this[{ RIVR: 'pRIVER', DATE: 'pDATES' }[P[0]] || 'p' + P[0]](y0, d);
      if (typeof end === 'number') this.scroll = Math.min(this.scroll, Math.max(0, end + this.scroll - 292));
    }
    // title bar on top of whatever scrolled under it
    G.fill(0, 0, W, 22, 0); G.label('FARMDASH', 0, 1, 'b'); G.label(alert && (this.t * 2 | 0) % 2 ? 'ALERT' : P[1].toUpperCase(), W, 1, 'b', 'right'); G.fill(0, 20, W, 2, 1); LIVE.badge('FARMDASH');
    // footer: freshness, auto-rotate, the crawl
    G.fill(0, 292, 206, 28, 0); G.fill(0, 292, 206, 1, 1);
    const st = this.demo ? 'DEMO (saved data)' : this.busy ? 'Updating...' : this.err ? this.err : 'Updated ' + (d && d.made || '--');
    G.text(fitText(st, 140, 's'), 2, 294, 's');
    G.text(this.auto ? (this.holdT > 0 ? 'HOLD' : 'AUTO') : 'STILL', 202, 294, 's', 1, 'right');
    if (this.auto && this.holdT <= 0) G.fill(150, 304, Math.round(28 * this.rotT / FD.ROT), 1, 1);
    G.fill(0, FD.TICK - 1, 206, 13, 1);
    let x = -this.tickX;
    for (let pass = 0; pass < 2 && x < 206; pass++) for (const it of this.tick) { if (x + it.w > 0 && x < 206) G.text(it.s, x, FD.TICK - 2, 's', 0); x += it.w; if (x >= 206) break; }
    this.tabs();
  },
  tabs() {
    G.fill(206, 22, 34, 298, 0); G.vline(206, 22, 319);
    FD_PAGES.forEach(([t], i) => {
      const cy = SK_Y(i), y = cy - 16, on = i === this.page;
      if (on) G.fill(208, y, 31, 32, 1); else { G.rect(208, y, 31, 32); G.hline(209, 237, y + 30); G.vline(237, y + 1, y + 30); }
      G.text(t, 223, y + 9, 's', on ? 0 : 1, 'center');
    });
  },
  spinner(x, y) { const a = this.t * 5; for (let i = 0; i < 8; i++) { const t = a + i * Math.PI / 4; if (i < 5) G.fillCircle(x + Math.round(Math.cos(t) * 10), y + Math.round(Math.sin(t) * 10), 1 + (i > 2 ? 1 : 0), 1); } },
  band(y, txt, right) { G.fill(0, y, FD.CW, 13, 1); G.text(txt, 3, y, 's', 0); if (right) G.text(right, FD.CW - 3, y, 's', 0, 'right'); return y + 15; },
  arrow(x, y, v) { if (!v) return; if (v > 0) G.tri(x, y + 7, x + 3, y + 3, x + 6, y + 7, 1); else G.tri(x, y + 3, x + 3, y + 7, x + 6, y + 3, 1); },
  // MARKETS: grouped quote board plus a 30-day chart of the picked one
  pMKT(y0, d) {
    const M = d.markets || []; if (!M.length) { G.text('No market data', 6, 40, 'm'); return; }
    // auto-rotate walks the picked market through the grains so the chart changes too
    const rows = []; let g = '';
    M.forEach((m, i) => { if (m.g !== g) { g = m.g; rows.push({ h: g }); } rows.push({ m, i }); });
    const visRows = 13, selRow = rows.findIndex(r => r.i === this.sel);
    if (selRow < this.top + 1) this.top = Math.max(0, selRow - 1); if (selRow >= this.top + visRows) this.top = selRow - visRows + 1;
    let y = FD.Y0;
    for (let r = this.top; r < rows.length && r < this.top + visRows; r++) {
      const R = rows[r];
      if (R.h) { G.fill(0, y, FD.CW, 12, 1); G.text(R.h.toUpperCase(), 3, y - 1, 's', 0); y += 13; continue; }
      const m = R.m, on = R.i === this.sel;
      if (on) G.fill(0, y, FD.CW, 13, 1);
      const c = on ? 0 : 1;
      G.text(fitText(m.l, 82, 's'), 3, y, 's', c);
      G.text(this.price(m, m.p), 142, y, 's', c, 'right');
      G.text(this.price(m, m.c, true), FD.CW - 3, y, 's', c, 'right');
      if (!on) this.arrow(146, y + 1, m.c);
      y += 13;
    }
    // chart box
    const m = M[this.sel] || M[0], cl = (m.cl || []).filter(v => v !== null), bx = 2, by = 207, bw = FD.CW - 4, bh = 82;
    G.rect(bx, by, bw, bh);
    G.text(fitText((m.n || m.l), 150, 's'), bx + 3, by + 1, 's'); G.text('30 DAY', bx + bw - 3, by + 1, 's', 1, 'right');
    if (cl.length > 1) {
      const lo = Math.min(...cl), hi = Math.max(...cl), cx0 = bx + 34, cw = bw - 38, cy0 = by + 16, ch = bh - 22;
      G.text(this.price(m, hi), cx0 - 3, cy0 - 3, 's', 1, 'right'); G.text(this.price(m, lo), cx0 - 3, cy0 + ch - 10, 's', 1, 'right');
      for (let x = cx0; x < cx0 + cw; x += 3) { G.px(x, cy0); G.px(x, cy0 + ch); }
      let px = 0, py = 0;
      cl.forEach((v, i) => { const x = cx0 + Math.round(i * (cw - 1) / (cl.length - 1)), yy = cy0 + ch - Math.round((v - lo) / Math.max(1e-9, hi - lo) * ch); if (i) { G.line(px, py, x, yy); G.line(px, py + 1, x, yy + 1); } px = x; py = yy; });
      G.fillCircle(px, py, 2, 1);
    }
  },
  // WEATHER: now, the week, and the 36-hour spray window
  pWX(y, d) {
    const w = d.wx; if (!w) { G.text('No weather', 6, 40, 'm'); return; }
    if (d.place) { y = this.band(y, d.place.toUpperCase()); }
    (d.alerts || []).forEach(a => { G.fill(0, y, FD.CW, 26, 1); G.text(fitText(a.e.toUpperCase(), FD.CW - 6, 'b'), 3, y, 'b', 0); G.text('until ' + (a.end || '').slice(11), 3, y + 13, 's', 0); y += 28; });
    G.text(w.t + '', 4, y, 'l'); const tw = G.measure(w.t + '', 'l'); G.circle(8 + tw, y + 4, 2); G.text('F', 12 + tw, y + 2, 'b');
    G.text(FD_WMO[w.wc] || '', 70, y, 'm'); G.text('Wind ' + this.compass(w.wd) + ' ' + w.ws + '  gust ' + w.wg, 70, y + 15, 's'); y += 32;
    const kv = [['Humidity', w.rh + '%'], ['Dew point', w.dew + 'F'], ['Pressure', w.p + '"'], ['Soil 2"', w.soil === null ? '--' : w.soil + 'F'], ['Rain 7 days', (w.rain7 || 0).toFixed(2) + '"'], ['Sun', w.sunrise + ' - ' + w.sunset]];
    kv.forEach(([k, v], i) => { const x = i % 2 ? 104 : 3; G.text(k, x, y, 's'); G.text(v, x + 98, y, 's', 1, 'right'); if (i % 2) y += 12; }); y += 4;
    y = this.band(y, '7-DAY', 'Hi Lo  Rain');
    const dn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    (w.days || []).forEach((x, i) => {
      const dd = new Date(x.d + 'T12:00'); G.text(i ? dn[dd.getDay()] : 'Today', 3, y, 's');
      G.text(fitText(FD_WMO[x.wc] || '', 62, 's'), 38, y, 's');
      G.text(x.hi + '', 122, y, 's', 1, 'right'); G.text(x.lo + '', 142, y, 's', 1, 'right');
      G.text(x.pop + '%', 170, y, 's', 1, 'right'); G.text((x.r || 0).toFixed(2), FD.CW - 3, y, 's', 1, 'right'); y += 12;
    });
    y += 3; y = this.band(y, 'SPRAY WINDOW, 36 HRS');
    const S = w.spray || '', bw = 5, x0 = 3;
    for (let i = 0; i < S.length; i++) {
      const c = S[i], x = x0 + i * bw;
      if (c === 'G') G.fill(x, y, bw - 1, 14, 1); else if (c === 'R') { for (let yy = 0; yy < 14; yy += 2) G.px(x + (yy >> 1) % 2, y + yy); G.rect(x, y, bw - 1, 14); } else if (c === 'W') G.pat(x, y, bw - 1, 14, 'checker'); else G.rect(x, y, bw - 1, 14);
      if (((+w.spray_hour + i) % 24) === 0) G.text('|', x - 1, y + 14, 's');
    }
    y += 16; G.text('Black spray  Check wind  Hatch rain', 3, y + 1, 's'); y += 12; G.text('Empty calm or cold/hot  | midnight', 3, y + 1, 's'); y += 12;
    return y;
  },
  // RIVERS: stage, where it's headed, and how far from flood stage
  pRIVER(y, d) {
    const R = d.rivers || []; if (!R.length) { G.text('No river data', 6, 40, 'm'); return; }
    R.forEach(r => {
      G.text(fitText(r.l, 96, 'm'), 3, y, 'm'); G.text(r.s + ' ft', FD.CW - 3, y, 'b', 1, 'right');
      y += 15;
      G.text(fitText(r.riv, 64, 's') + (r.fs ? '  FS ' + r.fs : ''), 3, y, 's');
      if (r.f !== null && r.f !== undefined) { const t = (r.f > r.s ? 'up to ' : r.f < r.s ? 'down to ' : 'steady ') + r.f + ' ' + (r.fd || '').slice(5).replace('-', '/'); G.text(t, FD.CW - 3, y, 's', 1, 'right'); }
      y += 14;
      if (r.fs) { // bar: from 15 ft below action stage up to flood stage
        const lo = Math.min(r.s, (r.act || r.fs) - 30), hi = r.fs, bx = 3, bw = FD.CW - 6, f = clamp((r.s - lo) / (hi - lo), 0, 1);
        G.rect(bx, y, bw, 7); G.fill(bx + 1, y + 1, Math.round((bw - 2) * f), 5, 1);
        if (r.act) { const ax = bx + Math.round((bw - 2) * clamp((r.act - lo) / (hi - lo), 0, 1)); G.vline(ax, y - 2, y + 8); }
      }
      y += 12; G.hline(0, FD.CW - 1, y - 2);
    });
    return y;
  },
  // KEY DATES and the quote of the day
  pDATES(y, d) {
    const L = d.dates || [], today = new Date(); today.setHours(0, 0, 0, 0);
    L.forEach(x => {
      const dd = new Date(x.d + 'T00:00'), n = Math.round((dd - today) / 864e5), soon = n <= 3;
      if (soon) G.fill(0, y, FD.CW, 26, 1);
      const c = soon ? 0 : 1;
      G.text(x.d.slice(5).replace('-', '/') + (x.t ? ' ' + x.t : ''), 3, y, 's', c); G.text(n === 0 ? 'TODAY' : n === 1 ? 'tomorrow' : 'in ' + n + ' days', FD.CW - 3, y, 's', c, 'right');
      G.text(fitText(x.w, FD.CW - 6, 's'), 3, y + 12, 's', c); y += 28;
    });
    if (d.quote) { y += 4; G.hline(20, FD.CW - 20, y); y += 6; y = wrapText('"' + d.quote.q + '"', 6, y, FD.CW - 12, 'm', 16); G.text('- ' + d.quote.a, FD.CW - 6, y, 's', 1, 'right'); y += 14; }
    return y;
  },
  // NEWS: the headlines from the board's tickers
  pNEWS(y, d) {
    const N = d.news || []; if (!N.length) { G.text('No headlines', 6, 40, 'm'); return; }
    let g = '';
    N.forEach(n => {
      if (n.g !== g) { g = n.g; y = this.band(y, g.toUpperCase()); }
      y = wrapText(n.t, 3, y, FD.CW - 6, 's', 12);
      G.text((n.s || '') + '  ' + (n.d || ''), FD.CW - 3, y, 's', 1, 'right'); y += 15;
    });
    return y;
  },
};

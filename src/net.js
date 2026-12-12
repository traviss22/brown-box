// ===== Wi-Fi and Bluetooth setup =====
// On the Pi, pi/brownbox-net.py does the real work (nmcli + bluetoothctl) and serves this page at http://127.0.0.1:8765/.
// Anywhere else (a PC browser, a preview) there's no helper, so these screens run on demo data and say DEMO.
'use strict';
function fitText(s, maxW, f = 'm') { s = String(s); if (G.measure(s, f) <= maxW) return s; while (s.length > 1 && G.measure(s + '..', f) > maxW) s = s.slice(0, -1); return s + '..'; }
function sigBars(x, y, sig, c = 1) {
  const n = sig >= 75 ? 4 : sig >= 50 ? 3 : sig >= 30 ? 2 : 1;
  for (let i = 0; i < 4; i++) { const h = 3 + i * 2, xx = x + i * 4; i < n ? G.fill(xx, y + 9 - h, 3, h, c) : G.rect(xx, y + 9 - h, 3, h, c); }
}
function lockIcon(x, y, c = 1) { G.rect(x + 1, y, 5, 5, c); G.fill(x, y + 4, 7, 5, c); }
const BT_ICONS = {
  gamepad: SPR([' ####### ', '#########', '#o###o###', 'ooo#o#o##', '#o###o###', '#########', '###   ###']),
  audio: SPR(['   ##    ', '  ###  # ', '#### #  #', '####  # #', '#### #  #', '  ###  # ', '   ##    ']),
  keyboard: SPR(['#########', '#o#o#o#o#', '#########', '#o#o#o#o#', '#ooooooo#', '#########']),
  phone: SPR(['#####', '#ooo#', '#ooo#', '#ooo#', '#ooo#', '#####', '##o##', '#####']),
  mouse: SPR([' ### ', '##o##', '##o##', '#####', '#####', '#####', ' ### ']),
  other: SPR(['  #   ', '  ##  ', '# # # ', ' ###  ', '  #   ', ' ###  ', '# # # ', '  ##  ', '  #   ']),
};
function btKind(icon) {
  icon = icon || '';
  if (icon.includes('gaming') || icon.includes('joystick')) return 'gamepad';
  if (icon.includes('audio') || icon.includes('head') || icon.includes('speaker')) return 'audio';
  if (icon.includes('keyboard')) return 'keyboard';
  if (icon.includes('phone')) return 'phone';
  if (icon.includes('mouse') || icon.includes('tablet')) return 'mouse';
  return 'other';
}
const BT_KIND_NAME = { gamepad: 'Game controller', audio: 'Speaker / audio', keyboard: 'Keyboard', phone: 'Phone', mouse: 'Mouse', other: 'Device' };

const NET = {
  mode: 'probe', base: '', probing: null, busy: null, last: -99, scanned: false,
  st: { wifi: { radio: false, ssid: '', signal: 0, ip: '', state: '' }, bt: { power: false, connected: [] } },
  nets: [], saved: [], devs: [],
  async http(path, body, ms = 60000) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tm = setTimeout(() => ctl && ctl.abort(), ms);
    try {
      const opt = body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BrownBox': '1' }, body: JSON.stringify(body) } : { cache: 'no-store' };
      if (ctl) opt.signal = ctl.signal;
      const r = await fetch(this.base + path, opt);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(tm); }
  },
  // the helper only answers the page it served itself (http://127.0.0.1:8765/), so look there and nowhere else
  local: /^https?:$/.test(location.protocol) && /^(127\.0\.0\.1|localhost)$/.test(location.hostname),
  probe() {
    if (this.probing) return this.probing;
    this.probing = (async () => {
      if (this.local) {
        try { const r = await this.http('/api/status', null, 12000); if (r && r.brownbox) { this.mode = 'live'; this.st = r; return; } } catch (e) { }
      }
      this.mode = 'demo'; this.st = DEMO.status();
    })().finally(() => { this.probing = null; });
    return this.probing;
  },
  refresh(force) {
    if (!force && SHELL.t - this.last < 3) return; this.last = SHELL.t;
    if (this.mode === 'probe' || (this.mode === 'demo' && this.local && !this.busy)) { this.probe(); if (this.mode === 'probe') return; } // keep trying: the helper may still be starting
    if (this.mode === 'live') this.http('/api/status', null, 10000).then(r => { if (r && r.brownbox) this.st = r; }).catch(() => { });
    else this.st = DEMO.status();
  },
  // run an action with the busy box up; its result message shows as a toast
  op(msg, fn, after) {
    if (this.busy) return;
    const me = this.busy = { msg, t0: SHELL.t }, page = SHELL.page;
    (async () => {
      if (this.mode === 'probe' || this.probing) await this.probe();
      let r;
      try { r = await fn(this.mode === 'live'); } catch (e) { r = { ok: false, msg: e && e.name === 'AbortError' ? 'Timed out' : 'Helper not answering' }; }
      r = r || { ok: false, msg: 'No answer' };
      if (this.busy === me) this.busy = null;
      // only act on the result if they're still on the page that asked (no keyboards popping up over a game)
      const here = SHELL.page === page && !SHELL.app && !SHELL.overlay;
      try { if (after) after(r, here); } catch (e) { console.error(e); }
      if (r.msg && !SHELL.app) SHELL.say(fitText(r.msg, 196, 'b'), 2);
      this.refresh(true);
    })();
  },
  wifiScan(done) {
    this.op('Scanning for Wi-Fi', live => live ? this.http('/api/wifi/scan') : DEMO.wait(1800, () => DEMO.scan()), r => {
      if (r.ok) { this.nets = r.nets || []; if (!this.nets.length) r.msg = 'No networks found'; }
      if (done) done(r);
    });
  },
  wifiConnect(ssid, pw, hidden, done) { this.op('Joining ' + ssid, live => live ? this.http('/api/wifi/connect', { ssid, password: pw || '', hidden: !!hidden }) : DEMO.wait(2400, () => DEMO.connect(ssid, pw, hidden)), done); },
  wifiDisconnect() { this.op('Disconnecting', live => live ? this.http('/api/wifi/disconnect', {}) : DEMO.wait(800, () => DEMO.disconnect())); },
  wifiRadio(on) { this.op(on ? 'Turning Wi-Fi on' : 'Turning Wi-Fi off', live => live ? this.http('/api/wifi/radio', { on }) : DEMO.wait(700, () => DEMO.radio(on))); },
  wifiSaved() { this.op('Loading', live => live ? this.http('/api/wifi/saved') : DEMO.wait(300, () => ({ ok: true, saved: DEMO.saved.map(s => ({ name: s, ssid: s })) })), r => { if (r.ok) this.saved = r.saved || []; }); },
  wifiForget(p) { this.op('Forgetting', live => live ? this.http('/api/wifi/forget', { name: p.name }) : DEMO.wait(500, () => DEMO.forget(p.name)), r => { if (r.ok) this.saved = this.saved.filter(s => s.name !== p.name); }); },
  btDone(r) { if (r.ok && r.devs) this.devs = r.devs; },
  btList(scan) {
    if (scan) this.scanned = true;
    this.op(scan ? 'Looking for devices' : 'Loading devices', live => live ? (scan ? this.http('/api/bt/scan', { secs: 10 }, 60000) : this.http('/api/bt/list')) : DEMO.wait(scan ? 4000 : 300, () => DEMO.btList(scan)), r => this.btDone(r));
  },
  btConnect(d) { this.op((d.paired ? 'Connecting ' : 'Pairing ') + (d.name || 'device'), live => live ? this.http('/api/bt/connect', { mac: d.mac }, 150000) : DEMO.wait(d.paired ? 1500 : 3500, () => DEMO.btConnect(d.mac)), r => this.btDone(r)); },
  btDisconnect(d) { this.op('Disconnecting', live => live ? this.http('/api/bt/disconnect', { mac: d.mac }) : DEMO.wait(700, () => DEMO.btDisconnect(d.mac)), r => this.btDone(r)); },
  btRemove(d) { this.op('Forgetting', live => live ? this.http('/api/bt/remove', { mac: d.mac }) : DEMO.wait(600, () => DEMO.btRemove(d.mac)), r => this.btDone(r)); },
  btPower(on) { this.op(on ? 'Bluetooth on' : 'Bluetooth off', live => live ? this.http('/api/bt/power', { on }) : DEMO.wait(700, () => DEMO.btPower(on)), r => this.btDone(r)); },
  wifiSummary() { if (this.mode === 'probe') return ''; const w = this.st.wifi || {}; return !w.radio ? 'OFF' : w.ssid ? fitText(w.ssid, 84, 'b') : 'Not conn.'; },
  btSummary() { if (this.mode === 'probe') return ''; const b = this.st.bt || {}; return !b.power ? 'OFF' : b.connected && b.connected.length ? b.connected.length + ' conn.' : 'ON'; },
  drawBusy() {
    if (!this.busy) return;
    const t = SHELL.t - this.busy.t0;
    G.fill(10, 118, 188, 66, 0); G.rect(10, 118, 188, 66); G.rect(12, 120, 184, 62);
    G.text(fitText(this.busy.msg, 176, 'b'), 104, 127, 'b', 1, 'center');
    const n = 13, k = Math.floor(t * 9) % n;
    for (let i = 0; i < n; i++) { const x = 24 + i * 12; (i === k || i === (k + n - 1) % n) ? G.fill(x, 150, 10, 8, 1) : G.rect(x, 150, 10, 8); }
    G.text('Please wait  ' + Math.floor(t) + ' s', 104, 164, 's', 1, 'center');
  },
};

// ---------- demo data, for anywhere the Pi helper isn't running ----------
const DEMO = {
  wifi: { radio: true, ssid: 'FarmShop', ip: '192.168.1.44' },
  saved: ['FarmShop', 'Office-WiFi'],
  nets: [['FarmShop', 82, 'WPA2'], ['Office-WiFi', 64, 'WPA2'], ['BARN-AP', 47, 'WPA2'], ['ATT-5G-8B21', 40, 'WPA2 WPA3'], ['Pump3-Cam', 31, 'WPA2'], ['NETGEAR47', 22, 'WPA2'], ['xfinitywifi', 18, ''], ['DIRECT-roku-322', 12, 'WPA2']],
  bt: true,
  devs: [
    { mac: 'E4:17:D8:3A:11:02', name: '8BitDo SN30 Pro', icon: 'input-gaming', paired: true, connected: false },
    { mac: 'B8:F6:53:0C:9E:41', name: 'JBL Flip 5', icon: 'audio-card', paired: true, connected: true },
  ],
  near: [
    { mac: '34:88:5D:72:A0:13', name: 'Logitech K380', icon: 'input-keyboard' },
    { mac: 'F0:99:B6:2C:44:7E', name: 'iPhone', icon: 'phone' },
    { mac: '00:1A:7D:DA:71:13', name: 'Shop Speaker', icon: 'audio-card' },
    { mac: '5C:F3:70:9A:1B:7D', name: '', icon: '' },
  ],
  wait(ms, fn) { return new Promise(res => setTimeout(() => { try { res(fn()); } catch (e) { res({ ok: false, msg: 'Demo error' }); } }, ms)); },
  status() {
    const w = this.wifi, n = this.nets.find(x => x[0] === w.ssid);
    return { brownbox: 0, wifi: { radio: w.radio, ssid: w.radio ? w.ssid : '', signal: n ? n[1] : 0, ip: w.radio && w.ssid ? w.ip : '', state: !w.radio ? 'unavailable' : w.ssid ? 'connected' : 'disconnected' },
      bt: { power: this.bt, connected: this.bt ? this.devs.filter(d => d.connected).map(d => d.name || d.mac) : [] } };
  },
  scan() {
    if (!this.wifi.radio) return { ok: false, msg: 'Wi-Fi is off' };
    return { ok: true, nets: this.nets.map(([ssid, s, sec]) => ({ ssid, signal: clamp(s + rndi(-4, 4), 5, 99), security: sec, inuse: ssid === this.wifi.ssid, saved: this.saved.includes(ssid) })) };
  },
  connect(ssid, pw, hidden) {
    if (!this.wifi.radio) return { ok: false, msg: 'Wi-Fi is off' };
    const n = this.nets.find(x => x[0] === ssid);
    if (!n && !hidden) return { ok: false, msg: 'Network not found' };
    if (hidden && !n) return { ok: false, msg: 'No network by that name' };
    if (n[2] && !(this.saved.includes(ssid) && !pw) && (!pw || pw.length < 8)) return { ok: false, msg: 'Wrong password' };
    this.wifi.ssid = ssid; this.wifi.ip = '192.168.' + rndi(0, 9) + '.' + rndi(20, 200);
    if (!this.saved.includes(ssid)) this.saved.push(ssid);
    return { ok: true, msg: 'Connected to ' + ssid };
  },
  disconnect() { if (!this.wifi.ssid) return { ok: false, msg: 'Not connected' }; this.wifi.ssid = ''; return { ok: true, msg: 'Disconnected' }; },
  radio(on) { this.wifi.radio = on; if (!on) this.wifi.ssid = ''; else if (!this.wifi.ssid) this.wifi.ssid = this.saved[0] || ''; return { ok: true, msg: on ? 'Wi-Fi on' : 'Wi-Fi off' }; },
  forget(ssid) { this.saved = this.saved.filter(s => s !== ssid); if (this.wifi.ssid === ssid) this.wifi.ssid = ''; return { ok: true, msg: 'Forgot ' + ssid }; },
  btList(scan) {
    if (!this.bt) return { ok: false, msg: 'Bluetooth is off' };
    const list = this.devs.map(d => ({ ...d }));
    if (scan || NET.scanned) for (const d of this.near) if (!list.find(x => x.mac === d.mac)) list.push({ ...d, paired: false, connected: false });
    return { ok: true, devs: list };
  },
  btConnect(mac) {
    if (!this.bt) return { ok: false, msg: 'Bluetooth is off' };
    let d = this.devs.find(x => x.mac === mac);
    if (!d) {
      const n = this.near.find(x => x.mac === mac); if (!n) return { ok: false, msg: 'Device not found' };
      if (n.icon === 'phone') return { ok: false, msg: 'Pairing rejected', devs: this.btList(false).devs };
      d = { ...n, paired: true, connected: false }; this.devs.push(d);
    }
    d.connected = true;
    return { ok: true, msg: 'Connected ' + (d.name || mac), devs: this.btList(false).devs };
  },
  btDisconnect(mac) { const d = this.devs.find(x => x.mac === mac); if (!d || !d.connected) return { ok: false, msg: 'Not connected' }; d.connected = false; return { ok: true, msg: 'Disconnected', devs: this.btList(false).devs }; },
  btRemove(mac) { const d = this.devs.find(x => x.mac === mac); if (!d) return { ok: false, msg: 'Not paired' }; this.devs = this.devs.filter(x => x !== d); return { ok: true, msg: 'Forgot ' + (d.name || mac), devs: this.btList(false).devs }; },
  btPower(on) { this.bt = on; if (!on) this.devs.forEach(d => d.connected = false); return { ok: true, msg: on ? 'Bluetooth on' : 'Bluetooth off', devs: on ? this.btList(false).devs : [] }; },
};

// ---------- on-screen keyboard (passwords, network names). A USB keyboard types straight in too. ----------
const TE_SETS = [
  ['1234567890', 'qwertyuiop', 'asdfghjkl-', 'zxcvbnm_.@'],
  ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL-', 'ZXCVBNM_.@'],
  ['!@#$%^&*()', '-_=+[]{}\\|', ';:\'",.<>/?', '~`'],
];
class TextEntry {
  constructor(title, val, secret, done, max = 63, select = false) { // select: the old text is highlighted, and typing replaces it
    Object.assign(this, { title, buf: val || '', secret, done, max, sel: select && !!val, show: !secret, set: 0, cx: 0, cy: 1, lastT: -9, isText: true });
    IN.textHook = ch => this.type(ch);
  }
  close() { if (IN.textHook) IN.textHook = null; if (SHELL.overlay === this) SHELL.overlay = null; }
  type(ch) { if (this.sel) { this.buf = ''; this.sel = false; } if (this.buf.length < this.max) { this.buf += ch; this.lastT = SHELL.t; } }
  key(k) {
    const mv = { '4': [-1, 0], '6': [1, 0], '2': [0, -1], '8': [0, 1] }[k];
    if (mv) { this.cy = (this.cy + mv[1] + 4) % 4; this.cx = (this.cx + mv[0] + 10) % 10; return; }
    if (k === '5') { const ch = TE_SETS[this.set][this.cy][this.cx]; if (ch) this.type(ch); return; }
    if (k === 'DOT') return this.type('.');
    if (k === 'CLR' || k === 'E') { this.buf = this.sel ? '' : this.buf.slice(0, -1); this.sel = false; return; }
    if (k === 'A' || k === 'RUN') { const v = this.buf; this.close(); this.done(v); return; }
    if (k === 'B' || k === 'PAGE') { this.set = (this.set + 1) % 3; return; }
    if (k === 'C') return this.type(' ');
    if (k === 'D') { this.show = !this.show; return; }
    if (k === 'G' || k === 'SETUP' || k === 'INFO') this.close();
  }
  draw() {
    G.fill(0, 22, W, H - 22, 0);
    G.text(fitText(this.title, 166, 's'), 4, 26, 's');
    G.rect(2, 42, 168, 26); G.rect(3, 43, 166, 24);
    let s = this.buf;
    if (!this.show && s) s = '*'.repeat(s.length - 1) + (SHELL.t - this.lastT < 0.9 ? s.slice(-1) : '*');
    while (G.measure(s, 'b') > 152) s = s.slice(1);
    if (this.sel) G.fill(6, 46, G.measure(s, 'b') + 4, 18, 1);
    const w = G.text(s, 8, 48, 'b', this.sel ? 0 : 1);
    if ((SHELL.t * 2 | 0) % 2 === 0) G.fill(9 + w, 47, 2, 15, 1);
    G.text(this.buf.length + (this.buf.length === 1 ? ' character' : ' characters'), 4, 72, 's'); G.text(['abc', 'ABC', '#+='][this.set], 170, 72, 's', 1, 'right');
    const S = TE_SETS[this.set], cw = 17, chh = 22, x0 = 2, y0 = 88;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) {
      const t = S[r][c]; if (!t) continue;
      const x = x0 + c * cw, y = y0 + r * chh, on = r === this.cy && c === this.cx;
      on ? G.fill(x, y, cw - 1, chh - 1, 1) : G.rect(x, y, cw - 1, chh - 1);
      G.text(t, x + 8, y + 3, 'b', on ? 0 : 1, 'center');
    }
    if (!S[this.cy][this.cx]) { const x = x0 + this.cx * cw, y = y0 + this.cy * chh; G.rect(x, y, cw - 1, chh - 1); G.rect(x + 1, y + 1, cw - 3, chh - 3); }
    G.text('2 8 4 6 move   5 types the letter', 4, 184, 's');
    G.text('CLR erase   A done   G cancel', 4, 197, 's');
    G.text('B switches abc / ABC / symbols.', 4, 214, 's');
    G.text('A USB keyboard types here too.', 4, 227, 's');
    KIT.soft(0, 'Done', 'enter'); KIT.soft(1, 'Shift', 'cycle'); KIT.soft(2, 'Space', 'arrow'); KIT.soft(3, this.show ? 'Hide' : 'Show', 'cycle'); KIT.soft(4, 'Erase', 'back'); KIT.soft(6, 'Cancel', 'back');
  }
}

// ---------- scrolling pick list (networks, devices) ----------
class PickList {
  constructor(o) { Object.assign(this, { sel: 0, top: 0, rowH: 19, vis: 10, y0: 25 }, o); }
  enter() { this.sel = 0; this.top = 0; this.selId = null; if (this.onEnter) this.onEnter(); }
  draw() {
    header(this.left, typeof this.right === 'function' ? this.right() : this.right, this.center ? this.center() : '');
    const L = this.rows();
    if (this.idOf && this.selId != null) { const i = L.findIndex(r => this.idOf(r) === this.selId); if (i >= 0) this.sel = i; } // stay on the same item when the list re-sorts
    if (this.sel >= L.length) this.sel = Math.max(0, L.length - 1);
    this.selId = L[this.sel] && this.idOf ? this.idOf(L[this.sel]) : null;
    if (this.sel < this.top) this.top = this.sel;
    if (this.sel >= this.top + this.vis) this.top = this.sel - this.vis + 1;
    for (let i = 0; i < this.vis && this.top + i < L.length; i++) {
      const r = L[this.top + i], y = this.y0 + i * this.rowH, on = this.top + i === this.sel;
      if (on) G.fill(0, y, 152, this.rowH - 1, 1);
      this.drawRow(r, y, on ? 0 : 1);
    }
    if (!L.length && !NET.busy) wrapText(this.empty(), 6, 40, 160, 'm', 16);
    const yb = this.y0 + this.vis * this.rowH + 1; rule(yb);
    if (L.length) { this.detail(L[this.sel], yb + 5); G.text((this.sel + 1) + ' of ' + L.length, 206, yb + 5, 's', 1, 'right'); }
    G.text((NET.mode === 'demo' ? 'DEMO   ' : '') + this.help, 4, 304, 's');
    for (const s of this.softs()) KIT.soft(s.i, s.label, s.icon);
    NET.drawBusy();
  }
  keyIn(k) {
    if (NET.busy) return;
    const L = this.rows(); if (this.sel >= L.length) this.sel = Math.max(0, L.length - 1);
    if (k === '8' || k === '2') { this.sel = clamp(this.sel + (k === '2' ? -1 : 1), 0, Math.max(0, L.length - 1)); this.selId = L[this.sel] && this.idOf ? this.idOf(L[this.sel]) : null; }
    else if (k === '5' && L.length) { const s = this.softs()[0]; if (s && s.act) s.act(L[this.sel]); }
  }
  soft(i) {
    const s = this.softs().find(x => x.i === i);
    if (i === 6 && !NET.busy) { SHELL.go(this.back()); return; }
    if (!s || NET.busy) return;
    const L = this.rows(), r = L[Math.min(this.sel, L.length - 1)];
    if (s.needsRow && !r) return;
    s.act(r);
  }
}

// ---------- Wi-Fi ----------
function wifiJoin(r) {
  if (!r) return;
  // ask for the password; a wrong one asks again
  const ask = (ssid, hidden, again) => {
    SHELL.overlay = new TextEntry((again ? 'Try again: ' : 'Password for ') + ssid + (hidden ? ' (blank if open)' : ''), '', true, pw => {
      NET.wifiConnect(ssid, pw, hidden, (res, here) => { if (!here) return; if (res.ok) SHELL.go(WIFI_PAGE); else if (/password/i.test(res.msg || '')) ask(ssid, hidden, true); });
    });
  };
  if (r.other) { SHELL.overlay = new TextEntry('Hidden network name', '', false, ssid => { if (ssid) ask(ssid, true, false); }); return; }
  if (r.inuse) { SHELL.say('Already connected'); return; }
  if (r.saved || !r.security) NET.wifiConnect(r.ssid, '', false, (res, here) => { if (!here) return; if (res.ok) SHELL.go(WIFI_PAGE); else if (r.security) ask(r.ssid, false, false); });
  else ask(r.ssid, false, false);
}
const WIFI_LIST = new PickList({
  left: 'SETUP', right: 'WI-FI', center: () => 'Networks', back: () => WIFI_PAGE, idOf: r => r.other ? '\u0000other' : r.ssid, help: '2 8 pick   5 join   CLR back',
  rows: () => NET.nets.length ? NET.nets.concat([{ other: true }]) : NET.busy ? [] : [{ other: true }],
  onEnter() { NET.wifiScan(); },
  empty: () => '',
  drawRow(r, y, c) {
    if (r.other) { G.text('Other network...', 6, y + 1, 'm', c); return; }
    sigBars(4, y + 4, r.signal, c);
    G.text(fitText(r.ssid, 84, 'm'), 24, y + 1, 'm', c);
    if (r.security) lockIcon(111, y + 4, c);
    if (r.inuse || r.saved) G.text(r.inuse ? 'Conn' : 'Saved', 148, y + 3, 's', c, 'right');
  },
  detail(r, y) {
    if (r.other) { G.text('For a network that', 4, y, 's'); G.text('hides its name. Type the name,', 4, y + 13, 's'); G.text('then the password.', 4, y + 26, 's'); return; }
    G.text(fitText(r.ssid, 128, 'b'), 4, y, 'b');
    G.text('Signal ' + r.signal + '%   ' + (r.security ? r.security : 'Open'), 4, y + 18, 's');
    G.text(r.inuse ? 'Connected now' : r.saved ? 'Saved: joins with no password' : r.security ? 'Needs a password' : 'Open network, no password', 4, y + 31, 's');
  },
  softs: () => [
    { i: 0, label: 'Join', icon: 'enter', needsRow: true, act: r => wifiJoin(r) },
    { i: 1, label: 'Rescan', icon: 'cycle', act: () => NET.wifiScan() },
    { i: 6, label: 'Back', icon: 'back' },
  ],
});
const WIFI_SAVED = new PickList({
  left: 'SETUP', right: 'WI-FI', center: () => 'Saved', back: () => WIFI_PAGE, help: '2 8 pick   A forget   CLR back',
  rows: () => NET.saved, idOf: p => p.name,
  onEnter() { NET.wifiSaved(); },
  empty: () => 'No saved networks yet. Networks you join are saved here.',
  drawRow(r, y, c) { G.text(fitText(r.ssid, 140, 'm'), 6, y + 1, 'm', c); },
  detail(r, y) { G.text(fitText(r.ssid, 160, 'b'), 4, y, 'b'); G.text(r.name !== r.ssid ? 'Saved as "' + fitText(r.name, 110, 's') + '"' : 'Forget it and the box stops', 4, y + 18, 's'); G.text(r.name !== r.ssid ? 'A forgets it.' : 'joining it on its own.', 4, y + 31, 's'); },
  softs: () => [{ i: 0, label: 'Forget', icon: 'arrow', needsRow: true, act: r => NET.wifiForget(r) }, { i: 6, label: 'Back', icon: 'back' }],
});
const WIFI_PAGE = new ListPage({
  left: 'SETUP', right: 'WI-FI', back: () => SETUP2,
  enter() { NET.refresh(true); },
  items: () => {
    const w = NET.st.wifi || {}, ready = NET.mode !== 'probe' && !NET.busy;
    return [
      { label: 'Wi-Fi Radio', value: () => NET.mode === 'probe' ? '...' : w.radio ? 'ON' : 'OFF', boxed: true, icon: 'cycle', act: () => { if (ready) NET.wifiRadio(!w.radio); } },
      { label: 'Join a Network', icon: 'arrow', act: () => { if (!ready) return; if (!w.radio) SHELL.say('Turn Wi-Fi on first'); else SHELL.go(WIFI_LIST); } },
      { label: 'Disconnect', icon: 'arrow', act: () => { if (!ready) return; if (!w.ssid) SHELL.say('Not connected'); else NET.wifiDisconnect(); } },
      { label: 'Saved Networks', icon: 'arrow', act: () => { if (ready) SHELL.go(WIFI_SAVED); } },
      backItem(() => SETUP2),
    ];
  },
  extra() {
    const w = NET.st.wifi || {};
    G.rect(2, 198, 204, 82); G.rect(3, 199, 202, 80);
    if (NET.mode === 'probe') G.text('Checking...', 10, 206, 'b');
    else if (!w.radio) { G.text('Wi-Fi is off', 10, 206, 'b'); G.text('A turns the radio back on.', 10, 226, 's'); }
    else if (w.ssid) {
      G.text('Connected to', 10, 204, 's'); G.text(fitText(w.ssid, 150, 'b'), 10, 217, 'b'); sigBars(182, 220, w.signal);
      G.text('Signal ' + (w.signal || 0) + '%', 10, 233, 's'); G.text('Address ' + (w.ip || '--'), 10, 246, 's');
    } else { G.text('Not connected', 10, 206, 'b'); G.text('B finds networks to join.', 10, 226, 's'); }
    if (NET.mode === 'demo') { G.label('DEMO', 8, 262, 's'); G.text('Pi helper not found', 50, 263, 's'); }
    else if (NET.mode === 'live') G.text('Pi helper running', 10, 264, 's');
    NET.drawBusy();
  },
});

// ---------- Bluetooth ----------
const BT_LIST = new PickList({
  mode: 'scan', left: 'BLUETOOTH', back: () => BT_PAGE, idOf: d => d.mac, help: '2 8 pick   5 connect   CLR back',
  right() { return this.mode === 'scan' ? 'NEARBY' : 'PAIRED'; },
  rows() { return this.mode === 'scan' ? NET.devs : NET.devs.filter(d => d.paired); },
  onEnter() { NET.btList(this.mode === 'scan'); },
  empty() { return this.mode === 'scan' ? 'Nothing found. Put the device in pairing mode, then press D to look again.' : 'Nothing paired yet. Use Pair New Device.'; },
  drawRow(d, y, c) {
    const s = BT_ICONS[btKind(d.icon)]; G.sprite(s, 4 + ((9 - s.w) >> 1), y + 4, c);
    G.text(fitText(d.name || d.mac, 92, 'm'), 18, y + 1, 'm', c);
    G.text(d.connected ? 'Conn' : d.paired ? 'Paired' : 'New', 148, y + 3, 's', c, 'right');
  },
  detail(d, y) {
    G.text(fitText(d.name || 'No name', 128, 'b'), 4, y, 'b');
    G.text(BT_KIND_NAME[btKind(d.icon)] + '   ' + d.mac, 4, y + 18, 's');
    G.text(d.connected ? 'Connected. B disconnects.' : d.paired ? 'Paired. 5 connects.' : 'Not paired. 5 pairs it.', 4, y + 31, 's');
  },
  softs() {
    return [
      { i: 0, label: 'Connect', icon: 'enter', needsRow: true, act: d => d.connected ? SHELL.say('Already connected') : NET.btConnect(d) },
      { i: 1, label: 'Disconnect', icon: 'arrow', needsRow: true, act: d => d.connected ? NET.btDisconnect(d) : SHELL.say('Not connected') },
      { i: 2, label: 'Forget', icon: 'arrow', needsRow: true, act: d => d.paired ? NET.btRemove(d) : SHELL.say('Not paired') },
      { i: 3, label: this.mode === 'scan' ? 'Look again' : 'Refresh', icon: 'cycle', act: () => NET.btList(this.mode === 'scan') },
      { i: 6, label: 'Back', icon: 'back' },
    ];
  },
});
const BT_PAGE = new ListPage({
  left: 'SETUP', right: 'BLUETOOTH', back: () => SETUP2,
  enter() { NET.refresh(true); },
  items: () => {
    const b = NET.st.bt || {}, ready = NET.mode !== 'probe' && !NET.busy;
    return [
      { label: 'Bluetooth', value: () => NET.mode === 'probe' ? '...' : b.power ? 'ON' : 'OFF', boxed: true, icon: 'cycle', act: () => { if (ready) NET.btPower(!b.power); } },
      { label: 'Pair New Device', icon: 'arrow', act: () => { if (!ready) return; if (!b.power) SHELL.say('Turn Bluetooth on first'); else { BT_LIST.mode = 'scan'; SHELL.go(BT_LIST); } } },
      { label: 'Paired Devices', icon: 'arrow', act: () => { if (!ready) return; if (!b.power) SHELL.say('Turn Bluetooth on first'); else { BT_LIST.mode = 'mine'; SHELL.go(BT_LIST); } } },
      backItem(() => SETUP2),
    ];
  },
  extra() {
    const b = NET.st.bt || {};
    G.rect(2, 156, 204, 124); G.rect(3, 157, 202, 122);
    let y = 163;
    if (NET.mode === 'probe') G.text('Checking...', 10, y, 'b');
    else if (!b.power) { G.text('Bluetooth is off', 10, y, 'b'); G.text('A turns it on.', 10, y + 20, 's'); }
    else {
      G.text('Connected now:', 10, y, 's'); y += 14;
      const c = b.connected || [];
      if (!c.length) G.text('Nothing', 10, y, 'b');
      c.slice(0, 3).forEach(n => { G.text(fitText(n, 186, 'b'), 10, y, 'b'); y += 16; });
      if (c.length > 3) G.text('+' + (c.length - 3) + ' more', 10, y, 's');
      G.text('To pair: put the controller or', 10, 228, 's'); G.text('speaker in pairing mode, then B.', 10, 241, 's');
    }
    if (NET.mode === 'demo') { G.label('DEMO', 8, 262, 's'); G.text('Pi helper not found', 50, 263, 's'); }
    else if (NET.mode === 'live') G.text('Pi helper running', 10, 264, 's');
    NET.drawBusy();
  },
});

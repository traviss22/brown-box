// ===== PRAIRIE NAVIGATOR: a 1996-style web browser on the 1-bit LCD =====
// The Pi helper (pi/brownbox_web.py) fetches pages and boils them down to text, links, simple search
// boxes and dithered pictures. No JavaScript, no layout, no colour: surfing like it's 1996.
// Keys: 2/8 scroll, PAGE page down, DOT page up, 0 top, 4/6 pick a link, 5 follow it, CLR back.
'use strict';
const WB = { X: 3, CW: 199, Y0: 38, Y1: 292, LH: 13 };  // content box, line height
const WB_HOME = 'about:home', WB_MARKS = 'about:marks';
const WB_SEARCH = 'http://frogfind.com/?q=';            // FrogFind: a search engine made for vintage computers
const WB_MODEMS = [['14.4k', 1700], ['28.8k', 3400], ['56k', 6000], ['T1', 0]]; // bytes a second (0 = instant)
const WB_DEFAULT_MARKS = [
  { t: 'FrogFind! search for old computers', u: 'http://frogfind.com/' },
  { t: '68k.news: headlines, text only', u: 'http://68k.news/' },
  { t: 'NPR text-only news', u: 'https://text.npr.org/' },
  { t: 'CNN Lite', u: 'https://lite.cnn.com/' },
  { t: 'National Weather Service', u: 'https://forecast.weather.gov/' },
  { t: 'Wikipedia', u: 'https://en.m.wikipedia.org/' },
  { t: 'Space Jam (a real 1996 site)', u: 'https://www.spacejam.com/1996/' },
];
const WEB = {
  // ---------- life cycle ----------
  start() {
    Object.assign(this, { t: 0, te: null, teHook: null, hist: [], fwd: [], cache: new Map(), imgs: new Map(), imgBusy: false, token: 0, loading: null, dialed: this.dialed || false, rep: 0 });
    this.modem = STORE.get('web.modem', 1); this.images = STORE.get('web.images', true); this.marks = STORE.get('web.marks', WB_DEFAULT_MARKS);
    this.show(this.internal(WB_HOME), 0);
  },
  stop() { this.closeText(); this.token++; this.loading = null; },
  // ---------- pages ----------
  internal(url) {
    const P = (s, l = -1) => ({ k: 'p', r: [[s, l]] }), links = [], L = (u) => { links.push(u); return links.length - 1; };
    const page = { ok: true, url, links, forms: [], items: [], bytes: 0 };
    const it = page.items;
    if (url === WB_MARKS) {
      page.title = 'Bookmarks';
      it.push({ k: 'h1', r: [['Bookmarks', -1]] });
      if (this.cur && !this.cur.url.startsWith('about:')) it.push({ k: 'p', r: [['+ Add ', -1], [this.cur.title || this.cur.url, L('bb:add')]] });
      if (!this.marks.length) it.push(P('No bookmarks yet.'));
      this.marks.forEach((m, i) => it.push({ k: 'li', r: [[m.t, L(m.u)], ['  ', -1], ['[x]', L('bb:del:' + i)]] }));
      it.push({ k: 'hr' }, P('5 opens a bookmark. [x] removes one. Open a page, then come back here to add it.'));
    } else {
      page.title = 'Welcome to Prairie Navigator';
      it.push({ k: 'h1', r: [['Prairie Navigator 1.0', -1]] });
      it.push(P('Welcome to the World Wide Web, straight from the cab of your tractor.'));
      it.push({ k: 'input', f: 0, n: 'q', v: '', lab: 'Search the Web' });
      page.forms.push({ action: 'http://frogfind.com/', method: 'get', hidden: {} });
      it.push({ k: 'h', r: [['Bookmarks', -1]] });
      this.marks.forEach(m => it.push({ k: 'li', r: [[m.t, L(m.u)]] }));
      it.push({ k: 'h', r: [['Options', -1]] });
      it.push({ k: 'li', r: [['Modem speed: ' + WB_MODEMS[this.modem][0] + ' ', -1], ['[change]', L('bb:modem')]] });
      it.push({ k: 'li', r: [['Pictures: ' + (this.images ? 'on' : 'off') + ' ', -1], ['[change]', L('bb:images')]] });
      it.push({ k: 'hr' });
      it.push(P('Keys: 2 8 scroll, 4 6 pick a link, 5 go there. PAGE and . page down and up. CLR goes back. A types an address.'));
      it.push(P('Plain pages work best: news text editions, Wikipedia, the weather service. Fancy sites that need JavaScript will come up mostly empty, just like in 1996.'));
      if (NET.mode !== 'live') it.push(P('(No Brown Box helper here, so only these built-in pages work. On the Brown Box itself, the whole Web does.)'));
    }
    return page;
  },
  errorPage(url, msg) {
    return {
      ok: true, url, title: 'Error', links: ['bb:reload', WB_HOME], forms: [], bytes: 0, err: true,
      items: [{ k: 'h1', r: [['Unable to load page', -1]] }, { k: 'p', r: [[msg || 'Something went wrong.', -1]] }, { k: 'p', r: [['Address: ' + url, -1]] },
        { k: 'li', r: [['Try again', 0]] }, { k: 'li', r: [['Home page', 1]] }],
    };
  },
  // show a page: lay it out and start the "modem" reveal
  show(page, scroll) {
    this.cur = page; this.scroll = scroll || 0; this.focus = -1; this.status = page.err ? 'Document: Error' : 'Document: Done';
    this.layout();
    const rate = WB_MODEMS[this.modem][1], chars = this.totalChars;
    this.reveal = (page.url.startsWith('about:') || page.cached || page.err || !rate) ? Infinity : 0;
    this.rate = rate ? Math.max(rate, chars / 6) : 0; // never more than ~6 s for the text
    this.pickVisible(1);
  },
  go(url, form) {
    if (url === 'bb:reload') return this.reload();
    if (url === 'bb:modem') { this.modem = (this.modem + 1) % WB_MODEMS.length; STORE.set('web.modem', this.modem); return this.show(this.internal(WB_HOME), this.scroll); }
    if (url === 'bb:images') { this.images = !this.images; STORE.set('web.images', this.images); return this.show(this.internal(WB_HOME), this.scroll); }
    if (url === 'bb:add') { const c = this.hist[this.hist.length - 1]; if (c && c.page) { this.marks.push({ t: (c.page.title || c.url).slice(0, 60), u: c.url }); STORE.set('web.marks', this.marks); SHELL.say('Bookmark added'); } return this.show(this.internal(WB_MARKS)); }
    if (url.startsWith('bb:del:')) { this.marks.splice(+url.slice(7), 1); STORE.set('web.marks', this.marks); return this.show(this.internal(WB_MARKS), this.scroll); }
    if (this.cur) { this.hist.push({ url: this.cur.url, page: this.cur, scroll: this.scroll }); if (this.hist.length > 30) this.hist.shift(); }
    this.fwd = [];
    this.open(url, form);
  },
  open(url, form) {
    if (url.startsWith('about:')) return this.show(this.internal(url));
    const key = form ? null : url;
    if (key && this.cache.has(key)) { const p = this.cache.get(key); p.cached = true; return this.show(p); }
    if (NET.mode !== 'live') return this.show(this.errorPage(url, 'Web pages load through the Brown Box helper on the Pi. It is not running here.'));
    const tok = ++this.token;
    this.loading = { url, t: 0 };
    this.status = 'Connect: Looking up host...';
    if (!this.dialed && this.modem < 3) { this.dialed = true; this.dialTone(); }
    NET.http('/api/web/page', form ? { url, form } : { url }, 30000).then(p => {
      if (tok !== this.token || SHELL.app !== this) return;
      this.loading = null;
      if (!p || !p.ok) return this.show(this.errorPage(url, p && p.msg));
      if (p.refresh && p.refresh !== url && (!p.items || p.items.length < 4) && !form) return this.open(p.refresh); // <meta refresh> redirect pages
      if (!form) { this.cache.set(url, p); if (p.url !== url) this.cache.set(p.url, p); if (this.cache.size > 12) this.cache.delete(this.cache.keys().next().value); }
      this.show(p);
    }).catch(e => {
      if (tok !== this.token || SHELL.app !== this) return;
      this.loading = null; this.show(this.errorPage(url, e && e.name === 'AbortError' ? 'Connection timed out' : 'Lost touch with the helper'));
    });
  },
  reload() { if (!this.cur) return; const u = this.cur.url; this.cache.delete(u); if (u.startsWith('about:')) this.show(this.internal(u), this.scroll); else this.open(u); },
  back() {
    if (this.loading) { this.stopLoad(); return true; }
    const h = this.hist.pop(); if (!h) return false;
    this.fwd.push({ url: this.cur.url, page: this.cur, scroll: this.scroll });
    if (h.page) { h.page.cached = true; this.show(h.url.startsWith('about:') ? this.internal(h.url) : h.page, h.scroll); } else this.open(h.url);
    return true;
  },
  forward() {
    const h = this.fwd.pop(); if (!h) { SHELL.say('Nothing ahead'); return; }
    this.hist.push({ url: this.cur.url, page: this.cur, scroll: this.scroll });
    if (h.page) { h.page.cached = true; this.show(h.url.startsWith('about:') ? this.internal(h.url) : h.page, h.scroll); } else this.open(h.url);
  },
  stopLoad() { this.token++; this.loading = null; this.status = 'Transfer interrupted!'; },
  dialTone() { // a short taste of a 1996 dial-up handshake
    if (!SND.on) return;
    const seq = [[350, 0.5], [0, 0.1], [1400, 0.08], [0, 0.04], [1200, 0.08], [0, 0.04], [1500, 0.08], [0, 0.15], [2100, 0.55], [1300, 0.3], [2250, 0.25]];
    let w = 0; for (const [f, d] of seq) { if (f) SND.tone(f, d, f === 350 ? 'sine' : 'square', w, 0.35); w += d; }
    SND.noise(0.9, 0.25, w, 3500); SND.noise(0.5, 0.15, w + 0.9, 1800);
  },
  // ---------- layout: page items -> lines of text segments ----------
  layout() {
    const P = this.cur, lines = [], focus = [], seen = new Set();
    let y = 0, chars = 0;
    const addFocus = (key, li, x, w, act) => { if (seen.has(key)) return; seen.add(key); focus.push({ key, li, x, w, act }); };
    const flow = (runs, f, indent, bullet, kind) => {
      const lh = f === 's' ? WB.LH : 17, maxX = WB.CW;
      let line = { y, h: lh, segs: [], kind }; let x = indent;
      const push = () => { line.chars = chars; lines.push(line); y += lh; line = { y, h: lh, segs: [], kind }; x = indent; };
      if (bullet) line.segs.push({ x: indent - 8, s: bullet, f, l: -1 });
      for (const [text, l] of runs) {
        const parts = kind === 'pre' ? text.split(/(\n)/) : text.split(/(\s+)/);
        for (let w of parts) {
          if (!w) continue;
          if (w === '\n') { push(); continue; }
          if (/^\s+$/.test(w)) { if (x > indent) x += G.measure(' ', f); continue; }
          let ww = G.measure(w, f);
          if (x + ww > maxX && x > indent && kind !== 'pre') push();
          while (ww > maxX - indent && kind !== 'pre') { // one huge word: break it
            let n = w.length; while (n > 1 && G.measure(w.slice(0, n), f) > maxX - x) n--;
            line.segs.push({ x, s: w.slice(0, n), f, l }); chars += n; if (l >= 0) addFocus('L' + l, lines.length, x, 0, l);
            push(); w = w.slice(n); ww = G.measure(w, f);
          }
          if (kind === 'pre' && x + ww > maxX) { while (w && x + G.measure(w, f) > maxX) w = w.slice(0, -1); ww = G.measure(w, f); }
          const last = line.segs[line.segs.length - 1];
          if (last && last.l === l && last.f === f && last.x + G.measure(last.s, f) + G.measure(' ', f) === x) last.s += ' ' + w; // merge words: fewer pieces to draw
          else line.segs.push({ x, s: w, f, l });
          if (l >= 0) addFocus('L' + l, lines.length, x, ww, l);
          x += ww; chars += w.length;
        }
      }
      if (line.segs.length) push();
    };
    for (let i = 0; i < P.items.length; i++) {
      const it = P.items[i];
      if (it.k === 'h1') { y += 6; flow(it.r, 'b', 0, '', 'h1'); lines.push({ y, h: 5, segs: [], rule: 2, chars }); y += 6; }
      else if (it.k === 'h') { y += 5; flow(it.r, 'b', 0, '', 'h'); y += 2; }
      else if (it.k === 'li') flow(it.r, 's', 10, '*', 'li');
      else if (it.k === 'pre') { flow(it.r, 's', 0, '', 'pre'); y += 4; }
      else if (it.k === 'hr') { y += 3; lines.push({ y, h: 6, segs: [], rule: 1, chars }); y += 9; }
      else if (it.k === 'p') { flow(it.r, 's', 0, '', 'p'); y += 5; }
      else if (it.k === 'input') {
        const h = 20; lines.push({ y, h, segs: [], input: it, chars }); addFocus('I' + i, lines.length - 1, 0, WB.CW, { input: it }); y += h + 4;
      } else if (it.k === 'img') {
        const im = this.imgs.get(it.src);
        let w, h;
        if (im && im.ok) { w = im.w; h = im.h; }
        else if (!this.images || (im && !im.ok)) { if (!it.alt && it.l < 0) continue; w = Math.min(WB.CW, 16 + G.measure(it.alt || 'IMAGE', 's')); h = 16; }
        else { const sw = it.w ? Math.min(1, WB.CW / it.w) : 1; w = it.w ? Math.max(20, Math.round(it.w * sw)) : 60; h = it.h ? Math.min(160, Math.max(14, Math.round(it.h * sw))) : 40; }
        lines.push({ y, h, segs: [], img: it, w, chars }); if (it.l >= 0) addFocus('L' + it.l, lines.length - 1, 0, w, it.l);
        y += h + 4;
      }
    }
    this.lines = lines; this.focusList = focus; this.docH = y; this.totalChars = chars;
  },
  // ---------- scrolling and link picking ----------
  viewH() { return WB.Y1 - WB.Y0; },
  maxScroll() { return Math.max(0, this.docH - this.viewH() + 6); },
  visible(f) { const L = this.lines[f.li]; return L && L.y >= this.scroll && L.y + L.h <= this.scroll + this.viewH(); },
  pickVisible(dir) { // keep the picked link on screen
    if (this.focus >= 0 && this.visible(this.focusList[this.focus])) return;
    const vis = this.focusList.map((f, i) => [f, i]).filter(([f]) => this.visible(f) && this.lines[f.li].chars <= this.reveal);
    this.focus = vis.length ? (dir > 0 ? vis[0][1] : vis[vis.length - 1][1]) : -1;
  },
  scrollBy(d) { this.scroll = clamp(this.scroll + d, 0, this.maxScroll()); this.pickVisible(d); },
  moveFocus(d) {
    const F = this.focusList; if (!F.length) return;
    let n = this.focus < 0 || !this.visible(F[this.focus]) ? (() => { this.focus = -1; this.pickVisible(d); return this.focus; })() : this.focus + d;
    if (n === this.focus && n >= 0) { SND.click(); return; }
    if (n < 0 || n >= F.length) { this.scrollBy(d * WB.LH * 3); return; }
    const L = this.lines[F[n].li];
    if (L.chars > this.reveal) return; // not here yet
    this.focus = n;
    if (L.y < this.scroll) this.scroll = Math.max(0, L.y - 4);
    else if (L.y + L.h > this.scroll + this.viewH()) this.scroll = Math.min(this.maxScroll(), L.y + L.h - this.viewH() + 4);
  },
  activate() {
    const f = this.focusList[this.focus]; if (!f || !this.visible(f)) return;
    SND.click();
    if (f.act && f.act.input) return this.editInput(f.act.input);
    const url = this.cur.links[f.act]; if (url) this.go(url);
  },
  editInput(inp) {
    this.openText(inp.lab || 'Type here', inp.v, v => {
      inp.v = v;
      const fm = this.cur.forms[inp.f]; if (!fm) return;
      if (this.cur.url === WB_HOME) return this.go(WB_SEARCH + encodeURIComponent(v));
      const fields = Object.assign({}, fm.hidden, fm.submit || {}); fields[inp.n] = v;
      this.go(fm.action, { action: fm.action, fields });
    });
  },
  openLocation() {
    const cu = this.cur && !this.cur.url.startsWith('about:') ? this.cur.url : '';
    this.openText('Go to address, or words to search', cu, v => {
      v = v.trim(); if (!v) return;
      const isUrl = /^[a-z][a-z0-9+.-]*:\/\//i.test(v) || v.startsWith('about:') || /^(localhost|[\w-]+(\.[\w-]+)+)(:\d+)?([/?#]|$)/i.test(v);
      this.go(isUrl ? (/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : 'http://' + v) : WB_SEARCH + encodeURIComponent(v));
    });
  },
  // the on-screen keyboard from the Wi-Fi pages (a USB keyboard types straight in too)
  openText(title, val, done) {
    this.te = new TextEntry(title, val, false, v => { this.te = null; done(v); }, 250, true);
    this.teHook = IN.textHook;
  },
  closeText() { if (this.te) { if (IN.textHook === this.teHook) IN.textHook = null; this.te = null; } },
  // ---------- pictures ----------
  wantImages() {
    if (!this.images || this.imgBusy || NET.mode !== 'live' || this.loading) return;
    for (const L of this.lines) {
      if (!L.img || this.imgs.has(L.img.src)) continue;
      if (L.y > this.scroll + this.viewH() + 40 || L.y + L.h < this.scroll - 40 || L.chars > this.reveal) continue;
      const src = L.img.src, tok = this.token; this.imgBusy = true;
      NET.http('/api/web/img', { url: src, w: WB.CW, h: 160 }, 20000).then(r => {
        if (r && r.ok) { const raw = atob(r.bits), rb = (r.w + 7) >> 3, px = new Uint8Array(r.w * r.h); for (let yy = 0; yy < r.h; yy++) for (let xx = 0; xx < r.w; xx++) px[yy * r.w + xx] = raw.charCodeAt(yy * rb + (xx >> 3)) >> (7 - (xx & 7)) & 1; this.imgs.set(src, { ok: true, w: r.w, h: r.h, px, shown: 0 }); }
        else this.imgs.set(src, { ok: false });
      }).catch(() => this.imgs.set(src, { ok: false })).finally(() => {
        this.imgBusy = false; if (this.imgs.size > 60) this.imgs.delete(this.imgs.keys().next().value);
        if (tok === this.token && SHELL.app === this) { const fk = this.focusList[this.focus] && this.focusList[this.focus].key; this.layout(); this.focus = fk ? this.focusList.findIndex(f => f.key === fk) : -1; this.scroll = Math.min(this.scroll, this.maxScroll()); }
      });
      this.status = 'Transferring picture...';
      return;
    }
  },
  // ---------- keys ----------
  key(k, down) {
    if (k === 'BRT') { if (down) { SHELL.settings.backlight = (SHELL.settings.backlight + 1) % 4; SHELL.applySettings(); SHELL.saveSettings(); } return; }
    if (!down) return;
    if (this.te) { if (SHELL.settings.beep) SND.click(); this.te.key(k); if (this.te && IN.textHook !== this.teHook) this.te = null; return; } // G / SETUP / INFO cancel the keyboard
    if (k === 'RUN') return this.activate(); // RUN follows the picked link, like 5
    if (k === 'SETUP') return SHELL.exitApp(SETUP_PAGES[0]);
    if (k === 'INFO') return SHELL.exitApp(INFO_PAGES[0]);
    if (k === 'CLR') { if (!this.back()) SHELL.exitApp(TOOLS_PAGE); return; }
    if (k === '2' || k === '8') { this.scrollBy(k === '2' ? -WB.LH : WB.LH); this.rep = -0.35; return; }
    if (k === 'PAGE') return this.scrollBy(this.viewH() - WB.LH * 2);
    if (k === 'DOT') return this.scrollBy(-(this.viewH() - WB.LH * 2));
    if (k === '0') { this.scroll = 0; this.focus = -1; return this.pickVisible(1); }
    if (k === '4' || k === '6') return this.moveFocus(k === '6' ? 1 : -1);
    if (k === '5') return this.activate();
    if (k === 'A') return this.openLocation();
    if (k === 'B') { if (!this.back()) SHELL.say('No pages back'); return; }
    if (k === 'C') return this.forward();
    if (k === 'D') return this.go(WB_HOME);
    if (k === 'E') return this.cur.url === WB_MARKS ? this.back() : this.go(WB_MARKS);
    if (k === 'F') return this.loading ? this.stopLoad() : this.reload();
    if (k === 'G') return SHELL.exitApp(TOOLS_PAGE);
  },
  update(dt) {
    this.t += dt;
    if (this.loading) {
      this.loading.t += dt; const lt = this.loading.t;
      this.status = lt < 0.6 ? 'Connect: Looking up host...' : lt < 1.4 ? 'Connect: Contacting host...' : 'Host contacted. Waiting for reply...';
    } else if (this.reveal < this.totalChars) {
      this.reveal += this.rate * dt;
      const shown = Math.min(this.totalChars, this.reveal), k = n => (n / 1024).toFixed(n < 10240 ? 1 : 0) + 'K';
      this.status = 'Transferring: ' + k(shown) + ' of ' + k(this.totalChars) + ' (' + (this.rate / 1024).toFixed(1) + 'K/s)';
      if (this.reveal >= this.totalChars) { this.reveal = Infinity; this.status = 'Document: Done'; }
      this.pickVisible(1);
    } else if (!this.imgBusy && this.status.startsWith('Transferring picture')) this.status = 'Document: Done';
    // hold 2 or 8 to keep scrolling
    if (!this.te && IN.isDown('2', '8')) { this.rep += dt; while (this.rep > 0.07) { this.rep -= 0.07; this.scrollBy(IN.isDown('2') ? -WB.LH : WB.LH); } }
    for (const im of this.imgs.values()) if (im.ok && im.shown < im.h) im.shown = Math.min(im.h, im.shown + dt * (WB_MODEMS[this.modem][1] ? WB_MODEMS[this.modem][1] / Math.max(1, im.w / 8) : 9999));
    this.wantImages();
  },
  // ---------- drawing ----------
  draw() {
    G.clear(0);
    if (this.te) { header('WEB', 'NAVIGATOR'); this.te.draw(); return; }
    const top = WB.Y0 - this.scroll, F = this.focusList[this.focus], fk = F ? F.key : '';
    for (let li = 0; li < this.lines.length; li++) {
      const L = this.lines[li], y = top + L.y;
      if (y + L.h < WB.Y0 - 2) continue; if (y > WB.Y1) break;
      if (L.chars > this.reveal) { if (y < WB.Y1) this.drawPending(y); break; }
      if (L.rule) { G.fill(WB.X, y + 2, WB.CW, L.rule, 1); continue; }
      if (L.input) {
        const on = fk === 'I' + this.cur.items.indexOf(L.input), t = L.input.v || L.input.lab || '';
        G.rect(WB.X, y, WB.CW - 40, 18); G.fill(WB.X + 1, y + 1, WB.CW - 42, 16, 0); if (on) G.rect(WB.X + 1, y + 1, WB.CW - 42, 16);
        G.text(fitText(t, WB.CW - 48, 's'), WB.X + 4, y + 3, 's', L.input.v ? 1 : 1);
        if (!L.input.v) for (let x = WB.X + 4; x < WB.X + 4 + G.measure(fitText(t, WB.CW - 48, 's'), 's'); x += 2) G.px(x, y + 15, 0); // placeholder: dotted look
        G.fill(WB.X + WB.CW - 36, y, 36, 18, on ? 1 : 0); G.rect(WB.X + WB.CW - 36, y, 36, 18); G.text('Go', WB.X + WB.CW - 18, y + 3, 's', on ? 0 : 1, 'center');
        continue;
      }
      if (L.img) { this.drawImg(L, y, fk === 'L' + L.img.l); continue; }
      for (const s of L.segs) {
        const sel = s.l >= 0 && fk === 'L' + s.l, w = G.measure(s.s, s.f);
        if (sel) G.fill(WB.X + s.x - 1, y, w + 2, L.h - 1, 1);
        G.text(s.s, WB.X + s.x, y, s.f, sel ? 0 : 1);
        if (s.l >= 0 && !sel) G.hline(WB.X + s.x, WB.X + s.x + w - 1, y + (s.f === 's' ? 11 : 14));
      }
    }
    this.chrome();
  },
  drawPending(y) { // the part of the page that hasn't come down the wire yet
    const h = Math.min(WB.Y1 - y, 40);
    for (let yy = y + 2; yy < y + h; yy += 4) for (let x = WB.X + ((yy >> 2) & 1) * 2; x < WB.X + 120; x += 4) G.px(x, yy);
  },
  drawImg(L, y, sel) {
    const it = L.img, im = this.imgs.get(it.src), x0 = WB.X;
    if (im && im.ok) {
      const rows = Math.floor(im.shown);
      for (let yy = Math.max(0, WB.Y0 - 2 - y); yy < rows && y + yy < WB.Y1 + 2; yy++) {
        const r = (y + yy) * W + x0, s = yy * im.w;
        for (let xx = 0; xx < im.w; xx++) FB[r + xx] = im.px[s + xx];
      }
      if (rows < im.h) G.hline(x0, x0 + im.w - 1, y + rows, 1);
      if (it.l >= 0) { G.rect(x0 - 2, y - 2, im.w + 4, im.h + 4); if (sel) G.rect(x0 - 3, y - 3, im.w + 6, im.h + 6); }
      return;
    }
    // placeholder, the classic broken-picture box
    const w = L.w, h = L.h;
    G.rect(x0, y, w, h); if (sel) G.rect(x0 + 1, y + 1, w - 2, h - 2);
    G.rect(x0 + 3, y + 3, 9, 9); G.px(x0 + 5, y + 5); G.line(x0 + 4, y + 10, x0 + 7, y + 7); G.line(x0 + 7, y + 7, x0 + 10, y + 10);
    if (it.alt || !(im)) G.text(fitText(it.alt || (this.images ? 'Loading...' : 'IMAGE'), w - 18, 's'), x0 + 15, y + 2, 's');
    if (it.l >= 0 && !sel) G.hline(x0 + 15, x0 + Math.min(w - 4, 15 + G.measure(it.alt || 'IMAGE', 's')), y + 13);
  },
  chrome() {
    // title bar
    G.fill(0, 0, W, 22, 0);
    const title = this.loading ? 'Connecting...' : (this.cur.title || this.cur.url);
    G.fill(0, 0, W - 26, 19, 1); G.text(fitText(title, W - 34, 'b'), 4, 1, 'b', 0);
    this.throbber(W - 24, 0);
    G.fill(0, 20, W, 2, 1);
    // location bar
    G.fill(0, 22, W, 15, 0);
    G.text('Go:', 2, 23, 's');
    const u = this.loading ? this.loading.url : this.cur.url;
    G.rect(20, 23, 184, 13); G.text(fitText(u.replace(/^https?:\/\//, ''), 178, 's'), 23, 23, 's');
    G.hline(0, 205, 37);
    // vertical toolbar (the softkeys)
    G.fill(205, 22, W - 205, H - 22, 0); G.vline(205, 22, H - 1);
    const busy = !!this.loading;
    const btn = [['Open', 'A'], ['Back', 'B'], ['Fwd', 'C'], ['Home', 'D'], ['Marks', 'E'], [busy ? 'Stop' : 'Load', 'F'], ['Exit', 'G']];
    btn.forEach(([t], i) => this.button(i, t));
    // scrollbar
    const vh = this.viewH(), dh = Math.max(vh, this.docH), sh = Math.max(10, Math.round(vh * vh / dh)), sy = WB.Y0 + Math.round((vh - sh) * (this.scroll / Math.max(1, this.maxScroll())));
    if (this.docH > vh) { G.fill(202, WB.Y0, 3, vh, 0); for (let y = WB.Y0; y < WB.Y0 + vh; y += 2) G.px(203, y); G.fill(202, sy, 3, sh, 1); }
    // status bar
    G.fill(0, 293, 205, H - 293, 0); G.fill(0, 293, 205, 2, 1);
    G.text(fitText(this.status, 140, 's'), 3, 297, 's');
    const p = this.loading ? (this.loading.t * 0.3) % 1 : this.reveal < this.totalChars ? this.reveal / Math.max(1, this.totalChars) : 0;
    G.rect(150, 299, 52, 9); if (p) G.fill(152, 301, Math.round(48 * p), 5, 1);
    G.text(WB_MODEMS[this.modem][0], 3, 308, 's'); G.text(this.images ? 'Pictures on' : 'Pictures off', 60, 308, 's');
    if (this.focus >= 0 && this.focusList[this.focus] && typeof this.focusList[this.focus].act === 'number') {
      const lu = this.cur.links[this.focusList[this.focus].act] || ''; if (!lu.startsWith('bb:')) { G.fill(0, 306, 205, 14, 0); G.text(fitText(lu.replace(/^https?:\/\//, ''), 198, 's'), 3, 307, 's'); }
    }
  },
  button(i, t) { // a little 3-D toolbar button lined up with each softkey
    const cy = SK_Y(i), x = 208, y = cy - 17, w = 31, h = 34;
    G.rect(x, y, w, h); G.hline(x + 1, x + w - 2, y + h - 2); G.vline(x + w - 2, y + 1, y + h - 2);
    const ix = x + 15, iy = y + 9;
    const ic = {
      Open: () => { G.rect(ix - 6, iy - 4, 11, 9); G.hline(ix - 6, ix - 2, iy - 5); },
      Back: () => { G.tri(ix - 6, iy, ix, iy - 5, ix, iy + 5); G.fill(ix, iy - 2, 6, 5, 1); },
      Fwd: () => { G.tri(ix + 6, iy, ix, iy - 5, ix, iy + 5); G.fill(ix - 6, iy - 2, 6, 5, 1); },
      Home: () => { G.tri(ix - 7, iy - 1, ix, iy - 7, ix + 7, iy - 1); G.fill(ix - 5, iy - 1, 11, 7, 1); G.fill(ix - 1, iy + 2, 3, 4, 0); },
      Marks: () => { G.fill(ix - 4, iy - 6, 9, 12, 1); G.tri(ix - 4, iy + 6, ix, iy + 2, ix + 4, iy + 6, 0); },
      Load: () => { G.circle(ix, iy, 5); G.fill(ix + 1, iy - 6, 5, 5, 0); G.tri(ix, iy - 8, ix, iy - 2, ix + 4, iy - 5); },
      Stop: () => { G.fillCircle(ix, iy, 6, 1); G.fill(ix - 3, iy - 1, 7, 3, 0); },
      Exit: () => { G.rect(ix - 5, iy - 6, 8, 12); G.fill(ix - 1, iy - 1, 7, 3, 1); G.tri(ix + 7, iy, ix + 4, iy - 4, ix + 4, iy + 4); },
    }[t];
    if (ic) ic();
    G.text(t, x + 15, y + 18, 's', 1, 'center');
  },
  throbber(x, y) { // a windmill that turns while a page is coming in
    G.fill(x, y, 24, 20, 0); G.rect(x, y, 24, 20);
    const cx = x + 12, cy = y + 8, a = (this.loading || this.reveal < this.totalChars || this.imgBusy) ? this.t * 6 : 0.4;
    G.line(cx, cy, cx - 2, y + 18); G.line(cx, cy, cx + 2, y + 18);
    for (let i = 0; i < 4; i++) { const t = a + i * Math.PI / 2; G.line(cx, cy, cx + Math.round(Math.cos(t) * 7), cy + Math.round(Math.sin(t) * 7)); }
    G.fillCircle(cx, cy, 1, 1);
  },
};

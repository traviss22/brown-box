// ===== bezel, layout, main loop =====
'use strict';
const MAIN = { fps: 60, keyCount: 0, last: 0, frames: 0, fpsT: 0 };
const UI = {
  kiosk: false,
  buildKeys() {
    const dev = document.getElementById('device');
    const mk = (key, label, cls, cx, cy, w, h, aria) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'k ' + cls; b.dataset.key = key; b.innerHTML = label; b.setAttribute('aria-label', aria || key);
      Object.assign(b.style, { left: (cx - w / 2) + 'px', top: (cy - h / 2) + 'px', width: w + 'px', height: h + 'px' });
      dev.appendChild(b);
    };
    const lcdTop = 88, s = 440 / H;
    SOFT.forEach((k, i) => mk(k, k, 'soft', 453, lcdTop + SK_Y(i) * s, 60, 46, 'Softkey ' + k));
    mk('BRT', '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M10 2a8 8 0 0 1 0 16z" fill="currentColor"/></svg>', 'soft', 453, lcdTop + SK_Y(0) * s - 64, 60, 40, 'Backlight');
    const pad = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['DOT', '0', 'CLR']];
    const rows = [658, 728, 798, 868], cols = [115, 210, 305];
    pad.forEach((r, ri) => r.forEach((k, ci) => mk(k, k === 'DOT' ? '.' : k, k === 'CLR' ? 'clr' : '', cols[ci], rows[ri], 80, 52, k === 'DOT' ? 'Decimal point' : k)));
    ['PAGE', 'SETUP', 'INFO', 'RUN'].forEach((k, i) => mk(k, k, 'fn', 454, rows[i], 84, 50, k));
    document.querySelectorAll('[data-key]').forEach(el => {
      const k = el.dataset.key;
      el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) { } if (UI.phone) UI.tapFeel(); IN.press(k); });
      const up = () => IN.release(k);
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
      el.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') e.stopPropagation(); });
    });
  },
  layout() {
    const fit = document.getElementById('fit'), dev = document.getElementById('device'), scr = document.getElementById('screen');
    if (this.kiosk) {
      const vw = innerWidth, vh = innerHeight, s = Math.min(vw / W, vh / H);
      fit.style.width = vw + 'px'; fit.style.height = vh + 'px';
      dev.style.transform = 'none'; dev.style.width = vw + 'px'; dev.style.height = vh + 'px';
      Object.assign(scr.style, { position: 'fixed', width: Math.floor(W * s) + 'px', height: Math.floor(H * s) + 'px', left: Math.floor((vw - W * s) / 2) + 'px', top: Math.floor((vh - H * s) / 2) + 'px' });
      return;
    }
    Object.assign(scr.style, { position: '', width: '', height: '', left: '', top: '' });
    dev.style.width = ''; dev.style.height = '';
    if (this.phone) {
      const st = document.getElementById('stage'), vv = window.visualViewport, cs = getComputedStyle(document.body);
      const aw = (vv ? vv.width : innerWidth) - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const ah = (vv ? vv.height : innerHeight) - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      st.style.height = ah + 'px';
      const s = Math.min(aw / 540, ah / 1000);
      dev.style.transform = `scale(${s})`;
      fit.style.width = Math.floor(540 * s) + 'px'; fit.style.height = Math.floor(1000 * s) + 'px';
      scrollTo(0, 0);
      return;
    }
    const hint = document.getElementById('hint'), availW = document.getElementById('stage').clientWidth, availH = innerHeight - hint.offsetHeight - (document.getElementById('credit') ? document.getElementById('credit').offsetHeight + 8 : 0) - 28;
    const s = Math.min(availW / 540, availH / 1000, 1.25);
    dev.style.transform = `scale(${s})`;
    fit.style.width = Math.floor(540 * s) + 'px'; fit.style.height = Math.floor(1000 * s) + 'px';
  },
  toggleKiosk(force) {
    this.kiosk = force === undefined ? !this.kiosk : force;
    document.body.classList.toggle('kiosk', this.kiosk);
    if (this.kiosk && document.documentElement.requestFullscreen && force === undefined) document.documentElement.requestFullscreen().catch(() => { });
    if (!this.kiosk && document.fullscreenElement) document.exitFullscreen().catch(() => { });
    this.layout();
  },
  // Phones and tablets held like a phone: lock the page so taps can't zoom, scroll or select it.
  phoneSetup() {
    const coarse = matchMedia('(pointer: coarse)').matches, small = Math.min(screen.width, screen.height) <= 820;
    this.phone = coarse && small;
    if (!this.phone) return;
    document.documentElement.classList.add('phone'); document.body.classList.add('phone');
    const inHelp = e => e.target.closest && e.target.closest('#help');
    const stop = e => { if (!inHelp(e) && e.cancelable) e.preventDefault(); };
    document.addEventListener('touchmove', stop, { passive: false });
    document.addEventListener('touchstart', e => { if (e.touches.length > 1) stop(e); }, { passive: false });
    ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'contextmenu', 'selectstart'].forEach(n => document.addEventListener(n, stop, { passive: false }));
    let last = 0;
    document.addEventListener('touchend', e => { const n = Date.now(); if (n - last < 400 && !inHelp(e) && !(e.target.closest && e.target.closest('button:not(.k)'))) stop(e); last = n; }, { passive: false });
    // Android: go true full screen (no browser bars) on the first tap. iPhone uses Add to Home Screen instead.
    const full = () => {
      const d = document.documentElement, standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
      if (!standalone && !document.fullscreenElement && d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('portrait').catch(() => { }); } catch (_) { } }).catch(() => { });
    };
    addEventListener('pointerup', full, { once: true });
    if (window.visualViewport) visualViewport.addEventListener('resize', () => this.layout());
    addEventListener('orientationchange', () => setTimeout(() => this.layout(), 250));
    document.getElementById('phoneHelp').addEventListener('click', () => this.toggleHelp());
  },
  tapFeel() { try { if (navigator.vibrate && SHELL.settings.beep) navigator.vibrate(8); } catch (_) { } },
  toggleHelp() { const h = document.getElementById('help'); h.hidden = !h.hidden; },
};

function bootBrownBox() {
  SHELL.settings = Object.assign({ backlight: 3, ghost: true, theme: 0, beep: true, vol: 3, clock: false, h24: false }, STORE.get('settings', {}));
  const st = SHELL.settings, ok = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  if (!ok(st.vol, 6)) st.vol = 3; if (!ok(st.backlight, 4)) st.backlight = 3; if (!ok(st.theme, LCD.THEMES.length)) st.theme = 0;
  LCD.init(document.getElementById('lcd'));
  HOME.load();
  SHELL.applySettings();
  IN.handlers.push((k, d) => { if (d) MAIN.keyCount++; SHELL.key(k, d); });
  UI.phoneSetup();
  UI.buildKeys();
  document.getElementById('helpBtn').addEventListener('click', () => UI.toggleHelp());
  document.getElementById('kioskBtn').addEventListener('click', () => UI.toggleKiosk());
  document.getElementById('help').addEventListener('click', e => { if (e.target.id === 'help') UI.toggleHelp(); });
  addEventListener('pointerdown', () => SND.ensure(), { once: true });
  const q = new URLSearchParams(location.search), hash = location.hash.slice(1);
  if (q.has('kiosk') || hash === 'kiosk') UI.toggleKiosk(true);
  const app = q.get('app') || hash || null;
  const ag = ARCADE_GAMES.concat(ARCADE_GAMES2, ARCADE_GAMES3, ARCADE_GAMES4, EXTRA_GAMES).find(g => g.key === app), tl = TOOL_APPS.find(g => g.key === app);
  if (ag) { SHELL.go(ARCADE_GAMES4.includes(ag) ? GAMES_PAGE4 : ARCADE_GAMES3.includes(ag) ? GAMES_PAGE3 : ARCADE_GAMES2.includes(ag) ? GAMES_PAGE2 : GAMES_PAGE); SHELL.launch(ag.app()); }
  else if (tl) { SHELL.go(TOOLS_PAGE); SHELL.launch(tl.app()); }
  else SHELL.go(BOOT);
  UI.layout(); addEventListener('resize', () => UI.layout());
  requestAnimationFrame(loop);
}
function loop(ts) {
  const dt = Math.min(0.05, MAIN.last ? (ts - MAIN.last) / 1000 : 0.016); MAIN.last = ts;
  try {
    PAD.poll(); SHELL.update(dt); SHELL.draw(); LCD.present();
  } catch (err) {
    console.error(err); SHELL.fault(err);
  }
  MAIN.frames++; MAIN.fpsT += dt; if (MAIN.fpsT >= 1) { MAIN.fps = MAIN.frames / MAIN.fpsT; MAIN.frames = 0; MAIN.fpsT = 0; }
  requestAnimationFrame(loop);
}
window.BB = { G, FB, IN, SHELL, SIM, WEEVIL, DUSTER, HWY, WAGON, STACKER, ONLINE, ROCKS, DIGSAFE, HAIL, CALC, RADAR, RACER, EIGHTBALL, LAVA, FISHTANK, SKETCH, NET, DEMO, LIVE, LCD, MAIN };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootBrownBox); else bootBrownBox();

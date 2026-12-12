// ===== shared bits for the arcade games: display chrome, keys, pause/quit, results =====
'use strict';
function ROT90(s) { // rotate a sprite 90 degrees clockwise
  const w = s.h, h = s.w, d = new Uint8Array(w * h);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) d[x * w + (s.h - 1 - y)] = s.d[y * s.w + x];
  return { w, h, d };
}
// tractor facing up/right/down/left
SPRITES.tractorDir = [SPRITES.tractorRun];
for (let i = 1; i < 4; i++) SPRITES.tractorDir.push(ROT90(SPRITES.tractorDir[i - 1]));

function iconDown(cy) { // softkey tab with a down arrow
  iconBase(cy);
  G.fill(ICON_X + 8, cy - 9, 6, 9, 0);
  G.tri(ICON_X + 3, cy - 1, ICON_X + 11, cy + 9, ICON_X + 19, cy - 1, 0);
}
function iconText(cy, txt) { iconBase(cy); G.text(txt, ICON_X + 10, cy - 7, 'b', 0, 'center'); }
ICONS.down = iconDown;

const KIT = {
  // BRT / CLR (double-press to quit while playing) / PAGE pause. Returns true when the key was used.
  common(g, k, down) {
    if (k === 'BRT') { if (down) { SHELL.settings.backlight = (SHELL.settings.backlight + 1) % 4; SHELL.applySettings(); SHELL.saveSettings(); } return true; }
    if (!down) return false;
    if (k === 'CLR') {
      if (g.state !== 'play' || g.quitArm > 0) { SHELL.exitApp(); return true; }
      g.quitArm = 2; return true;
    }
    if (k === 'PAGE' && g.state === 'play') { g.paused = !g.paused; if (g.onPause) g.onPause(g.paused); return true; }
    return false;
  },
  tick(g, dt) { g.t += dt; if (g.quitArm > 0) g.quitArm -= dt; },
  overlays(g) {
    if (g.paused) { G.fill(50, 132, 140, 44, 0); G.rect(50, 132, 140, 44); G.rect(52, 134, 136, 40); G.text('PAUSED', 120, 138, 'b', 1, 'center'); G.text('PAGE to resume', 120, 156, 's', 1, 'center'); }
    if (g.quitArm > 0) { G.fill(36, 196, 168, 22, 0); G.rect(36, 196, 168, 22); G.text('CLR again to quit', 120, 200, 'm', 1, 'center'); }
  },
  hi(key) { return STORE.get('hi.' + key, 0); },
  saveHi(key, score) { if (score > STORE.get('hi.' + key, 0)) { STORE.set('hi.' + key, score); return true; } return false; },
  // label next to a softkey + its icon
  soft(i, label, icon, label2) {
    const cy = SK_Y(i);
    if (label) { G.textBg(label, ICON_X - 4, label2 ? cy - 14 : cy - 6, 's', 'right'); if (label2) G.textBg(label2, ICON_X - 4, cy, 's', 'right'); }
    if (typeof icon === 'string' && ICONS[icon]) ICONS[icon](cy); else if (icon) iconText(cy, icon);
  },
  // the RUN-page lightbar, value -1..1 (0 = centered)
  lightbar(x, y, segs, v, segw = 10) {
    const mid = (segs - 1) / 2, lit = Math.round(clamp(v, -1, 1) * mid);
    for (let s = 0; s < segs; s++) {
      const xx = x + s * segw, d = s - mid;
      const on = d === 0 || (lit !== 0 && Math.sign(d) === Math.sign(lit) && Math.abs(d) <= Math.abs(lit));
      if (d === 0) G.fill(xx + 1, y, segw - 2, 9, 1); else if (on) G.fill(xx + 2, y + 2, segw - 4, 5, 1); else G.rect(xx + 2, y + 2, segw - 4, 5);
    }
  },
  // a horizontal "time" bar made of lightbar segments, v 0..1
  segbar(x, y, segs, v, segw = 8) { const n = Math.ceil(clamp(v, 0, 1) * segs); for (let s = 0; s < segs; s++) s < n ? G.fill(x + s * segw + 1, y, segw - 2, 7, 1) : G.rect(x + s * segw + 1, y, segw - 2, 7); },
  valueRow(label, val, x, y, w) { G.text(label, x, y, 's'); G.text(String(val), x + w, y + 10, 'b', 1, 'right'); G.hline(x, x + w, y + 25); },
  title(name1, name2, lines, hi, t) {
    G.clear(0); header('ARCADE', 'PAGE 1');
    G.text(name1, 120, 32, 'l', 1, 'center'); if (name2) G.text(name2, 120, 54, 'l', 1, 'center');
    const y0 = name2 ? 82 : 62; G.hline(36, 204, y0); G.hline(36, 204, y0 + 2);
    return y0 + 10;
  },
  titleFooter(hi, t) {
    if (((t * 2) | 0) % 2 === 0) { G.text('Press', 52, 278, 'm'); boxed('RUN', 94, 277, 'm'); G.text('or 5 to start', 132, 278, 'm'); }
    G.text('HIGH SCORE  ' + hi, 120, 300, 's', 1, 'center');
  },
  results(title, cause, rows, newHi, t) {
    G.clear(0); header('ARCADE', 'RESULTS');
    G.text(title, 120, 34, 'l', 1, 'center');
    let y = cause ? wrapText(cause, 16, 66, 208, 'm', 15) + 6 : 70;
    rows.forEach(([k, v]) => { G.text(k, 20, y, 'm'); G.text(String(v), 220, y, 'b', 1, 'right'); G.hline(20, 220, y + 17); for (let x = 20; x < 220; x += 2) G.px(x, y + 17, 0); y += 22; });
    if (newHi) G.label('NEW HIGH SCORE', 120, y + 8, 'b', 'center');
    if (t > 1.2 && ((t * 2) | 0) % 2 === 0) G.text('Press any key', 120, 292, 'm', 1, 'center');
  },
};

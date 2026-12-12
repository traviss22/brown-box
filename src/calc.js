// ===== CALCULATOR — 7-segment readout, adding-machine tape, operations on the softkeys =====
'use strict';
const SEG = { // segments a b c d e f g
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
  '-': 'g', 'E': 'afged', 'r': 'eg', 'o': 'cdeg', ' ': '',
};
function seg7(ch, x, y, w = 14, h = 30, t = 3) {
  const s = SEG[ch] || '', m = Math.floor(h / 2);
  if (s.includes('a')) G.fill(x + t, y, w - 2 * t, t, 1);
  if (s.includes('g')) G.fill(x + t, y + m - Math.floor(t / 2), w - 2 * t, t, 1);
  if (s.includes('d')) G.fill(x + t, y + h - t, w - 2 * t, t, 1);
  if (s.includes('f')) G.fill(x, y + t, t, m - t - 1, 1);
  if (s.includes('b')) G.fill(x + w - t, y + t, t, m - t - 1, 1);
  if (s.includes('e')) G.fill(x, y + m + 1, t, h - m - t - 1, 1);
  if (s.includes('c')) G.fill(x + w - t, y + m + 1, t, h - m - t - 1, 1);
}
// draw a number string right-aligned in 7-seg; '.' attaches to the previous digit
function seg7Text(str, right, y) {
  const cells = []; for (const ch of str) { if (ch === '.' && cells.length) cells[cells.length - 1].dot = true; else cells.push({ ch, dot: false }); }
  let x = right - cells.length * 17;
  for (const c of cells) { seg7(c.ch, x, y); if (c.dot) G.fill(x + 15, y + 27, 3, 3, 1); x += 17; }
}
const CALC_MAX = 10; // digits (plus a sign) so the readout fits the window
function calcFmt(v) {
  if (!isFinite(v) || Math.abs(v) >= 1e10) return null;
  if (v === 0) return '0';
  let s = '';
  for (let p = CALC_MAX; p >= 1; p--) { s = String(Number(v.toPrecision(p))); if (s.replace(/[-.]/g, '').length <= CALC_MAX && !s.includes('e')) break; }
  if (s.includes('e')) s = '0'; // too small to show
  return s;
}
// State: cur = what's shown; acc/op = pending operation; entered = an operand was supplied since the operator;
// newEntry = the next digit starts a fresh number instead of appending.
const CALC = {
  page: 0,
  start() { this.reset(); this.mem = 0; this.tape = []; this.page = 0; this.clrT = -9; this.lastClr = false; this.t = 0; },
  stop() { },
  reset() { this.cur = '0'; this.acc = null; this.op = null; this.entered = false; this.newEntry = true; this.err = false; this.lastOp = null; this.lastVal = null; },
  num() { return parseFloat(this.cur) || 0; },
  setResult(v) { const s = calcFmt(v); if (s === null) { this.err = true; this.cur = 'Error'; SND.tone(300, 0.2); return false; } this.cur = s; return true; },
  apply(a, op, b) { if (op === '+') return a + b; if (op === '-') return a - b; if (op === '*') return a * b; if (op === '/') return b === 0 ? NaN : a / b; return b; },
  print(val, sym, total = false) { this.tape.push({ v: val, s: total ? '*' : sym === '*' ? 'x' : sym }); if (this.tape.length > 40) this.tape.shift(); },
  key(k, down) {
    if (k === 'BRT') { if (down) { SHELL.settings.backlight = (SHELL.settings.backlight + 1) % 4; SHELL.applySettings(); SHELL.saveSettings(); } return; }
    if (!down) return;
    if (k === 'SETUP' || k === 'INFO') { SHELL.exitApp(TOOLS_PAGE); return; }
    SND.click();
    if (k === 'CLR') { this.clear(); this.lastClr = true; return; }
    this.lastClr = false;
    if (this.err) return;
    if (k === 'PAGE' || k === 'G') { this.page ^= 1; return; }
    if (/^\d$/.test(k)) return this.digit(k);
    if (k === 'DOT') return this.digit('.');
    if (k === 'RUN') return this.equals();
    const i = SOFT.indexOf(k); if (i < 0) return;
    const act = (this.page === 0 ? ['+', '-', '*', '/', '=', 'neg'] : ['%', 'sqrt', 'neg', 'm+', 'mr', 'mc'])[i];
    const useAsEntry = () => { this.entered = true; this.newEntry = true; };
    if ('+-*/'.includes(act)) this.operator(act);
    else if (act === '=') this.equals();
    else if (act === 'neg') {
      if (this.newEntry && this.op && !this.entered) { this.cur = '-0'; this.newEntry = false; this.entered = true; } // start a negative number
      else if (this.cur !== '0') { this.cur = this.cur.startsWith('-') ? this.cur.slice(1) : '-' + this.cur; this.entered = true; }
    }
    else if (act === '%') { let v = this.num(); v = (this.op === '+' || this.op === '-') && this.acc !== null ? this.acc * v / 100 : v / 100; if (this.setResult(v)) useAsEntry(); }
    else if (act === 'sqrt') { const v = this.num(); if (v < 0) { this.err = true; this.cur = 'Error'; return; } if (this.setResult(Math.sqrt(v))) useAsEntry(); }
    else if (act === 'm+') { this.mem += this.num(); this.newEntry = true; this.print(calcFmt(this.num()), 'M+'); }
    else if (act === 'mr') { if (this.setResult(this.mem)) useAsEntry(); }
    else if (act === 'mc') { this.mem = 0; }
  },
  digit(d) {
    if (this.newEntry) { this.cur = '0'; this.newEntry = false; }
    this.entered = true;
    if (d === '.') { if (!this.cur.includes('.')) this.cur += '.'; return; }
    if (this.cur.replace(/[-.]/g, '').length >= CALC_MAX) return;
    this.cur = this.cur === '0' ? d : this.cur === '-0' ? '-' + d : this.cur + d;
  },
  operator(op) {
    const v = this.num();
    if (this.op && this.entered) { const r = this.apply(this.acc, this.op, v); this.print(calcFmt(v), op); if (!this.setResult(r)) return; this.acc = r; }
    else if (this.op === null) { this.acc = v; this.print(calcFmt(v), op); }
    else if (this.tape.length) this.tape[this.tape.length - 1].s = op === '*' ? 'x' : op; // changed the operator before the next number
    this.op = op; this.entered = false; this.newEntry = true;
  },
  equals() {
    let r;
    if (this.op) {
      const v = this.entered ? this.num() : this.acc;
      r = this.apply(this.acc, this.op, v);
      this.print(calcFmt(v), '='); this.lastOp = this.op; this.lastVal = v;
    } else if (this.lastOp && this.acc !== null) { // repeat the last operation (on the new entry if one was typed)
      const base = this.entered ? this.num() : this.acc;
      if (this.entered) this.print(calcFmt(base), '');
      r = this.apply(base, this.lastOp, this.lastVal); this.print(calcFmt(this.lastVal), this.lastOp);
    } else { this.acc = this.num(); this.entered = false; this.newEntry = true; return; }
    if (!this.setResult(r)) return;
    this.print(this.cur, '*', true); this.acc = r; this.op = null; this.entered = false; this.newEntry = true;
  },
  clear() {
    const quick = this.t - this.clrT < 0.6;
    if (this.err || quick || (this.lastClr && this.cur === '0') || (this.cur === '0' && this.newEntry && !this.op)) { // all clear
      if (this.acc !== null || this.op || this.err) this.print('', 'C');
      this.reset(); this.clrT = -9; return;
    }
    if (!this.newEntry && this.cur.length > 1 && !(this.cur.length === 2 && this.cur.startsWith('-'))) this.cur = this.cur.slice(0, -1);
    else { this.cur = '0'; this.newEntry = true; }
    this.clrT = this.t;
  },
  update(dt) { this.t += dt; },
  draw() {
    header('TOOLS', this.page ? 'FN 2' : 'FN 1', 'Calculator');
    // readout window: 11 digit cells (10 digits + sign) fit inside it
    G.rect(2, 26, 206, 58); G.rect(3, 27, 204, 56);
    seg7Text(this.err ? 'Error' : this.cur, 201, 33);
    const ind = []; if (this.mem) ind.push('MEM'); if (this.op) ind.push({ '+': '+', '-': '-', '*': 'x', '/': '/' }[this.op]); if (this.err) ind.push('ERR');
    G.text(ind.join('  '), 8, 67, 's');
    // paper tape
    const tx0 = 8, tx1 = 202, ty0 = 90, ty1 = 236, lh = 15;
    G.vline(tx0 - 4, ty0, ty1); for (let y = ty0 + 4; y < ty1; y += 10) G.circle(tx0 - 1, y, 1);
    const rows = Math.floor((ty1 - ty0) / lh), lines = this.tape.slice(-rows);
    lines.forEach((l, i) => {
      const y = ty0 + i * lh + 1, sym = l.s;
      if (l.s === '*') { G.hline(110, tx1 - 22, y - 1); }
      G.text(l.v || '', tx1 - 24, y, l.s === '*' ? 'b' : 'm', 1, 'right'); G.text(sym, tx1 - 18, y, 'b');
    });
    if (!lines.length) G.text('Tape is empty', 105, 150, 's', 1, 'center');
    // softkeys
    const labels = this.page === 0 ? ['+', '-', 'x', '/', '=', '+/-'] : ['%', 'SQ', '+/-', 'M+', 'MR', 'MC'];
    labels.forEach((l, i) => calcKey(i, l));
    calcKey(6, 'Fn');
    // footer
    rule(240);
    G.text('CLR erase   CLR CLR all clear', 6, 246, 's');
    G.text('RUN =     PAGE / G more keys', 6, 260, 's');
    G.text('SETUP  back to Tools', 6, 274, 's');
    G.text('Mem ' + (calcFmt(this.mem) || '0'), 6, 294, 'b');
  },
};
function calcKey(i, label) {
  const cy = SK_Y(i); iconBase(cy);
  if (label === 'SQ') { const x = ICON_X + 3, y = cy - 6; G.line(x, y + 6, x + 3, y + 11, 0); G.line(x + 3, y + 11, x + 7, y - 1, 0); G.hline(x + 7, x + 16, y - 1, 0); G.line(x + 1, y + 6, x + 4, y + 11, 0); return; }
  G.text(label, ICON_X + 10, cy - (label.length > 1 ? 6 : 7), label.length > 1 ? 's' : 'b', 0, 'center');
}

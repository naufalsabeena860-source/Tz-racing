/* TZ Racing :: ui/keyboard.js — on-screen keyboard drawn on the canvas (works with touch, mouse and a physical keyboard) */
'use strict';

const Keyboard = {
  active: false, title: '', value: '', max: 20, allow: /./, cb: null, upper: false, shift: false, blink: 0,
  /* open({ title, value, max, allow: RegExp for ONE character, upper: force capitals, cb(value | null) }) */
  open(o) { this.active = true; this.title = o.title || ''; this.value = String(o.value || ''); this.max = o.max || 20; this.allow = o.allow || /./; this.upper = !!o.upper; this.cb = o.cb || null; this.shift = !!o.upper; this.hint = o.hint || ''; Input.typed.length = 0; },
  close() { this.active = false; this.cb = null; },
  done(ok) { const cb = this.cb, v = this.value; this.active = false; this.cb = null; if (cb) cb(ok ? v : null); },
  add(ch) { if (this.value.length >= this.max) return; if (this.upper) ch = ch.toUpperCase(); if (!this.allow.test(ch)) return; this.value += ch; },
  draw() {
    if (!this.active) return; const c = UI.ctx, W = UI.W, H = UI.H; UI.block = false; this.blink += 1 / 60;
    for (const k of Input.typed.splice(0)) { if (k === 'Enter') return this.done(true); if (k === 'Escape') return this.done(false); if (k === 'Backspace') this.value = this.value.slice(0, -1); else if (k.length === 1) this.add(k); }
    c.fillStyle = 'rgba(2,4,10,.82)'; c.fillRect(0, 0, W, H);
    const pw = 892, x = (W - pw) / 2, y0 = 70;
    UI.text(this.title.toUpperCase(), W / 2, y0 + 20, { size: 22, weight: 800, align: 'center', color: UI.C.dim });
    UI.panel(x, y0 + 36, pw, 84, { r: 16, stroke: UI.C.gold });
    const shown = this.value + (Math.floor(this.blink * 2) % 2 ? '_' : ' '); UI.text(shown, W / 2, y0 + 94, { size: 44, weight: 800, align: 'center', maxW: pw - 40, spacing: 1 });
    UI.text(this.value.length + ' / ' + this.max, x + pw - 16, y0 + 112, { size: 13, color: UI.C.dim, align: 'right', shadow: false });
    if (this.hint) UI.text(this.hint, W / 2, y0 + 148, { size: 15, color: UI.C.dim, align: 'center', shadow: false, weight: 600 });
    const rows = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'], kw = 80, kh = 56, gp = 8; let y = y0 + 166;
    const key = (kx, ky, w, label, o) => {
      o = o || {}; const dn = UI.down(kx, ky, w, kh); UI.rr(kx, ky + (dn ? 2 : 0), w, kh, 10); const g = c.createLinearGradient(0, ky, 0, ky + kh); g.addColorStop(0, o.c1 || 'rgba(70,80,108,.95)'); g.addColorStop(1, o.c2 || 'rgba(30,36,56,.95)'); c.fillStyle = g; c.fill(); c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,.25)'; c.stroke();
      UI.text(label, kx + w / 2, ky + kh / 2 + 9 + (dn ? 2 : 0), { size: o.size || 26, weight: 800, align: 'center', shadow: false });
      const hit = UI.tapped(kx, ky, w, kh); if (hit) A.click(); return hit;
    };
    rows.forEach((r, ri) => {
      const n = r.length + (ri === 3 ? 2 : 0), rw = n * kw + (n - 1) * gp; let kx = x + (pw - rw) / 2;
      for (const ch of r) { const lab = (this.shift || this.upper) && /[a-z]/.test(ch) ? ch.toUpperCase() : ch; if (key(kx, y, kw, lab)) this.add(lab); kx += kw + gp; }
      if (ri === 3) { if (key(kx, y, kw * 2 + gp, 'DEL', { size: 20, c1: 'rgba(120,50,50,.95)', c2: 'rgba(70,26,26,.95)' })) this.value = this.value.slice(0, -1); }
      y += kh + gp;
    });
    let kx = x; const bw = [96, 80, 80, 80, 80, 80], sym = ['-', '_', '.', ':', '/'];
    if (!this.upper) { if (key(kx, y, 96, this.shift ? 'abc' : 'ABC', { size: 20 })) this.shift = !this.shift; } kx += 96 + gp;
    for (const s of sym) { if (key(kx, y, 70, s)) this.add(s); kx += 70 + gp; }
    if (key(kx, y, 152, 'SPACE', { size: 18 })) this.add(' '); kx += 152 + gp;
    if (UI.btn(kx, y, 100, kh, 'OK', { primary: true, size: 22, skew: 6 }) || Input.hit('Enter')) this.done(true); kx += 100 + gp;
    if (UI.btn(kx, y, pw - (kx - x), kh, 'CANCEL', { size: 16, skew: 6 })) this.done(false);
  }
};

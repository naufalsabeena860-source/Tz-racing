/* TZ Racing :: ui/ui.js — immediate-mode canvas UI toolkit (no HTML/DOM menus): panels, buttons, bars, icons, text */
'use strict';

const UI = {
  W: 1280, H: 720, s: 1, ctx: null, block: false, t: 0, hot: null,
  C: { red: '#e3121a', red2: '#ff3b30', gold: '#ffc83a', cyan: '#35d0ff', green: '#3ddc84', ink: '#f4f6fb', dim: '#9aa3b5', pan: 'rgba(12,16,26,.74)', pan2: 'rgba(24,30,46,.82)', line: 'rgba(255,255,255,.12)' },
  FONT: '"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif',
  begin(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.max(2, Math.floor(canvas.clientWidth * dpr)), h = Math.max(2, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    this.ctx = canvas.getContext('2d'); this.canvas = canvas;
    this.s = h / 720; this.W = w / this.s; this.H = 720; Input.scale = canvas.clientHeight / 720;
    this.ctx.setTransform(this.s, 0, 0, this.s, 0, 0); this.ctx.clearRect(0, 0, this.W, this.H);
    this.block = false;
  },
  font(px, w, it) { return (it === false ? '' : 'italic ') + (w || 700) + ' ' + px + 'px ' + this.FONT; },
  text(str, x, y, o) {
    o = o || {}; const c = this.ctx; c.font = this.font(o.size || 20, o.weight || 700, o.italic);
    c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'alphabetic';
    if (o.spacing !== undefined) c.letterSpacing = o.spacing + 'px';
    if (o.maxW) { const w = c.measureText(str).width; if (w > o.maxW) { c.save(); c.translate(x, y); c.scale(o.maxW / w, 1); this._tx(str, 0, 0, o); c.restore(); if (o.spacing !== undefined) c.letterSpacing = '0px'; return; } }
    this._tx(str, x, y, o); if (o.spacing !== undefined) c.letterSpacing = '0px';
  },
  _tx(str, x, y, o) {
    const c = this.ctx;
    if (o.shadow !== false) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillText(str, x + 1.5, y + 2); }
    if (o.stroke) { c.lineWidth = o.stroke; c.strokeStyle = o.strokeColor || 'rgba(0,0,0,.8)'; c.lineJoin = 'round'; c.strokeText(str, x, y); }
    c.fillStyle = o.color || this.C.ink; c.fillText(str, x, y);
  },
  measure(str, size, weight) { this.ctx.font = this.font(size, weight || 700); return this.ctx.measureText(str).width; },
  rr(x, y, w, h, r) { const c = this.ctx; r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); },
  /* racing parallelogram */
  para(x, y, w, h, sk) { const c = this.ctx; sk = sk === undefined ? h * .22 : sk; c.beginPath(); c.moveTo(x + sk, y); c.lineTo(x + w, y); c.lineTo(x + w - sk, y + h); c.lineTo(x, y + h); c.closePath(); },
  panel(x, y, w, h, o) {
    o = o || {}; const c = this.ctx; this.rr(x, y, w, h, o.r === undefined ? 14 : o.r);
    const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, o.fill || this.C.pan2); g.addColorStop(1, o.fill2 || this.C.pan); c.fillStyle = g; c.fill();
    c.lineWidth = 1.2; c.strokeStyle = o.stroke || this.C.line; c.stroke();
    if (o.accent) { c.fillStyle = o.accent; this.rr(x, y + 10, 4, h - 20, 2); c.fill(); }
  },
  inRect(p, x, y, w, h) { return p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h; },
  down(x, y, w, h) { if (this.block) return false; for (const p of Input.ptr.values()) if (!p.used && this.inRect(p, x, y, w, h) && this.inRect({ x: p.sx, y: p.sy }, x, y, w, h)) return true; return false; },
  /* tap anywhere inside rect → consumes the tap */
  tapped(x, y, w, h) {
    if (this.block) return false;
    for (const q of Input.taps) if (!q.used && this.inRect({ x: q.sx, y: q.sy }, x, y, w, h) && this.inRect(q, x - 10, y - 10, w + 20, h + 20)) { q.used = true; return true; }
    return false;
  },
  btn(x, y, w, h, label, o) {
    o = o || {}; const c = this.ctx, dis = o.disabled, dn = !dis && this.down(x, y, w, h), k = dn ? .94 : 1, cy = y + h / 2;
    c.save(); c.translate(x + w / 2, cy); c.scale(k, k); c.translate(-x - w / 2, -cy);
    const pr = o.primary, col = o.color || (pr ? this.C.red : null);
    this.para(x, y, w, h, o.skew);
    const g = c.createLinearGradient(0, y, 0, y + h);
    if (dis) { g.addColorStop(0, 'rgba(70,76,90,.7)'); g.addColorStop(1, 'rgba(40,44,56,.7)'); }
    else if (col) { g.addColorStop(0, o.color2 || '#ff4a3f'); g.addColorStop(1, col); } else { g.addColorStop(0, 'rgba(60,70,96,.88)'); g.addColorStop(1, 'rgba(24,30,48,.9)'); }
    c.fillStyle = g; c.shadowColor = col && !dis ? col : 'rgba(0,0,0,.6)'; c.shadowBlur = dn ? 4 : 14; c.shadowOffsetY = 3; c.fill(); c.shadowBlur = 0; c.shadowOffsetY = 0;
    c.lineWidth = o.sel ? 3 : 1.2; c.strokeStyle = o.sel ? this.C.gold : 'rgba(255,255,255,.28)'; c.stroke();
    if (o.icon) this.icon(o.icon, x + (o.iconX || h * .5 + 8), cy, h * .46, dis ? '#778' : (o.iconColor || '#fff'));
    const tx = o.icon ? x + h + 6 : x + w / 2;
    if (o.sub) { this.text(label, tx, cy - 3, { size: o.size || 22, align: o.icon ? 'left' : 'center', color: dis ? '#99a' : '#fff', maxW: w - (o.icon ? h + 20 : 24) }); this.text(o.sub, tx, cy + 18, { size: 14, weight: 600, align: o.icon ? 'left' : 'center', color: o.subColor || this.C.dim, shadow: false, maxW: w - (o.icon ? h + 20 : 24) }); }
    else this.text(label, tx, cy + (o.size || 22) * .35, { size: o.size || 22, align: o.icon ? 'left' : 'center', color: dis ? '#99a' : '#fff', maxW: w - (o.icon ? h + 24 : 28) });
    c.restore();
    const hit = !dis && this.tapped(x, y, w, h); if (hit) A.click(); return hit;
  },
  /* small round icon button */
  ibtn(x, y, r, icon, o) {
    o = o || {}; const c = this.ctx, dn = this.down(x - r, y - r, r * 2, r * 2);
    c.beginPath(); c.arc(x, y, r * (dn ? .92 : 1), 0, 7); c.fillStyle = o.fill || 'rgba(14,18,30,.66)'; c.fill(); c.lineWidth = 2; c.strokeStyle = o.stroke || 'rgba(255,255,255,.35)'; c.stroke();
    this.icon(icon, x, y, r * .95, o.color || '#fff');
    const hit = this.tapped(x - r, y - r, r * 2, r * 2); if (hit) A.click(); return hit;
  },
  bar(x, y, w, h, v, col, bg) {
    const c = this.ctx; this.rr(x, y, w, h, h / 2); c.fillStyle = bg || 'rgba(255,255,255,.12)'; c.fill();
    if (v > .001) { this.rr(x, y, Math.max(h, w * clamp(v, 0, 1)), h, h / 2); const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, col || this.C.cyan); g.addColorStop(1, col || this.C.cyan); c.fillStyle = g; c.fill(); }
  },
  chip(x, y, str, o) {
    o = o || {}; const w = this.measure(str, o.size || 18) + 28 + (o.icon ? 24 : 0), h = 34, c = this.ctx;
    this.rr(x, y, w, h, 17); c.fillStyle = o.bg || 'rgba(10,14,24,.72)'; c.fill(); c.strokeStyle = o.stroke || 'rgba(255,255,255,.2)'; c.lineWidth = 1.2; c.stroke();
    if (o.icon) this.icon(o.icon, x + 20, y + h / 2, 14, o.iconColor || this.C.gold);
    this.text(str, x + (o.icon ? 38 : 14), y + 23, { size: o.size || 18, color: o.color || '#fff' }); return w;
  },
  /* vector icons, centred at (x,y), size = radius-ish */
  icon(n, x, y, s, col) {
    const c = this.ctx; c.save(); c.translate(x, y); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = Math.max(2, s * .16); c.lineCap = c.lineJoin = 'round';
    const P = (...a) => { c.beginPath(); for (let i = 0; i < a.length; i += 2) i ? c.lineTo(a[i] * s, a[i + 1] * s) : c.moveTo(a[i] * s, a[i + 1] * s); };
    switch (n) {
      case 'coin': c.beginPath(); c.arc(0, 0, s * .9, 0, 7); c.fillStyle = '#ffc83a'; c.fill(); c.lineWidth = s * .12; c.strokeStyle = '#b8860b'; c.stroke(); c.fillStyle = '#b8860b'; c.font = this.font(s * 1.2, 900, false); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 0, s * .06); break;
      case 'pause': c.fillRect(-s * .55, -s * .7, s * .4, s * 1.4); c.fillRect(s * .15, -s * .7, s * .4, s * 1.4); break;
      case 'play': P(-.5, -.75, .75, 0, -.5, .75); c.closePath(); c.fill(); break;
      case 'left': P(.4, -.7, -.4, 0, .4, .7); c.stroke(); break;
      case 'right': P(-.4, -.7, .4, 0, -.4, .7); c.stroke(); break;
      case 'close': P(-.6, -.6, .6, .6); c.stroke(); P(.6, -.6, -.6, .6); c.stroke(); break;
      case 'check': P(-.7, 0, -.2, .55, .75, -.55); c.stroke(); break;
      case 'lock': c.fillRect(-s * .6, -s * .1, s * 1.2, s * .85); c.beginPath(); c.arc(0, -s * .1, s * .42, Math.PI, 0); c.stroke(); break;
      case 'cam': c.strokeRect(-s * .8, -s * .45, s * 1.6, s * .95); c.beginPath(); c.arc(0, s * .03, s * .3, 0, 7); c.stroke(); break;
      case 'reset': c.beginPath(); c.arc(0, 0, s * .6, -.6, 4.9); c.stroke(); P(.35, -.85, .75, -.35, .1, -.25); c.fill(); break;
      case 'map': P(-.8, -.6, -.3, -.8, .3, -.6, .8, -.8, .8, .6, .3, .8, -.3, .6, -.8, .8); c.closePath(); c.stroke(); P(-.3, -.8, -.3, .6); c.stroke(); P(.3, -.6, .3, .8); c.stroke(); break;
      case 'gear': for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4); c.fillRect(-s * .13, -s * .85, s * .26, s * .3); c.restore(); } c.beginPath(); c.arc(0, 0, s * .55, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, s * .2, 0, 7); c.fill(); break;
      case 'flag': P(-.6, .8, -.6, -.8); c.stroke(); c.fillRect(-s * .55, -s * .8, s * 1.3, s * .8); c.fillStyle = '#000'; c.fillRect(-s * .55, -s * .8, s * .43, s * .4); c.fillRect(s * .32, -s * .8, s * .43, s * .4); c.fillRect(-s * .12, -s * .4, s * .44, s * .4); break;
      case 'mount': P(-.95, .7, -.2, -.6, .2, .05, .5, -.3, .95, .7); c.closePath(); c.fill(); break;
      case 'car': P(-.95, .35, -.8, -.05, -.4, -.12, -.15, -.5, .35, -.5, .6, -.12, .9, -.05, .95, .35); c.closePath(); c.fill(); c.fillStyle = '#10131c'; c.beginPath(); c.arc(-.5 * s, .38 * s, s * .22, 0, 7); c.arc(.5 * s, .38 * s, s * .22, 0, 7); c.fill(); break;
      case 'wrench': c.save(); c.rotate(-.8); c.fillRect(-s * .12, -s * .4, s * .24, s * 1.25); c.beginPath(); c.arc(0, -s * .5, s * .42, 0, 7); c.fill(); c.fillStyle = '#10131c'; c.fillRect(-s * .14, -s * .95, s * .28, s * .5); c.restore(); break;
      case 'shop': P(-.8, -.2, -.6, -.8, .6, -.8, .8, -.2); c.closePath(); c.fill(); c.fillRect(-s * .65, -s * .1, s * 1.3, s * .9); c.fillStyle = '#10131c'; c.fillRect(-s * .18, s * .25, s * .36, s * .55); break;
      case 'trophy': P(-.55, -.8, .55, -.8, .45, .05, .1, .3, .1, .6, .45, .8, -.45, .8, -.1, .6, -.1, .3, -.45, .05); c.closePath(); c.fill(); break;
      case 'flame': P(0, -.95, .55, -.1, .5, .5, 0, .9, -.5, .5, -.4, -.05, -.15, .15); c.closePath(); c.fill(); break;
      case 'star': { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * .4 : s * .95; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); break; }
      case 'sound': P(-.8, -.25, -.4, -.25, .05, -.65, .05, .65, -.4, .25, -.8, .25); c.closePath(); c.fill(); c.beginPath(); c.arc(.15 * s, 0, s * .45, -.9, .9); c.stroke(); break;
      case 'bolt': P(.2, -.95, -.55, .1, -.05, .1, -.2, .95, .55, -.15, .05, -.15); c.closePath(); c.fill(); break;
      case 'pin': c.beginPath(); c.arc(0, -s * .2, s * .55, 0, 7); c.fill(); P(-.45, 0, 0, .95, .45, 0); c.fill(); break;
      case 'drift': c.beginPath(); c.arc(0, 0, s * .75, .5, 4.2); c.stroke(); P(-.35, -.75, -.9, -.35, -.2, -.25); c.fill(); break;
      case 'timer': c.beginPath(); c.arc(0, s * .1, s * .7, 0, 7); c.stroke(); P(0, .1, 0, -.4); c.stroke(); P(0, .1, .35, .3); c.stroke(); c.fillRect(-s * .2, -s * .95, s * .4, s * .2); break;
      case 'speed': c.beginPath(); c.arc(0, s * .25, s * .8, Math.PI, 0); c.stroke(); P(0, .25, .45, -.35); c.stroke(); c.beginPath(); c.arc(0, s * .25, s * .12, 0, 7); c.fill(); break;
      case 'gate': c.beginPath(); c.arc(0, 0, s * .75, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, s * .35, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, s * .1, 0, 7); c.fill(); break;
      case 'cross': P(-.65, -.65, .65, .65); c.stroke(); P(.65, -.65, -.65, .65); c.stroke(); c.beginPath(); c.arc(0, 0, s * .85, 0, 7); c.stroke(); break;
      case 'users': c.beginPath(); c.arc(-.38 * s, -.35 * s, s * .3, 0, 7); c.fill(); c.beginPath(); c.arc(.42 * s, -.28 * s, s * .26, 0, 7); c.fill(); P(-.95, .75, -.85, .2, -.4, .05, .1, .2, .2, .75); c.closePath(); c.fill(); P(.2, .75, .28, .3, .6, .15, .95, .3, .95, .75); c.closePath(); c.fill(); break;
      case 'chat': UI.rr(-s * .9, -s * .7, s * 1.8, s * 1.15, s * .3); c.fill(); P(-.35, .4, -.55, .9, .05, .4); c.closePath(); c.fill(); break;
      case 'globe': c.beginPath(); c.arc(0, 0, s * .8, 0, 7); c.stroke(); c.beginPath(); c.ellipse(0, 0, s * .32, s * .8, 0, 0, 7); c.stroke(); P(-.8, 0, .8, 0); c.stroke(); break;
      default: c.beginPath(); c.arc(0, 0, s * .7, 0, 7); c.fill();
    }
    c.restore();
  },
  /* horizontal drag on a rect; returns pixels dragged this frame (and keeps pointer owned) */
  drag(x, y, w, h) {
    if (this.block) return 0; let d = 0;
    for (const p of Input.ptr.values()) if (!p.used && this.inRect({ x: p.sx, y: p.sy }, x, y, w, h) && p.dx !== undefined) { if (p.moved > 10) { d += p.dx; p.dx = 0; p.dragging = true; } }
    return d;
  },
  vignette(a) { const c = this.ctx, g = c.createRadialGradient(this.W / 2, 360, 200, this.W / 2, 360, Math.max(this.W, 720) * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (a || .55) + ')'); c.fillStyle = g; c.fillRect(0, 0, this.W, this.H); },
  shade(x0, a0, x1, a1) { const c = this.ctx, g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(4,7,14,' + a0 + ')'); g.addColorStop(1, 'rgba(4,7,14,' + a1 + ')'); c.fillStyle = g; c.fillRect(0, 0, this.W, this.H); },
  title(str, x, y, sub) {
    this.text(str, x, y, { size: 46, weight: 900, spacing: 1 }); const c = this.ctx; c.fillStyle = this.C.red; c.fillRect(x, y + 12, 90, 5);
    if (sub) this.text(sub, x, y + 42, { size: 18, color: this.C.dim, weight: 600, shadow: false });
  }
};

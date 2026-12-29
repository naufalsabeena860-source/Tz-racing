/* TZ Racing :: game/input.js — multi-touch + mouse + keyboard */
'use strict';

const Input = {
  ptr: new Map(), keys: {}, typed: [], taps: [], wheel: 0, tilt: 0, scale: 1, ox: 0, oy: 0,
  init(canvas) {
    this.c = canvas;
    const pos = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / this.scale, (e.clientY - r.top) / this.scale]; };
    canvas.addEventListener('pointerdown', e => { e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (_) {} const p = pos(e); this.ptr.set(e.pointerId, { id: e.pointerId, x: p[0], y: p[1], sx: p[0], sy: p[1], t: performance.now(), used: null, moved: 0 }); A.init(); });
    canvas.addEventListener('pointermove', e => { const q = this.ptr.get(e.pointerId); if (!q) { const p = pos(e); this.hover = p; return; } const p = pos(e); q.moved += Math.hypot(p[0] - q.x, p[1] - q.y); q.dx = p[0] - q.x; q.dy = p[1] - q.y; q.x = p[0]; q.y = p[1]; });
    const up = e => { const q = this.ptr.get(e.pointerId); if (!q) return; this.ptr.delete(e.pointerId); q.up = true; if (q.moved < 14 * 1 && performance.now() - q.t < 600) this.taps.push(q); this.ups.push(q); };
    this.ups = [];
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('wheel', e => { this.scroll = (this.scroll || 0) + e.deltaY; e.preventDefault(); }, { passive: false });
    window.addEventListener('keydown', e => { if (e.key && e.key !== 'Unidentified') this.typed.push(e.key); if (e.repeat) return; this.keys[e.code] = true; this.pressed = this.pressed || {}; this.pressed[e.code] = true; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); A.init(); });
    window.addEventListener('keyup', e => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });
    if (window.DeviceOrientationEvent) window.addEventListener('deviceorientation', e => {
      const o = screen.orientation && screen.orientation.angle !== undefined ? screen.orientation.angle : (window.orientation || 0);
      let t = (o === 90 || o === -270) ? -e.beta : (o === 270 || o === -90) ? e.beta : -e.gamma; if (t === null || isNaN(t)) t = 0; this.tilt = clamp(t / 28, -1, 1);
    });
    this.pressed = {};
  },
  key(code) { return !!this.keys[code]; },
  hit(code) { const v = this.pressed[code]; this.pressed[code] = false; return !!v; },
  endFrame() { this.typed.length = 0; this.taps.length = 0; this.ups.length = 0; this.scroll = 0; this.pressed = {}; }
};

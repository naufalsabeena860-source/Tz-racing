/* TZ Racing :: core/textures.js — procedural textures (no image files needed) */
'use strict';

const TexGen = {
  canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; },
  pixels(w, h, fn) {
    const c = this.canvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4, p = fn(i / w, j / h, i, j);
      d[o] = clamp(p[0], 0, 1) * 255; d[o+1] = clamp(p[1], 0, 1) * 255; d[o+2] = clamp(p[2], 0, 1) * 255; d[o+3] = p.length > 3 ? clamp(p[3], 0, 1) * 255 : 255;
    }
    x.putImageData(im, 0, 0); return c;
  },
  /* road: u across (0..1), v along (one tile = 12 m). Edge lines, wheel wear, dashed centre line, cracks */
  asphalt() {
    const S = 512, c = this.pixels(S, S, (u, v) => {
      const n1 = pfbm(u*24, v*24, 24, 4), n2 = hash2(Math.floor(u*S), Math.floor(v*S));
      let g = .15 + n1*.07 + (n2 - .5)*.045;
      const wear = smooth(.16,.24,u)*(1-smooth(.34,.42,u)) + smooth(.58,.66,u)*(1-smooth(.76,.84,u));
      g -= wear*.028;
      let col = [g, g, g*1.03];
      const edge = (u > .05 && u < .068) || (u > .932 && u < .95);
      const dash = Math.abs(u - .5) < .007 && (v % 1) < .42;
      const dbl = false;
      if (edge || dash) { const k = .62 + pfbm(u*60, v*60, 60, 2)*.32 - (n2 > .93 ? .25 : 0); col = [k, k*.98, k*.92]; }
      return col;
    });
    const x = c.getContext('2d'); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 1.3;
    const R = rng(5);
    for (let k = 0; k < 9; k++) { let px = R()*S, py = R()*S; x.beginPath(); x.moveTo(px, py); for (let s = 0; s < 6; s++) { px += (R()-.5)*50; py += (R()-.2)*50; x.lineTo(px, py); } x.stroke(); }
    x.fillStyle = 'rgba(0,0,0,.13)'; for (let k = 0; k < 6; k++) { x.beginPath(); x.ellipse(R()*S, R()*S, 14 + R()*30, 6 + R()*12, R()*3, 0, 7); x.fill(); }
    return c;
  },
  grass() {
    return this.pixels(256, 256, (u, v) => {
      const a = pfbm(u*16, v*16, 16, 4), b = pfbm(u*64, v*64, 64, 2), s = hash2(Math.floor(u*256), Math.floor(v*256));
      const g = .5 + (a - .5)*.9 + (b - .5)*.5 + (s - .5)*.25;
      return [.17 + g*.12, .34 + g*.2, .09 + g*.07];
    });
  },
  rock() {
    return this.pixels(256, 256, (u, v) => {
      const a = pfbm(u*8, v*14, 8, 4), r = 1 - Math.abs(pfbm(u*10 + 3, v*10, 10, 3)*2 - 1), s = hash2(Math.floor(u*256), Math.floor(v*256));
      const g = .3 + a*.3 + r*.18 + (s - .5)*.08;
      return [g*1.05, g, g*.93];
    });
  },
  macro() {
    return this.pixels(256, 256, (u, v) => [pfbm(u*4, v*4, 4, 4), pfbm(u*8 + 11, v*8, 8, 3), pfbm(u*32, v*32, 32, 2)]);
  },
  windows() {
    const c = this.canvas(128, 256), x = c.getContext('2d'), R = rng(7);
    x.fillStyle = '#30323b'; x.fillRect(0, 0, 128, 256);
    for (let gy = 0; gy < 32; gy++) for (let gx = 0; gx < 16; gx++) {
      const on = R() > .62, w = R();
      x.fillStyle = on ? (w > .7 ? '#bfe6ff' : w > .3 ? '#ffd27a' : '#fff1c9') : (w > .5 ? '#1d2a3a' : '#141a24');
      x.fillRect(gx*8+1, gy*8+1, 6, 5);
    }
    return c;
  },
  banner(text) {
    const c = this.canvas(1024, 128), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 1024, 0);
    g.addColorStop(0, '#7a0008'); g.addColorStop(.5, '#e3121a'); g.addColorStop(1, '#7a0008');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 64; i++) { x.fillStyle = i%2 ? '#fff' : '#111'; x.fillRect(i*16, 0, 16, 10); x.fillStyle = i%2 ? '#111' : '#fff'; x.fillRect(i*16, 118, 16, 10); }
    x.fillStyle = '#fff'; x.font = 'italic 900 92px "Arial Black",Impact,Arial'; x.textAlign = 'center'; x.shadowColor = '#000'; x.shadowBlur = 8;
    x.fillText(text || 'TZ RACING', 512, 98);
    return c;
  },
  sign(text, bg, fg, w, h) {
    w = w || 512; h = h || 128;
    const c = this.canvas(w, h), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(8, 8, w - 16, h - 16);
    x.fillStyle = fg; x.font = 'italic 900 ' + Math.floor(h * .56) + 'px "Arial Black",Impact,Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, w/2, h/2 + 4);
    return c;
  },
  plate() {
    const c = this.canvas(512, 128), x = c.getContext('2d');
    x.fillStyle = '#0a0a0a'; x.fillRect(0, 0, 512, 128);
    x.fillStyle = '#f5f5f0'; x.fillRect(8, 8, 496, 112);
    x.fillStyle = '#0b3d91'; x.fillRect(8, 8, 56, 112);
    x.fillStyle = '#fff'; x.font = 'bold 22px Arial'; x.textAlign = 'center'; x.fillText('IN', 36, 70);
    x.fillStyle = '#e3121a'; x.fillRect(64, 100, 440, 6);
    x.fillStyle = '#101010'; x.font = 'italic 900 78px "Arial Black",Impact,Arial'; x.fillText('TZ RACING', 288, 84);
    return c;
  },
  checker() {
    const c = this.canvas(256, 64), x = c.getContext('2d');
    for (let j = 0; j < 4; j++) for (let i = 0; i < 16; i++) { x.fillStyle = (i + j) % 2 ? '#f4f4f4' : '#141414'; x.fillRect(i * 16, j * 16, 16, 16); }
    return c;
  },
  glow(hard) {
    const c = this.canvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(hard ? .5 : .25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
  },
  ring() {
    const c = this.canvas(256, 256), x = c.getContext('2d');
    x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 10; x.beginPath(); x.arc(128, 128, 112, 0, 7); x.stroke();
    x.lineWidth = 3; x.beginPath(); x.arc(128, 128, 92, 0, 7); x.stroke();
    for (let i = 0; i < 24; i++) { const a = i/24*Math.PI*2; x.save(); x.translate(128, 128); x.rotate(a); x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(100, -2, 12, 4); x.restore(); }
    return c;
  },
  /* tiny light-grey asphalt-ish noise for plazas / pads */
  concrete() { return this.pixels(128, 128, (u, v) => { const g = .42 + pfbm(u*16, v*16, 16, 3)*.15 + (hash2(Math.floor(u*128), Math.floor(v*128)) - .5)*.06; return [g, g, g*.98]; }); }
};

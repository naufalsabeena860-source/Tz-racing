/* TZ Racing :: world/props.js — vegetation / rock templates and per-chunk scatter */
'use strict';

const Props = {
  tpl: null,
  windify(mb, minY, h) { for (let i = 0; i < mb.v.length; i += 11) { const y = mb.v[i + 1]; mb.v[i + 10] = y > minY ? clamp((y - minY) / h, 0, 1) : 0; } return mb; },
  init() {
    const T = {}, brown = [.26, .17, .1], g1 = [.07, .27, .1], g2 = [.1, .36, .12], g3 = [.14, .42, .13];
    // pine
    let m = new MB();
    m.cyl(.28, .16, 3.2, 6, brown);
    m.push().xf(M.T(0, 1.8, 0)).cyl(2.5, 0, 4.6, 8, g1, g1).pop();
    m.push().xf(M.T(0, 3.9, 0)).cyl(2.0, 0, 4.2, 8, g2, g2).pop();
    m.push().xf(M.T(0, 5.9, 0)).cyl(1.4, 0, 3.6, 8, g3, g3).pop();
    T.pine = this.windify(m, 1.6, 9).v;
    // taller dark spruce
    m = new MB();
    m.cyl(.3, .18, 3.6, 6, brown);
    m.push().xf(M.T(0, 2.2, 0)).cyl(2.1, 0, 5.2, 7, [.05, .2, .09], [.05, .2, .09]).pop();
    m.push().xf(M.T(0, 5.0, 0)).cyl(1.6, 0, 4.4, 7, [.06, .24, .1], [.06, .24, .1]).pop();
    m.push().xf(M.T(0, 7.4, 0)).cyl(1.0, 0, 3.8, 7, [.08, .28, .11], [.08, .28, .11]).pop();
    T.spruce = this.windify(m, 2, 12).v;
    // broadleaf
    m = new MB();
    m.cyl(.34, .22, 3, 6, [.3, .2, .12]);
    m.push().xf(M.T(0, 4.2, 0)).xf(M.S(2.5, 2.1, 2.5)).sphere(1, 9, 6, [.16, .42, .12]).pop();
    m.push().xf(M.T(1.1, 3.6, .5)).xf(M.S(1.7, 1.4, 1.7)).sphere(1, 8, 5, [.2, .48, .14]).pop();
    m.push().xf(M.T(-1.0, 3.9, -.6)).xf(M.S(1.6, 1.3, 1.6)).sphere(1, 8, 5, [.13, .38, .11]).pop();
    T.oak = this.windify(m, 2.6, 4).v;
    // palm: leaning trunk + 9 drooping fronds
    const trunk = new MB(); let px = 0, py = 0; const lean = .16;
    for (let i = 0; i < 5; i++) { trunk.push().xf(M.T(px, py, 0)).xf(M.RZ(-lean * .6)).cyl(.26 - i * .02, .22 - i * .02, 1.6, 6, [.46, .35, .22]).pop(); px += Math.sin(lean) * 1.5; py += 1.55; }
    trunk.push().xf(M.T(px, py - .1, 0));
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * Math.PI * 2 + .3, ca = Math.cos(a), sa = Math.sin(a), col = k % 2 ? [.12, .42, .13] : [.16, .5, .15];
      const pts = [[0, 0, 0], [ca * 1.6, .55, sa * 1.6], [ca * 3.1, .35, sa * 3.1], [ca * 4.2, -.7, sa * 4.2]];
      for (let s = 0; s < 3; s++) {
        const a0 = pts[s], a1 = pts[s + 1], w0 = s === 0 ? .15 : .5 - s * .12, w1 = .5 - (s + 1) * .15, qx = -sa, qz = ca;
        trunk.quad([a0[0] + qx * w0, a0[1], a0[2] + qz * w0], [a0[0] - qx * w0, a0[1], a0[2] - qz * w0], [a1[0] - qx * w1, a1[1], a1[2] - qz * w1], [a1[0] + qx * w1, a1[1], a1[2] + qz * w1], col);
      }
    }
    trunk.pop();
    for (let i = 0; i < trunk.v.length; i += 11) { const y = trunk.v[i + 1]; trunk.v[i + 10] = y > 5 ? clamp((y - 5) / 3, 0, 1) : (y / 5) * .25; }
    T.palm = trunk.v;
    // rocks
    const rock = (s, c) => { const r = new MB(); r.xf(M.S(s[0], s[1], s[2])).sphere(1, 7, 5, c); return r.v; };
    T.rock1 = rock([1.6, 1.0, 1.3], [.42, .4, .38]); T.rock2 = rock([2.4, 1.5, 2.0], [.36, .35, .34]); T.rock3 = rock([3.8, 2.6, 3.3], [.33, .32, .31]);
    // desert: saguaro cactus, sandstone boulders, dry shrub
    m = new MB(); { const g = [.2, .45, .2], g2 = [.24, .52, .22];
      m.cyl(.42, .36, 5.4, 8, g, g2); m.push().xf(M.T(0, 5.4, 0)).sphere(.42, 8, 4, g2).pop();
      m.push().xf(M.T(.4, 2.4, 0)).xf(M.RZ(-Math.PI / 2)).cyl(.26, .26, 1.4, 7, g).pop(); m.push().xf(M.T(1.7, 2.1, 0)).cyl(.26, .24, 2.6, 7, g, g2).pop();
      m.push().xf(M.T(-.4, 3.3, 0)).xf(M.RZ(Math.PI / 2)).cyl(.24, .24, 1.2, 7, g).pop(); m.push().xf(M.T(-1.5, 3.1, 0)).cyl(.24, .22, 2, 7, g, g2).pop(); }
    T.cactus = this.windify(m, 6, 1).v;
    const rockD = (s, c) => { const r = new MB(); r.xf(M.S(s[0], s[1], s[2])).sphere(1, 7, 5, c); return r.v; };
    T.rockD1 = rockD([1.8, 1.3, 1.5], [.66, .36, .2]); T.rockD2 = rockD([3.0, 2.4, 2.5], [.6, .31, .17]); T.rockD3 = rockD([5.2, 4.2, 4.4], [.55, .27, .15]);
    m = new MB(); m.xf(M.T(0, .35, 0)).xf(M.S(1.1, .6, 1.1)).sphere(1, 6, 4, [.55, .45, .24]); T.bushD = this.windify(m, .05, .6).v;
    // snowy fir
    m = new MB(); m.cyl(.3, .18, 3.6, 6, brown);
    m.push().xf(M.T(0, 2.2, 0)).cyl(2.3, 0, 5.2, 7, [.1, .28, .15], [.1, .28, .15]).pop(); m.push().xf(M.T(0, 2.9, 0)).cyl(1.9, 0, 1.4, 7, [.9, .93, .98], [.9, .93, .98]).pop();
    m.push().xf(M.T(0, 5.0, 0)).cyl(1.7, 0, 4.4, 7, [.12, .31, .16], [.12, .31, .16]).pop(); m.push().xf(M.T(0, 5.9, 0)).cyl(1.3, 0, 1.2, 7, [.92, .95, 1], [.92, .95, 1]).pop();
    m.push().xf(M.T(0, 7.4, 0)).cyl(1.0, 0, 3.8, 7, [.14, .34, .18], [.14, .34, .18]).pop(); m.push().xf(M.T(0, 8.5, 0)).cyl(.7, 0, 2.6, 7, [.95, .97, 1], [.95, .97, 1]).pop();
    T.fir = this.windify(m, 2, 12).v;
    // bush / shrub
    m = new MB(); m.xf(M.T(0, .5, 0)).xf(M.S(1.3, .8, 1.3)).sphere(1, 7, 5, [.2, .45, .13]); T.bush = this.windify(m, .1, 1).v;
    this.tpl = T;
  },
  /* write template instance into array out */
  stamp(out, tpl, x, y, z, ry, sx, sy, sz, tint) {
    const c = Math.cos(ry), s = Math.sin(ry);
    for (let i = 0; i < tpl.length; i += 11) {
      const px = tpl[i] * sx, py = tpl[i + 1] * sy, pz = tpl[i + 2] * sz, nx = tpl[i + 3], ny = tpl[i + 4], nz = tpl[i + 5];
      out.push(px * c + pz * s + x, py + y, -px * s + pz * c + z, nx * c + nz * s, ny, -nx * s + nz * c,
        tpl[i + 6] * tint, tpl[i + 7] * tint, tpl[i + 8] * tint, tpl[i + 9], tpl[i + 10]);
    }
  },
  /* build scatter for a chunk → mesh (or null) */
  buildChunk(gl, ch, W, density) {
    const T = this.tpl, out = [], R = rng(ch.cx * 7919 + ch.cz * 104729 + 17), size = WD.CH * WD.CELL, x0 = ch.x - size / 2, z0 = ch.z - size / 2;
    const rq = {}, nrm = [0, 0, 0], town = WD.town, bio = [0, 0];
    const n = Math.round(95 * density);
    for (let k = 0; k < n; k++) {
      const x = x0 + R() * size, z = z0 + R() * size, h = W.T.h(x, z), forest = fbm(x * .011 + 4, z * .011, 3);
      if (h < 1.2 || h > 205) continue;
      if (Math.hypot(x - town.x, z - town.z) < town.r - 20 && z > 700) continue;
      if (Math.hypot(x - WD.plaza.x, z - WD.plaza.z) < WD.plaza.r + 10) continue;
      if (Places.blocked(x, z)) continue;
      W.T.normal(x, z, nrm); const slope = nrm[1];
      W.T.bio(x, z, bio);
      W.roads.query(x, z, rq); if (rq.d < rq.w / 2 + 6.5) continue;
      const r = R(), tint = .78 + R() * .4, ry = R() * 6.28;
      if (bio[0] > .45) {            // Red Mesa desert
        if (R() > bio[0] * .5) continue;
        if (slope < .7) { if (r < .6) this.stamp(out, r < .2 ? T.rockD3 : T.rockD2, x, h - .6, z, ry, .8 + R() * .8, .8 + R(), .8 + R() * .8, tint); continue; }
        if (r < .17) this.stamp(out, T.cactus, x, h - .2, z, ry, .8 + R() * .6, .8 + R() * .7, .8 + R() * .6, tint);
        else if (r < .42) this.stamp(out, T.bushD, x, h, z, ry, 1 + R(), 1 + R() * .6, 1 + R(), tint);
        else if (r < .5) this.stamp(out, T.rockD1, x, h - .3, z, ry, .8 + R(), .8 + R() * .5, .8 + R(), tint);
        continue;
      }
      if (h > 150) { if (R() < .25) this.stamp(out, T.rock1, x, h - .3, z, ry, 1 + R(), 1 + R() * .5, 1 + R(), tint); continue; }
      if (slope < .62) { if (R() < .5) this.stamp(out, T.rock2, x, h - .5, z, ry, .8 + R(), .8 + R(), .8 + R(), tint); continue; }
      if (h < 5.5) {
        if (r < .5 && h > 1.8) this.stamp(out, T.palm, x, h - .2, z, ry, .9 + R() * .5, .9 + R() * .5, .9 + R() * .5, tint);
        else if (r < .7) this.stamp(out, T.bush, x, h, z, ry, 1 + R(), 1 + R() * .6, 1 + R(), tint);
        continue;
      }
      if (forest < .42 && r > .22) { if (r > .85) this.stamp(out, T.bush, x, h, z, ry, 1 + R(), 1 + R() * .6, 1 + R(), tint); else if (r > .8) this.stamp(out, T.rock1, x, h - .3, z, ry, .8 + R(), .8 + R() * .5, .8 + R(), tint); continue; }
      const s = .8 + R() * .8;
      if (bio[1] > .5) { this.stamp(out, T.fir, x, h - .2, z, ry, s * .9, s * (.9 + R() * .6), s * .9, tint * .9 + .1); continue; }
      if (h > 90 || r < .35) this.stamp(out, r < .18 ? T.spruce : T.pine, x, h - .2, z, ry, s, s * (.9 + R() * .5), s, tint);
      else if (r < .75) this.stamp(out, T.oak, x, h - .2, z, ry, s, s, s, tint);
      else this.stamp(out, T.bush, x, h, z, ry, 1 + R(), 1 + R() * .6, 1 + R(), tint);
    }
    if (!out.length) return null;
    const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    return { vbo, vao: setupVAO(gl, vbo, null), n: out.length / 11, indexed: false };
  }
};

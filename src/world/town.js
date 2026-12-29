/* TZ Racing :: world/town.js — static scenery: town, dealership, garage, fuel, circuit furniture, plaza, summit */
'use strict';

const Town = {
  /* axis-aligned building with window-texture sides */
  bldg(mb, roof, cx, cz, w, d, h, y0, col, R) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h, uo = R(), vo = R();
    const us = 1 / 48, vs = 1 / 108.8;
    const face = (a, b, c, d2, len) => mb.quad(a, b, c, d2, col, [[uo, vo], [uo + len * us, vo], [uo + len * us, vo + h * vs], [uo, vo + h * vs]]);
    face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], w);
    face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], w);
    face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], d);
    face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], d);
    this.cols.push([x0, x1, z0, z1, y1 + 2]);
    roof.box(cx, y1 + .15, cz, w + .5, .3, d + .5, [.36, .36, .38]);
    // roof clutter
    const k = 1 + Math.floor(R() * 3);
    for (let i = 0; i < k; i++) roof.box(cx + (R() - .5) * w * .6, y1 + .9, cz + (R() - .5) * d * .6, 1.5 + R() * 2.5, 1.2, 1.5 + R() * 2, [.5, .5, .52]);
    if (h > 40) { roof.box(cx, y1 + 4, cz, .25, 8, .25, [.7, .7, .72]); }
  },
  lamp(solid, glow, x, y, z, dirx, dirz, h) {
    h = h || 7.5;
    solid.push().xf(M.T(x, y, z)).box(0, h / 2, 0, .2, h, .2, [.22, .23, .26]).pop();
    solid.box(x + dirx * .9, y + h, z + dirz * .9, Math.abs(dirx) * 1.9 + .18, .14, Math.abs(dirz) * 1.9 + .18, [.22, .23, .26]);
    glow.box(x + dirx * 1.7, y + h - .12, z + dirz * 1.7, .9 + Math.abs(dirz) * .1, .12, .9 + Math.abs(dirx) * .1, [1, .82, .5]);
  },
  /* yaw-aligned helper: angle so local +Z = (tx,tz) */
  yaw(tx, tz) { return Math.atan2(tx, tz); },

  build(gl, W, tex) {
    this.cols = [];
    const T = W.T, RN = W.roads, items = [], R = rng(4242);
    const bld = new MB(), solid = new MB(), glow = new MB(), roof = solid, fs = new MB(), fg = new MB();
    const add = (mesh, mat, x, y, z, r, shadow, emis) => items.push({ mesh, mat, x, y, z, r, shadow: !!shadow, emis: emis || null });
    const ty = (x, z) => T.h(x, z);
    const palette = [[.78, .74, .68], [.62, .66, .72], [.85, .83, .8], [.55, .58, .6], [.72, .6, .5], [.5, .52, .58], [.8, .78, .7]];
    // ---------- town blocks ----------
    const blocksX = [[-336, -236], [-224, -106], [-94, 24], [36, 146]], reserved = [];
    const Y = W.townY = ty(WD.town.x, WD.town.z - 100);
    for (const side of [-1, 1]) for (let bi = 0; bi < blocksX.length; bi++) {
      const [bx0, bx1] = blocksX[bi]; let x = bx0 + 3;
      const key = side + ':' + bi;
      if (key === '-1:2') { reserved.push(key); continue; }       // dealership block
      if (key === '1:1' || key === '1:3') continue;               // garage / fuel blocks (built below)
      while (x < bx1 - 18) {
        const w = Math.min(bx1 - 3 - x, 22 + R() * 26), d = 24 + R() * 14, row = R() < .7;
        const cen = 1 - Math.min(1, Math.abs((x + w / 2) - WD.town.x) / 260);
        const h = 12 + R() * 22 + cen * cen * (R() < .35 ? 55 : 20);
        const cz = WD.town.z + 820 - 820 + side * (7 + 5 + d / 2);
        this.bldg(bld, roof, x + w / 2, cz, w, d, h, Y - .3, palette[Math.floor(R() * palette.length)], R);
        if (row && side > 0) this.bldg(bld, roof, x + w / 2, cz + side * (d / 2 + 18 + 12), w, 24, 10 + R() * 18, Y - .3, palette[Math.floor(R() * palette.length)], R);
        else if (row) this.bldg(bld, roof, x + w / 2, cz + side * (d / 2 + 16 + 12), w, 24, 10 + R() * 18, Y - .3, palette[Math.floor(R() * palette.length)], R);
        x += w + 4 + R() * 6;
      }
    }
    // ---------- pavements along streets ----------
    const pave = new MB(), pc = [.5, .45, .39];
    pave.box(-100 - 98, Y + .06, 820, 492, .12, 28, pc);
    for (const x of [-230, -100, 30]) pave.box(x, Y + .05, 820, 22, .1, 260, pc);
    // ---------- DEALERSHIP "TZ MOTORS" ----------
    const dx = -35, dz = 782;
    solid.box(dx, Y + 5, dz - 14, 74, 10, 3, [.12, .12, .14]);                      // back wall
    solid.box(dx - 36.5, Y + 5, dz, 2, 10, 30, [.8, .8, .82]); solid.box(dx + 36.5, Y + 5, dz, 2, 10, 30, [.8, .8, .82]);
    solid.box(dx, Y + 10.5, dz, 76, 1.4, 34, [.15, .15, .17]);                       // roof slab
    solid.box(dx, Y + .2, dz, 74, .4, 30, [.82, .82, .85]);                          // showroom floor
    for (let i = -3; i <= 3; i++) solid.box(dx + i * 11, Y + 5, dz + 15.6, .5, 10, .5, [.75, .76, .8]);
    glow.box(dx, Y + 9.2, dz - 11, 70, .3, 1.4, [1, .95, .85]);                      // ceiling light strip
    glow.box(dx, Y + 1.4, dz - 12.4, 66, .06, .06, [1, .1, .1]);
    const glass = new MB(); glass.quad([dx - 36, Y, dz + 15.2], [dx + 36, Y, dz + 15.2], [dx + 36, Y + 10, dz + 15.2], [dx - 36, Y + 10, dz + 15.2], [.5, .7, .85]);
    add(glass.build(gl), { alpha: .25, blend: 'alpha', rough: .05, refl: 1, kind: 0, tint: [1, 1, 1] }, dx, Y + 5, dz, 45, false);
    const sg = (text, bg, fg, w, h) => W.R.texture(TexGen.sign(text, bg, fg, 1024, 256), { repeat: false });
    const sign = (tx, x, y, z, w, h, ry, emis) => { const m = new MB(); m.push().xf(M.T(x, y, z)).xf(M.RY(ry)); m.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], [1, 1, 1], [[0, 1], [1, 1], [1, 0], [0, 0]]); m.quad([w / 2, -h / 2, -.05], [-w / 2, -h / 2, -.05], [-w / 2, h / 2, -.05], [w / 2, h / 2, -.05], [1, 1, 1], [[0, 1], [1, 1], [1, 0], [0, 0]]); m.pop(); add(m.build(gl), { tex: tx, emis: emis || .7, rough: .6, refl: .1 }, x, y, z, Math.max(w, h), false, 'sign'); };
    sign(sg('TZ MOTORS', ['#101216', '#1b1f27'], '#ff2a2a'), dx, Y + 12.8, dz + 15.8, 26, 6.5, 0, .9);
    this.dealer = { x: dx, z: dz + 24 }; this.cols.push([dx - 37, dx + 37, dz - 15, dz + 14.5, Y + 14]);
    // ---------- GARAGE ----------
    const gx = -165, gz = 858;
    this.bldg(bld, roof, gx, gz + 4, 56, 30, 11, Y - .3, [.34, .36, .42], R);
    solid.box(gx, Y + 4, gz - 10.5, 40, 6, .6, [.05, .05, .06]);                     // shutter door strip (front, faces main street)
    for (let i = -1; i <= 1; i++) { solid.box(gx + i * 13, Y + 3, gz - 10.9, 10, 6, .3, [.55, .1, .1]); glow.box(gx + i * 13, Y + 6.3, gz - 11.1, 10.4, .22, .2, [1, .3, .2]); }
    sign(sg('TZ GARAGE', ['#14161a', '#232830'], '#ffd02a'), gx, Y + 13, gz - 11, 22, 5.5, Math.PI, .9);
    this.garage = { x: gx, z: gz - 26 };
    // ---------- FUEL STATION ----------
    const fx = 90, fz = 858;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) solid.box(fx + sx * 11, Y + 3, fz + sz * 6, .6, 6, .6, [.85, .85, .9]);
    solid.box(fx, Y + 6.4, fz, 26, .8, 16, [.9, .9, .94]); glow.box(fx, Y + 5.92, fz, 24, .12, 14, [1, 1, .95]); solid.box(fx, Y + 7, fz, 26.4, .3, 16.4, [.8, .1, .1]);
    for (const px of [-6, 6]) solid.box(fx + px, Y + .8, fz, 1, 1.6, 2.4, [.9, .12, .12]);
    solid.box(fx + 30, Y + 4, fz + 6, 14, 8, 14, [.8, .8, .82]);
    sign(sg('TZ FUEL', ['#c8141c', '#7b0a10'], '#ffffff'), fx, Y + 9.6, fz - 8.3, 14, 3.4, Math.PI, .8);
    this.fuel = { x: fx, z: fz - 24 }; this.cols.push([fx + 23, fx + 37, fz - 1, fz + 13, Y + 9]);
    // ---------- CIRCUIT FURNITURE ----------
    const c = RN.circ, w = c.w;
    const i0 = 0, tx = c.tx[i0], tz = c.tz[i0], sx0 = c.x[i0], sz0 = c.z[i0], sy0 = c.y[i0], yaw = this.yaw(tx, tz);
    const g = new MB(); g.push().xf(M.T(sx0, sy0, sz0)).xf(M.RY(yaw));
    for (const s of [-1, 1]) g.box(s * (w / 2 + 2.4), 4.5, 0, 1, 9, 1.3, [.15, .15, .18]);
    g.box(0, 8.7, 0, w + 6.4, 1.3, 1.3, [.12, .12, .15]);
    for (let k = -3; k <= 3; k++) glow.push().xf(M.T(sx0, sy0, sz0)).xf(M.RY(yaw)).box(k * 2.4, 8.0, .75, .7, .18, .1, [1, 1, .9]).pop();
    g.pop(); add(g.build(gl), { rough: .5, metal: .3, refl: .25 }, sx0, sy0 + 5, sz0, 24, true);
    const ban = new MB(); ban.push().xf(M.T(sx0, sy0 + 8.7, sz0)).xf(M.RY(yaw));
    ban.quad([-w / 2 - 3, -.55, .7], [w / 2 + 3, -.55, .7], [w / 2 + 3, 1.7, .7], [-w / 2 - 3, 1.7, .7], [1, 1, 1], [[0, 1], [1, 1], [1, 0], [0, 0]]);
    ban.quad([w / 2 + 3, -.55, -.7], [-w / 2 - 3, -.55, -.7], [-w / 2 - 3, 1.7, -.7], [w / 2 + 3, 1.7, -.7], [1, 1, 1], [[0, 1], [1, 1], [1, 0], [0, 0]]);
    ban.pop(); add(ban.build(gl), { tex: W.tex.banner, emis: .6, rough: .6 }, sx0, sy0 + 9, sz0, 20, false, 'sign');
    // finish line
    const fl = new MB(); fl.push().xf(M.T(sx0, sy0 + .02, sz0)).xf(M.RY(yaw));
    fl.quad([-w / 2, 0, -1.6], [w / 2, 0, -1.6], [w / 2, 0, 1.6], [-w / 2, 0, 1.6], [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]); fl.pop();
    add(fl.build(gl), { kind: 2, tex: W.tex.checker, offset: true, tint: [1, 1, 1], emis: 0 }, sx0, sy0, sz0, 12, false);
    // grandstands
    for (const [k, side] of [[8, 1], [11, -1]]) {
      const i = k, px = c.x[i], pz = c.z[i], py = c.y[i], a = this.yaw(c.tx[i], c.tz[i]), gs = new MB(); gs.push().xf(M.T(px, py, pz)).xf(M.RY(a));
      for (let r = 0; r < 5; r++) {
        const off = side * (w / 2 + 9 + r * 1.6);
        gs.box(off, r * .9 + .5, 0, 1.6, 1 + r * .9, 40, [.55, .56, .6]);
        for (let q = -9; q < 9; q++) gs.box(off - side * .3, r * .9 + 1.15 + r * .9 * 0 + (1 + r * .9) / 2 - .5, q * 2.1 + 1, .5, .35, 1.6, [[.9, .12, .12], [.95, .95, .95], [.12, .3, .9]][(q + r + 9) % 3]);
      }
      gs.box(side * (w / 2 + 14), 6.5, 0, 12, .4, 41, [.2, .2, .24]);
      gs.pop(); add(gs.build(gl), { rough: .8, refl: .1 }, px, py + 3, pz, 34, true);
    }
    // lamps along circuit + main street
    for (let i = 4; i < c.n; i += 17) { const s = (i / 17 | 0) % 2 ? 1 : -1, off = w / 2 + 3.6, lx = -c.tz[i] * s, lz = c.tx[i] * s; this.lamp(fs, fg, c.x[i] + lx * off, c.y[i], c.z[i] + lz * off, -lx, -lz); }
    for (let x = -320; x <= 140; x += 36) for (const s of [-1, 1]) this.lamp(solid, glow, x, Y, 820 + s * 8.6, 0, -s);
    // mountain reflector posts + hairpin signs
    const mt = RN.mount;
    for (let i = 2; i < mt.n; i += 6) for (const s of [-1, 1]) {
      const px = mt.x[i] - mt.tz[i] * s * (mt.w / 2 + .9), pz = mt.z[i] + mt.tx[i] * s * (mt.w / 2 + .9), py = mt.y[i];
      fs.box(px, py + .45, pz, .14, .9, .14, [.92, .92, .92]); fg.box(px, py + .85, pz, .16, .2, .16, [1, .15, .1]);
    }
    // ---------- DRIFT PLAZA ----------
    const pl = WD.plaza, py0 = ty(pl.x, pl.z), pm = new MB();
    { const seg = 40; for (let k = 0; k < seg; k++) { const a0 = k / seg * 6.2832, a1 = (k + 1) / seg * 6.2832, r = 80; pm.tri([pl.x, py0 + .05, pl.z], [pl.x + Math.cos(a0) * r, py0 + .05, pl.z + Math.sin(a0) * r], [pl.x + Math.cos(a1) * r, py0 + .05, pl.z + Math.sin(a1) * r], [1, 1, 1], [[.5, .5], [.5 + Math.cos(a0) * r / 16, .5 + Math.sin(a0) * r / 16], [.5 + Math.cos(a1) * r / 16, .5 + Math.sin(a1) * r / 16]], [[0, 1, 0], [0, 1, 0], [0, 1, 0]]); } }
    add(pm.build(gl), { tex: W.tex.concrete, rough: .78, refl: .1, offset: true, tint: [.7, .64, .56] }, pl.x, py0, pl.z, 90, false);
    this.plazaY = py0;
    // glossy showroom turntable pad with a glowing TZ-red ring (the menu / dealership / garage car stands here)
    { const sx = pl.x - 14, sz = pl.z + 10, sy = ty(sx, sz), pad = new MB(), rg = new MB(), seg = 72;
      pad.push().xf(M.T(sx, sy, sz)).cyl(5.2, 5.2, .1, seg, [.05, .05, .07], [.035, .035, .05]).pop();
      for (let k = 0; k < seg; k++) { const a0 = k / seg * 6.2832, a1 = (k + 1) / seg * 6.2832, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        const ro = 4.85, ri = 4.45, q = (r, c, sn) => [sx + c * r, sy + .108, sz + sn * r];
        rg.tri(q(ri, c0, s0), q(ro, c0, s0), q(ro, c1, s1), [1, .12, .14], null, [[0, 1, 0], [0, 1, 0], [0, 1, 0]]); rg.tri(q(ri, c0, s0), q(ro, c1, s1), q(ri, c1, s1), [1, .12, .14], null, [[0, 1, 0], [0, 1, 0], [0, 1, 0]]); }
      add(pad.build(gl), { rough: .22, refl: .7, tint: [1, 1, 1] }, sx, sy, sz, 8, true);
      add(rg.build(gl), { rough: .5, refl: .1, emis: 1.6, tint: [1, 1, 1] }, sx, sy, sz, 8, false, 'sign'); }
    // summit plaza + monument
    const se = spiralAt(WD.mount.rEnd), sy = T.summitY, sm = new MB();
    sm.push().xf(M.T(se.x, sy, se.z)).cyl(3.4, 3.0, 1.2, 12, [.5, .5, .54], [.55, .55, .6]).pop();
    sm.push().xf(M.T(se.x, sy + 1.2, se.z)).cyl(.5, .3, 7, 8, [.75, .76, .82], [.8, .8, .85]).pop();
    glow.push().xf(M.T(se.x, sy + 8.4, se.z)).cyl(.9, .9, .5, 10, [1, .3, .2], [1, .5, .3]).pop();
    add(sm.build(gl), { rough: .5, metal: .3, refl: .3 }, se.x, sy + 3, se.z, 10, true);
    // ---------- merge ----------
    const bb = (m) => m.v.length ? m.build(gl) : null;
    add(bb(bld), { tex: W.tex.windows, tint: [1, 1, 1], rough: .35, refl: .5, clear: .15 }, WD.town.x, Y + 30, WD.town.z + 30, 380, true, 'win');
    add(bb(solid), { rough: .7, refl: .15 }, WD.town.x, Y + 10, WD.town.z, 420, true);
    add(bb(pave), { rough: .85, refl: .08, tint: [1, 1, 1] }, WD.town.x, Y, WD.town.z, 300, false);
    add(bb(glow), { rough: .5, refl: 0 }, WD.town.x, Y + 10, WD.town.z, 420, false, 'lamp');
    add(bb(fs), { rough: .7, refl: .15 }, 0, 100, 0, 6000, false);
    add(bb(fg), { rough: .5, refl: 0 }, 0, 100, 0, 6000, false, 'lamp');
    return items;
  }
};

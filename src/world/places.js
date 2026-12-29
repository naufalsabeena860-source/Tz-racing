/* TZ Racing :: world/places.js — extra hubs: Dune Camp (desert), Alpine Lodge (snow), Mesa Airstrip, Alpine summit */
'use strict';

const Places = {
  camp: null, lodge: null, strip: null,
  /* true where props (trees, rocks) must not be scattered */
  blocked(x, z) {
    const c = WD.camp, l = WD.lodge, s = WD.strip;
    if (Math.hypot(x - c.x, z - c.z) < c.r + 6) return true;
    if (Math.hypot(x - l.x, z - l.z) < l.r + 8) return true;
    if (x > s.x0 - 70 && x < s.x1 + 40 && Math.abs(z - s.z0) < 70) return true;
    return false;
  },
  /* hip/gable roof: ridge along X (alongX) or Z */
  roof(mb, cx, y, cz, w, d, h, alongX, col, under) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    if (alongX) {
      const a = [x0, y, z1], b = [x1, y, z1], c = [x1, y + h, cz], e = [x0, y + h, cz], f = [x0, y, z0], g = [x1, y, z0];
      mb.quad(a, b, c, e, col); mb.quad(g, f, e, c, col);
      mb.tri(f, a, e, under || col); mb.tri(b, g, c, under || col);
    } else {
      const a = [x0, y, z0], b = [x0, y, z1], c = [cx, y + h, z1], e = [cx, y + h, z0], f = [x1, y, z0], g = [x1, y, z1];
      mb.quad(b, a, e, c, col); mb.quad(f, g, c, e, col);
      mb.tri(a, f, e, under || col); mb.tri(g, b, c, under || col);
    }
  },

  build(gl, W, tex) {
    const T = W.T, RN = W.roads, items = [], R = rng(777), cols = Town.cols, ty = (x, z) => T.h(x, z);
    const add = (mesh, mat, x, y, z, r, shadow, emis) => items.push({ mesh, mat, x, y, z, r, shadow: !!shadow, emis: emis || null });
    const sg = (text, bg, fg) => W.R.texture(TexGen.sign(text, bg, fg, 1024, 256), { repeat: false });
    const sign = (tx, x, y, z, w, h, ry, emis) => {
      const m = new MB(); m.push().xf(M.T(x, y, z)).xf(M.RY(ry));
      m.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], [1, 1, 1], [[0, 1], [1, 1], [1, 0], [0, 0]]);
      m.quad([w / 2, -h / 2, -.05], [-w / 2, -h / 2, -.05], [-w / 2, h / 2, -.05], [w / 2, h / 2, -.05], [1, 1, 1], [[0, 1], [1, 1], [1, 0], [0, 0]]); m.pop();
      add(m.build(gl), { tex: tx, emis: emis || .7, rough: .6, refl: .1 }, x, y, z, Math.max(w, h), false, 'sign');
    };
    const wood = [.42, .27, .15], wood2 = [.32, .2, .11], white = [.92, .94, .98], red = [.8, .12, .1];

    /* ================= DUNE CAMP ================= */
    { const C = WD.camp, Y = ty(C.x, C.z), solid = new MB(), glow = new MB();
      this.camp = { x: C.x - 10, z: C.z + 24 };
      // entrance arch over the highway
      const ax = C.x - 58;
      for (const s of [-1, 1]) solid.box(ax, Y + 5, C.z + s * 10, 1.2, 10, 1.2, [.55, .3, .16]);
      solid.box(ax, Y + 10.2, C.z, 1.4, 1.4, 23, [.5, .27, .14]);
      glow.box(ax - .8, Y + 9.3, C.z, .12, .12, 20, [1, .75, .3]);
      sign(sg('DUNE CAMP', ['#7a3a16', '#a8541f'], '#ffe7c2'), ax - .85, Y + 7.2, C.z, 16, 4, -Math.PI / 2, .9); sign(sg('DUNE CAMP', ['#7a3a16', '#a8541f'], '#ffe7c2'), ax + .85, Y + 7.2, C.z, 16, 4, Math.PI / 2, .9);
      // tents
      const tc = [[.9, .78, .55], [.82, .25, .18], [.92, .85, .7], [.2, .45, .6]];
      [[C.x - 18, C.z + 38], [C.x + 2, C.z + 44], [C.x + 24, C.z + 40], [C.x + 40, C.z + 28], [C.x + 38, C.z - 36]].forEach((p, i) => {
        const y = ty(p[0], p[1]); solid.push().xf(M.T(p[0], y, p[1])).cyl(5.4, 0, 6, 8, tc[i % 4], tc[i % 4]).pop(); solid.box(p[0], y + .3, p[1], 1.2, .6, 1.2, [.2, .1, .06]);
        cols.push([p[0] - 3.5, p[0] + 3.5, p[1] - 3.5, p[1] + 3.5, y + 4]);
      });
      // shade pavilion
      const px = C.x - 6, pz = C.z - 36, py = ty(px, pz);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) solid.box(px + sx * 12, py + 3, pz + sz * 6, .5, 6, .5, wood);
      solid.box(px, py + 6.2, pz, 27, .35, 14.5, [.82, .22, .16]); for (let k = -6; k <= 6; k += 3) solid.box(px + k * 2, py + 6.4, pz, 3, .1, 14.6, [.95, .93, .86]);
      for (let k = 0; k < 4; k++) solid.box(px - 9 + k * 6, py + .45, pz + 1, 3.2, .9, 1, wood2);          // benches
      cols.push([px - 12.6, px - 11.4, pz - 6.6, pz - 5.4, py + 6]);
      // water tower
      const wx = C.x + 34, wz = C.z - 6, wy = ty(wx, wz);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) solid.box(wx + sx * 2.3, wy + 5, wz + sz * 2.3, .5, 10, .5, [.45, .3, .2]);
      solid.push().xf(M.T(wx, wy + 10, wz)).cyl(4.4, 4.4, 5, 14, [.62, .42, .27], [.5, .34, .22]).pop(); solid.push().xf(M.T(wx, wy + 15, wz)).cyl(4.8, 0, 2.4, 14, [.35, .2, .13], [.3, .18, .12]).pop();
      cols.push([wx - 3, wx + 3, wz - 3, wz + 3, wy + 12]);
      // fuel canopy
      const fx = C.x - 10, fz = C.z + 24, fy = ty(fx, fz);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) solid.box(fx + sx * 9, fy + 3, fz + sz * 5, .5, 6, .5, [.85, .85, .9]);
      solid.box(fx, fy + 6.4, fz, 20, .7, 13, [.9, .9, .94]); solid.box(fx, fy + 7, fz, 20.4, .3, 13.4, [.9, .45, .1]); glow.box(fx, fy + 6.0, fz, 18, .1, 11, [1, .98, .9]);
      for (const px2 of [-4, 4]) solid.box(fx + px2, fy + .8, fz, .9, 1.6, 2.2, [.95, .5, .1]);
      sign(sg('TZ FUEL', ['#c8141c', '#7b0a10'], '#ffffff'), fx, fy + 8.8, fz + 6.9, 11, 2.8, 0, .8);
      // barrels + fire
      for (let k = 0; k < 7; k++) { const bx = C.x + 20 + (k % 3) * 1.4, bz = C.z - 26 + Math.floor(k / 3) * 1.4; solid.push().xf(M.T(bx, ty(bx, bz), bz)).cyl(.55, .55, 1.1, 9, k % 2 ? [.7, .2, .12] : [.2, .35, .55], [.4, .4, .42]).pop(); }
      glow.push().xf(M.T(C.x + 12, ty(C.x + 12, C.z + 14) + .3, C.z + 14)).cyl(.7, .1, 1.4, 7, [1, .5, .12], [1, .8, .3]).pop();
      add(solid.build(gl), { rough: .75, refl: .1, tint: [1, 1, 1] }, C.x, Y + 6, C.z, 120, true);
      add(glow.build(gl), { rough: .5, refl: 0 }, C.x, Y + 6, C.z, 120, false, 'lamp');
    }

    /* ================= ALPINE LODGE ================= */
    { const L = WD.lodge, Y = ty(L.x, L.z), solid = new MB(), glow = new MB(), snow = [.93, .95, 1];
      this.lodge = { x: L.x, z: L.z - 30 };
      const hall = (cx, cz, w, d, h, rh) => { const y = ty(cx, cz); solid.box(cx, y + h / 2, cz, w, h, d, wood); this.roof(solid, cx, y + h, cz, w + 3, d + 3, rh, true, snow, wood2); for (const s of [-1, 1]) glow.box(cx + s * w * .28, y + h * .55, cz + d / 2 + .06, 2.2, 1.6, .1, [1, .8, .45]); cols.push([cx - w / 2 - 1, cx + w / 2 + 1, cz - d / 2 - 1, cz + d / 2 + 1, y + h + rh]); };
      hall(L.x, L.z, 34, 16, 8, 5.5);
      solid.box(L.x + 9, Y + 11, L.z - 4, 2.4, 6, 2.4, [.35, .35, .38]);                   // chimney
      for (let k = -7; k <= 7; k += 2.5) solid.box(L.x + k * 2, Y + 3.2, L.z + 10.4, .4, 6.4, .4, wood2);        // porch posts
      solid.box(L.x, Y + 6.5, L.z + 10.4, 36, .4, 2.6, wood2);
      [[-30, -22], [-30, 4], [32, -18], [34, 10]].forEach(p => hall(L.x + p[0], L.z + p[1], 9, 8, 4.6, 3));
      for (let k = -4; k <= 4; k++) { const fx = L.x + k * 9, fz = L.z + 22; solid.box(fx, ty(fx, fz) + .7, fz, .3, 1.4, .3, wood2); if (k < 4) solid.box(fx + 4.5, ty(fx, fz) + 1.1, fz, 9, .18, .2, wood2); }
      for (let k = -2; k <= 2; k += 4) { const lx = L.x + k * 9, lz = L.z + 17, ly = ty(lx, lz); solid.box(lx, ly + 2.4, lz, .2, 4.8, .2, [.2, .2, .22]); glow.box(lx, ly + 4.9, lz, .7, .5, .7, [1, .85, .55]); }
      sign(sg('ALPINE LODGE', ['#1a2431', '#2d4a66'], '#e6f4ff'), L.x, Y + 11.2, L.z + 8.6, 18, 4.5, 0, .85);
      add(solid.build(gl), { rough: .72, refl: .12, tint: [1, 1, 1] }, L.x, Y + 6, L.z, 90, true);
      add(glow.build(gl), { rough: .5, refl: 0 }, L.x, Y + 6, L.z, 90, false, 'lamp');
    }

    /* ================= MESA AIRSTRIP ================= */
    { const S = WD.strip, Y = S.y, len = S.x1 - S.x0, mark = new MB(), glow = new MB(), solid = new MB(), gantry = new MB(), cx = (S.x0 + S.x1) / 2;
      const lift = .05, ln = (x0, z0, x1, z1, col) => mark.quad([x0, Y + lift, z0], [x0, Y + lift, z1], [x1, Y + lift, z1], [x1, Y + lift, z0], col);
      for (let x = S.x0 + 60; x < S.x1 - 60; x += 32) ln(x, S.z0 - .35, x + 14, S.z0 + .35, [.95, .95, .95]);          // centre dashes
      ln(S.x0 + 6, S.z0 - 14.4, S.x1 - 6, S.z0 - 13.9, [.95, .95, .95]); ln(S.x0 + 6, S.z0 + 13.9, S.x1 - 6, S.z0 + 14.4, [.95, .95, .95]);   // edge lines
      for (const [xa, dir] of [[S.x0 + 8, 1], [S.x1 - 8, -1]]) for (let k = -6; k <= 6; k++) if (k) ln(xa, S.z0 + k * 1.9 - .55, xa + dir * 16, S.z0 + k * 1.9 + .55, [.95, .95, .95]);   // piano keys
      for (let x = S.x0 + 350; x < S.x1 - 200; x += 400) { ln(x, S.z0 - 6.5, x + 28, S.z0 - 3.5, [.95, .95, .95]); ln(x, S.z0 + 3.5, x + 28, S.z0 + 6.5, [.95, .95, .95]); }   // aiming blocks
      // drag lanes marker (start / finish lines)
      ln(S.dx0 - .8, S.z0 - 14, S.dx0 + .8, S.z0 + 14, [.9, .9, .2]); ln(S.dx0 + S.dlen - .8, S.z0 - 14, S.dx0 + S.dlen + .8, S.z0 + 14, [.95, .2, .2]);
      add(mark.build(gl), { kind: 0, offset: true, rough: .6, refl: .12, tint: [1, 1, 1] }, cx, Y, S.z0, len / 2 + 20, false);
      // edge lights
      for (let x = S.x0 + 10; x < S.x1; x += 40) for (const s of [-1, 1]) glow.box(x, Y + .3, S.z0 + s * 16.2, .5, .6, .5, x < S.x0 + 60 || x > S.x1 - 60 ? [1, .3, .2] : [1, .85, .5]);
      add(glow.build(gl), { rough: .5, refl: 0 }, cx, Y, S.z0, len / 2 + 20, false, 'lamp');
      // control tower
      const tx = S.x0 + 160, tz = S.z0 - 52;
      solid.box(tx, Y + 8, tz, 9, 16, 9, [.78, .78, .8]); solid.box(tx, Y + 17.4, tz, 13, 2.2, 13, [.2, .22, .26]); solid.box(tx, Y + 19.4, tz, 14, .5, 14, [.15, .15, .17]);
      glow.box(tx, Y + 17.4, tz + 6.6, 12, 1.4, .1, [.7, .9, 1]); sign(sg('MESA AIRSTRIP', ['#101620', '#243044'], '#ffd24a'), tx, Y + 12, tz + 4.6, 9, 2.4, 0, .9);
      cols.push([tx - 7, tx + 7, tz - 7, tz + 7, Y + 21]);
      // hangars
      for (const hx of [S.x0 + 260, S.x0 + 320]) { const hz = S.z0 + 62; solid.box(hx, Y + 6, hz, 46, 12, 28, [.62, .64, .68]); this.roof(solid, hx, Y + 12, hz, 48, 30, 4.5, true, [.5, .52, .56], [.55, .57, .6]); solid.box(hx, Y + 5, hz - 14.2, 30, 10, .4, [.2, .22, .26]); cols.push([hx - 23.5, hx + 23.5, hz - 14.5, hz + 14.5, Y + 16]); }
      // windsock
      const wx = S.x0 + 90, wz = S.z0 + 30; solid.box(wx, Y + 4.5, wz, .25, 9, .25, [.8, .8, .82]); solid.push().xf(M.T(wx + .2, Y + 8.6, wz)).xf(M.RZ(-Math.PI / 2 * .95)).cyl(.9, .35, 4.5, 8, [1, .45, .1], [.95, .95, .95]).pop();
      add(solid.build(gl), { rough: .7, refl: .15, tint: [1, 1, 1] }, S.x0 + 220, Y + 8, S.z0 + 10, 200, true);
      // start + speed-trap gantries
      for (const [gx, txt, bg] of [[S.dx0, 'TZ DRAG  -  START', ['#0d4d1d', '#1c8a3a']], [S.dx0 + S.dlen, 'SPEED TRAP', ['#7a0d12', '#c8141c']]]) {
        for (const s of [-1, 1]) gantry.box(gx, Y + 4.5, S.z0 + s * 17.5, .8, 9, .8, [.2, .22, .26]);
        gantry.box(gx, Y + 9.2, S.z0, .9, 3.2, 36.4, [.16, .17, .2]);
        { const tx2 = sg(txt, bg, '#ffffff'); sign(tx2, gx + .55, Y + 9.2, S.z0, 12.5, 3.1, Math.PI / 2, .9); sign(tx2, gx - .55, Y + 9.2, S.z0, 12.5, 3.1, -Math.PI / 2, .9); }
      }
      add(gantry.build(gl), { rough: .5, metal: .3, refl: .3 }, cx, Y + 5, S.z0, len / 2 + 20, true);
    }

    /* ================= ALPINE SUMMIT + reflector posts ================= */
    { const se = spiralAt(WD.alp.rEnd, WD.alp), sy = T.summit2Y, sm = new MB(), gl2 = new MB();
      sm.push().xf(M.T(se.x, sy, se.z)).cyl(3.4, 3.0, 1.2, 12, [.8, .84, .92], [.85, .88, .95]).pop();
      sm.push().xf(M.T(se.x, sy + 1.2, se.z)).cyl(.5, .3, 7, 8, [.78, .84, .95], [.85, .9, 1]).pop();
      gl2.push().xf(M.T(se.x, sy + 8.4, se.z)).cyl(.9, .9, .5, 10, [.3, .7, 1], [.5, .85, 1]).pop();
      add(sm.build(gl), { rough: .5, metal: .3, refl: .3 }, se.x, sy + 3, se.z, 10, true); add(gl2.build(gl), { rough: .5, refl: 0 }, se.x, sy + 8, se.z, 10, false, 'sign');
      const fs = new MB(), fg = new MB();
      for (const rd of [RN.alpine, RN.by.dash]) for (let i = 2; i < rd.n; i += 6) for (const s of [-1, 1]) {
        const px = rd.x[i] - rd.tz[i] * s * (rd.w / 2 + .9), pz = rd.z[i] + rd.tx[i] * s * (rd.w / 2 + .9), py = rd.y[i];
        fs.box(px, py + .45, pz, .14, .9, .14, [.92, .92, .92]); fg.box(px, py + .85, pz, .16, .2, .16, rd === RN.alpine ? [.2, .6, 1] : [1, .5, .1]);
      }
      add(fs.build(gl), { rough: .7, refl: .15 }, 0, 100, 0, 9000, false); add(fg.build(gl), { rough: .5, refl: 0 }, 0, 100, 0, 9000, false, 'lamp');
    }
    return items;
  }
};

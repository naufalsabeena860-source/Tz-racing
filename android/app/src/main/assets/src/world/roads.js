/* TZ Racing :: world/roads.js — road network: centre-lines, heights, spatial hash, ribbon meshes */
'use strict';

class Road {
  constructor(id, w, closed) { this.id = id; this.w = w; this.closed = !!closed; this.n = 0; this.L = 0; }
  /* poly: [[x,z],…]  → uniform samples every ds metres */
  setPoly(poly, ds) {
    const P = poly.slice(); if (this.closed) P.push(P[0]);
    const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = cum[cum.length - 1], cnt = Math.max(2, Math.round(L / ds)), X = [], Z = [];
    let k = 0;
    const last = this.closed ? cnt : cnt + 1;
    for (let i = 0; i < last; i++) {
      const s = L * i / cnt; while (k < cum.length - 2 && cum[k + 1] < s) k++;
      const t = (s - cum[k]) / ((cum[k + 1] - cum[k]) || 1);
      X.push(P[k][0] + (P[k + 1][0] - P[k][0]) * t); Z.push(P[k][1] + (P[k + 1][1] - P[k][1]) * t);
    }
    this.x = Float32Array.from(X); this.z = Float32Array.from(Z); this.n = X.length;
    this.finish();
  }
  finish() {
    const n = this.n, c = this.closed; this.s = new Float32Array(n); this.tx = new Float32Array(n); this.tz = new Float32Array(n); this.y = new Float32Array(n);
    let a = 0;
    for (let i = 0; i < n; i++) {
      const p = c ? (i + n - 1) % n : Math.max(0, i - 1), q = c ? (i + 1) % n : Math.min(n - 1, i + 1);
      const dx = this.x[q] - this.x[p], dz = this.z[q] - this.z[p], l = Math.hypot(dx, dz) || 1; this.tx[i] = dx / l; this.tz[i] = dz / l;
      if (i) a += Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1]); this.s[i] = a;
    }
    this.L = a + (c ? Math.hypot(this.x[0] - this.x[n - 1], this.z[0] - this.z[n - 1]) : 0);
  }
  /* heights from terrain: smooth, optional pins */
  heightsFromTerrain(T, win, pinS, pinE) {
    const n = this.n, c = this.closed; let y = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = T.h(this.x[i], this.z[i]);
    for (let pass = 0; pass < 3; pass++) {
      const o = new Float32Array(n);
      for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let d = -win; d <= win; d++) { let j = i + d; if (c) j = (j + n) % n; else if (j < 0 || j >= n) continue; s += y[j]; k++; } o[i] = s / k; }
      y = o;
    }
    if (!c) {
      const span = 45;
      if (pinS !== undefined) { const e = pinS - y[0]; for (let i = 0; i < n && i < span; i++) y[i] += e * (1 - smooth(0, span, i)); }
      if (pinE !== undefined) { const e = pinE - y[n - 1]; for (let i = 0; i < n && i < span; i++) y[n - 1 - i] += e * (1 - smooth(0, span, i)); }
    }
    this.y = y;
  }
  /* closest point on this road; returns squared distance, writes result */
  closest(px, pz, from, to, best) {
    const n = this.n;
    for (let a = from; a < to; a++) {
      const b = a + 1 === n ? 0 : a + 1; if (b === 0 && !this.closed) continue;
      const ax = this.x[a], az = this.z[a], dx = this.x[b] - ax, dz = this.z[b] - az, L2 = dx * dx + dz * dz || 1;
      const t = clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1), qx = ax + dx * t - px, qz = az + dz * t - pz, d2 = qx * qx + qz * qz;
      if (d2 < best.d2) {
        best.d2 = d2; best.road = this; best.i = a; best.t = t;
        best.y = this.y[a] + (this.y[b] - this.y[a]) * t;
        const tx = this.tx[a] + (this.tx[b] - this.tx[a]) * t, tz = this.tz[a] + (this.tz[b] - this.tz[a]) * t, l = Math.hypot(tx, tz) || 1;
        best.tx = tx / l; best.tz = tz / l; best.s = this.s[a] + (b === 0 ? this.L - this.s[a] : this.s[b] - this.s[a]) * t;
        best.side = (px - (ax + dx * t)) * -best.tz + (pz - (az + dz * t)) * best.tx;       // + : left of travel direction (car-local +X)
      }
    }
  }
}

class RoadNet {
  constructor(T) { this.T = T; this.roads = []; this.by = {}; this.cell = 32; this.grid = new Map(); }
  add(r) { this.roads.push(r); this.by[r.id] = r; return r; }

  build() {
    const T = this.T;
    // 1. circuit (closed, Catmull-Rom through polar control points)
    const cp = circuitPts(30), pts = [];
    for (let i = 0; i < cp.length; i++) {
      const p0 = cp[(i + cp.length - 1) % cp.length], p1 = cp[i], p2 = cp[(i + 1) % cp.length], p3 = cp[(i + 2) % cp.length];
      for (let k = 0; k < 10; k++) {
        const t = k / 10, t2 = t * t, t3 = t2 * t;
        pts.push([0, 1].map(a => .5 * ((2 * p1[a]) + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
      }
    }
    const circ = this.add(new Road('circuit', 14, true)); circ.setPoly(pts, 3);
    circ.heightsFromTerrain(T, 6);
    this.floorY(circ, 3);
    // 2. mountain spirals (Summit Peak + Alpine Peak)
    const B = 8, spiralRoad = (m, id, endY) => {
      const sp = [];
      for (let th = 0, r = m.R0; r > m.rEnd; ) { const p = spiralAt(r, m); sp.push([p.x, p.z]); th += 3 / r; r = m.R0 * Math.exp(-th / m.c); }
      const rd = this.add(new Road(id, 12, false)); rd.setPoly(sp, 3);
      for (let i = 0; i < rd.n; i++) { const r = Math.hypot(rd.x[i] - m.x, rd.z[i] - m.z); rd.y[i] = B + mountainH(r, m); }
      { let y = rd.y; for (let p = 0; p < 6; p++) { const o = Float32Array.from(y); for (let i = 1; i < rd.n - 1; i++) o[i] = (y[i - 1] + y[i] + y[i + 1]) / 3; y = o; } rd.y = y; }
      rd.y[rd.n - 1] = endY; return rd;
    };
    const m = WD.mount, mt = spiralRoad(m, 'mountain', T.summitY), al = spiralRoad(WD.alp, 'alpine', T.summit2Y);
    // 3. highways
    const jn = (X, Z) => { let b = 0, bd = 1e18; for (let i = 0; i < circ.n; i++) { const d = (circ.x[i] - X) ** 2 + (circ.z[i] - Z) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
    const jc = (f) => { let b = 0; const cx = WD.circuit.x, cz = WD.circuit.z, tgx = cx + Math.cos(f) * 600, tgz = cz + Math.sin(f) * 600; let bd = 1e18; for (let i = 0; i < circ.n; i++) { const d = (circ.x[i] - tgx) ** 2 + (circ.z[i] - tgz) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
    const ja = jn(mt.x[0], mt.z[0]), jb = jc(1.75);
    const sp0 = [mt.x[0], mt.z[0]];
    const ha = this.add(new Road('hwA', 12, false));
    ha.setPoly(this.smoothPoly([[circ.x[ja], circ.z[ja]], [(circ.x[ja] + sp0[0]) / 2 + 20, (circ.z[ja] + sp0[1]) / 2 - 8], sp0], 16), 3);
    ha.heightsFromTerrain(T, 7, circ.y[ja], mt.y[0]); this.floorY(ha, 2.4);
    const hb = this.add(new Road('hwB', 12, false));
    hb.setPoly(this.smoothPoly([[circ.x[jb], circ.z[jb]], [circ.x[jb] - 30, circ.z[jb] + 150], [-440, 660], [-380, 790], [-340, 820]], 14), 3);
    hb.heightsFromTerrain(T, 7, circ.y[jb], T.h(-340, 820)); this.floorY(hb, 2.4);
    const main = this.add(new Road('main', 14, false)); main.setPoly([[-340, 820], [150, 820]], 3); main.heightsFromTerrain(T, 4);
    const hc = this.add(new Road('hwC', 12, false));
    hc.setPoly(this.smoothPoly([[150, 820], [270, 812], [360, 745], [418, 668]], 14), 3);
    hc.heightsFromTerrain(T, 6, main.y[main.n - 1], T.h(418, 668)); this.floorY(hc, 2.6);
    for (const x of [-230, -100, 30]) {
      const a = this.add(new Road('st' + x, 10, false)); a.setPoly([[x, 827], [x, 950]], 3); a.heightsFromTerrain(T, 3);
      const b = this.add(new Road('sn' + x, 10, false)); b.setPoly([[x, 813], [x, 700]], 3); b.heightsFromTerrain(T, 3);
    }
    // 4. Alpine link + Red Mesa roads
    const jE = jn(al.x[0], al.z[0]), he = this.add(new Road('hwE', 12, false));
    { const a = [circ.x[jE], circ.z[jE]], b = [al.x[0], al.z[0]], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, nx = -(b[1] - a[1]), nz = b[0] - a[0], nl = Math.hypot(nx, nz) || 1;
      he.setPoly(this.smoothPoly([a, [a[0] + (b[0] - a[0]) * .3 + nx / nl * 70, a[1] + (b[1] - a[1]) * .3 + nz / nl * 70], [mx - nx / nl * 60, mz - nz / nl * 60], [a[0] + (b[0] - a[0]) * .8 + nx / nl * 40, a[1] + (b[1] - a[1]) * .8 + nz / nl * 40], b], 14), 3); }
    he.heightsFromTerrain(T, 7, circ.y[jE], al.y[0]); this.floorY(he, 2.4);
    const D = WD.camp, S = WD.strip, hd = this.add(new Road('hwD', 12, false));
    hd.setPoly(this.smoothPoly([[WD.plaza.x + 70, WD.plaza.z + 12], [640, 700], [780, 650], [900, 720], [1030, 690], [D.x - 40, D.z]], 14), 3);
    hd.heightsFromTerrain(T, 7, T.h(WD.plaza.x + 70, WD.plaza.z + 12), T.h(D.x - 40, D.z)); this.floorY(hd, 2.6);
    const dash = this.add(new Road('dash', 12, false));
    dash.setPoly(this.smoothPoly([[D.x + 40, D.z - 10], [1320, 840], [1500, 930], [1700, 880], [1830, 720], [1800, 520], [1650, 400], [1500, 470], [1380, 380], [1280, 290], [1130, 330], [1020, 250], [S.x0 + 20, S.z0 + 60], [S.x0, S.z0]], 16), 3);
    dash.heightsFromTerrain(T, 8, T.h(D.x + 40, D.z - 10), S.y); this.floorY(dash, 2.6); this.limitGrade(dash, .09);
    const strip = this.add(new Road('strip', 30, false)); strip.setPoly([[S.x0, S.z0], [S.x1, S.z1]], 4);
    strip.y.fill(S.y);
    this.circ = circ; this.mount = mt; this.alpine = al;
    // limit grades on the connectors
    for (const r of [ha, hb, hc, he, hd]) this.limitGrade(r, .1);
  }
  smoothPoly(ctrl, sub) {
    const out = [], n = ctrl.length;
    for (let i = 0; i < n - 1; i++) {
      const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(n - 1, i + 2)];
      for (let k = 0; k < sub; k++) {
        const t = k / sub, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(a => .5 * ((2 * p1[a]) + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
      }
    }
    out.push(ctrl[n - 1]); return out;
  }
  /* keep roads above the water line (they become causeways through lakes) */
  floorY(r, m) { for (let i = 0; i < r.n; i++) r.y[i] = Math.max(r.y[i], m); }
  limitGrade(r, g) {
    const ds = 3, mx = g * ds;
    for (let k = 0; k < 4; k++) {
      for (let i = 1; i < r.n; i++) r.y[i] = clamp(r.y[i], r.y[i - 1] - mx, r.y[i - 1] + mx);
      for (let i = r.n - 2; i >= 0; i--) r.y[i] = clamp(r.y[i], r.y[i + 1] - mx, r.y[i + 1] + mx);
    }
  }

  /* spatial hash of segments */
  index() {
    this.grid.clear(); const c = this.cell;
    this.roads.forEach((r, ri) => {
      const cnt = r.closed ? r.n : r.n - 1;
      for (let a = 0; a < cnt; a++) {
        const b = (a + 1) % r.n, x0 = Math.floor(Math.min(r.x[a], r.x[b]) / c), x1 = Math.floor(Math.max(r.x[a], r.x[b]) / c), z0 = Math.floor(Math.min(r.z[a], r.z[b]) / c), z1 = Math.floor(Math.max(r.z[a], r.z[b]) / c);
        for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const k = i * 4096 + j; let L = this.grid.get(k); if (!L) this.grid.set(k, L = []); L.push(ri, a); }
      }
    });
  }
  /* nearest road to (x,z); out filled with {d,y,tx,tz,s,side,road,i}; returns out (d=Infinity if none near) */
  query(x, z, out) {
    out = out || {}; const c = this.cell, ci = Math.floor(x / c), cj = Math.floor(z / c);
    const best = { d2: 1e12, road: null };
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const L = this.grid.get(i * 4096 + j); if (!L) continue;
      for (let k = 0; k < L.length; k += 2) this.roads[L[k]].closest(x, z, L[k + 1], L[k + 1] + 1, best);
    }
    out.road = best.road; out.d = best.road ? Math.sqrt(best.d2) : Infinity;
    if (best.road) { out.y = best.y; out.tx = best.tx; out.tz = best.tz; out.s = best.s; out.side = best.side; out.i = best.i; out.t = best.t; out.w = best.road.w; }
    return out;
  }

  /* ---------- meshes ---------- */
  buildMeshes(gl) {
    const out = [];
    for (const r of this.roads) {
      const cnt = r.closed ? r.n : r.n - 1, W = r.w, hw = W / 2, per = 40;
      const vscale = r.closed ? Math.max(1, Math.round(r.L / W)) / r.L : 1 / W;
      for (let s0 = 0; s0 < cnt; s0 += per) {
        const s1 = Math.min(cnt, s0 + per), mb = new MB(), kb = r.id === 'circuit' ? new MB() : null;
        let cx = 0, cz = 0, cy = 0, k = 0;
        for (let a = s0; a < s1; a++) {
          const b = (a + 1) % r.n, A = this.edge(r, a, hw), B = this.edge(r, b, hw);
          const sa = r.s[a], sb = b === 0 ? r.L : r.s[b], va = sa * vscale, vb = sb * vscale;
          const na = this.nrm(r, a), nb = this.nrm(r, b), col = [1, 1, 1];
          mb.vert(A.l, na, col, [0, va]); mb.vert(A.r, na, col, [1, va]); mb.vert(B.r, nb, col, [1, vb]);
          mb.vert(A.l, na, col, [0, va]); mb.vert(B.r, nb, col, [1, vb]); mb.vert(B.l, nb, col, [0, vb]);
          cx += r.x[a]; cz += r.z[a]; cy += r.y[a]; k++;
          if (kb) {
            const red = Math.floor(sa / 4) % 2 === 0, kc = red ? [.9, .08, .08] : [.95, .95, .95], e = 1.5, lift = .035;
            for (const sd of [-1, 1]) {
              const o0 = sd < 0 ? A.l : A.r, o1 = sd < 0 ? B.l : B.r, la = [-r.tz[a], r.tx[a]], lb = [-r.tz[b], r.tx[b]], nn = [0, 1, 0];
              const p = (P, L, d) => [P[0] + L[0] * d * sd, P[1] + lift, P[2] + L[1] * d * sd];
              const q0 = p(o0, la, 0), q1 = p(o0, la, e), q2 = p(o1, lb, e), q3 = p(o1, lb, 0);
              kb.vert(q0, nn, kc); kb.vert(q1, nn, kc); kb.vert(q2, nn, kc); kb.vert(q0, nn, kc); kb.vert(q2, nn, kc); kb.vert(q3, nn, kc);
            }
          }
        }
        out.push({ road: r, kind: 'road', mesh: mb.build(gl), x: cx / k, y: cy / k, z: cz / k, r: per * 1.6 + 10 });
        if (kb) out.push({ road: r, kind: 'kerb', mesh: kb.build(gl), x: cx / k, y: cy / k, z: cz / k, r: per * 1.6 + 12 });
      }
    }
    return out;
  }
  /* edge points of road at sample i: l = left (u=0), r = right (u=1) in the lateral direction (-tz,tx)·±hw */
  edge(r, i, hw) {
    const lx = -r.tz[i], lz = r.tx[i], y = r.y[i];
    return { l: [r.x[i] - lx * hw, y, r.z[i] - lz * hw], r: [r.x[i] + lx * hw, y, r.z[i] + lz * hw] };
  }
  nrm(r, i) {
    const p = r.closed ? (i + r.n - 1) % r.n : Math.max(0, i - 1), q = r.closed ? (i + 1) % r.n : Math.min(r.n - 1, i + 1);
    const ds = Math.hypot(r.x[q] - r.x[p], r.z[q] - r.z[p]) || 1, g = (r.y[q] - r.y[p]) / ds, l = Math.hypot(g, 1);
    return [-g * r.tx[i] / l, 1 / l, -g * r.tz[i] / l];
  }
}

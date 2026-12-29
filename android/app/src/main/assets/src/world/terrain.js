/* TZ Racing :: world/terrain.js — island heightmap (801² @ 4 m), road stamping, chunk meshes with LOD + skirts */
'use strict';

class Terrain {
  constructor() {
    const N = WD.N; this.N = N; this.H = new Float32Array(N * N);
    this.chunks = []; this.mesh = 0; this.frame = 0;
  }

  /* ---------- analytic height (coarse, before detail + roads) ---------- */
  land(x, z) {
    const wx = x + (fbm(x * .0011 + 3, z * .0011, 3) - .5) * 460, wz = z + (fbm(x * .0011, z * .0011 + 9, 3) - .5) * 460;
    const d = Math.hypot(wx / WD.isle.rx, wz / WD.isle.rz);
    const s = 1 - d + (fbm(x * .004, z * .004, 3) - .5) * .05;
    let hl = 11 + (fbm(x * .0036 + 1, z * .0036 + 2, 5) - .5) * 52 + (ridge(x * .0021, z * .0021, 3) - .38) * 40;
    hl = lerp(3.4, hl, smooth(.1, .36, s));
    // plains around the circuit
    const dc = Math.hypot(x - WD.circuit.x, z - WD.circuit.z);
    hl = lerp(8 + (fbm(x * .006, z * .006, 3) - .5) * 9, hl, smooth(330, 640, dc));
    { const f = Math.atan2((z - WD.circuit.z) / .92, x - WD.circuit.x); hl += (6.5 * Math.sin(2 * f + 1) + 4 * Math.sin(3 * f + .4)) * smooth(90, 230, dc) * (1 - smooth(520, 760, dc)); }
    // Red Mesa desert: rolling dunes + steep-sided mesas
    const dw = desertW(x, z);
    if (dw > 0) {
      const n1 = fbm(x * .0021 + 9, z * .0021 + 4, 4), dn = fbm(x * .0045 + 3, z * .0045 + 8, 3), mn = fbm(x * .0030 + 20, z * .0030 + 5, 3);
      const dunes = Math.pow(Math.abs(Math.sin((x * .9 + z * .45) * .0125 + dn * 9)), 1.4) * 5.5 * smooth(.35, .6, fbm(x * .003 + 1, z * .003 + 2, 2));
      const mesa = smooth(.6, .64, mn) * (22 + 24 * smooth(.66, .8, mn));
      hl = lerp(hl, 12 + (n1 - .5) * 24 + dunes + mesa, smooth(0, .55, dw));
    }
    // lakes
    for (const L of WD.lakes) {
      const dl = Math.hypot(x - L.x, (z - L.z) * L.k) + (fbm(x * .004 + L.s, z * .004, 3) - .5) * L.r * .4, t = 1 - smooth(L.r * .5, L.r, dl);
      if (t > 0) hl = lerp(hl, -L.depth, t);
    }
    // mountains
    for (const m of WD.mounts) {
      const mr = Math.hypot(x - m.x, z - m.z);
      if (mr < m.Rb + 60) {
        const p = clamp((m.Rb - mr) / (m.Rb - m.rs), 0, 1);
        const rough = (ridge(x * .0075 + 40 + m.sd, z * .0075 + m.sd * .7, 4) - .45) * 60 * Math.sin(p * Math.PI) + (fbm(x * .02, z * .02, 3) - .5) * 14 * p;
        hl += mountainH(mr, m) + rough * smooth(.04, .2, p) * (1 - smooth(.82, .95, p));
      }
    }
    return lerp(-27, hl, smooth(0, .17, s));
  }

  generate(cb) {
    const N = WD.N, H = this.H, HALF = WD.HALF, CELL = WD.CELL;
    // coarse grid 8 m
    const NC = (N - 1) / 2 + 1, C = new Float32Array(NC * NC);
    for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) C[j * NC + i] = this.land(-HALF + i * 8, -HALF + j * 8);
    if (cb) cb(.3);
    // flat zones (town / plaza / summit)
    const m = WD.mount, se = spiralAt(m.rEnd), se2 = spiralAt(WD.alp.rEnd, WD.alp), st = WD.strip;
    const cs = (x, z) => { const i = clamp((x + HALF) / 8, 0, NC - 1.001), j = clamp((z + HALF) / 8, 0, NC - 1.001), a = i | 0, b = j | 0, fx = i - a, fz = j - b;
      return lerp(lerp(C[b * NC + a], C[b * NC + a + 1], fx), lerp(C[(b + 1) * NC + a], C[(b + 1) * NC + a + 1], fx), fz); };
    this.zones = [
      { x: WD.town.x, z: WD.town.z, r: WD.town.r, bl: 150, y: clamp(cs(WD.town.x, WD.town.z), 7, 14) },
      { x: WD.plaza.x, z: WD.plaza.z, r: WD.plaza.r, bl: 70, y: clamp(cs(WD.plaza.x, WD.plaza.z), 7, 20) },
      { x: se.x, z: se.z, r: 34, bl: 40, y: 8 + mountainH(m.rEnd) },
      { x: se2.x, z: se2.z, r: 34, bl: 40, y: 8 + mountainH(WD.alp.rEnd, WD.alp) },
      { x: WD.camp.x, z: WD.camp.z, r: WD.camp.r, bl: 70, y: clamp(cs(WD.camp.x, WD.camp.z), 9, 16) },
      { x: WD.lodge.x, z: WD.lodge.z, r: WD.lodge.r, bl: 60, y: clamp(cs(WD.lodge.x, WD.lodge.z), 8, 40) },
      { x: st.x0, z: st.z0, x2: st.x1, z2: st.z1, r: st.r, bl: 70, y: st.y }
    ];
    for (const q of this.zones) { const R = q.r + q.bl; q.bx0 = Math.min(q.x, q.x2 === undefined ? q.x : q.x2) - R; q.bx1 = Math.max(q.x, q.x2 === undefined ? q.x : q.x2) + R; q.bz0 = Math.min(q.z, q.z2 === undefined ? q.z : q.z2) - R; q.bz1 = Math.max(q.z, q.z2 === undefined ? q.z : q.z2) + R; }
    this.summitY = this.zones[2].y; this.summit2Y = this.zones[3].y;
    const zd = (q, x, z) => { if (q.x2 === undefined) return Math.hypot(x - q.x, z - q.z); const dx = q.x2 - q.x, dz = q.z2 - q.z, t = clamp(((x - q.x) * dx + (z - q.z) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - q.x - dx * t, z - q.z - dz * t); };
    const ZN = this.zones.length;
    for (let j = 0; j < N; j++) {
      const z = -HALF + j * CELL, fj = j / 2, j0 = Math.min(fj | 0, NC - 2), tz = fj - j0;
      for (let i = 0; i < N; i++) {
        const x = -HALF + i * CELL, fi = i / 2, i0 = Math.min(fi | 0, NC - 2), tx = fi - i0;
        let h = lerp(lerp(C[j0 * NC + i0], C[j0 * NC + i0 + 1], tx), lerp(C[(j0 + 1) * NC + i0], C[(j0 + 1) * NC + i0 + 1], tx), tz);
        let det = 1;
        for (let k = 0; k < ZN; k++) { const q = this.zones[k]; if (x < q.bx0 || x > q.bx1 || z < q.bz0 || z > q.bz1) continue; const t = 1 - smooth(q.r, q.r + q.bl, zd(q, x, z)); if (t > 0) { h = lerp(h, q.y, t); det = Math.min(det, 1 - t); } }
        if (h > .5) h += ((vnoise(x * .09, z * .09) - .5) * 1.6 + (vnoise(x * .23 + 5, z * .23) - .5) * .6) * det;
        H[j * N + i] = h;
      }
      if (cb && !(j % 80)) cb(.3 + .3 * j / N);
    }
    this.makeBiomes();
  }

  /* biome weights on a 16 m grid (desert, snow) — sampled by bio() for vertex colours / props / map */
  makeBiomes() {
    const HALF = WD.HALF, NB = Math.round(2 * HALF / 16) + 1, D = new Uint8Array(NB * NB), S = new Uint8Array(NB * NB);
    for (let j = 0; j < NB; j++) for (let i = 0; i < NB; i++) { const x = -HALF + i * 16, z = -HALF + j * 16; D[j * NB + i] = Math.round(smooth(.1, .75, desertW(x, z)) * 255); S[j * NB + i] = Math.round(snowW(x, z) * 255); }
    this.NB = NB; this.BD = D; this.BS = S;
  }
  /* bilinear biome lookup → out[0]=desert, out[1]=snow (0..1) */
  bio(x, z, out) {
    const NB = this.NB, u = clamp((x + WD.HALF) / 16, 0, NB - 1.001), v = clamp((z + WD.HALF) / 16, 0, NB - 1.001), i = u | 0, j = v | 0, fx = u - i, fz = v - j, o = j * NB + i, B = this.BD, C = this.BS;
    out[0] = (B[o] * (1 - fx) * (1 - fz) + B[o + 1] * fx * (1 - fz) + B[o + NB] * (1 - fx) * fz + B[o + NB + 1] * fx * fz) / 255;
    out[1] = (C[o] * (1 - fx) * (1 - fz) + C[o + 1] * fx * (1 - fz) + C[o + NB] * (1 - fx) * fz + C[o + NB + 1] * fx * fz) / 255; return out;
  }

  /* ---------- sampling ---------- */
  h(x, z) {
    const N = this.N, H = this.H, u = (x + WD.HALF) / WD.CELL, v = (z + WD.HALF) / WD.CELL;
    if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) return -27;
    const i = u | 0, j = v | 0, fx = u - i, fz = v - j, o = j * N + i;
    return H[o] * (1 - fx) * (1 - fz) + H[o + 1] * fx * (1 - fz) + H[o + N] * (1 - fx) * fz + H[o + N + 1] * fx * fz;
  }
  /* unit normal into out[0..2] */
  normal(x, z, out) {
    const e = 2.2, dx = this.h(x + e, z) - this.h(x - e, z), dz = this.h(x, z + e) - this.h(x, z - e), l = Math.hypot(dx, 2 * e, dz);
    out[0] = -dx / l; out[1] = 2 * e / l; out[2] = -dz / l; return out;
  }

  /* ---------- carve roads into the heightmap ---------- */
  stamp(roads) {
    const N = WD.N, H = this.H, CELL = WD.CELL, HALF = WD.HALF, dEdge = new Float32Array(N * N).fill(1e9), yR = new Float32Array(N * N);
    const FLAT = 2.6, BL = 15;
    for (const r of roads) {
      const R = r.w / 2 + FLAT + BL, cnt = r.closed ? r.n : r.n - 1;
      for (let a = 0; a < cnt; a++) {
        const b = (a + 1) % r.n, ax = r.x[a], az = r.z[a], bx = r.x[b], bz = r.z[b], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R + HALF) / CELL)), i1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + R + HALF) / CELL));
        const j0 = Math.max(0, Math.floor((Math.min(az, bz) - R + HALF) / CELL)), j1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + R + HALF) / CELL));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const px = -HALF + i * CELL, pz = -HALF + j * CELL;
          const t = clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1), qx = ax + dx * t - px, qz = az + dz * t - pz, d = Math.hypot(qx, qz) - r.w / 2;
          const o = j * N + i;
          if (d < dEdge[o]) { dEdge[o] = d; yR[o] = r.y[a] + (r.y[b] - r.y[a]) * t; }
        }
      }
    }
    for (let o = 0; o < N * N; o++) {
      const d = dEdge[o]; if (d >= FLAT + BL) continue;
      const t = 1 - smooth(FLAT, FLAT + BL, d);
      H[o] = lerp(H[o], yR[o] - .05, t);
    }
  }

  /* ---------- chunks ---------- */
  initChunks() {
    const NC = WD.NC, CH = WD.CH, N = WD.N, H = this.H;
    for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) {
      let mn = 1e9, mx = -1e9;
      for (let j = cz * CH; j <= (cz + 1) * CH; j += 2) for (let i = cx * CH; i <= (cx + 1) * CH; i += 2) { const v = H[j * N + i]; if (v < mn) mn = v; if (v > mx) mx = v; }
      const x0 = -WD.HALF + cx * CH * WD.CELL, z0 = -WD.HALF + cz * CH * WD.CELL, s = CH * WD.CELL;
      this.chunks.push({ cx, cz, mn, mx, x: x0 + s / 2, z: z0 + s / 2, y: (mn + mx) / 2, r: Math.hypot(s / 2, s / 2, (mx - mn) / 2) + 6, lod: [null, null, null, null], use: 0, water: mx < -3 });
    }
  }
  buildLOD(gl, ch, lod) {
    const CH = WD.CH, CELL = WD.CELL, N = WD.N, H = this.H, step = 1 << lod, n = CH / step, vx = n + 1, skirt = 7 + 5 * step;
    const nv = vx * vx + 4 * vx, V = new Float32Array(nv * 11), I = new Uint16Array(n * n * 6 + 4 * n * 6);
    const gi0 = ch.cx * CH, gj0 = ch.cz * CH, HALF = WD.HALF, BIO = this._bio || (this._bio = [0, 0]);
    const put = (o, i, j, drop) => {
      const gi = gi0 + i * step, gj = gj0 + j * step, k = gj * N + gi;
      const hl = H[gi > 0 ? k - 1 : k], hr = H[gi < N - 1 ? k + 1 : k], hd = H[gj > 0 ? k - N : k], hu = H[gj < N - 1 ? k + N : k];
      const dx = hr - hl, dz = hu - hd, l = Math.hypot(dx, 2 * CELL, dz);
      V[o] = -HALF + gi * CELL; V[o + 1] = H[k] - drop; V[o + 2] = -HALF + gj * CELL;
      V[o + 3] = -dx / l; V[o + 4] = 2 * CELL / l; V[o + 5] = -dz / l; this.bio(V[o], V[o + 2], BIO); V[o + 6] = BIO[0]; V[o + 7] = BIO[1]; V[o + 8] = 1; V[o + 9] = V[o + 10] = 0;
    };
    let o = 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { put(o, i, j, 0); o += 11; }
    // skirts: 4 edges
    const base = vx * vx, edge = [(t) => [t, 0], (t) => [t, n], (t) => [0, t], (t) => [n, t]];
    for (let e = 0; e < 4; e++) for (let t = 0; t <= n; t++) { const [i, j] = edge[e](t); put(o, i, j, skirt); o += 11; }
    let q = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * vx + i, b = a + 1, c = a + vx, d = c + 1; I[q++] = a; I[q++] = c; I[q++] = b; I[q++] = b; I[q++] = c; I[q++] = d; }
    for (let e = 0; e < 4; e++) for (let t = 0; t < n; t++) {
      const [i, j] = edge[e](t), g0 = j * vx + i, g1 = e < 2 ? g0 + 1 : g0 + vx, s0 = base + e * vx + t, s1 = s0 + 1;
      I[q++] = g0; I[q++] = s0; I[q++] = g1; I[q++] = g1; I[q++] = s0; I[q++] = s1;
    }
    return buildIndexed(gl, V, I);
  }
  free(gl, m) { if (!m) return; gl.deleteBuffer(m.vbo); if (m.ibo) gl.deleteBuffer(m.ibo); gl.deleteVertexArray(m.vao); }
}

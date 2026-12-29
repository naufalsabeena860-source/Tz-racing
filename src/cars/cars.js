/* TZ Racing :: cars/cars.js — car catalogue, paints, rims and the high-detail procedural car builder */
'use strict';

const PAINTS = [
  { n: 'Racing Red', c: '#d9101a', p: 0 }, { n: 'Pearl White', c: '#eef0f5', p: 0 }, { n: 'Midnight', c: '#14161d', p: 0 }, { n: 'Cobalt Blue', c: '#1650ff', p: 0 },
  { n: 'Solar Yellow', c: '#ffbf00', p: 1500 }, { n: 'Orange Fire', c: '#ff5f00', p: 1500 }, { n: 'Lime Shock', c: '#58d10a', p: 2000 }, { n: 'Teal Wave', c: '#00a9a5', p: 2000 },
  { n: 'Violet Rush', c: '#7b2be2', p: 3000 }, { n: 'Hot Pink', c: '#ff2a8f', p: 3000 }, { n: 'Gunmetal', c: '#4a505c', p: 4000 }, { n: 'Champagne', c: '#c9a86a', p: 5000 }
];
const RIMS = [
  { n: 'Silver Star', c: [.72, .74, .78], sp: 5, p: 0 }, { n: 'Night Black', c: [.05, .05, .06], sp: 6, p: 800 }, { n: 'Gold Rush', c: [.9, .66, .18], sp: 10, p: 2500 },
  { n: 'Red Blade', c: [.85, .08, .1], sp: 7, p: 2500 }, { n: 'Chrome', c: [.95, .96, 1], sp: 5, p: 4000 }
];

/* stats 1..10 are for the UI bars; top = true top speed km/h; type picks body style */
const CARS = [
  /* ---- entry ---- */
  { id: 'pixie', name: 'Pixie H2', cls: 'Hot Hatch', type: 'hatch', L: 3.9, W: 1.74, roof: 1.44, belt: .93, deck: 1.07, hood: .84, nose: .64, tail: 1.02, wing: 0, haunch: 0, wr: .31, lift: .04, sp: 4, ac: 5, hd: 6, br: 5, top: 182, price: 6500, paint: 6, drive: 'fwd', off: .25 },
  { id: 'nova', name: 'Nova GT', cls: 'GT Coupe', type: 'gt', L: 4.5, W: 1.88, roof: 1.22, belt: .80, deck: .98, hood: .78, nose: .62, tail: .84, wing: 1, haunch: 1, wr: .34, lift: 0, sp: 6, ac: 7, hd: 7, br: 7, top: 215, price: 0, paint: 0, drive: 'rwd', off: .15 },
  { id: 'bolt', name: 'Bolt M4', cls: 'Sport Saloon', type: 'sedan', L: 4.7, W: 1.86, roof: 1.32, belt: .88, deck: .98, hood: .86, nose: .70, tail: .92, wing: 0, haunch: 0, wr: .34, lift: .02, sp: 6, ac: 7, hd: 7, br: 7, top: 225, price: 14000, paint: 1, drive: 'rwd', off: .2 },
  { id: 'kaze', name: 'Kaze FR', cls: 'Drift Coupe', type: 'coupe', L: 4.3, W: 1.80, roof: 1.25, belt: .83, deck: .98, hood: .77, nose: .6, tail: .9, wing: 1, haunch: 0, wr: .33, lift: .0, sp: 5, ac: 7, hd: 8, br: 6, top: 212, price: 17500, paint: 3, drive: 'rwd', off: .12 },
  { id: 'ranger', name: 'Ranger T6', cls: 'Pickup', type: 'pickup', L: 5.2, W: 1.96, roof: 1.8, belt: 1.12, deck: 1.13, hood: 1.04, nose: .86, tail: 1.13, wing: 0, haunch: 0, wr: .41, lift: .22, sp: 5, ac: 6, hd: 5, br: 6, top: 190, price: 19000, paint: 10, drive: 'awd', off: .85 },
  { id: 'stallion', name: 'Stallion V8', cls: 'Muscle', type: 'muscle', L: 4.9, W: 1.93, roof: 1.30, belt: .92, deck: 1.0, hood: .93, nose: .76, tail: .98, wing: 0, haunch: 0, wr: .36, lift: .03, sp: 7, ac: 7, hd: 5, br: 6, top: 230, price: 22000, paint: 5, drive: 'rwd', off: .2 },
  { id: 'kestrel', name: 'Kestrel RS', cls: 'Rally Hatch', type: 'hatch', L: 4.2, W: 1.82, roof: 1.40, belt: .9, deck: 1.03, hood: .84, nose: .62, tail: .99, wing: 1, haunch: 0, wr: .335, lift: .05, sp: 6, ac: 8, hd: 8, br: 7, top: 218, price: 25000, paint: 3, drive: 'awd', off: .6 },
  { id: 'viper', name: 'TZ Viper', cls: 'Track GT', type: 'gt', L: 4.4, W: 1.95, roof: 1.12, belt: .74, deck: .88, hood: .70, nose: .52, tail: .76, wing: 2, haunch: 1, wr: .35, lift: -.02, sp: 7, ac: 8, hd: 8, br: 7, top: 240, price: 28000, paint: 4, drive: 'rwd', off: .1 },
  { id: 'heritage', name: 'Heritage 67', cls: 'Classic Coupe', type: 'classic', L: 4.65, W: 1.82, roof: 1.3, belt: .92, deck: .99, hood: .9, nose: .68, tail: .95, wing: 0, haunch: 0, wr: .35, lift: .04, sp: 6, ac: 6, hd: 5, br: 5, top: 205, price: 30000, paint: 11, drive: 'rwd', off: .15 },
  { id: 'falcon', name: 'Falcon 911', cls: 'Rear-Engine', type: 'gt', L: 4.5, W: 1.84, roof: 1.28, belt: .84, deck: 1.0, hood: .74, nose: .66, tail: .96, wing: 1, haunch: 1, wr: .35, lift: 0, sp: 7, ac: 8, hd: 9, br: 8, top: 242, price: 34000, paint: 8, drive: 'rwd', off: .15 },
  { id: 'breeze', name: 'Breeze EV', cls: 'Electric Saloon', type: 'sedan', L: 4.9, W: 1.9, roof: 1.3, belt: .88, deck: 1.0, hood: .82, nose: .62, tail: .93, wing: 0, haunch: 0, wr: .355, lift: .0, sp: 6, ac: 9, hd: 7, br: 7, top: 225, price: 38000, paint: 7, drive: 'awd', off: .2, ev: 1 },
  { id: 'dune', name: 'Dune R4', cls: 'Rally', type: 'rally', L: 4.2, W: 1.84, roof: 1.46, belt: 1.0, deck: 1.1, hood: .94, nose: .80, tail: 1.08, wing: 3, haunch: 0, wr: .39, lift: .16, sp: 5, ac: 8, hd: 8, br: 7, top: 205, price: 38000, paint: 3, drive: 'awd', off: 1 },
  { id: 'summit', name: 'Summit X', cls: 'Luxury SUV', type: 'suv', L: 4.85, W: 1.98, roof: 1.76, belt: 1.12, deck: 1.2, hood: 1.02, nose: .84, tail: 1.16, wing: 0, haunch: 0, wr: .405, lift: .2, sp: 6, ac: 7, hd: 6, br: 7, top: 215, price: 44000, paint: 2, drive: 'awd', off: .75 },
  { id: 'aurora', name: 'Aurora GT', cls: 'Grand Tourer', type: 'gt', L: 4.7, W: 1.92, roof: 1.14, belt: .76, deck: .90, hood: .72, nose: .55, tail: .80, wing: 1, haunch: 1, wr: .35, lift: -.01, sp: 8, ac: 8, hd: 8, br: 8, top: 255, price: 52000, paint: 3, drive: 'awd', off: .2 },
  { id: 'vector', name: 'Vector RS Wagon', cls: 'Super Estate', type: 'wagon', L: 4.95, W: 1.9, roof: 1.43, belt: .93, deck: 1.05, hood: .88, nose: .7, tail: .99, wing: 0, haunch: 0, wr: .35, lift: .02, sp: 7, ac: 8, hd: 7, br: 8, top: 245, price: 58000, paint: 10, drive: 'awd', off: .3 },
  { id: 'comet', name: 'Comet Roadster', cls: 'Open Top', type: 'roadster', L: 4.2, W: 1.86, roof: 1.08, belt: .78, deck: .9, hood: .72, nose: .52, tail: .8, wing: 0, haunch: 1, wr: .34, lift: -.01, sp: 7, ac: 8, hd: 9, br: 8, top: 250, price: 66000, paint: 4, drive: 'rwd', off: .1 },
  { id: 'shadow', name: 'Shadow R', cls: 'Super Saloon', type: 'sedan', L: 4.8, W: 1.92, roof: 1.34, belt: .92, deck: 1.02, hood: .90, nose: .72, tail: .95, wing: 1, haunch: 0, wr: .35, lift: .0, sp: 8, ac: 9, hd: 7, br: 8, top: 250, price: 78000, paint: 2, drive: 'awd', off: .25 },
  { id: 'titan', name: 'Titan Trophy', cls: 'Trophy Truck', type: 'pickup', L: 5.0, W: 2.14, roof: 1.78, belt: 1.08, deck: 1.1, hood: 1.0, nose: .82, tail: 1.1, wing: 0, haunch: 0, wr: .47, lift: .36, sp: 7, ac: 8, hd: 6, br: 7, top: 235, price: 95000, paint: 5, drive: 'rwd', off: 1 },
  { id: 'inferno', name: 'Inferno 720', cls: 'Supercar', type: 'hyper', L: 4.5, W: 1.98, roof: 1.10, belt: .72, deck: .86, hood: .66, nose: .50, tail: .74, wing: 2, haunch: 1, wr: .35, lift: -.03, sp: 9, ac: 9, hd: 8, br: 8, top: 275, price: 140000, paint: 5, drive: 'awd', off: .1 },
  { id: 'mamba', name: 'Mamba SV', cls: 'Supercar', type: 'hyper', L: 4.5, W: 2.0, roof: 1.06, belt: .70, deck: .84, hood: .62, nose: .46, tail: .72, wing: 2, haunch: 1, wr: .35, lift: -.04, sp: 9, ac: 10, hd: 9, br: 9, top: 305, price: 230000, paint: 6, drive: 'awd', off: .1 },
  { id: 'phantom', name: 'Phantom X', cls: 'Hypercar', type: 'hyper', L: 4.6, W: 2.02, roof: 1.14, belt: .78, deck: .92, hood: .74, nose: .56, tail: .84, wing: 2, haunch: 1, wr: .36, lift: -.03, sp: 10, ac: 10, hd: 9, br: 9, top: 325, price: 350000, paint: 2, drive: 'awd', off: .15 },
  { id: 'zenith', name: 'Zenith LM', cls: 'Le Mans Hypercar', type: 'hyper', L: 4.9, W: 2.04, roof: 1.04, belt: .68, deck: .83, hood: .60, nose: .44, tail: .70, wing: 2, haunch: 1, wr: .36, lift: -.05, sp: 10, ac: 10, hd: 10, br: 10, top: 345, price: 520000, paint: 1, drive: 'awd', off: .05 }
];
CARS.sort((a, b) => a.price - b.price);
/* Forza-style performance index + class letter */
CARS.forEach(c => {
  c.pi = Math.round(c.top * 1.05 + (c.sp + c.ac + c.hd + c.br) * 14 - 160 + (c.drive === 'awd' ? 12 : 0));
  c.klass = c.pi <= 400 ? 'D' : c.pi <= 480 ? 'C' : c.pi <= 560 ? 'B' : c.pi <= 640 ? 'A' : c.pi <= 700 ? 'S1' : c.pi <= 770 ? 'S2' : 'X';
});
const CLASS_COL = { D: '#3fb8e8', C: '#f2c230', B: '#f08a24', A: '#ec4b3c', S1: '#9a4be2', S2: '#4a6cf0', X: '#37c978' };
function driveName(c) { return c.drive === 'awd' ? 'AWD' : c.drive === 'fwd' ? 'FWD' : 'RWD'; }
const carById = id => CARS.find(c => c.id === id) || CARS[0];

/* ---------- spline helpers ---------- */
function herm(ts, vs, t) {
  const n = ts.length; let i = 0; while (i < n - 2 && t > ts[i + 1]) i++;
  const t0 = ts[i], t1 = ts[i + 1], h = t1 - t0, u = clamp((t - t0) / h, 0, 1);
  const m = k => k === 0 ? (vs[1] - vs[0]) / (ts[1] - ts[0]) : k === n - 1 ? (vs[n - 1] - vs[n - 2]) / (ts[n - 1] - ts[n - 2]) : (vs[k + 1] - vs[k - 1]) / (ts[k + 1] - ts[k - 1]);
  const m0 = m(i) * h, m1 = m(i + 1) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * vs[i] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * vs[i + 1] + (u3 - u2) * m1;
}
/* cross-section ring: superellipse, tucked at the rocker, slightly narrower at the top */
function ringPts(w, y0, y1, n, K, tuck, topN) {
  const out = [], hh = (y1 - y0) / 2, ym = (y0 + y1) / 2, e = 2 / n;
  for (let j = 0; j < K; j++) {
    const a = -Math.PI / 2 + j / K * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    let x = w * Math.sign(c) * Math.pow(Math.abs(c), e), y = ym + hh * Math.sign(s) * Math.pow(Math.abs(s), e);
    if (s < 0) x *= 1 - tuck * Math.pow(-s, 3); else x *= 1 - topN * s * s;
    out.push([x, y]);
  }
  return out;
}
/* loft rings (arrays of [x,y,z]) into mb with smooth normals; aoFn(y) gives vertex shading */
function loftRings(mb, P, col, aoFn, capCols) {
  const R = P.length, K = P[0].length, Nn = P.map(r => r.map(() => [0, 0, 0]));
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < K; j++) {
    const j1 = (j + 1) % K, a = P[i][j], b = P[i][j1], d = P[i + 1][j];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    [[i, j], [i, j1], [i + 1, j1], [i + 1, j]].forEach(q => { const t = Nn[q[0]][q[1]]; t[0] += n[0]; t[1] += n[1]; t[2] += n[2]; });
  }
  const nz = n => { const l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
  const cc = p => { const k = aoFn ? aoFn(p[1]) : 1; return [col[0] * k, col[1] * k, col[2] * k]; };
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < K; j++) {
    const j1 = (j + 1) % K, a = P[i][j], b = P[i][j1], c = P[i + 1][j1], d = P[i + 1][j];
    const na = nz(Nn[i][j]), nb = nz(Nn[i][j1]), nc = nz(Nn[i + 1][j1]), nd = nz(Nn[i + 1][j]);
    mb.tri(a, b, c, [cc(a), cc(b), cc(c)], null, [na, nb, nc]); mb.tri(a, c, d, [cc(a), cc(c), cc(d)], null, [na, nc, nd]);
  }
  [[0, -1], [R - 1, 1]].forEach(([i, s]) => {
    let cy = 0; P[i].forEach(p => cy += p[1]); cy /= K; const z = P[i][0][2];
    for (let j = 0; j < K; j++) mb.tri([0, cy, z], P[i][j], P[i][(j + 1) % K], mulc(col, .8), null, [[0, 0, s], [0, 0, s], [0, 0, s]]);
  });
}

const TYPE = {
  gt: { ct: [.22, .30, .38, .52, .62, .72], ch: [0, .78, 1, 1, .68, 0], cw: [.80, .76, .72, .72, .76, .82] },
  coupe: { ct: [.20, .28, .37, .50, .62, .73], ch: [0, .8, 1, 1, .7, 0], cw: [.80, .77, .74, .74, .77, .83] },
  sedan: { ct: [.20, .28, .36, .60, .74, .84], ch: [0, .8, 1, 1, .84, 0], cw: [.82, .78, .76, .76, .78, .82] },
  wagon: { ct: [.13, .19, .27, .62, .76, .86], ch: [0, .88, 1, 1, .86, 0], cw: [.86, .82, .8, .8, .8, .83] },
  muscle: { ct: [.28, .35, .42, .62, .74, .82], ch: [0, .8, 1, 1, .8, 0], cw: [.80, .76, .74, .74, .78, .82] },
  classic: { ct: [.17, .26, .34, .54, .70, .80], ch: [0, .72, 1, 1, .74, 0], cw: [.80, .77, .75, .75, .78, .82] },
  hyper: { ct: [.26, .34, .42, .52, .64, .78], ch: [0, .75, 1, 1, .6, 0], cw: [.76, .72, .68, .68, .74, .82] },
  rally: { ct: [.18, .26, .34, .64, .84, .92], ch: [0, .85, 1, 1, .9, 0], cw: [.84, .8, .78, .78, .8, .84] },
  hatch: { ct: [.10, .15, .22, .56, .74, .85], ch: [0, .9, 1, 1, .86, 0], cw: [.84, .82, .8, .8, .8, .84] },
  suv: { ct: [.08, .14, .22, .62, .80, .88], ch: [0, .94, 1, 1, .88, 0], cw: [.90, .88, .86, .86, .87, .9] },
  pickup: { ct: [.46, .50, .55, .68, .78, .86], ch: [0, .92, 1, 1, .85, 0], cw: [.88, .86, .84, .84, .86, .88] },
  roadster: { ct: [.50, .52, .55, .58, .62, .66], ch: [0, .3, .5, .5, .25, 0], cw: [.78, .76, .74, .74, .76, .8] }
};

/* ---------- build every mesh a car needs ---------- */
function buildCar(gl, s) {
  if (s.mod) return buildModCar(gl, s);
  const body = new MB(), glass = new MB(), dark = new MB(), lf = new MB(), lr = new MB(), plate = new MB(), trim = new MB(), intr = new MB();
  const L = s.L, hw = s.W / 2, zr = -L / 2, zf = L / 2, lift = s.lift, K = 26, isPick = s.type === 'pickup', isRoad = s.type === 'roadster';
  // key stations along the body (t = 0 rear … 1 front)
  const TS = [0, .025, .08, .22, .42, .58, .76, .9, .975, 1];
  const wf = s.haunch ? [.72, .94, 1.02, 1.03, 1.0, 1.0, 1.02, .98, .90, .70] : [.74, .92, .98, 1.0, 1.0, 1.0, 1.0, .97, .90, .72];
  const top = [s.tail - .1, s.tail, s.deck + .04, s.deck + .06, s.belt, s.belt + .01, s.hood + .09, s.hood + .03, s.nose + .04, s.nose - .04];
  if (isPick) { top[0] = s.deck - .42; top[1] = s.deck - .34; top[2] = top[3] = s.deck - .32; }       // open load bed
  const bot = [.36, .30, .24, .2, .2, .2, .2, .22, .27, .34].map(v => v + lift);
  const nn = [3.0, 3.8, 4.6, 5.0, 5.0, 5.0, 4.7, 4.0, 3.2, 2.6];
  const rings = [], NR = 44, wzFc = (zf - L * .205), wzRc = (zr + L * .215);
  const ao = y => .42 + .58 * smooth(.18, .62, y);
  for (let k = 0; k < NR; k++) {
    const t = .5 - .5 * Math.cos(Math.PI * k / (NR - 1)), w = hw * herm(TS, wf, t), y1 = herm(TS, top, t) + lift;
    let y0 = herm(TS, bot, t); const n = herm(TS, nn, t);
    for (const tw of [.5 + (wzFc - 0) / L, .5 + (wzRc - 0) / L]) { const d = (t - tw) * L / (s.wr * 1.18); if (Math.abs(d) < 1) y0 = Math.max(y0, (s.wr * 1.95 + .02) * Math.pow(1 - d * d, .55) + (y0 - .02) * 0); }
    rings.push(ringPts(w, y0, Math.max(y1, y0 + .15), n, K, .12, s.tv === undefined ? .13 : s.tv).map(p => [p[0], p[1], zr + t * L]));
  }
  loftRings(body, rings, [1, 1, 1], ao);
  // greenhouse (glass) + roof panel
  const ty = TYPE[s.type], base = s.belt + lift - .02;
  const cabR = [], roofR = [];
  const CT = ty.ct, NC = 22;
  for (let k = 0; k < NC; k++) {
    const t = CT[0] + (CT[5] - CT[0]) * k / (NC - 1), h = herm(CT, ty.ch, t), w = hw * herm(CT, ty.cw, t);
    const yt = base + (s.roof + lift - base) * h + .005;
    cabR.push(ringPts(w, base, Math.max(yt, base + .02), 3.6, 18, .02, .3).map(p => [p[0], p[1], zr + t * L]));
    if (k > 1 && k < NC - 2) roofR.push(ringPts(w * .93, base + (s.roof + lift - base) * h - .03, Math.max(yt + .018, base + .06), 4, 16, 0, .16).map(p => [p[0], p[1], zr + t * L]));
  }
  if (!isRoad) { loftRings(glass, cabR, [.03, .045, .07], null); loftRings(body, roofR, [1, 1, 1], null); }
  else {                                                                     // open top: raked windshield + A-pillar frame only
    const yb = base, yt = s.roof + lift, zb = zr + L * .585, zt = zr + L * .515, w0 = hw * .76, w1 = hw * .70;
    glass.quad([-w0, yb, zb], [w0, yb, zb], [w1, yt, zt], [-w1, yt, zt], [.03, .045, .07]);
    [-1, 1].forEach(sx => { dark.push().xf(M.T(sx * (w0 + w1) / 2, (yb + yt) / 2, (zb + zt) / 2)).xf(M.RX(-Math.atan2(zb - zt, yt - yb) * .0)).box(0, 0, 0, .045, yt - yb + .02, .06, [.02, .02, .025]).pop(); });
    dark.box(0, yt, zt, w1 * 2 + .06, .04, .05, [.02, .02, .025]);
  }
  // A / C pillars in body colour so the roof is visibly supported
  if (!isRoad) {
    const hR = s.roof + lift, pz = i => zr + CT[i] * L, pw = i => hw * herm(CT, ty.cw, CT[i]) * (i === 5 ? .98 : .9);
    for (const sx of [-1, 1]) {
      const A0 = [sx * pw(5) * .94, base + .02, pz(5)], A1 = [sx * pw(4) * .9, hR - .03, pz(4)];
      const C0 = [sx * pw(1) * .94, base + .02, pz(0) + (pz(1) - pz(0)) * .35], C1 = [sx * pw(2) * .9, hR - .03, pz(2)];
      [[A0, A1, .075], [C0, C1, .1]].forEach(([p0, p1, th]) => { const dy = p1[1] - p0[1], dz = p1[2] - p0[2], len = Math.hypot(dy, dz); body.push().xf(M.T((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2)).xf(M.RX(Math.atan2(dz, dy))).box(0, 0, 0, th, len, th * .9, [1, 1, 1]).pop(); });
    }
  }
  // pillars and window frames (dark)
  const cz0 = zr + CT[2] * L, cz1 = zr + CT[3] * L, cz2 = zr + CT[4] * L;
  if (!isRoad) for (const sx of [-1, 1]) {
    dark.box(sx * hw * .74, base + (s.roof + lift - base) * .5, zr + (CT[3] + CT[4]) / 2 * L, .05, (s.roof + lift - base) * .86, .06, [.02, .02, .025]);     // B pillar
  }
  // door cut lines, handles, side skirts, splitter, diffuser, grille
  const wzF = zf - L * .205, wzR = zr + L * .215;
  for (const sx of [-1, 1]) {
    const x = sx * (hw - .005);
    dark.box(x, s.belt * .62 + lift * .5, zr + L * .435, .012, s.belt * .6, .012, [.02, .02, .025]); dark.box(x, s.belt * .62 + lift * .5, zr + L * .63, .012, s.belt * .6, .012, [.02, .02, .025]);
    dark.box(x, s.belt - .06 + lift, zr + L * .50, .02, .025, .16, [.08, .08, .09]);
    dark.box(sx * (hw - .03), .27 + lift, (wzF + wzR) / 2, .06, .09, wzF - wzR - L * .18, [.03, .03, .035]);                  // side skirt
    // mirror
    body.push().xf(M.T(sx * (hw * .84), s.belt + lift + .09, zr + L * .56)).box(sx * .12, 0, 0, .28, .13, .17, [1, 1, 1]).pop();
    dark.box(sx * (hw * .84 + .14), s.belt + lift + .09, zr + L * .555, .02, .1, .13, [.02, .02, .03]);
  }
  dark.box(0, .2 + lift, zf - .1, s.W * .86, .05, .26, [.03, .03, .035]);                   // splitter
  dark.box(0, .3 + lift, zr + .12, s.W * .8, .08, .24, [.03, .03, .035]);                     // diffuser
  for (let i = 0; i < 5; i++) dark.box(-s.W * .3 + i * s.W * .15, .31 + lift, zr + .04, .02, .1, .28, [.1, .1, .11]);
  dark.box(0, s.nose * .62 + lift * .6, zf - .015, s.W * .5, .13, .06, [.015, .015, .02]);   // grille
  for (let i = 0; i < 3; i++) trim.box(0, s.nose * .62 + lift * .6 - .035 + i * .035, zf + .01, s.W * .48, .008, .02, [.5, .5, .55]);
  dark.box(hw * .74, .36 + lift, zf - .04, .38, .13, .06, [.015, .015, .02]); dark.box(-hw * .74, .36 + lift, zf - .04, .38, .13, .06, [.015, .015, .02]);
  [-1, 1].forEach(sx => dark.box(sx * hw * .98, s.belt - .22 + lift, zr + L * .38, .05, .14, .5, [.02, .02, .03]));   // side intakes / vents
  // exhaust
  const ex = s.type === 'muscle' ? [-.6, -.42, .42, .6] : s.type === 'hyper' ? [-.12, .12] : [-.48, .48];
  ex.forEach(x => { trim.push().xf(M.T(x * hw, .36 + lift, zr - .02)).xf(M.RX(Math.PI / 2)).cyl(.07, .07, .16, 12, [.55, .56, .6]).pop(); dark.push().xf(M.T(x * hw, .36 + lift, zr - .02)).xf(M.RX(Math.PI / 2)).cyl(.055, .055, .17, 10, [.01, .01, .01]).pop(); });
  // headlights: shaped units + DRL strip; taillights: LED bar + units
  [-1, 1].forEach(sx => {
    lf.push().xf(M.T(sx * hw * .7, s.nose + lift - .1, zf - .09)).xf(M.RY(sx * -.22)).box(0, 0, 0, hw * .38, .07, .15, [1, 1, 1]).pop();
    lf.box(sx * hw * .7, s.nose + lift - .17, zf - .02, hw * .32, .022, .04, [.8, .9, 1]);
    lr.box(sx * hw * .56, s.tail + lift - .13, zr + .015, hw * .62, .075, .05, [1, .04, .04]);
  });
  lr.box(0, s.tail + lift - .12, zr + .008, hw * .5, .03, .04, [1, .08, .06]);
  if (s.type === 'rally') { [-1, 1].forEach(sx => { lf.push().xf(M.T(sx * hw * .38, s.nose + lift - .28, zf - .05)).sphere(.1, 8, 6, [1, .9, .5]).pop(); }); }
  // roof scoop / hood vents / spoiler
  if (s.type === 'rally') { body.box(0, s.roof + lift + .04, zr + L * .52, hw * .6, .1, .45, [1, 1, 1]); dark.box(0, s.roof + lift + .06, zr + L * .52 + .22, hw * .5, .05, .02, [.01, .01, .01]); }
  if (s.type === 'muscle') { body.box(0, s.hood + lift + .05, zr + L * .83, hw * .62, .09, .75, [1, 1, 1]); dark.box(0, s.hood + lift + .098, zr + L * .83 + .3, hw * .5, .02, .08, [.01, .01, .01]); }
  if (s.type === 'hyper') { [-1, 1].forEach(sx => dark.box(sx * hw * .3, s.hood + lift + .02, zr + L * .78, .2, .015, .5, [.01, .01, .01])); }
  if (s.wing) {
    const wy = s.wing === 3 ? s.roof + lift - .02 : s.wing === 2 ? s.deck + lift + .34 : s.deck + lift + .09, wz = zr + (s.wing === 3 ? .22 : .3);
    body.box(0, wy, wz, s.W * (s.wing === 3 ? .8 : .94), .045, .38, [1, 1, 1]);
    dark.box(0, wy + .045, wz - .17, s.W * (s.wing === 3 ? .8 : .94), .05, .04, [.03, .03, .04]);
    [-1, 1].forEach(sx => { body.box(sx * hw * .55, wy - (wy - s.deck - lift) / 2 + .02, wz, .06, Math.max(.08, wy - s.deck - lift + .05), .2, [.5, .5, .5]); dark.box(sx * hw * (s.wing === 3 ? .8 : .94), wy + .02, wz, .035, .16, .32, [.03, .03, .04]); });
  } else if (s.type === 'sedan') body.box(0, s.deck + lift + .02, zr + .22, s.W * .7, .035, .2, [1, 1, 1]);

  // ---------- body-type details ----------
  if (isPick) {                                                              // load bed walls, tailgate, bulkhead, liner
    const bz0 = zr + L * .03, bz1 = zr + L * .43, bl = bz1 - bz0, bh = .36, fy = s.deck - .32 + lift, rimY = fy + bh / 2;
    [-1, 1].forEach(sx => { body.box(sx * (hw * .93), rimY, (bz0 + bz1) / 2, .09, bh, bl, [1, 1, 1]); dark.box(sx * (hw * .93), fy + bh + .005, (bz0 + bz1) / 2, .1, .02, bl, [.03, .03, .035]); });
    body.box(0, rimY, bz0 + .04, hw * 1.84, bh, .09, [1, 1, 1]);                  // tailgate
    body.box(0, rimY + .1, bz1 - .04, hw * 1.84, bh + .2, .09, [1, 1, 1]);        // bulkhead behind the cab
    dark.box(0, fy + .012, (bz0 + bz1) / 2, hw * 1.6, .025, bl - .1, [.025, .025, .03]);   // bed liner
    dark.box(0, rimY + .1, bz1 - .09, hw * 1.7, .3, .02, [.02, .02, .025]);
    trim.box(0, s.deck - .06 + lift, bz0 + .06, .5, .05, .03, [.6, .6, .65]);     // tailgate handle
    if (s.lift > .3) [-1, 1].forEach(sx => dark.box(sx * hw * .98, s.belt + lift + .05, zr + L * .66, .05, .08, .75, [.02, .02, .025]));
  }
  if (s.type === 'suv' || s.type === 'wagon') {                              // roof rails + lower cladding
    const rz = zr + L * (CT[1] + CT[4]) / 2, rl = L * (CT[4] - CT[1]) * .86;
    [-1, 1].forEach(sx => { trim.box(sx * hw * .66, s.roof + lift + .03, rz, .035, .035, rl, [.5, .5, .55]); });
  }
  if (s.type === 'suv' || (s.type === 'rally') || s.type === 'hatch' && s.id === 'kestrel') {
    [-1, 1].forEach(sx => dark.box(sx * (hw - .02), .34 + lift, (wzF + wzR) / 2, .05, .16, L * .62, [.03, .03, .035]));
    dark.box(0, .26 + lift, zf - .02, s.W * .84, .1, .12, [.03, .03, .035]); dark.box(0, .26 + lift, zr + .02, s.W * .84, .1, .12, [.03, .03, .035]);
  }
  if (s.type === 'classic') {                                                // chrome bumpers, round lamps, grille
    trim.box(0, .36 + lift, zf + .03, s.W * .96, .09, .08, [.85, .86, .9]); trim.box(0, .36 + lift, zr - .03, s.W * .96, .09, .08, [.85, .86, .9]);
    [-1, 1].forEach(sx => { lf.push().xf(M.T(sx * hw * .62, s.nose + lift - .06, zf - .05)).xf(M.RX(Math.PI / 2)).cyl(.12, .12, .08, 16, [1, .96, .85]).pop(); trim.push().xf(M.T(sx * hw * .62, s.nose + lift - .06, zf - .03)).xf(M.RX(Math.PI / 2)).cyl(.14, .14, .03, 16, [.85, .86, .9]).pop(); });
    trim.box(0, s.nose * .62 + lift * .6, zf + .01, s.W * .34, .2, .05, [.8, .81, .85]);
  }
  if (s.type === 'hatch' || s.type === 'wagon') { dark.box(0, s.roof + lift - .1, zr + L * CT[1] - .02, s.W * .62, .035, .05, [.02, .02, .025]); }   // rear wiper / roof spoiler line
  if (s.type === 'roadster') {                                               // headrest fairings + roll hoops behind the seats
    [-1, 1].forEach(sx => { body.push().xf(M.T(sx * hw * .36, s.belt + lift + .08, zr + L * .435)).box(0, 0, 0, .46, .22, .62, [1, 1, 1]).pop(); dark.box(sx * hw * .36, s.belt + lift + .21, zr + L * .52, .2, .04, .03, [.02, .02, .025]); });
    body.box(0, s.deck + lift - .05, zr + L * .30, hw * 1.5, .06, .7, [1, 1, 1]);
  }

  // ---------- interior (seen through the transparent glass) ----------
  {
    const ic = s.int || [.07, .07, .08], ac = s.acc || [.55, .06, .06], yf = .38 + lift, rh = s.roof + lift;
    const zc = zr + L * (CT[3] + CT[4]) / 2 - (isRoad ? .0 : .05), cw = hw * .36, sh = Math.min(.5, (rh - yf) * .46);
    intr.box(0, yf - .02, zr + L * (CT[0] + CT[5]) / 2, hw * 1.5, .04, L * (CT[5] - CT[0]) * .9, [.03, .03, .035]);             // floor
    [-1, 1].forEach(sx => {
      intr.box(sx * cw, yf + .15, zc, .5, .16, .52, ic);                                                                          // seat cushion
      intr.push().xf(M.T(sx * cw, yf + .18 + sh / 2, zc - .24)).xf(M.RX(-.16)).box(0, 0, 0, .5, sh, .12, ic).pop();               // seat back
      intr.box(sx * cw, yf + .24 + sh + .1, zc - .29, .24, .18, .09, ic);                                                         // headrest
      intr.box(sx * (cw - .22), yf + .22 + sh * .5, zc - .24, .04, sh * .8, .13, ac);                                             // side bolster accent
    });
    intr.box(0, yf + .13, zc + .12, .16, .26, .9, [.04, .04, .045]);                                                              // centre console
    const dz = zr + L * CT[4] - .02, dy = Math.min(s.belt + lift - .08, rh - .3);
    intr.box(0, dy, dz, hw * 1.6, .2, .34, [.05, .05, .055]); intr.box(0, dy + .13, dz - .06, hw * 1.55, .05, .3, ic);          // dashboard
    intr.box(0, dy + .02, dz - .02, .5, .1, .02, ac);                                                                              // centre screen / accent strip
    intr.push().xf(M.T(cw, dy + .1, dz - .24)).xf(M.RX(-1.0)).cyl(.185, .185, .035, 18, [.03, .03, .035]).pop();                  // steering wheel
    intr.push().xf(M.T(cw, dy + .02, dz - .1)).xf(M.RX(-1.0)).cyl(.03, .03, .22, 8, [.04, .04, .045]).pop();
    if (!['gt', 'hyper', 'roadster', 'rally', 'coupe'].includes(s.type) || s.type === 'rally') {
      const rz = zr + L * (CT[1] + CT[2]) / 2 + .1;
      intr.box(0, yf + .15, rz, hw * 1.5, .16, .46, ic); intr.push().xf(M.T(0, yf + .18 + sh / 2, rz - .22)).xf(M.RX(-.12)).box(0, 0, 0, hw * 1.5, sh, .1, ic).pop();   // rear bench
    }
  }
  // number plates: "TZ RACING"
  const pw = .31, ph = .077, py = .48 + lift * .6;
  plate.quad([pw, py - ph, zr - .012], [-pw, py - ph, zr - .012], [-pw, py + ph, zr - .012], [pw, py + ph, zr - .012], [1, 1, 1], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  plate.quad([-pw, py - ph, zf + .004], [pw, py - ph, zf + .004], [pw, py + ph, zf + .004], [-pw, py + ph, zf + .004], [1, 1, 1], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  const b = m => m.build(gl), wr = s.wr, ww = s.type === 'rally' ? .27 : .3;
  return { body: b(body), glass: b(glass), dark: b(dark), trim: b(trim), lf: b(lf), lr: b(lr), plate: b(plate), int: b(intr), spec: s,
    wheelR: wr, wx: hw - ww + .03, wzF, wzR, ww, arch: buildArch(gl, wr) };
}
/* dark wheel-well disc that gives the illusion of an arch cut-out */
function buildArch(gl, r) {
  const mb = new MB(); mb.push().xf(M.RZ(Math.PI / 2)).cyl(r * 1.22, r * 1.22, .06, 24, [.01, .01, .012], [.01, .01, .012]).pop(); return mb.build(gl);
}
/* wheel = tyre + disc (rubber) and rim + spokes + caliper (metal); axle along X */
function buildWheel(gl, r, w, rim) {
  const tire = new MB(), met = new MB(), c = rim.c;
  tire.push().xf(M.T(w / 2, 0, 0)).xf(M.RZ(Math.PI / 2)).cyl(r, r, w, 28, [.045, .045, .05], [.05, .05, .055]).pop();
  tire.push().xf(M.T(w / 2, 0, 0)).xf(M.RZ(Math.PI / 2)).cyl(r * .985, r * .985, w * 1.02, 28, [.03, .03, .035]).pop();
  tire.push().xf(M.T(w * .16, 0, 0)).xf(M.RZ(Math.PI / 2)).cyl(r * .6, r * .6, .022, 22, [.42, .42, .45], [.5, .5, .54]).pop();         // brake disc
  met.push().xf(M.T(w / 2 + .01, 0, 0)).xf(M.RZ(Math.PI / 2)).cyl(r * .68, r * .68, w * .86, 26, mulc(c, .55), c).pop();                    // barrel
  met.push().xf(M.T(w / 2 + .012, 0, 0)).xf(M.RZ(Math.PI / 2)).cyl(r * .22, r * .22, w * .98, 12, mulc(c, .8), mulc(c, .95)).pop();         // hub
  for (let k = 0; k < rim.sp; k++) met.push().xf(M.T(w / 2 + w * .39, 0, 0)).xf(M.RX(k * Math.PI * 2 / rim.sp)).box(0, r * .35, 0, .03, r * .46, r * (rim.sp > 8 ? .07 : .12), c).pop();
  met.box(w * .22, r * .44, r * .2, .05, .1, .16, [.9, .05, .05]);                                                                           // caliper
  return { tire: tire.build(gl), rim: met.build(gl) };
}

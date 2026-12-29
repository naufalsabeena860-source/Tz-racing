/* TZ Racing :: world/def.js — world layout constants and analytic shapes (circuit, mountains, biomes, airstrip) */
'use strict';

const WD = {
  N: 1281, CELL: 4, HALF: 2560, CH: 40, NC: 32, SEA: 0,
  /* island outline (radii of the ellipse, before domain warp) */
  isle: { rx: 2250, rz: 2100 },
  /* Summit Peak (original mountain) and Alpine Peak (snow mountain, counter-clockwise road) */
  mount: { id: 'mountain', x: 480, z: -460, Hm: 265, Rb: 640, rs: 40, R0: 610, rEnd: 90, grade: .06, th0: 148 * Math.PI / 180, dir: 1, sd: 0 },
  alp: { id: 'alpine', x: -900, z: -880, Hm: 320, Rb: 660, rs: 40, R0: 630, rEnd: 70, grade: .064, th0: 32 * Math.PI / 180, dir: -1, sd: 61 },
  circuit: { x: -450, z: 120 },
  town: { x: -100, z: 820, r: 240 },
  plaza: { x: 430, z: 640, r: 100 },
  /* Red Mesa desert biome + hubs */
  desert: { x: 1560, z: 560, rx: 900, rz: 820 },
  camp: { x: 1180, z: 700, r: 62 },
  strip: { x0: 940, z0: 140, x1: 2070, z1: 140, r: 26, y: 11, dx0: 1010, dlen: 804 },
  lakes: [{ x: 260, z: -1620, r: 330, k: 1.15, depth: 15, s: 3 }, { x: -1760, z: 780, r: 270, k: .9, depth: 14, s: 8 }, { x: 1060, z: -1500, r: 210, k: 1, depth: 12, s: 5 }]
};
for (const m of [WD.mount, WD.alp]) { m.slope = m.Hm / (m.Rb - m.rs); m.c = m.slope / m.grade; }
WD.mounts = [WD.mount, WD.alp];
{ const ls = spiralAt(WD.alp.R0, WD.alp), a = Math.atan2(ls.z - WD.alp.z, ls.x - WD.alp.x); WD.lodge = { x: ls.x + Math.cos(a) * 74, z: ls.z + Math.sin(a) * 74, r: 50 }; }

/* cone profile with softened foot; returns height above the plains */
function mountainH(r, m) {
  m = m || WD.mount; const p = clamp((m.Rb - r) / (m.Rb - m.rs), 0, 1);
  const pe = (m.Rb - m.rEnd + 12) / (m.Rb - m.rs);
  const q = Math.min(p, pe);
  return m.Hm * (q < .1 ? q * q / .2 : q - .05);
}
/* spiral point for radius r (r goes R0 → rEnd as the road climbs) */
function spiralAt(r, m) {
  m = m || WD.mount; const th = m.th0 + (m.dir || 1) * m.c * Math.log(m.R0 / r);
  const rr = r * (1 + .028 * Math.sin(th * 3.1) * smooth(m.R0, m.R0 - 80, r) * smooth(m.rEnd, m.rEnd + 40, r));
  return { x: m.x + rr * Math.cos(th), z: m.z + rr * Math.sin(th), th, r };
}
/* closed circuit: star-shaped polar curve around the lowlands */
function circuitPts(n) {
  const c = WD.circuit, pts = [];
  for (let i = 0; i < n; i++) {
    const f = i / n * Math.PI * 2;
    const r = 300 + 88 * Math.sin(2 * f + .6) + 58 * Math.sin(3 * f + 1.9) + 24 * Math.sin(5 * f + .3);
    pts.push([c.x + r * Math.cos(f), c.z + r * Math.sin(f) * .92]);
  }
  return pts;
}
/* biome weights (0..1): desert and snow */
function desertW(x, z) {
  const D = WD.desert, q = Math.hypot((x - D.x) / D.rx, (z - D.z) / D.rz) + (fbm(x * .0016 + 11, z * .0016 + 3, 3) - .5) * .45;
  return 1 - smooth(.6, .95, q);
}
function snowW(x, z) {
  const m = WD.alp, r = Math.hypot(x - m.x, z - m.z) + (fbm(x * .004 + 5, z * .004 + 1, 3) - .5) * 160;
  return 1 - smooth(m.Rb * .28, m.Rb * .62, r);
}

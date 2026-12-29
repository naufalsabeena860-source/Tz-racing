/* TZ Racing :: core/noise.js — deterministic value noise */
'use strict';

function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx*fx*(3 - 2*fx), v = fz*fz*(3 - 2*fz);
  const a = hash2(ix, iz), b = hash2(ix+1, iz), c = hash2(ix, iz+1), d = hash2(ix+1, iz+1);
  return a + (b - a)*u + (c - a)*v + (a - b - c + d)*u*v;
}
function fbm(x, z, oct) {
  let s = 0, a = .5, f = 1, n = 0;
  for (let i = 0; i < (oct || 5); i++) { s += a * vnoise(x*f + i*17.3, z*f - i*9.1); n += a; f *= 2.03; a *= .5; }
  return s / n;
}
function ridge(x, z, oct) {
  let s = 0, a = .5, f = 1, n = 0;
  for (let i = 0; i < (oct || 4); i++) { const v = 1 - Math.abs(vnoise(x*f + i*5.7, z*f + i*3.3)*2 - 1); s += a*v*v; n += a; f *= 2.1; a *= .5; }
  return s / n;
}
/* periodic noise for seamless textures; period P (integer) */
function pnoise(x, y, P) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx*fx*(3 - 2*fx), v = fy*fy*(3 - 2*fy);
  const w = i => ((i % P) + P) % P;
  const a = hash2(w(ix), w(iy)), b = hash2(w(ix+1), w(iy)), c = hash2(w(ix), w(iy+1)), d = hash2(w(ix+1), w(iy+1));
  return a + (b - a)*u + (c - a)*v + (a - b - c + d)*u*v;
}
function pfbm(x, y, P, oct) {
  let s = 0, a = .5, f = 1, n = 0;
  for (let i = 0; i < (oct || 4); i++) { s += a * pnoise(x*f, y*f, P*f); n += a; f *= 2; a *= .5; }
  return s / n;
}

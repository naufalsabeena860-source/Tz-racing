/* TZ Racing :: core/weather.js — lighting/atmosphere presets (all colours given in sRGB, converted to linear) */
'use strict';

function makeEnv(o) {
  const e = Object.assign({ exposure: 1, fogD: .00045, fogH: .004, night: 0, wet: 0, cloudA: .8, bloom: .5, bloomThr: .72, vignette: .45, sat: 1.08, contrast: 1.05, lamp: 0, win: 1 }, o);
  ['hor','zen','gnd','fog','ambS','ambG','cloud','sunC'].forEach(k => { e[k] = Array.isArray(e[k]) && e[k].lin ? e[k] : lin(e[k]); e[k].lin = true; });
  e.sunC = e.sunC.map(v => v * o.sunI);
  const l = Math.hypot(e.sun[0], e.sun[1], e.sun[2]); e.sun = e.sun.map(v => v / l);
  return e;
}
const WEATHER = {
  sunset: makeEnv({ hor: [1.0,.55,.34], zen: [.14,.22,.52], gnd: [.20,.12,.12], fog: [.88,.55,.46], ambS: [.45,.5,.78], ambG: [.42,.25,.2], cloud: [1,.62,.5], sunC: [1,.62,.34], sunI: 4.2,
    sun: [-.35,.2,.92], exposure: 1.05, fogD: .00048, bloom: .65, lamp: .6, win: 1.1, sat: 1.15 }),
  night:  makeEnv({ hor: [.11,.14,.27], zen: [.008,.015,.065], gnd: [.02,.03,.06], fog: [.07,.09,.2], ambS: [.14,.2,.42], ambG: [.05,.06,.1], cloud: [.25,.3,.5], sunC: [.55,.65,1], sunI: .75,
    sun: [-.4,.55,.55], exposure: 1.35, fogD: .00062, night: 1, cloudA: .5, bloom: .95, bloomThr: .6, lamp: 2.2, win: 2.4, vignette: .55 }),
  day:    makeEnv({ hor: [.74,.85,.96], zen: [.12,.36,.8], gnd: [.3,.34,.3], fog: [.7,.82,.94], ambS: [.5,.62,.9], ambG: [.3,.3,.26], cloud: [1,1,1], sunC: [1,.95,.86], sunI: 5.2,
    sun: [.4,.78,.5], exposure: .9, fogD: .00036, bloom: .28, bloomThr: .85, lamp: 0, win: .1, sat: 1.05 }),
  rain:   makeEnv({ hor: [.46,.5,.56], zen: [.22,.26,.34], gnd: [.2,.22,.24], fog: [.42,.46,.52], ambS: [.5,.55,.65], ambG: [.28,.3,.32], cloud: [.55,.57,.62], sunC: [.7,.72,.8], sunI: 1.4,
    sun: [.2,.5,.3], exposure: 1.1, fogD: .0011, wet: 1, cloudA: 1, bloom: .4, lamp: 1.2, win: .9, sat: .9, contrast: 1.02, vignette: .55 })
};
function envMix(a, b, t) {
  const o = {};
  for (const k in a) {
    const x = a[k], y = b[k];
    o[k] = Array.isArray(x) ? x.map((v, i) => v + (y[i] - v) * t) : (typeof x === 'number' ? x + (y - x) * t : x);
    if (Array.isArray(x)) o[k].lin = true;
  }
  const l = Math.hypot(o.sun[0], o.sun[1], o.sun[2]); o.sun = o.sun.map(v => v / l);
  return o;
}

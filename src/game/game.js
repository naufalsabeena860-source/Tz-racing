/* TZ Racing :: game/game.js — core state, vehicle drawing, camera, weather, main loop */
'use strict';

const G = {
  scene: 'splash', prevScene: null, t: 0, sceneT: 0, time: 0, R: null, W: null, loaded: false, progress: 0, loadMsg: '',
  veh: null, bots: [], traffic: [], show: null, hidePlayer: false, mode: 'free', modeState: null, near: null, paused: false,
  cam: { x: 0, y: 5, z: 0, yaw: 0, fov: 62, shake: 0, view: 0, orbit: 0, ox: 0, oy: 0, oz: 0, ang: 0.6, tilt: .16, dist: 7 },
  env: null, envFrom: null, envTo: null, wxT: 1, wxName: 'sunset', dyn: false, dynT: 0,
  events: [], toasts: [], popups: [], flash: 0, fps: 60, frames: 0, slow: 0, input: { steer: 0, gas: 0, brake: 0, hand: false, nitro: false },
  models: {}, wheelCache: {}, accum: 0, last: 0, fade: 0, fadeTo: null, stats: {}, hudHide: false, fpsT: 0
};

/* ---------------- models ---------------- */
function modelOf(spec) { return G.models[spec.id] || (G.models[spec.id] = buildCar(G.R.gl, spec)); }
function wheelsOf(spec, rimIdx) { const k = spec.id + ':' + rimIdx; return G.wheelCache[k] || (G.wheelCache[k] = buildWheel(G.R.gl, spec.wr, modelOf(spec).ww, RIMS[rimIdx])); }
function paintColor(v) { return hex(PAINTS[v.paintIdx % PAINTS.length].c); }

function newVeh(id, o) {
  o = o || {}; const spec = carById(id), v = makeVeh(spec, o.paint !== undefined ? o.paint : spec.paint, o.rim || 0, o.up || null);
  v.ai = !!o.ai; v.name = o.name || ''; v.skill = o.skill || .92; v.lane = o.lane || 0; return v;
}
function playerFromSave() {
  const id = Save.d.sel, lk = Save.lookOf(id), v = newVeh(id, { paint: lk.paint, rim: lk.rim, up: Save.upOf(id) }); v.name = 'You'; return v;
}
function refreshPlayerCar() { const p = G.veh, v = playerFromSave(); if (p) { v.x = p.x; v.y = p.y; v.z = p.z; v.yaw = p.yaw; } G.veh = v; }

function drawVeh(R, v, env, shadow, lights) {
  const m = modelOf(v.spec), s = v.spec, W = G.W;
  const root = M.model(v.x, v.y + v.bump * .5, v.z, v.yaw, v.pitch, v.roll);
  if (shadow) {
    R.draw(m.body, root, {}); R.draw(m.glass, root, {}); R.draw(m.dark, root, {});
  } else {
    R.draw(m.body, root, { tint: paintColor(v), rough: .26, metal: .12, refl: .5, clear: .9, flake: .14 });
    R.draw(m.int, root, { rough: .75, refl: .05, tint: [1, 1, 1] }); R.draw(m.dark, root, { rough: .55, refl: .1, tint: [1, 1, 1] }); R.draw(m.trim, root, { rough: .3, metal: .9, refl: .5, tint: [1, 1, 1] });
    const hl = 1.2 + env.night * 2 + env.wet * 1.2, brk = v.in.brake > .1 || (v.vF > 1 && v.in.gas === 0 && v.speed > 5 && false) ? 2.2 : .9 + env.night * .8;
    R.draw(m.lf, root, { emis: hl, tint: [1, 1, 1] }); R.draw(m.lr, root, { emis: brk + (v.vF < -1 ? .6 : 0), tint: [1, .1, .07] }); R.draw(m.plate, root, { tex: G.plateTex, rough: .4, emis: .12 });
  }
  const w = wheelsOf(s, v.rimIdx), steer = v.steerV * .42 * (1 - clamp(v.speed / 90, 0, .55));
  for (let i = 0; i < 4; i++) {
    const left = !(i & 1), z = i < 2 ? m.wzF : m.wzR, flip = left ? 0 : Math.PI;
    const lm = M.mul(root, M.mul(M.T((left ? 1 : -1) * m.wx, s.wr + v.susp[i], z), M.mul(M.RY(flip + (i < 2 ? steer * (left ? 1 : 1) : 0)), M.RX(v.spin * (left ? 1 : -1)))));
    if (shadow) { R.draw(w.tire, lm, {}); continue; }
    R.draw(w.tire, lm, { rough: .92, refl: .04, tint: [1, 1, 1] }); R.draw(w.rim, lm, { rough: .28, metal: .85, refl: .6, tint: [1, 1, 1] });
    R.draw(m.arch, M.mul(root, M.T((left ? 1 : -1) * (m.wx - .02), s.wr + v.susp[i] * .3, z)), { rough: .9, tint: [1, 1, 1] });
  }
  if (!shadow) R.draw(m.glass, root, { rough: .03, refl: 1, tint: [1, 1, 1], alpha: .74, blend: 'alpha' });       // transparent windows: interior visible
  if (!shadow && lights && (env.night > .3 || env.wet > .5)) {
    // headlight pools on the ground
    const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), len = 16, wd = 4.2, gy = (W.groundY(v.x + sy * 8, v.z + cy * 8));
    const q = new MB(), n = [1, 0, 0], c = [1, .95, .8], rx = cy * wd, rz = -sy * wd, x0 = v.x + sy * 1.5, z0 = v.z + cy * 1.5, x1 = v.x + sy * len, z1 = v.z + cy * len;
    const A_ = [x0 - rx * .4, gy + .15, z0 - rz * .4], B_ = [x0 + rx * .4, gy + .15, z0 + rz * .4], C_ = [x1 + rx, gy + .15, z1 + rz], D_ = [x1 - rx, gy + .15, z1 - rz];
    G.lightMB = G.lightMB || new DynMesh(R.gl, 6 * 4);
    const D = G.lightMB.data; let k = G.lightN || 0;
    [[A_, 0, 1], [B_, 1, 1], [C_, 1, 0], [A_, 0, 1], [C_, 1, 0], [D_, 0, 0]].forEach(p => { const o = k * 11; D.set([p[0][0], p[0][1], p[0][2], 1, 1, 0, c[0], c[1], c[2], p[1] * .5 + .25, p[2] * .5 + .25], o); k++; });
    G.lightN = k;
  }
}
function drawVehicles(R, env, shadow) {
  const eye = R.eye, list = G.vehList();
  for (const v of list) {
    if (!shadow && !R.visible(v.x, v.y + 1, v.z, 4)) continue;
    const d = Math.hypot(v.x - eye[0], v.z - eye[2]); if (!shadow && d > 520) continue;
    drawVeh(R, v, env, shadow, v === G.veh || d < 120);
  }
}
G.vehList = () => { const l = []; if (G.show) l.push(G.show); else { if (G.veh && !G.hidePlayer) l.push(G.veh); for (const b of G.bots) l.push(b); for (const t of G.traffic) l.push(t); for (const r of Net.vehs()) l.push(r); } return l; };

/* ---------------- weather ---------------- */
function setWeather(name, instant) {
  if (name === 'dynamic') { G.dyn = true; name = G.dynList[G.dynI % 4]; } else G.dyn = false;
  G.wxName = name; G.envTo = WEATHER[name]; if (instant || !G.env) { G.env = G.envTo; G.wxT = 1; } else { G.envFrom = G.env; G.wxT = 0; }
}
G.dynList = ['sunset', 'night', 'rain', 'day']; G.dynI = 0;
function updateEnv(dt) {
  if (G.dyn) { G.dynT += dt; if (G.dynT > 80) { G.dynT = 0; G.dynI++; G.wxName = G.dynList[G.dynI % 4]; G.envFrom = G.env; G.envTo = WEATHER[G.wxName]; G.wxT = 0; } }
  if (G.wxT < 1) { G.wxT = Math.min(1, G.wxT + dt / 3.5); G.env = G.wxT >= 1 ? G.envTo : envMix(G.envFrom, G.envTo, G.wxT); }
}

/* ---------------- camera ---------------- */
const CAMNAMES = ['Chase camera', 'Far camera', 'Hood camera', 'Bumper camera'];
function updateCamera(dt) {
  const c = G.cam, v = G.veh, W = G.W;
  if (G.scene !== 'play' && G.scene !== 'pause' && G.scene !== 'players' && G.scene !== 'results' && !(G.scene === 'events' && G.eventsFrom === 'pause')) {         // showcase orbit
    const spot = G.spot, r = c.dist, a = c.ang, tl = c.tilt, k = Math.min(1, dt * 6);
    const sh = G.sheet ? 0 : r * .27, tx = spot.x - Math.cos(a) * sh, ty = spot.y + 1.0, tz = spot.z + Math.sin(a) * sh;
    const ex = spot.x + Math.sin(a) * r * Math.cos(tl) - Math.cos(a) * sh, ez = spot.z + Math.cos(a) * r * Math.cos(tl) + Math.sin(a) * sh;
    const ey = Math.max(ty + Math.sin(tl) * r + .4, W.groundY(ex, ez) + .7);
    c.x += (ex - c.x) * k; c.y += (ey - c.y) * k; c.z += (ez - c.z) * k;
    c.tx = tx; c.ty = ty + .1; c.tz = tz; c.fov += ((G.scene === 'menu' ? 38 : 42) - c.fov) * k; return;
  }
  const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), vy = v.speed > 6 ? Math.atan2(v.vx, v.vz) : v.yaw;
  let ty = v.yaw + (v.speed > 8 && !v.air ? wrapAng(vy - v.yaw) * .35 : 0);
  c.yaw += wrapAng(ty - c.yaw) * Math.min(1, dt * 4.2);
  const sp = v.speed, view = c.view;
  const dist = view === 0 ? 6.4 + sp * .018 : 9.5 + sp * .03, h = view === 0 ? 2.1 : 3.2;
  let ex, ey, ez, tx, tyy, tz;
  if (view === 2 || view === 3) {
    const fwd = view === 2 ? .6 : 2.2, up = view === 2 ? 1.25 : .55;
    ex = v.x + sy * fwd; ez = v.z + cy * fwd; ey = v.y + up; c.yaw = v.yaw; tx = v.x + sy * 30; tz = v.z + cy * 30; tyy = v.y + up + v.pitch * -12 + .2;
    c.x = ex; c.y = ey; c.z = ez;
  } else {
    ex = v.x - Math.sin(c.yaw) * dist; ez = v.z - Math.cos(c.yaw) * dist; ey = v.y + h + (v.air ? 0 : 0);
    ey = Math.max(ey, W.groundY(ex, ez) + 1.0);
    const k = Math.min(1, dt * 7);
    c.x += (ex - c.x) * k; c.z += (ez - c.z) * k; c.y += (ey - c.y) * Math.min(1, dt * 5);
    { const q = camClip(v.x, v.z, c.y, c.x, c.z); c.x = q[0]; c.z = q[1]; }
    if (c.y < W.groundY(c.x, c.z) + .9) c.y = W.groundY(c.x, c.z) + .9;
    tx = v.x + sy * 3.5; tz = v.z + cy * 3.5; tyy = v.y + 1.1;
  }
  c.tx = tx; c.ty = tyy; c.tz = tz;
  const fovT = (view === 2 ? 72 : 60) + clamp(sp * .16, 0, 15) + (v.nitroOn ? 8 : 0);
  c.fov += (fovT - c.fov) * Math.min(1, dt * 3);
  c.shake = Math.max(c.shake * Math.exp(-dt * 5), v.crash * .02 + (v.surf !== 'road' && !v.air ? sp * .0011 : 0) + sp * .00035);
}

/* ---------------- frame ---------------- */
/* pull the chase camera in front of walls so it never sits inside a building */
function camClip(vx, vz, y, x, z) {
  const cols = G.W && G.W.cols; if (!cols) return [x, z];
  const n = 10;
  for (let i = 1; i <= n; i++) {
    const f = i / n, px = vx + (x - vx) * f, pz = vz + (z - vz) * f;
    for (let k = 0; k < cols.length; k++) { const c = cols[k]; if (px > c[0] - .7 && px < c[1] + .7 && pz > c[2] - .7 && pz < c[3] + .7 && y < c[4] + .5) { const g = (i - 1) / n; return [vx + (x - vx) * g, vz + (z - vz) * g]; } }
  }
  return [x, z];
}
function render() {
  const R = G.R, W = G.W, c = G.cam, env = G.env, t = G.time;
  R.resize();
  const sh = c.shake, jx = (Math.random() - .5) * sh, jy = (Math.random() - .5) * sh;
  const eye = [c.x + jx, c.y + jy, c.z + jx * .5], tgt = [c.tx, c.ty, c.tz];
  R.setCamera(env, eye, tgt, c.fov * Math.PI / 180, t);
  const focus = G.scene === 'play' || G.scene === 'pause' || G.scene === 'players' || G.scene === 'results' || (G.scene === 'events' && G.eventsFrom === 'pause') ? (G.veh ? [G.veh.x, G.veh.y, G.veh.z] : tgt) : (G.show ? [G.show.x, G.show.y, G.show.z] : tgt);
  G.lightN = 0;
  R.shadowPass(focus, () => W.drawShadow(R, focus, () => drawVehicles(R, env, true)));
  R.beginScene();
  W.draw(R, env, t);
  drawVehicles(R, env, false);
  if (G.lightN && G.lightMB) { G.lightMB.n = G.lightN; G.lightMB.upload(); R.draw(G.lightMB, null, { kind: 5, tex: W.tex.glow, alpha: .5 * clamp(env.night * 1.2 + env.wet * .5, 0, 1), blend: 'add' }); }
  Particles.draw(R, W.tex.glow);
  W.drawTransparent(R, env, t, G.near);
  const sp = G.veh && (G.scene === 'play') ? G.veh.speed : 0;
  R.endScene({ speed: clamp((sp - 30) / 55, 0, 1) * (G.veh && G.veh.nitroOn ? .15 : .09), flash: G.flash });
}

function frame(ts) {
  requestAnimationFrame(frame);
  const dtR = Math.min(.1, (ts - (G.last || ts)) / 1000); G.last = ts; G.t += dtR; G.sceneT += dtR;
  // fps / adaptive quality
  G.fpsT += dtR; G.frames++; if (G.fpsT >= 1) { G.fps = G.frames / G.fpsT; G.frames = 0; G.fpsT = 0; Safe.guard('adapt', adaptQuality); }
  Safe.tick(dtR);
  if (G.loaded) {
    G.accum += dtR; let n = 0;
    while (G.accum >= 1 / 60 && n < 4) { Safe.guard('step', () => stepGame(1 / 60)); G.accum -= 1 / 60; n++; } if (n === 4) G.accum = 0;
    Safe.guard('net', () => Net.frame(dtR));
    Safe.guard('camera', () => updateCamera(dtR));
    Safe.guard('particles', () => Particles.update(dtR));
    Safe.guard('render', render);
  } else G.R.gl.clear(G.R.gl.COLOR_BUFFER_BIT);
  UI.begin(G.uiCanvas);
  if (Keyboard.active) { UI.block = true; Input.pressed = {}; }                                   // the on-screen keyboard owns the input
  if (!G.noUI) Safe.guard('ui', () => { Screens.draw(dtR); Keyboard.draw(); });
  Input.endFrame();
}

function adaptQuality() { Safe.adapt(); }
function applyQuality() {
  let q = Save.d.set.quality; if (q === 'auto') q = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 'med' : 'high';
  if (Safe.mode) q = 'low';
  G.R.setQuality(q); Particles.setMax(q);
}
function toast(msg, col) { G.toasts.push({ t: 0, msg, col }); if (G.toasts.length > 4) G.toasts.shift(); }
function popup(msg, col, big) { G.popups.push({ t: 0, msg, col, big }); if (G.popups.length > 3) G.popups.shift(); }

async function boot() {
  const canvas = document.getElementById('gl'), ui = document.getElementById('ui'); G.uiCanvas = ui;
  Safe.init(); try { await TZMods.loadAll(); } catch (e) { console.warn('[mods]', e); }
  Save.load(); Input.init(ui);
  try { G.R = new Renderer(canvas); } catch (e) { document.getElementById('err').textContent = 'This device does not support WebGL2.\n' + e.message; document.getElementById('err').style.display = 'block'; return; }
  applyQuality(); G.R.resize();
  setWeather(Save.d.set.weather === 'dynamic' ? 'dynamic' : Save.d.set.weather || 'sunset', true);
  requestAnimationFrame(frame);
  G.W = new World(G.R);
  await G.W.generate((v, m) => { G.progress = v; G.loadMsg = m; });
  G.plateTex = G.R.texture(TexGen.plate(), { repeat: false });
  Particles.init(G.R.gl, G.W.tex.glow);
  G.spot = { x: WD.plaza.x - 14, y: G.W.groundY(WD.plaza.x - 14, WD.plaza.z + 10) + .1, z: WD.plaza.z + 10 };
  G.veh = playerFromSave(); prepMenuScene();
  G.W.prebuild(G.R, G.spot.x, G.spot.z, 700);
  G.loaded = true;
  if (Safe.mode) toast('Safe mode: graphics reduced after an unexpected close (Settings to change)', UI.C.gold);
}

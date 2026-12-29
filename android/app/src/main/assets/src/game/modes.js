/* TZ Racing :: game/modes.js — scenes, free roam / race / hill climb / drift zone logic, rewards, events, challenges */
'use strict';

function goScene(name) { G.prevScene = G.scene; G.scene = name; G.sceneT = 0; G.fade = 1; A.click(); }

/* ---------- showroom / menu scene ---------- */
function setShow(id, o) {
  o = o || {}; const lk = Save.lookOf(id), up = Save.upOf(id);
  const v = newVeh(id, { paint: o.paint !== undefined ? o.paint : lk.paint, rim: o.rim !== undefined ? o.rim : lk.rim, up });
  v.x = G.spot.x; v.z = G.spot.z; v.y = G.spot.y; v.yaw = G.show ? G.show.yaw : 2.4; v.in = { steer: 0, gas: 0, brake: 0, hand: false, nitro: false };
  G.show = v; return v;
}
function prepMenuScene() {
  G.hidePlayer = true; setShow(Save.d.sel); G.cam.dist = 10.5; G.cam.ang = .55; G.cam.tilt = .12; G.cam.fov = 38;
  Object.assign(G.cam, { x: G.spot.x + 5, y: G.spot.y + 2, z: G.spot.z + 6 });
  setWeather(Save.d.set.weather === 'dynamic' ? 'dynamic' : Save.d.set.weather, true);
}
function setupMenuScene() { prepMenuScene(); G.scene = 'menu'; G.sceneT = 0; }
function enterShowScene(name) { G.hidePlayer = true; if (!G.show) setShow(Save.d.sel); goScene(name); }

/* ---------- starting modes ---------- */
function clearMode() { G.bots = []; G.traffic = []; G.race = null; G.climb = null; G.ev = null; G.drift = null; G.modeState = null; G.near = null; G.results = null; if (G.W) G.W.markers = []; }
function beginPlay(mode) {
  G.show = null; G.hidePlayer = false; G.mode = mode; G.scene = 'play'; G.sceneT = 0; G.fade = 1; G.hudHide = false;
  G.cam.view = Save.d.set.cam || 0; G.cam.fov = 62; G.cam.shake = 0; refreshPlayerCar(); G.veh.name = 'You';
}
function snapCamera() { const v = G.veh, c = G.cam; c.yaw = v.yaw; c.x = v.x - Math.sin(v.yaw) * 7; c.z = v.z - Math.cos(v.yaw) * 7; c.y = v.y + 2.6; }
function spawnTraffic() {
  if (typeof Net !== 'undefined' && Net.active()) { G.traffic = []; return; }
  const road = G.W.roads.circ, ids = ['bolt', 'stallion', 'falcon', 'shadow'];
  prepAI(road); G.traffic = [];
  for (let k = 0, nT = Safe.limits().traffic; k < nT; k++) {
    const i = Math.floor(road.n * (k + .5) / 4) % road.n, v = newVeh(ids[k], { ai: true, paint: (k * 3 + 4) % PAINTS.length, name: 'traffic' });
    placeVeh(v, road.x[i] - road.tz[i] * (k % 2 ? 3 : -3), road.z[i] + road.tx[i] * (k % 2 ? 3 : -3), Math.atan2(road.tx[i], road.tz[i]), G.W);
    v.skill = .52 + k * .03; v.lane = k % 2 ? 3 : -3; v.traffic = true; v.ai_i = i; G.traffic.push(v);
  }
}
function startFree(at) {
  clearMode(); beginPlay('free'); const W = G.W, v = G.veh;
  const p = at || Save.d.pos;
  if (p && W.groundY(p.x, p.z) > -1) placeVeh(v, p.x, p.z, p.yaw, W); else placeVeh(v, -190, 820, Math.PI / 2, W);
  G.W.prebuild(G.R, v.x, v.z, 600); snapCamera(); spawnTraffic(); G.W.events = G.events; setWeather(Save.d.set.weather === 'dynamic' ? 'dynamic' : Save.d.set.weather);
  const bonus = Save.daily(); if (bonus) { Save.add(bonus); Save.persist(); popup('DAILY BONUS  +' + fmtMoney(bonus), UI.C.gold, true); A.cash(); }
}
function savePos() { const v = G.veh; if (v && G.mode === 'free') Save.d.pos = { x: v.x, z: v.z, yaw: v.yaw }; Save.persist(); }

/* starting-grid slot k on the circuit (shared by offline and online races) */
function raceSlot(road, k) { const n = road.n, row = k >> 1, side = (k & 1) ? 1 : -1, back = 9 + row * 8.5, i = ((n - Math.round(back / 3)) % n + n) % n; return { i, x: road.x[i] - road.tz[i] * side * 3.3, z: road.z[i] + road.tx[i] * side * 3.3, yaw: Math.atan2(road.tx[i], road.tz[i]) }; }
function startRace(o) {
  o = o || {}; const S = Save.d.set, W = G.W, road = W.roads.circ, kind = o.ta ? 'ta' : o.elim ? 'elim' : 'race'; clearMode(); beginPlay('race'); prepAI(road);
  const v = G.veh, n = road.n, lim = Safe.limits().bots, N = kind === 'ta' ? 0 : kind === 'elim' ? Math.min(lim, Math.max(S.bots, 4)) : clamp(S.bots, 1, lim), laps = kind === 'race' ? clamp(S.laps, 1, 5) : 3;
  const names = ['Kai', 'Rex', 'Zara', 'Vik', 'Luna', 'Drift K', 'Ace'], pool = CARS.filter(c => c.id !== v.spec.id);
  const slotPos = k => raceSlot(road, k);
  const all = [v];
  for (let k = 0; k < N; k++) {
    const c = pool[(k * 3 + 1) % pool.length], b = newVeh(c.id, { ai: true, paint: (k * 5 + 1) % PAINTS.length, name: names[k], up: { eng: 1, tur: 0, tyr: 1, brk: 1 } });
    b.skill = clamp(.8 + k * .02 + (Math.random() - .5) * .03 + (G.veh.spec.top > 250 ? .03 : 0), .78, .96); b.lane = (k % 2 ? 1 : -1) * (1 + (k % 3)); G.bots.push(b); all.push(b);
  }
  // player starts mid-pack: slot pi, bots fill the rest
  const pi = Math.min(N, 3), slotOf = []; { let bk = 0; for (let k = 0; k <= N; k++) slotOf.push(k === pi ? 0 : ++bk); }
  all.forEach((c, k) => { const s = slotPos(slotOf[k]); placeVeh(c, s.x, s.z, s.yaw, W); c.ai_i = s.i; c.rc = { prev: s.i, laps: 0, lapStart: 0, best: 0, fin: false, finT: 0, prog: s.i }; });
  G.race = { kind, state: 'countdown', cd: 4.2, last: 4, laps: kind === 'elim' ? 99 : laps, payLaps: laps, t0: 0, all, finished: [], endT: 0, bestLap: 0, elimT: 22 };
  if (kind === 'ta') Object.assign(G.race, Events.targets(Events.by.ta, road, 1, v.st, laps));
  W.prebuild(G.R, v.x, v.z, 500); snapCamera(); popup(kind === 'ta' ? 'TIME ATTACK' : kind === 'elim' ? 'ELIMINATION' : 'RACE  -  ' + laps + (laps === 1 ? ' LAP' : ' LAPS'), UI.C.cyan, true);
}
function startClimb(e) {
  e = (e && e.road) ? e : Events.by.climb; const W = G.W, m = W.roads.by[e.road]; clearMode(); beginPlay('climb'); const v = G.veh, i = 5;
  placeVeh(v, m.x[i], m.z[i], Math.atan2(m.tx[i], m.tz[i]), W);
  const tg = Events.targets(e, m, 1, v.st);
  G.climb = { state: 'countdown', cd: 4.2, last: 4, t: 0, par: tg.gold, gold: tg.gold, silver: tg.silver, bronze: tg.bronze, L: m.L, prog: 0, ev: e, road: m, summit: e.summit };
  W.prebuild(G.R, v.x, v.z, 600); snapCamera(); popup(e.id === 'climb' ? 'HILL CLIMB' : e.name.toUpperCase(), UI.C.gold, true);
}

/* ---------- reset to road ---------- */
function resetVeh() {
  const v = G.veh, W = G.W; if (!v) return;
  let p = v.lastSafe; const q = W.roads.query(v.x, v.z, {});
  if (G.mode === 'race' && G.race && v.rc) { const r = W.roads.circ, i = v.ai_i || 0; p = { x: r.x[i], z: r.z[i], yaw: Math.atan2(r.tx[i], r.tz[i]) }; }
  else if (G.mode === 'climb' && G.climb) { const r = G.climb.road; if (q.road === r) { p = { x: r.x[q.i], z: r.z[q.i], yaw: Math.atan2(r.tx[q.i], r.tz[q.i]) }; } }
  else if (G.mode === 'event' && G.ev) { p = G.ev.kind === 'sprint' ? Events.sprintRespawn() : G.ev.respawn || p; }
  else if (q.road && q.d < 90) { p = { x: q.road.x[q.i], z: q.road.z[q.i], yaw: Math.atan2(q.tx, q.tz) }; }
  if (!p) p = { x: -190, z: 820, yaw: Math.PI / 2 };
  const keepN = v.nitro; placeVeh(v, p.x, p.z, p.yaw, W); v.nitro = keepN; v.ghostT = 2.5; snapCamera(); G.flash = .4; A.whoosh();
}

/* ---------- fast travel ---------- */
function travelTo(poi) {
  const W = G.W, v = G.veh, q = W.roads.query(poi.x, poi.z, {});
  if (G.mode !== 'free') { return; }
  if (q.road && q.d < 60 && poi.type !== 'drift') placeVeh(v, q.road.x[q.i], q.road.z[q.i], Math.atan2(q.tx, q.tz), W); else placeVeh(v, poi.x, poi.z, v.yaw, W);
  W.prebuild(G.R, v.x, v.z, 600); snapCamera(); G.flash = .6; G.fade = 1; A.whoosh();
}

/* ---------- rewards / progress ---------- */
function reward(cash, xp, label) {
  Save.add(cash); const lv = Save.addXp(xp); Save.persist();
  if (lv) { popup('LEVEL UP!  LV ' + lv.level + '   +' + fmtMoney(lv.bonus), UI.C.gold, true); A.fanfare(); }
}
function checkChallenges() {
  for (const c of CHALLENGES) {
    if (Save.d.done[c.id]) continue; const cur = Save.d.rec[c.key] || 0;
    if (cur >= c.n) { Save.d.done[c.id] = 1; Save.add(c.r); Save.persist(); toast('Challenge complete: ' + c.t + '  +' + fmtMoney(c.r), UI.C.gold); A.fanfare(); }
  }
}
function vibrate(ms) { if (Save.d.set.haptic && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }

function handleEvents() {
  const rec = Save.d.rec;
  for (const e of G.events) {
    if (e.t === 'crash' || e.t === 'bump') { if (e.car === G.veh || e.t === 'crash' && e.car === G.veh) { A.crash(e.v); G.cam.shake = Math.max(G.cam.shake, Math.min(.5, e.v * .03)); vibrate(Math.min(120, e.v * 8)); } }
    else if (e.t === 'land' && e.car === G.veh) { A.crash(e.v * .5); G.cam.shake = Math.max(G.cam.shake, Math.min(.4, e.v * .02)); for (let k = 0; k < 8; k++) dust(e.car, .8); }
    else if (e.t === 'splash' && e.car === G.veh) { A.crash(e.v * .5); }
    else if (e.t === 'drift' && e.car === G.veh && G.ev && G.ev.kind === 'driftatk') { if (G.ev.state === 'go' && G.ev.inZone) { G.drift.score += e.v; popup('DRIFT  ' + e.v, UI.C.cyan); } }
    else if (e.t === 'drift' && e.car === G.veh) {
      const gain = Math.round(e.v * (G.drift ? .35 : .2)); rec.drift += e.v; if (e.v > rec.bestDrift || !rec.bestDrift) rec.bestDrift = e.v; if (G.drift) G.drift.score += e.v;
      reward(gain, e.v * .05); popup('DRIFT  ' + e.v + '   +' + fmtMoney(gain), UI.C.cyan); checkChallenges();
    }
  }
  G.events.length = 0;
}
function dust(v, a) {
  const col = v.surf === 'sand' ? [.85, .75, .5] : v.surf === 'grass' ? [.45, .4, .25] : [.78, .78, .8];
  Particles.emit({ x: v.x + (Math.random() - .5) * 2, y: v.y + .3, z: v.z + (Math.random() - .5) * 2, vx: -v.vx * .1 + (Math.random() - .5) * 2, vy: .6 + Math.random(), vz: -v.vz * .1 + (Math.random() - .5) * 2, life: .9 + Math.random() * .5, max: 1.4, size: .9, grow: 2.8, col, a: .4 * a, drag: 1.2 });
}
function carFX(v, dt) {
  const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), s = v.spec, rear = (ox, oz) => [v.x + cy * ox + sy * oz, v.z - sy * ox + cy * oz];
  if (v.surf === 'road' && ((v.slip > 4 && v.speed > 12) || (v.in.hand && v.speed > 12)) && !v.air) for (const ox of [-.85, .85]) if (Math.random() < .8) { const p = rear(ox, -s.L * .3); Particles.emit({ x: p[0], y: v.y + .25, z: p[1], vx: -v.vx * .1 + (Math.random() - .5), vy: .8 + Math.random(), vz: -v.vz * .1 + (Math.random() - .5), life: .9 + Math.random() * .5, max: 1.4, size: .8, grow: 3, col: [.8, .8, .82], a: .4, drag: 1.2 }); }
  if (v.surf !== 'road' && !v.air && v.speed > 9 && Math.random() < Math.min(.9, v.speed * .03)) dust(v, 1);
  if (v.nitroOn) for (const ox of [-.35, .35]) { const p = rear(ox, -s.L / 2 - .15); Particles.emit({ x: p[0], y: v.y + .45, z: p[1], vx: -v.vx * .55 + (Math.random() - .5) * .6, vy: .1, vz: -v.vz * .55 + (Math.random() - .5) * .6, life: .22, max: .22, size: .7 + Math.random() * .3, grow: -1.5, col: [.35, .55, 1], a: .95, add: true }); }
  if (v.speed > 40 && v.in.gas > .5 && Math.random() < .08) { const p = rear(.4, -s.L / 2 - .1); Particles.emit({ x: p[0], y: v.y + .45, z: p[1], vx: -v.vx * .2, vy: .2, vz: -v.vz * .2, life: .15, max: .15, size: .4, grow: 1, col: [1, .55, .15], a: .9, add: true }); }
  if (G.env.wet && v.speed > 15 && !v.air && Math.random() < .5) { const p = rear(Math.random() < .5 ? -.9 : .9, -1.2); Particles.emit({ x: p[0], y: v.y + .25, z: p[1], vx: -v.vx * .08, vy: .5, vz: -v.vz * .08, life: .5, max: .5, size: .6, grow: 1.5, col: [.8, .85, .9], a: .2, drag: 1 }); }
}

/* ---------- per-step logic ---------- */
function trackIndex(v, road) {
  const n = road.n; let bi = v.ai_i || 0, bd = 1e18;
  for (let k = -8; k <= 16; k++) { const i = ((bi + k) % n + n) % n, d = (road.x[i] - v.x) ** 2 + (road.z[i] - v.z) ** 2; if (d < bd) { bd = d; v.ai_i = i; } }
  return v.ai_i;
}
function raceProgress(v, road, t) {
  const n = road.n, rc = v.rc, idx = v.ai ? (v.ai_prog !== undefined ? v.ai_prog : trackIndex(v, road)) : trackIndex(v, road);
  if (rc.prev > n * .75 && idx < n * .25) {
    rc.laps++; if (rc.laps >= 2) { const lt = t - rc.lapStart; if (!rc.best || lt < rc.best) rc.best = lt; if (!v.ai) { G.race.lastLap = lt; if (!Save.d.rec.lap || lt < Save.d.rec.lap) { Save.d.rec.lap = lt; popup('NEW LAP RECORD  ' + fmtTime(lt), UI.C.gold); } else popup('LAP  ' + fmtTime(lt), UI.C.cyan); } }
    rc.lapStart = t;
    if (rc.laps >= G.race.laps + 1 && !rc.fin) { rc.fin = true; rc.finT = t; G.race.finished.push(v); if (!v.ai) { A.fanfare(); } }
  } else if (rc.prev < n * .25 && idx > n * .75) rc.laps = Math.max(0, rc.laps - 1);
  rc.prev = idx; rc.prog = rc.laps * n + idx;
}
function raceRanking() { const r = G.race; if (r.kind === 'elim') { const act = r.all.filter(c => !c.rc.out).sort((a, b) => b.rc.prog - a.rc.prog), out = r.all.filter(c => c.rc.out).sort((a, b) => b.rc.outAt - a.rc.outAt); return act.concat(out); } return r.all.slice().sort((a, b) => (a.rc.fin && b.rc.fin) ? a.rc.finT - b.rc.finT : a.rc.fin ? -1 : b.rc.fin ? 1 : b.rc.prog - a.rc.prog); }

function eliminateOne() {
  const r = G.race, act = r.all.filter(c => !c.rc.out); if (act.length <= 1) return;
  act.sort((a, b) => b.rc.prog - a.rc.prog); const last = act[act.length - 1], me = last === G.veh;
  last.rc.out = true; last.rc.outAt = G.time; last.rc.fin = true; last.rc.finT = G.time;
  popup('ELIMINATED  ' + (me ? 'YOU' : last.name), me ? '#ff6a5a' : UI.C.gold, true); A.back(); vibrate(60);
  if (!me) G.bots = G.bots.filter(b => b !== last);
  if (act.length - 1 <= 1) act.forEach(c => { if (!c.rc.out) { c.rc.fin = true; c.rc.finT = G.time; } });
}
function finishTA() {
  const r = G.race, rc = G.veh.rc, t = rc.finT - r.t0, m = Events.medalTime(t, r.gold, r.silver, r.bronze); G.ev = { id: 'ta', e: Events.by.ta, state: 'go' };
  Events.finish({ medal: m, value: t, big: fmtTime(t), bigLabel: 'TOTAL TIME', lines: ['GOLD ' + fmtTime(r.gold) + '   SILVER ' + fmtTime(r.silver) + '   BRONZE ' + fmtTime(r.bronze)], extra: [['BEST LAP', rc.best ? fmtTime(rc.best) : '-']] });
}
function finishRace() {
  const r = G.race; if (r.kind === 'ta') return finishTA();
  const order = raceRanking(), pos = order.indexOf(G.veh) + 1, N = order.length, lapsF = 1 + ((r.payLaps || r.laps) - 3) * .25;
  const payTab = [6000, 4200, 3100, 2300, 1700, 1200, 850, 600], cash = Math.round(payTab[Math.min(pos - 1, 7)] * lapsF * (1 + .05 * (Save.level() - 1))), xp = Math.round((N - pos + 1) * 120 + 150);
  Save.d.rec.races++; if (pos === 1) Save.d.rec.wins++; if (r.kind === 'elim') { Events.note(Events.by.elim, pos === 1 ? 3 : pos === 2 ? 2 : pos === 3 ? 1 : 0, N - pos + 1); }
  reward(cash, xp); checkChallenges();
  G.results = { kind: 'race', elim: r.kind === 'elim', pos, N, cash, xp, rows: order.map((c, i) => ({ name: c.name || c.spec.name, car: c.spec.name, t: c.rc.fin ? c.rc.finT - r.t0 : 0, me: c === G.veh, best: c.rc.best, lbl: r.kind === 'elim' ? (i === 0 ? 'WINNER' : 'OUT') : 'DNF' })), best: G.veh.rc.best };
  goScene('results'); G.hudHide = true; A.fanfare();
}
function finishClimb() {
  const c = G.climb, e = c.ev, t = c.t, id = G.veh.spec.id, store = e.id === 'climb' ? Save.d.rec.climb : (Save.d.rec.climbX || (Save.d.rec.climbX = {})), key = e.id === 'climb' ? id : e.id + ':' + id, pb = store[key], medal = t <= c.gold ? 3 : t <= c.silver ? 2 : t <= c.bronze ? 1 : 0;
  const base = [800, 3000, 6000, 12000][medal] * (e.pay || 1), rec = !pb || t < pb, n = Events.note(e, medal, t);
  const cash = Math.round(base * (rec ? 1 : .6)) + (medal > n.prev ? 1500 * (medal - n.prev) : 0), xp = 150 + medal * 150;
  if (rec) store[key] = t; reward(cash, xp); checkChallenges();
  G.results = { kind: 'climb', ev: e, name: e.name, t, medal, cash, xp, rec, pb: store[key], gold: c.gold, silver: c.silver, bronze: c.bronze };
  goScene('results'); G.hudHide = true; A.fanfare();
}

function stepGame(dt) {
  G.time += dt; updateEnv(dt);
  const sc = G.scene;
  if (G.show && sc !== 'play') {                          // showroom / menu turntable
    const s = G.show; if (sc === 'dealer' || sc === 'garage') { if (!G.dragShow) s.yaw += dt * .4; } else s.yaw += dt * .12;
    s.spin += dt * .5 * 0; if (sc === 'menu') G.cam.ang += dt * .05; for (let i = 0; i < 4; i++) s.susp[i] = 0;
    A.engine(null, false); return;
  }
  const netLive = Net.active() && (sc === 'pause' || sc === 'map' || sc === 'players');                       // online: the world never pauses
  if (sc !== 'play' && !netLive) { A.engine(null, false); return; }
  const v = G.veh, W = G.W, ctl = (sc !== 'play' || G.chatOpen || Keyboard.active) ? { steer: 0, gas: 0, brake: 0, hand: false, nitro: false } : Hud.controls(); G.input = ctl;
  const live = !(G.race && G.race.state === 'countdown') && !(G.climb && G.climb.state === 'countdown') && !(G.ev && G.ev.state === 'countdown');
  v.in = live ? ctl : { steer: 0, gas: 0, brake: 1, hand: false, nitro: false };
  if (G.autoDrive && live) { const ar = G.mode === 'climb' && G.climb ? G.climb.road : (G.autoRoad || W.roads.circ); if (!ar.curv) prepAI(ar); v.in = Object.assign({}, ctl); v.skill = G.autoDrive; driveAI(v, ar, dt); }   // test hook: let the AI drive the player
  // assists: when idle on a slope keep the car held
  if (G.mode === 'race' && G.race) {
    const r = G.race, road = W.roads.circ;
    if (r.state === 'countdown') {
      if (r.online) r.cd = (r.startAt - Net.now()) / 1000 + .2; else r.cd -= dt;                                    // online: the server's clock decides GO
      const k = Math.ceil(r.cd - .2); if (k < r.last && k >= 0) { r.last = k; if (k > 0 && (!r.online || k <= 5)) { A.beep(520, .16); G.countFlash = 1; } }
      if (r.cd <= .2 && r.state === 'countdown') { r.state = 'go'; r.t0 = G.time; A.beep(1040, .5); popup('GO!', UI.C.green, true); G.countFlash = 1; r.all.forEach(c => c.rc.lapStart = G.time); }
    }
  }
  if (G.mode === 'climb' && G.climb) {
    const c = G.climb;
    if (c.state === 'countdown') { c.cd -= dt; const k = Math.ceil(c.cd - .2); if (k < c.last && k >= 0) { c.last = k; if (k > 0) { A.beep(520, .16); G.countFlash = 1; } } if (c.cd <= .2) { c.state = 'go'; A.beep(1040, .5); popup('GO!', UI.C.green, true); G.countFlash = 1; } }
    else if (c.state === 'go') c.t += dt;
  }
  // ----- vehicles -----
  const road = W.roads.circ, all = [v];
  if (G.mode === 'race' && G.race) {
    const r = G.race;
    for (const b of G.bots) { if (r.state === 'countdown') { b.in = { steer: 0, gas: 0, brake: 1, hand: false, nitro: false }; } else driveAI(b, road, dt); all.push(b); }
  }
  for (const t of G.traffic) { driveAI(t, road, dt, { laneK: 1 }); }
  v.driftMul = (G.ev && G.ev.kind === 'driftatk' && G.ev.state === 'go') ? 1 + Math.min(4, v.drift * .5) : 1;      // Drift Attack: the longer the chain, the bigger the multiplier (x1 → x5)
  stepVeh(v, dt, W); for (const b of G.bots) stepVeh(b, dt, W); for (const t of G.traffic) stepVeh(t, dt, W);
  if (!live) { v.vx = v.vz = v.vF = v.vR = 0; v.speed = 0; v.slip = 0; }                 // on the grid: braking must hold the car, never reverse it
  if (G.race && G.race.state === 'countdown') for (const b of G.bots) { b.vx = b.vz = b.vF = b.vR = 0; b.speed = 0; }
  carCollisions(all.concat(G.traffic), W); Net.step(dt);
  Safe.checkVehicles(); Safe.stuck(v, dt);
  // ----- fx + audio -----
  carFX(v, dt); for (const b of G.bots) if (Math.hypot(b.x - v.x, b.z - v.z) < 90) carFX(b, dt);
  A.engine(v, true);
  // ----- stats -----
  const rec = Save.d.rec, sp = v.speed * 3.6; if (sp > rec.top) rec.top = Math.round(sp); rec.km += v.speed * dt / 1000;
  if (v.airT > rec.air) rec.air = Math.round(v.airT * 10) / 10;
  G.statT = (G.statT || 0) + dt; if (G.statT > 5) { G.statT = 0; checkChallenges(); Save.persist(); }
  // ----- mode logic -----
  if (G.mode === 'race' && G.race) {
    const r = G.race, road2 = road;
    if (r.kind === 'elim' && r.state === 'go' && !G.veh.rc.out) { r.elimT -= dt; if (r.elimT <= 0) { r.elimT = 22; eliminateOne(); } }
    if (r.state !== 'countdown') { for (const c of r.all) if (!c.rc.out && !c.remote) raceProgress(c, road2, G.time); r.rank = raceRanking(); r.pos = r.rank.indexOf(v) + 1; r.elapsed = G.time - r.t0;
      if (r.online) { if (v.rc.fin && !r.sent) { r.sent = true; r.waiting = true; Net.send({ t: 'fin', e: Math.round((v.rc.finT - r.t0) * 1000) }); popup('FINISHED!', UI.C.gold, true); } }
      else if (v.rc.fin) { r.endT += dt; if (r.endT > 3.5 || r.all.every(c => c.rc.fin)) finishRace(); }
      else if (r.finished.length && r.all.length - r.finished.length === 1 && false) finishRace();
    }
  } else if (G.mode === 'climb' && G.climb) {
    const c = G.climb, m = c.road; if (c.state === 'go') {
      const q = W.roads.query(v.x, v.z, {}); if (q.road === m && q.d < 30) c.prog = Math.max(c.prog, q.s);
      const se = W.poiById[c.summit]; if (Math.hypot(v.x - se.x, v.z - se.z) < 14 && v.y > se.y - 6) { c.state = 'done'; finishClimb(); }
    }
  } else if (G.mode === 'event') Events.step(dt);
  else if (G.mode === 'free') freeLogic(dt);
  // coins everywhere (free roam, race excluded)
  if (G.mode === 'free' || G.mode === 'climb' || (G.mode === 'event' && G.ev && G.ev.kind === 'sprint')) for (const c of W.coins) {
    if (c.got) continue; const dx = c.x - v.x, dz = c.z - v.z; if (dx * dx + dz * dz > 14 || Math.abs(c.y - v.y - 1) > 4) continue;
    c.got = true; reward(c.v, c.v * .2); rec.coins++; A.coin(); popup('+' + fmtMoney(c.v), UI.C.gold); checkChallenges();
  }
  handleEvents();
  G.flash *= Math.exp(-dt * 6);
  // toasts / popups timers
  for (const t of G.toasts) t.t += dt; G.toasts = G.toasts.filter(t => t.t < 3.4);
  for (const p of G.popups) p.t += dt; G.popups = G.popups.filter(p => p.t < 2);
  G.countFlash = (G.countFlash || 0) * Math.exp(-dt * 3);
  if (sc === 'play' && !Keyboard.active && !G.chatOpen) {
    if (Input.hit('KeyR')) resetVeh();
    if (Input.hit('KeyC')) { G.cam.view = (G.cam.view + 1) % 4; toast(CAMNAMES[G.cam.view]); }
    if (Input.hit('Escape') || Input.hit('KeyP')) { goScene('pause'); }
    if (Input.hit('KeyM')) { G.mapReturn = 'play'; goScene('map'); }
    if (Net.active() && Input.hit('KeyT')) G.chatOpen = true;
  }
}

function freeLogic(dt) {
  const v = G.veh, W = G.W; let near = null;
  for (const p of W.pois) {
    const d = Math.hypot(v.x - p.x, v.z - p.z); if (d > (p.type === 'drift' ? 26 : p.r) || (p.type === 'summit' && v.speed > 14)) continue; if (!near) near = p;
  }
  G.near = near;
  for (const p of W.pois) {
    const d = Math.hypot(v.x - p.x, v.z - p.z);
    if (p.type === 'summit') {
      if (d < p.r && v.y > p.y - 6) { if (!p.in) { p.in = true; const last = Save.d.summitT || 0; if (Date.now() - last > 600000) { Save.d.summitT = Date.now(); Save.d.rec.summit++; reward(2000, 300); popup('SUMMIT!  +' + fmtMoney(2000), UI.C.gold, true); A.fanfare(); checkChallenges(); } else toast('Summit reached - enjoy the view!'); } } else if (d > p.r + 12) p.in = false;
    } else if ((p.type === 'fuel' || p.type === 'camp') && d < p.r && v.speed < 9) { if (v.nitro < 98) { v.nitro = 100; toast('Nitro refilled'); A.beep(880, .15); } }
    else if (p.type === 'drift') {
      const inside = d < p.r;
      if (inside && !G.drift) { G.drift = { score: 0, best: 0 }; popup('DRIFT ZONE - slide to earn cash!', UI.C.cyan); }
      else if (!inside && G.drift && d > p.r + 6) { if (G.drift.score > 0) toast('Drift zone total: ' + G.drift.score); G.drift = null; }
    }
  }
}
function enterPoi(p) {
  if (!p) return;
  if (Net.active() && ['race', 'climb', 'alpine', 'dash', 'strip', 'drift', 'summit', 'camp'].includes(p.type)) { if (p.type === 'race') Net.requestRace(); else toast('Solo events: leave the online session first', UI.C.gold); return; }
  if (p.type === 'dealer') { Save.d.pos = { x: G.veh.x, z: G.veh.z, yaw: G.veh.yaw }; setShow(Save.d.sel); G.dealerIdx = Math.max(0, CARS.findIndex(c => c.id === Save.d.sel)); enterShowScene('dealer'); G.dealerFrom = 'world'; }
  else if (p.type === 'garage') { Save.d.pos = { x: G.veh.x, z: G.veh.z, yaw: G.veh.yaw }; setShow(Save.d.sel); enterShowScene('garage'); G.garageFrom = 'world'; }
  else if (p.type === 'race') { Screens.setupMode = 'race'; goScene('setup'); G.hidePlayer = true; if (!G.show) setShow(Save.d.sel); }
  else if (p.type === 'climb') Events.start('climb'); else if (p.type === 'alpine') Events.start('alpine'); else if (p.type === 'dash') Events.start('dash'); else if (p.type === 'strip') Events.start('drag');
  else if (p.type === 'drift') Events.start('drift'); else if (p.type === 'camp' && p.id === 'camp') Events.start('rush');
  else if (p.type === 'summit') Events.start(p.id === 'summit2' ? 'adesc' : 'mdesc');
}

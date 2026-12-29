/* TZ Racing :: game/events.js — event catalogue + the "run" engine for Sprint, Drag, Drift Attack, Dune Bash, Time Attack, Elimination.
   (Circuit Race and Hill Climbs live in modes.js; they are listed here so the Events hub shows everything in one place.) */
'use strict';

const EVENTS = [
  { id: 'race', name: 'Circuit Race', kind: 'race', area: 'Island Circuit', icon: 'flag', desc: 'Race AI rivals around the island circuit. Choose laps and opponents.', unit: 'pos' },
  { id: 'ta', f: .934, name: 'Time Attack', kind: 'ta', area: 'Island Circuit', icon: 'timer', desc: 'Three solo laps against the clock. Clean laps, no rivals - chase gold.', unit: 'time', pay: 1 },
  { id: 'elim', name: 'Elimination', kind: 'elim', area: 'Island Circuit', icon: 'cross', desc: 'Every 22 seconds the car in last place is knocked out. Be the last one standing.', unit: 'pos' },
  { id: 'climb', f: 1.009, name: 'Summit Climb', kind: 'climb', area: 'Summit Peak', icon: 'mount', road: 'mountain', summit: 'summit', desc: 'Race up the 3.8 km mountain road to the summit before the clock runs away.', unit: 'time', pay: 1 },
  { id: 'alpine', f: 1.014, name: 'Alpine Ascent', kind: 'climb', area: 'Alpine Peak', icon: 'mount', road: 'alpine', summit: 'summit2', desc: 'The long snowy climb: 4.5 km of switchback road up Alpine Peak.', unit: 'time', pay: 1.5 },
  { id: 'mdesc', f: .976, name: 'Summit Descent', kind: 'sprint', area: 'Summit Peak', icon: 'speed', road: 'mountain', dir: -1, desc: 'Start on the summit and fly down the spiral road. Brake late, stay on the tarmac.', unit: 'time', pay: 1.1 },
  { id: 'adesc', f: .974, name: 'Alpine Descent', kind: 'sprint', area: 'Alpine Peak', icon: 'speed', road: 'alpine', dir: -1, desc: 'Down the snowy mountain - 4.5 km of fast downhill sweepers.', unit: 'time', pay: 1.5 },
  { id: 'dash', f: .896, name: 'Desert Dash', kind: 'sprint', area: 'Red Mesa Desert', icon: 'speed', road: 'dash', dir: 1, desc: 'Point-to-point sprint from Dune Camp across the dunes to the Mesa Airstrip.', unit: 'time', pay: 1.2 },
  { id: 'drag', name: 'Airstrip Drag', kind: 'drag', area: 'Mesa Airstrip', icon: 'bolt', desc: 'Half-mile drag on the runway. Launch hard, bang the nitro, hit the speed trap.', unit: 'time', pay: 1 },
  { id: 'drift', name: 'Drift Attack', kind: 'driftatk', area: 'Drift Plaza', icon: 'drift', desc: '90 seconds to score as many drift points as you can inside the plaza.', unit: 'score', pay: 1 },
  { id: 'rush', name: 'Dune Bash', kind: 'rush', area: 'Red Mesa Desert', icon: 'gate', desc: 'Off-road! Hit 10 gates across the dunes. Every gate adds time to the clock.', unit: 'time', pay: 1.3 }
];

const Events = {
  by: {}, _q: {}, simCache: {},
  init() { EVENTS.forEach(e => this.by[e.id] = e); },
  rec(id) { const r = Save.d.rec.ev || (Save.d.rec.ev = {}); return r[id] || (r[id] = { m: 0, v: 0, car: '' }); },
  road(e) { return G.W.roads.by[e.road]; },

  /* ---------- start any event (from the hub, map, POI prompt or retry) ---------- */
  start(id) {
    const e = this.by[id]; if (!e) return; G.evId = id; Save.persist();
    if (e.kind === 'race') { Screens.setupMode = 'race'; G.hidePlayer = true; if (!G.show) setShow(Save.d.sel); goScene('setup'); }
    else if (e.kind === 'ta') startRace({ ta: true });
    else if (e.kind === 'elim') startRace({ elim: true });
    else if (e.kind === 'climb') startClimb(e);
    else if (e.kind === 'sprint') this.beginSprint(e);
    else if (e.kind === 'drag') this.beginDrag(e);
    else if (e.kind === 'driftatk') this.beginDrift(e);
    else if (e.kind === 'rush') this.beginRush(e);
  },
  restart() {
    if (G.mode === 'race' && G.race) startRace({ ta: G.race.kind === 'ta', elim: G.race.kind === 'elim', keep: G.race.kind === 'race' });
    else if (G.mode === 'climb') startClimb(G.climb.ev); else if (G.ev) this.start(G.ev.id);
  },
  /* common countdown; returns true while the run is live */
  countdown(dt) {
    const ev = G.ev; if (ev.state !== 'countdown') return ev.state === 'go';
    ev.cd -= dt; const k = Math.ceil(ev.cd - .2);
    if (k < ev.last && k >= 0) { ev.last = k; if (k > 0) { A.beep(520, .16); G.countFlash = 1; } }
    if (ev.cd <= .2) { ev.state = 'go'; A.beep(1040, .5); popup('GO!', UI.C.green, true); G.countFlash = 1; if (this.onGo) this.onGo(ev); }
    return false;
  },
  /* analytic par time (s) for a car on a road: the same speed profile the AI aims for (corner-speed limits, braking and
     acceleration passes). rep = number of laps for closed roads. Used to scale medal times to every car. */
  par(R, dir, st, rep, sk) {
    if (!R.curv) prepAI(R);
    rep = rep || 1; const n0 = R.n, n = n0 * rep, ds = 3, vm = st.maxV * (sk || .95), v = new Float32Array(n);
    for (let k = 0; k < n; k++) { const i = k % n0, c = R.curv[dir > 0 ? i : n0 - 1 - i]; v[k] = c < .0004 ? vm : Math.min(vm, Math.sqrt(1.15 * st.grip * 9.8 / c)); }
    v[0] = Math.min(v[0], 3);
    for (let k = n - 2; k >= 0; k--) v[k] = Math.min(v[k], Math.sqrt(v[k + 1] * v[k + 1] + 2 * st.brk * .55 * ds));
    for (let k = 1; k < n; k++) { const a = st.acc * Math.max(.06, 1 - Math.pow(v[k - 1] / st.maxV, 1.5)); v[k] = Math.min(v[k], Math.sqrt(v[k - 1] * v[k - 1] + 2 * a * ds)); }
    let t = 0; for (let k = 1; k < n; k++) t += ds / ((v[k] + v[k - 1]) * .5 + .01); return t;
  },
  /* gold / silver / bronze for an event on a road, from the analytic par (AI-equivalent time) */
  targets(e, R, dir, st, laps) { const ai = this.par(R, dir, st, laps || 1) * e.f; return { gold: ai * 1.22, silver: ai * 1.45, bronze: ai * 1.8 }; },
  medalTime(t, g, s, b) { return t <= g ? 3 : t <= s ? 2 : t <= b ? 1 : 0; },
  pay(e, medal) { return Math.round([500, 2500, 5500, 10000][medal] * (e.pay || 1) * (1 + .04 * (Save.level() - 1))); },

  /* ---------- finishing + results ---------- */
  /* remember medal + best value for an event; returns {better, prev} */
  note(e, medal, value) {
    const r = this.rec(e.id), time = e.unit === 'time', better = medal > 0 && (!r.v || (time ? value < r.v : value > r.v)), prev = r.m, rec = Save.d.rec;
    if (medal > r.m) r.m = medal; if (better) { r.v = value; r.car = G.veh.spec.id; }
    rec.gold = Object.values(rec.ev).filter(x => x.m === 3).length; rec.medals = Object.values(rec.ev).reduce((a, x) => a + x.m, 0); rec.evDone = (rec.evDone || 0) + 1;
    return { better, prev };
  },
  finish(o) {
    const ev = G.ev, e = ev.e, r = this.rec(e.id), time = e.unit === 'time', n = this.note(e, o.medal, o.value), better = n.better, prevM = n.prev;
    let cash = o.cash !== undefined ? o.cash : this.pay(e, o.medal), xp = 120 + o.medal * 140;
    if (o.medal > prevM) { cash += 1500 * (o.medal - prevM); }
    reward(cash, xp); checkChallenges();
    G.results = { kind: 'ev', id: e.id, name: e.name, medal: o.medal, big: o.big, bigLabel: o.bigLabel, best: r.v ? (time ? fmtTime(r.v) : String(Math.round(r.v))) : '-', rec: better, lines: o.lines || [], extra: o.extra || [], cash, xp, failed: !!o.failed };
    ev.state = 'done'; G.W.markers = []; goScene('results'); G.hudHide = true; o.failed ? A.back() : A.fanfare();
  },
  timed(t, ev, extra) {
    const m = this.medalTime(t, ev.gold, ev.silver, ev.bronze);
    this.finish({ medal: m, value: t, big: fmtTime(t), bigLabel: 'TIME', lines: ['GOLD ' + fmtTime(ev.gold) + '   SILVER ' + fmtTime(ev.silver) + '   BRONZE ' + fmtTime(ev.bronze)], extra });
  },

  /* ================= SPRINT (point to point on a road, either direction) ================= */
  beginSprint(e) {
    const W = G.W, R = W.roads.by[e.road], d = e.dir, n = R.n, v = (clearMode(), beginPlay('event'), G.veh);
    const i0 = d > 0 ? 4 : n - 6; placeVeh(v, R.x[i0], R.z[i0], Math.atan2(R.tx[i0] * d, R.tz[i0] * d), W);
    const L = R.L, tg = this.targets(e, R, d, v.st), cps = [];
    const at = sp => { const sr = d > 0 ? sp : L - sp; let i = 0; while (i < n - 1 && R.s[i] < sr) i++; return { sp, x: R.x[i], y: R.y[i], z: R.z[i] }; };
    for (let k = 1; k <= 5; k++) cps.push(at(L * k / 6));
    G.W.markers = [];
    G.ev = { id: e.id, e, kind: 'sprint', state: 'countdown', cd: 4.2, last: 4, t: 0, road: R, dir: d, L, prog: 0, cps, cpI: 0, fin: at(L - 8), gold: tg.gold, silver: tg.silver, bronze: tg.bronze, delta: 0 };
    snapCamera(); W.prebuild(G.R, v.x, v.z, 700); popup(e.name.toUpperCase(), UI.C.gold, true);
  },
  stepSprint(dt) {
    const ev = G.ev, W = G.W, v = G.veh; if (!this.countdown(dt)) return this.markSprint();
    ev.t += dt; const q = W.roads.query(v.x, v.z, this._q);
    if (q.road === ev.road && q.d < 40) { const sp = ev.dir > 0 ? q.s : ev.L - q.s; if (sp > ev.prog && sp - ev.prog < 160) ev.prog = sp; }
    ev.delta = ev.t - ev.gold * ev.prog / ev.L;
    const cp = ev.cps[ev.cpI];
    if (cp && ev.prog >= cp.sp - 4) { ev.cpI++; const d = ev.t - ev.gold * cp.sp / ev.L; popup('CHECKPOINT  ' + (d <= 0 ? '' : '+') + d.toFixed(1) + ' s', d <= 0 ? UI.C.green : UI.C.gold); A.beep(880, .14); }
    if (ev.prog >= ev.L - 12) return this.timed(ev.t, ev);
    this.markSprint();
  },
  sprintRespawn() { const ev = G.ev, R = ev.road, sr = ev.dir > 0 ? ev.prog : ev.L - ev.prog; let i = 0; while (i < R.n - 1 && R.s[i] < sr) i++; i = clamp(i, 2, R.n - 3); return { x: R.x[i], z: R.z[i], yaw: Math.atan2(R.tx[i] * ev.dir, R.tz[i] * ev.dir) }; },
  markSprint() { const ev = G.ev, m = []; const nx = ev.cps[ev.cpI] || ev.fin; m.push({ x: nx.x, y: nx.y, z: nx.z, r: 11, col: ev.cpI >= ev.cps.length ? [1, .85, .2] : [.2, 1, .5], beam: true }); G.W.markers = m; },

  /* ================= DRAG (runway, half mile) ================= */
  simDrag(spec, up) {
    const key = spec.id + JSON.stringify(up || 0); if (this.simCache[key]) return this.simCache[key];
    const W = G.W, S = WD.strip, v = makeVeh(spec, 0, 0, up), zt = S.z0 - 6, evs = W.events; W.events = [];
    placeVeh(v, S.dx0 - 1.5, zt, Math.PI / 2, W); let t = 0, res = 40; const dt = 1 / 60;
    for (let i = 0; i < 40 * 60; i++) {
      const d = wrapAng(Math.atan2(30, zt - v.z) - v.yaw); v.in = { steer: clamp(-d * 2.4, -1, 1), gas: 1, brake: 0, hand: false, nitro: v.nitro > 3 };
      stepVeh(v, dt, W); t += dt; if (v.x >= S.dx0 + S.dlen) { res = t; break; }
    }
    W.events = evs; return this.simCache[key] = res;
  },
  beginDrag(e) {
    const W = G.W, S = WD.strip, v = (clearMode(), beginPlay('event'), G.veh); placeVeh(v, S.dx0 - 1.5, S.z0 - 6, Math.PI / 2, W);
    const ref = this.simDrag(v.spec, v.up);
    G.W.markers = [];
    G.ev = { id: e.id, e, kind: 'drag', respawn: { x: S.dx0 - 1.5, z: S.z0 - 6, yaw: Math.PI / 2 }, state: 'countdown', cd: 4.2, last: 4, t: 0, gold: ref * 1.10, silver: ref * 1.28, bronze: ref * 1.55, sim: ref, topSp: 0 };
    snapCamera(); W.prebuild(G.R, v.x, v.z, 600); popup('AIRSTRIP DRAG', UI.C.gold, true);
  },
  stepDrag(dt) {
    const ev = G.ev, v = G.veh, S = WD.strip; if (!this.countdown(dt)) return;
    ev.t += dt; ev.topSp = Math.max(ev.topSp, v.speed * 3.6);
    if (v.x >= S.dx0 + S.dlen) this.timed(ev.t, ev, [['TRAP SPEED', Math.round(v.speed * 3.6) + ' km/h'], ['TOP SPEED', Math.round(ev.topSp) + ' km/h']]);
    else if (Math.abs(v.z - S.z0) > 80) { popup('OFF THE STRIP!', '#ff6a5a'); resetVeh(); }
  },

  /* ================= DRIFT ATTACK ================= */
  beginDrift(e) {
    const W = G.W, P = WD.plaza, v = (clearMode(), beginPlay('event'), G.veh);
    placeVeh(v, P.x + 46, P.z - 24, Math.atan2(-46, 24), W); G.W.markers = [];
    G.drift = { score: 0, best: 0 };
    G.ev = { id: e.id, e, kind: 'driftatk', respawn: { x: P.x + 46, z: P.z - 24, yaw: Math.atan2(-46, 24) }, state: 'countdown', cd: 4.2, last: 4, t: 0, T: 90, targets: [1200, 3000, 5500], inZone: true };
    snapCamera(); W.prebuild(G.R, v.x, v.z, 500); popup('DRIFT ATTACK', UI.C.cyan, true);
  },
  driftScore() { return G.drift ? G.drift.score + Math.round(G.veh.driftScore || 0) : 0; },
  stepDrift(dt) {
    const ev = G.ev, v = G.veh, P = WD.plaza; if (!this.countdown(dt)) return;
    ev.t += dt; ev.inZone = Math.hypot(v.x - P.x, v.z - P.z) < 86;
    if (ev.t >= ev.T) {
      const sc = this.driftScore(), m = sc >= ev.targets[2] ? 3 : sc >= ev.targets[1] ? 2 : sc >= ev.targets[0] ? 1 : 0;
      this.finish({ medal: m, value: sc, big: sc.toLocaleString('en-US'), bigLabel: 'DRIFT SCORE', lines: ['GOLD ' + ev.targets[2].toLocaleString('en-US') + '   SILVER ' + ev.targets[1].toLocaleString('en-US') + '   BRONZE ' + ev.targets[0].toLocaleString('en-US')], cash: this.pay(ev.e, m) + Math.round(sc * .08) });
    }
  },

  /* ================= DUNE BASH (off-road gates) ================= */
  rushGates() {
    if (this.gates) return this.gates; const T = G.W.T, D = WD.desert, out = [], nrm = [0, 0, 0];
    for (let k = 0; k < 10; k++) {
      let ok = null;
      for (let tr = 0; tr < 24 && !ok; tr++) {
        const a = Math.PI * .9 + k * .63 + (tr % 2 ? 1 : -1) * Math.floor(tr / 2) * .035, rad = (460 + (k % 3) * 50 + Math.floor(tr / 3) * 30) * (tr % 3 === 2 ? .85 : 1);
        const x = D.x - 100 + Math.cos(a) * rad * 1.12, z = D.z + 20 + Math.sin(a) * rad * .92, h = T.h(x, z); T.normal(x, z, nrm);
        if (h > 5 && h < 70 && nrm[1] > .9 && T.h(x + 14, z) > 3 && T.h(x, z + 14) > 3 && Math.abs(T.h(x + 14, z) - h) < 3 && Math.abs(T.h(x, z + 14) - h) < 3) ok = { x, z, y: h };
      }
      if (ok) out.push(ok);
    }
    return this.gates = out;
  },
  beginRush(e) {
    const W = G.W, C = WD.camp, v = (clearMode(), beginPlay('event'), G.veh), gates = this.rushGates();
    placeVeh(v, C.x + 8, C.z - 16, Math.atan2(gates[0].x - C.x, gates[0].z - C.z), W);
    G.ev = { id: e.id, e, kind: 'rush', respawn: { x: v.x, z: v.z, yaw: v.yaw }, state: 'countdown', cd: 4.2, last: 4, t: 0, left: 55, got: 0, gates, gold: 115, silver: 145, bronze: 180 };
    snapCamera(); W.prebuild(G.R, v.x, v.z, 700); this.markRush(); popup('DUNE BASH', UI.C.gold, true);
  },
  markRush() {
    const ev = G.ev, m = []; for (let k = ev.got; k < Math.min(ev.gates.length, ev.got + 2); k++) { const g = ev.gates[k]; m.push({ x: g.x, y: g.y, z: g.z, r: k === ev.got ? 16 : 10, col: k === ev.got ? [.2, 1, .5] : [1, .8, .3], beam: k === ev.got }); } G.W.markers = m;
  },
  stepRush(dt) {
    const ev = G.ev, v = G.veh; if (!this.countdown(dt)) return;
    ev.t += dt; ev.left -= dt; const g = ev.gates[ev.got];
    if (g && Math.hypot(v.x - g.x, v.z - g.z) < 17) { ev.got++; ev.left += 14; ev.respawn = { x: g.x, z: g.z, yaw: Math.atan2((ev.gates[ev.got] || g).x - g.x, (ev.gates[ev.got] || g).z - g.z) }; popup('GATE ' + ev.got + '/' + ev.gates.length + '   +14 s', UI.C.green); A.coin(); G.flash = .25; if (ev.got < ev.gates.length) this.markRush(); }
    if (ev.got >= ev.gates.length) return this.timed(ev.t, ev, [['TIME LEFT', ev.left.toFixed(1) + ' s']]);
    if (ev.left <= 0) { const cash = ev.got * 180; this.finish({ medal: 0, failed: true, value: 0, big: ev.got + ' / ' + ev.gates.length, bigLabel: 'GATES - TIME UP', lines: ['Try again: cut across the dunes, avoid the mesas.'], cash }); }
  },

  /* ================= per-frame dispatcher + HUD ================= */
  step(dt) {
    const ev = G.ev; if (!ev || ev.state === 'done') return;
    const f = { sprint: 'stepSprint', drag: 'stepDrag', driftatk: 'stepDrift', rush: 'stepRush' }[ev.kind]; if (f) this[f](dt);
  },
  hudPanel(W, title, big, bigCol, right) {
    const x = W / 2 - 170, y = 16; UI.panel(x, y, 460, 96, { r: 14, accent: bigCol || UI.C.gold });
    UI.text(title, x + 22, y + 28, { size: 15, color: UI.C.dim, weight: 700 }); UI.text(big, x + 22, y + 74, { size: 44, weight: 900 });
    if (right) right(x, y);
  },
  hud(W) {
    const ev = G.ev, v = G.veh; if (!ev) return;
    if (ev.kind === 'sprint') {
      const d = ev.delta, ahead = d <= 0;
      this.hudPanel(W, ev.e.name.toUpperCase(), fmtTime(ev.t), UI.C.gold, (x, y) => {
        UI.text('VS GOLD PACE', x + 250, y + 28, { size: 14, color: UI.C.dim }); UI.text((ahead ? '-' : '+') + Math.abs(d).toFixed(1) + ' s', x + 250, y + 62, { size: 30, weight: 900, color: ahead ? UI.C.green : '#ff6a5a' });
        UI.bar(x + 250, y + 74, 190, 8, ev.prog / ev.L, UI.C.gold); for (let k = 1; k <= 5; k++) UI.ctx.fillRect(x + 250 + 190 * k / 6, y + 72, 2, 12);
      });
    } else if (ev.kind === 'drag') {
      const S = WD.strip, f = clamp((v.x - S.dx0) / S.dlen, 0, 1), sp = Math.round(v.speed * 3.6);
      this.hudPanel(W, 'AIRSTRIP DRAG  -  HALF MILE', fmtTime(ev.t), UI.C.gold, (x, y) => {
        UI.text('GOLD', x + 250, y + 28, { size: 14, color: UI.C.dim }); UI.text(fmtTime(ev.gold), x + 250, y + 58, { size: 26, weight: 800, color: ev.t <= ev.gold ? UI.C.gold : '#fff' }); UI.bar(x + 250, y + 74, 190, 8, f, UI.C.cyan);
      });
    } else if (ev.kind === 'driftatk') {
      const sc = this.driftScore(), left = Math.max(0, ev.T - ev.t), T = ev.targets, med = sc >= T[2] ? 'GOLD' : sc >= T[1] ? 'SILVER' : sc >= T[0] ? 'BRONZE' : '-';
      this.hudPanel(W, 'DRIFT ATTACK', sc.toLocaleString('en-US'), UI.C.cyan, (x, y) => {
        UI.text('TIME LEFT', x + 270, y + 28, { size: 14, color: UI.C.dim }); UI.text(left.toFixed(0) + ' s', x + 270, y + 62, { size: 34, weight: 900, color: left < 10 ? '#ff6a5a' : '#fff' });
        UI.text(med === '-' ? 'BRONZE ' + T[0] : med === 'GOLD' ? 'GOLD!' : (med === 'SILVER' ? 'GOLD ' + T[2] : 'SILVER ' + T[1]), x + 270, y + 88, { size: 14, color: UI.C.gold, shadow: false });
        if (v.drift > 0) UI.text('x' + (v.driftMul || 1).toFixed(1), x + 420, y + 60, { size: 28, weight: 900, color: UI.C.gold, align: 'center' });
      });
      if (!ev.inZone && ev.state === 'go') UI.text('RETURN TO THE PLAZA!', W / 2, 160, { size: 34, weight: 900, align: 'center', color: '#ff6a5a', stroke: 4 });
    } else if (ev.kind === 'rush') {
      const g = ev.gates[Math.min(ev.got, ev.gates.length - 1)], dist = Math.round(Math.hypot(v.x - g.x, v.z - g.z));
      this.hudPanel(W, 'DUNE BASH   GATE ' + Math.min(ev.got + 1, ev.gates.length) + '/' + ev.gates.length, Math.max(0, ev.left).toFixed(1) + ' s', ev.left < 10 ? '#ff6a5a' : UI.C.green, (x, y) => {
        UI.text('NEXT GATE', x + 270, y + 28, { size: 14, color: UI.C.dim }); UI.text(dist + ' m', x + 270, y + 62, { size: 30, weight: 900 });
        const a = Math.atan2(g.x - v.x, g.z - v.z) - v.yaw, cx = x + 410, cy = y + 56; UI.ctx.save(); UI.ctx.translate(cx, cy); UI.ctx.rotate(-a); UI.ctx.fillStyle = UI.C.green; UI.ctx.beginPath(); UI.ctx.moveTo(0, -26); UI.ctx.lineTo(15, 14); UI.ctx.lineTo(0, 6); UI.ctx.lineTo(-15, 14); UI.ctx.closePath(); UI.ctx.fill(); UI.ctx.restore();
      });
    }
  }
};
Events.init();

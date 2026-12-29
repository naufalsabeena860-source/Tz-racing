/* TZ Racing :: cars/vehicle.js — arcade vehicle physics on the heightmap (slopes, jumps, surfaces) + AI driver */
'use strict';

const UPG = ['eng', 'tur', 'tyr', 'brk'];          // upgrade keys: engine, nitro/turbo, tyres, brakes (0..5)
function derive(spec, up) {
  up = up || {};
  const e = up.eng || 0, t = up.tur || 0, ty = up.tyr || 0, b = up.brk || 0;
  return {
    maxV: spec.top / 3.6 * (1 + .03 * e),
    acc: 5.2 + .8 * spec.ac * (1 + .05 * e),
    grip: 1 + .045 * (spec.hd - 5) + .06 * ty,
    brk: 22 + 2.2 * spec.br + 2.5 * b,
    nitroF: 1.55 + .1 * t, nitroUse: 24 - 2 * t, off: spec.off
  };
}

function makeVeh(spec, paintIdx, rimIdx, up) {
  return {
    spec, st: derive(spec, up), paintIdx: paintIdx || 0, rimIdx: rimIdx || 0, up,
    x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, vy: 0, vF: 0, vR: 0, speed: 0, slip: 0, air: false, airT: 0,
    pitch: 0, roll: 0, steerV: 0, spin: 0, wheelY: [0, 0, 0, 0], susp: [0, 0, 0, 0], bump: 0,
    nitro: 100, nitroOn: false, acc: 0, in: { steer: 0, gas: 0, brake: 0, hand: false, nitro: false },
    surf: 'road', onRoad: true, rid: null, rs: 0, rside: 0, drift: 0, driftScore: 0, driftIdle: 0, ai: false, name: '', lap: 0,
    crash: 0, water: 0, gear: 1, rpm: .2, brakeL: 0, lastSafe: null
  };
}

const _s = { }, _n = [0, 1, 0];
/* wheel offsets in car-local space: fl, fr, rl, rr  (+x = left) */
function wheelPos(v, i, out) {
  const s = v.spec, hw = s.W / 2 - .2, f = s.L * .205, wz = i < 2 ? s.L / 2 - f : -s.L / 2 + s.L * .215, wx = (i & 1) ? -hw : hw;
  const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
  out[0] = v.x + cy * wx + sy * wz; out[1] = v.z - sy * wx + cy * wz; return out;
}

function stepVeh(v, dt, W) {
  const S = v.st, spec = v.spec, T = W.T, inp = v.in;
  const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), fx = sy, fz = cy, rx = cy, rz = -sy;     // forward / car-left in world
  let vF = v.vx * fx + v.vz * fz, vR = v.vx * rx + v.vz * rz;

  /* ---- sample ground under 4 wheels ---- */
  const p = [0, 0], g = v.wheelY;
  for (let i = 0; i < 4; i++) { wheelPos(v, i, p); W.surface(p[0], p[1], _s); g[i] = _s.y; if (i === 0) { v.onRoad = _s.road; v.rid = _s.rid; v.rs = _s.q.s || 0; v.rside = _s.q.side || 0; v.rd = _s.d; } }
  const wb = spec.L * (1 - .205 - .215), tr = spec.W - .4;
  const gF = (g[0] + g[1]) / 2, gR = (g[2] + g[3]) / 2, gL = (g[0] + g[2]) / 2, gRt = (g[1] + g[3]) / 2;
  const slopeF = (gF - gR) / wb, slopeR = (gL - gRt) / tr;
  const gy = (gF + gR) / 2 + spec.wr * 0 + .0;
  // surface type
  const h = T.h(v.x, v.z); let grip = 1, drag = 0;
  if (v.onRoad) { v.surf = 'road'; }
  else if (h < 3.6) { v.surf = 'sand'; grip = .62 + .3 * S.off; drag = .5 * (1 - .75 * S.off); }
  else { v.surf = 'grass'; grip = .74 + .26 * S.off; drag = .35 * (1 - .8 * S.off); }
  if (v.surf !== 'road' && h > 120) { grip *= .9; }

  /* ---- vertical motion ---- */
  const target = gy;
  v.vy -= 26 * dt;
  let ny = v.y + v.vy * dt;
  const wasAir = v.air;
  if (ny <= target + .02 || (ny - target < .18 && !wasAir && v.vy < 4)) {
    if (wasAir && v.vy < -5) { v.crash = Math.max(v.crash, -v.vy); W.events && W.events.push({ t: 'land', v: -v.vy, car: v }); v.bump = Math.min(.25, -v.vy * .012); vF *= 1 - Math.min(.2, -v.vy * .01); }
    const up = (target - v.y) / dt; v.vy = clamp(up, -30, 11); ny = Math.max(ny, target); if (ny > target + .02) ny = target + (ny - target) * .5;
    if (ny < target) ny = target;
    v.air = false; v.airT = 0;
  } else { v.air = true; v.airT += dt; }
  v.y = ny;
  const onG = !v.air, gm = onG ? 1 : .08;

  /* ---- engine / brake ---- */
  const thr = inp.gas, brk = inp.brake, hand = inp.hand && onG;
  const nOn = inp.nitro && v.nitro > 1 && thr > .1; v.nitroOn = nOn;
  const sFac = (v.surf === 'road' ? 1 : v.surf === 'sand' ? .62 + .3 * S.off : .78 + .22 * S.off);
  const maxV = S.maxV * (nOn ? S.nitroF * .78 + .22 : 1) * sFac;
  let a = 0;
  if (thr > 0) {
    a = S.acc * thr * Math.max(0, 1 - Math.pow(Math.max(vF, 0) / maxV, 1.5)) * (nOn ? 1.8 : 1) * (v.surf === 'road' ? 1 : .8) * gm;
    if (vF > maxV) a = -(vF - maxV) * 1.2;
  }
  if (brk > 0 && onG) { if (vF > 1.5) a -= S.brk * brk * grip; else a -= S.acc * .55 * brk * Math.max(0, 1 - Math.max(-vF, 0) / 16); }
  if (thr === 0 && brk === 0) a -= vF * .1 + Math.sign(vF) * .35;
  a -= vF * Math.abs(vF) * .00022 + drag * vF * .25 + (hand ? vF * .15 : 0);
  if (onG) a -= 9.81 * slopeF * .85;                       // hills slow you down / speed you up
  vF += a * dt;
  v.vx = fx * vF + rx * vR; v.vz = fz * vF + rz * vR;       // apply accel in the old basis
  v.acc += (a - v.acc) * Math.min(1, dt * 6);
  if (nOn) v.nitro = Math.max(0, v.nitro - S.nitroUse * dt); else v.nitro = Math.min(100, v.nitro + 2.2 * dt);

  /* ---- steering ---- */
  v.steerV += (inp.steer - v.steerV) * Math.min(1, dt * 10);
  const sr = clamp(Math.abs(vF) / S.maxV, 0, 1), maxSt = lerp(.6, .1, Math.pow(sr, .65));
  let yr = -(vF / 2.7) * Math.tan(v.steerV * maxSt);
  const lim = 22 * S.grip * grip * (hand ? 1.5 : 1) / Math.max(Math.abs(vF), 6);
  yr = clamp(yr, -lim, lim) * (hand ? 1.25 : 1) * (onG ? 1 : .15);
  v.yaw += yr * dt;
  const ny2 = Math.sin(v.yaw), nc = Math.cos(v.yaw);
  vF = v.vx * ny2 + v.vz * nc; vR = v.vx * nc - v.vz * ny2;
  const kk = hand ? 1.3 : (Math.abs(vR) > 7 * S.grip * grip ? 3 : 9) * grip;
  vR *= Math.exp(-kk * dt * (onG ? 1 : .05));
  v.vx = ny2 * vF + nc * vR; v.vz = nc * vF - ny2 * vR;

  /* ---- shoreline: water is a wall ---- */
  const nx = v.x + v.vx * dt, nz = v.z + v.vz * dt, hn = T.h(nx, nz);
  if (hn < -.25 && !v.air) {
    T.normal(nx, nz, _n); let dx = -_n[0], dz = -_n[2]; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;     // uphill
    const vn = v.vx * dx + v.vz * dz;
    if (vn < 0) { v.vx -= 1.5 * vn * dx; v.vz -= 1.5 * vn * dz; v.vx *= .6; v.vz *= .6; if (-vn > 5) W.events && W.events.push({ t: 'splash', v: -vn, car: v }); }
    v.x += dx * .25; v.z += dz * .25;
  }
  /* ---- buildings ---- */
  if (W.cols) for (const c of W.cols) {
    if (v.x > c[0] - 1.6 && v.x < c[1] + 1.6 && v.z > c[2] - 1.6 && v.z < c[3] + 1.6 && v.y < c[4]) {
      const dxl = v.x - (c[0] - 1.6), dxr = (c[1] + 1.6) - v.x, dzl = v.z - (c[2] - 1.6), dzr = (c[3] + 1.6) - v.z, m = Math.min(dxl, dxr, dzl, dzr);
      let nx2 = 0, nz2 = 0; if (m === dxl) { nx2 = -1; v.x -= dxl; } else if (m === dxr) { nx2 = 1; v.x += dxr; } else if (m === dzl) { nz2 = -1; v.z -= dzl; } else { nz2 = 1; v.z += dzr; }
      const vn = v.vx * nx2 + v.vz * nz2;
      if (vn < 0) { v.vx -= 1.4 * vn * nx2; v.vz -= 1.4 * vn * nz2; v.vx *= .8; v.vz *= .8; if (-vn > 4) { v.crash = Math.max(v.crash, -vn); W.events && W.events.push({ t: 'crash', v: -vn, car: v }); } }
    }
  }
  v.x += v.vx * dt; v.z += v.vz * dt;
  v.vF = vF; v.vR = vR; v.speed = Math.hypot(v.vx, v.vz); v.slip = Math.abs(vR);
  v.spin += vF / spec.wr * dt;

  /* ---- body attitude from the ground ---- */
  const tp = v.air ? clamp(-v.vy * .02, -.25, .25) : Math.atan(slopeF), tr2 = v.air ? 0 : Math.atan(slopeR);
  const kS = Math.min(1, dt * 9);
  v.pitch += (clamp(-tp, -.6, .6) + clamp(-v.acc * .004, -.05, .05) - v.pitch) * kS;
  v.roll += (clamp(tr2, -.5, .5) + clamp(yr * vF * .0016, -.09, .09) - v.roll) * kS;
  v.bump *= Math.exp(-dt * 6); v.crash *= Math.exp(-dt * 4);
  for (let i = 0; i < 4; i++) v.susp[i] += ((v.air ? -.12 : 0) + v.bump * (i < 2 ? -.4 : .4) - v.susp[i]) * Math.min(1, dt * 10);

  /* ---- drift scoring ---- */
  v.driftNow = false;
  if (v.slip > 3.2 && Math.abs(vF) > 12 && onG) {
    v.driftNow = true; v.drift += dt; v.driftIdle = 0;
    v.driftScore += v.slip * Math.abs(vF) * dt * .09 * (v.driftMul || 1);
    v.nitro = Math.min(100, v.nitro + 8 * dt);
  } else if (v.drift > 0) {
    v.driftIdle += dt;
    if (v.driftIdle > .8) { if (v.driftScore > 40) W.events && W.events.push({ t: 'drift', v: Math.round(v.driftScore), car: v }); v.drift = 0; v.driftScore = 0; }
  }
  /* ---- remember a safe place (for "reset to road") ---- */
  if (v.onRoad && !v.air && v.speed > 2) { v.safeT = (v.safeT || 0) + dt; if (v.safeT > .6) { v.safeT = 0; v.lastSafe = { x: v.x, z: v.z, yaw: v.yaw, y: v.y }; } }
  // keep inside the map
  const lim2 = WD.HALF - 80; v.x = clamp(v.x, -lim2, lim2); v.z = clamp(v.z, -lim2, lim2);
}

function placeVeh(v, x, z, yaw, W) {
  v.x = x; v.z = z; v.yaw = yaw; v.vx = v.vz = v.vy = v.vF = v.vR = v.speed = 0; v.y = W.groundY(x, z) + 0.05; v.pitch = v.roll = 0; v.air = false; v.nitroOn = false;
  v.drift = 0; v.driftScore = 0; v.steerV = 0; v.in = { steer: 0, gas: 0, brake: 0, hand: false, nitro: false };
}

/* car–car collisions: two circles per car */
function carCollisions(V, W) {
  for (let a = 0; a < V.length; a++) for (let b = a + 1; b < V.length; b++) {
    const p = V[a], q = V[b], dx = q.x - p.x, dz = q.z - p.z, d2 = dx * dx + dz * dz; if (d2 > 36 || d2 < 1e-4 || Math.abs(p.y - q.y) > 2) continue;
    let pen = 0, nx = 0, nz = 0, hit = false;
    for (const o1 of [-1.3, 1.3]) for (const o2 of [-1.3, 1.3]) {
      const ax = p.x + Math.sin(p.yaw) * o1, az = p.z + Math.cos(p.yaw) * o1, bx = q.x + Math.sin(q.yaw) * o2, bz = q.z + Math.cos(q.yaw) * o2;
      const ex = bx - ax, ez = bz - az, dd = Math.hypot(ex, ez);
      if (dd < 1.9 && dd > 1e-3 && 1.9 - dd > pen) { hit = true; pen = 1.9 - dd; nx = ex / dd; nz = ez / dd; }
    }
    if (!hit) continue;
    p.x -= nx * pen * .5; p.z -= nz * pen * .5; q.x += nx * pen * .5; q.z += nz * pen * .5;
    const rel = (q.vx - p.vx) * nx + (q.vz - p.vz) * nz;
    if (rel < 0) { const j = -rel * .62; p.vx -= nx * j; p.vz -= nz * j; q.vx += nx * j; q.vz += nz * j; if (-rel > 3) { W.events && W.events.push({ t: 'bump', v: -rel, car: !p.ai ? p : !q.ai ? q : null }); } }
  }
}

/* ---------- AI: follows a road polyline (closed or open) ---------- */
function prepAI(road) {
  const n = road.n, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n, d = wrapAng(Math.atan2(road.tx[b], road.tz[b]) - Math.atan2(road.tx[a], road.tz[a])); c[i] = Math.abs(d) / (3 * 2); }
  // smooth curvature a bit
  const o = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let k = -3; k <= 3; k++) m = Math.max(m, c[(i + k + n) % n]); o[i] = m; }
  road.curv = o;
}
function driveAI(v, road, dt, o) {
  o = o || {};
  const n = road.n, S = v.st, ds = 3;
  if (v.ai_i === undefined) v.ai_i = 0;
  // nearest index search in a window
  let bi = v.ai_i, bd = 1e18;
  for (let k = -6; k <= 14; k++) { const i = ((v.ai_i + k) % n + n) % n, d = (road.x[i] - v.x) ** 2 + (road.z[i] - v.z) ** 2; if (d < bd) { bd = d; bi = i; } }
  if (bd > 90 * 90) { bi = 0; bd = 1e18; for (let i = 0; i < n; i++) { const d = (road.x[i] - v.x) ** 2 + (road.z[i] - v.z) ** 2; if (d < bd) { bd = d; bi = i; } } }
  v.ai_i = bi;
  const look = clamp(9 + v.speed * .5, 12, 60), k = Math.round(look / ds), j = (bi + k) % n;
  const off = (v.lane || 0) * (o.laneK === undefined ? 1 : o.laneK), lx = -road.tz[j], lz = road.tx[j];
  const tx = road.x[j] + lx * off, tz = road.z[j] + lz * off;
  const des = Math.atan2(tx - v.x, tz - v.z), d = wrapAng(des - v.yaw);
  v.in.steer = clamp(-d * 2.4, -1, 1);
  // braking distance profile
  let vt = S.maxV * (v.skill || .92);
  for (let q = 2; q <= 44; q += 3) {
    const c = road.curv[(bi + q) % n]; if (c < .0004) continue;
    const vc = Math.sqrt(1.15 * S.grip * 9.8 / c), vq = Math.sqrt(vc * vc + 2 * (S.brk * .55) * q * ds);
    if (vq < vt) vt = vq;
  }
  vt *= (v.handicap || 1);
  const vF = v.vF;
  v.in.gas = vF < vt ? 1 : 0; v.in.brake = vF > vt + 2.5 ? clamp((vF - vt) / 9, 0, 1) : 0;
  v.in.hand = false;
  v.in.nitro = v.nitro > 60 && vt > S.maxV * .85 && Math.abs(d) < .05 && (v.in.nitro || Math.random() < .01);
  if (!v.in.gas) v.in.nitro = false;
  v.ai_prog = bi;
}

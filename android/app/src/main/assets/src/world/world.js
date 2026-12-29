/* TZ Racing :: world/world.js — world manager: generation, streaming, drawing, queries, POIs, coins, map */
'use strict';

const tick = () => new Promise(r => setTimeout(r, 0));

class World {
  constructor(R) {
    this.R = R; this.gl = R.gl; this.T = new Terrain(); this.roads = null; this.statics = []; this.roadMeshes = [];
    this.tex = {}; this.pois = []; this.coins = []; this.q = {}; this.frame = 0; this.stat = { tri: 0, draws: 0 };
    this.cache = 0; this._rq = {}; this._n = [0, 1, 0]; this.ready = false; this.propsNear = []; this.propCount = 0; this.cols = []; this.events = []; this.markers = [];
  }

  async generate(progress) {
    const R = this.R, gl = this.gl, P = (v, msg) => { if (progress) progress(v, msg); };
    P(.02, 'Textures'); await tick();
    this.tex = {
      asphalt: R.texture(TexGen.asphalt()), grass: R.texture(TexGen.grass()), rock: R.texture(TexGen.rock()), macro: R.texture(TexGen.macro()),
      windows: R.texture(TexGen.windows()), banner: R.texture(TexGen.banner('TZ RACING'), { repeat: false }), checker: R.texture(TexGen.checker()),
      concrete: R.texture(TexGen.concrete()), glow: R.texture(TexGen.glow(), { repeat: false }), ring: R.texture(TexGen.ring(), { repeat: false })
    };
    R.macroTex = this.tex.macro;
    P(.08, 'Terrain'); await tick();
    this.T.generate(v => P(.08 + v * .25));
    P(.36, 'Roads'); await tick();
    this.roads = new RoadNet(this.T); this.roads.build(); this.roads.index();
    this.T.stamp(this.roads.roads); this.T.initChunks();
    P(.5, 'Road surfaces'); await tick();
    this.roadMeshes = this.roads.buildMeshes(gl);
    P(.6, 'Water'); await tick();
    this.buildWater();
    P(.68, 'Town'); await tick();
    Props.init();
    this.statics = Town.build(gl, this, this.tex); this.cols = Town.cols; P(.74, 'Hubs'); await tick();
    this.statics = this.statics.concat(Places.build(gl, this, this.tex));
    this.makePois(); this.makeCoins();
    P(.82, 'Map'); await tick();
    this.makeMap();
    this.buildMarkers();
    P(.92, 'Streaming'); await tick();
    this.ready = true;
    P(1, 'Ready');
  }

  /* ---------- water ---------- */
  buildWater() {
    const gl = this.gl, T = this.T, H0 = WD.HALF, G = 256, S = 2 * H0 / G, V = new Float32Array((G + 1) * (G + 1) * 11), I = [];
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
      const x = -H0 + i * S, z = -H0 + j * S, h = T.h(x, z), o = (j * (G + 1) + i) * 11;
      V.set([x, 0, z, 0, 1, 0, clamp(-h / 6, 0, 1), 0, 0, 0, 0], o);
    }
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const a = j * (G + 1) + i, hs = [V[a * 11 + 6], V[(a + 1) * 11 + 6], V[(a + G + 1) * 11 + 6], V[(a + G + 2) * 11 + 6]];
      if (hs[0] === 0 && hs[1] === 0 && hs[2] === 0 && hs[3] === 0) { const x = -H0 + i * S, z = -H0 + j * S; if (T.h(x + S / 2, z + S / 2) > 1.2) continue; }
      I.push(a, a + G + 1, a + 1, a + 1, a + G + 1, a + G + 2);
    }
    this.water = buildIndexed(gl, V, new Uint32Array(I));
    const far = new MB(), B = 12000;
    const quad = (x0, z0, x1, z1) => { const n = [0, 1, 0], d = [1, 0, 0]; [[x0, z0], [x1, z0], [x1, z1], [x0, z0], [x1, z1], [x0, z1]].forEach(p => far.vert([p[0], 0, p[1]], n, d)); };
    quad(-B, -B, B, -H0); quad(-B, H0, B, B); quad(-B, -H0, -H0, H0); quad(H0, -H0, B, H0);
    this.waterFar = far.build(gl);
  }

  /* ---------- POIs & coins ---------- */
  makePois() {
    const c = this.roads.circ, se = spiralAt(WD.mount.rEnd), m0 = this.roads.mount, T = this.T;
    const P = (id, type, name, x, z, r, col) => this.pois.push({ id, type, name, x, z, r, col, y: this.groundY(x, z) });
    P('dealer', 'dealer', 'TZ MOTORS', Town.dealer.x, Town.dealer.z, 11, [1, .25, .2]);
    P('garage', 'garage', 'TZ GARAGE', Town.garage.x, Town.garage.z, 11, [1, .8, .15]);
    P('fuel', 'fuel', 'TZ FUEL', Town.fuel.x, Town.fuel.z, 11, [.3, 1, .4]);
    const dir = [c.tx[0], c.tz[0]];
    P('race', 'race', 'Circuit Race', c.x[0] - dir[0] * 12, c.z[0] - dir[1] * 12, 14, [.2, .7, 1]);
    P('climb', 'climb', 'Hill Climb start', m0.x[2] , m0.z[2], 15, [1, .5, .1]);
    P('summit', 'summit', 'Summit', se.x, se.z, 18, [1, .9, .3]);
    P('drift', 'drift', 'Drift Zone', WD.plaza.x, WD.plaza.z, 60, [.8, .3, 1]);
    const al = this.roads.alpine, S = WD.strip, dsh = this.roads.by.dash, se2 = spiralAt(WD.alp.rEnd, WD.alp), cs = Places;
    P('camp', 'camp', 'DUNE CAMP', cs.camp.x, cs.camp.z, 12, [1, .6, .2]);
    P('lodge', 'camp', 'ALPINE LODGE', cs.lodge.x, cs.lodge.z, 12, [.5, .85, 1]);
    P('alpine', 'alpine', 'Alpine Ascent start', al.x[2], al.z[2], 15, [.6, .9, 1]);
    P('summit2', 'summit', 'Alpine Summit', se2.x, se2.z, 18, [.8, .95, 1]);
    P('dash', 'dash', 'Desert Dash start', dsh.x[2], dsh.z[2], 15, [1, .55, .2]);
    P('strip', 'strip', 'Mesa Airstrip', S.x0 + 40, S.z0, 20, [1, .3, .5]);
    this.poiById = {}; this.pois.forEach(p => this.poiById[p.id] = p);
  }
  makeCoins() {
    const R = rng(99), RN = this.roads, out = [], T = this.T;
    const along = (road, n, off0, v) => { for (let k = 0; k < n; k++) { const i = Math.floor((off0 + k / n * (1 - off0 * 2 / road.n) * road.n)) % road.n, o = (R() - .5) * (road.w - 4); out.push({ x: road.x[i] - road.tz[i] * o, z: road.z[i] + road.tx[i] * o, v, got: false }); } };
    along(RN.circ, 28, 20, 50); along(RN.mount, 40, 40, 100); along(RN.alpine, 56, 40, 100); along(RN.by.hwA, 5, 10, 50); along(RN.by.hwB, 7, 10, 50); along(RN.by.hwC, 5, 10, 50); along(RN.by.main, 8, 12, 50);
    along(RN.by.hwD, 6, 10, 50); along(RN.by.hwE, 8, 10, 50); along(RN.by.dash, 24, 12, 80);
    for (let k = 0; k < 90; k++) {
      const a = R() * 6.28, rr = 150 + R() * 1900, x = Math.cos(a) * rr * 1.05, z = Math.sin(a) * rr * .95, h = T.h(x, z); if (h < 2 || h > 260) continue;
      out.push({ x, z, v: 150, got: false, off: true });
    }
    for (const [m, sy] of [[WD.mount, 0], [WD.alp, 1]]) { const se = spiralAt(m.rEnd, m); for (let k = 0; k < 8; k++) out.push({ x: se.x + Math.cos(k * .785) * 12, z: se.z + Math.sin(k * .785) * 12, v: 250, got: false }); }
    out.forEach(c => c.y = this.groundY(c.x, c.z) + 1.15);
    this.coins = out;
    // coin mesh
    const gl = this.gl, mb = new MB(); mb.push().xf(M.RX(Math.PI / 2)).cyl(.62, .62, .12, 16, [1, .78, .2], [1, .86, .35]).pop();
    mb.push().xf(M.RX(Math.PI / 2)).xf(M.T(0, -.02, 0)).cyl(.46, .46, .17, 14, [.9, .62, .1], [.98, .76, .22]).pop();
    this.coinMesh = mb.build(gl);
  }
  buildMarkers() {
    const gl = this.gl, b = new MB(), n = [1, 0, 0], c = [1, 1, 1], H = 46;
    for (let k = 0; k < 2; k++) {
      const a = k * Math.PI / 2, ca = Math.cos(a) * 3, sa = Math.sin(a) * 3;
      const bl = [-ca, 0, -sa], br = [ca, 0, sa], tr = [ca, H, sa], tl = [-ca, H, -sa];
      b.vert(bl, n, c, [0, .5]); b.vert(br, n, c, [1, .5]); b.vert(tr, n, c, [1, 1]); b.vert(bl, n, c, [0, .5]); b.vert(tr, n, c, [1, 1]); b.vert(tl, n, c, [0, 1]);
    }
    this.beam = b.build(gl);
    const r = new MB(), s = 1; [[-s, -s, 0, 1], [s, -s, 1, 1], [s, s, 1, 0], [-s, -s, 0, 1], [s, s, 1, 0], [-s, s, 0, 0]].forEach(v => r.vert([v[0], 0, v[1]], n, c, [v[2], v[3]]));
    this.ringMesh = r.build(gl);
  }

  /* ---------- queries ---------- */
  groundY(x, z) {
    const q = this.roads.query(x, z, this._rq), th = this.T.h(x, z);
    if (q.road && q.d < q.w / 2 + .6) return q.y;
    return th;
  }
  /* full surface info: y, normal in out.n, road flag */
  surface(x, z, out) {
    const q = this.roads.query(x, z, this._rq); let y = this.T.h(x, z), on = false, rid = q.road ? q.road.id : null;
    if (q.road && q.d < q.w / 2 + .5) { y = q.y; on = true; }
    else if ((x - WD.plaza.x) ** 2 + (z - WD.plaza.z) ** 2 < 6400) { on = true; y += .05; rid = 'plaza'; }        // drift plaza pavement = full-grip tarmac
    out.y = y; out.road = on; out.d = q.d; out.rid = on ? rid : (q.road ? q.road.id : null); out.q = q;
    return out;
  }

  /* ---------- streaming + drawing ---------- */
  setView(cam) { this.cam = cam; }
  lodFor(d) { return d < 380 ? 0 : d < 820 ? 1 : d < 1500 ? 2 : 3; }

  collect(R, eye, view) {
    const T = this.T, q = R.q, out = [], F = ++this.frame; let budget = 3;
    for (const ch of T.chunks) {
      if (ch.water) continue;
      const dx = ch.x - eye[0], dz = ch.z - eye[2], d = Math.hypot(dx, dz) - 113;
      if (d > view) continue;
      if (!R.visible(ch.x, ch.y, ch.z, ch.r)) continue;
      const want = this.lodFor(Math.max(d, 0));
      let m = ch.lod[want];
      if (!m && budget > 0) { m = ch.lod[want] = T.buildLOD(this.gl, ch, want); budget--; this.cache++; }
      if (!m) for (let k = 0; k < 4 && !m; k++) m = ch.lod[Math.min(3, want + k)] || ch.lod[Math.max(0, want - k)];
      if (m) { ch.use = F; out.push(m); }
    }
    return out;
  }
  evict() {
    const T = this.T, gl = this.gl, F = this.frame, L = Safe.limits(); if (this.cache < L.cache && this.propCount < L.props) return;
    for (const ch of T.chunks) {
      if (this.cache >= L.cache && ch.use < F - 240) for (let k = 0; k < 4; k++) if (ch.lod[k]) { T.free(gl, ch.lod[k]); ch.lod[k] = null; this.cache--; }
      if (ch.props && ch.pd > 1) { T.free(gl, ch.props); ch.props = null; this.propCount--; }
    }
  }
  propChunks(R, eye, range) {
    const T = this.T, out = [], dens = R.q.trees; let budget = 1; this.propCount = this.propCount || 0;
    for (const ch of T.chunks) {
      const d = Math.hypot(ch.x - eye[0], ch.z - eye[2]) - 113; ch.pd = d > range + 200 ? 2 : 0;
      if (d > range || ch.water || ch.mx < 1.2) continue;
      if (ch.props === undefined && budget > 0) { ch.props = Props.buildChunk(this.gl, ch, this, dens) || null; budget--; if (ch.props) this.propCount++; }
      if (ch.props && R.visible(ch.x, ch.y + 6, ch.z, ch.r + 12)) out.push(ch);
      else if (ch.props && d < range * .5) out.push(ch);
    }
    return out;
  }

  envFx(env, it) {
    const m = Object.assign({}, it.mat);
    if (it.emis === 'win') m.emis = env.win * .45; else if (it.emis === 'lamp') m.emis = .25 + env.lamp * 1.2; else if (it.emis === 'sign') m.emis = (it.mat.emis || .6) * (.5 + env.night * 1.2 + env.lamp * .1);
    return m;
  }

  /* shadow-casters near focus */
  drawShadow(R, focus, drawCars) {
    const rad = R.q.shadowR + 40, F = this.frame;
    for (const it of this.statics) if (it.shadow && Math.hypot(it.x - focus[0], it.z - focus[2]) < it.r + rad) R.draw(it.mesh, null, {});
    this.propsNear.forEach(ch => { if (Math.hypot(ch.x - focus[0], ch.z - focus[2]) < rad + 100) R.draw(ch.props, null, { wind: .9 }); });
    if (drawCars) drawCars();
  }

  draw(R, env, time) {
    const eye = R.eye, q = R.q, st = this.stat; st.draws = 0;
    const T = this.T, tm = { kind: 1, tex: this.tex.grass, texB: this.tex.rock, texC: this.tex.macro };
    const chunks = this.collect(R, eye, q.view);
    for (const m of chunks) R.draw(m, null, tm);
    // roads
    const rm = { kind: 2, tex: this.tex.asphalt, offset: true, tint: [1, 1, 1] }, km = { kind: 0, offset: true, rough: .5, refl: .2, tint: [1, 1, 1] };
    for (const it of this.roadMeshes) {
      if (Math.hypot(it.x - eye[0], it.z - eye[2]) - it.r > q.view * .9) continue;
      if (!R.visible(it.x, it.y, it.z, it.r)) continue;
      R.draw(it.mesh, null, it.kind === 'road' ? rm : km);
    }
    // props
    this.propsNear = this.propChunks(R, eye, q.props);
    const pm = { rough: .88, refl: .05, wind: .8, tint: [1, 1, 1] };
    for (const ch of this.propsNear) R.draw(ch.props, null, pm);
    // statics
    for (const it of this.statics) {
      if (it.r < 5000 && Math.hypot(it.x - eye[0], it.z - eye[2]) - it.r > q.view) continue;
      if (it.r < 5000 && !R.visible(it.x, it.y, it.z, it.r)) continue;
      R.draw(it.mesh, null, this.envFx(env, it));
    }
    // coins
    const cm = { rough: .28, metal: .9, refl: .8, emis: .35, tint: [1, 1, 1] };
    for (const c of this.coins) {
      if (c.got) continue;
      if (Math.abs(c.x - eye[0]) > 260 || Math.abs(c.z - eye[2]) > 260) continue;
      if (!R.visible(c.x, c.y, c.z, 1.5)) continue;
      R.draw(this.coinMesh, M.model(c.x, c.y + Math.sin(time * 2 + c.x) * .12, c.z, time * 2.4 + c.z), cm);
    }
    this.evict();
  }
  /* translucent layer: water + POI beams (after cars) */
  drawTransparent(R, env, time, activePoi) {
    const eye = R.eye;
    for (const p of this.markers) {                                   // event rings / beams (sprint checkpoints, rush gates)
      const pulse = .75 + .25 * Math.sin(time * 4 + p.x), rs = p.r * (1 + .03 * Math.sin(time * 4 + p.z)), py = this.groundY(p.x, p.z);
      if (p.beam) R.draw(this.beam, M.T(p.x, py - 1, p.z), { kind: 5, tex: this.tex.glow, tint: p.col, alpha: .6 * pulse, blend: 'add' });
      R.draw(this.ringMesh, M.model(p.x, py + .14, p.z, 0, 0, 0, rs, 1, rs), { kind: 5, tex: this.tex.ring, tint: p.col, alpha: .95 * pulse / rs, blend: 'add' });
    }
    R.draw(this.water, null, { kind: 3, texC: this.tex.macro, alpha: 1, blend: 'alpha' });
    R.draw(this.waterFar, M.T(0, 0, 0), { kind: 3, texC: this.tex.macro, alpha: 1, blend: 'alpha' });
    for (const p of this.pois) {
      const d = Math.hypot(p.x - eye[0], p.z - eye[2]); if (d > 900 || p.type === 'drift' && d > 400) continue;
      const pulse = .75 + .25 * Math.sin(time * 3 + p.x), on = activePoi === p ? 1.4 : 1;
      if (p.type !== 'drift') R.draw(this.beam, M.T(p.x, p.y - 1, p.z), { kind: 5, tex: this.tex.glow, tint: p.col, alpha: .55 * pulse * on, blend: 'add' });
      const rs = p.r * (1 + .025 * Math.sin(time * 3 + p.z)); R.draw(this.ringMesh, M.model(p.x, p.y + .12, p.z, 0, 0, 0, rs, 1, rs), { kind: 5, tex: this.tex.ring, tint: p.col, alpha: .9 * pulse * on / rs, blend: 'add' });
    }
  }

  /* ---------- hillshaded map ---------- */
  makeMap() {
    const S = 1024, c = TexGen.canvas(S, S), x = c.getContext('2d'), im = x.createImageData(S, S), d = im.data, T = this.T, N = WD.N, bio = [0, 0];
    this.mapS = S; this.mapM = 2 * WD.HALF / S;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const gx = Math.min(N - 2, Math.floor(i / S * (N - 1))), gz = Math.min(N - 2, Math.floor(j / S * (N - 1))), k = gz * N + gx, h = T.H[k];
      const dx = T.H[k + 1] - T.H[k > 0 ? k - 1 : k], dz = T.H[k + N] - T.H[k >= N ? k - N : k], sh = clamp(.62 - (dx * .5 + dz * .5) * .075, .25, 1.2);
      T.bio(-WD.HALF + i * this.mapM, -WD.HALF + j * this.mapM, bio);
      let r, g, b;
      if (h < 0) { const t = clamp(-h / 24, 0, 1); r = 22 - t * 14; g = 70 - t * 36; b = 120 - t * 40; }
      else if (h < 3.4) { r = 205; g = 186; b = 130; }
      else if (h < 120) { const t = clamp(h / 120, 0, 1); r = 70 + t * 20; g = 128 - t * 20; b = 58; r = lerp(r, 196, bio[0]); g = lerp(g, 122, bio[0]); b = lerp(b, 66, bio[0]); r = lerp(r, 226, bio[1]); g = lerp(g, 232, bio[1]); b = lerp(b, 244, bio[1]); }
      else if (h < 200) { r = 118; g = 110; b = 100; } else { r = 236; g = 240; b = 247; }
      const o = (j * S + i) * 4, k2 = h < 0 ? .85 + sh * .15 : sh; d[o] = clamp(r * k2, 0, 255); d[o + 1] = clamp(g * k2, 0, 255); d[o + 2] = clamp(b * k2, 0, 255); d[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const wm = (px, pz) => [(px + WD.HALF) / (2 * WD.HALF) * S, (pz + WD.HALF) / (2 * WD.HALF) * S];
    x.lineCap = x.lineJoin = 'round';
    for (const pass of [0, 1]) for (const r of this.roads.roads) {
      x.beginPath(); for (let i = 0; i < r.n; i += 2) { const p = wm(r.x[i], r.z[i]); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); } if (r.closed) x.closePath();
      x.strokeStyle = pass ? '#f6e9b8' : '#2a2018'; x.lineWidth = pass ? Math.max(2.2, r.w / this.mapM * .9 * 1.6) : Math.max(4.2, r.w / this.mapM * 1.6 + 2.4); x.stroke();
    }
    this.mapCanvas = c;
  }
  toMap(x, z) { return [(x + WD.HALF) / (2 * WD.HALF), (z + WD.HALF) / (2 * WD.HALF)]; }

  /* make sure terrain near (x,z) is built (teleport / spawn) */
  prebuild(R, x, z, r) {
    const T = this.T;
    for (const ch of T.chunks) { if (ch.water) continue; const d = Math.hypot(ch.x - x, ch.z - z) - 113; if (d > r) continue; const l = this.lodFor(Math.max(d, 0)); if (!ch.lod[l]) { ch.lod[l] = T.buildLOD(this.gl, ch, l); this.cache++; } }
  }
}

/* TZ Racing :: net/net.js — online multiplayer client
   Every phone simulates its own car; the relay server (server/server.js) forwards car states at ~15 Hz and runs the race clock.
   Other players are drawn as "ghost vehicles" that are interpolated ~170 ms in the past (snapshot interpolation) so they move smoothly. */
'use strict';

const NET_PROTO = 1, NET_DELAY = 170, NET_SEND_MS = 66, NET_KEEP_MS = 500, NET_PHRASES = ['Hello!', 'Nice drive!', 'GG', 'Race me!', 'Follow me', 'Sorry!', 'Wow!', "Let's go!"];
const NET_LIVE = ['play', 'pause', 'map', 'players'];                 // scenes in which the local car keeps simulating while online

const Net = {
  ws: null, status: 'off', err: '', id: 0, on: 0, rtt: 0, offset: 0, samples: [], room: null, remotes: new Map(), feed: [], retry: null,
  lastRx: 0, pending: null, fatal: '', pingT: 0, sendT: 0, lastD: null, lastSendT: 0, spectate: false, connT: 0, sentLook: '', lookT: 0, leaving: false,

  /* ---------------- helpers ---------------- */
  /* "my-server.onrender.com" → wss://…   "192.168.1.5:8080" → ws://…   full ws:// / wss:// / http(s):// addresses are accepted too */
  norm(s) {
    s = String(s || '').trim().replace(/\s+/g, '') || (typeof window !== 'undefined' && window.TZ_NET_SERVER) || ''; if (!s) return '';
    const m = /^(wss?|https?):\/\//i.exec(s); let sch = ''; if (m) { sch = m[1].toLowerCase(); s = s.slice(m[0].length); }
    s = s.replace(/\/+$/, ''); if (!s) return '';
    const host = s.split('/')[0].split(':')[0], priv = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(host) || !host.includes('.');
    if (sch === 'ws' || sch === 'wss') return sch + '://' + s; if (sch === 'https') return 'wss://' + s; if (sch === 'http') return 'ws://' + s;
    return (priv ? 'ws://' : 'wss://') + s;
  },
  cleanName(s) { return String(s || '').replace(/[^A-Za-z0-9 _.\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14); },
  myName() { return this.cleanName(Save.d.set.name) || 'Racer'; },
  myLook() { const v = G.veh; return v ? { car: v.spec.id, paint: v.paintIdx, rim: v.rimIdx } : (() => { const id = Save.d.sel, lk = Save.lookOf(id); return { car: id, paint: lk.paint, rim: lk.rim }; })(); },
  now() { return Date.now() + this.offset; },
  active() { return !!this.room; },
  host() { return !!this.room && this.room.host === this.id; },
  nameOf(id) { if (id === this.id) return this.myName(); const r = this.remotes.get(id); return r ? r.name : 'Player'; },
  count() { return this.room ? this.remotes.size + 1 : 0; },
  statusText() {
    if (this.status === 'online') return ['Connected  •  ' + this.on + ' online  •  ' + Math.round(this.rtt) + ' ms', UI.C.green];
    if (this.status === 'connecting') { const s = (performance.now() - this.connT) / 1000; return [s > 6 ? 'Waking up the server… free servers can take up to a minute (' + Math.round(s) + ' s)' : 'Connecting…', UI.C.gold]; }
    if (this.status === 'error') return [this.err || 'Cannot reach the server', '#ff6a5a'];
    return [this.err || (this.norm(Save.d.set.server) ? 'Not connected' : 'Set the server address to play online'), UI.C.dim];
  },

  /* ---------------- connection ---------------- */
  /* send a lobby command (quick / create / join); connects first when needed and sends it as soon as the server said welcome */
  go(msg) { if (this.status === 'online') { this.pending = null; this.send(msg); return; } this.pending = msg; this.connect(); },
  connect() {
    if (this.status === 'connecting' || this.status === 'online') return;
    const url = this.norm(Save.d.set.server); this.url = url;
    if (!url) { this.status = 'off'; this.err = 'Set the server address to play online'; return; }
    this.status = 'connecting'; this.err = ''; this.connT = performance.now(); let ws;
    try { ws = new WebSocket(url); } catch (e) { this.status = 'error'; this.err = 'The server address is not valid'; return; }
    this.ws = ws; this.leaving = false;
    const guard = setTimeout(() => { if (this.ws === ws && this.status === 'connecting') { this.ws = null; try { ws.close(); } catch (e) {} this.onClose(); } }, 45000);
    ws.onopen = () => { if (this.ws !== ws) return; const lk = this.myLook(); this.lastRx = performance.now(); this.send({ t: 'hello', v: NET_PROTO, name: this.myName(), car: lk.car, paint: lk.paint, rim: lk.rim }); };
    ws.onmessage = e => { if (this.ws !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } this.lastRx = performance.now(); Safe.guard('net', () => this.onMsg(m)); };
    ws.onclose = () => { clearTimeout(guard); if (this.ws !== ws) return; this.ws = null; Safe.guard('net', () => this.onClose()); };
    ws.onerror = () => { };
  },
  close() { this.retry = null; this.pending = null; this.leaving = true; const ws = this.ws; this.ws = null; if (ws) { try { ws.close(); } catch (e) {} } this.status = 'off'; this.err = ''; this.dropRoom(); },
  send(o) { const ws = this.ws; if (!ws || ws.readyState !== 1) return false; try { ws.send(typeof o === 'string' ? o : JSON.stringify(o)); return true; } catch (e) { return false; } },
  onClose() {
    const was = this.status, inRoom = !!this.room, code = this.room && this.room.code; clearTimeout(this.retryT); this.pending = null;
    if (this.fatal) { this.status = 'error'; this.err = this.fatal; this.fatal = ''; this.retry = null; if (inRoom) this.dropRoom(); return; }
    this.status = was === 'connecting' ? 'error' : 'off';
    this.err = was === 'connecting' ? (this.retry ? 'Reconnecting…' : 'Cannot reach the server - check the address and your internet') : 'Disconnected';
    if (inRoom) { this.dropRoom(); if (!this.leaving) { this.retry = { code, n: 0 }; toast('Connection lost - reconnecting…', UI.C.gold); } }
    if (this.retry && !this.leaving) { if (this.retry.n++ >= 4) { this.retry = null; toast('Could not reconnect - playing solo', '#ff6a5a'); } else this.retryT = setTimeout(() => this.connect(), 1200 * this.retry.n); }
  },
  /* back to solo: forget the room and every remote car */
  dropRoom() {
    this.room = null; this.remotes.clear(); this.spectate = false; this.lastD = null; this.feed.length = 0; G.chatOpen = false;
    if (G.race && G.race.online) { G.race = null; if (G.mode === 'race') G.mode = 'free'; G.hudHide = false; }
  },
  leave() { this.retry = null; if (this.room) { this.send({ t: 'leave' }); } this.dropRoom(); },

  /* ---------------- messages ---------------- */
  onMsg(m) {
    switch (m.t) {
      case 'welcome': this.status = 'online'; this.id = m.id; this.on = m.on; this.err = ''; this.offset = m.now - Date.now(); this.samples = []; this.pingT = 0;
        if (this.pending && !this.retry) { const pm = this.pending; this.pending = null; this.send(pm); }
        for (let i = 0; i < 4; i++) setTimeout(() => this.send({ t: 'ping', c: performance.now() }), i * 250);
        if (this.retry) { this.send({ t: 'join', code: this.retry.code }); }
        break;
      case 'pong': { this.rtt = performance.now() - m.c; this.on = m.on; this.samples.push({ rtt: this.rtt, off: m.s + this.rtt / 2 - Date.now() }); if (this.samples.length > 9) this.samples.shift();
        const best = this.samples.slice().sort((a, b) => a.rtt - b.rtt).slice(0, 5).map(s => s.off).sort((a, b) => a - b); this.offset = best[best.length >> 1]; break; }
      case 'err': this.err = m.msg || 'Error'; if (m.code === 'ver') this.fatal = 'Please update the game (the server uses a newer protocol)'; if (this.retry && (m.code === 'nf' || m.code === 'full')) { this.retry = null; toast('The session has ended - playing solo', UI.C.gold); } else if (m.code !== 'ver') toast(m.msg || 'Server error', '#ff6a5a'); break;
      case 'joined': this.onJoined(m); break;
      case 'pj': if (this.room && m.p.id !== this.id) { this.addRemote(m.p); toast(m.p.name + ' joined', UI.C.cyan); this.log('', m.p.name + ' joined'); } break;
      case 'pl': if (this.room) { const r = this.remotes.get(m.id); if (r) { toast(r.name + ' left', UI.C.dim); this.log('', r.name + ' left'); this.removeRemote(m.id); } this.room.host = m.host; if (m.host === this.id) toast('You are the host now', UI.C.gold); } break;
      case 'snap': this.onSnap(m); break;
      case 'chat': { const r = this.remotes.get(m.id); if (r) { r.say = m.m; r.sayT = performance.now(); this.log(r.name, m.m); } break; }
      case 'look': { const r = this.remotes.get(m.id); if (r) this.setLook(r, m); break; }
      case 'name': { const r = this.remotes.get(m.id); if (r) { r.name = m.name; r.veh.name = m.name; } break; }
      case 'cfg': if (this.room) { Object.assign(this.room.cfg, { laps: m.laps, wx: m.wx, col: m.col }); this.applyCfg(); } break;
      case 'race': this.onRace(m); break;
      case 'fin': this.onFin(m); break;
      case 'rout': { const r = G.race && G.race.online ? G.race : null; if (r) { r.all = r.all.filter(c => c.netId !== m.id); } break; }
      case 'results': this.onResults(m); break;
      case 'free': this.raceOver(); break;
    }
  },
  log(name, msg, mine) { this.feed.push({ t: performance.now(), name, m: msg, mine: !!mine }); if (this.feed.length > 6) this.feed.shift(); },
  onJoined(m) {
    this.retry = null; this.status = 'online'; this.remotes.clear(); this.spectate = false; this.feed.length = 0;
    this.room = { code: m.room.code, pub: m.room.pub, host: m.room.host, state: m.room.state, cfg: m.room.cfg, max: m.room.max };
    for (const p of m.players) if (p.id !== this.id) this.addRemote(p, p.st);
    const inGame = ['play', 'pause', 'map', 'dealer', 'garage'].includes(G.scene) && G.mode === 'free';
    if (m.room.state === 'race' && m.room.race) { this.spectate = true; this.room.race = m.room.race; }
    this.lastD = null; this.sentLook = '';
    if (inGame) { toast('Back online  -  session ' + m.room.code, UI.C.green); this.applyCfg(); } else this.enterSession();
  },
  /* drop the player into the shared open world */
  enterSession() {
    const ids = [...this.remotes.keys(), this.id].sort((a, b) => a - b), k = ids.indexOf(this.id), a = k / 8 * Math.PI * 2 + .5, rad = 24 + (k % 2) * 8, P = WD.plaza, x = P.x + Math.cos(a) * rad, z = P.z + Math.sin(a) * rad;
    startFree({ x, z, yaw: Math.atan2(P.x - x, P.z - z) }); this.applyCfg(); G.veh.ghostT = 3;
    popup('ONLINE SESSION  ' + this.room.code, UI.C.cyan, true); if (this.room.state === 'race') toast('A race is running - you join the next one', UI.C.gold);
    else if (this.count() < 2) toast('Share the code ' + this.room.code + ' with friends (Pause > Players)', UI.C.gold);
  },
  applyCfg() { if (this.room && this.room.cfg && G.W) { setWeather(this.room.cfg.wx); } },

  /* ---------------- remote cars ---------------- */
  addRemote(p, st) {
    const old = this.remotes.get(p.id); if (old) return old;
    const r = { id: p.id, name: p.name, car: p.car, paint: p.paint, rim: p.rim, veh: null, buf: [], has: false, ghost: false, say: '', sayT: 0, fl: 0, rp: 0 };
    r.veh = this.mkVeh(r); this.remotes.set(p.id, r);
    if (st) this.push(r, [p.id, this.now() - 1000].concat(st));
    try { modelOf(r.veh.spec); } catch (e) { }                                                  // build the car mesh now, not in the middle of a race
    return r;
  },
  mkVeh(r) {
    const id = CARS.some(c => c.id === r.car) ? r.car : 'nova', v = newVeh(id, { paint: r.paint, rim: r.rim }); v.name = r.name; v.remote = true; v.netId = r.id; return v;
  },
  setLook(r, m) { r.car = m.car; r.paint = m.paint; r.rim = m.rim; const o = r.veh, v = this.mkVeh(r); v.x = o.x; v.y = o.y; v.z = o.z; v.yaw = o.yaw; v.rc = o.rc; r.veh = v; if (G.race && G.race.online) G.race.all = G.race.all.map(c => c === o ? v : c); try { modelOf(v.spec); } catch (e) { } },
  removeRemote(id) { const r = this.remotes.get(id); this.remotes.delete(id); if (r && G.race && G.race.online) G.race.all = G.race.all.filter(c => c !== r.veh); },
  vehs() { const l = []; if (this.room) for (const r of this.remotes.values()) if (r.has) l.push(r.veh); return l; },

  /* snapshot entry  [id, serverTime, x,y,z,yaw,vx,vz,vy,pitch,roll,steer,flags,vF,prog] */
  onSnap(m) { if (!this.room) return; for (const e of m.p) { const r = this.remotes.get(e[0]); if (r) this.push(r, e); } },
  push(r, e) {
    const b = r.buf, t = e[1]; if (b.length && t <= b[b.length - 1].t) return;
    b.push({ t, x: e[2], y: e[3], z: e[4], yaw: e[5], vx: e[6], vz: e[7], vy: e[8], pitch: e[9], roll: e[10], steer: e[11], fl: e[12], vF: e[13], rp: e[14] }); if (b.length > 30) b.shift();
  },
  /* pure interpolation: buffer of snapshots + render time (server clock) → out.  Returns 'hold' | 'interp' | 'ext' | 'tp' */
  sample(buf, rt, o) {
    const n = buf.length; if (!n) return null; const cp = s => { for (const k in s) o[k] = s[k]; };
    if (n === 1 || rt <= buf[0].t) { cp(buf[0]); return 'hold'; }
    let i = 1; while (i < n && buf[i].t < rt) i++;
    if (i >= n) { const b = buf[n - 1], dt = Math.min(rt - b.t, 250) / 1000; cp(b); o.x = b.x + b.vx * dt; o.z = b.z + b.vz * dt; o.y = b.y + b.vy * dt; return 'ext'; }
    const A = buf[i - 1], B = buf[i], span = B.t - A.t; if (span <= 0) { cp(B); return 'hold'; }
    if (Math.hypot(B.x - A.x, B.z - A.z) > 30 || Math.abs(B.y - A.y) > 40) { cp(A); return 'tp'; }       // teleport / respawn: no sliding across the map
    const s = (rt - A.t) / span, ds = span / 1000, s2 = s * s, s3 = s2 * s, h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
    o.x = h00 * A.x + h10 * ds * A.vx + h01 * B.x + h11 * ds * B.vx; o.z = h00 * A.z + h10 * ds * A.vz + h01 * B.z + h11 * ds * B.vz;
    o.y = A.y + (B.y - A.y) * s; o.yaw = A.yaw + wrapAng(B.yaw - A.yaw) * s; o.pitch = A.pitch + (B.pitch - A.pitch) * s; o.roll = A.roll + (B.roll - A.roll) * s; o.steer = A.steer + (B.steer - A.steer) * s;
    o.vx = A.vx + (B.vx - A.vx) * s; o.vz = A.vz + (B.vz - A.vz) * s; o.vy = A.vy + (B.vy - A.vy) * s; o.vF = A.vF + (B.vF - A.vF) * s; o.fl = s < .5 ? A.fl : B.fl; o.rp = B.rp; o.t = rt; return 'interp';
  },
  /* every render frame: interpolate the other cars */
  updateRemotes(dt) {
    const rt = this.now() - NET_DELAY, o = {};
    for (const r of this.remotes.values()) {
      const b = r.buf; while (b.length > 2 && b[1].t < rt - 400) b.shift();
      const how = this.sample(b, rt, o); if (!how) continue; const v = r.veh; r.has = true;
      v.x = o.x; v.y = o.y; v.z = o.z; v.yaw = o.yaw; v.pitch = o.pitch; v.roll = o.roll; v.steerV = o.steer; v.vx = o.vx; v.vz = o.vz; v.vy = o.vy; v.vF = o.vF; v.speed = Math.hypot(o.vx, o.vz);
      const fl = o.fl | 0; r.fl = fl; r.ghost = !!(fl & 32); v.in.brake = fl & 1 ? 1 : 0; v.in.gas = v.speed > 1 ? 1 : 0; v.nitroOn = !!(fl & 2); v.air = !!(fl & 4); v.in.hand = !!(fl & 8); v.slip = fl & 8 ? 6 : 0; v.surf = fl & 16 ? 'grass' : 'road';
      v.spin += v.vF / v.spec.wr * dt; for (let i = 0; i < 4; i++) v.susp[i] += ((v.air ? -.12 : 0) - v.susp[i]) * Math.min(1, dt * 8);
      if (v.rc) v.rc.prog = o.rp || v.rc.prog;
    }
  },

  /* ---------------- per frame: network I/O ---------------- */
  frame(dt) {
    const now = performance.now();
    if (this.status === 'online') {
      if (now - this.pingT > 2000) { this.pingT = now; this.send({ t: 'ping', c: now }); }
      if (now - this.lastRx > 12000 && this.ws) { const ws = this.ws; this.ws = null; try { ws.close(); } catch (e) {} this.err = 'Disconnected'; this.onClose(); return; }      // silent connection → treat as lost
    }
    if (!this.room) return;
    this.updateRemotes(dt);
    const v = G.veh; if (!v || !G.loaded || this.status !== 'online') return;
    if (now - this.lookT > 1500) { this.lookT = now; const lk = this.myLook(), key = lk.car + ':' + lk.paint + ':' + lk.rim; if (key !== this.sentLook) { this.sentLook = key; this.send({ t: 'look', car: lk.car, paint: lk.paint, rim: lk.rim }); } }
    if (now - this.sendT < NET_SEND_MS) return; this.sendT = now;
    const rr = (x, k) => Math.round(x * k) / k, p = G.race && G.race.online && v.rc ? v.rc.prog : 0;
    const fl = (v.in.brake > .1 ? 1 : 0) | (v.nitroOn ? 2 : 0) | (v.air ? 4 : 0) | ((v.in.hand || v.slip > 4) && v.speed > 8 ? 8 : 0) | (v.surf !== 'road' ? 16 : 0) | (this.ghostSelf() ? 32 : 0);
    const d = [rr(v.x, 100), rr(v.y, 100), rr(v.z, 100), rr(wrapAng(v.yaw), 1000), rr(v.vx, 10), rr(v.vz, 10), rr(v.vy, 10), rr(v.pitch, 100), rr(v.roll, 100), rr(v.steerV, 100), fl, rr(v.vF, 10), p | 0], L = this.lastD;
    if (L && now - this.lastSendT < NET_KEEP_MS && Math.abs(L[0] - d[0]) < .03 && Math.abs(L[2] - d[2]) < .03 && Math.abs(L[3] - d[3]) < .01 && L[10] === d[10] && L[12] === d[12]) return;
    this.lastD = d; this.lastSendT = now; this.send({ t: 's', d });
  },
  /* is my car a "ghost" other players pass through? (not driving right now, grid countdown, respawn, spectating a race, collisions off) */
  ghostSelf() {
    if (!this.room || this.room.cfg.col === false || this.spectate) return true; if (!NET_LIVE.includes(G.scene)) return true;
    if (G.race && G.race.online && G.race.state === 'countdown') return true; return !!(G.veh && G.veh.ghostT > 0);
  },

  /* ---------------- per physics step ---------------- */
  step(dt) {
    if (!this.room) return; const v = G.veh; if (v && v.ghostT > 0) v.ghostT -= dt;
    if (!NET_LIVE.includes(G.scene)) return;
    const W = G.W, me = this.ghostSelf();
    for (const r of this.remotes.values()) {
      if (!r.has) continue; const q = r.veh;
      if (Math.hypot(q.x - v.x, q.z - v.z) < 90) carFX(q, dt);
      if (me || r.ghost) continue;
      const dx = q.x - v.x, dz = q.z - v.z, d2 = dx * dx + dz * dz; if (d2 > 36 || d2 < 1e-4 || Math.abs(q.y - v.y) > 2) continue;
      let pen = 0, nx = 0, nz = 0, hit = false;
      for (const o1 of [-1.3, 1.3]) for (const o2 of [-1.3, 1.3]) {
        const ax = v.x + Math.sin(v.yaw) * o1, az = v.z + Math.cos(v.yaw) * o1, bx = q.x + Math.sin(q.yaw) * o2, bz = q.z + Math.cos(q.yaw) * o2, ex = bx - ax, ez = bz - az, dd = Math.hypot(ex, ez);
        if (dd < 1.9 && dd > 1e-3 && 1.9 - dd > pen) { hit = true; pen = 1.9 - dd; nx = ex / dd; nz = ez / dd; }
      }
      if (!hit) continue;
      v.x -= nx * pen * .5; v.z -= nz * pen * .5;                                  // the other phone moves its own car away by the other half
      const rel = (q.vx - v.vx) * nx + (q.vz - v.vz) * nz;
      if (rel < 0) { const j = -rel * .62; v.vx -= nx * j; v.vz -= nz * j; if (-rel > 3) W.events.push({ t: 'bump', v: -rel, car: v }); }
    }
  },

  /* ---------------- races ---------------- */
  requestRace() {
    if (!this.room) return; if (this.room.state !== 'free') return toast('A race is already running', UI.C.gold);
    if (!this.host()) return toast('Only the host (crown) can start a race', UI.C.gold);
    if (this.count() < 2) return toast('You need at least 2 players for a race', UI.C.gold);
    this.send({ t: 'start' });
  },
  onRace(m) {
    if (!this.room) return; this.room.state = 'race'; this.room.race = { t0: m.t0, laps: m.laps, slots: m.slots };
    const slot = m.slots[this.id]; if (slot === undefined) { this.spectate = true; toast('A race started - you join the next one', UI.C.gold); return; }
    this.spectate = false; Keyboard.close(); G.chatOpen = false; netStartRace(m, slot);
  },
  onFin(m) {
    const r = G.race; if (!r || !r.online) return; const c = r.all.find(x => x.netId === m.id); if (c && !c.rc.fin) { c.rc.fin = true; c.rc.finT = r.t0 + m.e / 1000; r.finished.push(c); if (m.id !== this.id) toast(this.nameOf(m.id) + ' finished  ' + fmtTime(m.e / 1000), UI.C.cyan); }
  },
  onResults(m) {
    if (this.room) this.room.state = 'free'; const r = G.race;
    if (!r || !r.online || !G.veh.rc) { this.raceOver(); return; }
    const rows = m.rows.map(w => ({ name: this.nameOf(w.id), car: w.id === this.id ? G.veh.spec.name : ((this.remotes.get(w.id) || {}).veh || { spec: { name: '' } }).spec.name, t: w.e / 1000, me: w.id === this.id, best: 0, lbl: 'DNF' }));
    const pos = Math.max(1, rows.findIndex(w => w.me) + 1), N = rows.length, payTab = [6000, 4200, 3100, 2300, 1700, 1200, 850, 600], lapsF = 1 + (m.laps - 3) * .25;
    const cash = Math.round(payTab[Math.min(pos - 1, 7)] * lapsF * .8 * (1 + .05 * (Save.level() - 1))), xp = Math.round((N - pos + 1) * 110 + 120);
    Save.d.rec.races++; if (pos === 1) Save.d.rec.wins++; reward(cash, xp); checkChallenges();
    G.results = { kind: 'race', online: true, elim: false, pos, N, cash, xp, rows, best: G.veh.rc.best }; goScene('results'); G.hudHide = true; A.fanfare(); this.raceOver(true);
  },
  /* the race is over for everybody: remote cars lose their race data (the results screen keeps G.race until it is closed) */
  raceOver(keep) {
    if (this.room) this.room.state = 'free'; this.spectate = false; for (const r of this.remotes.values()) r.veh.rc = null;
    if (!keep && G.race && G.race.online) { G.race = null; if (G.mode === 'race') G.mode = 'free'; G.hudHide = false; }
  },
  /* leave a running race but stay in the session */
  quitRace() { this.send({ t: 'rleave' }); this.backToSession(); },
  backToSession() { const v = G.veh, at = v ? { x: v.x, z: v.z, yaw: v.yaw } : null; G.results = null; G.hudHide = false; this.raceOver(); startFree(at); this.applyCfg(); if (G.veh) G.veh.ghostT = 2.5; },

  /* ---------------- chat ---------------- */
  say(text) { text = String(text || '').replace(/[<>]/g, '').trim().slice(0, 80); if (!text || !this.room) return; this.send({ t: 'chat', m: text }); this.log(this.myName(), text, true); },
  teleportTo(id) {
    const r = this.remotes.get(id); if (!r || !r.has || G.mode !== 'free') return toast('Not possible during a race', UI.C.gold);
    const v = G.veh, q = r.veh, a = q.yaw + Math.PI; placeVeh(v, q.x - Math.sin(q.yaw) * 9, q.z - Math.cos(q.yaw) * 9, q.yaw, G.W); G.W.prebuild(G.R, v.x, v.z, 600); snapCamera(); G.flash = .6; G.fade = 1; A.whoosh(); v.ghostT = 3; G.scene = 'play'; G.sceneT = 0;
  },

  /* ---------------- HUD: name tags, chat feed, session chip ---------------- */
  proj(x, y, z) {
    const m = G.R.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < .5) return null; const cx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, cy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
    if (Math.abs(cx) > 1.15 || Math.abs(cy) > 1.15) return null; return [(cx * .5 + .5) * UI.W, (1 - (cy * .5 + .5)) * UI.H];
  },
  hud(W) {
    if (!this.room) return; const c = UI.ctx, v = G.veh, now = performance.now(), race = G.race && G.race.online ? G.race : null;
    for (const r of this.remotes.values()) {
      if (!r.has) continue; const q = r.veh, d = Math.hypot(q.x - v.x, q.z - v.z); if (d > 430) continue;
      const p = this.proj(q.x, q.y + 2.3 + d * .004, q.z); if (!p) continue; const a = d < 250 ? 1 : (430 - d) / 180, sz = clamp(19 - d * .02, 13, 19);
      let label = r.name; if (race && race.rank) { const k = race.rank.indexOf(q); if (k >= 0) label = (k + 1) + '. ' + label; }
      const w = UI.measure(label, sz) + 20; c.save(); c.globalAlpha = a * (r.ghost ? .6 : 1); UI.rr(p[0] - w / 2, p[1] - sz - 6, w, sz + 12, 9); c.fillStyle = 'rgba(8,12,22,.72)'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = race ? UI.C.red2 : UI.C.cyan; c.stroke();
      UI.text(label, p[0], p[1] - 3, { size: sz, align: 'center', shadow: false });
      if (d > 35) UI.text(Math.round(d) + ' m', p[0], p[1] + sz + 6, { size: 12, align: 'center', color: UI.C.dim, shadow: false });
      if (r.say && now - r.sayT < 5000) { const tw = UI.measure(r.say, 17) + 24, by = p[1] - sz - 40; UI.rr(p[0] - tw / 2, by, tw, 30, 12); c.fillStyle = 'rgba(255,255,255,.94)'; c.fill(); UI.text(r.say, p[0], by + 21, { size: 17, align: 'center', color: '#10131c', shadow: false }); }
      c.restore();
    }
    // session chip (under the minimap)
    const label = 'ONLINE  ' + this.room.code + '  •  ' + this.count() + '/' + this.room.max + '  •  ' + Math.round(this.rtt) + ' ms' + (this.host() ? '  •  HOST' : '');
    UI.chip(20, 222, label, { size: 15, color: this.rtt > 220 ? UI.C.gold : '#fff', iconColor: UI.C.cyan, icon: 'users' });
    // chat feed
    let y = 492; for (let i = this.feed.length - 1; i >= 0; i--) {
      const f = this.feed[i], age = (now - f.t) / 1000; if (age > 10) continue; c.save(); c.globalAlpha = clamp((10 - age) / 2, 0, 1);
      const txt = (f.name ? f.name + ':  ' : '') + f.m, w = UI.measure(txt, 16) + 20; UI.rr(16, y - 20, w, 26, 8); c.fillStyle = 'rgba(8,12,22,.6)'; c.fill(); UI.text(txt, 26, y - 1, { size: 16, color: f.mine ? UI.C.gold : f.name ? '#fff' : UI.C.dim, shadow: false }); c.restore(); y -= 30;
    }
    if (race && race.waiting) { UI.text('FINISHED!  waiting for the others…', W / 2, 160, { size: 26, weight: 900, align: 'center', color: UI.C.gold, stroke: 4 }); }
    if (race && race.state === 'countdown' && race.startAt) { const s = Math.max(0, Math.ceil((race.startAt - this.now()) / 1000)); if (s > 5) UI.text('RACE STARTS IN ' + s, W / 2, 130, { size: 32, weight: 900, align: 'center', color: '#fff', stroke: 5, strokeColor: 'rgba(227,18,26,.9)' }); }
  },
  /* quick-chat panel (opened from the HUD) */
  chatPanel(W) {
    if (!G.chatOpen) return; const c = UI.ctx; c.fillStyle = 'rgba(4,7,14,.55)'; c.fillRect(0, 0, W, UI.H);
    const pw = 600, x = W / 2 - pw / 2, y = 150; UI.panel(x, y, pw, 330, { r: 18 }); UI.text('QUICK CHAT', x + 24, y + 42, { size: 22, weight: 900 });
    NET_PHRASES.forEach((t, i) => { if (UI.btn(x + 20 + (i % 2) * 288, y + 62 + Math.floor(i / 2) * 58, 272, 50, t, { size: 20, skew: 6 })) { this.say(t); G.chatOpen = false; } });
    if (UI.btn(x + 20, y + 62 + 4 * 58 + 4, 272, 46, 'TYPE…', { size: 18, skew: 6, color: '#2b3a66' })) { G.chatOpen = false; Keyboard.open({ title: 'Message to everyone', value: '', max: 60, allow: /[ -~]/, cb: v => { if (v) this.say(v); } }); }
    if (UI.btn(x + 308, y + 62 + 4 * 58 + 4, 272, 46, 'CLOSE', { size: 18, skew: 6 }) || Input.hit('Escape')) G.chatOpen = false;
  }
};

/* ---------------- start an online race (called when the server says GO-in-9-seconds) ---------------- */
function netStartRace(m, slot) {
  const W = G.W, road = W.roads.circ; clearMode(); beginPlay('race');
  const v = G.veh, s = raceSlot(road, slot), mk = (c, sl) => { const q = raceSlot(road, sl); c.ai_i = q.i; c.rc = { prev: q.i, laps: 0, lapStart: 0, best: 0, fin: false, finT: 0, prog: q.i }; return q; };
  placeVeh(v, s.x, s.z, s.yaw, W); v.netId = Net.id; mk(v, slot); v.ghostT = 0; const all = [v];
  for (const r of Net.remotes.values()) { const sl = m.slots[r.id]; if (sl === undefined) continue; mk(r.veh, sl); all.push(r.veh); }
  G.race = { kind: 'race', online: true, state: 'countdown', cd: 9, last: 99, laps: m.laps, payLaps: m.laps, t0: 0, all, finished: [], endT: 0, bestLap: 0, elimT: 22, startAt: m.t0, sent: false, waiting: false };
  W.prebuild(G.R, v.x, v.z, 500); snapCamera(); popup('ONLINE RACE  -  ' + m.laps + (m.laps === 1 ? ' LAP' : ' LAPS'), UI.C.cyan, true); Net.sentLook = '';
}

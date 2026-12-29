#!/usr/bin/env node
/* TZ Racing :: server/server.js — online multiplayer relay server
 *
 * - ZERO dependencies: only Node's built-in `http` + `crypto` (Node 18 or newer). The WebSocket protocol (RFC 6455) is implemented below.
 * - Cars are simulated on each player's phone; this server only keeps the sessions (rooms), relays car states to the other
 *   players at ~15 Hz, runs the race clock, collects finish times and ranks the results.
 * - Run:   node server.js            (PORT env var, default 8080)
 *
 * Wire protocol: JSON text frames  { t: <type>, ... }   (see handle() below). PROTO must match src/net/net.js.
 */
'use strict';
const http = require('http');
const crypto = require('crypto');

const PROTO = 1;
const MAXP = 8;                           // players per session
const TICK_MS = 66;                       // snapshot broadcast  (~15 Hz)
const RACE_LEAD = 9000;                   // ms between "host pressed start" and GO
const FIN_GRACE = 35000;                  // ms the others get after the first car finished
const RACE_MAX = 20 * 60 * 1000;
const MAX_MSG = 2048;                     // bytes per client message
const MAX_CONN = +process.env.MAX_CONN || 3000;
const MAX_PER_IP = +process.env.MAX_PER_IP || 24;
const MAX_ROOMS = 400;
const WX = ['sunset', 'day', 'night', 'rain'];
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';     // no 0/O/1/I

const log = (...a) => { if (process.env.QUIET !== '1') console.log(new Date().toISOString().slice(11, 19), ...a); };
const clean = (s, max, strict) => { s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, ''); if (strict) s = s.replace(/[^A-Za-z0-9 _.\-]/g, ''); return s.replace(/\s+/g, ' ').trim().slice(0, max); };
const num = (v, lo, hi, d) => { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const rnd = n => { let s = ''; for (let i = 0; i < n; i++) s += CODE_CH[crypto.randomInt(CODE_CH.length)]; return s; };

/* ====================================================================  WebSocket connection  ==================================================================== */
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
class Conn {
  constructor(sock, ip, onMsg, onClose) {
    this.sock = sock; this.ip = ip; this.onMsg = onMsg; this.onClose = onClose; this.buf = Buffer.alloc(0); this.frag = null; this.fragLen = 0; this.closed = false; this.lastRx = Date.now();
    sock.on('data', d => { try { this.feed(d); } catch (e) { this.kill(1011); } });
    sock.on('close', () => this.gone()); sock.on('error', () => this.gone()); sock.on('end', () => this.gone());
  }
  feed(chunk) {
    if (this.closed) return; this.lastRx = Date.now();
    this.buf = this.buf.length ? Buffer.concat([this.buf, chunk]) : chunk;
    if (this.buf.length > MAX_MSG * 64) return this.kill(1009);
    while (!this.closed && this.parse()) { /* keep parsing */ }
  }
  parse() {
    const b = this.buf; if (b.length < 2) return false;
    const fin = !!(b[0] & 0x80), op = b[0] & 0x0f, masked = !!(b[1] & 0x80); let len = b[1] & 0x7f, off = 2;
    if (b[0] & 0x70) { this.kill(1002); return false; }                                   // RSV bits must be 0 (no extensions negotiated)
    if (len === 126) { if (b.length < 4) return false; len = b.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (b.length < 10) return false; if (b.readUInt32BE(2) !== 0) { this.kill(1009); return false; } len = b.readUInt32BE(6); off = 10; }
    if (!masked) { this.kill(1002); return false; }                                        // client → server frames are always masked
    if (len > MAX_MSG) { this.kill(1009); return false; }
    if (op >= 8 && (!fin || len > 125)) { this.kill(1002); return false; }
    if (b.length < off + 4 + len) return false;
    const mk = b.subarray(off, off + 4), p = Buffer.allocUnsafe(len);
    for (let i = 0, o = off + 4; i < len; i++, o++) p[i] = b[o] ^ mk[i & 3];
    this.buf = b.subarray(off + 4 + len);
    if (op === 0x8) { this.send_(0x8, p.length >= 2 ? p.subarray(0, 2) : Buffer.alloc(0)); this.finish(); return false; }
    if (op === 0x9) { this.send_(0xA, p); return true; }
    if (op === 0xA) return true;
    if (op === 0x1 || op === 0x0) {
      if (op === 0x1) { if (this.frag) { this.kill(1002); return false; } this.frag = []; this.fragLen = 0; }
      else if (!this.frag) { this.kill(1002); return false; }
      this.frag.push(p); this.fragLen += p.length; if (this.fragLen > MAX_MSG) { this.kill(1009); return false; }
      if (fin) { const s = Buffer.concat(this.frag).toString('utf8'); this.frag = null; this.fragLen = 0; this.onMsg(s); }
      return true;
    }
    if (op === 0x2) { this.kill(1003); return false; }                                     // binary frames are not used
    this.kill(1002); return false;
  }
  send_(op, payload) {
    if (this.closed && op !== 0x8) return false; const n = payload.length; let h;
    if (n < 126) { h = Buffer.allocUnsafe(2); h[1] = n; } else if (n < 65536) { h = Buffer.allocUnsafe(4); h[1] = 126; h.writeUInt16BE(n, 2); } else { h = Buffer.allocUnsafe(10); h[1] = 127; h.writeUInt32BE(0, 2); h.writeUInt32BE(n, 6); }
    h[0] = 0x80 | op; try { this.sock.write(Buffer.concat([h, payload])); return true; } catch (e) { return false; }
  }
  send(str, droppable) { if (this.closed) return false; if (this.sock.writableLength > (droppable ? 48 * 1024 : 512 * 1024)) { if (!droppable) this.kill(1013); return false; } return this.send_(0x1, Buffer.from(str, 'utf8')); }
  ping() { this.send_(0x9, Buffer.alloc(0)); }
  kill(code) { if (this.closed) return; const b = Buffer.alloc(2); b.writeUInt16BE(code || 1000); this.send_(0x8, b); this.finish(); }
  finish() { if (this.closed) return; this.gone(); try { this.sock.end(); } catch (e) {} setTimeout(() => { try { this.sock.destroy(); } catch (e) {} }, 1500).unref(); }
  gone() { if (this.closed) return; this.closed = true; try { this.onClose(); } catch (e) { log('onClose error', e.message); } }
}

/* ====================================================================  game server  ==================================================================== */
function start(port, host, opts) {
  opts = opts || {}; const RACE_LEAD_ = opts.raceLead !== undefined ? opts.raceLead : RACE_LEAD, MIN_FIN = opts.minFin !== undefined ? opts.minFin : 15000, GRACE = opts.finGrace || FIN_GRACE, PER_IP = opts.maxPerIp || MAX_PER_IP;
  const players = new Map(), rooms = new Map(), ipCount = new Map(); let nextId = 1; const t0 = Date.now();
  const stats = () => ({ name: 'TZ Racing server', proto: PROTO, online: players.size, rooms: rooms.size, uptime: Math.round((Date.now() - t0) / 1000) });

  const server = http.createServer((req, res) => {
    const u = (req.url || '/').split('?')[0];
    res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Cache-Control', 'no-store');
    if (u === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
    res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(stats()));
  });

  const sendTo = (p, o, droppable) => { if (p.conn) p.conn.send(typeof o === 'string' ? o : JSON.stringify(o), droppable); };
  const toRoom = (room, o, except) => { const s = JSON.stringify(o); for (const q of room.players.values()) if (q !== except) sendTo(q, s); };
  const pub = p => ({ id: p.id, name: p.name, car: p.car, paint: p.paint, rim: p.rim });
  const roomInfo = room => ({ code: room.code, pub: room.pub, host: room.host, state: room.state, cfg: room.cfg, max: MAXP, race: room.race ? { t0: room.race.t0, laps: room.race.laps, slots: room.race.slots } : null, now: Date.now() });

  /* ------------ rooms ------------ */
  function newRoom(isPub) {
    if (rooms.size >= MAX_ROOMS) return null; let code; do code = rnd(4); while (rooms.has(code));
    const room = { code, pub: !!isPub, host: 0, players: new Map(), state: 'free', cfg: { laps: 3, wx: 'sunset', col: true }, race: null, made: Date.now() }; rooms.set(code, room); return room;
  }
  function joinRoom(p, room) {
    if (p.room) leaveRoom(p);
    if (room.players.size >= MAXP) return sendTo(p, { t: 'err', code: 'full', msg: 'Session is full' });
    room.players.set(p.id, p); p.room = room; p.st = null; p.stT = 0; p.dirty = false; if (!room.host || !room.players.has(room.host)) room.host = p.id;
    const list = []; for (const q of room.players.values()) { const o = pub(q); if (q.st && q !== p) o.st = q.st; list.push(o); }
    sendTo(p, Object.assign({ t: 'joined', you: p.id, players: list }, { room: roomInfo(room) }));
    toRoom(room, { t: 'pj', p: pub(p) }, p); log('join', room.code, p.name, room.players.size + '/' + MAXP);
  }
  function leaveRoom(p) {
    const room = p.room; if (!room) return; p.room = null; room.players.delete(p.id);
    if (!room.players.size) { rooms.delete(room.code); return; }
    if (room.host === p.id) room.host = room.players.keys().next().value;
    toRoom(room, { t: 'pl', id: p.id, host: room.host });
    if (room.race) { room.race.ids.delete(p.id); checkRace(room); }
  }

  /* ------------ races ------------ */
  function startRace(room) {
    const ids = [...room.players.keys()], slots = {}; ids.forEach((id, i) => { slots[id] = i; }); const now = Date.now();
    room.state = 'race'; room.race = { t0: now + RACE_LEAD_, laps: room.cfg.laps, ids: new Set(ids), slots, fin: new Map(), firstFin: 0, created: now };
    toRoom(room, { t: 'race', t0: room.race.t0, now, laps: room.race.laps, slots }); log('race', room.code, ids.length + ' players');
  }
  function endRace(room, why) {
    const r = room.race; if (!r) return; room.race = null; room.state = 'free'; const rows = [];
    const fin = [...r.fin.entries()].sort((a, b) => a[1] - b[1]); fin.forEach(([id, e], i) => rows.push({ id, pos: i + 1, e }));
    const dnf = [...r.ids].filter(id => !r.fin.has(id)).map(id => ({ id, rp: (room.players.get(id) && room.players.get(id).st && room.players.get(id).st[12]) || 0 })).sort((a, b) => b.rp - a.rp);
    dnf.forEach(d => rows.push({ id: d.id, pos: rows.length + 1, e: 0 }));
    toRoom(room, why === 'abort' ? { t: 'free' } : { t: 'results', laps: r.laps, rows });
  }
  function checkRace(room) {
    const r = room.race; if (!r) return;
    if (r.ids.size === 0) return endRace(room, 'abort');
    let all = true; for (const id of r.ids) if (!r.fin.has(id)) all = false; if (all) endRace(room, 'done');
  }

  /* ------------ message handling ------------ */
  function handle(p, raw) {
    const now = Date.now(); p.tok = Math.min(90, (p.tok === undefined ? 90 : p.tok) + (now - (p.tokT || now)) * .05); p.tokT = now;      // 50 messages/s sustained, bursts of 90
    if (--p.tok < 0) { if (++p.strikes > 60) p.conn.kill(1008); return; }
    let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m.t !== 'string') return;
    const t = m.t;
    if (t === 'ping') return sendTo(p, { t: 'pong', c: m.c, s: now, on: players.size });
    if (t === 'hello') {
      if (p.ready) return; if (+m.v !== PROTO) { sendTo(p, { t: 'err', code: 'ver', msg: 'Update the game: server protocol ' + PROTO }); return p.conn.kill(1008); }
      p.name = clean(m.name, 14, true) || 'Racer' + (1000 + p.id % 9000); p.car = /^[a-z0-9_]{1,24}$/.test(m.car || '') ? m.car : 'nova'; p.paint = num(m.paint, 0, 31, 0) | 0; p.rim = num(m.rim, 0, 15, 0) | 0; p.ready = true;
      return sendTo(p, { t: 'welcome', id: p.id, now, on: players.size, proto: PROTO });
    }
    if (!p.ready) return;
    const room = p.room;
    switch (t) {
      case 's': {                                                              // car state   d = [x,y,z,yaw,vx,vz,vy,pitch,roll,steer,flags,vF,prog]
        if (!room || !Array.isArray(m.d) || m.d.length !== 13) return; const d = m.d; for (let i = 0; i < 13; i++) if (typeof d[i] !== 'number' || !Number.isFinite(d[i])) return;
        if (Math.abs(d[0]) > 3500 || Math.abs(d[2]) > 3500 || d[1] < -100 || d[1] > 1500) return;
        p.st = d; p.stT = now; p.dirty = true; return;
      }
      case 'quick': {
        let best = null, bs = -1; for (const r of rooms.values()) { if (!r.pub || r.players.size >= MAXP) continue; const sc = (r.state === 'free' ? 100 : 0) + r.players.size; if (sc > bs) { bs = sc; best = r; } }
        if (!best) best = newRoom(true); if (!best) return sendTo(p, { t: 'err', code: 'busy', msg: 'Server is busy, try again soon' }); return joinRoom(p, best);
      }
      case 'create': { const r = newRoom(!!m.pub); if (!r) return sendTo(p, { t: 'err', code: 'busy', msg: 'Server is busy, try again soon' }); return joinRoom(p, r); }
      case 'join': { const code = clean(m.code, 4).toUpperCase(), r = rooms.get(code); if (!r) return sendTo(p, { t: 'err', code: 'nf', msg: 'No session with code ' + (code || '?') }); return joinRoom(p, r); }
      case 'leave': return leaveRoom(p);
      case 'chat': { if (!room) return; if (now - (p.chatT || 0) < 700) return; p.chatT = now; const s = clean(m.m, 80); if (s) toRoom(room, { t: 'chat', id: p.id, m: s }, p); return; }
      case 'look': { p.car = /^[a-z0-9_]{1,24}$/.test(m.car || '') ? m.car : p.car; p.paint = num(m.paint, 0, 31, p.paint) | 0; p.rim = num(m.rim, 0, 15, p.rim) | 0; if (room) toRoom(room, { t: 'look', id: p.id, car: p.car, paint: p.paint, rim: p.rim }, p); return; }
      case 'name': { const n = clean(m.name, 14, true); if (n) { p.name = n; if (room) toRoom(room, { t: 'name', id: p.id, name: n }, p); } return; }
      case 'cfg': {
        if (!room || room.host !== p.id || room.state !== 'free') return; const c = room.cfg;
        if (m.laps !== undefined) c.laps = num(m.laps, 1, 5, c.laps) | 0; if (WX.includes(m.wx)) c.wx = m.wx; if (m.col !== undefined) c.col = !!m.col;
        return toRoom(room, { t: 'cfg', laps: c.laps, wx: c.wx, col: c.col });
      }
      case 'start': {
        if (!room || room.host !== p.id) return sendTo(p, { t: 'err', code: 'host', msg: 'Only the host can start a race' });
        if (room.state !== 'free') return; if (room.players.size < 2) return sendTo(p, { t: 'err', code: 'few', msg: 'You need at least 2 players for a race' });
        return startRace(room);
      }
      case 'fin': {
        const r = room && room.race; if (!r || !r.ids.has(p.id) || r.fin.has(p.id)) return; const srv = now - r.t0; if (srv < MIN_FIN) return;
        const lo = Math.max(0, srv - 4000), hi = srv + 500, e = Math.round(Math.min(hi, Math.max(lo, num(m.e, 0, RACE_MAX, srv)))); r.fin.set(p.id, e); if (!r.firstFin) r.firstFin = now;
        toRoom(room, { t: 'fin', id: p.id, e }); return checkRace(room);
      }
      case 'rleave': { const r = room && room.race; if (r && r.ids.delete(p.id)) { toRoom(room, { t: 'rout', id: p.id }); checkRace(room); } return; }
    }
  }

  /* ------------ upgrade → players ------------ */
  server.on('upgrade', (req, sock) => {
    const key = req.headers['sec-websocket-key'], up = String(req.headers.upgrade || '').toLowerCase();
    const ip = String(req.headers['x-forwarded-for'] || sock.remoteAddress || '?').split(',')[0].trim();
    const refuse = (code, msg) => { try { sock.write('HTTP/1.1 ' + code + ' ' + msg + '\r\nConnection: close\r\n\r\n'); } catch (e) {} sock.destroy(); };
    if (up !== 'websocket' || !key || req.headers['sec-websocket-version'] !== '13') return refuse(400, 'Bad Request');
    if (players.size >= MAX_CONN || (ipCount.get(ip) || 0) >= PER_IP) return refuse(503, 'Busy');
    sock.setNoDelay(true); sock.setKeepAlive(true, 30000);
    sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + GUID).digest('base64') + '\r\n\r\n');
    ipCount.set(ip, (ipCount.get(ip) || 0) + 1);
    const p = { id: nextId++, name: '', car: 'nova', paint: 0, rim: 0, room: null, ready: false, strikes: 0, st: null, stT: 0, dirty: false, conn: null, ip };
    p.conn = new Conn(sock, ip, raw => { try { handle(p, raw); } catch (e) { log('handler error', e.stack); } }, () => {
      leaveRoom(p); players.delete(p.id); const n = (ipCount.get(ip) || 1) - 1; if (n > 0) ipCount.set(ip, n); else ipCount.delete(ip);
    });
    players.set(p.id, p);
    setTimeout(() => { if (!p.ready) p.conn.kill(1008); }, 10000).unref();       // must say hello within 10 s
  });

  /* ------------ 15 Hz snapshot loop + housekeeping ------------ */
  const tick = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.players.size > 1) {
        const parts = [];                                                          // [id, serverTime, ...state] per player whose state changed
        for (const q of room.players.values()) if (q.dirty) { parts.push([q, '[' + q.id + ',' + q.stT + ',' + q.st.join(',') + ']']); }
        if (parts.length) for (const q of room.players.values()) { const mine = parts.filter(x => x[0] !== q).map(x => x[1]); if (mine.length) sendTo(q, '{"t":"snap","n":' + now + ',"p":[' + mine.join(',') + ']}', true); }
      }
      for (const q of room.players.values()) q.dirty = false;
      const r = room.race;
      if (r) { if (r.firstFin && now - r.firstFin > GRACE) endRace(room, 'done'); else if (now - r.created > RACE_MAX) endRace(room, 'abort'); }
    }
  }, TICK_MS);
  const beat = setInterval(() => { const now = Date.now(); for (const p of players.values()) { if (now - p.conn.lastRx > 45000) p.conn.kill(1001); else p.conn.ping(); } }, 15000);
  server.on('close', () => { clearInterval(tick); clearInterval(beat); });

  return new Promise(resolve => {
    server.listen(port, host || '0.0.0.0', () => {
      const addr = server.address(); log('TZ Racing server listening on ' + (host || '0.0.0.0') + ':' + addr.port + '  (protocol ' + PROTO + ')');
      resolve({ server, port: addr.port, stats, players, rooms, close() { for (const p of players.values()) { try { p.conn.kill(1001); } catch (e) {} } return new Promise(r => { server.close(() => r()); setTimeout(r, 300).unref(); }); } });
    });
  });
}

module.exports = { start, PROTO };
if (require.main === module) {
  process.on('uncaughtException', e => log('uncaught', e && e.stack));
  process.on('unhandledRejection', e => log('unhandled', (e && e.stack) || e));
  process.on('SIGTERM', () => { log('SIGTERM'); process.exit(0); });
  start(+process.env.PORT || 8080, process.env.HOST || '0.0.0.0').then(s => setInterval(() => log('stats', JSON.stringify(s.stats())), 600e3).unref());
}

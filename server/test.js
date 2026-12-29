#!/usr/bin/env node
/* TZ Racing :: server/test.js — end-to-end test of the multiplayer server (no dependencies).   usage: node test.js */
'use strict';
const net = require('net'), crypto = require('crypto');
process.env.QUIET = '1';
const { start, PROTO } = require('./server.js');

let pass = 0, fail = 0; const failed = [];
const ok = (c, name, extra) => { if (c) pass++; else { fail++; failed.push(name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

class Bot {
  constructor(port, name, o) { o = o || {}; this.name = name; this.msgs = []; this.waiters = []; this.closed = false; this.ws = new WebSocket('ws://127.0.0.1:' + port + '/ws'); this.proto = o.proto || PROTO;
    this.opened = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = () => rej(new Error('ws error')); });
    this.ws.onmessage = e => { const m = JSON.parse(e.data); this.msgs.push(m); for (const w of this.waiters.slice()) if (w.test(m)) { this.waiters.splice(this.waiters.indexOf(w), 1); w.res(m); } };
    this.ws.onclose = e => { this.closed = true; this.closeCode = e.code; for (const w of this.waiters) w.res(null); }; }
  async hello(car) { await this.opened; this.send({ t: 'hello', v: this.proto, name: this.name, car: car || 'nova', paint: 2, rim: 1 }); const w = await this.wait(m => m.t === 'welcome' || m.t === 'err'); if (w && w.t === 'welcome') this.id = w.id; return w; }
  send(o) { this.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); }
  wait(test, ms) { const hit = this.msgs.find(test); if (hit) { this.msgs.splice(this.msgs.indexOf(hit), 1); return Promise.resolve(hit); }
    return new Promise(res => { const w = { test, res: m => { clearTimeout(tm); if (m) { const i = this.msgs.indexOf(m); if (i >= 0) this.msgs.splice(i, 1); } res(m); } }; const tm = setTimeout(() => { const i = this.waiters.indexOf(w); if (i >= 0) this.waiters.splice(i, 1); res(null); }, ms || 1500); this.waiters.push(w); }); }
  type(t, ms) { return this.wait(m => m.t === t, ms); }
  has(t) { return this.msgs.some(m => m.t === t); }
  close() { try { this.ws.close(); } catch (e) {} }
}
const state = (x, z, extra) => ({ t: 's', d: [x, 10, z, 1.5, 3, 4, 0, 0, 0, 0, 0, 20, extra || 0] });

/* ---------- raw RFC 6455 client for low-level frame tests ---------- */
function rawClient(port) {
  return new Promise((resolve, reject) => {
    const s = net.connect(port, '127.0.0.1'); const key = crypto.randomBytes(16).toString('base64'); let head = '', up = false, buf = Buffer.alloc(0); const frames = []; const o = { s, frames, closed: false };
    s.on('connect', () => s.write('GET /ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ' + key + '\r\nSec-WebSocket-Version: 13\r\n\r\n'));
    s.on('data', d => { if (!up) { head += d.toString('latin1'); const i = head.indexOf('\r\n\r\n'); if (i < 0) return; up = true; o.head = head.slice(0, i); const exp = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64'); o.acceptOK = o.head.includes('Sec-WebSocket-Accept: ' + exp); buf = Buffer.from(head.slice(i + 4), 'latin1'); resolve(o); }
      else buf = Buffer.concat([buf, d]);
      while (buf.length >= 2) { let len = buf[1] & 127, off = 2; if (len === 126) { len = buf.readUInt16BE(2); off = 4; } if (buf.length < off + len) break; frames.push({ op: buf[0] & 15, fin: !!(buf[0] & 128), data: buf.subarray(off, off + len) }); buf = buf.subarray(off + len); } });
    s.on('close', () => { o.closed = true; }); s.on('error', reject);
  });
}
function frame(op, payload, o) { o = o || {}; const p = Buffer.isBuffer(payload) ? payload : Buffer.from(payload); const mask = crypto.randomBytes(4), n = p.length; let h;
  if (n < 126) h = Buffer.from([(o.fin === false ? 0 : 128) | op, (o.nomask ? 0 : 128) | n]); else if (n < 65536) { h = Buffer.alloc(4); h[0] = (o.fin === false ? 0 : 128) | op; h[1] = (o.nomask ? 0 : 128) | 126; h.writeUInt16BE(n, 2); } else { h = Buffer.alloc(10); h[0] = 128 | op; h[1] = 128 | 127; h.writeUInt32BE(n, 6); }
  const body = Buffer.from(p); if (!o.nomask) for (let i = 0; i < n; i++) body[i] ^= mask[i & 3]; return Buffer.concat([h, o.nomask ? Buffer.alloc(0) : mask, body]); }

(async () => {
  const srv = await start(0, '127.0.0.1', { raceLead: 300, minFin: 0, finGrace: 1200, maxPerIp: 40 }), port = srv.port;

  /* ===== 1. HTTP + handshake ===== */
  { const r = await fetch('http://127.0.0.1:' + port + '/health'); ok((await r.text()) === 'ok', 'health endpoint');
    const j = await (await fetch('http://127.0.0.1:' + port + '/')).json(); ok(j.proto === PROTO && j.online === 0, 'status json', j); }

  /* ===== 2. low-level framing ===== */
  { const c = await rawClient(port); ok(c.acceptOK, 'handshake Sec-WebSocket-Accept is correct');
    c.s.write(frame(9, 'hi')); await sleep(80); ok(c.frames.some(f => f.op === 10 && f.data.toString() === 'hi'), 'ping answered with pong');
    const hello = JSON.stringify({ t: 'hello', v: PROTO, name: 'Frag', car: 'nova' }); const h1 = hello.slice(0, 20), h2 = hello.slice(20);                   // fragmented text message
    c.s.write(frame(1, h1, { fin: false })); c.s.write(frame(0, h2)); await sleep(100); ok(c.frames.some(f => f.op === 1 && JSON.parse(f.data.toString()).t === 'welcome'), 'fragmented message is reassembled');
    const long = JSON.stringify({ t: 'hello', v: PROTO, name: 'X', pad: 'a'.repeat(300) });                                                                 // 16-bit extended length
    c.s.write(frame(1, long)); await sleep(80); ok(!c.closed, 'extended 16-bit length frame accepted');
    c.s.write(frame(1, '{"t":"ping","c":7}')); await sleep(80); ok(c.frames.some(f => f.op === 1 && /"pong"/.test(f.data.toString())), 'app-level ping/pong over raw socket');
    c.s.write(frame(1, 'x'.repeat(5000))); await sleep(150); ok(c.closed, 'oversized message closes the connection'); }
  { const c = await rawClient(port); c.s.write(frame(1, '{"t":"ping"}', { nomask: true })); await sleep(150); ok(c.closed, 'unmasked client frame closes the connection'); }
  { const c = await rawClient(port); c.s.write(frame(2, Buffer.from([1, 2, 3]))); await sleep(150); ok(c.closed, 'binary frame rejected'); }
  { const c = await rawClient(port); c.s.write(frame(8, Buffer.from([3, 232]))); await sleep(150); ok(c.frames.some(f => f.op === 8) && c.closed, 'close handshake answered'); }
  { const sock = net.connect(port, '127.0.0.1'); let got = ''; sock.on('data', d => got += d); sock.write('GET /ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n'); await sleep(150); ok(/400/.test(got), 'handshake without key is refused'); sock.destroy(); }
  { const c = await rawClient(port); await sleep(100); c.s.write(frame(1, '{not json')); c.s.write(frame(1, '[]')); c.s.write(frame(1, '{"t":5}')); await sleep(100); ok(!c.closed, 'garbage JSON does not kill the connection'); c.s.destroy(); }

  /* ===== 3. hello / protocol ===== */
  { const b = new Bot(port, 'OldClient', { proto: 999 }); const w = await b.hello(); ok(w && w.t === 'err' && w.code === 'ver', 'wrong protocol version is rejected'); await sleep(100); ok(b.closed, 'wrong version connection closed'); }
  { const b = new Bot(port, '<b>Bad</b>  Name!!'); await b.hello(); b.send({ t: 'quick' }); const j = await b.type('joined'); ok(j && j.players[0].name === 'bBadb Name', 'name is sanitised', j && j.players[0].name); b.close(); await sleep(60); }
  { const b = new Bot(port, 'NoHello'); await b.opened; b.send({ t: 'quick' }); await sleep(120); ok(!b.has('joined'), 'commands before hello are ignored'); b.close(); await sleep(60); }

  /* ===== 4. quick match, state relay, chat ===== */
  const A = new Bot(port, 'Alice'), B = new Bot(port, 'Bob'); await A.hello('viper'); await B.hello('kaze');
  A.send({ t: 'quick' }); const ja = await A.type('joined'); ok(ja && ja.you === A.id && ja.room.code.length === 4 && ja.room.host === A.id && ja.players.length === 1, 'first player creates a public room', ja && ja.room);
  B.send({ t: 'quick' }); const jb = await B.type('joined'); ok(jb && jb.room.code === ja.room.code && jb.players.length === 2, 'quick match fills the same room');
  const pj = await A.type('pj'); ok(pj && pj.p.id === B.id && pj.p.car === 'kaze', 'host is told about the new player');
  A.send(state(100, 200)); await sleep(160); const sb = await B.type('snap'); ok(sb && sb.p.length === 1 && sb.p[0][0] === A.id && sb.p[0][2] === 100 && sb.p[0][4] === 200 && sb.p[0][1] > 0, 'state is relayed in a snapshot', sb);
  ok(!A.has('snap'), 'a player never receives its own state');
  await sleep(200); B.msgs.length = 0; await sleep(200); ok(!B.has('snap'), 'idle players produce no snapshot traffic');
  A.send({ t: 's', d: [NaN, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }); A.send({ t: 's', d: [1e9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }); A.send({ t: 's', d: [1, 2, 3] }); A.send({ t: 's', d: ['a', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }); await sleep(160); ok(!B.has('snap'), 'invalid / out-of-world states are dropped');
  A.send({ t: 'chat', m: '  Hello <b>world</b>  ' }); const ch = await B.type('chat'); ok(ch && ch.id === A.id && ch.m === 'Hello bworld/b', 'chat is relayed and sanitised', ch);
  A.send({ t: 'chat', m: 'spam1' }); A.send({ t: 'chat', m: 'spam2' }); await sleep(150); const sp = B.msgs.filter(m => m.t === 'chat'); ok(sp.length <= 1, 'chat is rate limited', sp.length); B.msgs.length = 0;
  A.send({ t: 'look', car: 'zenith', paint: 5, rim: 2 }); const lk = await B.type('look'); ok(lk && lk.car === 'zenith' && lk.paint === 5, 'car look changes are relayed');
  B.send({ t: 'cfg', laps: 5 }); await sleep(100); ok(!A.has('cfg'), 'only the host can change the session settings');
  A.send({ t: 'cfg', laps: 9, wx: 'rain', col: false }); const cf = await B.type('cfg'); ok(cf && cf.laps === 5 && cf.wx === 'rain' && cf.col === false, 'host settings are clamped and broadcast', cf);

  /* ===== 5. private rooms ===== */
  const C = new Bot(port, 'Cara'), D = new Bot(port, 'Dan'), E = new Bot(port, 'Eve'); await C.hello(); await D.hello(); await E.hello();
  C.send({ t: 'create' }); const jc = await C.type('joined'); ok(jc && !jc.room.pub, 'create makes a private room');
  D.send({ t: 'quick' }); const jd = await D.type('joined'); ok(jd && jd.room.code === ja.room.code, 'quick match never lands in a private room', jd && jd.room.code);
  E.send({ t: 'join', code: jc.room.code.toLowerCase() }); const je = await E.type('joined'); ok(je && je.room.code === jc.room.code && je.players.length === 2, 'join by code (case-insensitive)');
  E.send({ t: 'join', code: 'ZZZZ' }); const er = await E.type('err'); ok(er && er.code === 'nf', 'unknown room code gives an error');
  for (const b of [C, D, E]) b.close(); await sleep(150);

  /* ===== 6. capacity + host transfer ===== */
  { const bots = []; for (let i = 0; i < 10; i++) { const b = new Bot(port, 'P' + i); await b.hello(); bots.push(b); }
    const codes = []; for (const b of bots) { b.send({ t: 'quick' }); const j = await b.type('joined'); codes.push(j ? j.room.code : null); }
    const counts = {}; codes.forEach(c => counts[c] = (counts[c] || 0) + 1); ok(Math.max(...Object.values(counts)) <= 8 && codes.every(Boolean), 'a session never holds more than 8 players', counts);
    const full = Object.keys(counts).find(k => counts[k] === 8); if (full) { const x = new Bot(port, 'Late'); await x.hello(); x.send({ t: 'join', code: full }); const e2 = await x.type('err'); ok(e2 && e2.code === 'full', 'joining a full session by code is refused'); x.close(); }
    bots.forEach(b => b.close()); await sleep(200); }
  ok(srv.rooms.size <= 1, 'rooms are removed when empty', srv.rooms.size);
  { const h = new Bot(port, 'Host'), g = new Bot(port, 'Guest'); await h.hello(); await g.hello(); h.send({ t: 'create' }); const j1 = await h.type('joined'); g.send({ t: 'join', code: j1.room.code }); await g.type('joined'); h.close(); const pl = await g.type('pl'); ok(pl && pl.host === g.id, 'host leaves → another player becomes host', pl); g.close(); await sleep(80); }

  /* ===== 7. races ===== */
  { const h = new Bot(port, 'RHost'), g1 = new Bot(port, 'R1'), g2 = new Bot(port, 'R2'); for (const b of [h, g1, g2]) await b.hello();
    h.send({ t: 'create' }); const j = await h.type('joined'); h.send({ t: 'start' }); const few = await h.type('err'); ok(few && few.code === 'few', 'race needs at least 2 players');
    g1.send({ t: 'join', code: j.room.code }); await g1.type('joined'); g2.send({ t: 'join', code: j.room.code }); await g2.type('joined');
    g1.send({ t: 'start' }); const nh = await g1.type('err'); ok(nh && nh.code === 'host', 'only the host can start a race');
    h.send({ t: 'cfg', laps: 2 }); await h.type('cfg'); h.send({ t: 'start' }); const r1 = await g1.type('race'), r2 = await g2.type('race'), r0 = await h.type('race');
    ok(r1 && r1.laps === 2 && Object.keys(r1.slots).length === 3 && new Set(Object.values(r1.slots)).size === 3 && r1.t0 > r1.now, 'race start: everyone gets a unique grid slot and the same GO time', r1);
    ok(r0.t0 === r1.t0 && r1.t0 === r2.t0, 'all players get the same GO time');
    h.send({ t: 'start' }); await sleep(80); ok(!g1.msgs.some(m => m.t === 'race'), 'cannot start a second race while one is running');
    await sleep(350); g2.send({ t: 'fin', e: 99999999 }); const f2 = await h.type('fin'); ok(f2 && f2.id === g2.id && f2.e < 5000, 'finish time is clamped to what the server clock allows', f2);
    g2.send({ t: 'fin', e: 1 }); await sleep(80); ok(!h.msgs.some(m => m.t === 'fin'), 'a player cannot finish twice');
    await sleep(100); g1.send({ t: 'fin', e: 500 }); await h.type('fin');
    // h never finishes → results after the grace time, h is DNF and last
    const res = await h.type('results', 3000); ok(res && res.rows.length === 3 && res.rows[0].id === g1.id && res.rows[1].id === g2.id && res.rows[2].id === h.id && res.rows[2].e === 0 && res.rows.every((r, i) => r.pos === i + 1), 'results: finishers by time, then DNF', res);
    const late = new Bot(port, 'Late'); await late.hello(); late.send({ t: 'join', code: j.room.code }); const jl = await late.type('joined'); ok(jl && jl.room.state === 'free', 'room is back to free roam after the results', jl && jl.room.state);
    [h, g1, g2, late].forEach(b => b.close()); await sleep(100); }
  { // leaving mid-race ends it when everybody left is done; late joiners are not racers
    const h = new Bot(port, 'LHost'), g = new Bot(port, 'LGuest'); await h.hello(); await g.hello(); h.send({ t: 'create' }); const j = await h.type('joined'); g.send({ t: 'join', code: j.room.code }); await g.type('joined');
    h.send({ t: 'start' }); const rc = await g.type('race'); await sleep(350);
    const l = new Bot(port, 'LateJoiner'); await l.hello(); l.send({ t: 'join', code: j.room.code }); const jl = await l.type('joined'); ok(jl && jl.room.state === 'race' && jl.room.race && jl.room.race.slots[l.id] === undefined, 'a player joining mid-race is not on the grid', jl && jl.room.race);
    h.send({ t: 'fin', e: 400 }); await h.type('fin'); g.send({ t: 'rleave' }); const out = await h.type('rout'); const res = await h.type('results', 2000); ok(out && res && res.rows[0].id === h.id, 'a racer who quits is removed and the race ends for the others', res);
    [h, g, l].forEach(b => b.close()); await sleep(100); }
  { // everybody leaves mid-race → room closes cleanly
    const h = new Bot(port, 'Q1'), g = new Bot(port, 'Q2'); await h.hello(); await g.hello(); h.send({ t: 'create' }); const j = await h.type('joined'); g.send({ t: 'join', code: j.room.code }); await g.type('joined'); h.send({ t: 'start' }); await g.type('race'); h.close(); g.close(); await sleep(200); ok(!srv.rooms.has(j.room.code), 'room closes when all players leave mid-race'); }

  /* ===== 8. limits + cleanup ===== */
  { const b = new Bot(port, 'Flood'); await b.hello(); b.send({ t: 'create' }); await b.type('joined'); for (let i = 0; i < 400; i++) b.send(state(i, 5)); await sleep(300); ok(b.closed && (b.closeCode === 1008 || b.closeCode === 1006), 'message flood gets the connection dropped', b.closeCode); const probe = new Bot(port, 'Probe'); ok(!!(await probe.hello()), 'server still accepts players after a flood'); probe.close(); b.close(); await sleep(100); }
  { const s2 = await start(0, '127.0.0.1', { maxPerIp: 2 }); const bs = [new Bot(s2.port, 'a'), new Bot(s2.port, 'b'), new Bot(s2.port, 'c')]; const res = await Promise.all(bs.map(b => b.opened.then(() => 'open', () => 'refused'))); ok(res.filter(r => r === 'refused').length === 1, 'per-IP connection limit', res); bs.forEach(b => b.close()); await s2.close(); }
  { const x = new Bot(port, 'Ping'); await x.hello(); x.send({ t: 'ping', c: 123 }); const pg = await x.type('pong'); ok(pg && pg.c === 123 && Math.abs(pg.s - Date.now()) < 2000, 'ping → pong with server time', pg); x.close(); }
  [A, B].forEach(b => b.close()); await sleep(400); ok(srv.players.size === 0 && srv.rooms.size === 0, 'all state is cleaned up after disconnects', { players: srv.players.size, rooms: srv.rooms.size });
  await srv.close();

  console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) { console.log('FAILED:\n - ' + failed.join('\n - ')); process.exit(1); } process.exit(0);
})().catch(e => { console.error('TEST CRASH', e); process.exit(2); });

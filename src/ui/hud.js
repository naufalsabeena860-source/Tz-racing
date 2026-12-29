/* TZ Racing :: ui/hud.js — in-game HUD (speedometer, minimap, mode panels, popups) + multi-touch controls */
'use strict';

const Hud = {
  steer: 0, wheelAng: 0,
  L() {
    const W = UI.W;
    return { gas: { x: W - 170, y: 470, w: 136, h: 210 }, brake: { x: W - 320, y: 540, w: 130, h: 140 }, nitro: { x: W - 105, y: 392, r: 50 }, hand: { x: W - 250, y: 458, r: 40 },
      left: { x: 28, y: 510, w: 160, h: 170 }, right: { x: 204, y: 510, w: 160, h: 170 }, wheel: { x: 200, y: 560, r: 118 } };
  },
  controls() {
    const S = Save.d.set, k = Input.keys, L = this.L(), c = { steer: 0, gas: 0, brake: 0, hand: false, nitro: false };
    const tgt = ((k.ArrowRight || k.KeyD) ? 1 : 0) - ((k.ArrowLeft || k.KeyA) ? 1 : 0);
    c.gas = (k.ArrowUp || k.KeyW) ? 1 : 0; c.brake = (k.ArrowDown || k.KeyS) ? 1 : 0; c.hand = !!k.Space; c.nitro = !!(k.ShiftLeft || k.ShiftRight);
    let st = tgt, touchSt = null;
    const inR = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h, inC = (p, o) => (p.x - o.x) ** 2 + (p.y - o.y) ** 2 <= o.r * o.r * 1.3;
    G.touchUsed = Input.ptr.size > 0;
    for (const p of Input.ptr.values()) {
      if (p.used) continue;
      if (inR(p, L.gas)) c.gas = 1; else if (inR(p, L.brake)) c.brake = 1; else if (inC(p, L.nitro)) c.nitro = true; else if (inC(p, L.hand)) c.hand = true;
      else if (S.ctl === 'buttons') { if (inR(p, L.left)) touchSt = (touchSt || 0) - 1; else if (inR(p, L.right)) touchSt = (touchSt || 0) + 1; }
      else if (S.ctl === 'wheel') { if (p.sx < 420 && p.sy > 380) touchSt = clamp((p.x - p.sx) / 95, -1, 1); }
    }
    if (S.ctl === 'tilt') { const t = Input.tilt; if (Math.abs(t) > .04) st = clamp(Math.sign(t) * (Math.abs(t) - .04) * 1.3, -1, 1) || st; }
    if (touchSt !== null) st = touchSt;
    // smooth digital steering
    const dig = (S.ctl !== 'tilt' && (touchSt === null || S.ctl === 'buttons')) ? .13 : .6;
    this.steer += (st - this.steer) * dig; if (Math.abs(st - this.steer) < .01) this.steer = st;
    c.steer = this.steer;
    if (S.assist && c.gas === 0 && c.brake === 0 && G.veh && G.veh.speed < 1) c.brake = .0;
    return c;
  },

  /* ---------- drawing ---------- */
  draw(dt) {
    const v = G.veh, c = UI.ctx, W = UI.W, S = Save.d.set, play = G.scene === 'play';
    if (!v || G.hudHide) return;
    const dim = G.scene !== 'play';
    c.save(); if (dim) c.globalAlpha = .55;
    this.minimap(110, 124, 88);
    this.top(W);
    this.gauge(W / 2, 612, v);
    if (play) { this.pedals(); this.icons(); }
    this.popups(W); this.toasts();
    if (Net.active()) Net.hud(W);
    if (play) this.prompt(W);
    c.restore();
    if (play && Net.active()) Net.chatPanel(W);
    if (G.countFlash > .01) { const cd = G.race || G.climb || G.ev; if (cd && cd.state === 'countdown') { const k = Math.ceil(cd.cd - .2); if (k > 0) UI.text(String(k), W / 2, 330, { size: 220 * (1 + (1 - G.countFlash) * .25), weight: 900, align: 'center', color: '#fff', stroke: 8, strokeColor: 'rgba(227,18,26,.9)' }); } }
  },
  top(W) {
    const c = UI.ctx, C = UI.C; let x = 230, y = 16;
    x += UI.chip(x, y, fmtMoney(Save.d.cash), { icon: 'coin', size: 20 }) + 10;
    const lv = Save.level(), xp0 = Save.xpFor(lv), xp1 = Save.xpFor(lv + 1);
    UI.chip(x, y, 'LV ' + lv, { size: 18, color: C.cyan }); UI.bar(x + 8, y + 40, 78, 5, (Save.d.xp - xp0) / (xp1 - xp0), C.cyan);
    if (G.mode === 'race' && G.race) this.raceHud(W);
    else if (G.mode === 'climb' && G.climb) this.climbHud(W);
    else if (G.mode === 'event' && G.ev) Events.hud(W);
    else if (G.drift) this.driftHud(W);
  },
  raceHud(W) {
    const r = G.race, v = G.veh, n = r.all.length; const lap = clamp((v.rc ? v.rc.laps : 0), 1, r.laps);
    if (r.kind === 'ta') return this.taHud(W);
    if (r.kind === 'elim') return this.elimHud(W);
    const x = W / 2 - 190, y = 16; UI.panel(x, y, 380, 76, { r: 14 });
    UI.text('POS', x + 18, y + 28, { size: 14, color: UI.C.dim, weight: 700 }); UI.text((r.pos || n) + '/' + n, x + 18, y + 62, { size: 34, weight: 900, color: UI.C.gold });
    UI.text('LAP', x + 120, y + 28, { size: 14, color: UI.C.dim }); UI.text(lap + '/' + r.laps, x + 120, y + 62, { size: 34, weight: 900 });
    UI.text('TIME', x + 230, y + 28, { size: 14, color: UI.C.dim }); UI.text(r.state === 'go' ? fmtTime(r.elapsed || 0) : '0:00.00', x + 230, y + 62, { size: 30, weight: 800 });
    if (r.rank) { const me = r.rank.indexOf(v); const b = r.rank[me - 1], a = r.rank[me + 1]; if (b && b.rc) UI.text('▲ ' + (b.name || '') + '  +' + Math.max(0, Math.round((b.rc.prog - v.rc.prog) * 3)) + ' m', x + 190, y + 100, { size: 16, align: 'center', color: UI.C.dim, shadow: false }); }
  },
  taHud(W) {
    const r = G.race, v = G.veh, x = W / 2 - 170, y = 16, lap = clamp(v.rc ? v.rc.laps : 0, 1, r.laps), t = r.state === 'go' ? r.elapsed || 0 : 0; UI.panel(x, y, 460, 92, { r: 14, accent: UI.C.gold });
    UI.text('TIME ATTACK   LAP ' + lap + '/' + r.laps, x + 22, y + 28, { size: 15, color: UI.C.dim, weight: 700 }); UI.text(fmtTime(t), x + 22, y + 72, { size: 42, weight: 900 });
    UI.text('LAST', x + 250, y + 28, { size: 14, color: UI.C.dim }); UI.text(r.lastLap ? fmtTime(r.lastLap) : '-', x + 250, y + 56, { size: 22, weight: 800 });
    UI.text('BEST', x + 350, y + 28, { size: 14, color: UI.C.dim }); UI.text(v.rc && v.rc.best ? fmtTime(v.rc.best) : '-', x + 350, y + 56, { size: 22, weight: 800, color: UI.C.gold });
    UI.text('GOLD ' + fmtTime(r.gold), x + 250, y + 82, { size: 14, color: UI.C.gold, shadow: false });
  },
  elimHud(W) {
    const r = G.race, v = G.veh, x = W / 2 - 170, y = 16, act = r.all.filter(c => !c.rc.out).length; UI.panel(x, y, 460, 92, { r: 14, accent: '#ff6a5a' });
    UI.text('ELIMINATION', x + 22, y + 28, { size: 15, color: UI.C.dim, weight: 700 }); UI.text((r.pos || act) + '/' + act, x + 22, y + 72, { size: 44, weight: 900, color: UI.C.gold });
    const left = Math.max(0, r.elimT), danger = (r.pos || 0) === act && act > 1;
    UI.text('NEXT ELIMINATION', x + 190, y + 28, { size: 14, color: UI.C.dim }); UI.text(r.state === 'go' ? left.toFixed(1) + ' s' : '-', x + 190, y + 66, { size: 34, weight: 900, color: danger ? '#ff6a5a' : '#fff' });
    UI.bar(x + 190, y + 76, 250, 8, 1 - left / 22, danger ? '#ff6a5a' : UI.C.cyan);
    if (danger && r.state === 'go' && Math.sin(G.time * 10) > 0) UI.text('LAST PLACE - OVERTAKE!', W / 2, 150, { size: 30, weight: 900, align: 'center', color: '#ff6a5a', stroke: 4 });
  },
  climbHud(W) {
    const c = G.climb, x = W / 2 - 170, y = 16; UI.panel(x, y, 440, 92, { r: 14 });
    UI.text(c.ev ? c.ev.name.toUpperCase() : 'HILL CLIMB', x + 18, y + 28, { size: 15, color: UI.C.dim }); UI.text(fmtTime(c.t), x + 18, y + 68, { size: 40, weight: 900 });
    const med = c.t <= c.gold ? ['GOLD', '#ffd24a'] : c.t <= c.silver ? ['SILVER', '#d5dae6'] : c.t <= c.bronze ? ['BRONZE', '#d9915a'] : ['-', '#888'];
    UI.text('TARGET', x + 235, y + 28, { size: 14, color: UI.C.dim }); UI.text(c.t <= c.gold ? 'GOLD ' + fmtTime(c.gold) : c.t <= c.silver ? 'GOLD ' + fmtTime(c.gold) : 'SILVER ' + fmtTime(c.silver), x + 235, y + 56, { size: 20, weight: 800, color: med[1] });
    UI.bar(x + 235, y + 68, 190, 8, c.prog / c.L, UI.C.gold); UI.icon('flag', x + 420, y + 72, 9, '#fff');
  },
  driftHud(W) {
    const d = G.drift, v = G.veh, x = W / 2 - 150, y = 16; UI.panel(x, y, 300, 72, { r: 14, accent: UI.C.cyan });
    UI.text('DRIFT ZONE', x + 20, y + 26, { size: 14, color: UI.C.dim }); UI.text(String(d.score + Math.round(v.driftScore)), x + 20, y + 60, { size: 34, weight: 900, color: UI.C.cyan });
    if (v.drift > 0) UI.text('x' + (1 + Math.floor(v.drift / 1.5)), x + 250, y + 52, { size: 28, weight: 900, color: UI.C.gold, align: 'center' });
  },
  icons() {
    const W = UI.W, y = 44; let x = W - 46;
    if (UI.ibtn(x, y, 26, 'pause')) goScene('pause'); x -= 62;
    if (UI.ibtn(x, y, 26, 'cam')) { G.cam.view = (G.cam.view + 1) % 4; Save.d.set.cam = G.cam.view; toast(CAMNAMES[G.cam.view]); } x -= 62;
    if (UI.ibtn(x, y, 26, 'map')) { G.mapReturn = 'play'; goScene('map'); } x -= 62;
    if (UI.ibtn(x, y, 26, 'reset')) resetVeh();
    if (Net.active()) { if (UI.ibtn(W - 46, y + 62, 26, 'users', { stroke: UI.C.cyan })) { G.playersFrom = 'play'; goScene('players'); } if (UI.ibtn(W - 108, y + 62, 26, 'chat', { stroke: UI.C.cyan })) G.chatOpen = true; }
  },
  pedals() {
    const L = this.L(), c = UI.ctx, S = Save.d.set, v = G.veh, K = Input.keys;
    const pedal = (r, label, on, col, icon) => {
      UI.rr(r.x, r.y, r.w, r.h, 24); const g = c.createLinearGradient(0, r.y, 0, r.y + r.h);
      g.addColorStop(0, on ? col : 'rgba(18,22,34,.55)'); g.addColorStop(1, on ? col : 'rgba(10,14,24,.55)'); c.fillStyle = g; c.fill(); c.lineWidth = 2.5; c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.35)'; c.stroke();
      for (let i = 0; i < 5; i++) { c.fillStyle = on ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.12)'; c.fillRect(r.x + 18, r.y + 34 + i * (r.h - 60) / 5, r.w - 36, 6); }
      UI.text(label, r.x + r.w / 2, r.y + 26, { size: 15, align: 'center', color: on ? '#fff' : '#aab', shadow: false });
    };
    const pr = (r) => { for (const p of Input.ptr.values()) if (!p.used && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return true; return false; };
    pedal(L.gas, 'GAS', pr(L.gas) || K.ArrowUp || K.KeyW, 'rgba(44,170,90,.85)'); pedal(L.brake, 'BRAKE', pr(L.brake) || K.ArrowDown || K.KeyS, 'rgba(220,50,40,.85)');
    const circ = (o, label, on, col, icon) => { c.beginPath(); c.arc(o.x, o.y, o.r, 0, 7); c.fillStyle = on ? col : 'rgba(10,14,24,.6)'; c.fill(); c.lineWidth = 3; c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.4)'; c.stroke(); UI.icon(icon, o.x, o.y - 4, o.r * .42, '#fff'); UI.text(label, o.x, o.y + o.r * .72, { size: 13, align: 'center', shadow: false }); };
    const pc = o => { for (const p of Input.ptr.values()) if (!p.used && (p.x - o.x) ** 2 + (p.y - o.y) ** 2 < o.r * o.r * 1.3) return true; return false; };
    circ(L.nitro, 'NITRO', pc(L.nitro) || K.ShiftLeft, 'rgba(40,110,255,.9)', 'flame'); circ(L.hand, 'DRIFT', pc(L.hand) || K.Space, 'rgba(240,150,20,.9)', 'drift');
    if (S.ctl === 'buttons') {
      const arrow = (r, dir, on) => { UI.rr(r.x, r.y, r.w, r.h, 26); c.fillStyle = on ? 'rgba(255,255,255,.32)' : 'rgba(12,16,28,.55)'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.35)'; c.stroke(); UI.icon(dir, r.x + r.w / 2, r.y + r.h / 2, 38, '#fff'); };
      arrow(L.left, 'left', pr(L.left) || K.ArrowLeft || K.KeyA); arrow(L.right, 'right', pr(L.right) || K.ArrowRight || K.KeyD);
    } else if (S.ctl === 'wheel') {
      const w = L.wheel; c.save(); c.translate(w.x, w.y); c.rotate(this.steer * 1.35);
      c.beginPath(); c.arc(0, 0, w.r, 0, 7); c.lineWidth = 16; c.strokeStyle = 'rgba(20,24,36,.8)'; c.stroke(); c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,.55)'; c.stroke();
      c.fillStyle = 'rgba(30,36,52,.85)'; for (const a of [0, 2.1, 4.2]) { c.save(); c.rotate(a); c.fillRect(-7, 0, 14, w.r - 8); c.restore(); }
      c.fillStyle = UI.C.red; c.fillRect(-9, -w.r - 2, 18, 22); c.beginPath(); c.arc(0, 0, 24, 0, 7); c.fillStyle = 'rgba(30,36,52,.95)'; c.fill(); c.restore();
      UI.text('TZ', w.x, w.y + 7, { size: 20, weight: 900, align: 'center', shadow: false });
    } else { UI.text('TILT TO STEER', 190, 650, { size: 18, align: 'center', color: UI.C.dim }); const t = clamp(Input.tilt, -1, 1); UI.bar(90, 664, 200, 8, .5 + t / 2, UI.C.cyan); }
  },
  gauge(cx, cy, v) {
    const c = UI.ctx, S = Save.d.set, mph = S.units === 'mph', k = mph ? 2.237 : 3.6, sp = v.speed * k, top = Math.ceil(v.spec.top * (mph ? .6214 : 1) * 1.15 / 20) * 20, R = 96;
    c.save(); c.translate(cx, cy);
    const grd = c.createRadialGradient(0, 0, 10, 0, 0, R + 18); grd.addColorStop(0, 'rgba(8,10,18,.82)'); grd.addColorStop(1, 'rgba(8,10,18,.35)');
    c.beginPath(); c.arc(0, 0, R + 14, 0, 7); c.fillStyle = grd; c.fill();
    const a0 = Math.PI * .78, a1 = Math.PI * 2.22, f = clamp(sp / top, 0, 1);
    c.lineCap = 'round'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, R, a0, a1); c.strokeStyle = 'rgba(255,255,255,.14)'; c.stroke();
    const g = c.createLinearGradient(-R, 0, R, 0); g.addColorStop(0, '#35d0ff'); g.addColorStop(.6, '#ffd24a'); g.addColorStop(1, '#ff3b30');
    c.beginPath(); c.arc(0, 0, R, a0, a0 + (a1 - a0) * f); c.strokeStyle = v.nitroOn ? '#58a6ff' : g; c.lineWidth = 9; c.stroke();
    c.lineWidth = 2; for (let s = 0; s <= top; s += 20) { const a = a0 + (a1 - a0) * s / top, big = s % 60 === 0; c.beginPath(); c.moveTo(Math.cos(a) * (R - 10), Math.sin(a) * (R - 10)); c.lineTo(Math.cos(a) * (R - (big ? 22 : 16)), Math.sin(a) * (R - (big ? 22 : 16))); c.strokeStyle = 'rgba(255,255,255,' + (big ? .6 : .25) + ')'; c.stroke(); }
    UI.text(String(Math.round(sp)), 0, 14, { size: 58, weight: 900, align: 'center' }); UI.text(mph ? 'MPH' : 'KM/H', 0, 38, { size: 15, align: 'center', color: UI.C.dim, shadow: false });
    UI.text(v.vF < -1 ? 'R' : String(v.gear || 1), 0, -42, { size: 26, weight: 900, align: 'center', color: UI.C.gold });
    // rpm pips
    for (let i = 0; i < 10; i++) { c.fillStyle = (v.rpm || 0) * 10 > i ? (i > 7 ? '#ff3b30' : '#fff') : 'rgba(255,255,255,.18)'; c.fillRect(-45 + i * 10, 52, 7, 6); }
    c.restore();
    // nitro bar
    const nx = cx - 120, ny = cy - R - 40; UI.icon('flame', nx - 14, ny + 6, 11, v.nitroOn ? '#58a6ff' : UI.C.cyan); UI.bar(nx, ny, 240, 10, v.nitro / 100, v.nitroOn ? '#58a6ff' : UI.C.cyan);
  },
  minimap(cx, cy, r) {
    const c = UI.ctx, v = G.veh, W = G.W, m = W.mapCanvas; if (!m) return;
    c.save(); c.beginPath(); c.arc(cx, cy, r + 5, 0, 7); c.fillStyle = 'rgba(8,10,18,.8)'; c.fill(); c.clip();
    const MS = W.mapS, sc = r / 440 * W.mapM, mp = W.toMap(v.x, v.z);
    c.beginPath(); c.arc(cx, cy, r, 0, 7); c.clip();
    c.translate(cx, cy); c.rotate(v.yaw + Math.PI); c.scale(sc, sc); c.drawImage(m, -mp[0] * MS, -mp[1] * MS);
    const mk = (x, z) => [(x + WD.HALF) / (2 * WD.HALF) * MS - mp[0] * MS, (z + WD.HALF) / (2 * WD.HALF) * MS - mp[1] * MS];
    for (const p of W.markers) { const q = mk(p.x, p.z); c.beginPath(); c.arc(q[0], q[1], 5 / sc * .6, 0, 7); c.fillStyle = 'rgb(' + p.col.map(v2 => Math.round(v2 * 255)).join(',') + ')'; c.fill(); c.lineWidth = 1.5 / sc; c.strokeStyle = '#fff'; c.stroke(); }
    for (const p of W.pois) { const q = mk(p.x, p.z); c.beginPath(); c.arc(q[0], q[1], 4 / sc * .55, 0, 7); c.fillStyle = 'rgb(' + p.col.map(v2 => Math.round(v2 * 255)).join(',') + ')'; c.fill(); c.lineWidth = 1.2 / sc; c.strokeStyle = '#fff'; c.stroke(); }
    c.fillStyle = '#ffd24a'; for (const k of W.coins) { if (k.got) continue; if (Math.abs(k.x - v.x) > 500 || Math.abs(k.z - v.z) > 500) continue; const q = mk(k.x, k.z); c.beginPath(); c.arc(q[0], q[1], 1.6 / sc, 0, 7); c.fill(); }
    if (G.race) for (const b of G.race.all) if (b !== v) { const q = mk(b.x, b.z); c.beginPath(); c.arc(q[0], q[1], 3 / sc, 0, 7); c.fillStyle = '#ff5a4a'; c.fill(); }
    if (Net.active() && !(G.race && G.race.online)) for (const b of Net.vehs()) { const q = mk(b.x, b.z); c.beginPath(); c.arc(q[0], q[1], 3.4 / sc, 0, 7); c.fillStyle = UI.C.cyan; c.fill(); c.lineWidth = 1.2 / sc; c.strokeStyle = '#fff'; c.stroke(); }
    c.restore();
    c.save(); c.translate(cx, cy); c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 9); c.lineTo(0, 5); c.lineTo(-8, 9); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = UI.C.red; c.stroke(); c.restore();
    c.beginPath(); c.arc(cx, cy, r + 3, 0, 7); c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.5)'; c.stroke();
    UI.text('N', cx + Math.sin(-(v.yaw + Math.PI)) * (r - 12) * -1 * 0 + Math.sin(v.yaw) * 0, cy - r - 8, { size: 0 });
  },
  popups(W) {
    let y = 205; for (const p of G.popups) {
      const k = p.t / 2, a = k < .1 ? k / .1 : k > .75 ? (1 - k) / .25 : 1, sz = p.big ? 46 : 28, off = (1 - Math.min(1, k * 6)) * 24;
      UI.ctx.globalAlpha = clamp(a, 0, 1) * (UI.ctx.globalAlpha); UI.text(p.msg, W / 2, y + off, { size: sz, weight: 900, align: 'center', color: p.col || '#fff', stroke: 5 }); UI.ctx.globalAlpha = 1 * (G.scene === 'play' ? 1 : .55); y += sz + 8;
    }
  },
  toasts() {
    let y = 250; for (const t of G.toasts) {
      const k = t.t / 3.4, a = k < .08 ? k / .08 : k > .8 ? (1 - k) / .2 : 1; UI.ctx.save(); UI.ctx.globalAlpha *= clamp(a, 0, 1);
      const w = UI.measure(t.msg, 18) + 34; UI.panel(20, y, w, 38, { r: 12, accent: t.col || UI.C.cyan }); UI.text(t.msg, 38, y + 25, { size: 18, color: t.col || '#fff', shadow: false }); UI.ctx.restore(); y += 46;
    }
  },
  prompt(W) {
    let p = G.near; if (!p || G.mode !== 'free') return;
    const T = { dealer: ['ENTER DEALERSHIP', 'shop'], garage: ['ENTER GARAGE', 'wrench'], race: ['START CIRCUIT RACE', 'flag'], climb: ['START HILL CLIMB', 'mount'], alpine: ['START ALPINE ASCENT', 'mount'], dash: ['START DESERT DASH', 'speed'], strip: ['START AIRSTRIP DRAG', 'bolt'], drift: ['START DRIFT ATTACK', 'drift'], summit: ['START DESCENT', 'speed'] }[p.type] || (p.id === 'camp' ? ['START DUNE BASH', 'gate'] : null);
    if (!T) return;
    if (Net.active()) { if (!['dealer', 'garage', 'race'].includes(p.type)) return; if (p.type === 'race') { T[0] = 'START ONLINE RACE'; p = Object.assign({}, p, { name: Net.count() + ' players  -  host starts' }); } }
    if (UI.btn(W / 2 - 190, 420, 380, 64, T[0], { primary: true, icon: T[1], sub: p.name, size: 22 }) || Input.hit('Enter')) { enterPoi(p); }
  }
};

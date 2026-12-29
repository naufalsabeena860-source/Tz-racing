/* TZ Racing :: ui/screens.js — all menu screens drawn on the canvas (splash, title, menu, dealership, garage, setup, settings, records, map, pause, results) */
'use strict';

const Screens = {
  setupMode: 'race', tab: 0, selPoi: null, confirmReset: 0, dealerIdx: 0, dragAcc: 0,

  draw(dt) {
    const sc = G.scene, c = UI.ctx;
    if (G.hudHide && sc !== 'results') G.hudHide = false;
    if (sc === 'splash') this.splash();
    else if (sc === 'title') this.title();
    else if (sc === 'menu') this.menu();
    else if (sc === 'dealer') this.dealer();
    else if (sc === 'garage') this.garage();
    else if (sc === 'setup') this.setup();
    else if (sc === 'settings') this.settings();
    else if (sc === 'records') this.records();
    else if (sc === 'events') this.events();
    else if (sc === 'map') this.map();
    else if (sc === 'online') this.online();
    else if (sc === 'players') this.players();
    else if (sc === 'play') { Hud.draw(dt); }
    else if (sc === 'pause') { Hud.draw(dt); this.pause(); }
    else if (sc === 'results') { this.results(); }
    if (G.fade > 0.01) { c.fillStyle = 'rgba(0,0,0,' + G.fade + ')'; c.fillRect(0, 0, UI.W, UI.H); G.fade *= Math.exp(-dt * 7); }
    if (G.scene !== 'splash' && G.scene !== 'title' && G.scene !== 'play') { /* toasts are drawn in HUD during play */ if (G.scene !== 'pause') Hud.toasts(); }
    if (Save.d.set.fps) UI.text(Math.round(G.fps) + ' FPS', UI.W - 14, UI.H - 12, { size: 14, align: 'right', color: '#9f9' });
  },

  /* ---------------- opening ---------------- */
  splash() {
    const c = UI.ctx, W = UI.W, t = G.sceneT, a = t < .6 ? t / .6 : t > 3.3 ? clamp(1 - (t - 3.3) / .5, 0, 1) : 1;
    c.fillStyle = '#04060b'; c.fillRect(0, 0, W, UI.H);
    const g = c.createRadialGradient(W / 2, 330, 20, W / 2, 330, 520); g.addColorStop(0, 'rgba(227,18,26,' + .28 * a + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, UI.H);
    c.save(); c.globalAlpha = a;
    // light streaks
    for (let i = 0; i < 14; i++) { const y = 150 + i * 32, x = ((t * 900 * (1 + i % 3 * .4) + i * 233) % (W + 600)) - 300; c.fillStyle = 'rgba(255,255,255,' + (.05 + (i % 3) * .03) + ')'; c.fillRect(x, y, 260 + i * 12, 2); }
    const k = Math.min(1, t / 1.1), ease = 1 - Math.pow(1 - k, 3);
    { const wa = UI.measure('TZ', 150, 900), wb = UI.measure('RACING', 112, 900) + 14, gap = 30, x0 = W / 2 - (wa + gap + wb) / 2, yy = 340 + (1 - ease) * 40;
      UI.text('TZ', x0, yy, { size: 150, weight: 900, color: '#ffffff', stroke: 0 }); UI.text('RACING', x0 + wa + gap, yy, { size: 112, weight: 900, color: UI.C.red2, spacing: 2 }); }
    c.fillStyle = UI.C.red; c.fillRect(W / 2 - 330, 362, 660 * ease, 5);
    UI.text('P R E S E N T S', W / 2, 428, { size: 34, weight: 600, align: 'center', color: '#d8dce8', spacing: 8, italic: false });
    // light sweep
    const sx = (t % 2.2) / 2.2 * (W + 400) - 200; c.save(); c.beginPath(); c.rect(0, 200, W, 260); c.clip(); c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.moveTo(sx, 200); c.lineTo(sx + 70, 200); c.lineTo(sx + 20, 460); c.lineTo(sx - 50, 460); c.closePath(); c.fill(); c.restore();
    c.restore();
    UI.bar(W / 2 - 150, 640, 300, 5, G.progress, UI.C.red); UI.text(G.loaded ? 'Ready' : (G.loadMsg || 'Loading') + '…', W / 2, 668, { size: 14, align: 'center', color: UI.C.dim, shadow: false });
    if (t > 3.8 || (t > .8 && UI.tapped(0, 0, W, UI.H))) { if (G.loaded) goScene('title'); else if (t > 3.8) UI.text('Preparing the island…', W / 2, 610, { size: 18, align: 'center', color: '#fff' }); }
    if (G.loaded && G.scene === 'splash' && t > 3.8) goScene('title');
  },
  title() {
    const c = UI.ctx, W = UI.W, t = G.sceneT; UI.vignette(.5); UI.shade(0, .65, W * .7, 0);
    const x = 70, y = 230;
    { const wa = UI.measure('TZ', 150, 900); UI.text('TZ', x, y + 20, { size: 150, weight: 900, color: '#fff' }); UI.text('RACING', x + wa + 26, y + 20, { size: 150, weight: 900, color: UI.C.red2, spacing: 2, maxW: 860 - wa }); }
    c.fillStyle = UI.C.red; c.fillRect(x + 4, y + 40, 870, 6); UI.text('Xerox Racing', x + 880, y + 80, { size: 30, weight: 700, align: 'right', color: UI.C.gold, spacing: 2 });
    UI.text('OPEN WORLD  •  ONLINE  •  11 EVENTS  •  ' + CARS.length + ' CARS', x + 6, y + 126, { size: 22, weight: 600, color: '#dfe3ee', spacing: 3, italic: false });
    const pulse = .55 + .45 * Math.sin(t * 3.2);
    c.globalAlpha = pulse; UI.text('TAP TO START', x + 6, 560, { size: 40, weight: 900, color: '#fff', spacing: 3 }); c.globalAlpha = 1;
    UI.text('v2.2  •  Online multiplayer  •  Procedural 3D engine', x + 6, 690, { size: 14, color: UI.C.dim, shadow: false });
    if (UI.tapped(0, 0, W, UI.H) || Input.hit('Enter') || Input.hit('Space')) { A.init(); A.click(); setupMenuScene(); goScene('menu'); }
  },

  /* ---------------- main menu ---------------- */
  menu() {
    const c = UI.ctx, W = UI.W, sv = Save.d; UI.shade(0, .78, 520, 0); UI.vignette(.35);
    UI.text('TZ', 40, 78, { size: 56, weight: 900 }); UI.text('RACING', 128, 78, { size: 56, weight: 900, color: UI.C.red2 }); UI.text('Xerox Racing', 40, 100, { size: 15, color: UI.C.gold, spacing: 2, weight: 700, shadow: false });
    const items = [
      ['OPEN WORLD', 'Explore the island', 'car', () => { startFree(); }, 1],
      ['EVENTS', 'Race, climb, sprint, drag, drift', 'flag', () => { G.eventsFrom = 'menu'; goScene('events'); }],
      ['DEALERSHIP', 'Buy new cars', 'shop', () => { G.dealerIdx = Math.max(0, CARS.findIndex(c => c.id === sv.sel)); G.dealerFrom = 'menu'; setShow(sv.sel); goScene('dealer'); }],
      ['GARAGE', 'Upgrade & customise', 'wrench', () => { G.garageFrom = 'menu'; setShow(sv.sel); goScene('garage'); }],
      ['RECORDS', 'Stats & challenges', 'trophy', () => goScene('records')],
      ['SETTINGS', 'Graphics, controls, sound', 'gear', () => goScene('settings')]
    ];
    let y = 128; items.forEach((it, i) => { if (UI.btn(36, y, 380, 62, it[0], { primary: !!it[4], icon: it[2], sub: it[1], size: 24 })) it[3](); y += 70; });
    if (UI.btn(36, y + 2, 380, 62, 'ONLINE MULTIPLAYER', { icon: 'globe', sub: 'Roam & race with friends', size: 22, color: '#1c4f8f', color2: '#4aa8ff' })) { Net.connect(); goScene('online'); }
    // player card
    const lv = Save.level(), xp0 = Save.xpFor(lv), xp1 = Save.xpFor(lv + 1), px = W - 360;
    UI.panel(px, 28, 330, 110, { r: 16 }); UI.text('PLAYER', px + 20, 58, { size: 14, color: UI.C.dim });
    UI.text('LEVEL ' + lv, px + 20, 94, { size: 34, weight: 900, color: UI.C.cyan }); UI.bar(px + 20, 108, 290, 8, (sv.xp - xp0) / (xp1 - xp0), UI.C.cyan);
    UI.chip(px + 170, 38, fmtMoney(sv.cash), { icon: 'coin' });
    const s = carById(sv.sel); UI.text(s.name.toUpperCase(), W - 40, UI.H - 70, { size: 44, weight: 900, align: 'right' }); UI.text(s.cls + '  •  ' + driveName(s) + '  •  ' + s.top + ' km/h', W - 40 - 78, UI.H - 40, { size: 18, align: 'right', color: UI.C.dim }); this.badge(W - 40 - 66, UI.H - 60, s);
    if (UI.btn(W - 140, UI.H - 176, 100, 40, 'EXIT', { size: 16, skew: 6 })) { if (window.TZNative && TZNative.exit) TZNative.exit(); else toast('Use your Back / Home button to close'); }
    if (Input.hit('Enter')) startFree();
  },

  /* ---------------- dealership ---------------- */
  dealer() {
    const c = UI.ctx, W = UI.W, sv = Save.d, idx = G.dealerIdx = (G.dealerIdx + CARS.length) % CARS.length, car = CARS[idx];
    if (!G.show || G.show.spec.id !== car.id) { const keep = G.show ? G.show.yaw : 2.4; setShow(car.id, { paint: car.paint, rim: 0 }); G.show.yaw = keep; }
    G.cam.dist = 10.2; G.cam.ang = .5; G.cam.tilt = .13;
    const owned = sv.owned.includes(car.id); UI.shade(0, .8, 470, 0);
    UI.title('DEALERSHIP', 36, 78, 'TZ MOTORS'); UI.chip(W - 176 - (UI.measure(fmtMoney(sv.cash), 20) + 52), 28, fmtMoney(sv.cash), { icon: 'coin', size: 20 });
    const x = 36, y = 160; UI.panel(x, y, 400, 420, { r: 16, accent: UI.C.red });
    UI.text(car.name.toUpperCase(), x + 26, y + 52, { size: 36, weight: 900, maxW: 350 }); UI.text(car.cls + '  •  ' + driveName(car), x + 26, y + 80, { size: 17, color: UI.C.dim, shadow: false }); this.badge(x + 400 - 26 - 66, y + 62, car);
    const st = [['SPEED', car.sp], ['ACCELERATION', car.ac], ['HANDLING', car.hd], ['BRAKING', car.br]]; let yy = y + 120;
    st.forEach(s => { UI.text(s[0], x + 26, yy, { size: 14, color: UI.C.dim, shadow: false }); UI.text(String(s[1]), x + 374, yy, { size: 14, align: 'right' }); UI.bar(x + 26, yy + 8, 348, 9, s[1] / 10, s[1] >= 9 ? UI.C.gold : UI.C.cyan); yy += 46; });
    UI.text('TOP SPEED', x + 26, yy + 8, { size: 14, color: UI.C.dim, shadow: false }); UI.text(car.top + ' km/h', x + 374, yy + 8, { size: 24, weight: 900, align: 'right' });
    UI.text('OFF-ROAD', x + 26, yy + 44, { size: 14, color: UI.C.dim, shadow: false }); UI.bar(x + 140, yy + 34, 234, 9, car.off, UI.C.green);
    UI.text((idx + 1) + ' / ' + CARS.length + '   ' + car.name, W / 2, UI.H - 62, { size: 20, align: 'center', color: UI.C.dim });
    { const n = CARS.length, dw = Math.min(26, 640 / n), x0 = W / 2 - n * dw / 2;       // price ladder: tap a bar to jump to that car
      CARS.forEach((k, i) => { const bx = x0 + i * dw, own = sv.owned.includes(k.id), cur = i === idx; c.fillStyle = cur ? UI.C.gold : own ? UI.C.green : CLASS_COL[k.klass]; c.globalAlpha = cur ? 1 : .55; c.fillRect(bx + 2, UI.H - 40 + (cur ? -6 : 0), dw - 4, cur ? 26 : 16); c.globalAlpha = 1; if (UI.tapped(bx, UI.H - 52, dw, 46)) { G.dealerIdx = i; A.click(); } }); }
    if (UI.ibtn(W / 2 - 370, UI.H - 38, 28, 'left') || Input.hit('ArrowLeft')) { G.dealerIdx--; A.click(); }
    if (UI.ibtn(W / 2 + 370, UI.H - 38, 28, 'right') || Input.hit('ArrowRight')) { G.dealerIdx++; A.click(); }
    const dg = UI.drag(300, 90, W - 340, 480); if (dg) { G.show.yaw -= dg * .012; G.dragShow = true; } else G.dragShow = false;
    // swipe to change (flick)
    for (const u of Input.ups) { if (u.moved > 120 && Math.abs(u.x - u.sx) > 110 && u.sx > 300 && u.sy < 580 && Math.abs(u.y - u.sy) < 80) { G.dealerIdx += (u.x < u.sx ? 1 : -1); A.click(); } }
    // price / buy
    const bx = W - 400, by = UI.H - 120;
    if (owned) {
      const sel = sv.sel === car.id; UI.text('OWNED', bx + 190, by - 14, { size: 18, align: 'center', color: UI.C.green });
      if (UI.btn(bx, by, 370, 70, sel ? 'SELECTED' : 'SELECT THIS CAR', { primary: !sel, disabled: sel, icon: 'check', size: 24 })) { sv.sel = car.id; Save.persist(); refreshPlayerCar(); toast(car.name + ' selected', UI.C.green); }
    } else {
      const ok = sv.cash >= car.price; UI.text(fmtMoney(car.price), bx + 190, by - 12, { size: 38, weight: 900, align: 'center', color: ok ? UI.C.gold : '#ff6a5a' });
      if (UI.btn(bx, by, 370, 70, ok ? 'BUY NOW' : 'NEED ' + fmtMoney(car.price - sv.cash) + ' MORE', { primary: ok, disabled: !ok, icon: ok ? 'shop' : 'lock', size: ok ? 26 : 20 })) {
        if (Save.buy(car.id)) { sv.sel = car.id; Save.persist(); refreshPlayerCar(); popup('NEW CAR!  ' + car.name, UI.C.gold, true); A.fanfare(); G.flash = .5; checkChallenges(); vibrate(60); }
      }
    }
    if (UI.btn(W - 160, 24, 130, 46, 'BACK', { icon: 'left', size: 18, skew: 8 }) || Input.hit('Escape')) { A.back(); const f = G.dealerFrom; if (f === 'world') { G.show = null; G.hidePlayer = false; G.scene = 'play'; G.sceneT = 0; G.fade = 1; refreshPlayerCar(); } else { setShow(sv.sel); goScene('menu'); } }
    Hud.popups(W); if (!G.show) return;
  },

  /* ---------------- garage ---------------- */
  garage() {
    const c = UI.ctx, W = UI.W, sv = Save.d, id = sv.sel, car = carById(id), up = Save.upOf(id), look = Save.lookOf(id);
    if (!G.show || G.show.spec.id !== id) setShow(id);
    G.cam.dist = 10.2; G.cam.ang = .5; G.cam.tilt = .12;
    UI.shade(0, .82, 520, 0); UI.title('GARAGE', 36, 78, car.name + '  •  ' + car.cls); UI.chip(W - 176 - (UI.measure(fmtMoney(sv.cash), 20) + 52), 28, fmtMoney(sv.cash), { icon: 'coin', size: 20 });
    const tabs = ['UPGRADES', 'PAINT', 'WHEELS']; tabs.forEach((t, i) => { if (UI.btn(36 + i * 142, 150, 136, 44, t, { size: 15, sel: this.tab === i, skew: 8, color: this.tab === i ? '#2b3a66' : null })) this.tab = i; });
    const x = 36, y = 208; UI.panel(x, y, 430, 400, { r: 16 });
    // owned car switcher
    const own = CARS.filter(c => sv.owned.includes(c.id)), oi = own.findIndex(c => c.id === id);
    if (own.length > 1) { if (UI.ibtn(W / 2 - 150, UI.H - 44, 28, 'left')) { sv.sel = own[(oi + own.length - 1) % own.length].id; Save.persist(); refreshPlayerCar(); } if (UI.ibtn(W / 2 + 150, UI.H - 44, 28, 'right')) { sv.sel = own[(oi + 1) % own.length].id; Save.persist(); refreshPlayerCar(); } UI.text(car.name, W / 2, UI.H - 38, { size: 22, weight: 800, align: 'center' }); }
    if (this.tab === 0) {
      const rows = [['eng', 'ENGINE', 'Top speed & power'], ['tur', 'NITRO TURBO', 'Boost strength & duration'], ['tyr', 'TYRES', 'Grip & cornering'], ['brk', 'BRAKES', 'Stopping power']]; let yy = y + 16;
      rows.forEach(r => {
        const lv = up[r[0]], cost = Save.upCost(id, r[0]), ok = sv.cash >= cost;
        UI.text(r[1], x + 20, yy + 26, { size: 20, weight: 800 }); UI.text(r[2], x + 20, yy + 48, { size: 13, color: UI.C.dim, shadow: false });
        for (let i = 0; i < 5; i++) { UI.rr(x + 20 + i * 36, yy + 58, 30, 10, 4); c.fillStyle = i < lv ? UI.C.cyan : 'rgba(255,255,255,.16)'; c.fill(); }
        if (lv >= 5) UI.btn(x + 260, yy + 14, 150, 52, 'MAX', { disabled: true, size: 18, skew: 8 });
        else if (UI.btn(x + 260, yy + 14, 150, 52, fmtMoney(cost), { primary: ok, disabled: !ok, icon: 'bolt', size: 17, skew: 8 })) { Save.add(-cost); up[r[0]]++; Save.persist(); refreshPlayerCar(); setShow(id); A.cash(); toast(r[1] + ' upgraded to level ' + up[r[0]], UI.C.green); }
        yy += 94;
      });
      const s = derive(car, up); UI.text('TOP SPEED  ' + Math.round(s.maxV * 3.6) + ' km/h', x + 20, y + 392, { size: 16, weight: 800, color: UI.C.gold });
    } else if (this.tab === 1) {
      PAINTS.forEach((p, i) => {
        const cx = x + 56 + (i % 4) * 106, cy = y + 60 + Math.floor(i / 4) * 118, own2 = sv.paints.includes(i), sel = look.paint === i;
        c.beginPath(); c.arc(cx, cy, 36, 0, 7); c.fillStyle = p.c; c.fill(); c.lineWidth = sel ? 5 : 2; c.strokeStyle = sel ? UI.C.gold : 'rgba(255,255,255,.4)'; c.stroke();
        if (!own2) { c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.arc(cx, cy, 36, 0, 7); c.fill(); UI.icon('lock', cx, cy, 16, '#fff'); }
        UI.text(own2 ? p.n : fmtMoney(p.p), cx, cy + 58, { size: 13, align: 'center', color: own2 ? UI.C.dim : UI.C.gold, shadow: false, maxW: 100 });
        if (UI.tapped(cx - 44, cy - 44, 88, 88)) {
          if (own2) { look.paint = i; Save.persist(); setShow(id); refreshPlayerCar(); A.click(); }
          else if (sv.cash >= p.p) { Save.add(-p.p); sv.paints.push(i); look.paint = i; Save.persist(); setShow(id); refreshPlayerCar(); A.cash(); toast(p.n + ' unlocked', UI.C.green); }
          else toast('Not enough cash for ' + p.n, '#ff6a5a');
        }
      });
    } else {
      RIMS.forEach((r, i) => {
        const yy = y + 14 + i * 76, own2 = sv.rims.includes(i), sel = look.rim === i;
        UI.panel(x + 14, yy, 400, 66, { r: 12, stroke: sel ? UI.C.gold : null });
        c.beginPath(); c.arc(x + 54, yy + 33, 24, 0, 7); c.fillStyle = 'rgb(' + r.c.map(v => Math.round(v * 255)).join(',') + ')'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#111'; c.stroke();
        for (let k = 0; k < r.sp; k++) { c.save(); c.translate(x + 54, yy + 33); c.rotate(k * Math.PI * 2 / r.sp); c.fillStyle = '#111'; c.fillRect(-1.5, 3, 3, 17); c.restore(); }
        UI.text(r.n, x + 96, yy + 30, { size: 20, weight: 800 }); UI.text(own2 ? (sel ? 'EQUIPPED' : 'OWNED') : fmtMoney(r.p), x + 96, yy + 52, { size: 14, color: own2 ? UI.C.green : UI.C.gold, shadow: false });
        if (UI.tapped(x + 14, yy, 400, 66)) {
          if (own2) { look.rim = i; Save.persist(); setShow(id); refreshPlayerCar(); A.click(); }
          else if (sv.cash >= r.p) { Save.add(-r.p); sv.rims.push(i); look.rim = i; Save.persist(); setShow(id); refreshPlayerCar(); A.cash(); toast(r.n + ' rims bought', UI.C.green); } else toast('Not enough cash', '#ff6a5a');
        }
      });
    }
    const dg = UI.drag(480, 90, W - 500, 480); if (dg) { G.show.yaw -= dg * .012; G.dragShow = true; } else G.dragShow = false;
    if (UI.btn(W - 160, 24, 130, 46, 'BACK', { icon: 'left', size: 18, skew: 8 }) || Input.hit('Escape')) { A.back(); if (G.garageFrom === 'world') { G.show = null; G.hidePlayer = false; G.scene = 'play'; G.sceneT = 0; G.fade = 1; refreshPlayerCar(); } else { setShow(sv.sel); goScene('menu'); } }
  },

  /* ---------------- race setup ---------------- */
  setup() {
    const c = UI.ctx, W = UI.W, S = Save.d.set; UI.shade(0, .82, 560, 0); UI.title('CIRCUIT RACE', 36, 78, 'Race the island circuit against AI rivals');
    const row = (label, val, y, dec, inc) => { UI.panel(36, y, 480, 70, { r: 14 }); UI.text(label, 58, y + 42, { size: 20, weight: 800 }); UI.text(String(val), 410, y + 46, { size: 32, weight: 900, align: 'center', color: UI.C.gold }); if (UI.ibtn(340, y + 35, 24, 'left')) dec(); if (UI.ibtn(480, y + 35, 24, 'right')) inc(); };
    row('LAPS', S.laps, 150, () => S.laps = Math.max(1, S.laps - 1), () => S.laps = Math.min(5, S.laps + 1));
    row('OPPONENTS', S.bots, 232, () => S.bots = Math.max(1, S.bots - 1), () => S.bots = Math.min(7, S.bots + 1));
    UI.text('WEATHER / TIME', 40, 346, { size: 16, color: UI.C.dim, shadow: false });
    ['sunset', 'day', 'night', 'rain'].forEach((w, i) => { if (UI.btn(36 + i * 124, 360, 116, 46, w.toUpperCase(), { size: 14, sel: S.weather === w, skew: 8 })) { S.weather = w; setWeather(w); } });
    const car = carById(Save.d.sel); UI.panel(36, 430, 480, 100, { r: 14, accent: UI.C.red }); UI.text('YOUR CAR', 62, 462, { size: 13, color: UI.C.dim, shadow: false }); UI.text(car.name, 62, 500, { size: 30, weight: 900 });
    const reward = [6000, 4200, 3100, 2300].map(fmtMoney); UI.text('1st prize ' + reward[0], 500, 500, { size: 18, align: 'right', color: UI.C.gold });
    if (UI.btn(36, 560, 480, 76, 'START RACE', { primary: true, icon: 'flag', size: 30 }) || Input.hit('Enter')) { Save.persist(); startRace(); }
    if (UI.btn(W - 160, 24, 130, 46, 'BACK', { icon: 'left', size: 18, skew: 8 }) || Input.hit('Escape')) { A.back(); if (G.mode === 'free' && G.veh && G.prevScene === 'play') { G.show = null; G.hidePlayer = false; G.scene = 'play'; G.sceneT = 0; } else goScene('menu'); }
  },

  /* class + PI badge  (x,y = top-left, 66 px wide) */
  badge(x, y, car) {
    const c = UI.ctx, col = CLASS_COL[car.klass] || '#999'; UI.rr(x, y, 66, 40, 8); c.fillStyle = 'rgba(8,10,18,.85)'; c.fill(); c.lineWidth = 2; c.strokeStyle = col; c.stroke();
    UI.rr(x, y, 30, 40, 8); c.fillStyle = col; c.fill(); UI.text(car.klass, x + 15, y + 27, { size: car.klass.length > 1 ? 17 : 22, weight: 900, align: 'center', color: '#0b0d14', shadow: false });
    UI.text(String(car.pi), x + 48, y + 26, { size: 15, weight: 800, align: 'center', shadow: false });
  },

  /* ---------------- events hub ---------------- */
  evSel: 'race',
  events() {
    const c = UI.ctx, W = UI.W, sv = Save.d; UI.shade(0, .9, W * .95, .62);
    UI.title('EVENTS', 36, 74, 'Choose an event - medals pay bonus cash');
    UI.chip(W - 160 - 24 - (UI.measure(sv.rec.gold + ' / ' + EVENTS.length + ' GOLD', 18) + 56), 28, sv.rec.gold + ' / ' + EVENTS.length + ' GOLD', { icon: 'trophy', size: 18 });
    const cols = 4, cw = 292, ch = 126, gp = 12, x0 = 36, y0 = 118, MC = ['#555a66', '#d9915a', '#d5dae6', '#ffd24a'];
    EVENTS.forEach((e, i) => {
      const x = x0 + (i % cols) * (cw + gp), y = y0 + Math.floor(i / cols) * (ch + gp), sel = this.evSel === e.id, r = Events.rec(e.id);
      UI.panel(x, y, cw, ch, { r: 14, stroke: sel ? UI.C.gold : null, accent: sel ? UI.C.gold : MC[r.m], fill: sel ? 'rgba(48,58,92,.95)' : null });
      UI.icon(e.icon, x + 40, y + 42, 21, sel ? UI.C.gold : '#fff');
      UI.text(e.name.toUpperCase(), x + 76, y + 42, { size: 19, weight: 900, maxW: cw - 92 }); UI.text(e.area, x + 76, y + 64, { size: 13, color: UI.C.dim, shadow: false, maxW: cw - 92 });
      for (let k = 0; k < 3; k++) UI.icon('star', x + 30 + k * 26, y + 98, 10, k < r.m ? MC[r.m] : 'rgba(255,255,255,.16)');
      UI.text(r.v ? (e.unit === 'time' ? fmtTime(r.v) : e.unit === 'score' ? r.v.toLocaleString('en-US') : '#' + r.v) : 'not played', x + cw - 16, y + 104, { size: 16, weight: 700, align: 'right', color: r.v ? '#fff' : UI.C.dim, shadow: false });
      if (UI.tapped(x, y, cw, ch)) { this.evSel = e.id; A.click(); }
    });
    const e = Events.by[this.evSel] || EVENTS[0], r = Events.rec(e.id), by = y0 + 3 * (ch + gp) + 6;
    UI.panel(36, by, W - 72, 700 - by - 10 + 8, { r: 16, accent: UI.C.red }); UI.icon(e.icon, 78, by + 46, 26, UI.C.gold);
    UI.text(e.name.toUpperCase(), 122, by + 40, { size: 28, weight: 900 }); UI.text(e.area + '   -   ' + e.desc, 122, by + 70, { size: 16, color: UI.C.dim, shadow: false, maxW: W - 72 - 90 - 330 });
    UI.text('Pays up to ' + fmtMoney(Events.pay(e, 3) + (r.m < 3 ? 1500 * (3 - r.m) : 0)) + ' + XP   -   your car: ' + carById(sv.sel).name, 122, by + 96, { size: 15, color: UI.C.gold, shadow: false });
    if (UI.btn(W - 36 - 300, by + 12, 280, 70, 'START', { primary: true, icon: 'play', size: 28 }) || Input.hit('Enter')) { G.results = null; Events.start(e.id); }
    if (UI.btn(W - 160, 24, 130, 46, 'BACK', { icon: 'left', size: 18, skew: 8 }) || Input.hit('Escape')) { A.back(); goScene(G.eventsFrom === 'pause' ? 'pause' : 'menu'); }
  },

  /* ---------------- settings ---------------- */
  settings() {
    const c = UI.ctx, W = UI.W, S = Save.d.set; UI.shade(0, .88, W * .75, .5); UI.title('SETTINGS', 36, 78);
    let y = 130; const opt = (label, key, vals, apply) => {
      UI.text(label, 60, y + 34, { size: 20, weight: 800 }); let x = 360;
      vals.forEach(v => { const w = Math.max(96, UI.measure(String(v[1]), 15) + 34); if (UI.btn(x, y, w, 46, String(v[1]).toUpperCase(), { size: 15, sel: S[key] === v[0], skew: 8, color: S[key] === v[0] ? '#2b3a66' : null })) { S[key] = v[0]; Save.persist(); if (apply) apply(v[0]); } x += w + 10; }); y += 64;
    };
    opt('GRAPHICS', 'quality', [['auto', 'Auto'], ['low', 'Low'], ['med', 'Medium'], ['high', 'High']], () => { applyQuality(); });
    opt('SOUND FX', 'sound', [[true, 'On'], [false, 'Off']], () => A.setVol()); opt('MUSIC', 'music', [[true, 'On'], [false, 'Off']], () => A.setVol());
    opt('STEERING', 'ctl', [['buttons', 'Buttons'], ['wheel', 'Wheel'], ['tilt', 'Tilt']]);
    opt('SPEED UNIT', 'units', [['kmh', 'km/h'], ['mph', 'mph']]); opt('VIBRATION', 'haptic', [[true, 'On'], [false, 'Off']]);
    opt('WEATHER', 'weather', [['sunset', 'Sunset'], ['day', 'Day'], ['night', 'Night'], ['rain', 'Rain'], ['dynamic', 'Dynamic']], w => setWeather(w));
    opt('SHOW FPS', 'fps', [[true, 'On'], [false, 'Off']]);
    { const yy = y - 64; UI.text('SAFE MODE', 700, yy + 34, { size: 20, weight: 800 }); [[true, 'On'], [false, 'Off']].forEach((v, i) => { const on = Safe.mode === v[0]; if (UI.btn(880 + i * 110, yy, 100, 46, v[1].toUpperCase(), { size: 15, sel: on, skew: 8, color: on ? '#2b3a66' : null })) { A.click(); Safe.setMode(v[0]); applyQuality(); } });
      UI.text('Safe mode = low graphics + small world cache (turns on by itself after an unexpected close)', 400, y + 38, { size: 14, color: UI.C.dim, shadow: false }); }
    if (UI.btn(60, y + 6, 300, 52, this.confirmReset > 0 ? 'TAP AGAIN TO CONFIRM' : 'RESET PROGRESS', { color: this.confirmReset > 0 ? '#a00' : null, size: 16, skew: 8 })) { if (this.confirmReset > 0) { Save.reset(); refreshPlayerCar(); setShow(Save.d.sel); toast('Progress reset'); this.confirmReset = 0; } else this.confirmReset = 4; }
    this.confirmReset = Math.max(0, this.confirmReset - 1 / 60);
    UI.text('TZ Racing v2.2 — Xerox Racing', W - 40, UI.H - 24, { size: 14, color: UI.C.dim, align: 'right', shadow: false });
    if (UI.btn(W - 160, 24, 130, 46, 'BACK', { icon: 'left', size: 18, skew: 8 }) || Input.hit('Escape')) { A.back(); Save.persist(); goScene(G.settingsFrom === 'pause' ? 'pause' : 'menu'); G.settingsFrom = null; }
  },

  /* ---------------- records / challenges ---------------- */
  records() {
    const c = UI.ctx, W = UI.W, r = Save.d.rec; UI.shade(0, .88, W * .8, .55); UI.title('RECORDS', 36, 78, 'Your stats & challenges');
    UI.panel(36, 140, 430, 480, { r: 16 }); let y = 186;
    const st = [['Best lap', r.lap ? fmtTime(r.lap) : '-'], ['Races / wins', r.races + ' / ' + r.wins], ['Top speed', r.top + ' km/h'], ['Total drift', r.drift.toLocaleString('en-US')], ['Best drift', (r.bestDrift || 0).toLocaleString('en-US')],
      ['Coins collected', String(r.coins)], ['Distance', r.km.toFixed(1) + ' km'], ['Longest jump', r.air + ' s'], ['Cars owned', Save.d.owned.length + ' / ' + CARS.length], ['Level', String(Save.level())]];
    st.forEach(s => { UI.text(s[0], 60, y, { size: 18, color: UI.C.dim, shadow: false }); UI.text(s[1], 440, y, { size: 22, weight: 800, align: 'right' }); y += 42; });
    UI.panel(490, 140, W - 526, 480, { r: 16 }); this.recTab = this.recTab || 0;
    ['EVENT MEDALS', 'CHALLENGES'].forEach((t, i) => { if (UI.btn(510 + i * 190, 150, 180, 38, t, { size: 14, sel: this.recTab === i, skew: 8, color: this.recTab === i ? '#2b3a66' : null })) this.recTab = i; });
    let yy = 206;
    if (this.recTab === 0) {
      const MC = ['#555a66', '#d9915a', '#d5dae6', '#ffd24a'];
      EVENTS.forEach((e, i) => { const q = Events.rec(e.id), y = 214 + i * 34; UI.text(e.name, 516, y + 14, { size: 17, maxW: 220 }); for (let k = 0; k < 3; k++) UI.icon('star', 770 + k * 22, y + 8, 8, k < q.m ? MC[q.m] : 'rgba(255,255,255,.16)'); UI.text(q.v ? (e.unit === 'time' ? fmtTime(q.v) : e.unit === 'score' ? q.v.toLocaleString('en-US') : '#' + q.v) : '-', W - 60, y + 14, { size: 17, weight: 800, align: 'right', color: q.v ? UI.C.gold : UI.C.dim }); });
      UI.text('Gold medals: ' + r.gold + ' / ' + EVENTS.length + '    Events completed: ' + (r.evDone || 0), 516, 606, { size: 14, color: UI.C.dim, shadow: false });
    } else {
    yy = 216; UI.text('CHALLENGES', 516, yy, { size: 16, color: UI.C.dim, shadow: false }); yy += 14;
    CHALLENGES.forEach(ch => { const cur = r[ch.key] || 0, done = Save.d.done[ch.id]; if (yy > 606) return; UI.text(ch.t, 516, yy + 20, { size: 16, color: done ? UI.C.green : '#fff', maxW: W - 740 }); UI.bar(W - 360, yy + 8, 160, 8, cur / ch.n, done ? UI.C.green : UI.C.cyan); UI.text(done ? 'DONE' : fmtMoney(ch.r), W - 60, yy + 20, { size: 15, weight: 800, align: 'right', color: done ? UI.C.green : UI.C.gold }); yy += 29; });
    }
    UI.text('Online leaderboard: coming soon', 60, 650, { size: 15, color: UI.C.dim, shadow: false });
    if (UI.btn(W - 160, 24, 130, 46, 'BACK', { icon: 'left', size: 18, skew: 8 }) || Input.hit('Escape')) { A.back(); goScene('menu'); }
  },

  /* ---------------- full map ---------------- */
  map() {
    const c = UI.ctx, W = UI.W, Wd = G.W, v = G.veh, m = Wd.mapCanvas; c.fillStyle = 'rgba(4,7,14,.94)'; c.fillRect(0, 0, W, UI.H);
    const sz = 620, mx = (W - sz) / 2 - 150, my = 70; c.save(); UI.rr(mx - 8, my - 8, sz + 16, sz + 16, 16); c.fillStyle = '#0c1018'; c.fill(); c.strokeStyle = UI.C.line; c.stroke(); c.clip(); c.drawImage(m, mx, my, sz, sz);
    const toS = (x, z) => [mx + (x + WD.HALF) / (2 * WD.HALF) * sz, my + (z + WD.HALF) / (2 * WD.HALF) * sz];
    for (const p of Wd.pois) { const q = toS(p.x, p.z), sel = this.selPoi === p, col = 'rgb(' + p.col.map(k => Math.round(k * 255)).join(',') + ')'; c.beginPath(); c.arc(q[0], q[1], sel ? 14 : 10, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = sel ? 4 : 2; c.strokeStyle = '#fff'; c.stroke(); UI.icon(({ dealer: 'shop', garage: 'wrench', fuel: 'bolt', race: 'flag', climb: 'mount', summit: 'star', drift: 'drift', camp: 'pin', alpine: 'mount', dash: 'speed', strip: 'bolt' })[p.type], q[0], q[1], 7, '#10131c'); }
    if (v) { const q = toS(v.x, v.z); c.save(); c.translate(q[0], q[1]); c.rotate(-v.yaw + Math.PI); c.beginPath(); c.moveTo(0, 12); c.lineTo(9, -10); c.lineTo(0, -5); c.lineTo(-9, -10); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = UI.C.red; c.stroke(); c.restore(); }
    c.restore();
    // tap poi on map
    for (const q of Input.taps) { if (q.used) continue; let best = null, bd = 30 * 30; for (const p of Wd.pois) { const s = toS(p.x, p.z), d = (s[0] - q.x) ** 2 + (s[1] - q.y) ** 2; if (d < bd) { bd = d; best = p; } } if (best) { this.selPoi = best; q.used = true; A.click(); } }
    const px = mx + sz + 40, pw = W - px - 36; UI.title('ISLAND MAP', px, 122, 'Tap a location');
    { const half = (pw - 8) / 2; Wd.pois.forEach((p, i) => { const sel = this.selPoi === p, bx = px + (i % 2) * (half + 8), by = 190 + Math.floor(i / 2) * 50; if (UI.btn(bx, by, half, 42, p.name, { size: 14, sel, skew: 6, color: sel ? '#2b3a66' : null })) this.selPoi = p; }); }
    if (this.selPoi) {
      const can = G.mode === 'free' && G.mapReturn === 'play'; const d = v ? Math.round(Math.hypot(v.x - this.selPoi.x, v.z - this.selPoi.z)) : 0;
      if (UI.btn(px, UI.H - 116, pw, 64, can ? 'FAST TRAVEL' : 'FREE ROAM ONLY', { primary: can, disabled: !can, icon: 'pin', sub: d + ' m away', size: 22 })) { travelTo(this.selPoi); G.scene = 'play'; G.sceneT = 0; }
    }
    if (UI.btn(W - 160, 24, 130, 46, 'CLOSE', { icon: 'close', size: 18, skew: 8 }) || Input.hit('Escape') || Input.hit('KeyM')) { A.back(); G.scene = G.mapReturn || 'play'; G.sceneT = 0; }
  },

  /* ---------------- online multiplayer ---------------- */
  leaveSession() { Net.leave(); Net.close(); savePos(); clearMode(); G.hidePlayer = true; G.results = null; setupMenuScene(); goScene('menu'); },
  shareCode() {
    const rm = Net.room; if (!rm) return; const srv = Save.d.set.server || window.TZ_NET_SERVER || '', msg = 'Join my TZ Racing session!  Code: ' + rm.code + (srv ? '   Server: ' + srv : '');
    try { if (navigator.share) { navigator.share({ title: 'TZ Racing', text: msg }).catch(() => { }); return; } if (navigator.clipboard) { navigator.clipboard.writeText(msg).then(() => toast('Invite copied', UI.C.green), () => toast(msg, UI.C.gold)); return; } } catch (e) { }
    toast(msg, UI.C.gold);
  },
  online() {
    const c = UI.ctx, W = UI.W, S = Save.d.set, st = Net.statusText(), ready = !!Net.norm(S.server), busy = Net.status === 'connecting';
    UI.shade(0, .9, W * .85, .5); UI.title('ONLINE', 36, 78, 'Roam and race with friends in the same open world');
    const x = 36, y = 130; UI.panel(x, y, 570, 392, { r: 18, accent: UI.C.cyan });
    UI.text('YOUR PROFILE', x + 26, y + 40, { size: 15, color: UI.C.dim, shadow: false, spacing: 3 });
    const row = (ry, label, val, cb) => { UI.text(label, x + 26, ry + 32, { size: 17, weight: 800, color: UI.C.dim, shadow: false }); if (UI.btn(x + 150, ry, 394, 50, val, { size: 20, skew: 6 })) cb(); };
    row(y + 60, 'NAME', Net.myName(), () => Keyboard.open({ title: 'Your racing name', value: S.name, max: 14, allow: /[A-Za-z0-9 _.\-]/, cb: v => { if (v !== null) { v = Net.cleanName(v); if (v) { S.name = v; Save.persist(); if (Net.status === 'online') Net.send({ t: 'name', name: v }); } } } }));
    row(y + 122, 'SERVER', S.server ? S.server : (ready ? window.TZ_NET_SERVER : 'TAP TO SET'), () => Keyboard.open({ title: 'Server address', value: S.server, max: 70, allow: /[A-Za-z0-9.:\/\-_]/, hint: 'e.g.  my-server.onrender.com     or     ws://192.168.1.20:8080', cb: v => { if (v !== null) { S.server = v.trim(); Save.persist(); Net.close(); Net.connect(); } } }));
    UI.text('CAR', x + 26, y + 218, { size: 17, weight: 800, color: UI.C.dim, shadow: false }); UI.text(carById(Save.d.sel).name.toUpperCase(), x + 150, y + 218, { size: 24, weight: 900, maxW: 390 });
    UI.text('Change your car in the Dealership or Garage first.', x + 150, y + 242, { size: 14, color: UI.C.dim, shadow: false });
    c.beginPath(); c.arc(x + 36, y + 296, 8, 0, 7); c.fillStyle = st[1]; c.fill(); UI.text(st[0], x + 54, y + 302, { size: 17, weight: 700, color: st[1], maxW: 500, shadow: false });
    if (busy) { if (UI.btn(x + 26, y + 322, 200, 50, 'CANCEL', { size: 17, skew: 6 })) Net.close(); }
    else if (Net.status === 'error' || Net.status === 'off') { if (ready && UI.btn(x + 26, y + 322, 200, 50, 'RETRY', { size: 17, skew: 6, icon: 'reset' })) Net.connect(); }
    const bx = 646, bw = W - bx - 36, can = ready && !busy; let by = 130;
    if (UI.btn(bx, by, bw, 92, 'QUICK MATCH', { icon: 'globe', sub: 'Join the busiest public session', size: 28, primary: true, disabled: !can })) Net.go({ t: 'quick' }); by += 104;
    if (UI.btn(bx, by, bw, 92, 'PRIVATE SESSION', { icon: 'users', sub: 'Create a session and share the code', size: 28, disabled: !can })) Net.go({ t: 'create', pub: false }); by += 104;
    if (UI.btn(bx, by, bw, 92, 'JOIN WITH CODE', { icon: 'pin', sub: 'Type the 4-letter code from a friend', size: 28, disabled: !can })) Keyboard.open({ title: 'Session code', value: '', max: 4, upper: true, allow: /[A-Za-z0-9]/, hint: 'The 4 letters shown on your friend\'s Players screen', cb: v => { if (v && v.length === 4) Net.go({ t: 'join', code: v }); else if (v) toast('The code has 4 characters', UI.C.gold); } }); by += 104;
    if (!ready) UI.text('Set the server address first (SERVER button).', bx, by + 14, { size: 17, weight: 700, color: UI.C.gold, shadow: false });
    else if (Net.status === 'online') UI.text(Net.on + (Net.on === 1 ? ' player' : ' players') + ' online on this server', bx, by + 14, { size: 17, weight: 700, color: UI.C.green, shadow: false });
    const hy = 556; UI.text('HOW IT WORKS', x, hy, { size: 15, color: UI.C.dim, shadow: false, spacing: 3 });
    ['Everyone drives their own car; your friends appear in the same open world (up to 8 players).',
     'The host (star) starts a circuit race from the RACE flag or from Pause > Players. Cash and XP are paid by finishing position.',
     'You need a TZ Racing server (server/README.md): free hosting on Render.com, or run it on a PC for players on the same Wi-Fi.'].forEach((t, i) => UI.text(t, x, hy + 30 + i * 26, { size: 16, weight: 600, color: '#c6ccdc', shadow: false, maxW: W - 72 }));
    if (UI.btn(W - 160, 24, 130, 46, 'BACK', { icon: 'left', size: 18, skew: 8 }) || Input.hit('Escape')) { A.back(); Net.close(); Save.persist(); goScene('menu'); }
  },
  players() {
    const c = UI.ctx, W = UI.W, rm = Net.room; if (!rm) { G.scene = G.playersFrom || 'play'; return; }
    c.fillStyle = 'rgba(4,7,14,.72)'; c.fillRect(0, 0, W, UI.H);
    const px = W / 2 - 430, py = 30, pw = 860, ph = 660, host = Net.host(), racing = rm.state === 'race'; UI.panel(px, py, pw, ph, { r: 20, accent: UI.C.cyan });
    UI.text('SESSION CODE', px + 28, py + 40, { size: 15, color: UI.C.dim, spacing: 3, shadow: false });
    UI.text(rm.code, px + 28, py + 106, { size: 72, weight: 900, color: UI.C.gold, spacing: 10 });
    UI.text((rm.pub ? 'PUBLIC' : 'PRIVATE') + '   •   ' + Net.count() + ' / ' + rm.max + ' PLAYERS   •   ' + Math.round(Net.rtt) + ' ms', px + 28, py + 134, { size: 16, color: UI.C.dim, shadow: false });
    if (UI.btn(px + pw - 248, py + 28, 220, 50, 'SHARE CODE', { icon: 'chat', size: 17, skew: 6 })) this.shareCode();
    const list = [{ me: true, id: Net.id, name: Net.myName(), car: G.veh ? G.veh.spec : carById(Save.d.sel), has: true }];
    for (const r of [...Net.remotes.values()].sort((a, b) => a.id - b.id)) list.push({ me: false, id: r.id, name: r.name, car: r.veh.spec, has: r.has });
    const y0 = py + 158, rh = 41; c.save(); UI.rr(px + 20, y0 - 6, pw - 40, 8 * rh + 8, 12); c.fillStyle = 'rgba(0,0,0,.25)'; c.fill(); c.restore();
    list.forEach((p, i) => {
      const y = y0 + i * rh; if (p.me) { c.fillStyle = 'rgba(227,18,26,.2)'; c.fillRect(px + 24, y, pw - 48, rh - 3); }
      if (rm.host === p.id) UI.icon('star', px + 46, y + 19, 12, UI.C.gold);
      UI.text(p.name + (p.me ? '   (YOU)' : ''), px + 74, y + 27, { size: 20, weight: 800, maxW: 330 });
      UI.text(p.car.name + '   •   ' + p.car.klass, px + 420, y + 26, { size: 15, color: UI.C.dim, shadow: false, maxW: 220 });
      if (!p.me && !racing && G.mode === 'free' && p.has && UI.btn(px + pw - 170, y + 2, 130, rh - 8, 'GO TO', { size: 15, skew: 6 })) { Net.teleportTo(p.id); }
    });
    // session settings (host edits, everybody sees)
    const sy = y0 + 8 * rh + 18, cf = rm.cfg, WXN = { sunset: 'Sunset', day: 'Day', night: 'Night', rain: 'Rain' }, WXL = ['sunset', 'day', 'night', 'rain'];
    UI.text(host ? 'RACE SETTINGS' : 'RACE SETTINGS  (host only)', px + 28, sy, { size: 14, color: UI.C.dim, spacing: 3, shadow: false });
    const dis = !host || racing; let gx = px + 24;
    UI.text('LAPS', gx, sy + 44, { size: 16, weight: 800, color: UI.C.dim, shadow: false }); gx += 64;
    if (UI.btn(gx, sy + 14, 50, 44, '-', { size: 26, skew: 6, disabled: dis || cf.laps <= 1 })) Net.send({ t: 'cfg', laps: cf.laps - 1 }); UI.text(String(cf.laps), gx + 76, sy + 46, { size: 28, weight: 900, align: 'center' });
    if (UI.btn(gx + 102, sy + 14, 50, 44, '+', { size: 26, skew: 6, disabled: dis || cf.laps >= 5 })) Net.send({ t: 'cfg', laps: cf.laps + 1 }); gx += 190;
    if (UI.btn(gx, sy + 14, 230, 44, 'WEATHER  ' + (WXN[cf.wx] || cf.wx).toUpperCase(), { size: 16, skew: 6, disabled: dis })) Net.send({ t: 'cfg', wx: WXL[(WXL.indexOf(cf.wx) + 1) % WXL.length] }); gx += 246;
    if (UI.btn(gx, sy + 14, 230, 44, 'CAR CONTACT  ' + (cf.col ? 'ON' : 'OFF'), { size: 16, skew: 6, disabled: dis })) Net.send({ t: 'cfg', col: !cf.col });
    // bottom buttons
    const by = py + ph - 86;
    if (racing) UI.btn(px + 24, by, 330, 62, 'RACE IN PROGRESS', { size: 20, disabled: true });
    else if (host) { const few = Net.count() < 2; if (UI.btn(px + 24, by, 330, 62, 'START RACE', { icon: 'flag', size: 22, primary: true, disabled: few, sub: few ? 'Waiting for more players' : null })) { Net.requestRace(); } }
    else UI.btn(px + 24, by, 330, 62, 'HOST STARTS THE RACE', { size: 17, disabled: true });
    if (UI.btn(px + 370, by, 230, 62, 'LEAVE SESSION', { icon: 'close', size: 18, color: '#8a1a1a' })) this.leaveSession();
    if (UI.btn(px + 616, by, 220, 62, 'BACK', { icon: 'left', size: 20 }) || Input.hit('Escape')) { A.back(); G.scene = G.playersFrom || 'play'; G.sceneT = 0; }
  },

  /* ---------------- pause / results ---------------- */
  pause() {
    const c = UI.ctx, W = UI.W; c.fillStyle = 'rgba(4,7,14,.62)'; c.fillRect(0, 0, W, UI.H);
    UI.text('PAUSED', W / 2, 150, { size: 64, weight: 900, align: 'center' }); const x = W / 2 - 190; let y = 190;
    const b = (t, ic, f, p) => { if (UI.btn(x, y, 380, 58, t, { icon: ic, primary: p, size: 22 })) f(); y += 66; };
    b('RESUME', 'play', () => { G.scene = 'play'; G.sceneT = 0; }, true);
    const onl = Net.active(), orace = onl && G.race && G.race.online;
    if (onl) b('PLAYERS  (' + Net.count() + ')', 'users', () => { G.playersFrom = 'pause'; goScene('players'); });
    else if (G.mode !== 'free') b('RESTART', 'reset', () => Events.restart()); else b('EVENTS', 'flag', () => { G.eventsFrom = 'pause'; goScene('events'); });
    if (orace) b('LEAVE RACE', 'flag', () => Net.quitRace());
    b('MAP', 'map', () => { G.mapReturn = 'pause'; goScene('map'); });
    b('SETTINGS', 'gear', () => { G.settingsFrom = 'pause'; goScene('settings'); });
    b(onl ? 'LEAVE SESSION' : G.mode === 'free' ? 'SAVE & EXIT TO MENU' : 'QUIT TO MENU', 'close', () => { if (onl) this.leaveSession(); else { savePos(); clearMode(); G.hidePlayer = true; setupMenuScene(); goScene('menu'); } });
    if (Input.hit('Escape') || Input.hit('KeyP')) { G.scene = 'play'; G.sceneT = 0; }
  },
  results() {
    const c = UI.ctx, W = UI.W, r = G.results; if (!r) return; c.fillStyle = 'rgba(4,7,14,.74)'; c.fillRect(0, 0, W, UI.H);
    const x = W / 2 - 330; UI.panel(x, 60, 660, 560, { r: 20 });
    if (r.kind === 'race') {
      UI.text(r.elim ? (r.pos === 1 ? 'LAST ONE STANDING!' : 'ELIMINATED') : r.pos === 1 ? 'VICTORY!' : 'RACE COMPLETE', W / 2, 130, { size: 52, weight: 900, align: 'center', color: r.pos === 1 ? UI.C.gold : '#fff' });
      UI.text('YOU FINISHED  ' + r.pos + (['st', 'nd', 'rd'][r.pos - 1] || 'th') + '  OF ' + r.N, W / 2, 168, { size: 22, align: 'center', color: UI.C.dim });
      r.rows.slice(0, 8).forEach((w, i) => { const y = 200 + i * 31; if (w.me) { c.fillStyle = 'rgba(227,18,26,.22)'; c.fillRect(x + 20, y - 4, 620, 30); } UI.text(String(i + 1), x + 40, y + 18, { size: 18, weight: 800, color: UI.C.gold }); UI.text(w.name, x + 80, y + 18, { size: 18 }); UI.text(w.car, x + 280, y + 18, { size: 15, color: UI.C.dim, shadow: false }); UI.text(w.t ? fmtTime(w.t) : (w.lbl || 'DNF'), x + 620, y + 18, { size: 18, weight: 700, align: 'right' }); });
    } else if (r.kind === 'ev') {
      UI.text(r.failed ? 'TIME UP' : ['TOO SLOW', 'BRONZE', 'SILVER', 'GOLD'][r.medal] + (r.medal ? ' MEDAL' : ''), W / 2, 112, { size: 48, weight: 900, align: 'center', color: r.failed ? '#ff6a5a' : ['#999', '#d9915a', '#d5dae6', '#ffd24a'][r.medal] });
      UI.text(r.name.toUpperCase(), W / 2, 146, { size: 18, align: 'center', color: UI.C.dim, shadow: false });
      for (let i = 0; i < 3; i++) UI.icon('star', W / 2 - 70 + i * 70, 190, 26, i < r.medal ? ['#d9915a', '#d5dae6', '#ffd24a'][r.medal - 1] : 'rgba(255,255,255,.15)');
      UI.text(r.bigLabel, W / 2, 252, { size: 16, align: 'center', color: UI.C.dim }); UI.text(r.big, W / 2, 318, { size: 64, weight: 900, align: 'center', maxW: 600 });
      UI.text('BEST  ' + r.best + (r.rec ? '   NEW RECORD!' : ''), W / 2, 352, { size: 21, align: 'center', color: r.rec ? UI.C.gold : UI.C.dim });
      let yy = 384; for (const l of r.lines) { UI.text(l, W / 2, yy, { size: 15, align: 'center', color: UI.C.dim, shadow: false, maxW: 620 }); yy += 22; }
      r.extra.forEach((e2, i) => { UI.text(e2[0], W / 2 - 150 + i * 300 * 0, yy + 14 + i * 26, { size: 15, color: UI.C.dim, shadow: false }); UI.text(e2[1], W / 2 + 150, yy + 14 + i * 26, { size: 20, weight: 800, align: 'right' }); });
    } else {
      UI.text(['TOO SLOW', 'BRONZE', 'SILVER', 'GOLD'][r.medal] + (r.medal ? ' MEDAL' : ''), W / 2, 130, { size: 50, weight: 900, align: 'center', color: ['#999', '#d9915a', '#d5dae6', '#ffd24a'][r.medal] });
      for (let i = 0; i < 3; i++) UI.icon('star', W / 2 - 70 + i * 70, 200, 28, i < r.medal ? ['#d9915a', '#d5dae6', '#ffd24a'][r.medal - 1] : 'rgba(255,255,255,.15)');
      UI.text('TIME', W / 2, 270, { size: 16, align: 'center', color: UI.C.dim }); UI.text(fmtTime(r.t), W / 2, 330, { size: 70, weight: 900, align: 'center' });
      UI.text('BEST  ' + fmtTime(r.pb) + (r.rec ? '   NEW RECORD!' : ''), W / 2, 368, { size: 22, align: 'center', color: r.rec ? UI.C.gold : UI.C.dim });
      UI.text('GOLD ' + fmtTime(r.gold) + '   SILVER ' + fmtTime(r.silver) + '   BRONZE ' + fmtTime(r.bronze), W / 2, 410, { size: 16, align: 'center', color: UI.C.dim, shadow: false });
    }
    UI.chip(W / 2 - 150, 470, '+' + fmtMoney(r.cash), { icon: 'coin', size: 24 }); UI.chip(W / 2 + 10, 470, '+' + r.xp + ' XP', { size: 22, color: UI.C.cyan });
    if (r.online) {
      if (UI.btn(x + 20, 530, 300, 62, 'BACK TO SESSION', { icon: 'play', size: 20, primary: true }) || Input.hit('Enter')) Net.backToSession();
      if (UI.btn(x + 340, 530, 300, 62, 'LEAVE SESSION', { icon: 'close', size: 20 })) { G.results = null; this.leaveSession(); }
      return;
    }
    if (UI.btn(x + 20, 530, 200, 62, 'RETRY', { icon: 'reset', size: 20, primary: true })) { if (r.kind === 'race') startRace(r.elim ? { elim: true } : null); else if (r.kind === 'climb') startClimb(r.ev); else Events.start(r.id); }
    if (UI.btn(x + 230, 530, 200, 62, 'EVENTS', { icon: 'flag', size: 20 })) { G.results = null; G.hudHide = false; G.eventsFrom = 'menu'; clearMode(); G.hidePlayer = true; setupMenuScene(); goScene('events'); }
    if (UI.btn(x + 440, 530, 200, 62, 'CONTINUE', { icon: 'play', size: 20 })) { G.results = null; G.hudHide = false; startFree(Save.d.pos); }
  }
};

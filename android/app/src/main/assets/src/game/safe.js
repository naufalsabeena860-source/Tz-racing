/* TZ Racing :: game/safe.js — stability layer
   - crash-loop guard: if the previous start never reached a healthy state the game starts in SAFE MODE (low graphics)
   - error guard: exceptions in one subsystem never stop the frame loop; repeated errors trigger staged recovery
   - NaN / out-of-world guard for every vehicle, stuck detection, memory budgets */
'use strict';

const Safe = {
  key: 'tzracing2_health', mode: false, crashes: 0, errs: [], strikes: 0, errTotal: 0, lastErr: '', uptime: 0, healthy: false, stuckT: 0, stuckMsgT: 0, dyn: 1, dynT: 0, goodT: 0,
  _read() { try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch (e) { return {}; } },
  _write(o) { try { localStorage.setItem(this.key, JSON.stringify(o)); } catch (e) {} },

  /* call once, as early as possible */
  init() {
    const h = this._read(); let c = h.crashes || 0;
    if (h.state === 'booting' || h.state === 'running') c++;            // the previous session ended without a clean pause / exit
    this.crashes = c; this.mode = c >= 1 && !h.off; this.off = !!h.off;
    this._write({ state: 'booting', crashes: c, off: this.off });
  },
  setMode(on) { this.mode = on; this.off = !on; this.crashes = on ? Math.max(1, this.crashes) : 0; this._write({ state: 'running', crashes: this.crashes, off: this.off }); },
  /* the renderer / world limits that depend on safe mode */
  limits() { return this.mode ? { cache: 60, props: 34, bots: 3, traffic: 2 } : { cache: 130, props: 70, bots: 7, traffic: 4 }; },

  /* every frame */
  tick(dt) {
    if (!G.loaded) return;
    this.uptime += dt;
    if (!this.healthy && this.uptime > 3) { this.healthy = true; this._write({ state: 'running', crashes: this.crashes, off: this.off }); }
    if (this.crashes && this.uptime > 60 && G.fps > 12) { this.crashes = 0; this._write({ state: 'running', crashes: 0, off: this.off }); }   // a healthy minute clears the crash counter
  },
  /* app goes to background / closes normally */
  clean() { this._write({ state: 'ok', crashes: this.uptime > 60 ? 0 : this.crashes, off: this.off }); },
  resumed() { this._write({ state: 'running', crashes: this.crashes, off: this.off }); },

  guard(label, fn) { try { return fn(); } catch (e) { this.report(label, e); } },
  report(label, e) {
    const now = performance.now(); this.errTotal++; this.lastErr = label + ': ' + ((e && e.message) || e);
    try { console.error('[TZ]', this.lastErr, e && e.stack); } catch (x) {}
    this.errs.push(now); while (this.errs.length && now - this.errs[0] > 5000) this.errs.shift();
    if (this.errs.length >= 12) { this.errs.length = 0; this.recover(); }
  },
  /* staged recovery when subsystems keep throwing */
  recover() {
    this.strikes++;
    try { Save.persist(); } catch (e) {}
    try {
      if (this.strikes === 1) { G.bots = []; G.traffic = []; if (G.scene === 'play') resetVeh(); toast('Recovered from an error', UI.C.gold); }
      else if (this.strikes === 2) { this.mode = true; G.R.setQuality('low'); Particles.setMax('low'); setupMenuScene(); toast('Safe mode enabled', UI.C.gold); }
      else { location.reload(); }
    } catch (e) { try { location.reload(); } catch (x) {} }
  },

  /* ----- vehicles ----- */
  vehOK(v) {
    if (!v) return true;
    const s = v.x + v.y + v.z + v.speed + v.yaw + v.vx + v.vz + v.vy + v.pitch + v.roll;
    return isFinite(s) && v.y > -60 && v.y < 1200 && Math.abs(v.x) < WD.HALF * 1.6 && Math.abs(v.z) < WD.HALF * 1.6;
  },
  fixPlayer(v) {
    if (!isFinite(v.x + v.z + v.yaw)) { v.x = -190; v.z = 820; v.yaw = Math.PI / 2; }
    if (!isFinite(v.y)) v.y = G.W.groundY(v.x, v.z) + 1;
    resetVeh();
    if (!isFinite(v.rpm)) v.rpm = .2; v.nitro = isFinite(v.nitro) ? v.nitro : 1;
  },
  fixAI(b) {
    const r = G.W.roads.circ, i = (isFinite(b.ai_i) ? b.ai_i : 0) % r.n;
    placeVeh(b, r.x[i], r.z[i], Math.atan2(r.tx[i], r.tz[i]), G.W); b.ai_i = i;
  },
  checkVehicles() {
    const v = G.veh;
    if (v && !this.vehOK(v)) { this.report('vehicle', 'player state invalid (' + v.x + ',' + v.y + ',' + v.z + ')'); this.fixPlayer(v); }
    for (const b of G.bots) if (!this.vehOK(b)) this.fixAI(b);
    for (const t of G.traffic) if (!this.vehOK(t)) this.fixAI(t);
  },
  /* holding gas but not moving for a long time: offer / perform a reset */
  stuck(v, dt) {
    if (G.scene !== 'play' || !v.in || (G.race && G.race.state === 'countdown') || (G.climb && G.climb.state === 'countdown')) { this.stuckT = 0; return; }
    this.stuckMsgT -= dt;
    if (v.in.gas > .5 && v.speed < .8 && !v.air) this.stuckT += dt; else this.stuckT = Math.max(0, this.stuckT - dt * 2);
    if (this.stuckT > 5 && this.stuckMsgT <= 0) { toast('Stuck? Tap the reset button (R)', UI.C.gold); this.stuckMsgT = 20; }
    if (this.stuckT > 14) { this.stuckT = 0; resetVeh(); }
  },

  /* ----- dynamic resolution: first tool against low frame rate, before dropping a whole quality tier ----- */
  adapt() {
    const R = G.R; if (!R || !G.loaded || G.scene !== 'play') { this.goodT = 0; return; }
    if (G.fps < 27) {
      this.goodT = 0; this.slow = (this.slow || 0) + 1;
      if (this.slow >= 2) {
        this.slow = 0;
        if (this.dyn > .66) { this.dyn = Math.max(.64, this.dyn - .12); R.dyn = this.dyn; }
        else if (Save.d.set.quality === 'auto') { const o = ['high', 'med', 'low'], i = o.indexOf(R.qName); if (i < 2) { R.setQuality(o[i + 1]); Particles.setMax(o[i + 1]); this.dyn = R.dyn = .9; toast('Graphics adjusted: ' + o[i + 1].toUpperCase()); } }
      }
    } else if (G.fps > 56) { this.slow = 0; this.goodT++; if (this.goodT >= 8 && this.dyn < 1) { this.dyn = Math.min(1, this.dyn + .08); R.dyn = this.dyn; this.goodT = 0; } }
    else { this.slow = 0; this.goodT = 0; }
  }
};

/* TZ Racing :: game/audio.js — fully synthesised audio (engine, tyres, nitro, wind, music, UI) — no files needed */
'use strict';

/* shared by the HUD and the engine sound */
function gearRpm(v) {
  const r = clamp(v.speed / v.st.maxV, 0, 1.3), xg = Math.min(r, 1) * 6, gear = Math.min(5, Math.floor(xg)), f = xg - gear;
  v.rpm = .2 + .8 * (f * .85 + .15 * v.in.gas); v.gear = gear + 1;
}
const A = {
  ctx: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    let x; try { x = this.ctx = new C(); } catch (e) { return; }
    const S = Save.d.set;
    this.master = x.createGain(); this.master.gain.value = S.sound ? .9 : 0; this.master.connect(x.destination);
    const nb = x.createBuffer(1, x.sampleRate, x.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.nb = nb;
    const noise = (type, f, q) => { const s = x.createBufferSource(); s.buffer = nb; s.loop = true; const fl = x.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1; const g = x.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.master); s.start(); return { g, fl }; };
    this.o1 = x.createOscillator(); this.o1.type = 'sawtooth'; this.o2 = x.createOscillator(); this.o2.type = 'square'; this.o3 = x.createOscillator(); this.o3.type = 'triangle';
    this.ef = x.createBiquadFilter(); this.ef.type = 'lowpass'; this.ef.frequency.value = 600; this.eg = x.createGain(); this.eg.gain.value = 0;
    this.o1.connect(this.ef); this.o2.connect(this.ef); this.o3.connect(this.ef); this.ef.connect(this.eg); this.eg.connect(this.master); this.o1.start(); this.o2.start(); this.o3.start();
    this.wind = noise('bandpass', 700, .6); this.sq = noise('bandpass', 2300, 9); this.nit = noise('highpass', 1800, .7); this.dirt = noise('lowpass', 500, .7);
    this.mg = x.createGain(); this.mg.gain.value = S.music ? .13 : 0; this.mg.connect(this.master);
    this.step = 0; this.next = x.currentTime + .1; setInterval(() => this.seq(), 40);
  },
  setVol() { if (!this.ctx) return; const S = Save.d.set; this.master.gain.value = S.sound ? .9 : 0; this.mg.gain.value = S.music ? .13 : 0; },
  midi: m => 440 * Math.pow(2, (m - 69) / 12),
  tone(f, t, d, type, vol, dest) {
    const x = this.ctx; if (!x) return; const o = x.createOscillator(), g = x.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + d + .05);
  },
  hit(t, d, f, vol, type, dest) {
    const x = this.ctx; if (!x) return; const s = x.createBufferSource(); s.buffer = this.nb; const fl = x.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
    const g = x.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(dest || this.master); s.start(t); s.stop(t + d + .02);
  },
  seq() {
    const x = this.ctx; if (!x || !Save.d.set.music || document.hidden) { if (x) this.next = Math.max(this.next, x.currentTime); return; }
    const BASS = [45, 45, 48, 45, 52, 45, 43, 45, 45, 45, 48, 45, 50, 48, 43, 41], LEAD = [69, 0, 72, 0, 76, 0, 72, 0, 69, 0, 72, 76, 81, 0, 76, 0];
    const sd = 60 / (this.bpm || 112) / 4;
    while (this.next < x.currentTime + .2) {
      const s = this.step % 16, t = this.next, bar = (this.step >> 4) % 4;
      this.tone(this.midi(BASS[s] - (bar === 3 && s > 7 ? 2 : 0)), t, sd * 1.6, 'sawtooth', .35, this.mg);
      if (LEAD[s] && (bar % 2 === 1 || s > 7)) this.tone(this.midi(LEAD[s] + 12), t, sd * 2, 'triangle', .22, this.mg);
      if (s % 4 === 0) { const o = x.createOscillator(), g = x.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + .12); g.gain.setValueAtTime(.8, t); g.gain.exponentialRampToValueAtTime(.001, t + .15); o.connect(g); g.connect(this.mg); o.start(t); o.stop(t + .2); }
      if (s % 4 === 2) this.hit(t, .04, 7000, .25, 'highpass', this.mg);
      if (s === 4 || s === 12) this.hit(t, .12, 1800, .35, 'bandpass', this.mg);
      this.next += sd; this.step++;
    }
  },
  engine(v, live) {
    if (v && live) gearRpm(v);                       // gear + rpm for the HUD even when audio is off / not unlocked yet
    const x = this.ctx; if (!x) return; const t = x.currentTime;
    if (!v || !live) { this.eg.gain.setTargetAtTime(0, t, .1); this.wind.g.gain.setTargetAtTime(0, t, .1); this.sq.g.gain.setTargetAtTime(0, t, .05); this.nit.g.gain.setTargetAtTime(0, t, .1); this.dirt.g.gain.setTargetAtTime(0, t, .1); return; }
    const r = clamp(v.speed / v.st.maxV, 0, 1.3), gear = v.gear - 1, rpm = v.rpm;
    const hyper = v.spec.type === 'hyper', base = (hyper ? 52 : 38) + rpm * (hyper ? 120 : 88) + gear * 5;
    this.o1.frequency.setTargetAtTime(base, t, .05); this.o2.frequency.setTargetAtTime(base * 1.505, t, .05); this.o3.frequency.setTargetAtTime(base * (hyper ? 2.02 : .5), t, .05);
    this.ef.frequency.setTargetAtTime(260 + rpm * 1500 + v.in.gas * 600, t, .08);
    this.eg.gain.setTargetAtTime(.05 + .08 * v.in.gas + .02 * rpm, t, .08);
    this.wind.g.gain.setTargetAtTime(Math.min(.14, r * r * .12), t, .1);
    this.sq.g.gain.setTargetAtTime(clamp((v.slip - 3.2) / 9, 0, 1) * .1 * (v.speed > 8 && !v.air && v.surf === 'road' ? 1 : 0), t, .05);
    this.dirt.g.gain.setTargetAtTime(v.surf !== 'road' && !v.air ? Math.min(.12, v.speed * .004) : 0, t, .1);
    this.nit.g.gain.setTargetAtTime(v.nitroOn ? .11 : 0, t, .06);
  },
  beep(f, d) { if (this.ctx) this.tone(f, this.ctx.currentTime, d || .18, 'sine', .35); },
  coin() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(988, t, .1, 'square', .12); this.tone(1319, t + .08, .18, 'square', .12); },
  cash() { if (!this.ctx) return; const t = this.ctx.currentTime; [0, .07, .14].forEach((d, i) => this.tone(880 * Math.pow(1.26, i), t + d, .12, 'triangle', .16)); },
  crash(p) { if (!this.ctx) return; const t = this.ctx.currentTime; this.hit(t, .35, 700, clamp(p / 14, .2, 1), 'lowpass'); },
  click() { if (this.ctx) this.tone(660, this.ctx.currentTime, .06, 'triangle', .18); },
  back() { if (this.ctx) this.tone(440, this.ctx.currentTime, .07, 'triangle', .16); },
  fanfare() { if (!this.ctx) return; const t = this.ctx.currentTime; [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * .11, .3, 'square', .12)); },
  whoosh() { if (this.ctx) this.hit(this.ctx.currentTime, .5, 1200, .3, 'bandpass'); }
};

/* TZ Racing :: game/save.js — persistent profile, economy, challenges (localStorage, always try/catch) */
'use strict';

const SAVE_KEY = 'tzracing2_profile';
const DEF = {
  cash: 12000, xp: 0, owned: ['nova'], sel: 'nova', look: {}, paints: [0, 1, 2, 3], rims: [0], up: {},
  rec: { lap: 0, climb: {}, climbX: {}, ev: {}, gold: 0, medals: 0, evDone: 0, top: 0, drift: 0, races: 0, wins: 0, coins: 0, km: 0, air: 0, summit: 0, bought: 0 },
  done: {}, bonusDay: '', pos: null,
  set: { name: '', server: '', quality: 'auto', sound: true, music: true, weather: 'sunset', ctl: 'buttons', units: 'kmh', haptic: true, laps: 3, bots: 5, assist: true, cam: 0 }
};
const Save = {
  d: null,
  load() {
    let s = null; try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) {}
    const d = JSON.parse(JSON.stringify(DEF));
    if (s) for (const k in d) if (s[k] !== undefined) d[k] = (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) ? Object.assign(d[k], s[k]) : s[k];
    if (!d.set.name) d.set.name = 'Racer' + (100 + Math.floor(Math.random() * 900));
    this.d = d; return d;
  },
  persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.d)); } catch (e) {} },
  reset() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} this.load(); },
  get cash() { return this.d.cash; },
  add(n) { this.d.cash = Math.max(0, Math.round(this.d.cash + n)); },
  lookOf(id) { const l = this.d.look[id] || (this.d.look[id] = { paint: carById(id).paint, rim: 0 }); return l; },
  upOf(id) { return this.d.up[id] || (this.d.up[id] = { eng: 0, tur: 0, tyr: 0, brk: 0 }); },
  level() { let l = 1; while (this.d.xp >= this.xpFor(l + 1)) l++; return l; },
  xpFor(l) { return Math.round(300 * Math.pow(l - 1, 1.55)); },
  addXp(n) { const a = this.level(); this.d.xp += Math.round(n); const b = this.level(); if (b > a) { const bonus = 1500 * b; this.add(bonus); return { level: b, bonus }; } return null; },
  upCost(id, key) { const c = carById(id), lv = this.upOf(id)[key]; if (lv >= 5) return 0; const base = { eng: 3000, tur: 2000, tyr: 2200, brk: 1800 }[key]; return Math.round(base * (lv + 1) * (1 + c.price / 70000) / 50) * 50; },
  daily() { const t = new Date().toISOString().slice(0, 10); if (this.d.bonusDay !== t) { this.d.bonusDay = t; return 1000 + 250 * Math.min(10, this.level()); } return 0; },
  buy(id) { const c = carById(id); if (this.d.owned.includes(id) || this.d.cash < c.price) return false; this.d.cash -= c.price; this.d.owned.push(id); this.d.rec.bought++; this.persist(); return true; }
};
const CHALLENGES = [
  { id: 'coins25', t: 'Collect 25 coins', key: 'coins', n: 25, r: 2000 },
  { id: 'coins100', t: 'Collect 100 coins', key: 'coins', n: 100, r: 6000 },
  { id: 'summit', t: 'Reach the mountain summit', key: 'summit', n: 1, r: 5000 },
  { id: 'win1', t: 'Win a circuit race', key: 'wins', n: 1, r: 4000 },
  { id: 'win5', t: 'Win 5 races', key: 'wins', n: 5, r: 15000 },
  { id: 'drift5k', t: 'Score 5,000 total drift points', key: 'drift', n: 5000, r: 4000 },
  { id: 'air', t: 'Make a 40-jump... 3 s airtime', key: 'air', n: 3, r: 3000, f: 1 },
  { id: 'buy', t: 'Buy a car in the dealership', key: 'bought', n: 1, r: 2500 },
  { id: 'km50', t: 'Drive 50 km', key: 'km', n: 50, r: 7000 },
  { id: 'gold1', t: 'Win a gold medal in any event', key: 'gold', n: 1, r: 5000 },
  { id: 'gold5', t: 'Win gold in 5 different events', key: 'gold', n: 5, r: 20000 },
  { id: 'ev10', t: 'Complete 10 events', key: 'evDone', n: 10, r: 8000 },
  { id: 'speed300', t: 'Reach 300 km/h', key: 'top', n: 300, r: 10000 }
];
CHALLENGES[6].t = 'Stay airborne for 3 seconds';

/* TZ Racing :: cars/mods.js — drop-in car mods.
   A car mod is a small .js file in mods/cars/ made by  tools/glb_to_mod.py  from any .glb (glTF 2.0) model you have the rights to use.
   mods/manifest.js lists the files to load.  Mod cars show up in the dealership like built-in cars and can be bought, painted and raced. */
'use strict';

const TZMods = {
  manifest: [], pending: [], loaded: [], failed: [],
  addCar(def) { this.pending.push(def); },

  /* load every file named in mods/manifest.js (called once at boot, before Save.load) */
  async loadAll() {
    const list = (window.TZ_MOD_MANIFEST || []).slice(0, 40);
    for (const f of list) {
      await new Promise(res => {
        const sc = document.createElement('script'); sc.src = 'mods/' + f;
        sc.onload = () => { this.loaded.push(f); res(); }; sc.onerror = () => { this.failed.push(f); console.warn('[mods] could not load', f); res(); };
        document.head.appendChild(sc);
      });
    }
    for (const d of this.pending) { try { this.register(d); } catch (e) { this.failed.push(d && d.id); console.warn('[mods] bad car mod', d && d.id, e); } }
    this.pending = [];
    CARS.sort((a, b) => a.price - b.price);
  },
  register(d) {
    if (!d || !d.id || !d.parts || CARS.some(c => c.id === d.id)) throw new Error('invalid or duplicate car mod');
    const num = (v, a, b, def) => clamp(isFinite(+v) ? +v : def, a, b);
    const spec = {
      id: String(d.id).replace(/[^a-z0-9_]/gi, '').toLowerCase().slice(0, 24), name: String(d.name || d.id).slice(0, 22), cls: String(d.cls || 'Custom').slice(0, 22), type: 'mod', mod: d,
      L: num(d.L, 2, 9, 4.5), W: num(d.W, 1.2, 3.2, 1.9), roof: num(d.roof, .8, 3.5, 1.3), belt: num(d.belt, .5, 2, .9), deck: .95, hood: .8, nose: .6, tail: .9,
      wing: 0, haunch: 0, wr: num(d.wr, .2, .7, .34), lift: 0, sp: num(d.sp, 1, 10, 6), ac: num(d.ac, 1, 10, 6), hd: num(d.hd, 1, 10, 6), br: num(d.br, 1, 10, 6),
      top: num(d.top, 120, 420, 230), price: num(d.price, 0, 5e6, 50000), paint: num(d.paint, 0, 11, 0), drive: ['rwd', 'fwd', 'awd'].includes(d.drive) ? d.drive : 'rwd', off: num(d.off, 0, 1, .2), ev: d.ev ? 1 : 0, mods: 1
    };
    spec.pi = Math.round(spec.top * 1.05 + (spec.sp + spec.ac + spec.hd + spec.br) * 14 - 160 + (spec.drive === 'awd' ? 12 : 0));
    spec.klass = spec.pi <= 400 ? 'D' : spec.pi <= 480 ? 'C' : spec.pi <= 560 ? 'B' : spec.pi <= 640 ? 'A' : spec.pi <= 700 ? 'S1' : spec.pi <= 770 ? 'S2' : 'X';
    CARS.push(spec);
  },
  b64(s, T) { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); }
};

/* build the GPU meshes of a mod car (same shape of result as buildCar) */
function buildModCar(gl, s) {
  const d = s.mod, mk = part => {
    const P = d.parts[part];
    if (!P) { const e = new MB(); e.tri([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]); return e.build(gl); }
    const pos = TZMods.b64(P.p, Float32Array), nrm = TZMods.b64(P.n, Float32Array), col = TZMods.b64(P.c, Float32Array), idx = TZMods.b64(P.i, P.i32 ? Uint32Array : Uint16Array);
    const n = pos.length / 3, v = new Float32Array(n * 11);
    for (let k = 0; k < n; k++) { const o = k * 11; v[o] = pos[k * 3]; v[o + 1] = pos[k * 3 + 1]; v[o + 2] = pos[k * 3 + 2]; v[o + 3] = nrm[k * 3]; v[o + 4] = nrm[k * 3 + 1]; v[o + 5] = nrm[k * 3 + 2]; v[o + 6] = col[k * 3]; v[o + 7] = col[k * 3 + 1]; v[o + 8] = col[k * 3 + 2]; }
    return buildIndexed(gl, v, idx);
  };
  const plate = new MB(), zr = -s.L / 2, zf = s.L / 2, pw = .31, ph = .077, py = clamp(d.plateY || .5, .3, .9);
  plate.quad([pw, py - ph, zr - .012], [-pw, py - ph, zr - .012], [-pw, py + ph, zr - .012], [pw, py + ph, zr - .012], [1, 1, 1], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  plate.quad([-pw, py - ph, zf + .004], [pw, py - ph, zf + .004], [pw, py + ph, zf + .004], [-pw, py + ph, zf + .004], [1, 1, 1], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  const ww = clamp(d.ww || .28, .15, .5);
  return { body: mk('body'), glass: mk('glass'), dark: mk('dark'), trim: mk('trim'), lf: mk('lf'), lr: mk('lr'), plate: plate.build(gl), int: mk('int'), spec: s,
    wheelR: s.wr, wx: d.wx !== undefined ? d.wx : s.W / 2 - ww, wzF: d.wzF !== undefined ? d.wzF : s.L * .3, wzR: d.wzR !== undefined ? d.wzR : -s.L * .3, ww, arch: buildArch(gl, s.wr) };
}

/* TZ Racing :: game/particles.js — billboard particles (smoke, dust, nitro, sparks, splash) drawn with the sprite shader */
'use strict';

const Particles = {
  list: [], max: 200,
  init(gl, tex) { this.A = new DynMesh(gl, 6 * 260); this.B = new DynMesh(gl, 6 * 260); this.tex = tex; },
  setMax(q) { this.max = q === 'low' ? 60 : q === 'med' ? 130 : 230; },
  emit(p) { if (this.list.length < this.max || p.add) { if (this.list.length > this.max + 40) return; this.list.push(p); } },
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]; p.life -= dt; if (p.life <= 0) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy += (p.g || 0) * dt; const k = 1 - Math.min(1, (p.drag || 0) * dt); p.vx *= k; p.vz *= k;
    }
  },
  fill(m, add, R) {
    const r = R.camR, D = m.data; let n = 0;
    for (const p of this.list) {
      if (!!p.add !== add || n + 6 > m.max) continue;
      const k = 1 - p.life / p.max, sz = Math.max(.02, p.size + p.grow * (p.max - p.life)), a = p.a * Math.min(1, p.life / p.max * 3) * (p.fadeIn ? Math.min(1, k * 8) : 1);
      const rx = r[0] * sz * .5, rz = r[2] * sz * .5, h = sz * .5;
      const P = [[p.x - rx, p.y - h, p.z - rz, 0, 1], [p.x + rx, p.y - h, p.z + rz, 1, 1], [p.x + rx, p.y + h, p.z + rz, 1, 0], [p.x - rx, p.y + h, p.z - rz, 0, 0]];
      for (const i of [0, 1, 2, 0, 2, 3]) { const q = P[i], o = n * 11; D[o] = q[0]; D[o + 1] = q[1]; D[o + 2] = q[2]; D[o + 3] = a; D[o + 4] = 1; D[o + 5] = 0; D[o + 6] = p.col[0]; D[o + 7] = p.col[1]; D[o + 8] = p.col[2]; D[o + 9] = q[3]; D[o + 10] = q[4]; n++; }
    }
    m.n = n; if (n) m.upload();
  },
  draw(R, tex) {
    this.fill(this.A, false, R); this.fill(this.B, true, R);
    if (this.A.n) R.draw(this.A, null, { kind: 5, tex, alpha: 1, blend: 'alpha' });
    if (this.B.n) R.draw(this.B, null, { kind: 5, tex, alpha: 1, blend: 'add' });
  }
};

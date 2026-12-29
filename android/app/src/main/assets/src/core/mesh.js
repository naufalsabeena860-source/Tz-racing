/* TZ Racing :: core/mesh.js — mesh builder (pos3 normal3 colour3 uv2 = 44 bytes/vertex) + GPU upload */
'use strict';

const STRIDE = 44;
function setupVAO(gl, vbo, ibo) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  [[0,3,0],[1,3,12],[2,3,24],[3,2,36]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE, o); });
  if (ibo) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bindVertexArray(null);
  return vao;
}

class MB {
  constructor() { this.v = []; this.m = M.id(); this.st = []; }
  push() { this.st.push(this.m); return this; }
  pop() { this.m = this.st.pop(); return this; }
  xf(m) { this.m = M.mul(this.m, m); return this; }
  P(x, y, z) { const m = this.m; return [m[0]*x+m[4]*y+m[8]*z+m[12], m[1]*x+m[5]*y+m[9]*z+m[13], m[2]*x+m[6]*y+m[10]*z+m[14]]; }
  N(x, y, z) {
    const m = this.m, a = m[0]*x+m[4]*y+m[8]*z, b = m[1]*x+m[5]*y+m[9]*z, c = m[2]*x+m[6]*y+m[10]*z, l = Math.hypot(a,b,c) || 1;
    return [a/l, b/l, c/l];
  }
  vert(p, n, c, u) {
    const P = this.P(p[0], p[1], p[2]), N = this.N(n[0], n[1], n[2]);
    this.v.push(P[0],P[1],P[2], N[0],N[1],N[2], c[0],c[1],c[2], u ? u[0] : 0, u ? u[1] : 0);
  }
  tri(a, b, c, col, uv, nrm) {
    let n;
    if (nrm) n = nrm; else {
      const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2], vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
      const f = [uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx]; n = [f, f, f];
    }
    const cc = Array.isArray(col[0]) ? col : [col, col, col];
    this.vert(a, n[0], cc[0], uv && uv[0]); this.vert(b, n[1], cc[1], uv && uv[1]); this.vert(c, n[2], cc[2], uv && uv[2]);
    return this;
  }
  quad(a, b, c, d, col, uv) {
    const cc = Array.isArray(col[0]) ? col : [col, col, col, col];
    const u = uv || [[0,0],[1,0],[1,1],[0,1]];
    this.tri(a, b, c, [cc[0],cc[1],cc[2]], [u[0],u[1],u[2]]);
    this.tri(a, c, d, [cc[0],cc[2],cc[3]], [u[0],u[2],u[3]]);
    return this;
  }
  box(cx, cy, cz, sx, sy, sz, col, topCol) {
    const x0=cx-sx/2, x1=cx+sx/2, y0=cy-sy/2, y1=cy+sy/2, z0=cz-sz/2, z1=cz+sz/2, t = topCol || col;
    this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1], col);
    this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0], col);
    this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0], col);
    this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1], col);
    this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0], t);
    this.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1], mulc(col, .5));
    return this;
  }
  /* upright cylinder / cone, base y=0 → top y=h */
  cyl(r0, r1, h, seg, col, capCol) {
    for (let i = 0; i < seg; i++) {
      const a0 = i/seg*Math.PI*2, a1 = (i+1)/seg*Math.PI*2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const p0=[c0*r0,0,s0*r0], p1=[c1*r0,0,s1*r0], p2=[c1*r1,h,s1*r1], p3=[c0*r1,h,s0*r1], n0=[c0,.2,s0], n1=[c1,.2,s1];
      this.tri(p0, p1, p2, col, null, [n0,n1,n1]); this.tri(p0, p2, p3, col, null, [n0,n1,n0]);
      if (capCol) {
        if (r1 > 0) this.tri([0,h,0], p3, p2, capCol, null, [[0,1,0],[0,1,0],[0,1,0]]);
        if (r0 > 0) this.tri([0,0,0], p1, p0, capCol, null, [[0,-1,0],[0,-1,0],[0,-1,0]]);
      }
    }
    return this;
  }
  sphere(r, seg, ring, col) {
    const pt = (a, v) => [Math.cos(a)*Math.sin(v), Math.cos(v), Math.sin(a)*Math.sin(v)], sc = p => [p[0]*r, p[1]*r, p[2]*r];
    for (let j = 0; j < ring; j++) for (let i = 0; i < seg; i++) {
      const v0 = j/ring*Math.PI, v1 = (j+1)/ring*Math.PI, a0 = i/seg*Math.PI*2, a1 = (i+1)/seg*Math.PI*2;
      const A = pt(a0,v0), B = pt(a1,v0), C = pt(a1,v1), D = pt(a0,v1);
      this.tri(sc(A), sc(B), sc(C), col, null, [A,B,C]); this.tri(sc(A), sc(C), sc(D), col, null, [A,C,D]);
    }
    return this;
  }
  /* flat annulus in the Y-Z plane facing +X (used for wheel arch trims) */
  ring(ri, ro, a0, a1, seg, col) {
    for (let i = 0; i < seg; i++) {
      const s0 = a0 + (a1-a0)*i/seg, s1 = a0 + (a1-a0)*(i+1)/seg;
      const p = (r, a) => [0, Math.sin(a)*r, Math.cos(a)*r];
      this.quad(p(ri,s0), p(ro,s0), p(ro,s1), p(ri,s1), col);
    }
    return this;
  }
  append(o) { for (let i = 0; i < o.v.length; i++) this.v.push(o.v[i]); return this; }
  get count() { return this.v.length / 11; }
  build(gl) {
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.v), gl.STATIC_DRAW);
    return { vbo, vao: setupVAO(gl, vbo, null), n: this.v.length / 11, indexed: false };
  }
}

/* indexed mesh from raw Float32Array vertices + Uint16/Uint32 indices */
function buildIndexed(gl, verts, idx) {
  const vbo = gl.createBuffer(), ibo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  return { vbo, ibo, vao: setupVAO(gl, vbo, ibo), n: idx.length, indexed: true, itype: idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
}

/* dynamic vertex buffer for particles */
class DynMesh {
  constructor(gl, maxVerts) {
    this.gl = gl; this.max = maxVerts; this.data = new Float32Array(maxVerts * 11); this.n = 0; this.indexed = false;
    this.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    this.vao = setupVAO(gl, this.vbo, null);
  }
  upload() { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * 11); }
}

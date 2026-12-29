/* TZ Racing :: core/math.js — mat4 (column-major), helpers, frustum, RNG */
'use strict';

const M = {
  id() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
    return o;
  },
  persp(fov, asp, n, f) {
    const t = 1/Math.tan(fov/2), o = new Float32Array(16);
    o[0]=t/asp; o[5]=t; o[10]=(f+n)/(n-f); o[11]=-1; o[14]=2*f*n/(n-f);
    return o;
  },
  ortho(l, r, b, t, n, f) {
    const o = M.id();
    o[0]=2/(r-l); o[5]=2/(t-b); o[10]=-2/(f-n); o[12]=-(r+l)/(r-l); o[13]=-(t+b)/(t-b); o[14]=-(f+n)/(f-n);
    return o;
  },
  look(e, c, u) {
    let zx=e[0]-c[0], zy=e[1]-c[1], zz=e[2]-c[2], l=Math.hypot(zx,zy,zz);
    zx/=l; zy/=l; zz/=l;
    let xx=u[1]*zz-u[2]*zy, xy=u[2]*zx-u[0]*zz, xz=u[0]*zy-u[1]*zx;
    l=Math.hypot(xx,xy,xz); xx/=l; xy/=l; xz/=l;
    const yx=zy*xz-zz*xy, yy=zz*xx-zx*xz, yz=zx*xy-zy*xx;
    return new Float32Array([xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
      -(xx*e[0]+xy*e[1]+xz*e[2]), -(yx*e[0]+yy*e[1]+yz*e[2]), -(zx*e[0]+zy*e[1]+zz*e[2]), 1]);
  },
  T(x,y,z) { const o=M.id(); o[12]=x; o[13]=y; o[14]=z; return o; },
  S(x,y,z) { const o=M.id(); o[0]=x; o[5]=y; o[10]=z; return o; },
  RY(a) { const c=Math.cos(a), s=Math.sin(a), o=M.id(); o[0]=c; o[2]=-s; o[8]=s; o[10]=c; return o; },
  RX(a) { const c=Math.cos(a), s=Math.sin(a), o=M.id(); o[5]=c; o[6]=s; o[9]=-s; o[10]=c; return o; },
  RZ(a) { const c=Math.cos(a), s=Math.sin(a), o=M.id(); o[0]=c; o[1]=s; o[4]=-s; o[5]=c; return o; },
  model(px,py,pz, ry=0, rx=0, rz=0, sx=1, sy=sx, sz=sx) {
    return M.mul(M.T(px,py,pz), M.mul(M.RY(ry), M.mul(M.RX(rx), M.mul(M.RZ(rz), M.S(sx,sy,sz)))));
  },
  /* six clip planes (normalised) from a view-projection matrix */
  frustum(vp) {
    const r = i => [vp[i], vp[4+i], vp[8+i], vp[12+i]], r0 = r(0), r1 = r(1), r2 = r(2), r3 = r(3), P = [];
    const add = (a, b, s) => { const p = a.map((v, i) => v + s*b[i]), l = Math.hypot(p[0], p[1], p[2]); return p.map(v => v / l); };
    P.push(add(r3,r0,1), add(r3,r0,-1), add(r3,r1,1), add(r3,r1,-1), add(r3,r2,1), add(r3,r2,-1));
    return P;
  },
  sphereVisible(P, x, y, z, r) {
    for (let i = 0; i < 6; i++) { const p = P[i]; if (p[0]*x + p[1]*y + p[2]*z + p[3] < -r) return false; }
    return true;
  }
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapAng = a => { while (a > Math.PI) a -= 2*Math.PI; while (a < -Math.PI) a += 2*Math.PI; return a; };
const hex = h => { h = h.replace('#',''); return [parseInt(h.substr(0,2),16)/255, parseInt(h.substr(2,2),16)/255, parseInt(h.substr(4,2),16)/255]; };
const mulc = (c, k) => [c[0]*k, c[1]*k, c[2]*k];
const lin = c => c.map(v => Math.pow(v, 2.2));
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
const fmtMoney = n => '$' + Math.round(n).toLocaleString('en-US');
const fmtTime = t => { if (!t || t < 0) t = 0; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };

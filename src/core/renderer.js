/* TZ Racing :: core/renderer.js — WebGL2 renderer: shadow map, MSAA, bloom, tone-mapped HDR-lite pipeline */
'use strict';

const QUALITY = {
  low:  { scale: .72, dpr: 1.25, post: false, msaa: 0, shadow: 0,    shadowR: 0,  aniso: 2, view: 650,  props: 260, trees: .45 },
  med:  { scale: 1,   dpr: 1.5,  post: true,  msaa: 4, shadow: 1024, shadowR: 60, aniso: 4, view: 1100, props: 380, trees: .8 },
  high: { scale: 1,   dpr: 2,    post: true,  msaa: 4, shadow: 2048, shadowR: 90, aniso: 8, view: 1700, props: 520, trees: 1 }
};

class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: true });
    if (!gl) throw new Error('WebGL2 is not supported on this device');
    this.canvas = canvas;
    this.maxSamples = gl.getParameter(gl.MAX_SAMPLES) || 0;
    this.anisoExt = gl.getExtension('EXT_texture_filter_anisotropic');
    this.main = this.link(VS_MAIN, FS_MAIN);
    this.depth = this.link(VS_DEPTH, FS_DEPTH);
    this.skyP = this.link(VS_SKY, FS_SKY);
    this.pBright = this.link(VS_FULL, FS_BRIGHT); this.pBlur = this.link(VS_FULL, FS_BLUR); this.pComp = this.link(VS_FULL, FS_COMP);
    const L = (p, n) => { const o = {}; n.forEach(k => o[k] = gl.getUniformLocation(p, k)); return o; };
    const common = ['uSun','uSunC','uHor','uZen','uGnd','uFog','uAmbS','uAmbG','uCam','uExp','uFogD','uFogH','uTime','uNight','uWet'];
    this.U = L(this.main, common.concat(['uVP','uM','uLS','uWind','uTint','uRough','uMetal','uRefl','uEmis','uAlpha','uClear','uFlake','uShadowOn','uShSize','uKind','uTexA','uTexB','uTexC','uShadow']));
    this.UD = L(this.depth, ['uVP','uM','uTime','uWind']);
    this.US = L(this.skyP, common.concat(['uVP','uTexC','uCloud','uCloudA']));
    this.UB = L(this.pBright, ['uTex','uThr']); this.UBl = L(this.pBlur, ['uTex','uDir']);
    this.UC = L(this.pComp, ['uScene','uBloom','uBloomK','uVig','uSpeed','uTime','uSat','uCon','uFlash','uSunK','uAsp','uGrade','uSunUV','uSunCol']);
    this.sky = new MB().sphere(1, 28, 14, [1,1,1]).build(gl);
    this.emptyVAO = gl.createVertexArray();
    this.white = this.texture(TexGen.canvas(2, 2), { repeat: false, mip: false, fill: '#fff' });
    this.bound = [null, null, null];
    this.LS = M.id(); this.shadowOn = false; this.inShadow = false;
    this.q = QUALITY.med; this.qName = 'med'; this.fbo = {};
    this.makeShadow(4);
  }

  link(vs, fs) {
    const gl = this.gl, mk = (t, s) => {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('Shader: ' + gl.getShaderInfoLog(sh));
      return sh;
    };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link: ' + gl.getProgramInfoLog(p));
    return p;
  }

  texture(canvas, o) {
    o = o || {};
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (o.fill) { const x = canvas.getContext('2d'); x.fillStyle = o.fill; x.fillRect(0, 0, canvas.width, canvas.height); }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    const rep = o.repeat !== false, mip = o.mip !== false;
    if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const w = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    if (mip && this.anisoExt) gl.texParameterf(gl.TEXTURE_2D, this.anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(this.anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }

  /* ---------- quality + framebuffers ---------- */
  setQuality(name) {
    this.qName = QUALITY[name] ? name : 'med'; this.q = QUALITY[this.qName];
    this.makeShadow(this.q.shadow || 4);
    this.shadowOn = !!this.q.shadow;
    this.fbo.w = 0;                                   // force reallocation
  }
  makeShadow(size) {
    const gl = this.gl;
    if (this.shTex) { gl.deleteTexture(this.shTex); gl.deleteFramebuffer(this.shFbo); }
    this.shSize = size;
    this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  rt(w, h) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { tex: t, fbo: f, w, h };
  }
  free(o) { const gl = this.gl; if (!o) return; if (o.tex) gl.deleteTexture(o.tex); if (o.fbo) gl.deleteFramebuffer(o.fbo); if (o.rbC) gl.deleteRenderbuffer(o.rbC); if (o.rbD) gl.deleteRenderbuffer(o.rbD); }
  resize() {
    const gl = this.gl, q = this.q, c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, q.dpr) * q.scale * (this.dyn || 1);
    const w = Math.max(2, Math.floor(c.clientWidth * dpr)), h = Math.max(2, Math.floor(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.aspect = w / h; this.W = w; this.H = h;
    if (this.fbo.w === w && this.fbo.h === h && this.fbo.name === this.qName) return;
    const F = this.fbo; this.free(F.scene); this.free(F.bright); this.free(F.blurA); this.free(F.blurB); this.free(F.ms);
    F.w = w; F.h = h; F.name = this.qName; F.scene = F.bright = F.blurA = F.blurB = F.ms = null;
    if (q.post) {
      const samples = Math.min(q.msaa, this.maxSamples);
      F.scene = this.rt(w, h);
      if (samples > 1) {
        const ms = { fbo: gl.createFramebuffer(), rbC: gl.createRenderbuffer(), rbD: gl.createRenderbuffer() };
        gl.bindFramebuffer(gl.FRAMEBUFFER, ms.fbo);
        gl.bindRenderbuffer(gl.RENDERBUFFER, ms.rbC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms.rbC);
        gl.bindRenderbuffer(gl.RENDERBUFFER, ms.rbD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ms.rbD);
        F.ms = ms;
      } else {
        F.scene.rbD = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F.scene.fbo);
        gl.bindRenderbuffer(gl.RENDERBUFFER, F.scene.rbD); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, F.scene.rbD);
      }
      F.bright = this.rt(w >> 1, h >> 1); F.blurA = this.rt(w >> 2, h >> 2); F.blurB = this.rt(w >> 2, h >> 2);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /* ---------- per-frame ---------- */
  setCamera(env, eye, target, fov, time) {
    this.env = env; this.eye = eye; this.time = time;
    this.view = M.look(eye, target, [0, 1, 0]);
    this.proj = M.persp(fov, this.aspect, .8, 7000);
    this.vp = M.mul(this.proj, this.view);
    this.frustum = M.frustum(this.vp);
    const fx = target[0] - eye[0], fz = target[2] - eye[2], l = Math.hypot(fx, fz) || 1;
    this.camR = [-fz / l, 0, fx / l];
  }
  visible(x, y, z, r) { return M.sphereVisible(this.frustum, x, y, z, r); }

  /* sun-aligned ortho depth pass around `focus` (snapped to texel grid to stop shimmering) */
  shadowPass(focus, drawFn) {
    if (!this.shadowOn) return;
    const gl = this.gl, e = this.env, S = this.shSize, r = this.q.shadowR, sun = e.sun;
    const up = Math.abs(sun[1]) > .95 ? [0, 0, 1] : [0, 1, 0];
    let rx = up[1]*sun[2] - up[2]*sun[1], ry = up[2]*sun[0] - up[0]*sun[2], rz = up[0]*sun[1] - up[1]*sun[0];
    let l = Math.hypot(rx, ry, rz); rx /= l; ry /= l; rz /= l;
    const ux = sun[1]*rz - sun[2]*ry, uy = sun[2]*rx - sun[0]*rz, uz = sun[0]*ry - sun[1]*rx;
    const texel = 2 * r / S, fr = focus[0]*rx + focus[1]*ry + focus[2]*rz, fu = focus[0]*ux + focus[1]*uy + focus[2]*uz, fd = focus[0]*sun[0] + focus[1]*sun[1] + focus[2]*sun[2];
    const sr = Math.round(fr / texel) * texel, su = Math.round(fu / texel) * texel;
    const f = [rx*sr + ux*su + sun[0]*fd, ry*sr + uy*su + sun[1]*fd, rz*sr + uz*su + sun[2]*fd];
    const view = M.look([f[0] + sun[0]*300, f[1] + sun[1]*300, f[2] + sun[2]*300], f, up);
    this.LS = M.mul(M.ortho(-r, r, -r, r, 1, 700), view);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo); gl.viewport(0, 0, S, S);
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
    gl.useProgram(this.depth); gl.uniformMatrix4fv(this.UD.uVP, false, this.LS); gl.uniform1f(this.UD.uTime, this.time);
    this.inShadow = true; drawFn(); this.inShadow = false;
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /* bind the scene target, clear, draw sky, set up lighting uniforms. Caller then issues draw() calls. */
  beginScene(fogBoost) {
    const gl = this.gl, e = this.env, F = this.fbo, q = this.q;
    gl.bindFramebuffer(gl.FRAMEBUFFER, q.post ? (F.ms ? F.ms.fbo : F.scene.fbo) : null);
    gl.viewport(0, 0, this.W, this.H);
    gl.clearColor(0, 0, 0, 1); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    // sky
    gl.useProgram(this.skyP); const S = this.US;
    gl.depthMask(false);
    this.lightUniforms(S, e);
    gl.uniformMatrix4fv(S.uVP, false, this.vp); gl.uniform3fv(S.uCloud, e.cloud); gl.uniform1f(S.uCloudA, e.cloudA);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.macroTex || this.white); gl.uniform1i(S.uTexC, 2);
    gl.bindVertexArray(this.sky.vao); gl.drawArrays(gl.TRIANGLES, 0, this.sky.n);
    gl.depthMask(true);
    // main
    gl.useProgram(this.main); const U = this.U;
    this.lightUniforms(U, e);
    gl.uniformMatrix4fv(U.uVP, false, this.vp); gl.uniformMatrix4fv(U.uLS, false, this.LS);
    gl.uniform1f(U.uShadowOn, this.shadowOn ? 1 : 0); gl.uniform1f(U.uShSize, this.shSize);
    gl.uniform1i(U.uTexA, 0); gl.uniform1i(U.uTexB, 1); gl.uniform1i(U.uTexC, 2); gl.uniform1i(U.uShadow, 7);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    this.bound = [null, null, null];
  }
  lightUniforms(U, e) {
    const gl = this.gl;
    gl.uniform3fv(U.uSun, e.sun); gl.uniform3fv(U.uSunC, e.sunC); gl.uniform3fv(U.uHor, e.hor); gl.uniform3fv(U.uZen, e.zen); gl.uniform3fv(U.uGnd, e.gnd);
    gl.uniform3fv(U.uFog, e.fog); gl.uniform3fv(U.uAmbS, e.ambS); gl.uniform3fv(U.uAmbG, e.ambG); gl.uniform3fv(U.uCam, this.eye);
    gl.uniform1f(U.uExp, e.exposure); gl.uniform1f(U.uFogD, e.fogD); gl.uniform1f(U.uFogH, e.fogH); gl.uniform1f(U.uTime, this.time);
    gl.uniform1f(U.uNight, e.night); gl.uniform1f(U.uWet, e.wet);
  }

  /* material: tint, rough, metal, refl, emis, alpha, clear, flake, kind, tex, texB, texC, wind, blend('alpha'|'add'), offset */
  draw(mesh, model, m) {
    const gl = this.gl;
    m = m || {};
    if (this.inShadow) {
      gl.uniformMatrix4fv(this.UD.uM, false, model || M.id()); gl.uniform1f(this.UD.uWind, m.wind || 0);
      gl.bindVertexArray(mesh.vao);
      if (mesh.indexed) gl.drawElements(gl.TRIANGLES, mesh.n, mesh.itype, 0); else gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
      return;
    }
    const U = this.U;
    gl.uniformMatrix4fv(U.uM, false, model || M.id());
    gl.uniform3fv(U.uTint, m.tint || [1,1,1]);
    gl.uniform1f(U.uRough, m.rough === undefined ? .7 : m.rough); gl.uniform1f(U.uMetal, m.metal || 0);
    gl.uniform1f(U.uRefl, m.refl === undefined ? .4 : m.refl); gl.uniform1f(U.uEmis, m.emis || 0);
    gl.uniform1f(U.uAlpha, m.alpha === undefined ? 1 : m.alpha); gl.uniform1f(U.uClear, m.clear || 0); gl.uniform1f(U.uFlake, m.flake || 0);
    gl.uniform1f(U.uWind, m.wind || 0); gl.uniform1i(U.uKind, m.kind || 0);
    this.bind(0, m.tex || this.white); this.bind(1, m.texB || this.white); this.bind(2, m.texC || this.white);
    if (m.blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, m.blend === 'add' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
    if (m.offset) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); }
    gl.bindVertexArray(mesh.vao);
    if (mesh.indexed) gl.drawElements(gl.TRIANGLES, mesh.n, mesh.itype, 0); else gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
    if (m.blend) { gl.disable(gl.BLEND); gl.depthMask(true); }
    if (m.offset) gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  bind(unit, tex) {
    if (this.bound[unit] === tex) return;
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); this.bound[unit] = tex;
  }

  /* resolve MSAA, bloom, composite to the canvas */
  endScene(fx) {
    const gl = this.gl, q = this.q, F = this.fbo; fx = fx || {};
    gl.bindVertexArray(null); gl.disable(gl.POLYGON_OFFSET_FILL);
    if (!q.post) return;
    if (F.ms) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.ms.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.scene.fbo);
      gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(this.emptyVAO);
    const pass = (prog, target, setup) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
      gl.viewport(0, 0, target ? target.w : this.W, target ? target.h : this.H);
      gl.useProgram(prog); setup(); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const tex = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };
    const e = this.env;
    pass(this.pBright, F.bright, () => { tex(0, F.scene.tex); gl.uniform1i(this.UB.uTex, 0); gl.uniform1f(this.UB.uThr, e.bloomThr); });
    pass(this.pBlur, F.blurA, () => { tex(0, F.bright.tex); gl.uniform1i(this.UBl.uTex, 0); gl.uniform2f(this.UBl.uDir, 1 / F.blurA.w, 0); });
    pass(this.pBlur, F.blurB, () => { tex(0, F.blurA.tex); gl.uniform1i(this.UBl.uTex, 0); gl.uniform2f(this.UBl.uDir, 0, 1 / F.blurA.h); });
    pass(this.pBlur, F.blurA, () => { tex(0, F.blurB.tex); gl.uniform1i(this.UBl.uTex, 0); gl.uniform2f(this.UBl.uDir, 2 / F.blurA.w, 0); });
    pass(this.pBlur, F.blurB, () => { tex(0, F.blurA.tex); gl.uniform1i(this.UBl.uTex, 0); gl.uniform2f(this.UBl.uDir, 0, 2 / F.blurA.h); });
    // sun position on screen (for glow / god-rays / lens ghosts)
    let sunK = 0, su = .5, sv = .5; { const vp = this.vp, sn = e.sun, ex = this.eye, px = ex[0] + sn[0] * 1000, py = ex[1] + sn[1] * 1000, pz = ex[2] + sn[2] * 1000;
      const cx = vp[0] * px + vp[4] * py + vp[8] * pz + vp[12], cy = vp[1] * px + vp[5] * py + vp[9] * pz + vp[13], cw = vp[3] * px + vp[7] * py + vp[11] * pz + vp[15];
      if (cw > .5) { su = cx / cw * .5 + .5; sv = cy / cw * .5 + .5; const edge = Math.max(Math.abs(su - .5), Math.abs(sv - .5)); sunK = clamp((e.sunC[0] + e.sunC[1] + e.sunC[2]) / 9, 0, 1) * (1 - e.wet * .7) * clamp(1.6 - edge * 2.2, 0, 1) * (this.qName === 'low' ? 0 : 1); } }
    pass(this.pComp, null, () => {
      tex(0, F.scene.tex); tex(1, F.blurB.tex); const C = this.UC;
      gl.uniform1i(C.uScene, 0); gl.uniform1i(C.uBloom, 1); gl.uniform1f(C.uBloomK, e.bloom); gl.uniform1f(C.uVig, e.vignette);
      gl.uniform1f(C.uSpeed, fx.speed || 0); gl.uniform1f(C.uTime, this.time % 100); gl.uniform1f(C.uSat, e.sat); gl.uniform1f(C.uCon, e.contrast); gl.uniform1f(C.uFlash, fx.flash || 0);
      gl.uniform1f(C.uSunK, sunK); gl.uniform2f(C.uSunUV, su, sv); gl.uniform1f(C.uAsp, this.aspect); gl.uniform1f(C.uGrade, e.grade === undefined ? 1 : e.grade);
      const sc = e.sunC, mx = Math.max(sc[0], sc[1], sc[2], 1e-3); gl.uniform3f(C.uSunCol, sc[0] / mx * .9, sc[1] / mx * .85, sc[2] / mx * .8);
    });
    gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
  }
}

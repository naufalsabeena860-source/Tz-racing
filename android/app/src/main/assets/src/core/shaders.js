/* TZ Racing :: core/shaders.js — GLSL ES 3.00 sources (PBR-lite, terrain, road, water, sky, post) */
'use strict';

const GLSL_COMMON = `
precision highp float;
precision highp sampler2DShadow;
uniform vec3 uSun,uSunC,uHor,uZen,uGnd,uFog,uAmbS,uAmbG,uCam;
uniform float uExp,uFogD,uFogH,uTime,uNight,uWet;
float h21(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float h31(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
vec3 skyCol(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uHor,uZen,pow(h,.5));
  if(d.y<0.) c=mix(uHor,uGnd,clamp(-d.y*5.,0.,1.));
  float s=max(dot(d,uSun),0.);
  c+=uSunC*(pow(s,8.)*.10+pow(s,64.)*.25+pow(s,900.)*6.);
  return c;
}
vec3 aces(vec3 x){ x*=uExp; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 toDisplay(vec3 c){ return pow(aces(c),vec3(1./2.2)); }
`;

const VS_MAIN = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aU;
uniform mat4 uVP,uM,uLS; uniform float uTime,uWind;
out vec3 vN,vC,vW; out vec2 vU; out vec4 vL;
void main(){
  vec4 w=uM*vec4(aP,1.);
  if(uWind>0.){ float k=aU.y*uWind; w.x+=sin(uTime*1.6+w.z*.31+w.x*.17)*k; w.z+=cos(uTime*1.3+w.x*.23)*k*.7; }
  vW=w.xyz; vN=mat3(uM)*aN; vC=aC; vU=aU; vL=uLS*w;
  gl_Position=uVP*w;
}`;

const FS_MAIN = `#version 300 es
${GLSL_COMMON}
in vec3 vN,vC,vW; in vec2 vU; in vec4 vL; out vec4 oC;
uniform vec3 uTint;
uniform float uRough,uMetal,uRefl,uEmis,uAlpha,uClear,uFlake,uShadowOn,uShSize;
uniform int uKind;
uniform sampler2D uTexA,uTexB,uTexC; uniform sampler2DShadow uShadow;

float shadowAt(float NdL){
  if(uShadowOn<.5) return 1.;
  vec3 p=vL.xyz/vL.w*.5+.5;
  if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.;
  float bias=max(.0016*(1.-NdL),.0005), s=0., t=1./uShSize;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) s+=texture(uShadow,vec3(p.xy+vec2(float(i),float(j))*t,p.z-bias));
  s/=9.;
  vec2 e=min(p.xy,1.-p.xy);
  return mix(1.,s,smoothstep(0.,.1,min(e.x,e.y)));
}
vec3 terrainAlbedo(vec3 w, vec3 N, vec3 bw){
  vec2 p=w.xz; float h=w.y;
  vec3 m=texture(uTexC,p*.0009).rgb; float m2=texture(uTexC,p*.004+7.).g;
  vec3 gr=pow(texture(uTexA,p*.09).rgb,vec3(2.2))*(.6+.9*texture(uTexA,p*.013).g);
  gr*=mix(vec3(.8,.9,.75),vec3(1.3,1.1,.8),m.r);
  gr=mix(vec3(dot(gr,vec3(.3,.55,.15))),gr,.72)*vec3(.95,.96,.82);
  gr=mix(gr,gr*vec3(1.2,.95,.55),smoothstep(.55,.82,m2));
  vec3 rk=pow(texture(uTexB,p*.045).rgb,vec3(2.2))*(.75+.5*m.g);
  vec3 sd=vec3(.4,.33,.2)*(.75+.5*texture(uTexA,p*.2).r);
  float slope=1.-N.y;
  // Red Mesa desert: orange sand with wind ripples, layered red sandstone on the steep parts
  if(bw.r>.001){
    float rip=.5+.5*sin((p.x*.9+p.y*.45)*.11+m.r*14.);
    vec3 ds=mix(vec3(.50,.235,.095),vec3(.70,.40,.18),m.g)*(.82+.28*texture(uTexA,p*.05).r)*(.93+.07*rip);
    ds=mix(ds,ds*vec3(1.15,.8,.62),smoothstep(.5,.85,m2));
    float lay=.5+.5*sin(h*1.7+m.b*6.);
    vec3 rr=mix(vec3(.50,.22,.12),vec3(.74,.40,.22),lay)*(.8+.4*texture(uTexB,p*.045).r);
    gr=mix(gr,ds,bw.r); rk=mix(rk,rr,bw.r); sd=mix(sd,ds*1.12,bw.r);
  }
  float rockW=clamp(smoothstep(.2,.4,slope+(m.b-.5)*.12)+smoothstep(120.,230.,h+(m.r-.5)*70.)*.9,0.,1.);
  float sandW=(1.-smoothstep(.6,3.6,h+(m2-.5)*2.))*(1.-rockW);
  float snowH=smoothstep(196.,236.,h+(m.g-.5)*44.)*smoothstep(.45,.14,slope);
  float snowL=bw.g*smoothstep(.55,.2,slope+(m2-.5)*.25)*smoothstep(1.,6.,h);
  float snow=max(snowH,snowL);
  vec3 c=mix(gr,rk,rockW); c=mix(c,sd,sandW); c=mix(c,vec3(.66,.72,.84)*(.9+.14*texture(uTexA,p*.11).r),snow);
  return c;
}
void main(){
  vec3 toC=uCam-vW; float dist=length(toC); vec3 V=toC/dist;
  float fogK=1.-exp(-pow(dist*uFogD,2.)*exp(-max(vW.y,0.)*uFogH));
  vec3 fogC=mix(uFog,uFog+uSunC*.45,pow(max(dot(-V,uSun),0.),6.));
  if(uKind==5){                                   // soft sprites / blob shadows
    float a=texture(uTexA,vU).a*vN.x*uAlpha;
    oC=vec4(mix(vC*uTint,fogC*.0+vC*uTint,0.),a*(1.-fogK*.6)); return;
  }
  vec3 N=normalize(vN);
  if(uKind==3){                                   // water
    float t=uTime; vec2 p=vW.xz;
    vec2 n1=texture(uTexC,p*.012+vec2(t*.012,t*.007)).rg*2.-1.;
    vec2 n2=texture(uTexC,p*.031-vec2(t*.010,-t*.015)+.37).gb*2.-1.;
    vec3 Nw=normalize(vec3((n1.x+n2.x*.6)*.42,1.,(n1.y+n2.y*.6)*.42));
    float dep=vC.r;
    vec3 deep=vec3(.005,.045,.10), shal=vec3(.05,.30,.32);
    vec3 body=mix(shal,deep,smoothstep(0.,.55,dep))*(uSunC*.22+uAmbS*.9);
    vec3 R=reflect(-V,Nw);
    float fr=.02+.98*pow(1.-max(dot(V,Nw),0.),5.);
    vec3 col=mix(body,skyCol(R),fr*.92);
    col+=uSunC*pow(max(dot(R,uSun),0.),500.)*8.;
    float foam=smoothstep(.2,0.,dep)*(.55+.45*sin(dep*70.-t*2.+n1.x*6.))*smoothstep(-.1,.03,dep);
    col=mix(col,vec3(.9,.94,1.)*(uSunC*.3+uAmbS),clamp(foam,0.,1.)*.75);
    col=mix(col,fogC,fogK);
    oC=vec4(toDisplay(col),mix(.5,1.,smoothstep(0.,.25,dep))); return;
  }
  if(dot(N,V)<0. && uKind!=1) N=-N;
  vec3 alb; float rough=uRough, metal=uMetal, refl=uRefl, emis=uEmis;
  if(uKind==1){ vec3 dn=texture(uTexB,vW.xz*.31).rgb-.5; vec3 dn2=texture(uTexA,vW.xz*.77).rgb-.5; N=normalize(N+vec3(dn.r+dn2.g*.6,0.,dn.g+dn2.b*.6)*mix(.55,.12,clamp(dist/90.,0.,1.))); alb=terrainAlbedo(vW,N,vC); rough=mix(.95,.55,uWet); refl=.03+uWet*.12; }
  else if(uKind==2){ vec4 t=texture(uTexA,vU); alb=pow(t.rgb,vec3(2.2))*uTint; rough=mix(.66,.14,uWet); refl=mix(.14,.7,uWet); }
  else { vec4 t=texture(uTexA,vU); alb=pow(max(vC*uTint,vec3(0.)),vec3(2.2))*pow(t.rgb,vec3(2.2)); }
  float NdL=max(dot(N,uSun),0.);
  float sh=shadowAt(NdL);
  vec3 amb=mix(uAmbG,uAmbS,N.y*.5+.5);
  vec3 diff=alb*(1.-metal)*(amb+uSunC*NdL*sh);
  vec3 H=normalize(uSun+V);
  float NdH=max(dot(N,H),0.), NdV=max(dot(N,V),0.), VdH=max(dot(V,H),0.);
  vec3 F0=mix(vec3(.04),alb,metal);
  vec3 F=F0+(1.-F0)*pow(1.-VdH,5.);
  float a=max(rough*rough,.003), a2=a*a, dd=NdH*NdH*(a2-1.)+1.;
  float D=a2/(3.14159*dd*dd);
  vec3 spec=D*F*.25*uSunC*NdL*sh;
  vec3 R=reflect(-V,N);
  vec3 Rr=normalize(mix(R,N,rough*rough*.85));
  vec3 Fe=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-NdV,5.);
  vec3 col=diff+spec+skyCol(Rr)*Fe*refl*(.45+.55*sh);
  if(uClear>0.){
    float Fc=.04+.96*pow(1.-NdV,5.);
    col+=skyCol(R)*Fc*uClear;
    float ac=.0036, dc=NdH*NdH*(ac*ac-1.)+1.;
    col+=uSunC*(ac*ac/(3.14159*dc*dc))*.04*NdL*sh*uClear;
  }
  if(uFlake>0.){
    float fl=step(.965,h31(floor(vW*120.)))*(.25+.75*pow(NdV,.4))*(.25+.75*max(NdL*sh,.15))*(1.-smoothstep(6.,26.,dist));
    col+=alb*fl*uFlake*4.;
  }
  col+=alb*emis;
  col=mix(col,fogC,fogK);
  oC=vec4(toDisplay(col),uAlpha);
}`;

const VS_DEPTH = `#version 300 es
layout(location=0) in vec3 aP; layout(location=3) in vec2 aU; uniform mat4 uVP,uM; uniform float uTime,uWind;
void main(){ vec4 w=uM*vec4(aP,1.); if(uWind>0.){ float k=aU.y*uWind; w.x+=sin(uTime*1.6+w.z*.31+w.x*.17)*k; w.z+=cos(uTime*1.3+w.x*.23)*k*.7; } gl_Position=uVP*w; }`;
const FS_DEPTH = `#version 300 es
precision mediump float; out vec4 oC; void main(){ oC=vec4(1.); }`;

const VS_SKY = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uVP; uniform vec3 uCam; out vec3 vD;
void main(){ vD=aP; vec4 p=uVP*vec4(aP*3000.+uCam,1.); gl_Position=p.xyww; }`;
const FS_SKY = `#version 300 es
${GLSL_COMMON}
in vec3 vD; out vec4 oC; uniform sampler2D uTexC; uniform vec3 uCloud; uniform float uCloudA;
void main(){
  vec3 d=normalize(vD); vec3 c=skyCol(d); float cl=0.;
  if(d.y>0.){
    vec2 q=d.xz/(d.y+.32)*1.2+vec2(uTime*.005,0.); float a=.55;
    for(int i=0;i<4;i++){ cl+=a*texture(uTexC,q*.3).r; q=q*2.1+vec2(1.7,9.2); a*=.5; }
    cl=smoothstep(.4,.8,cl)*smoothstep(0.,.16,d.y)*uCloudA;
    float lit=.35+.65*pow(max(dot(d,uSun),0.),2.);
    vec3 cc=uCloud*(uAmbS*.8+uSunC*.55*lit);
    c=mix(c,cc,cl*.85);
    vec2 g=floor(d.xz/(d.y+.25)*120.);
    c+=vec3(step(.9975,h21(g)))*uNight*smoothstep(.1,.4,d.y)*(1.-cl)*2.;
  }
  oC=vec4(toDisplay(c),1.);
}`;

const VS_FULL = `#version 300 es
out vec2 vUV; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vUV=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const FS_BRIGHT = `#version 300 es
precision highp float; in vec2 vUV; out vec4 oC; uniform sampler2D uTex; uniform float uThr;
void main(){ vec3 c=texture(uTex,vUV).rgb; float l=max(max(c.r,c.g),c.b); oC=vec4(c*smoothstep(uThr,uThr+.3,l),1.); }`;
const FS_BLUR = `#version 300 es
precision highp float; in vec2 vUV; out vec4 oC; uniform sampler2D uTex; uniform vec2 uDir;
void main(){
  vec3 s=texture(uTex,vUV).rgb*.2270;
  s+=(texture(uTex,vUV+uDir*1.385).rgb+texture(uTex,vUV-uDir*1.385).rgb)*.3162;
  s+=(texture(uTex,vUV+uDir*3.231).rgb+texture(uTex,vUV-uDir*3.231).rgb)*.0703;
  oC=vec4(s,1.);
}`;
const FS_COMP = `#version 300 es
precision highp float; in vec2 vUV; out vec4 oC;
uniform sampler2D uScene,uBloom; uniform float uBloomK,uVig,uSpeed,uTime,uSat,uCon,uFlash,uSunK,uAsp,uGrade;
uniform vec2 uSunUV; uniform vec3 uSunCol;
float hsh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 dir=vUV-.5; float rr=dot(dir,dir);
  float ca=.0022*rr;                                                     // lens chromatic aberration (edges only)
  vec3 c=vec3(texture(uScene,vUV+dir*ca).r,texture(uScene,vUV).g,texture(uScene,vUV-dir*ca).b);
  if(uSpeed>0.){
    vec3 acc=c; for(int i=1;i<6;i++) acc+=texture(uScene,vUV-dir*uSpeed*float(i)/6.).rgb;
    c=acc/6.;
    c.r=mix(c.r,texture(uScene,vUV-dir*uSpeed*.35).r,.35);
  }
  c+=texture(uBloom,vUV).rgb*uBloomK;
  if(uSunK>.001){                                                         // sun glow, god-rays and lens ghosts
    float vis=0.; vec2 o=vec2(.012,.012*uAsp);
    vis+=dot(texture(uScene,uSunUV).rgb,vec3(.333)); vis+=dot(texture(uScene,uSunUV+vec2(o.x,0.)).rgb,vec3(.333)); vis+=dot(texture(uScene,uSunUV-vec2(o.x,0.)).rgb,vec3(.333));
    vis+=dot(texture(uScene,uSunUV+vec2(0.,o.y)).rgb,vec3(.333)); vis+=dot(texture(uScene,uSunUV-vec2(0.,o.y)).rgb,vec3(.333));
    vis=smoothstep(.72,.97,vis/5.)*uSunK;
    if(vis>.001){
      vec2 d=(vUV-uSunUV)*vec2(uAsp,1.); float r=length(d);
      vec3 g=uSunCol*(.42*exp(-r*6.)+.10*exp(-r*1.9));
      vec3 rays=vec3(0.); vec2 st=(uSunUV-vUV)/10.; vec2 p=vUV; float w=1.;
      for(int i=0;i<10;i++){ p+=st; rays+=texture(uBloom,p).rgb*w; w*=.88; }
      g+=rays*.05;
      vec2 ax=.5-uSunUV;
      for(int i=1;i<=3;i++){ vec2 gp=uSunUV+ax*(float(i)*.55); float gr=length((vUV-gp)*vec2(uAsp,1.)); g+=uSunCol*vec3(.9,1.,1.2)*exp(-gr*gr*(140./float(i)))*.035*float(i); }
      c+=g*vis;
    }
  }
  float l=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(l),c,uSat); c=(c-.5)*uCon+.5;
  c*=mix(vec3(.97,1.,1.04),vec3(1.04,1.,.94),smoothstep(.12,.8,l))*uGrade+(1.-uGrade);   // cool shadows, warm highlights
  c*=1.-uVig*rr*1.7;
  c+=vec3(uFlash);
  c+=(hsh(gl_FragCoord.xy+uTime)-.5)*.022*(1.-l*.6);                      // fine film grain
  oC=vec4(c,1.);
}`;

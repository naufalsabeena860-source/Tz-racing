"""Soak test: teleports to every point of interest, drives randomly for 40 s and checks for NaN / out-of-world / console errors; prints draw calls & triangles."""
import json,sys
from playwright.sync_api import sync_playwright
import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),".."))
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files','--enable-precise-memory-info'])
    pg=b.new_page(viewport={'width':1280,'height':720}); logs=[]
    pg.on('console',lambda m:logs.append(m.type+': '+m.text) if m.type in('error','warning') and 'GL Driver' not in m.text else None); pg.on('pageerror',lambda e:logs.append('PAGEERROR '+str(e)))
    pg.goto('file://'+ROOT+'/index.html'); pg.wait_for_function("window.TZ && TZ.G.loaded",timeout=300000)
    pois=pg.evaluate("G.W.pois.map(p=>({id:p.id,x:p.x,z:p.z}))")
    print(len(pois),'pois')
    for p in pois:
        r=pg.evaluate("""async(p)=>{G.scene='menu';startFree({x:p.x+14,z:p.z+14,yaw:.7});
          const sim=(n,seed)=>{let bad=0,maxy=-1e9,miny=1e9,s=seed;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647};
            let ctl={steer:0,gas:1,brake:0,hand:false,nitro:false},k=0;
            Hud.controls=()=>ctl;
            for(let i=0;i<n;i++){ if(i%45===0){ctl={steer:rnd()*2-1,gas:rnd()<.85?1:0,brake:rnd()<.1?1:0,hand:rnd()<.15,nitro:rnd()<.2}}
              stepGame(1/60);const v=G.veh;if(![v.x,v.y,v.z,v.vx,v.vz,v.yaw].every(Number.isFinite)||Math.abs(v.x)>WD.HALF+400||Math.abs(v.z)>WD.HALF+400){bad++;}
              if(v.y>maxy)maxy=v.y;if(v.y<miny)miny=v.y;} return {bad,miny:+miny.toFixed(1),maxy:+maxy.toFixed(1)}};
          const a=sim(60*40,12345);
          await new Promise(r=>setTimeout(r,600));
          const R=G.R,gl=R.gl;let calls=0,tris=0;const od=gl.drawElements.bind(gl),oa=gl.drawArrays.bind(gl);
          gl.drawElements=function(m,c,t,o){calls++;tris+=c/3;return od(m,c,t,o)};gl.drawArrays=function(m,f,c){calls++;tris+=c/3;return oa(m,f,c)};
          let n=0;await new Promise(res=>{function f(){n++;if(n<5)requestAnimationFrame(f);else res()}requestAnimationFrame(f)});
          gl.drawElements=od;gl.drawArrays=oa;
          const v=G.veh;return Object.assign(a,{calls:Math.round(calls/n),ktris:Math.round(tris/n/1000),heap:Math.round((performance.memory||{}).usedJSHeapSize/1e6),end:[Math.round(v.x),Math.round(v.z)]})}""",p)
        print(p['id'],json.dumps(r))
    print('LOGS',logs[:15]); b.close()

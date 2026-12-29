"""Scripted drifting around the plaza to test Drift Attack scoring. usage: drift_test.py nova,viper 42 hold"""
import json,sys
from playwright.sync_api import sync_playwright
import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),".."))
cars=sys.argv[1].split(',') if len(sys.argv)>1 else ['nova']
R=float(sys.argv[2]) if len(sys.argv)>2 else 42
MODE=sys.argv[3] if len(sys.argv)>3 else 'hold'
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    pg=b.new_page(); pg.goto('file://'+ROOT+'/index.html'); pg.wait_for_function("window.TZ && TZ.G.loaded",timeout=300000)
    for car in cars:
        r=pg.evaluate("""([car,R,MODE])=>{Save.d.sel=car;G.scene='menu';Events.start('drift');const P=WD.plaza;let out=[],hp=0,sc=0;
          const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
          Hud.controls=()=>{const v=G.veh,qx=v.x-P.x,qz=v.z-P.z,r=Math.hypot(qx,qz)||1;
            const psiT=Math.atan2(qz,-qx)+Math.max(-.9,Math.min(.9,(r-R)/R*1.6));const d=wrap(psiT-v.yaw);
            hp+=1/60;const pulse=MODE==='hold'?v.speed>15:((hp%1.6)<.8&&v.speed>15);
            return {steer:Math.max(-1,Math.min(1,-d*2.4)),gas:v.speed<26?1:.6,brake:0,hand:pulse,nitro:false}};
          for(let n=0;n<100*60;n++){stepGame(1/60);const v=G.veh;if(n%600===0)out.push([+G.ev.t.toFixed(1),Math.round(v.speed),Math.round(Math.hypot(v.x-P.x,v.z-P.z)),Math.round(Events.driftScore()),G.ev.state])}
          return {out,score:Events.driftScore(),res:G.results&&G.results.kind,medal:G.results&&G.results.medal}}""",[car,R,MODE])
        print(car,json.dumps(r))
    b.close()

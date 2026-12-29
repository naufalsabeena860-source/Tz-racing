"""Calibration of event medal times for every car (analytic par vs AI-simulated). usage: calib_events.py <car|all> <events> [skill]"""
import sys, json
from playwright.sync_api import sync_playwright
import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),".."))
cars=sys.argv[1].split(',') if len(sys.argv)>1 and sys.argv[1] not in ('','all') else None
evs=sys.argv[2].split(',') if len(sys.argv)>2 else ['ta','climb','alpine','dash','adesc','mdesc','drag']
skill=float(sys.argv[3]) if len(sys.argv)>3 else .95
JS="""(args)=>{
 const [cid, evid, skill] = args; const W=G.W;
 Save.d.sel=cid; Save.d.up[cid]=Save.d.up[cid]||{eng:0,tur:0,tyr:0,brk:0};
 window.__last=null; if(!Events.__hooked){const o=Events.finish; Events.finish=function(x){window.__last=x; return o.call(this,x)}; Events.__hooked=1;}
 G.autoDrive=skill; G.autoRoad=null; G.results=null; G.scene='menu';
 const rev=(R)=>{const r={n:R.n,closed:false};r.x=Float32Array.from(R.x).reverse();r.z=Float32Array.from(R.z).reverse();r.tx=Float32Array.from(R.tx).reverse().map(v=>-v);r.tz=Float32Array.from(R.tz).reverse().map(v=>-v);prepAI(r);return r};
 Events.start(evid);
 const ev=G.ev, rc=G.race, cl=G.climb;
 if(evid==='dash'){prepAI(W.roads.by.dash);G.autoRoad=W.roads.by.dash}
 if(evid==='drag'){prepAI(W.roads.by.strip);G.autoRoad=W.roads.by.strip}
 if(evid==='adesc'){G.autoRoad=rev(W.roads.by.alpine)} if(evid==='mdesc'){G.autoRoad=rev(W.roads.by.mountain)}
 const g = ev? {g:ev.gold,s:ev.silver,b:ev.bronze,sim:ev.sim} : rc? {g:rc.gold,s:rc.silver,b:rc.bronze} : cl? {g:cl.gold,s:cl.silver,b:cl.bronze}:{};
 let n=0; const lim=(evid==='ta'?900:400)*60; while(n<lim){ stepGame(1/60); n++; if(G.scene==='results') break; }
 const r=G.results, o=window.__last;
 let t = o? o.value : (r && r.t) ; 
 return {car:cid, maxV:Math.round(G.veh.st.maxV*3.6), ev:evid, t: t? +t.toFixed(1):null, g:+((g.g||0).toFixed(1)), s:+((g.s||0).toFixed(1)), sim:g.sim?+g.sim.toFixed(1):0, simT:+(n/60).toFixed(0), medal: r? (r.medal!==undefined?r.medal:null):null};
}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':1280,'height':720}); logs=[]
    pg.on('pageerror',lambda e:logs.append('PAGEERROR '+str(e)))
    pg.goto('file://'+ROOT+'/index.html'); pg.wait_for_function("window.TZ && TZ.G.loaded",timeout=300000)
    ids=cars or pg.evaluate("CARS.map(c=>c.id)")
    for c in ids:
        for e in evs:
            try: r=pg.evaluate(JS,[c,e,skill]); print(json.dumps(r),flush=True)
            except Exception as ex: print(c,e,'ERR',str(ex)[:150],flush=True)
    print('\n'.join(logs[:10])); b.close()

"""Teleports to the new hubs (camp, airstrip, lodge, summits) and takes screenshots."""
import sys, base64, json
from playwright.sync_api import sync_playwright
import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),"..")); OUT=os.path.join(ROOT,'tools','out')+'/'; os.makedirs(OUT,exist_ok=True)
spots=sys.argv[1:] or ['camp','strip','lodge','summit2','dash','map']
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':1280,'height':720}); logs=[]
    pg.on('console',lambda m:logs.append(m.type+': '+m.text) if m.type in('error','warning') and 'GL Driver' not in m.text else None); pg.on('pageerror',lambda e:logs.append('PAGEERROR '+str(e)))
    pg.goto('file://'+ROOT+'/index.html'); pg.wait_for_function("window.TZ && TZ.G.loaded",timeout=300000)
    pg.evaluate("TZ.G.scene='menu'; TZ.G.noUI=true; TZ.Save.d.set.weather='day'")
    def at(js):
        pg.evaluate("(()=>{const W=TZ.G.W; const p=(%s); startFree({x:p.x,z:p.z,yaw:p.yaw}); setWeather('day',true); TZ.G.noUI=true; TZ.Safe.fixPlayer && 0;})()"%js)
        pg.wait_for_timeout(2500)
    S={
     'camp':"({x:1090,z:700,yaw:Math.PI/2})",
     'strip':"({x:1000,z:140,yaw:Math.PI/2})",
     'lodge':"({x:WD.lodge.x+5,z:WD.lodge.z+62,yaw:Math.PI})",
     'summit2':"(()=>{const r=W.roads.alpine,i=r.n-30;return {x:r.x[i],z:r.z[i],yaw:Math.atan2(r.tx[i],r.tz[i])}})()",
     'alpmid':"(()=>{const r=W.roads.alpine,i=Math.floor(r.n*.55);return {x:r.x[i],z:r.z[i],yaw:Math.atan2(r.tx[i],r.tz[i])}})()",
     'dash':"(()=>{const r=W.roads.by.dash,i=Math.floor(r.n*.45);return {x:r.x[i],z:r.z[i],yaw:Math.atan2(r.tx[i],r.tz[i])}})()",
     'dash2':"(()=>{const r=W.roads.by.dash,i=Math.floor(r.n*.2);return {x:r.x[i],z:r.z[i],yaw:Math.atan2(r.tx[i],r.tz[i])}})()",
    }
    for k in spots:
        if k=='map':
            d=pg.evaluate("TZ.G.W.mapCanvas.toDataURL('image/png')"); open(OUT+'/map.png','wb').write(base64.b64decode(d.split(',')[1])); continue
        at(S[k]); pg.screenshot(path=OUT+'/pl_%s.png'%k); print(k, pg.evaluate("(()=>{const v=TZ.G.veh;return [Math.round(v.x),Math.round(v.y),Math.round(v.z)]})()"))
    print('\n'.join(logs[:15])); b.close()

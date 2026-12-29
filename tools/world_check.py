"""Boots the world, prints road lengths + writes the island map PNG."""
import sys, base64
from playwright.sync_api import sync_playwright
import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),"..")); OUT=os.path.join(ROOT,'tools','out')+'/'; os.makedirs(OUT,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':1280,'height':720}); logs=[]
    pg.on('console',lambda m:logs.append(m.type+': '+m.text) if m.type in('error','warning') and 'GL Driver' not in m.text else None); pg.on('pageerror',lambda e:logs.append('PAGEERROR '+str(e)))
    pg.add_init_script("window.__t0=performance.now()")
    pg.goto('file://'+ROOT+'/index.html')
    try: pg.wait_for_function("window.TZ && TZ.G.loaded",timeout=300000)
    except Exception as e: print('TIMEOUT', e)
    print('loaded ms', pg.evaluate("Math.round(performance.now()-window.__t0)"))
    print(pg.evaluate("JSON.stringify({heap: performance.memory? Math.round(performance.memory.usedJSHeapSize/1e6):null, roads: TZ.G.W.roads.roads.map(r=>[r.id,Math.round(r.L)])})"))
    d=pg.evaluate("TZ.G.W.mapCanvas.toDataURL('image/png')")
    open(OUT+'/map.png','wb').write(base64.b64decode(d.split(',')[1]))
    print('\n'.join(logs[:15]))
    b.close()

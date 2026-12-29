"""Screenshots of the Events hub and the in-event HUDs."""
import sys,json
from playwright.sync_api import sync_playwright
import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),"..")); OUT=os.path.join(ROOT,'tools','out')+'/'
import os; os.makedirs(OUT,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':1280,'height':720}); logs=[]
    pg.on('console',lambda m:logs.append(m.type+': '+m.text) if m.type in('error','warning') and 'GL Driver' not in m.text else None); pg.on('pageerror',lambda e:logs.append('PAGEERROR '+str(e)))
    pg.goto('file://'+ROOT+'/index.html'); pg.wait_for_function("window.TZ && TZ.G.loaded",timeout=300000)
    pg.evaluate("TZ.Save.d.cash=400000; TZ.G.scene='menu'")
    def shot(name,js,wait=1200):
        pg.evaluate(js); pg.wait_for_timeout(wait); pg.screenshot(path=OUT+name+'.png')
    shot('events',"G.eventsFrom='menu'; goScene('events')",1500)
    shot('events2',"Screens.evSel=5",800) if False else None
    # in-event HUDs
    for ev,steps,nm in [('drift',60*8,'drift'),('rush',60*8,'rush'),('drag',60*6,'drag'),('ta',60*8,'ta'),('dash',60*10,'dash')]:
        pg.evaluate("(e)=>{G.scene='menu';Events.start(e)}",ev)
        pg.evaluate("(n)=>{for(let i=0;i<n;i++)stepGame(1/60)}",steps)
        pg.wait_for_timeout(1200); pg.screenshot(path=OUT+'hud_'+nm+'.png')
    # elimination results
    pg.evaluate("G.scene='menu'; startRace({elim:true})"); pg.evaluate("G.autoDrive=.9;for(let i=0;i<60*5;i++)stepGame(1/60)")
    pg.wait_for_timeout(1200); pg.screenshot(path=OUT+'hud_elim.png')
    print('\n'.join(logs[:20])); b.close()

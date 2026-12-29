#!/usr/bin/env python3
"""Screenshots every menu screen (dealer, garage, setup, settings, records, map, pause, results). usage: python3 tools/screens.py [outdir]"""
import sys, os
from playwright.sync_api import sync_playwright
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(ROOT,'tools','out'); os.makedirs(OUT,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':1280,'height':720}); logs=[]
    pg.on('console',lambda m:logs.append(m.type+': '+m.text) if m.type in('error','warning') and 'GL Driver' not in m.text else None); pg.on('pageerror',lambda e:logs.append('PAGEERROR '+str(e)))
    pg.goto('file://'+ROOT+'/index.html'); pg.wait_for_function("window.TZ && TZ.G.loaded",timeout=180000)
    pg.evaluate("TZ.G.scene='menu'; TZ.Save.d.cash=400000"); pg.wait_for_timeout(600)
    def shot(name,js,wait=900):
        pg.evaluate(js); pg.wait_for_timeout(wait); pg.screenshot(path=OUT+'/'+name+'.png')
    shot('menu',"setupMenuScene()",1200)
    shot('dealer',"G.dealerIdx=4; G.dealerFrom='menu'; setShow(CARS[4].id); goScene('dealer')",1500)
    shot('dealer_owned',"G.dealerIdx=0; setShow(CARS[0].id)",1200)
    shot('garage',"G.garageFrom='menu'; setShow(Save.d.sel); goScene('garage')",1500)
    shot('setup',"Screens.setupMode='race'; goScene('setup')")
    shot('settings',"goScene('settings')")
    shot('records',"goScene('records')")
    shot('map',"startFree(); G.mapReturn='play'; goScene('map')",1800)
    shot('pause',"goScene('pause')")
    print('\n'.join(logs[:20])); b.close()

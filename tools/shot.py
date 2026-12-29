#!/usr/bin/env python3
"""Headless smoke test: boots the game in Chromium, walks the menus, drives, and saves screenshots.
usage: python3 tools/shot.py [outdir]"""
import sys, os, time
from playwright.sync_api import sync_playwright
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(ROOT,'tools','out'); os.makedirs(OUT,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(viewport={'width':1280,'height':720}); logs=[]
    pg.on('console',lambda m:logs.append(m.type+': '+m.text) if m.type in('error','warning') and 'GL Driver' not in m.text else None); pg.on('pageerror',lambda e:logs.append('PAGEERROR '+str(e)))
    pg.goto('file://'+ROOT+'/index.html'); pg.wait_for_function("window.TZ && TZ.G.scene==='splash' && TZ.G.sceneT>1.6",timeout=400000); pg.screenshot(path=OUT+'/01_splash.png'); print('scene',pg.evaluate("TZ.G.scene"))
    pg.wait_for_function("window.TZ && TZ.G.loaded",timeout=400000); pg.wait_for_function("TZ.G.scene==='title' && TZ.G.sceneT>1.5",timeout=400000); pg.screenshot(path=OUT+'/02_title.png')
    print('scene',pg.evaluate("TZ.G.scene"))
    pg.mouse.click(640,360); pg.wait_for_timeout(1800); pg.screenshot(path=OUT+'/03_menu.png'); print('scene',pg.evaluate("TZ.G.scene"))
    print('\n'.join(logs[:10]))
    b.close()

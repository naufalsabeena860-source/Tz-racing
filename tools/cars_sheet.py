#!/usr/bin/env python3
"""Renders every car in the catalogue (no UI) and builds a contact sheet. usage: python3 tools/cars_sheet.py out.png [ang] [cols]"""
import sys, os
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/cars_sheet.png'; ANG=float(sys.argv[2]) if len(sys.argv)>2 else .6; COLS=int(sys.argv[3]) if len(sys.argv)>3 else 4
only=sys.argv[4].split(',') if len(sys.argv)>4 else None
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':1280,'height':720}); logs=[]
    pg.on('pageerror',lambda e:logs.append('PAGEERROR '+str(e)))
    pg.goto('file://'+ROOT+'/index.html'); pg.wait_for_function("window.TZ && TZ.G.loaded",timeout=180000)
    pg.evaluate("Save.d.set.quality='med'; applyQuality(); G.noUI=true; G.sheet=true; G.scene='menu'; setWeather('day',true)")
    ids=pg.evaluate("CARS.map(c=>c.id)"); ids=[i for i in ids if not only or i in only]; ims=[]
    for i,cid in enumerate(ids):
        pg.evaluate("(a)=>{ G.cam.ang=a[1]; G.cam.dist=a[2]; setShow(a[0]); G.show.yaw=0; }",[cid,ANG,float(os.environ.get('DIST','8.6'))])
        pg.wait_for_timeout(1700); pg.screenshot(path='/tmp/_c.png'); im=Image.open('/tmp/_c.png').crop((240,110,1040,610)).resize((450,281)); ims.append(im)
    rows=(len(ims)+COLS-1)//COLS; sheet=Image.new('RGB',(450*COLS,281*rows))
    for k,im in enumerate(ims): sheet.paste(im,((k%COLS)*450,(k//COLS)*281))
    sheet.save(OUT); print('saved',OUT,len(ims),'cars'); print('\n'.join(logs)); b.close()

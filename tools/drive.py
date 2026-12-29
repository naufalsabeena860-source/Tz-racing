#!/usr/bin/env python3
"""Headless gameplay test: free roam, circuit race and hill climb driven with the real keyboard. usage: python3 tools/drive.py [outdir]"""
import sys, os, json
from playwright.sync_api import sync_playwright
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(ROOT,'tools','out'); os.makedirs(OUT,exist_ok=True)
def run(pg,js): return pg.evaluate(js)
def hold(pg,keys,secs,snap=None,every=None):
    for k in keys: pg.keyboard.down(k)
    t0=run(pg,"TZ.G.time"); n=0; nxt=t0+(every or 1e9)
    while run(pg,"TZ.G.time")-t0<secs:
        pg.wait_for_timeout(250)
        if snap and every and run(pg,"TZ.G.time")>=nxt: pg.screenshot(path=OUT+'/%s_%d.png'%(snap,n)); n+=1; nxt+=every
    for k in keys: pg.keyboard.up(k)
def st(pg): return run(pg,"(()=>{const v=TZ.G.veh;return {x:+v.x.toFixed(1),y:+v.y.toFixed(1),z:+v.z.toFixed(1),spd:+(v.speed*3.6).toFixed(0),yaw:+v.yaw.toFixed(2),scene:TZ.G.scene,fps:TZ.G.fps}})()")
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':1280,'height':720}); logs=[]
    pg.on('console',lambda m:logs.append(m.type+': '+m.text) if m.type in('error','warning') and 'GL Driver' not in m.text else None); pg.on('pageerror',lambda e:logs.append('PAGEERROR '+str(e)))
    pg.goto('file://'+ROOT+'/index.html'); pg.wait_for_function("window.TZ && TZ.G.loaded",timeout=180000)
    mode=sys.argv[2] if len(sys.argv)>2 else 'all'
    run(pg,"TZ.Save.d.set.quality='low'; applyQuality && applyQuality()") if os.environ.get('LOWQ') else None
    if mode in('all','free'):
        run(pg,"TZ.G.scene='menu'; startFree()"); pg.wait_for_timeout(800); print('free start',st(pg)); pg.screenshot(path=OUT+'/free_0.png')
        hold(pg,['ArrowUp'],7,'free',3.5); print('after accel',st(pg))
        hold(pg,['ArrowUp','ArrowLeft'],2.5); print('left',st(pg)); pg.screenshot(path=OUT+'/free_turn.png')
        hold(pg,['ArrowUp','Space'],2); print('handbrake',st(pg)); pg.screenshot(path=OUT+'/free_drift.png')
        hold(pg,['ArrowDown'],3); print('brake',st(pg))
    if mode in('all','race'):
        run(pg,"startRace()"); pg.wait_for_timeout(500); pg.screenshot(path=OUT+'/race_grid.png')
        hold(pg,[],5.5,'race_cd',2.5); print('race state',run(pg,"TZ.G.race.state"))
        hold(pg,['ArrowUp'],9,'race',4.5); print('race drive',st(pg),run(pg,"TZ.G.race.all.map(c=>[c.name,c.rc.laps,Math.round(c.speed*3.6)])"))
    if mode in('all','climb'):
        run(pg,"startClimb()"); pg.wait_for_timeout(500); pg.screenshot(path=OUT+'/climb_0.png')
        hold(pg,[],4,'climb_cd',3); hold(pg,['ArrowUp'],8,'climb',4); print('climb',st(pg),run(pg,"JSON.stringify(TZ.G.climb&&{s:TZ.G.climb.state,t:TZ.G.climb.t})"))
    print('LOGS:'); print('\n'.join(logs[:20])); b.close()

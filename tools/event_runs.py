"""Scripted-driver runs of drag / dune bash / elimination / drift events."""
import sys, json
from playwright.sync_api import sync_playwright
import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),".."))
JS={
'drag':"""(cid)=>{Save.d.sel=cid;G.results=null;G.scene='menu';Events.start('drag');const S=WD.strip;
  Hud.controls=()=>{const v=G.veh;const d=wrapAng(Math.atan2(30,(S.z0-6)-v.z)-v.yaw);return {steer:clamp(-d*2.4,-1,1),gas:1,brake:0,hand:false,nitro:v.nitro>3}};
  let n=0;while(n<60*60){stepGame(1/60);n++;if(G.scene==='results')break;}const r=G.results;return {sim:G.ev.sim,gold:G.ev.gold,res:r&&r.big,medal:r&&r.medal,extra:r&&r.extra}}""",
'rush':"""(cid)=>{Save.d.sel=cid;G.results=null;G.scene='menu';Events.start('rush');let stuck=0,lx=0,lz=0,resets=0;
  Hud.controls=()=>{const v=G.veh,g=G.ev.gates[Math.min(G.ev.got,G.ev.gates.length-1)];const d=wrapAng(Math.atan2(g.x-v.x,g.z-v.z)-v.yaw);return {steer:clamp(-d*2,-1,1),gas:Math.abs(d)>1.3?.3:1,brake:0,hand:false,nitro:false}};
  let n=0;while(n<400*60){stepGame(1/60);n++;if(G.scene==='results')break;}const r=G.results;return {n:G.ev.gates.length,got:G.ev.got,t:+G.ev.t.toFixed(1),res:r&&r.big,medal:r&&r.medal,gates:G.ev.gates.map(g=>[Math.round(g.x),Math.round(g.z),Math.round(g.y)])}}""",
'elim':"""(cid)=>{Save.d.sel=cid;G.results=null;G.scene='menu';G.autoDrive=.9;Events.start('elim');let n=0;while(n<400*60){stepGame(1/60);n++;if(G.scene==='results')break;}const r=G.results;return {n:n/60,pos:r&&r.pos,rows:r&&r.rows.map(x=>[x.name,+x.t.toFixed(0)]),cash:r&&r.cash}}""",
'drift':"""(cid)=>{Save.d.sel=cid;G.results=null;G.scene='menu';Events.start('drift');const P=WD.plaza;let sc=0,mx=0;
  Hud.controls=()=>{const v=G.veh,t=G.time;return {steer:.9,gas:1,brake:0,hand:v.speed>13,nitro:false}};
  const v0=G.veh; let n=0,sm=0;while(n<110*60){stepGame(1/60);n++;sm=Math.max(sm,Events.driftScore());if(G.scene==='results')break;}const r=G.results;return {res:r&&r.big,medal:r&&r.medal,maxLive:sm,dist:Math.round(Math.hypot(G.veh.x-P.x,G.veh.z-P.z))}}"""
}
which=sys.argv[1]; cars=sys.argv[2].split(',')
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    pg=b.new_page(); logs=[]; pg.on('pageerror',lambda e:logs.append('PAGEERROR '+str(e)))
    pg.goto('file://'+ROOT+'/index.html'); pg.wait_for_function("window.TZ && TZ.G.loaded",timeout=300000)
    for c in cars: print(which,c,json.dumps(pg.evaluate(JS[which],c)),flush=True)
    print('\n'.join(logs[:10])); b.close()

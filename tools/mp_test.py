#!/usr/bin/env python3
"""Two-browser multiplayer integration test (needs: node, playwright+chromium). Starts a local test server, joins two clients,
checks remote cars, chat, a full online race with results, and leaving.   usage: python3 tools/mp_test.py [outdir]"""
import sys, os, time, json, subprocess
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'tools', 'out_mp'); os.makedirs(OUT, exist_ok=True)
PORT = 8791; SW, SH = 960, 540; K = SW / 1280.0
srv = subprocess.Popen(['node', os.path.join(ROOT, 'tools', 'mp_server.js')], env=dict(os.environ, PORT=str(PORT), QUIET='1'), stdout=subprocess.PIPE, text=True)
print(srv.stdout.readline().strip())
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + ((' :: ' + str(info)) if info != '' else '')); sys.stdout.flush()
    if not ok: fails.append(name)
logs = {'A': [], 'B': []}
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'])
    pages = {}
    for n in 'AB':
        pg = b.new_page(viewport={'width': SW, 'height': SH}); pages[n] = pg
        pg.on('console', lambda m, n=n: logs[n].append(m.type + ': ' + m.text) if m.type in ('error', 'warning') and 'GL Driver' not in m.text and 'GPU stall' not in m.text else None)
        pg.on('pageerror', lambda e, n=n: logs[n].append('PAGEERROR ' + str(e)))
        pg.goto('file://' + ROOT + '/index.html')
    A, B = pages['A'], pages['B']
    for n, pg in pages.items():
        pg.wait_for_function("window.TZ && TZ.G.loaded && TZ.G.scene==='title'", timeout=600000)
        pg.evaluate("""n => { const S = TZ.Save.d.set; S.server = 'ws://127.0.0.1:%d'; S.name = n === 'A' ? 'Alice' : 'Bob'; S.quality = 'low'; TZ.Save.persist(); }""" % PORT, n)
    print('both loaded'); sys.stdout.flush()
    # --- A goes through the real menus: title -> menu -> ONLINE -> PRIVATE SESSION
    A.mouse.click(640 * K, 360 * K); A.wait_for_function("TZ.G.scene==='menu'", timeout=200000); A.wait_for_timeout(1200)
    A.mouse.click(200 * K, 580 * K); A.wait_for_function("TZ.G.scene==='online'", timeout=200000); A.wait_for_timeout(2500); A.screenshot(path=OUT + '/01_online_screen.png')
    check('online screen opens + connects', A.evaluate("TZ.Net.status") == 'online', A.evaluate("TZ.Net.statusText()[0]"))
    A.mouse.click(900 * K, 280 * K); A.wait_for_function("!!TZ.Net.room", timeout=100000)
    code = A.evaluate("TZ.Net.room.code"); check('A created a private session', len(code) == 4, code)
    A.wait_for_function("TZ.G.scene==='play'", timeout=300000)
    # --- B joins by code (through the API; keyboard UI tested separately)
    # B joins through the real UI: menu -> ONLINE -> JOIN WITH CODE -> on-screen keyboard (typed on the physical keyboard)
    B.mouse.click(640 * K, 360 * K); B.wait_for_function("TZ.G.scene==='menu'", timeout=200000); B.wait_for_timeout(1200)
    B.mouse.click(200 * K, 580 * K); B.wait_for_function("TZ.G.scene==='online'", timeout=200000); B.wait_for_function("TZ.Net.status==='online'", timeout=100000); B.wait_for_timeout(1500)
    B.mouse.click(900 * K, 385 * K); B.wait_for_function("TZ.G.scene==='online'", timeout=100000); B.wait_for_timeout(2500)
    check('keyboard opens for the code', B.evaluate("Keyboard.active")); B.screenshot(path=OUT + '/01b_keyboard.png')
    B.keyboard.type(code.lower()); B.wait_for_timeout(2500); check('typed code shows (upper-cased)', B.evaluate("Keyboard.value") == code, B.evaluate("Keyboard.value"))
    B.keyboard.press('Enter')
    B.wait_for_function("!!TZ.Net.room && TZ.G.scene==='play'", timeout=300000)
    check('B joined the same session', B.evaluate("TZ.Net.room.code") == code)
    A.wait_for_function("TZ.Net.count()===2", timeout=60000); B.wait_for_function("TZ.Net.count()===2", timeout=60000)
    check('both see 2 players', True)
    check('B is not host, A is host', A.evaluate("TZ.Net.host()") and not B.evaluate("TZ.Net.host()"))
    # --- remote cars appear and match
    A.wait_for_function("TZ.Net.vehs().length===1", timeout=200000); B.wait_for_function("TZ.Net.vehs().length===1", timeout=200000)
    for _ in range(3): A.wait_for_timeout(1500)
    pa = A.evaluate("({x:TZ.G.veh.x,z:TZ.G.veh.z})"); pb = B.evaluate("({x:TZ.G.veh.x,z:TZ.G.veh.z})")
    ra = A.evaluate("(()=>{const v=TZ.Net.vehs()[0];return {x:v.x,z:v.z,name:v.name}})()"); rb = B.evaluate("(()=>{const v=TZ.Net.vehs()[0];return {x:v.x,z:v.z,name:v.name}})()")
    dAB = ((ra['x'] - pb['x']) ** 2 + (ra['z'] - pb['z']) ** 2) ** .5; dBA = ((rb['x'] - pa['x']) ** 2 + (rb['z'] - pa['z']) ** 2) ** .5
    check("A sees Bob's car where Bob is", dAB < 3, '%.2f m (%s)' % (dAB, ra['name'])); check("B sees Alice's car where Alice is", dBA < 3, '%.2f m (%s)' % (dBA, rb['name']))
    # --- movement is replicated: B is moved by its own physics (AI drives it round the circuit)
    B.evaluate("(()=>{ const W=TZ.G.W, r=W.roads.circ, i=40; TZ.G.autoDrive=.9; TZ.G.autoRoad=r; placeVeh(TZ.G.veh, r.x[i], r.z[i], Math.atan2(r.tx[i], r.tz[i]), W); TZ.G.veh.vF=15; TZ.G.veh.vx=Math.sin(TZ.G.veh.yaw)*15; TZ.G.veh.vz=Math.cos(TZ.G.veh.yaw)*15; })()")
    A.wait_for_timeout(4000)
    sp = A.evaluate("TZ.Net.vehs()[0].speed"); mv = B.evaluate("TZ.G.veh.speed")
    pb2 = B.evaluate("({x:TZ.G.veh.x,z:TZ.G.veh.z})"); ra2 = A.evaluate("(()=>{const v=TZ.Net.vehs()[0];return {x:v.x,z:v.z}})()")
    d2 = ((ra2['x'] - pb2['x']) ** 2 + (ra2['z'] - pb2['z']) ** 2) ** .5
    check("B's teleport + driving shows up on A", d2 < 25, 'dist %.1f m  speed A-view %.1f / real %.1f' % (d2, sp, mv)); A.screenshot(path=OUT + '/02_A_world.png')
    B.evaluate("TZ.G.autoDrive=0")
    # --- chat
    A.evaluate("TZ.Net.say('GG from Alice')"); B.wait_for_function("TZ.Net.feed.some(f => f.m === 'GG from Alice')", timeout=30000); check('chat is delivered', True)
    # --- players screen (host UI)
    A.evaluate("TZ.G.playersFrom='play'; goScene('players')"); A.wait_for_timeout(2500); A.screenshot(path=OUT + '/03_players_screen.png')
    A.evaluate("G.scene='play'")
    # --- name tag screenshot: put Bob right in front of Alice
    B.evaluate("(()=>{ const a = TZ.Net.vehs()[0]; })()") if False else None
    pa = A.evaluate("({x:TZ.G.veh.x,z:TZ.G.veh.z,y:TZ.G.veh.yaw})")
    B.evaluate("p => { const W=TZ.G.W, v=TZ.G.veh; placeVeh(v, p.x + Math.sin(p.y)*14 + Math.cos(p.y)*3, p.z + Math.cos(p.y)*14 - Math.sin(p.y)*3, p.y, W); v.vF=0; v.vx=0; v.vz=0; }", pa)
    A.wait_for_timeout(5000); A.screenshot(path=OUT + '/02b_nametag.png')
    # --- reconnect: B's socket dies -> game says so, retries, and puts B back in the same session
    B.evaluate("TZ.Net.ws.close()"); B.wait_for_function("!TZ.Net.room || TZ.Net.retry", timeout=60000)
    B.wait_for_function("!!TZ.Net.room && TZ.Net.count()===2 && TZ.Net.status==='online'", timeout=300000); check('B reconnected into the same session', B.evaluate("TZ.Net.room.code") == code)
    A.wait_for_function("TZ.Net.count()===2 && TZ.Net.vehs().length===1", timeout=200000); check('A sees B again after the reconnect', True)
    # --- race
    A.evaluate("TZ.Net.send({t:'cfg', laps:1})"); A.wait_for_timeout(800)
    check('host config reaches B', B.evaluate("TZ.Net.room.cfg.laps") == 1)
    A.evaluate("TZ.Net.requestRace()")
    for pg in (A, B): pg.wait_for_function("TZ.G.race && TZ.G.race.online", timeout=100000)
    check('race started on both', True); A.wait_for_timeout(1500); A.screenshot(path=OUT + '/04_race_grid_A.png')
    for pg in (A, B): pg.wait_for_function("TZ.G.race.state !== 'countdown'", timeout=300000)
    check('race countdown finished on both (same server clock)', True)
    setup = """off => { const W=TZ.G.W, r=W.roads.circ, n=r.n, v=TZ.G.veh, i=n-off; TZ.G.autoDrive=.95; TZ.G.autoRoad=r; placeVeh(v, r.x[i], r.z[i], Math.atan2(r.tx[i], r.tz[i]), W);
      v.vF=20; v.vx=Math.sin(v.yaw)*20; v.vz=Math.cos(v.yaw)*20; v.rc.laps=TZ.G.race.laps; v.rc.prev=i; v.rc.prog=TZ.G.race.laps*n+i; v.ai_i=i; }"""
    A.evaluate(setup, 6); B.evaluate(setup, 14)
    for pg in (A, B): pg.wait_for_function("TZ.G.scene==='results'", timeout=600000)
    ra = A.evaluate("TZ.G.results.rows.map(r => r.name + ':' + (r.t ? r.t.toFixed(1) : r.lbl))"); rb = B.evaluate("TZ.G.results.rows.map(r => r.name + ':' + (r.t ? r.t.toFixed(1) : r.lbl))")
    check('results arrive on both with the same order', [x.split(':')[0] for x in ra] == [x.split(':')[0] for x in rb], '%s | %s' % (ra, rb))
    check('A (ahead) finished first', ra[0].startswith('Alice'), ra)
    check('B was paid / ranked 2nd', B.evaluate("TZ.G.results.pos") == 2 and A.evaluate("TZ.G.results.pos") == 1, (A.evaluate("TZ.G.results.pos"), B.evaluate("TZ.G.results.pos")))
    A.screenshot(path=OUT + '/05_results_A.png')
    A.evaluate("TZ.G.autoDrive=0"); B.evaluate("TZ.G.autoDrive=0")
    A.evaluate("TZ.Net.backToSession()"); B.evaluate("TZ.Net.backToSession()")
    for pg in (A, B): pg.wait_for_function("TZ.G.scene==='play' && !TZ.G.race", timeout=200000)
    check('back in free roam, session still alive', A.evaluate("TZ.Net.room.state") == 'free' and A.evaluate("TZ.Net.count()") == 2)
    A.wait_for_timeout(2500); B.screenshot(path=OUT + '/06_B_after_race.png')
    # --- leave
    B.evaluate("TZ.Net.leave()"); A.wait_for_function("TZ.Net.count()===1", timeout=60000); check('A notices B leaving', True)
    ser = json.loads(__import__('urllib.request').request.urlopen('http://127.0.0.1:%d/' % PORT).read()); check('server stats', ser['online'] >= 1, ser)
    errs = [l for n in logs for l in logs[n] if 'WebSocket' not in l]
    check('no browser errors', not errs, errs[:6])
    b.close()
finally:
    srv.terminate()
print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASSED')

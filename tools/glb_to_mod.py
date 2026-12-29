#!/usr/bin/env python3
"""
glb_to_mod.py - turn a car model (.glb, glTF 2.0 binary) into a TZ Racing car mod.

    python3 tools/glb_to_mod.py my_car.glb --id mycar --name "My Car" --price 60000 --top 260 --length 4.6

Only use models you made yourself or that are licensed for this use.  Result: mods/cars/<id>.js  and an entry in mods/manifest.js
(run  python3 tools/sync_android.py  afterwards when you build the APK).

How the model is read
  * every mesh / node is flattened to world space; wheels (nodes, meshes or materials whose name contains wheel / tyre / tire / rim)
    are removed - the game draws its own animated wheels (so rims can be changed) and uses the wheel nodes only to find the wheel positions
  * materials are sorted by name:  paint|body|carpaint -> paintable body colour, glass|window|windscreen -> transparent glass,
    headlight|headlamp -> front lights, taillight|brakelight|rearlight -> rear lights, chrome|trim|metal -> metal trim,
    interior|seat|dash|leather -> interior, everything else keeps its own base colour.  --paint "Mat1,Mat2" overrides the paint list.
  * textures are not used (flat base colours only).  Draco / meshopt compressed files are not supported (export without compression).
  * model must face +Z or use --forward (-z, +x, -x ...).   Units are scaled so that the car is --length metres long (default 4.6).
"""
import argparse, base64, json, math, os, re, struct, sys
import numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT2': 4, 'MAT3': 9, 'MAT4': 16}

def load_glb(path):
    d = open(path, 'rb').read()
    magic, ver, ln = struct.unpack('<4sII', d[:12])
    if magic != b'glTF' or ver != 2: sys.exit('not a binary glTF 2.0 (.glb) file')
    off, js, binc = 12, None, b''
    while off < len(d):
        cl, ctp = struct.unpack('<II', d[off:off + 8]); chunk = d[off + 8:off + 8 + cl]; off += 8 + cl
        if ctp == 0x4E4F534A: js = json.loads(chunk.decode('utf8'))
        elif ctp == 0x004E4942 and not binc: binc = chunk
    if js is None: sys.exit('no JSON chunk')
    for e in js.get('extensionsRequired', []):
        sys.exit('unsupported glTF extension: ' + e + ' (export without Draco/meshopt compression)')
    return js, binc

def accessor(js, binc, i):
    a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']] if 'bufferView' in a else None
    dt, n, k = CT[a['componentType']], a['count'], NC[a['type']]
    if bv is None: return np.zeros((n, k), dt)
    base = bv.get('byteOffset', 0) + a.get('byteOffset', 0); isz = np.dtype(dt).itemsize; stride = bv.get('byteStride') or isz * k
    if stride == isz * k: arr = np.frombuffer(binc, dtype=dt, count=n * k, offset=base).reshape(n, k)
    else:
        arr = np.empty((n, k), dt)
        for r in range(n): arr[r] = np.frombuffer(binc, dtype=dt, count=k, offset=base + r * stride)
    if a.get('normalized') and dt != np.float32: arr = arr.astype(np.float32) / float(np.iinfo(dt).max)
    return arr

def trs(n):
    if 'matrix' in n: return np.array(n['matrix'], np.float64).reshape(4, 4).T
    t = n.get('translation', [0, 0, 0]); q = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1])
    x, y, z, w = q; R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    m = np.eye(4); m[:3, :3] = R * np.array(s)[None, :]; m[:3, 3] = t; return m

def classify(name):
    n = name.lower()
    if re.search(r'wheel|tyre|tire|rim|brake.?disc|caliper|hubcap', n): return 'wheel'
    if re.search(r'glass|window|windscreen|windshield', n): return 'glass'
    if re.search(r'head.?(light|lamp)|front.?light|\bdrl\b', n): return 'lf'
    if re.search(r'tail.?(light|lamp)|brake.?light|rear.?light', n): return 'lr'
    if re.search(r'interior|seat|dash|leather|cabin|steering|carpet', n): return 'int'
    if re.search(r'chrome|trim|metal|alu|mirror.?frame|exhaust', n): return 'trim'
    if re.search(r'paint|body|carpaint|shell', n): return 'paint'
    return None

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('glb'); ap.add_argument('--id', required=True); ap.add_argument('--name'); ap.add_argument('--cls', default='Custom')
    ap.add_argument('--price', type=int, default=50000); ap.add_argument('--top', type=int, default=240, help='top speed km/h')
    ap.add_argument('--stats', default='6,6,6,6', help='speed,accel,handling,braking (1-10)'); ap.add_argument('--drive', default='rwd', choices=['rwd', 'fwd', 'awd'])
    ap.add_argument('--off', type=float, default=.2, help='off-road ability 0-1'); ap.add_argument('--paint-default', type=int, default=0, help='default paint index 0-11')
    ap.add_argument('--length', type=float, default=4.6); ap.add_argument('--scale', type=float, help='explicit scale instead of --length')
    ap.add_argument('--forward', default='+z', choices=['+z', '-z', '+x', '-x']); ap.add_argument('--paint', help='comma list of material names that take the paint colour')
    ap.add_argument('--wheel-radius', type=float, default=.34); ap.add_argument('--ev', action='store_true'); ap.add_argument('--outdir', default=None)
    a = ap.parse_args()
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); outdir = a.outdir or os.path.join(root, 'mods')
    js, binc = load_glb(a.glb); mats = js.get('materials', [])
    paint_names = [s.strip().lower() for s in a.paint.split(',')] if a.paint else None
    # ---- collect world-space triangles ----
    scene = js['scenes'][js.get('scene', 0)]; items = []; wheels = []
    def walk(ni, parent):
        n = js['nodes'][ni]; m = parent @ trs(n); nm = n.get('name', '')
        if 'mesh' in n:
            for pi, pr in enumerate(js['meshes'][n['mesh']]['primitives']):
                if pr.get('mode', 4) != 4 or 'POSITION' not in pr['attributes']: continue
                P = accessor(js, binc, pr['attributes']['POSITION']).astype(np.float64)
                N = accessor(js, binc, pr['attributes']['NORMAL']).astype(np.float64) if 'NORMAL' in pr['attributes'] else None
                I = accessor(js, binc, pr['indices']).reshape(-1).astype(np.int64) if 'indices' in pr else np.arange(len(P))
                if N is None:
                    N = np.zeros_like(P); t = I.reshape(-1, 3); fn = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])
                    for k in range(3): np.add.at(N, t[:, k], fn)
                Pw = (P @ m[:3, :3].T) + m[:3, 3]; Nw = N @ np.linalg.inv(m[:3, :3]).T
                Nw /= np.maximum(np.linalg.norm(Nw, axis=1, keepdims=True), 1e-9)
                mi = pr.get('material'); mat = mats[mi] if mi is not None else {}; mname = mat.get('name', ''); pbr = mat.get('pbrMetallicRoughness', {})
                col = pbr.get('baseColorFactor', [.6, .6, .6, 1])[:4]
                cat = classify(nm + ' ' + js['meshes'][n['mesh']].get('name', '') + ' ' + mname) if not (classify(mname) and classify(mname) != 'wheel') else classify(mname)
                if classify(nm) == 'wheel' or (classify(mname) == 'wheel'): cat = 'wheel'
                if cat is None and (mat.get('alphaMode') == 'BLEND' and col[3] < .9): cat = 'glass'
                if cat is None and pbr.get('metallicFactor', 0) > .7 and pbr.get('roughnessFactor', 1) < .5: cat = 'trim'
                if paint_names is not None: cat = 'paint' if mname.lower() in paint_names else (cat if cat not in ('paint',) else None)
                items.append(dict(P=Pw, N=Nw, I=I, col=col, mat=mname, cat=cat, node=nm))
        for c in n.get('children', []): walk(c, m)
    for r in scene['nodes']: walk(r, np.eye(4))
    if not items: sys.exit('no triangle meshes found')
    # ---- orientation: make the car face +Z ----
    rot = {'+z': np.eye(3), '-z': np.array([[-1, 0, 0], [0, 1, 0], [0, 0, -1]]), '+x': np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0]]), '-x': np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]])}[a.forward]
    for it in items: it['P'] = it['P'] @ rot.T; it['N'] = it['N'] @ rot.T
    body = [it for it in items if it['cat'] != 'wheel'] or items; wh = [it for it in items if it['cat'] == 'wheel']
    allp = np.concatenate([it['P'] for it in (body + wh)]); mn, mx = allp.min(0), allp.max(0)
    bp = np.concatenate([it['P'] for it in body]); bmn, bmx = bp.min(0), bp.max(0)
    sc = a.scale or (a.length / max(bmx[2] - bmn[2], 1e-6)); cx, cz = (bmn[0] + bmx[0]) / 2, (bmn[2] + bmx[2]) / 2; y0 = (allp[:, 1].min() if wh else bmn[1])
    def fix(P): return (P - np.array([cx, y0, cz])) * sc
    for it in items: it['P'] = fix(it['P'])
    L = (bmx[2] - bmn[2]) * sc; Wd = (bmx[0] - bmn[0]) * sc; H = (bmx[1] - y0) * sc
    # ---- wheel layout ----
    ww, wr = .28, a.wheel_radius; wx = Wd / 2 - ww; wzF, wzR = L * .3, -L * .3
    if wh:
        groups = {}
        for it in wh: groups.setdefault(it['node'] or it['mat'], []).append(it['P'])
        cs = []
        for k, ps in groups.items():
            p = np.concatenate(ps); lo, hi = p.min(0), p.max(0); cs.append(((lo + hi) / 2, hi - lo))
        if len(cs) >= 4 or len(cs) >= 2:
            zs = np.array([c[0][2] for c in cs]); front = zs > zs.mean(); rear = ~front
            if front.any() and rear.any(): wzF = float(zs[front].mean()); wzR = float(zs[rear].mean())
            sz = np.array([c[1] for c in cs]); wr = float(np.median(sz[:, 1]) / 2); ww = float(np.median(sz[:, 0])); wx = float(np.median([abs(c[0][0]) for c in cs]) - ww / 2)
    # ---- merge into categories ----
    parts = {}; stats = {}
    big = {}
    for it in body:
        if it['cat'] is None: big[it['mat']] = big.get(it['mat'], 0) + len(it['I']) // 3
    auto_paint = max(big, key=big.get) if (big and not any(it['cat'] == 'paint' for it in body)) else None
    cat_of = {'paint': 'body', 'glass': 'glass', 'lf': 'lf', 'lr': 'lr', 'trim': 'trim', 'int': 'int', None: 'dark'}
    acc = {}
    for it in body:
        cat = it['cat']
        if cat is None and it['mat'] and it['mat'] == auto_paint: cat = 'paint'
        part = cat_of[cat]; col = [1, 1, 1] if part == 'body' else [float(c) for c in it['col'][:3]]
        if part == 'glass': col = [.03, .045, .07]
        if part == 'lf': col = [1, 1, 1]
        if part == 'lr': col = [1, .06, .05]
        # unweld per primitive: positions are already per-vertex
        t = it['I'].reshape(-1, 3); T = len(t)
        acc.setdefault(part, []).append((it['P'], it['N'], np.tile(np.array(col, np.float32), (len(it['P']), 1)), it['I']))
    total_tris = 0
    for part, lst in acc.items():
        P, N, C, I, base = [], [], [], [], 0
        for p, n, c, i in lst: P.append(p); N.append(n); C.append(c); I.append(i + base); base += len(p)
        P = np.concatenate(P).astype('<f4'); N = np.concatenate(N).astype('<f4'); C = np.concatenate(C).astype('<f4'); I = np.concatenate(I)
        i32 = len(P) > 65535; I = I.astype('<u4' if i32 else '<u2'); total_tris += len(I) // 3
        parts[part] = dict(p=base64.b64encode(P.tobytes()).decode(), n=base64.b64encode(N.tobytes()).decode(), c=base64.b64encode(C.tobytes()).decode(), i=base64.b64encode(I.tobytes()).decode(), i32=bool(i32))
    if 'body' not in parts: print('WARNING: no paintable body material found - use --paint "MaterialName"', file=sys.stderr)
    if total_tris > 150000: print('WARNING: %d triangles - this is heavy for phones' % total_tris, file=sys.stderr)
    sp, ac, hd, br = [int(x) for x in a.stats.split(',')]
    spec = dict(id=re.sub(r'[^a-z0-9_]', '', a.id.lower()), name=a.name or a.id, cls=a.cls, L=round(L, 3), W=round(Wd, 3), roof=round(H, 3), belt=round(H * .62, 3), wr=round(wr, 3), ww=round(ww, 3), wx=round(wx, 3),
                wzF=round(wzF, 3), wzR=round(wzR, 3), sp=sp, ac=ac, hd=hd, br=br, top=a.top, price=a.price, paint=a.paint_default, drive=a.drive, off=a.off, ev=1 if a.ev else 0, plateY=.5, parts=parts)
    os.makedirs(os.path.join(outdir, 'cars'), exist_ok=True)
    fn = os.path.join(outdir, 'cars', spec['id'] + '.js')
    open(fn, 'w').write('/* TZ Racing car mod "%s" - generated by tools/glb_to_mod.py from %s */\nTZMods.addCar(%s);\n' % (spec['name'], os.path.basename(a.glb), json.dumps(spec, separators=(',', ':'))))
    man = os.path.join(outdir, 'manifest.js'); entry = 'cars/' + spec['id'] + '.js'
    txt = open(man).read() if os.path.exists(man) else 'window.TZ_MOD_MANIFEST = [\n];\n'
    if entry not in txt: txt = txt.replace('];', "  '%s',\n];" % entry, 1)
    open(man, 'w').write(txt)
    print('car "%s": %.2f x %.2f x %.2f m, %d tris, wheels r=%.2f (found %d wheel parts)  ->  %s (%d KB)' % (spec['name'], L, Wd, H, total_tris, wr, len(wh), os.path.relpath(fn, root), os.path.getsize(fn) // 1024))
main()

#!/usr/bin/env python3
"""Writes a small synthetic test car (boxes + wheel cylinders) as .glb - only used to test the mod pipeline.  usage: make_test_glb.py out.glb"""
import json, struct, sys, numpy as np
def box(cx, cy, cz, sx, sy, sz):
    v = []; i = []; n = []
    faces = [((1,0,0),[(1,-1,-1),(1,1,-1),(1,1,1),(1,-1,1)]), ((-1,0,0),[(-1,-1,1),(-1,1,1),(-1,1,-1),(-1,-1,-1)]), ((0,1,0),[(-1,1,-1),(-1,1,1),(1,1,1),(1,1,-1)]), ((0,-1,0),[(-1,-1,1),(-1,-1,-1),(1,-1,-1),(1,-1,1)]), ((0,0,1),[(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]), ((0,0,-1),[(1,-1,-1),(-1,-1,-1),(-1,1,-1),(1,1,-1)])]
    for nm, qs in faces:
        b = len(v)
        for q in qs: v.append((cx + q[0]*sx/2, cy + q[1]*sy/2, cz + q[2]*sz/2)); n.append(nm)
        i += [b, b+1, b+2, b, b+2, b+3]
    return np.array(v, np.float32), np.array(n, np.float32), np.array(i, np.uint16)
def cyl(cx, cy, cz, r, w, seg=16):
    v = []; n = []; i = []
    for k in range(seg):
        a0 = 2*np.pi*k/seg; a1 = 2*np.pi*(k+1)/seg; b = len(v)
        for a in (a0, a1):
            for x in (-w/2, w/2): v.append((cx + x, cy + r*np.cos(a), cz + r*np.sin(a))); n.append((0, np.cos(a), np.sin(a)))
        i += [b, b+2, b+3, b, b+3, b+1]
    return np.array(v, np.float32), np.array(n, np.float32), np.array(i, np.uint16)
prims = []; mats = []
def add(name, matname, color, geo, alpha=1.0, metal=0):
    prims.append((name, len(mats), geo)); mats.append(dict(name=matname, pbrMetallicRoughness=dict(baseColorFactor=color + [alpha], metallicFactor=metal, roughnessFactor=.4), **({'alphaMode': 'BLEND'} if alpha < 1 else {})))
# car faces -Z (glTF convention) 4.2 m long
add('Body', 'CarPaint', [.8, .1, .1], box(0, .55, 0, 1.8, .55, 4.2))
add('Cabin', 'Glass_windows', [.1, .12, .15], box(0, 1.0, .2, 1.5, .5, 2.0), .5)
add('RoofShell', 'CarPaint', [.8, .1, .1], box(0, 1.28, .2, 1.52, .06, 1.9))
add('Headlight_L', 'Headlight', [1, 1, .9], box(.6, .62, -2.1, .4, .12, .05)); add('Headlight_R', 'Headlight', [1, 1, .9], box(-.6, .62, -2.1, .4, .12, .05))
add('Taillight', 'Taillight', [1, 0, 0], box(0, .66, 2.1, 1.5, .1, .05))
add('Bumper', 'BlackPlastic', [.05, .05, .05], box(0, .3, -2.05, 1.7, .2, .2))
add('Interior_seats', 'Interior', [.2, .15, .1], box(0, .75, .3, 1.2, .3, 1.0))
for nm, x, z in [('Wheel_FL', .85, -1.3), ('Wheel_FR', -.85, -1.3), ('Wheel_RL', .85, 1.3), ('Wheel_RR', -.85, 1.3)]:
    add(nm, 'Tyre', [.03, .03, .03], cyl(x, .33, z, .33, .26))
bin_ = b''; views = []; accs = []; meshes = []; nodes = []; 
def push(arr, target):
    global bin_
    pad = (-len(bin_)) % 4; bin_ += b'\0' * pad; off = len(bin_); bin_ += arr.tobytes(); views.append(dict(buffer=0, byteOffset=off, byteLength=arr.nbytes, target=target)); return len(views) - 1
for name, mi, (v, n, i) in prims:
    vp = push(v, 34962); vn = push(n, 34962); vi = push(i, 34963)
    accs.append(dict(bufferView=vp, componentType=5126, count=len(v), type='VEC3', min=v.min(0).tolist(), max=v.max(0).tolist())); ap = len(accs) - 1
    accs.append(dict(bufferView=vn, componentType=5126, count=len(n), type='VEC3')); an = len(accs) - 1
    accs.append(dict(bufferView=vi, componentType=5123, count=len(i), type='SCALAR')); ai = len(accs) - 1
    meshes.append(dict(name=name, primitives=[dict(attributes=dict(POSITION=ap, NORMAL=an), indices=ai, material=mi)])); nodes.append(dict(name=name, mesh=len(meshes) - 1))
j = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, materials=mats, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(bin_))])
js = json.dumps(j).encode(); js += b' ' * ((-len(js)) % 4); bin_ += b'\0' * ((-len(bin_)) % 4)
glb = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bin_
open(sys.argv[1], 'wb').write(glb); print('wrote', sys.argv[1], len(glb), 'bytes')

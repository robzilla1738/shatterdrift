"""Titan's Hand, Wren's great art: the same CC0 hand as hands.py, left open and whole so that the game can close it. Hewn into blocks, seams at every joint where power shows, a ring carved in its back, bands round the wrist.
usage: SD_CACHE=<folder> blender-python titan_hand.py <out.glb> [look.png]     Writes game space: y up the arm, +z the way the palm looks, +x the thumb's side. Metres; the wrist at the origin. Bones' places are printed for src/fx/made.ts."""
import sys, os, json, struct
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, '..', 'blender'), os.path.join(H, '..', 'nature')]
import numpy as np, bpy, bmesh
from mathutils import Vector, kdtree
from mathutils.bvhtree import BVHTree
from body import Human
from skel import swing
from sculpt import Field, cells, mesh, co, nor
out = sys.argv[1]; S = 41.; TRIS = 8600
M = Human({}); J = M.joints(); v = M.v; T = M.tris; n = lambda a: a / np.linalg.norm(a)
w, mid = J['hand_l'], J['middle_01_l']; a = n(mid - w); c = J['index_01_l'] - J['pinky_01_l']; c = n(c - a * (c @ a)); p = np.cross(a, c)
R = np.stack([c, a, p]) * S; K = {k: R @ (q - w) for k, q in J.items() if k.endswith('_l')}; V = (v - w) @ R.T   # thumb side, fingers, palm
keep = (V[:, 1] > -.16 * S) & (V[:, 1] < .25 * S) & (np.abs(V[:, 2]) < .12 * S) & (np.abs(V[:, 0]) < .16 * S); F = T[keep[T].all(1)]; used = np.unique(F); new = -np.ones(len(V), int); new[used] = np.arange(len(used)); V = V[used]; F = new[F][:, ::-1]
names = ['index', 'middle', 'ring', 'pinky', 'thumb']; Q = {f: [K[f'{f}_0{i}_l'] for i in (1, 2, 3)] + [K[f'{f}_tip_l']] for f in names}
def line(P, a, b, lo=0, hi=1): d = b - a; t = (P - a) @ d / (d @ d); return np.linalg.norm(P - a - np.clip(t, lo, hi)[:, None] * d, axis=1), t
def parts(P):
    """Which finger and joint each point belongs to, how far along, and how near a seam."""
    D = np.stack([np.stack([line(P, Q[f][k], Q[f][k + 1])[0] for k in range(3)], 1).min(1) for f in names], 1); who = D.argmin(1); bone = np.zeros(len(P), int); seam = np.full(len(P), 9.); J1 = np.zeros(len(P), int); W1 = np.ones(len(P))
    for f in range(5):
        q = Q[names[f]]; r = .04 * S
        for k in range(3):
            d = n(q[k + 1] - q[k]); d = n(d + n(q[k] - q[k - 1])) if k else d; s = (P - q[k]) @ d; on = (who == f) & (s > 0) & (D[:, f] < r if k == 0 else True); bone[on] = 2 + f * 3 + k
            close = (who == f) & (D[:, f] < r); seam[close] = np.minimum(seam[close], np.abs(s[close]))
    bone[bone == 0] = 1; low = P[:, 1] < -.004 * S; bone[low & (bone == 1)] = 0; seam = np.minimum(seam, np.where(bone < 2, np.abs(P[:, 1] + .004 * S), 9)); return bone, seam, who, D
# room between them for that: the fingers open like a fan from the heel of the hand
for i, t in enumerate((-.13, -.01, .1, .24)):
    f = names[i]; r = np.array([[np.cos(t), -np.sin(t), 0], [np.sin(t), np.cos(t), 0], [0, 0, 1]]); o = Q[f][0].copy(); o[1] -= .2; D0 = np.stack([np.stack([line(V, Q[g][k], Q[g][k + 1])[0] for k in range(3)], 1).min(1) for g in names], 1); on = D0.argmin(1) == i; s_ = np.clip((V[:, 1] - o[1] + .3) / 1.1, 0, 1) * on * np.clip(1.7 - D0[:, i] / (.018 * S), 0, 1); s_ = (s_ * s_ * (3 - 2 * s_))[:, None]; V = V * (1 - s_) + ((V - o) @ r.T + o) * s_; Q[f] = [(q - o) @ r.T + o for q in Q[f]]
# stone fingers are stouter than flesh, and stand a little apart
for i, f in enumerate(names):
    a = [line(V, Q[f][k], Q[f][k + 1]) for k in range(3)]; d = np.stack([x[0] for x in a], 1); k = d.argmin(1); d = d.min(1); t = np.clip(np.stack([x[1] for x in a], 1)[np.arange(len(V)), k], 0, 1)[:, None]; q0 = np.array(Q[f]); foot = q0[k] + t * (q0[k + 1] - q0[k]); near = np.clip(1.8 - d / (.013 * S), 0, 1); near = near * near * (3 - 2 * near); fat = .95 if i == 3 else .78 if i < 4 else .5; V += (V - foot) * (fat * near)[:, None]
k = np.clip(-V[:, 1] / (.05 * S), 0, 1); k = (k * k * (3 - 2 * k))[:, None]; V = V * (1 - k) + (V @ swing(n(K['lowerarm_l']), np.array([.04, -1, -.06])).T) * k   # the forearm stands under the hand
low = np.clip(-V[:, 1] / (.15 * S), 0, 1); V[:, [0, 2]] *= (1.12 + .34 * low)[:, None]; V[:, 2] *= 1.12
m = mesh(V, F); b = bmesh.new(); b.from_mesh(m); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0); bmesh.ops.triangulate(b, faces=b.faces); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free()
ob = bpy.data.objects.new('h', m); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
def mod(o, kind, **k): bpy.context.view_layer.objects.active = o; q = o.modifiers.new('m', kind); [setattr(q, a, b) for a, b in k.items()]; bpy.ops.object.modifier_apply(modifier=q.name)
mod(ob, 'SUBSURF', levels=1, render_levels=1); mod(ob, 'REMESH', mode='VOXEL', voxel_size=.055, use_smooth_shade=True); mod(ob, 'SMOOTH', iterations=2, factor=.5)
m = ob.data; P = co(m).astype(np.float64); N = nor(m).astype(np.float64); print('dense', len(P), flush=True); bone, seam, who, D = parts(P)
G = Field((-1, -1, -1), (1, 1, 1), 4, 12); noise = lambda f, o: G.noise(f, o, P.astype(np.float32)); E = np.zeros(len(m.edges) * 2, int); m.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
# hewn: every patch is cut back to a plane of its own
def hew(P, size, seed, much, lift):
    i, e, r, C, q = cells(P, size, seed, noise, .18); key = i * 32 + bone; u, ix = np.unique(key, return_inverse=True); cnt = np.bincount(ix); mean = np.stack([np.bincount(ix, P[:, k]) / cnt for k in range(3)], 1); nn = np.stack([np.bincount(ix, N[:, k]) for k in range(3)], 1); nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-9
    off = ((P - mean[ix]) * nn[ix]).sum(1); round_ = (N * nn[ix]).sum(1); k = much * np.clip((round_ - .25) * 2.2, 0, 1); return P - nn[ix] * (off * k)[:, None] + nn[ix] * (r[i, 3] * lift)[:, None], e
P2, e1 = hew(P, 1.15, 31, .8, .045); P3, e2 = hew(P2, .5, 47, .45, .018)
d = np.zeros(len(P)); vein = np.zeros(len(P)); joint = np.exp(-(seam / .072) ** 2); d -= .17 * joint; d += .09 * np.exp(-((seam - .24) / .12) ** 2)          # a seam between lips at every joint
back = (N[:, 2] < -.2) & (bone == 1); cen = np.array([.1, .052 * S, 0]); rr = np.hypot(P[:, 0] - cen[0], P[:, 1] - cen[1]); turn = np.arctan2(P[:, 1] - cen[1], P[:, 0] - cen[0]); soft = np.clip((-N[:, 2] - .15) * 3, 0, 1) * (bone == 1)
cut = lambda x, wide: np.exp(-(x / wide) ** 4); ring = cut(rr - 1.28, .1); inner = cut(rr - .46, .09); spoke = cut(np.abs(((turn / (np.pi / 2) + .5) % 1) - .5) * rr * np.pi / 2, .085) * (rr > .46) * (rr < 1.28); glyph = np.maximum(ring, np.maximum(inner, spoke)) * soft; d -= .13 * glyph
arm = bone == 0; y = P[:, 1]; band = (cut(y + 1.05, .09) + cut(y + 2.25, .09)) * arm; th = np.arctan2(P[:, 2], P[:, 0]); key = cut(np.abs(((th / (2 * np.pi) * 12) % 1) - .5) - .22, .05) * (y < -1.2) * (y > -2.1) * arm; d -= .14 * np.minimum(band + key, 1); d += .1 * (y < -.9) * (y > -2.4) * arm
crack = np.exp(-(e1 / .055) ** 2) * np.clip(noise(.3, 90) * 3.2 + .1, 0, 1); d -= .09 * crack; d -= np.clip(noise(.7, 77) * 3 - 1.1, 0, 1) * .1 * (1 - glyph); d += noise(2.4, 20) * .012
vein = np.clip(np.maximum(np.maximum(joint * 1.05, glyph), np.maximum(np.minimum(band + key, 1) * .95, crack * .7)), 0, 1); P4 = P3 + N * d[:, None]; m.vertices.foreach_set('co', P4.astype(np.float32).ravel()); m.update(); N4 = nor(m).astype(np.float64)
# the game's shape
lo = ob.copy(); lo.data = m.copy(); bpy.context.collection.objects.link(lo); mod(lo, 'DECIMATE', ratio=TRIS / (sum(len(q.vertices) - 2 for q in m.polygons))); mod(lo, 'TRIANGULATE'); q = lo.data; X = co(q).astype(np.float64); tri = np.array([list(f.vertices) for f in q.polygons]); xn = nor(q).astype(np.float64); tree = BVHTree.FromPolygons(P4.tolist(), [list(f.vertices) for f in m.polygons]); kd = kdtree.KDTree(len(P4)); [kd.insert(x, i) for i, x in enumerate(P4)]; kd.balance()
rng = np.random.default_rng(4); rays = rng.normal(size=(48, 3)); rays /= np.linalg.norm(rays, axis=1)[:, None]; L = len(X); col = np.zeros((L, 4)); nn = np.zeros((L, 3)); jo = np.zeros((L, 4), int); we = np.zeros((L, 4)); ref = np.zeros(L, int); flat = np.zeros((L, 3))
area = np.cross(X[tri[:, 1]] - X[tri[:, 0]], X[tri[:, 2]] - X[tri[:, 0]]); mean = np.zeros((L, 3)); [np.add.at(mean, tri[:, k], area) for k in range(3)]; mean /= np.linalg.norm(mean, axis=1)[:, None] + 1e-9
for i, x in enumerate(X):
    hits = kd.find_n(x, 6); ids = [h[1] for h in hits]; ref[i] = ids[0]; k = N4[ids].mean(0) * .45 + mean[i]; nn[i] = k / np.linalg.norm(k); open_ = s = 0
    for r in rays:
        r = r if r @ nn[i] > 0 else -r; c_ = r @ nn[i]; s += c_; open_ += c_ * (tree.ray_cast(Vector(x + nn[i] * .07), Vector(r), 3.5)[0] is None)
    col[i, 0] = open_ / s; col[i, 2] = vein[ids].max() * .6 + vein[ids].mean() * .4; col[i, 1] = np.clip(1 - e1[ids].min() / .12, 0, 1) * (1 - col[i, 2]) * .6; col[i, 3] = 1
# a point goes with its bone; only what lies in a seam is shared by both
sb = bone[ref]; sm = seam[ref]
for i in range(L):
    k = sb[i]; up = 0 if k == 1 else 1 if (k - 2) % 3 == 0 and k > 1 else k - 1; f = who[ref[i]]; jo[i, 0] = k
    if k == 0: jo[i, 1] = 1; t = (X[i, 1] + .004 * S) / .3
    elif k == 1:
        q0 = Q[names[f]]; t = (X[i] - q0[0]) @ n(q0[1] - q0[0]) / .3; near = D[ref[i], f] < .04 * S; jo[i, 1] = 2 + f * 3 if near else 0; t = t if near else -(X[i, 1] + .004 * S) / .3
        if f == 4: t /= 2.4
    else: jo[i, 1] = up; f2, k2 = divmod(k - 2, 3); q0 = Q[names[f2]]; t = -((X[i] - q0[k2]) @ n(q0[k2 + 1] - q0[k2])) / .3
    share = .5 * np.clip(1 + t, 0, 1) if t < 0 else .5; we[i, :2] = (1 - share, share)
J3 = [[0, -2.9, 0], [0, 0, 0]] + [q.tolist() for f in names for q in Q[f][:3]]; print('BONES', json.dumps([[round(x, 2) for x in q] for q in J3])); print('tips', [np.round(Q[f][3], 2).tolist() for f in names]); print('box', X.min(0), X.max(0), 'tris', len(tri), 'points', L)
q8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8); nq = np.zeros((L, 4), np.int8); nq[:, :3] = np.round(nn * 127); w8 = q8(we); w8[:, 0] = 255 - w8[:, 1]
bufs = [(X.astype(np.float32), 5126, 'VEC3', 0), (nq, 5120, 'VEC3', 4), (q8(col), 5121, 'VEC4', 0), (jo.astype(np.uint8), 5121, 'VEC4', 0), (w8, 5121, 'VEC4', 0), (tri.astype(np.uint16).ravel(), 5123, 'SCALAR', 0)]; blob = b''; views = []; acc = []
for i, (x, ct, ty, st) in enumerate(bufs): raw = x.tobytes(); raw += b'\0' * (-len(raw) % 4); views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw), 'target': 34963 if i == 5 else 34962, **({'byteStride': st} if st else {})}); acc.append({'bufferView': i, 'componentType': ct, 'type': ty, 'count': len(x), **({'normalized': True} if i in (1, 2, 4) else {}), **({'min': x.min(0).tolist(), 'max': x.max(0).tolist()} if i == 0 else {})}); blob += raw
g = {'asset': {'version': '2.0'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'buffers': [{'byteLength': len(blob)}], 'bufferViews': views, 'accessors': acc, 'meshes': [{'name': 'titan_hand', 'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'COLOR_0': 2, 'JOINTS_0': 3, 'WEIGHTS_0': 4}, 'indices': 5}]}], 'nodes': [{'mesh': 0, 'name': 'titan_hand'}], 'scenes': [{'nodes': [0]}], 'scene': 0}
js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); open(out, 'wb').write(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(js) + len(blob), len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob); print('bytes', os.path.getsize(out))

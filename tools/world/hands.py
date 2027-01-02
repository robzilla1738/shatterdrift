"""Moonhollow's great stone hands, from MakeHuman's CC0 body: a real hand is posed, turned to stone, weathered and reduced.
usage: SD_CACHE=<folder> blender-python hands.py <out.glb> [quick]     Blender space: z up, the star to +x, the viewer at -y. Metres. One hand; the game mirrors it."""
import sys, os
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, '..', 'blender'), os.path.join(H, '..', 'nature')]
import numpy as np, bpy, bmesh
from body import Human, neighbours, smooth as even
from skel import axis_rot, swing
from sculpt import Field, cells, finish, mesh, co, nor, export
out, quick = sys.argv[1], len(sys.argv) > 2
M = Human({}); J = M.joints(); v = M.v; T = M.tris
n = lambda a: a / np.linalg.norm(a)
w, mid = J['hand_l'], J['middle_01_l']; a = n(mid - w); c = J['index_01_l'] - J['pinky_01_l']; c = n(c - a * (c @ a)); p = np.cross(a, c)
R = np.stack([p, a, c]); K = {k: R @ (q - w) for k, q in J.items() if k.endswith('_l')}; V = (v - w) @ R.T   # x palm, y fingers, z thumb side
keep = (V[:, 1] > -.125) & (V[:, 1] < .25) & (np.abs(V[:, 0]) < .12) & (np.abs(V[:, 2]) < .16); F = T[keep[T].all(1)]; used = np.unique(F); new = -np.ones(len(V), int); new[used] = np.arange(len(used)); V = V[used]; F = new[F]; E = neighbours(F, len(V))
# weights: each finger's points follow the nearest stretch of its bone
names = ['thumb', 'index', 'middle', 'ring', 'pinky']; segs = [('palm', 0)]; A, B = [np.array([0, -.2, 0])], [np.array([0, .03, 0])]
def seg(P, a, b): d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(P - a - t[:, None] * d, axis=1)
D = []
for f in names:
    q = [K[f'{f}_0{i}_l'] for i in (1, 2, 3)] + [K[f'{f}_tip_l']]; D.append(np.stack([seg(V, q[i], q[i + 1]) for i in range(3)], 1))
D = np.stack(D, 1); who = D.min(2).argmin(1); W = np.zeros((len(V), 16)); base = np.array([K[f'{f}_01_l'] for f in names])
for i in range(len(V)):
    f = who[i]; q = [K[f'{names[f]}_0{k}_l'] for k in (1, 2, 3)] + [K[f'{names[f]}_tip_l']]; W[i, 0] = 1
    for k in range(3):
        s = (V[i] - q[k]) @ n(q[k + 1] - q[k]); r = (.011 if k else .014) * (1.5 if f == 0 and k == 0 else 1); t = np.clip(s / r * .5 + .5, 0, 1); t = t * t * (3 - 2 * t)
        far = np.clip(1.6 - D[i, f].min() / .022, 0, 1) if f else np.clip(1.9 - D[i, f].min() / .024, 0, 1); t *= far if k == 0 else 1; m = W[i, 1 + f * 3:1 + f * 3 + k].sum() if k else W[i, 0]
        if k == 0: W[i, 1 + f * 3] = t; W[i, 0] -= t
        else: W[i, 1 + f * 3 + k] = W[i, f * 3 + k] * t; W[i, f * 3 + k] *= 1 - t
W = even(W, E, 3); W /= W.sum(1, keepdims=True)
# the pose: bend toward the star (+x), spread along z; degrees at each joint
POSE = {'index': ((13, 22, 14), 2, 5), 'middle': ((11, 20, 14), 0, 0), 'ring': ((14, 20, 13), -3, -4), 'pinky': ((20, 20, 14), -5, -5)}
rad = np.radians; X, Y, Z = np.eye(3); M4 = [(np.eye(3), np.zeros(3))]
def about(R0, t0, q, r): return R0 @ r, R0 @ (q - r @ q) + t0
for f in names:
    R0, t0 = np.eye(3), np.zeros(3); q = [K[f'{f}_0{i}_l'] for i in (1, 2, 3)]; tip = K[f'{f}_tip_l']
    for k in range(3):
        if f == 'thumb':
            d = n(q[1] - q[0]); r = [axis_rot(Y, rad(-20)) @ axis_rot(X, rad(-9)) @ axis_rot(Z, rad(-8)), axis_rot(n(np.cross(d, X)) if 0 else X, rad(-10)) @ axis_rot(Z, rad(-4)), axis_rot(X, rad(-16))][k]
        else:
            b, sp, tw = POSE[f]; h = n(np.cross(n(q[1] - q[0]), X)); h = h if h[2] > 0 else -h; r = axis_rot(h, rad(-b[k])) @ (axis_rot(X, rad(sp)) if k == 0 else np.eye(3))
        R0, t0 = about(R0, t0, q[k], r); M4.append((R0, t0))
Q = sum(W[:, i:i + 1] * (V @ r.T + t) for i, (r, t) in enumerate(M4))
# stone fingers are stouter than flesh
for f in names:
    q = [K[f'{f}_0{i}_l'] for i in (1, 2, 3)] + [K[f'{f}_tip_l']]; i0 = 1 + names.index(f) * 3; fat = .24 if f == 'pinky' else .2 if f != 'thumb' else .14
    for k in range(3): r, t = M4[i0 + k]; a_, b_ = r @ q[k] + t, r @ q[k + 1] + t; d = b_ - a_; u = np.clip(((Q - a_) @ d) / (d @ d), -.3, 1); Q += (Q - a_ - u[:, None] * d) * (fat * W[:, i0 + k])[:, None]
Q[:, 0] += (Q[:, 0] - .004) * .12 * W[:, 0]
# the wrist gives: the forearm stands, the hand leans away from the star
k = np.clip((V[:, 1] + .05) / .07, 0, 1); k = k * k * (3 - 2 * k); arm = n(K['lowerarm_l']); AL = swing(arm, np.array([.10, -1, 0])); HL = axis_rot(Z, rad(29)) @ axis_rot(X, rad(3))
Q = (Q @ AL.T) * (1 - k)[:, None] + (Q @ HL.T) * k[:, None]; low = np.clip(-V[:, 1] / .125, 0, 1); Q[:, [0, 2]] *= (1 + .20 * low ** 2)[:, None]; Q = Q @ axis_rot(Y, rad(-24)).T
FOOT = .108
S = 13.6 / (Q[:, 1].max() + FOOT); Q *= S; P = np.stack([Q[:, 0], -Q[:, 2], Q[:, 1]], 1); P[:, 2] += FOOT * S
print('scale', S, 'box', P.min(0), P.max(0), len(P), len(F), flush=True)
m = mesh(P, F); b = bmesh.new(); b.from_mesh(m); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0); bmesh.ops.triangulate(b, faces=b.faces); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free()
ob = bpy.data.objects.new('h', m); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
def mod(kind, **k): q = ob.modifiers.new('m', kind); [setattr(q, a, b) for a, b in k.items()]; bpy.ops.object.modifier_apply(modifier='m')
mod('SUBSURF', levels=2, render_levels=2); mod('REMESH', mode='VOXEL', voxel_size=.11 if quick else .045, use_smooth_shade=True); mod('SMOOTH', iterations=3, factor=.5)
m = ob.data; P = co(m).astype(np.float64); N = nor(m); print('dense', len(P), flush=True)
# stone: flakes, worn bulk, deep cracks, beds
G = Field((-1, -1, -1), (1, 1, 1), 4, 12); noise = lambda f, o: G.noise(f, o, P.astype(np.float32)); fbm = lambda f, k, o: sum(noise(f * 2 ** i, o + i) * .5 ** i for i in range(k))
i1, e1, r1, C1, q1 = cells(P, 1.5, 31, noise); i2, e2, _, _, _ = cells(P, 4.2, 47, noise); i3, e3, r3, C3, q3 = cells(P, .62, 59, noise)
slim = np.interp(P[:, 2], [6.5, 8.5], [1, .38]); d = fbm(.38, 3, 3) * .13 * slim + fbm(1.9, 3, 20) * .03
d += slim * (r1[i1, 3] * .045 + ((q1 - C1[i1]) * r1[i1, :3]).sum(1) * .045 - .05 * np.exp(-(e1 / .09) ** 2) * (noise(.5, 70) > -.1))         # plates of a hewn surface
d -= .15 * np.interp(slim, [.38, 1], [.6, 1]) * np.exp(-(e2 / .07) ** 2) * np.clip(noise(.35, 90) * 2.5 + .75, 0, 1)                                                        # cracks
flake = np.clip(noise(.55, 77) * 3 - .55, 0, 1); d += flake * (r3[i3, 3] * .05 - .05)                                                    # spalled patches
beds = P[:, 2] + P[:, 0] * .12 + noise(.4, 50) * .5; d -= .05 * np.exp(-((beds / 2.3 - np.round(beds / 2.3)) * 2.3 / .07) ** 2)
fine = np.clip(P[:, 2] / 3, .5, 1); P2 = P + N * (d * fine)[:, None]; m.vertices.foreach_set('co', P2.astype(np.float32).ravel()); m.update()
bpy.data.objects.remove(ob); finish('hand', m, tris=(26000, 7000, 1400), keep=.3); export(out)

"""Makes the stone kit: sculpted distance fields and reduced CC0 scans. usage: blender-python rocks.py <folder of Poly Haven glTF models> <out.glb> [only names with this in them]"""
import sys, sculpt
from sculpt import *
src, out = sys.argv[1:3]; sculpt.only = only = sys.argv[3] if len(sys.argv) > 3 else ''
def column(F):  # one block of a cliff: tall flat faces, few beds, a flat top for turf
    N, D = ring(F, int(F.rng.integers(6, 8)), 1.14, .42, .05); D = [d * F.rng.uniform(.86, 1.08) for d in D]; N += [np.array([F.rng.uniform(-.1, .1), F.rng.uniform(-.1, .1), 1.])]; D += [2.3]; P = F.warp(.07, .7); b = F.planes(N, D, P, .025) + chunks(F, (.7, 1.9), 4, .1, .075) * np.clip((2.35 - F.P[..., 2]) * 2, .25, 1) + cracks(F, 2, .09, .024)
    M, E = ring(F, 9, 1.1, .5, .11); return np.maximum(smax(b, F.planes(M, [e * F.rng.uniform(1.0, 1.12) for e in E], P, .02), .02) + F.fbm(2.2, 2, 9) * .025 + np.abs(F.noise(3.4, 33)) * .035, -2.3 - F.P[..., 2])
for i in range(5): sculpt(f'col{i}', (-1.75, -1.75, -2.45), (1.75, 1.75, 2.95), 165, 40 + i, column, tris=(1700, 430, 84))
def outcrop(F):  # thick tilted plates, stepped, as in the meadow's foreground
    r = None; n = 5; t = F.rng.uniform(.12, .2), F.rng.uniform(-.1, .1)
    for i in range(n):
        h = .34 + F.rng.uniform(0, .25); c = np.array([F.rng.uniform(-.9, .9), F.rng.uniform(-.7, .7), 0]) if i else np.zeros(3); R, D = ring(F, 6, [1.9, 1.5, 1.25, 1.0, .9][i], .3, .16); R += [np.array([t[0], t[1], 1.])]; D += [.35 + i * .27 + h * .3]; b = F.planes(R, D, F.warp(.09, .8, i) - c.astype(np.float32), .025); r = b if r is None else np.minimum(r, b)
    return np.maximum(r + chunks(F, (.35, .9), 5, .07, .065, None, t) + cracks(F, 4, .08, .026) + F.fbm(2, 2, 5) * .03 + np.abs(F.noise(3.1, 33)) * .035, -.9 - F.P[..., 2])
for i in range(3): sculpt(f'outcrop{i}', (-3, -3, -1.0), (3, 3, 2.1), 170, 70 + i, outcrop, tris=(4200, 1100, 240))
def boulder(F):
    n = 15; N = F.rng.normal(size=(n, 3)); N[:, 2] *= .8; D = F.rng.uniform(.72, 1.0, n); P = F.warp(.1, .9) * np.array([1, 1.15, 1.25], np.float32); b = F.planes(N, D, P, .025); M = F.rng.normal(size=(12, 3)); return np.maximum(smax(b, F.planes(M, F.rng.uniform(.93, 1.0, 12), P, .02), .02) + cracks(F, 2, .07, .024, False) + F.fbm(2.4, 2, 5) * .025 + np.abs(F.noise(3.3, 33)) * .03, -.62 - F.P[..., 2])
for i in range(4): sculpt(f'boulder{i}', (-1.4, -1.4, -.7), (1.4, 1.4, 1.2), 140, 90 + i, boulder, tris=(2400, 600, 140))
def slab(F):  # flat stepping stones for the stream
    N, D = ring(F, 7, 1.05, .35, .2); N += [np.array([F.rng.uniform(-.07, .07), F.rng.uniform(-.07, .07), 1.])]; D += [.2]; return np.maximum(F.planes(N, D, F.warp(.16, .9), .05) + strata(F, (.14, .2), .035, .03) + cracks(F, 2, .05, .02) + F.fbm(2, 3, 5) * .025, -.25 - F.P[..., 2])
for i in range(3): sculpt(f'slab{i}', (-1.5, -1.5, -.35), (1.5, 1.5, .5), 170, 110 + i, slab, tris=(1600, 420, 110))
def shard(F):  # leaning tooth of stone
    N, D = ring(F, 6, .62, .3, .08); N = [n + np.array([0, 0, .2]) for n in N]; D = [d * 1.02 for d in D]; N += [np.array([.55, .1, .8])]; D += [1.5]; P = F.warp(.1, .8); P = P - np.stack([P[..., 2] * .16, P[..., 2] * 0, P[..., 2] * 0], -1); return np.maximum(F.planes(N, D, P, .05) + chunks(F, (.6, 1.3), 4, .06, .06, None, (.3, 0)) + cracks(F, 2, .06, .025) + F.fbm(2.2, 3, 5) * .035, -1. - F.P[..., 2])
for i in range(2): sculpt(f'shard{i}', (-1.6, -1.3, -1.1), (1.6, 1.3, 2.4), 150, 130 + i, shard, tris=(1900, 500, 120))
def stone(F):
    N = F.rng.normal(size=(11, 3)); D = F.rng.uniform(.8, 1.0, 11); return F.planes(N, D, F.warp(.15, .9) * np.array([.9, 1.1, 1.5], np.float32), .12) + F.fbm(1.8, 2, 5) * .05
for i in range(3): sculpt(f'stone{i}', (-1.4, -1.4, -1.), (1.4, 1.4, 1.), 80, 150 + i, stone, tris=(420, 140, 48))

def scan(name, folder, size, pick=None, turn=None, **k):
    if only not in name: return
    bpy.ops.import_scene.gltf(filepath=f'{src}/{folder}/{folder}.gltf'); obs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.get('keep')]; obs.sort(key=lambda o: o.name); obs = obs if pick is None else [obs[pick % len(obs)]]; bm = bmesh.new()
    for o in obs: t = o.data.copy(); t.transform(o.matrix_world); bm.from_mesh(t)
    for a in list(bm.loops.layers.uv): bm.loops.layers.uv.remove(a)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); V = co(m)
    if turn: V = V[:, turn]
    V = ground(V); V *= size / np.ptp(V[:, :2], axis=0).max(); q = mesh(V, [tuple(p.vertices) for p in m.polygons]); wipe(); finish(name, q, **k)
scan('crag0', 'namaqualand_cliff_02', 6, tris=(5200, 1300, 260)); scan('crag1', 'namaqualand_cliff_01', 6, tris=(4200, 1100, 240))
scan('scan0', 'namaqualand_boulder_03', 2.4); scan('scan1', 'namaqualand_boulder_04', 2.4); scan('scan2', 'rock_07', 2.4); scan('scan3', 'namaqualand_boulder_02', 4)
for i in range(3): scan(f'tooth{i}', 'rock_moss_set_01', 1.6, i * 2, tris=(1500, 420, 110))
export(out)

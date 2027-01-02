"""Makes the stone kit: sculpted distance fields and reduced CC0 scans. usage: blender-python rocks.py <folder of Poly Haven glTF models> <out.glb> [only names with this in them]"""
import sys, sculpt as lib
from sculpt import *
src, out = sys.argv[1:3]; lib.only = only = sys.argv[3] if len(sys.argv) > 3 else ''
def column(F):  # one block of a cliff: tall flat faces, few beds, a flat top for turf
    N, D = ring(F, int(F.rng.integers(6, 8)), 1.14, .42, .05); D = [d * F.rng.uniform(.86, 1.08) for d in D]; N += [np.array([F.rng.uniform(-.1, .1), F.rng.uniform(-.1, .1), 1.])]; D += [2.3]; P = F.warp(.07, .7); b = F.planes(N, D, P, .025) + chunks(F, (.7, 1.9), 4, .1, .075) * np.clip((2.35 - F.P[..., 2]) * 2, .25, 1) + cracks(F, 2, .09, .024)
    M, E = ring(F, 9, 1.1, .5, .11); return np.maximum(smax(b, F.planes(M, [e * F.rng.uniform(1.0, 1.12) for e in E], P, .02), .02) + F.fbm(2.2, 2, 9) * .025 + np.abs(F.noise(3.4, 33)) * .035, -2.3 - F.P[..., 2])
for i in range(5): sculpt(f'col{i}', (-1.75, -1.75, -2.45), (1.75, 1.75, 2.95), 165, 40 + i, column, tris=(1700, 430, 84))
def outcrop(F):  # thick tilted plates split by frost: flat faces, hard edges, long straight joints
    r = None; t = F.rng.uniform(.1, .17), F.rng.uniform(-.09, .09)
    for i in range(6):
        c = np.array([F.rng.uniform(-1.0, 1.0), F.rng.uniform(-.75, .75), 0]) if i else np.zeros(3); w = [1.9, 1.5, 1.2, .95, .8, .6][i]; R, D = ring(F, int(F.rng.integers(5, 7)), w, .42, .2); top = .32 + i * .25 + F.rng.uniform(-.04, .1); R += [np.array([t[0] + F.rng.uniform(-.06, .06), t[1] + F.rng.uniform(-.06, .06), 1.])]; D += [top]
        for a in F.rng.uniform(0, 6.283, 5): u = F.rng.uniform(.45, 1.1); n = np.array([np.cos(a), np.sin(a), u]); R += [n]; D += [(w * .93 + top * u) / np.linalg.norm(n) - F.rng.uniform(.02, .16)]  # corners struck off
        b = F.planes([n / np.linalg.norm(n) for n in R], D, F.warp(.035, 1.1, i) - c.astype(np.float32), .006); r = b if r is None else np.minimum(r, b)
    return np.maximum(r + chunks(F, (.4, 1.0), 4, .085, .06, None, t) + cracks(F, 5, .085, .018) + np.abs(F.noise(1.5, 33)) * .05 + np.abs(F.noise(4.3, 36)) * .022 + F.fbm(3, 2, 5) * .012, -.9 - F.P[..., 2])
for i in range(3): sculpt(f'outcrop{i}', (-3, -3, -1.0), (3, 3, 2.1), 190, 70 + i, outcrop, tris=(5200, 1200, 240))
def titan(F):  # the sleeper: a hewn head with closed eyes, horns like the ribs of the crest, shoulders out of the cloud. Looks toward -y.
    P = F.P + np.stack([F.noise(.9, k) for k in range(3)], -1) * .035
    def turn(Q, a, k): c, s = np.cos(a), np.sin(a); i, j = [(1, 2), (2, 0), (0, 1)][k]; o = Q.copy(); o[..., i] = Q[..., i] * c + Q[..., j] * s; o[..., j] = Q[..., j] * c - Q[..., i] * s; return o
    def box(Q, c, h, r=.02): q = np.abs(Q - np.array(c, np.float32)) - (np.array(h, np.float32) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
    def limb(Q, a, b, ra, rb): a, b = np.array(a, np.float32), np.array(b, np.float32); u = np.clip(((Q - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(Q - a - u[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * u)
    def cut(Q, L, k=.02): return F.planes([np.array(l[:3], float) for l in L], [l[3] for l in L], Q, k)
    H = turn(turn(P - np.array([0, -.24, .98], np.float32), .16, 0), .1, 1); M = H.copy(); M[..., 0] = np.abs(M[..., 0])
    h = cut(M, [(0, -1, .1, .56), (.8, -.75, .06, .66), (1, .05, .06, .6), (.7, .8, 0, .86), (0, 1, 0, .8), (0, -.12, 1, .98), (0, -.75, .66, .93), (.66, -.1, .75, 1.02), (.55, -.6, .6, 1.0), (0, 0, -1, -.02)])           # skull
    h = np.minimum(h, cut(M, [(0, -1, -.16, .53), (.62, -.85, -.16, .6), (1, -.2, -.3, .55), (0, 1, 0, .6), (0, -.25, -1, .66), (.5, -.2, -.85, .68), (0, 0, 1, .2)]))                                                # jaw
    h = np.minimum(h, box(turn(turn(M, -.2, 1), .34, 2), (.14, -.62, .36), (.4, .15, .085)))                                                                                                                         # brow
    h = np.maximum(h, -box(M, (.27, -.74, .16), (.19, .24, .1), .03)); h = np.minimum(h, cut(M - np.array([.27, 0, .15], np.float32), [(1, 0, 0, .2), (-1, 0, 0, .2), (0, -1, .45, .47), (0, -.5, -1, .3), (0, 0, 1, .12), (0, 1, 0, 0)])); h = np.maximum(h, -box(M, (.27, -.56, .075), (.17, .14, .024), .004))  # sockets, heavy lids, the closed line
    h = np.minimum(h, cut(M, [(1, -.28, .12, .26), (0, -1, .32, .7), (0, -.3, -1, .25), (0, -.2, 1, .52), (0, 1, 0, 0)], .012))                                                                                          # nose
    h = np.minimum(h, cut(turn(M, .2, 1) - np.array([.34, -.42, -.06], np.float32), [(1, -.3, 0, .17), (-1, -.3, 0, .16), (0, -1, .25, .17), (0, -.5, -.8, .14), (0, -.2, 1, .1), (0, 1, 0, .2)], .012))              # cheek
    h = np.maximum(h, -box(H, (0, -.62, -.31), (.25, .19, .024), .004)); h = np.minimum(h, box(M, (.1, -.5, -.26), (.13, .09, .028))); h = np.minimum(h, box(M, (.08, -.5, -.365), (.12, .085, .03)))                       # mouth
    for i, (x, z, w, l) in enumerate([(0, -.72, .15, .34), (.24, -.62, .1, .28), (.42, -.46, .09, .25)]): h = np.minimum(h, cut(M - np.array([x, -.47 + i * .09, z], np.float32), [(1, -.2, .08, w), (-1, -.2, .08, w if x else 9), (0, -1, .12, .13), (0, 1, 0, .2), (.5, 0, -.8, l * .93), (-.5, 0, -.8, l * .93 if x else 9), (0, 0, 1, l)], .012))  # beard of slabs
    h = np.minimum(h, box(M, (0, -.5, .7), (.13, .12, .2))); h = np.minimum(h, cut(M, [(1, .05, .06, .635), (.8, -.75, .06, .7), (0, -1, .1, .6), (0, 1, 0, .84), (0, -.1, 1, .66), (0, .1, -1, -.52)]))                                 # band and its stone
    pts = [(.5, .12, .62), (.92, .2, .72), (1.2, .2, 1.02), (1.28, .1, 1.42), (1.16, -.06, 1.8)]; rr = [.25, .23, .19, .135, .05]
    for i in range(4): h = np.minimum(h, limb(M, pts[i], pts[i + 1], rr[i], rr[i + 1] * 1.06))
    W = P.copy(); W[..., 0] = np.abs(P[..., 0]); s = cut(W, [(.45, -.35, 1, .78), (.12, -1, .55, .3), (1, -.3, .5, 2.0), (1, 0, .1, 2.1), (.2, 1, .3, 1.0), (0, .6, 1, .9), (.8, -.8, .5, 1.62)], .05) + F.noise(1.2, 80) * .09                 # shoulders
    for i, (x, z, k) in enumerate([(1.34, .36, .34), (1.62, .1, .3)]): s = np.minimum(s, box(turn(W - np.array([x, -.12, z], np.float32), k, 1), (0, 0, 0), (.5 - i * .08, .62, .1), .03))                                                       # plates
    r = np.minimum(h, smin(s, limb(P, (0, .45, .1), (0, .1, .95), .5, .4), .15)); return np.maximum(r + chunks(F, (.34, .7), 5, .016, .026) + cracks(F, 6, .045, .013) + np.abs(F.noise(2.1, 33)) * .03 + np.abs(F.noise(6, 36)) * .012, -.6 - F.P[..., 2])
sculpt('titan', (-2.5, -2.4, -.65), (2.5, 1.35, 2.95), 280, 7, titan, tris=(11000, 4200, 900))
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

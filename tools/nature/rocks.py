"""Makes the stone kit: sculpted distance fields and reduced CC0 scans. usage: blender-python rocks.py <folder of Poly Haven glTF models> <out.glb> [only names with this in them]
Every rock: three levels of detail, normals kept from the dense sculpt, and painter's masks in the vertex colour: R = open to the sky (ambient), G = worn edge, B = crack."""
import sys, os, bpy, bmesh, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
src, out = sys.argv[1:3]; only = sys.argv[3] if len(sys.argv) > 3 else ''
bpy.ops.wm.read_factory_settings(use_empty=True)
def wipe():
    for o in [o for o in bpy.data.objects if not o.get('keep')]: bpy.data.objects.remove(o)
class Field:
    def __init__(s, lo, hi, n, seed):
        s.rng = np.random.default_rng(seed); s.lo = np.array(lo, float); s.h = (np.array(hi, float) - s.lo).max() / n; d = np.ceil((np.array(hi) - s.lo) / s.h).astype(int) + 1
        s.P = np.stack(np.meshgrid(*[s.lo[i] + np.arange(d[i]) * s.h for i in range(3)], indexing='ij'), -1).astype(np.float32); s.lat = s.rng.random((24, 24, 24), np.float32) * 2 - 1
    def noise(s, f, off=0, P=None):
        q = (s.P if P is None else P) * f + 100 + off * 7.31; i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); r = 0
        for c in range(8):
            o = [(c >> k) & 1 for k in range(3)]; w = 1
            for k in range(3): w = w * (t[..., k] if o[k] else 1 - t[..., k])
            r = r + w * s.lat[(i[..., 0] + o[0]) % 24, (i[..., 1] + o[1]) % 24, (i[..., 2] + o[2]) % 24]
        return r
    def fbm(s, f, o=3, off=0): return sum(s.noise(f * 2 ** k, off + k) * .5 ** k for k in range(o))
    def warp(s, amp, f, off=0): return s.P + np.stack([s.noise(f, off + k) for k in range(3)], -1) * amp
    def planes(s, N, D, P=None, k=.06):
        """A chipped solid: soft-edged meeting of half spaces."""
        P = s.P if P is None else P; r = None
        for n, d in zip(N, D):
            e = P @ np.asarray(n / np.linalg.norm(n), np.float32) - d
            r = e if r is None else smax(r, e, k)
        return r
def smax(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.maximum(a, b) + h * h * k * .25
def smin(a, b, k): return -smax(-a, -b, k)
def strata(F, lay, amp, groove, tilt=(0, 0), P=None):
    """Beds of stone: each layer steps in or out, with a dark joint between."""
    P = F.P if P is None else P; z = P[..., 2] + P[..., 0] * tilt[0] + P[..., 1] * tilt[1] + F.noise(.5, 50) * .12 + 50; n = int(100 / min(lay)) + 4
    cuts = np.cumsum(F.rng.uniform(*lay, n)); i = np.clip(np.searchsorted(cuts, z), 1, n - 1); step = F.rng.uniform(-1, 1, n + 1)[i] * amp
    near = np.minimum(z - cuts[i - 1], cuts[i] - z); return step + groove * np.exp(-(near / .035) ** 2)
def cracks(F, n, depth, wide=.03, upright=True):
    r = 0
    for k in range(n):
        a = F.rng.uniform(0, np.pi); v = np.array([np.cos(a), np.sin(a), F.rng.uniform(-.25, .25) if upright else F.rng.uniform(-1, 1)]); v /= np.linalg.norm(v)
        d = np.abs((F.P + np.stack([F.noise(1.3, k * 3 + 20), F.noise(1.3, k * 3 + 21), F.noise(1.3, 3)], -1) * .12) @ v.astype(np.float32) - F.rng.uniform(-.8, .8)); r = r + depth * np.exp(-(d / wide) ** 2)
    return r
def ring(F, n, r, jit=.25, slope=.1, sq=0):
    a = np.arange(n) / n * 2 * np.pi + F.rng.uniform(-jit, jit, n); return [np.array([np.cos(x), np.sin(x), F.rng.uniform(-slope, slope)]) for x in a], [r * F.rng.uniform(.82, 1.08) for _ in a]
def net(F, D):
    """Surface nets."""
    for k in range(3): a = np.moveaxis(D, k, 0); a[1:-1] = a[1:-1] * .5 + (a[2:] + a[:-2]) * .25
    S = D < 0; d = np.array(D.shape) - 1; cs = [np.array([(c >> k) & 1 for k in range(3)]) for c in range(8)]; cor = np.stack([D[c[0]:c[0] + d[0], c[1]:c[1] + d[1], c[2]:c[2] + d[2]] for c in cs], -1)
    act = (cor < 0).any(-1) & (cor >= 0).any(-1); idx = -np.ones(d, int); ijk = np.argwhere(act); idx[act] = np.arange(len(ijk)); c = cor[act]; pos = np.zeros((len(ijk), 3)); cnt = np.zeros(len(ijk))
    for a in range(8):
        for k in range(3):
            b = a | 1 << k
            if b == a: continue
            x = (c[:, a] < 0) != (c[:, b] < 0); t = c[:, a] / np.where(x, c[:, a] - c[:, b], 1); pos[x] += (cs[a] + (cs[b] - cs[a]) * t[:, None])[x]; cnt += x
    V = F.lo + (ijk + pos / cnt[:, None]) * F.h; Q = []
    for k in range(3):
        u, v = (k + 1) % 3, (k + 2) % 3; A = np.take(S, range(S.shape[k] - 1), k); B = np.take(S, range(1, S.shape[k]), k); e = np.argwhere(A != B); e = e[(e[:, u] > 0) & (e[:, v] > 0) & (e[:, u] < d[u]) & (e[:, v] < d[v])]; fl = A[tuple(e.T)]
        def at(du, dv): q = e.copy(); q[:, u] -= du; q[:, v] -= dv; return idx[tuple(q.T)]
        q = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], -1); q[~fl] = q[~fl][:, ::-1]; Q.append(q)
    return V, np.concatenate(Q)
def mesh(V, Fc, name='m'):
    m = bpy.data.meshes.new(name); m.from_pydata(V.tolist() if hasattr(V, 'tolist') else V, [], Fc.tolist() if hasattr(Fc, 'tolist') else Fc); m.validate(); m.update(); return m
def co(m): a = np.zeros(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def nor(m): a = np.zeros(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('normal', a); return a.reshape(-1, 3)
def smooth(x, E, n):
    deg = np.bincount(E.ravel(), minlength=len(x)).astype(np.float32)[:, None]
    for _ in range(n):
        s = np.zeros_like(x)
        for c in range(x.shape[1]): s[:, c] = np.bincount(E[:, 0], x[E[:, 1], c], len(x)) + np.bincount(E[:, 1], x[E[:, 0], c], len(x))
        x = x * .4 + s / np.maximum(deg, 1) * .6
    return x
made = []
def whole(m):
    b = bmesh.new(); b.from_mesh(m); bmesh.ops.triangulate(b, faces=b.faces); seen = set(); best = []
    for v in b.verts:
        if v in seen: continue
        st = [v]; seen.add(v); part = []
        while st:
            q = st.pop(); part.append(q)
            for e in q.link_edges:
                w = e.other_vert(q)
                if w not in seen: seen.add(w); st.append(w)
        if len(part) > len(best): best = part
    keep = set(best); bmesh.ops.delete(b, geom=[v for v in b.verts if v not in keep], context='VERTS')
    for _ in range(3):
        bad = [e for e in b.edges if not e.is_manifold]
        if not bad: break
        bmesh.ops.delete(b, geom=list({v for e in bad for v in e.verts}), context='VERTS'); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0); bmesh.ops.triangulate(b, faces=b.faces)
    b.to_mesh(m); b.free(); m.update(); return m
def finish(name, m, tris=(3600, 1000, 240), keep=.35, cut=True):
    """Dense sculpt in, game rock out. Stands on z=0 about its middle."""
    ob = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(ob); P = co(m); E = np.zeros(len(m.edges) * 2, int); m.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); size = np.ptp(P, axis=0).max(); el = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1).mean()
    N = nor(m); it = int(np.clip((size * .02 / el) ** 2, 4, 60)); bend = ((P - smooth(P, E, it)) * N).sum(1); bend = smooth(bend[:, None], E, 1)[:, 0]; g = np.percentile(np.abs(bend), 92) + 1e-6; Ns = smooth(N, E, 1); tree = BVHTree.FromPolygons(P.tolist(), [tuple(p.vertices) for p in m.polygons]); rng = np.random.default_rng(1)
    rays = rng.normal(size=(40, 3)); rays /= np.linalg.norm(rays, axis=1)[:, None]
    for lod, n in enumerate(tris):
        o = ob.copy(); o.data = m.copy(); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; f = sum(len(p.vertices) - 2 for p in m.polygons); md = o.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, n / f); md.use_collapse_triangulate = True
        o.select_set(True); bpy.ops.object.modifier_apply(modifier='d'); o.select_set(False); q = o.data; Q = co(q); nn = np.zeros_like(Q); col = np.ones((len(Q), 4), np.float32)
        for i, p in enumerate(Q):
            hit, fn, fi, _ = tree.find_nearest(Vector(p)); vs = list(m.polygons[fi].vertices); w = 1 / (np.linalg.norm(P[vs] - p, axis=1) + 1e-4); w /= w.sum(); v = (Ns[vs] * w[:, None]).sum(0); v = v + nor_low(q, i) * keep; nn[i] = v / (np.linalg.norm(v) + 1e-9); b = float((bend[vs] * w).sum()) / g
            col[i, 1] = np.clip(b * 1.1 - .12, 0, 1); col[i, 2] = np.clip(-b * 1.1 - .1, 0, 1)
            if lod < 2:
                up = 0; s = 0
                for r in rays:
                    d = r if r @ nn[i] > 0 else -r; c = d @ nn[i]; s += c
                    if d[2] < -.3 and p[2] < size * .1: continue
                    if tree.ray_cast(Vector(p + nn[i] * size * .006), Vector(d), size * .7)[0] is None: up += c
                col[i, 0] = up / s
            else: col[i, 0] = np.clip(.75 + nn[i][2] * .25, 0, 1)
        q.polygons.foreach_set('use_smooth', [True] * len(q.polygons)); q.normals_split_custom_set_from_vertices(nn.tolist()); a = q.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', col.ravel()); q.color_attributes.active_color = a
        q.materials.clear(); o.name = f'{name}_{lod}'; q.name = o.name; o['keep'] = 1; made.append(o)
    print(name, [len(o.data.polygons) for o in made[-3:]], np.round(np.ptp(P, axis=0), 2), flush=True); wipe()
def nor_low(q, i): return np.array(q.vertices[i].normal)
def ground(V, sink=0.): V = V.copy(); V[:, :2] -= (V[:, :2].max(0) + V[:, :2].min(0)) / 2; V[:, 2] -= V[:, 2].min() + sink; return V
def sculpt(name, lo, hi, n, seed, fn, **k):
    if only not in name: return
    F = Field(lo, hi, n, seed); V, Q = net(F, fn(F).astype(np.float32)); finish(name, whole(mesh(ground(V), Q)), **k)

def chunks(F, lay, sect, amp, groove, P=None, tilt=(0, 0)):
    """Natural masonry: beds cut by upright joints, every chunk standing in or out by itself."""
    P = F.P if P is None else P; w = F.noise(.6, 60) * .22 + F.noise(1.6, 61) * .05; z = P[..., 2] + P[..., 0] * tilt[0] + P[..., 1] * tilt[1] + w + 50; n = int(100 / min(lay)) + 4; cuts = np.cumsum(F.rng.uniform(*lay, n)); i = np.clip(np.searchsorted(cuts, z), 1, n - 1); nz = np.minimum(z - cuts[i - 1], cuts[i] - z)
    a = np.arctan2(P[..., 1], P[..., 0]) + F.noise(.7, 70) * .22 + F.rng.uniform(0, 6.28, n + 1)[i]; k = np.floor(a / 6.2832 * sect).astype(int); f = a / 6.2832 * sect - k; r = np.hypot(P[..., 0], P[..., 1]); na = np.minimum(f, 1 - f) * 6.2832 / sect * r
    T = F.rng.uniform(-1, 1, (n + 1, sect)); deep = F.rng.random(n + 1)[i] * .7 + .3; return T[i, k % sect] * amp + groove * np.maximum(deep * np.exp(-(nz / .026) ** 2), .8 * np.exp(-(na / .024) ** 2))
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
for o in bpy.data.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_normals=True, export_texcoords=False, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_yup=True, use_selection=True); print('bytes', os.path.getsize(out))

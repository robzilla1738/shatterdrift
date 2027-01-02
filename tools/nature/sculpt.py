"""Shared sculpting: distance fields on a grid, surface nets, chipped planes, and `finish`, which turns a dense sculpt into a game rock.
Every rock: three levels of detail, normals kept from the dense sculpt, and painter's masks in the vertex colour: R = open to the sky (ambient), G = worn edge, B = crack."""
import sys, os, bpy, bmesh, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
only = ''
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
def finish(name, m, tris=(3600, 1000, 240), keep=.35, masks=None):
    """Dense sculpt in, game rock out. Stands on z=0 about its middle. `masks` (n, 2) replaces edge and crack by your own."""
    ob = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(ob); P = co(m); E = np.zeros(len(m.edges) * 2, int); m.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); size = np.ptp(P, axis=0).max(); el = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1).mean()
    N = nor(m); it = int(np.clip((size * .02 / el) ** 2, 4, 60)); bend = ((P - smooth(P, E, it)) * N).sum(1); bend = smooth(bend[:, None], E, 1)[:, 0]; g = np.percentile(np.abs(bend), 92) + 1e-6; Ns = smooth(N, E, 1); tree = BVHTree.FromPolygons(P.tolist(), [tuple(p.vertices) for p in m.polygons]); rng = np.random.default_rng(1)
    rays = rng.normal(size=(40, 3)); rays /= np.linalg.norm(rays, axis=1)[:, None]
    for lod, n in enumerate(tris):
        o = ob.copy(); o.data = m.copy(); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; f = sum(len(p.vertices) - 2 for p in m.polygons); md = o.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, n / f); md.use_collapse_triangulate = True
        o.select_set(True); bpy.ops.object.modifier_apply(modifier='d'); o.select_set(False); q = o.data; Q = co(q); nn = np.zeros_like(Q); col = np.ones((len(Q), 4), np.float32)
        for i, p in enumerate(Q):
            hit, fn, fi, _ = tree.find_nearest(Vector(p)); vs = list(m.polygons[fi].vertices); w = 1 / (np.linalg.norm(P[vs] - p, axis=1) + 1e-4); w /= w.sum(); v = (Ns[vs] * w[:, None]).sum(0); v = v + nor_low(q, i) * keep; nn[i] = v / (np.linalg.norm(v) + 1e-9); b = float((bend[vs] * w).sum()) / g
            col[i, 1] = np.clip(b * 1.1 - .12, 0, 1); col[i, 2] = np.clip(-b * 1.1 - .1, 0, 1)
            if masks is not None: col[i, 1:3] = (masks[vs] * w[:, None]).sum(0)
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
def cells(P, size, seed, noise, warp=.35):
    """Crystal-like cells at points: index, distance to the wall between two, four chances per cell, hearts, and the warped points."""
    from mathutils import kdtree
    r = np.random.default_rng(seed); q = P + np.stack([noise(.9 / size, seed + i) for i in range(3)], 1) * size * warp; lo, hi = q.min(0) - size, q.max(0) + size; n = int(np.prod((hi - lo) / size)); C = r.uniform(lo, hi, (n, 3)); t = kdtree.KDTree(n); [t.insert(c, i) for i, c in enumerate(C)]; t.balance(); I = np.zeros(len(q), int); D = np.zeros((len(q), 2))
    for i, x in enumerate(q):
        (_, I[i], D[i, 0]), (_, _, D[i, 1]) = t.find_n(x, 2)
    return I, D[:, 1] - D[:, 0], r.uniform(-1, 1, (n, 4)), C, q
def export(out):
    for o in bpy.data.objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_normals=True, export_texcoords=False, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_yup=True, use_selection=True); print('bytes', os.path.getsize(out))

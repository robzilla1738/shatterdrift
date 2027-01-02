"""Hero forge: makes dressed, painted, skinned characters as GLB. Modelling is numpy; Blender lends convex hulls, bevels, unwrapping and ray casts. See docs/HEROES.md."""
import bpy, bmesh, json, math, struct, io, os, subprocess, tempfile
import numpy as np
from mathutils import Vector
import skel, body
from skel import swing, axis_rot, mat_quat
from body import bvh, near, transfer, neighbours, smooth, normals, fade
V3 = lambda *a: np.array(a, float)
unit = lambda a: np.asarray(a, float)/np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
mix = lambda a, b, t: a+(b-a)*t
def step(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def rgb(h): """sRGB hex to sRGB 0..1."""; return np.array([int(h[i:i+2], 16)/255 for i in (1, 3, 5)])

# ---- noise -------------------------------------------------------------------------------------------------------
def _hash(i, j, k, s=0):
    n = (i*374761393+j*668265263+k*2147483647+s*1274126177) & 0xffffffff; n = ((n ^ (n >> 13))*1274126177) & 0xffffffff; n = ((n ^ (n >> 16))*2246822519) & 0xffffffff; return ((n ^ (n >> 13)) & 0xffffff)/0xffffff
def noise(P, f=1.0, seed=0):
    """Smooth value noise 0..1 at 3D points."""
    Q = np.asarray(P, float)*f; I = np.floor(Q).astype(np.int64); t = Q-I; t = t*t*(3-2*t); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o+_hash(I[..., 0]+a, I[..., 1]+b, I[..., 2]+c, seed)*np.abs(1-a-t[..., 0])*np.abs(1-b-t[..., 1])*np.abs(1-c-t[..., 2])
    return o
def fbm(P, f=1.0, n=4, seed=0): return sum(noise(P, f*2.03**k, seed+k)*.5**k for k in range(n))/sum(.5**k for k in range(n))
def cells(P, f=1.0, seed=0):
    """Worley cells: nearest distance, edge distance, cell id 0..1."""
    Q = np.asarray(P, float)*f; I = np.floor(Q).astype(np.int64); d1 = np.full(Q.shape[:-1], 9.); d2 = d1.copy(); ident = np.zeros_like(d1)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                J = I+np.array([a, b, c]); p = J+np.stack([_hash(J[..., 0], J[..., 1], J[..., 2], seed+k) for k in (11, 23, 37)], -1); d = np.linalg.norm(Q-p, axis=-1); n = d < d1; d2 = np.where(n, d1, np.minimum(d2, d)); ident = np.where(n, _hash(J[..., 0], J[..., 1], J[..., 2], seed+5), ident); d1 = np.where(n, d, d1)
    return d1, d2-d1, ident

# ---- curves ------------------------------------------------------------------------------------------------------
def spline(P, n, closed=False):
    """Catmull-Rom through points, n samples evenly by length (works on any trailing shape)."""
    P = np.asarray(P, float); m = len(P); t = np.linspace(0, m if closed else m-1, 400*1); i = np.minimum(np.floor(t).astype(int), (m if closed else m-1)-1); f = (t-i)[(...,)+(None,)*(P.ndim-1)]
    g = (lambda k: P[k % m]) if closed else (lambda k: np.where((k < 0).reshape((-1,)+(1,)*(P.ndim-1)), 2*P[0]-P[1], np.where((k >= m).reshape((-1,)+(1,)*(P.ndim-1)), 2*P[-1]-P[-2], P[np.clip(k, 0, m-1)])))
    a, b, c, d = g(i-1), g(i), g(i+1), g(i+2); C = .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f**3)
    if P.ndim > 2: return np.stack([C[int(round(k))] for k in np.linspace(0, 399, n)])
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); s = np.linspace(0, L[-1], n); return np.stack([np.interp(s, L, C[:, k]) for k in range(P.shape[1])], 1)
def surface(K, nv, nu):
    """A smooth sheet through a net of control points K[rows][cols]."""
    K = np.asarray(K, float); A = np.stack([spline(r, nu) for r in K]); return np.stack([spline(A[:, j], nv) for j in range(nu)], 1)

# ---- parts -------------------------------------------------------------------------------------------------------
class Part:
    """One piece of a figure. V points, F faces (quads, -1 pads triangles), st per corner (0..1 over `size` metres), W weights; X named per-vertex numbers for the painter ('edge' wear, 'fold' depth, ...)."""
    def __init__(s, name, mat, V, F, st=None, size=(1, 1), paint=None, crease=180., dens=1., ink=1., W=None, **X):
        s.name, s.mat, s.V = name, mat, np.asarray(V, float); F = np.asarray(F, int); s.F = F if F.shape[1] == 4 else np.concatenate([F, -np.ones((len(F), 1), int)], 1); s.st = st; s.size, s.paint, s.crease, s.dens, s.W = size, paint, crease, dens, W
        s.ink = np.full(len(s.V), float(ink)) if np.isscalar(ink) else np.asarray(ink, float); s.X = {k: np.asarray(v, float) for k, v in X.items()}; s.share = None; s.lod = 0
    def tris(s): q = s.F[s.F[:, 3] >= 0]; return np.concatenate([s.F[:, :3], q[:, [0, 2, 3]]])
    def N(s): return normals(s.V, s.F)
    def move(s, R=np.eye(3), t=(0, 0, 0), k=1.0): s.V = (s.V*k)@np.asarray(R).T+np.asarray(t); return s
    def mirror(s): s.V = s.V*[-1, 1, 1]; s.F = np.where(s.F[:, 3:] >= 0, s.F[:, [3, 2, 1, 0]], s.F[:, [2, 1, 0, 3]]); s.st = None if s.st is None else np.where(s.F[:, 3:, None] >= 0, s.st[:, [3, 2, 1, 0]], s.st[:, [2, 1, 0, 3]]); return s
    def copy(s): import copy; return copy.deepcopy(s)
def join(name, parts, mat=None):
    """Several pieces into one part (same material and painter; unwraps join in a strip)."""
    V, F, st, n = [], [], [], 0; a = parts[0]; has = all(p.st is not None for p in parts); w = [p.size[0]*p.dens for p in parts]; tot = sum(w); x = 0
    for p, q in zip(parts, w):
        V.append(p.V); F.append(np.where(p.F >= 0, p.F+n, -1)); n += len(p.V)
        if has: st.append(p.st*[q/tot*.97, 1]+[x/tot, 0]); x += q
    o = Part(name, mat or a.mat, np.concatenate(V), np.concatenate(F), np.concatenate(st) if has else None, (tot/a.dens, max(p.size[1] for p in parts)), a.paint, a.crease, a.dens); o.ink = np.concatenate([p.ink for p in parts]); ks = set().union(*[p.X for p in parts]); o.X = {k: np.concatenate([p.X.get(k, np.zeros(len(p.V))) for p in parts]) for k in ks}
    o.X['piece'] = np.concatenate([np.full(len(p.V), float(i)) for i, p in enumerate(parts)]); o.W = np.concatenate([p.W for p in parts]) if all(p.W is not None for p in parts) else None; return o
def grid(name, mat, P, closed=False, flip=False, s=None, t=None, **k):
    """A sheet P[row][col]; st runs 0..1 along columns and rows. closed joins last column to first."""
    nv, nu = P.shape[:2]; mu = nu if closed else nu-1; i, j = np.meshgrid(np.arange(nv-1), np.arange(mu), indexing='ij'); i, j = i.ravel(), j.ravel(); jn = (j+1) % nu; F = np.stack([i*nu+j, (i+1)*nu+j, (i+1)*nu+jn, i*nu+jn], 1)
    S = np.linspace(0, 1, mu+1) if s is None else np.asarray(s, float); T = np.linspace(0, 1, nv) if t is None else np.asarray(t, float); st = np.stack([np.stack([S[j], T[i]], 1), np.stack([S[j], T[i+1]], 1), np.stack([S[j+1], T[i+1]], 1), np.stack([S[j+1], T[i]], 1)], 1)
    if flip: F, st = F[:, ::-1], st[:, ::-1]
    Q = np.concatenate([P, P[:, :1]], 1) if closed else P; size = (np.linalg.norm(np.diff(Q, axis=1), axis=2).sum(1).mean(), np.linalg.norm(np.diff(P, axis=0), axis=2).sum(0).mean())
    return Part(name, mat, P.reshape(-1, 3), F, st, size, **k)
def solid(p, th, lining=None, rim=True):
    """Gives a sheet thickness inward; the inside gets its own (mat, paint) or shares the outside's picture."""
    N = p.N(); t = th if np.isscalar(th) else np.asarray(th)[:, None]; n = len(p.V); q = Part(p.name+'_in', lining[0] if lining else p.mat, p.V-N*t, np.where(p.F[:, 3:] >= 0, p.F[:, [3, 2, 1, 0]], p.F[:, [2, 1, 0, 3]]), np.where(p.F[:, 3:, None] >= 0, p.st[:, [3, 2, 1, 0]], p.st[:, [2, 1, 0, 3]]), p.size, lining[1] if lining else p.paint, p.crease, p.dens*.45, 0., p.W, **p.X)
    if not rim: return [p, q]
    F = p.F; e = {}
    for f, row in enumerate(F):
        m = 4 if row[3] >= 0 else 3
        for c in range(m): a, b = row[c], row[(c+1) % m]; e[(a, b)] = (f, c, (c+1) % m)
    B = [(a, b, *v) for (a, b), v in e.items() if (b, a) not in e]; r = np.array([(b, a, a+n, b+n) for a, b, *_ in B]); st = np.array([[p.st[f, d], p.st[f, c], p.st[f, c], p.st[f, d]] for *_, f, c, d in B])
    cat = lambda x: np.concatenate([x, x]); o = Part(p.name, p.mat, np.concatenate([p.V, q.V]), np.concatenate([F, r]), np.concatenate([p.st, st]), p.size, p.paint, p.crease, p.dens, cat(p.ink), None if p.W is None else cat(p.W), **{k: cat(v) for k, v in p.X.items()})
    if getattr(p, 'soft', None) is not None: o.soft = (cat(p.soft[0]), np.concatenate([p.soft[1], 0*p.soft[1]]))
    return [o, q]

# ---- garments ----------------------------------------------------------------------------------------------------
class Sheath:
    """The body's surface around an axis, as a table r(angle, t): angle 0 is the front (+Z side of `ref`), growing toward the figure's left. Clothes, plates, wraps and straps are all drawn on it."""
    def __init__(s, tree, axis, ref=(0, 0, 1), nt=48, na=72, rmax=.3, round_=0, even=0):
        s.C = spline(axis, nt); D = unit(np.gradient(s.C, axis=0)); D = unit(smooth_row(D, 3)); s.D = D; z = unit(np.asarray(ref, float)-D*(D@np.asarray(ref, float))[:, None]); x = np.cross(D, z); x = np.where((x@V3(1, 0, 0))[:, None] < 0, -x, x) if abs(ref[0]) < .5 else x; s.x, s.z = x, z; A = np.arange(na)*2*np.pi/na; s.R = np.zeros((nt, na))
        for i in range(nt):
            for j, a in enumerate(A): d = z[i]*np.cos(a)+x[i]*np.sin(a); h = tree.ray_cast(Vector(s.C[i]), Vector(d), rmax); s.R[i, j] = h[3] if h[0] is not None else np.nan
        for i in range(nt): r = s.R[i]; b = np.isnan(r); s.R[i] = np.interp(np.arange(na), np.arange(na)[~b], r[~b], period=na) if (~b).any() else .05
        for _ in range(round_): s.R = np.maximum(s.R, (np.roll(s.R, 1, 1)+np.roll(s.R, -1, 1))/2)
        for _ in range(even): s.R = (np.roll(s.R, 1, 1)+np.roll(s.R, -1, 1)+2*s.R)/4; s.R[1:-1] = (s.R[:-2]+s.R[2:]+2*s.R[1:-1])/4
        s.nt, s.na = nt, na; s.len = np.linalg.norm(np.diff(s.C, axis=0), axis=1).sum()
    def at(s, a, t, off=0.):
        """Places for angles a (radians) and t 0..1 along the axis, lifted by off."""
        a, t, off = np.broadcast_arrays(np.asarray(a, float), np.asarray(t, float), np.asarray(off, float)); i = np.clip(t, 0, 1)*(s.nt-1); i0 = np.minimum(i.astype(int), s.nt-2); f = i-i0; j = (a/(2*np.pi) % 1)*s.na; j0 = j.astype(int) % s.na; g = j-np.floor(j); j1 = (j0+1) % s.na
        r = (s.R[i0, j0]*(1-g)+s.R[i0, j1]*g)*(1-f)+(s.R[i0+1, j0]*(1-g)+s.R[i0+1, j1]*g)*f+off; k = f[..., None]; C = s.C[i0]*(1-k)+s.C[i0+1]*k; x = s.x[i0]*(1-k)+s.x[i0+1]*k; z = s.z[i0]*(1-k)+s.z[i0+1]*k; D = s.D[i0]*(1-k)+s.D[i0+1]*k
        C = C+D*((np.maximum(t-1, 0)+np.minimum(t, 0))*s.len)[..., None]; return C+(z*np.cos(a)[..., None]+x*np.sin(a)[..., None])*r[..., None]
    def tube(s, name, mat, nu, nv, t0=0., t1=1., off=.004, fold=None, **k):
        """Closed sleeve from t0 to t1; off may be a function (a, t, q) of angle, axis place and 0..1 along the piece."""
        a = np.linspace(0, 2*np.pi, nu, endpoint=False); q = np.linspace(0, 1, nv); A, Q = np.meshgrid(a, q); T = t0+(t1-t0)*Q; o = off(A, T, Q) if callable(off) else off; h = fold(A/(2*np.pi), Q) if fold else 0; p = grid(name, mat, s.at(A, T, o+h), True, **k); p.X['fold'] = np.broadcast_to(h, A.shape).ravel()*1.; p.X['ang'] = A.ravel(); p.X['ca'], p.X['sa'] = np.cos(A).ravel(), np.sin(A).ravel(); p.X['along'] = Q.ravel(); return face_out(p, s.C.mean(0))
def smooth_row(D, n):
    for _ in range(n): D = np.concatenate([D[:1], (D[:-2]+2*D[1:-1]+D[2:])/4, D[-1:]])
    return D
def face_out(p, c=None):
    """Turns a part's faces outward from c (default: its middle)."""
    c = p.V.mean(0) if c is None else c; t = p.F[:, :3]; n = np.cross(p.V[t[:, 1]]-p.V[t[:, 0]], p.V[t[:, 2]]-p.V[t[:, 0]]); m = p.V[t].mean(1)
    if (n*(m-c)).sum() < 0: p.F = np.where(p.F[:, 3:] >= 0, p.F[:, [3, 2, 1, 0]], p.F[:, [2, 1, 0, 3]]); p.st = None if p.st is None else np.where(p.F[:, 3:, None] >= 0, p.st[:, [3, 2, 1, 0]], p.st[:, [2, 1, 0, 3]])
    return p
def creases(L, wrap=True):
    """Folds drawn by hand: L holds strokes (u0, v0, u1, v1, width, height, sag) in 0..1 space. Returns fold(u, v): sharp-topped ridges that fade at both ends."""
    def f(u, v):
        o = np.zeros(np.broadcast(u, v).shape)
        for u0, v0, u1, v1, w, h, sag in L:
            du, dv = u1-u0, v1-v0; l = math.hypot(du, dv)+1e-9
            for k in ((-1, 0, 1) if wrap else (0,)):
                x = ((u+k-u0)*du+(v-v0)*dv)/l/l; y = (-(u+k-u0)*dv+(v-v0)*du)/l-sag*np.sin(np.clip(x, 0, 1)*np.pi); o = o+h*np.exp(-np.abs(y/w)**1.5)*np.sin(np.clip(x, 0, 1)*np.pi)**.7
        return o
    return f
def plate(name, mat, surf, warp, nu=10, nv=10, th=.006, bevel=.003, rim=0., off=.006, crown=0., bump=None, **k):
    """Armour on a surface: surf(a, t, off) gives places, warp(s, t) maps the unit square to (a, t) and so draws the plate's outline. Chamfered edge, optional raised rim (metres), crown bulges its middle."""
    def axis(n, L):
        b = bevel/max(L, 1e-6); r = rim/max(L, 1e-6); e = [0, 0, b]+([r, r+b*.8] if rim else []); h = [0, 1, 2]+([2, 3] if rim else []); m = np.linspace(e[-1], 1-e[-1], n)[1:-1]; return np.array(e+list(m)+[1-x for x in e[::-1]]), np.array(h+[h[-1]]*len(m)+h[::-1])
    g = np.linspace(0, 1, 9); S, T = np.meshgrid(g, g); P = surf(*warp(S, T), 0.); Lu, Lv = np.linalg.norm(np.diff(P, axis=1), axis=2).sum(1).mean(), np.linalg.norm(np.diff(P, axis=0), axis=2).sum(0).mean(); su, hu = axis(nu, Lu); sv, hv = axis(nv, Lv); S, T = np.meshgrid(su, sv); H = np.minimum(hu[None], hv[:, None]); lift = np.array([-.5*th, th-bevel*.8, th, th-.0016])[H]
    lift = lift+crown*(1-(2*S-1)**2)*(1-(2*T-1)**2); lift = lift+(bump(S, T) if bump else 0); p = grid(name, mat, surf(*warp(S, T), off+lift), False, s=su, t=sv, crease=k.pop('crease', 38.), **k); p.X['edge'] = np.isin(H, (1, 2)).astype(float).ravel(); p.X['rim'] = (H <= (2 if rim else 0)).astype(float).ravel(); p.size = (Lu, Lv); return p
def ribbon(name, mat, P, N, width, th=.004, closed=False, rnd=.0015, taper=None, **k):
    """A flat strap along P with outward normals N: rounded edges, st.s across and st.t along."""
    n = len(P); D = np.gradient(np.concatenate([P[-1:], P, P[:1]]) if closed else P, axis=0); D = unit(D[1:-1] if closed else D); B = unit(np.cross(D, N)); N = unit(np.cross(B, D)); w = np.broadcast_to(width, (n,))/2
    if taper is not None: w = w*taper
    c = [(-1, 0), (-1, .72), (-.86, 1), (.86, 1), (1, .72), (1, 0)]; Q = np.stack([P+B*(x*w)[:, None]+N*(y*th) for x, y in c], 1)
    if closed: Q = np.concatenate([Q, Q[:1]])
    p = grid(name, mat, Q, False, s=[0, .06, .12, .88, .94, 1], crease=k.pop('crease', 50.), **k); p.X['edge'] = np.tile([0, 1, 1, 1, 1, 0], len(Q)).astype(float); m = p.F[:, :3]; nn = np.cross(p.V[m[:, 1]]-p.V[m[:, 0]], p.V[m[:, 2]]-p.V[m[:, 0]]); nb = np.repeat(N if not closed else N, 5, 0)[:len(nn)]
    if (nn*nb).sum() < 0: p.F, p.st = p.F[:, ::-1], p.st[:, ::-1]
    return p
def strap(name, mat, pts, tree, width, th=.004, lift=.001, n=40, closed=False, even=4, **k):
    """A strap through pts laid onto whatever `tree` holds."""
    P = spline(pts, n+(1 if closed else 0), closed); P = P[:-1] if closed else P; q, f, d = near(tree, P); N = np.zeros_like(P)
    for i in range(len(P)): _, nn, *_ = tree.find_nearest(Vector(P[i])); N[i] = nn
    for _ in range(even): N = unit((np.roll(N, 1, 0)+np.roll(N, -1, 0)+2*N) if closed else smooth_row(N, 1)); q = (np.roll(q, 1, 0)+np.roll(q, -1, 0)+2*q)/4 if closed else np.concatenate([q[:1], (q[:-2]+2*q[1:-1]+q[2:])/4, q[-1:]])
    for i in range(len(q)):  # never sink below what it lies on
        a, nn, *_ = tree.find_nearest(Vector(q[i])); s = (q[i]-np.array(a))@np.array(nn); q[i] += N[i]*max(0, -s)
    return ribbon(name, mat, q+N*lift, N, width, th, closed, **k)
def box(name, mat, c, R, size, bevel=.003, seg=1, **k): bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector((v.co.x*size[0], v.co.y*size[1], v.co.z*size[2]))) for v in bm.verts]; return from_bm(name, mat, bm, bevel, seg, **k).move(R, c)
def hull(name, mat, P, bevel=.003, seg=1, **k): bm = bmesh.new(); [bm.verts.new(p) for p in P]; r = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=list({v for v in bm.verts if not v.link_faces}), context='VERTS'); bmesh.ops.dissolve_limit(bm, angle_limit=.12, verts=bm.verts, edges=bm.edges); return from_bm(name, mat, bm, bevel, seg, **k)
def from_bm(name, mat, bm, bevel=0., seg=1, **k):
    if bevel: old = set(bm.faces); bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=seg, affect='EDGES', profile=.5, clamp_overlap=True)
    bm.normal_update(); big = sorted((f.calc_area() for f in bm.faces), reverse=True); flag = np.zeros(len(bm.verts)); bm.verts.index_update()
    if bevel:
        for f in bm.faces:
            w = min(e.calc_length() for e in f.edges)
            if w < bevel*2.2: 
                for v in f.verts: flag[v.index] = 1
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.verts.index_update(); V = np.array([v.co[:] for v in bm.verts]); F = np.array([[v.index for v in f.verts]+[-1]*(4-len(f.verts)) for f in bm.faces]); bm.free(); p = Part(name, mat, V, F, None, crease=k.pop('crease', 30.), **k); p.X['edge'] = flag; return p
def rock(name, mat, c, R, size, seed=0, n=16, bevel=.004, flat=.55, **k):
    """A cut stone: the hull of scattered points pressed toward a block."""
    g = np.random.default_rng(seed); P = unit(g.normal(size=(n, 3))); P = np.sign(P)*np.abs(P)**flat; P *= .5/np.abs(P).max(0); P *= g.uniform(.86, 1, (n, 1)); return hull(name, mat, P*np.asarray(size), bevel, **k).move(R, c)
def crystal(name, mat, p, d, length, r, sides=6, seed=0, tip=.35, waist=.8, lean=.25, **k):
    """A hexagonal shard from p along d: narrower root, off-centre cut point."""
    g = np.random.default_rng(seed); d = unit(np.asarray(d, float)); x = unit(np.cross(d, [.3, 1, .2] if abs(d[1]) < .9 else [1, 0, .1])); y = np.cross(d, x); a = np.linspace(0, 2*np.pi, sides, endpoint=False)+g.uniform(0, 1)+g.uniform(-.18, .18, sides); w = g.uniform(.82, 1.12, sides); ring = lambda h, s: np.asarray(p)+d*h+(x*np.cos(a)[:, None]+y*np.sin(a)[:, None])*(r*s*w)[:, None]
    cut = length*(1-tip)*np.ones(sides)+g.uniform(-.12, .12, sides)*length; top = np.asarray(p)+d*length+x*r*lean*g.uniform(-1, 1)+y*r*lean*g.uniform(-1, 1); V = np.concatenate([ring(0, waist), np.asarray(p)+d*cut[:, None]+(x*np.cos(a)[:, None]+y*np.sin(a)[:, None])*(r*w)[:, None], top[None]]); i = np.arange(sides); j = (i+1) % sides; F = np.concatenate([np.stack([i, j, j+sides, i+sides], 1), np.stack([i+sides, j+sides, np.full(sides, 2*sides), -np.ones(sides, int)], 1)])
    q = Part(name, mat, V, F, None, crease=20., **k); q.X['tip'] = np.concatenate([np.zeros(sides), np.full(sides, 1-tip), [1]]); st = np.zeros((len(F), 4, 2)); u = np.arange(sides+1)/sides; st[:sides] = np.stack([np.stack([u[:-1], 0*u[1:]], 1), np.stack([u[1:], 0*u[1:]], 1), np.stack([u[1:], 0*u[1:]+1-tip], 1), np.stack([u[:-1], 0*u[1:]+1-tip], 1)], 1); st[sides:, :3] = np.stack([np.stack([u[:-1], 0*u[1:]+1-tip], 1), np.stack([u[1:], 0*u[1:]+1-tip], 1), np.stack([(u[:-1]+u[1:])/2, 0*u[1:]+1], 1)], 1); q.st = st; q.size = (2*np.pi*r, length); return q
def lock(name, mat, pts, width, out, thick=.35, n=14, ridge=.5, curl=0., **k):
    """A lock of drawn hair: a tapering blade with a raised spine along pts; out gives the side it bulges toward."""
    P = spline(pts, n); D = unit(np.gradient(P, axis=0)); t = np.linspace(0, 1, n); w = np.interp(t, np.linspace(0, 1, len(width)), width) if np.ndim(width) else width*np.sin(np.clip(t*.92+.08, 0, 1)*np.pi)**.6; o = np.asarray(out, float); o = np.broadcast_to(o, P.shape); B = unit(np.cross(D, o)); N = np.cross(B, D)
    if curl: N, B = N*np.cos(curl*t)[:, None]+B*np.sin(curl*t)[:, None], B*np.cos(curl*t)[:, None]-N*np.sin(curl*t)[:, None]
    c = np.array([(-1, 0), (-.5, .62), (0, 1), (.5, .62), (1, 0), (0, -.55)]); Q = P[:, None]+B[:, None]*(c[None, :, :1]*w[:, None, None]*.5)+N[:, None]*(c[None, :, 1:]*w[:, None, None]*.5*thick); p = grid(name, mat, Q, True, **k); p.X['along'] = np.repeat(t, 6); p.X['edge'] = np.tile([1, .2, 0, .2, 1, 0.], n); return face_out2(p, P)
def face_out2(p, P):
    """Faces outward from a centre line."""
    t = p.F[:, :3]; n = np.cross(p.V[t[:, 1]]-p.V[t[:, 0]], p.V[t[:, 2]]-p.V[t[:, 0]]); m = p.V[t].mean(1); k = np.argmin(((m[:, None]-P[None])**2).sum(2), 1)
    if (n*(m-P[k])).sum() < 0: p.F, p.st = p.F[:, ::-1], p.st[:, ::-1]
    return p
def ring(name, mat, c, R, r, w=.003, h=.003, n=32, shape=None, **k):
    """A flat rounded band bent to a loop in the local XY plane; shape(a) scales the radius (buckles, clasps)."""
    a = np.linspace(0, 2*np.pi, n, endpoint=False); q = r*(shape(a) if shape else 1)*np.ones(n); s = [(-w, 0), (-w*.7, h), (w*.7, h), (w, 0)]; P = np.stack([np.stack([(q+x)*np.cos(a), (q+x)*np.sin(a), 0*a+z], 1) for x, z in s], 1); P = np.concatenate([P, P[:1]]); p = grid(name, mat, P, False, crease=k.pop('crease', 40.), **k); p.X['edge'] = np.tile([0, 1, 1, 0.], n+1); m = p.F[:, :3]; nn = np.cross(p.V[m[:, 1]]-p.V[m[:, 0]], p.V[m[:, 2]]-p.V[m[:, 0]])
    if nn[:, 2].sum() < 0: p.F, p.st = p.F[:, ::-1], p.st[:, ::-1]
    return p.move(R, c)
def frame(z, up=(0, 1, 0)):
    """A turn whose +Z looks along z with +Y near up."""
    z = unit(np.asarray(z, float)); x = np.cross(up, z); x = unit(x) if np.linalg.norm(x) > 1e-4 else V3(1, 0, 0); return np.stack([x, np.cross(z, x), z], 1)
def cut(V, F, keep, **k):
    """The faces of a mesh whose corners all satisfy keep, renumbered. Returns V, F, old indices."""
    f = F[keep[F].all(1)]; u, i = np.unique(f, return_inverse=True); return V[u], i.reshape(f.shape), u
def cylinder_uv(p, a0, a1, ref, flipv=False):
    """Unwraps a limb or head around its axis a0-a1 with the seam opposite ref."""
    a0, a1 = np.asarray(a0, float), np.asarray(a1, float); d = unit(a1-a0); z = unit(np.asarray(ref, float)-d*(d@np.asarray(ref, float))); x = np.cross(d, z); q = p.V-a0; u = np.arctan2(q@x, q@z)/(2*np.pi)+.5; v = q@d; lo, hi = v.min(), v.max(); c = np.where(p.F >= 0, p.F, p.F[:, :1]); U = u[c]; U = np.where(U.max(1, keepdims=True)-U.min(1, keepdims=True) > .5, np.where(U < .5, U+1, U), U); m = U.max(); r = np.sqrt((q@x)**2+(q@z)**2).mean(); p.st = np.stack([U/m, (v[c]-lo)/(hi-lo)], -1); p.size = (2*np.pi*r*m, hi-lo); return p
def unwrap(p, margin=.02, angle=60):
    """Blender's smart unwrap for hard pieces without their own st."""
    bpy.ops.object.select_all(action='DESELECT') if bpy.context.view_layer.objects.active else None; m = bpy.data.meshes.new('u'); m.from_pydata(p.V.tolist(), [], [[int(i) for i in f if i >= 0] for f in p.F]); o = bpy.data.objects.new('u', m); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True); m.uv_layers.new(name='u'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.zeros(len(m.loops)*2); m.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); p.st = np.zeros((len(p.F), 4, 2)); k = 0
    for f in range(len(p.F)):
        c = 4 if p.F[f, 3] >= 0 else 3; p.st[f, :c] = uv[k:k+c]; k += c
    t = p.tris(); area = np.linalg.norm(np.cross(p.V[t[:, 1]]-p.V[t[:, 0]], p.V[t[:, 2]]-p.V[t[:, 0]]), axis=1).sum()/2; used = 0
    for q in (p.st[:, [0, 1, 2]], p.st[p.F[:, 3] >= 0][:, [0, 2, 3]]): a, b = q[:, 1]-q[:, 0], q[:, 2]-q[:, 0]; used += np.abs(a[:, 0]*b[:, 1]-a[:, 1]*b[:, 0]).sum()/2
    s = math.sqrt(area/max(used, .05)); p.size = (s, s); bpy.data.objects.remove(o); return p

# ---- cloth and dressing ------------------------------------------------------------------------------------------
def clear(P, tree, gap=.01, rounds=2):
    """Moves points that sink into a surface (or hover closer than gap) out to it."""
    S = P.shape; Q = P.reshape(-1, 3).copy()
    for _ in range(rounds):
        for i in range(len(Q)):
            a, n, *_ = tree.find_nearest(Vector(Q[i])); d = (Q[i]-np.array(a))@np.array(n)
            if a is not None and d < gap and np.linalg.norm(Q[i]-np.array(a)) < .12: Q[i] = np.array(a)+np.array(n)*gap
    return Q.reshape(S)
def dome(c, R, radii):
    """A surf for plate(): an ellipsoid about c; t 0 is the pole (R's Y), a the turn round it."""
    def s(a, t, off): r = np.asarray(radii)+np.asarray(off)[..., None]; d = np.stack([np.sin(t*np.pi)*np.sin(a), np.cos(t*np.pi), np.sin(t*np.pi)*np.cos(a)], -1); return np.asarray(c)+(d*r)@np.asarray(R).T
    return s
def blend(rig, n, *pairs):
    """Weights from (bone, amount array or number) pairs."""
    W = np.zeros((n, len(rig.names)))
    for b, a in pairs: W[:, rig.i(b)] += a
    return W/np.maximum(W.sum(1, keepdims=True), 1e-9)
def pad(W, rig): return W if W.shape[1] == len(rig.names) else np.concatenate([W, np.zeros((len(W), len(rig.names)-W.shape[1]))], 1)
def chains(rig, group, K, parent, stiff=''):
    """Spring bones sp_<group>_<column>_<row> down each column of K[col][row]; the last place is the tip. Their Y runs along the chain."""
    for c, P in enumerate(K):
        for r in range(len(P)-1): d = unit(np.asarray(P[r+1])-P[r]); rig.add(f'sp_{group}_{c}_{r}', parent if r == 0 else f'sp_{group}_{c}_{r-1}', P[r], frame_y(d))
        rig.add(f'sp_{group}_{c}_end', f'sp_{group}_{c}_{len(P)-2}', P[-1], frame_y(d))
def frame_y(y): y = unit(y); x = unit(np.cross(y, [0, 0, 1]) if abs(y[2]) < .95 else np.cross(y, [1, 0, 0])); return np.stack([x, y, np.cross(x, y)], 1)
def sheet_weights(rig, group, cols, rows, u, v, parent, hold=.12):
    """Weights for a sheet on chains: u 0..1 across the columns, v 0..1 down; above `hold` the parent's (bone or weight matrix) grip fades in."""
    n = len(u); W = np.zeros((n, len(rig.names))); c = np.clip(u, 0, 1)*(cols-1); c0 = np.minimum(c.astype(int), max(cols-2, 0)); f = c-c0; f = f*f*(3-2*f); r = np.clip((v-hold)/(1-hold), 0, 1)*rows-.5; r0 = np.floor(r).astype(int); g = r-r0; top = 1-step(hold*.15, hold*1.25, v)
    for a, wc in ((0, 1-f), (1, f)):
        for b, wr in ((0, 1-g), (1, g)):
            cc, rr = np.clip(c0+a, 0, cols-1), np.clip(r0+b, 0, rows-1)
            for k in range(n): W[k, rig.i(f'sp_{group}_{cc[k]}_{rr[k]}')] += wc[k]*wr[k]*(1-top[k])
    return W+(blend(rig, n, (parent, top))*top[:, None] if isinstance(parent, str) else pad(parent, rig)*top[:, None])

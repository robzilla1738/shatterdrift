"""Hard-surface modelling: lofted armour, chamfered plates of any outline, lathe work, swept bars, hoses, cut domes. Used by the machine and stone figures. Places are metres; every maker returns a Part."""
from lib import *
def hermite(y, Y, X):
    """Smooth run of the rows X at heights Y (rising), read at y."""
    Y, X = np.asarray(Y, float), np.asarray(X, float); X = X.reshape(len(Y), -1); d = np.diff(X, axis=0)/np.diff(Y)[:, None]; m = np.zeros_like(X); m[0], m[-1] = d[0], d[-1]; a, b = d[:-1], d[1:]; m[1:-1] = np.where(a*b > 0, 2*a*b/np.where(a+b == 0, 1, a+b), 0)
    y = np.clip(np.asarray(y, float), Y[0], Y[-1]); i = np.clip(np.searchsorted(Y, y, 'right')-1, 0, len(Y)-2); h = Y[i+1]-Y[i]; t = ((y-Y[i])/h)[..., None]; h = h[..., None]; return (2*t**3-3*t*t+1)*X[i]+(t**3-2*t*t+t)*h*m[i]+(3*t*t-2*t**3)*X[i+1]+(t**3-t*t)*h*m[i+1]
def calm(prof, gap=.012):
    """A resting point between two worn corners that lie apart, so that wear stays on the corners."""
    Q = [(*r, 0)[:3] for r in prof]; o = Q[:1]
    for a, b in zip(Q, Q[1:]): o += ([((a[0]+b[0])/2, (a[1]+b[1])/2, 0)] if a[2] and b[2] and math.hypot(a[0]-b[0], a[1]-b[1]) > gap else [])+[b]
    return o
def ridges(p, deg=18):
    """Notes a cut piece's sharp edges, so its painter knows how near each place is to one."""
    F = p.F; V = p.V; c = unit(np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]])); e = {}
    for f, r in enumerate(F):
        r = r[r >= 0]
        for a, b in zip(r, np.roll(r, -1)): e.setdefault((min(a, b), max(a, b)), []).append(f)
    k = math.cos(math.radians(deg)); p.segs = np.array([(V[a], V[b]) for (a, b), f in e.items() if len(f) < 2 or c[f[0]]@c[f[1]] < k]); return p
def hull(*a, **k): import lib; return ridges(lib.hull(*a, **k))
def box(*a, **k): import lib; return ridges(lib.box(*a, **k))
class Form:
    """A lofted body: rows (height, cx, cz, rx, front, back, squareness). Angle 0 faces local +z, growing toward +x. M and o set it in the world."""
    def __init__(s, rows, M=np.eye(3), o=(0, 0, 0), nt=90, na=144):
        r = np.array(rows, float); s.lo, s.hi = r[0, 0], r[-1, 0]; s.M, s.o = np.asarray(M, float), np.asarray(o, float); y = np.linspace(s.lo, s.hi, nt); q = hermite(y, r[:, 0], r[:, 1:]); a = np.arange(na)*2*np.pi/na; S, C = np.sin(a)[None], np.cos(a)[None]; rz = np.where(C >= 0, q[:, 3:4], q[:, 4:5]); p = q[:, 5:6]; R = (np.abs(S/q[:, 2:3])**p+np.abs(C/rz)**p)**(-1/p)
        L = np.stack([q[:, :1]+R*S, np.repeat(y[:, None], na, 1), q[:, 1:2]+R*C], -1); da = np.roll(L, -1, 1)-np.roll(L, 1, 1); dy = np.gradient(L, axis=0); n = unit(np.cross(da, dy)); s.L, s.n, s.nt, s.na = L, n, nt, na
    def at(s, a, y, off=0.):
        a, y, off = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float), np.asarray(off, float)); i = np.clip((y-s.lo)/(s.hi-s.lo), 0, 1)*(s.nt-1); i0 = np.minimum(i.astype(int), s.nt-2); f = (i-i0)[..., None]; j = (a/(2*np.pi) % 1)*s.na; j0 = j.astype(int) % s.na; g = (j-np.floor(j))[..., None]; j1 = (j0+1) % s.na
        k = lambda T: (T[i0, j0]*(1-g)+T[i0, j1]*g)*(1-f)+(T[i0+1, j0]*(1-g)+T[i0+1, j1]*g)*f
        return (k(s.L)+unit(k(s.n))*off[..., None])@s.M.T+s.o
    def patch(s, a0, y0, r=.2): """A flat drawing board laid on the form: x metres round it (at radius r), y along it."""; return lambda x, y, off: s.at(a0+np.asarray(x)/r, y0+np.asarray(y), off)
    def shell(s, name, mat, y0, y1, nu=40, nv=5, th=.012, bev=.005, off=0., hole=None, **k):
        """The whole way round from y0 to y1, both ends rolled in to show their thickness."""
        m = np.linspace(y0+bev, y1-bev, nv); Y = np.r_[y0, y0, m, y1, y1]; H = np.r_[-th, -bev, np.zeros(nv), -bev, -th]+off; E = np.r_[0, 1, 1, np.zeros(nv-2), 1, 1, 0]; a = np.linspace(0, 2*np.pi, nu, endpoint=False); A = np.repeat(a[None], len(Y), 0); P = s.at(A, np.repeat(Y[:, None], nu, 1), H[:, None]); p = grid(name, mat, P, True, crease=k.pop('crease', 40.), **k); p.X.update(edge=np.repeat(E, nu).astype(float), a=np.where(A > np.pi, A-2*np.pi, A).ravel(), y=np.repeat(Y, nu), up=np.repeat((Y-y0)/(y1-y0), nu))
        if hole: q = s.L*0; c = p.V[p.F].mean(1); keep = ~hole(c); p.F, p.st = p.F[keep], p.st[keep]
        return outward(p, lambda c: c-(s.axis(c)))
    def axis(s, c): l = (c-s.o)@s.M; l = np.stack([0*l[:, 0]+s.L[:, :, 0].mean(), l[:, 1], 0*l[:, 0]+s.L[:, :, 2].mean()], 1); return l@s.M.T+s.o
def outward(p, d):
    """Turns a part's faces to look along d(face middles)."""
    t = p.F[:, :3]; n = np.cross(p.V[t[:, 1]]-p.V[t[:, 0]], p.V[t[:, 2]]-p.V[t[:, 0]]); c = p.V[t].mean(1); return flip(p) if (n*d(c)).sum() < 0 else p
def flip(p):
    q = p.F[:, 3:] >= 0; p.F = np.where(q, p.F[:, [3, 2, 1, 0]], p.F[:, [2, 1, 0, 3]])
    if p.st is not None: p.st = np.where(q[..., None], p.st[:, [3, 2, 1, 0]], p.st[:, [2, 1, 0, 3]])
    return p
def place(p, M, o):
    """Sets a part by a frame that may also mirror."""
    p.V = p.V@np.asarray(M, float).T+np.asarray(o, float); return flip(p) if np.linalg.det(M) < 0 else p
def chamfer(pts, c):
    """Cuts the corners of an outline: c metres, one number or one per corner."""
    P = np.asarray(pts, float); n = len(P); c = np.broadcast_to(c, (n,)); o = []
    for i in range(n):
        if c[i] <= 0: o.append(P[i]); continue
        for j in (i-1, i+1): d = P[j % n]-P[i]; l = np.linalg.norm(d); o.append(P[i]+d/l*min(c[i], l*.45))
    return np.array(o)
def onion(name, mat, S, pts, prof, seg=.05, fill=2, crown=0., **k):
    """A plate of any (roughly star-shaped) outline on the board S(x, y, off): prof lists (inset, height, wear) from its foot inward; the middle is filled unless fill is 0."""
    prof = calm(prof); P = np.asarray(pts, float); n = len(P); A = (P[:, 0]*np.roll(P[:, 1], -1)-np.roll(P[:, 0], -1)*P[:, 1]).sum(); P = P if A > 0 else P[::-1]; E = np.roll(P, -1, 0)-P; l = np.linalg.norm(E, axis=1); T = E/l[:, None]; N = np.stack([-T[:, 1], T[:, 0]], 1); Q, M = [], []
    for i in range(n):
        a = N[i-1]+N[i]; a = a/max(np.linalg.norm(a), 1e-6); Q.append(P[i]); M.append(a/max(a@N[i], .35)); c = int(np.ceil(l[i]/seg))
        for j in range(1, c): Q.append(P[i]+E[i]*j/c); M.append(N[i])
    Q, M = np.array(Q), np.array(M); m = len(Q); V, U, W, H = [], [], [], []; un = 0; last = prof[0]
    for d, h, e in prof: un += math.hypot(d-last[0], h-last[1]) if V else 0; last = (d, h); V.append(Q+M*d); U.append(Q+M*(un-abs(prof[1][1]-prof[0][1]) if 1 else d)); W.append(np.full(m, float(e))); H.append(np.full(m, float(h)))
    if fill:
        c = V[-1].mean(0); b, u, h = V[-1], U[-1], H[-1][0]
        for j in range(1, fill): t = 1-j/fill; V.append(c+(b-c)*t); U.append(c+(u-c)*t); W.append(np.zeros(m)); H.append(np.full(m, h+crown*(1-t*t)))
    r = len(V); i, j = np.meshgrid(np.arange(r-1), np.arange(m), indexing='ij'); i, j = i.ravel(), j.ravel(); q = (j+1) % m; F = np.stack([i*m+j, i*m+q, (i+1)*m+q, (i+1)*m+j], 1); V, U, W, H = np.concatenate(V), np.concatenate(U), np.concatenate(W), np.concatenate(H)
    if fill: z = len(V); V = np.r_[V, c[None]]; U = np.r_[U, c[None]]; W = np.r_[W, 0]; H = np.r_[H, h+crown]; j = np.arange(m); b = (r-1)*m; F = np.r_[F, np.stack([b+j, b+(j+1) % m, 0*j+z, 0*j-1], 1)]
    lo = U.min(0); size = U.max(0)-lo; p = Part(name, mat, S(V[:, 0], V[:, 1], H), F, ((U-lo)/size)[np.maximum(F, 0)], tuple(size), crease=k.pop('crease', 34.), edge=W, lx=V[:, 0], ly=V[:, 1], **k); t = F[:, :3]; c = V[t].mean(1); g = S(c[:, 0], c[:, 1], H[t].mean(1)+.01)-S(c[:, 0], c[:, 1], H[t].mean(1)); return outward(p, lambda _: g)
def panel(name, mat, S, pts, th=.016, bev=.005, rim=0., sink=.005, **k):
    """A chamfered plate; rim > 0 leaves a raised border that wide round a sunken middle."""
    return onion(name, mat, S, pts, [(0, -.008, 0), (0, th-bev, 1), (bev, th, 1)]+([(rim, th, 1), (rim+sink*.8, th-sink, 0)] if rim else []), **k)
def frame_of(name, mat, S, pts, w=.02, th=.02, bev=.004, **k): """A raised border alone."""; return onion(name, mat, S, pts, [(0, -.008, 0), (0, th-bev, 1), (bev, th, 1), (w-bev, th, 1), (w, th-bev, 1), (w, 0, 0)], fill=0, **k)
def flat(o, F): """A plain drawing board: F's columns are right, up, out."""; o, F = np.asarray(o, float), np.asarray(F, float); return lambda x, y, off: o+np.stack(np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), np.asarray(off, float)), -1)@F.T
def turned(name, mat, prof, n=24, M=np.eye(3), o=(0, 0, 0), crease=35., **k):
    """Lathe work about local z: prof lists (radius, height[, wear]) from back to front along the outside, then inward."""
    Q = np.array(calm(prof), float); a = np.arange(n)*2*np.pi/n; P = np.stack([np.stack([r*np.cos(a), r*np.sin(a), 0*a+z], 1) for r, z, _ in Q]); d = np.r_[0, np.cumsum(np.hypot(np.diff(Q[:, 0]), np.diff(Q[:, 1])))]; p = grid(name, mat, P, True, crease=crease, t=d/d[-1], **k); p.size = (2*np.pi*Q[:, 0].max()*.9, d[-1]); p.X.update(edge=np.repeat(Q[:, 2], n), lx=P[..., 0].ravel(), ly=P[..., 1].ravel(), lz=P[..., 2].ravel(), run=np.repeat(d/d[-1], n))
    t = p.F[:, :3]; c = np.cross(p.V[t[:, 1]]-p.V[t[:, 0]], p.V[t[:, 2]]-p.V[t[:, 0]]); m = p.V[t].mean(1); r = np.hypot(m[:, 0], m[:, 1]); g = r > r.max()*.93; s = (c[g, :2]*m[g, :2]).sum(); s = s if abs(s) > 1e-12 else c[:, 2].sum(); return place(flip(p) if s < 0 else p, M, o)
def sweep(name, mat, P, N, prof, closed=False, scale=None, crease=35., **k):
    """A bar with outline prof [(across, out[, wear])] drawn along P; N points out of whatever it lies on."""
    P = np.asarray(P, float); m = len(P); D = unit(np.roll(P, -1, 0)-np.roll(P, 1, 0)) if closed else unit(np.gradient(P, axis=0)); N = np.broadcast_to(np.asarray(N, float), P.shape); B = unit(np.cross(D, N)); N = unit(np.cross(B, D)); Q = np.array(calm(prof), float); s = np.ones(m) if scale is None else np.broadcast_to(scale, (m,)); G = P[:, None]+(B[:, None]*Q[None, :, :1]+N[:, None]*Q[None, :, 1:2])*s[:, None, None]; G = np.concatenate([G, G[:1]]) if closed else G; p = grid(name, mat, G, True, crease=crease, **k); p.X['edge'] = np.tile(Q[:, 2], len(G)); p.X['along'] = np.repeat(np.linspace(0, 1, len(G)), len(Q)); n = len(Q); g = Q[:, :2].mean(0); ax = P+B*g[0]+N*g[1]; ax = np.concatenate([ax, ax[:1]]) if closed else ax
    i = np.repeat(np.arange(len(G)-1), n); p = outward(p, lambda c: c-(ax[i]+ax[i+1])/2)
    if not closed:
        f = [[a, a+1, a+2, -1] for a in range(0)]; up = p.F.copy()
        for b, r in ((0, 1), ((m-1)*n, -1)): c = [[b, b+j+1, b+j+2, -1] if r > 0 else [b, b+j+2, b+j+1, -1] for j in range(n-2)]; f += c
        f = np.array(f); t = np.cross(p.V[f[:, 1]]-p.V[f[:, 0]], p.V[f[:, 2]]-p.V[f[:, 0]]); d = np.where(np.arange(len(f))[:, None] < n-2, -D[:1], D[-1:]); bad = (t*d).sum(1) < 0; f[bad] = f[bad][:, [0, 2, 1, 3]]; p.F = np.r_[up, f]; u = np.tile(np.array([j/n for j in range(n)]), m); v = np.repeat(np.linspace(0, 1, m), n); p.st = np.r_[p.st, np.stack([u[np.maximum(f, 0)], v[np.maximum(f, 0)]], -1)]
    return p
def bar(w, h, b=.005, foot=0.): return [(-w/2, -foot, 0), (-w/2, h-b, 1), (-w/2+b, h, 1), (w/2-b, h, 1), (w/2, h-b, 1), (w/2, -foot, 0)]
def hose(name, mat, pts, r, n=24, sides=8, ribs=0, **k):
    """A round pipe through pts; ribs raise that many rings along it."""
    P = spline(pts, n); D = unit(np.gradient(P, axis=0)); N = [unit(np.cross(D[0], [.31, .62, .72]))]
    for d in D[1:]: N.append(unit(N[-1]-d*(N[-1]@d)))
    a = np.arange(sides)*2*np.pi/sides; return sweep(name, mat, P, np.array(N), [(r*np.cos(x), r*np.sin(x)) for x in a], scale=1+.16*np.cos(np.linspace(0, ribs*2*np.pi, n)) if ribs else None, crease=60., **k)
def prism(name, mat, pts, S, z0, z1, bevel=.003, **k):
    """An outline of any shape (hollow sides too) given depth between heights z0 and z1 of board S."""
    P = np.asarray(pts, float); n = len(P); bm = bmesh.new(); v = [bm.verts.new(q) for z in (z1, z0) for q in S(P[:, 0], P[:, 1], np.full(n, float(z)))]; bm.faces.new(v[:n]); bm.faces.new(v[n:][::-1]); [bm.faces.new((v[i], v[i+n], v[(i+1) % n+n], v[(i+1) % n])) for i in range(n)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return ridges(from_bm(name, mat, bm, bevel, **k))
def bolt(name, mat, p, n, r=.016, h=None, sides=8, **k): h = h or r*.7; return turned(name, mat, [(r*1.06, -.004, 0), (r, h*.55, 1), (r*.66, h, 1), (.0005, h, 0)], sides, frame(n), p, **k)
class Dome:
    """An egg about C with half-sizes r, cut on the inner side by the plane x = C.x + cut (cut < 0): the shape of a pauldron. th runs round from +x (outward), ph up from the brim."""
    def __init__(s, C, r, cut, low=-.25, q=2.3): s.C, s.r, s.cut, s.q, s.low = np.asarray(C, float), np.asarray(r, float), cut, q, low
    def at(s, th, ph, off=0.):
        th, ph, off = np.broadcast_arrays(np.asarray(th, float), np.asarray(ph, float), np.asarray(off, float)); f = lambda x: np.sign(x)*np.abs(x)**(2/s.q); g = lambda a, b: np.stack([f(np.cos(b))*np.cos(a)*s.r[0], f(np.sin(b))*s.r[1], f(np.cos(b))*np.sin(a)*s.r[2]], -1); e = 1e-3; n = unit(np.cross(g(th, ph+e)-g(th, ph-e), g(th+e, ph)-g(th-e, ph))); return s.C+g(th, ph)+n*off[..., None]
    def end(s, ph): r = np.abs(np.cos(ph))**(2/s.q)*s.r[0]; return np.where(r <= -s.cut+1e-6, np.pi, np.arccos(np.clip(s.cut/np.maximum(r, 1e-6), -1, 1)))
    def sheet(s, name, mat, nu=36, nv=12, top=.97, **k):
        ph = np.linspace(s.low, np.pi/2*top, nv); u = np.linspace(-1, 1, nu); p = grid(name, mat, s.at(u[None]*s.end(ph)[:, None], ph[:, None]), False, crease=60., **k); p.X.update(th=(u[None]*s.end(ph)[:, None]).ravel(), ph=np.repeat(ph, nu)); return outward(p, lambda c: c-s.C)
    def arch(s, n=36, off=0.):
        """The inner edge from the front brim over the top to the back brim, and its outward normals."""
        hi = np.arccos((-s.cut/s.r[0])**(s.q/2)); ph = s.low+(hi-s.low)*np.sin(np.linspace(0, np.pi/2, n//2)); ph = np.r_[ph, ph[-2::-1]]; e = s.end(ph); e[n//2:] *= -1; P = s.at(e, ph); return P, unit(s.at(e, ph, .01)-P)
    def brim(s, n=40): e = s.end(np.array([s.low]))[0]; t = np.linspace(-e, e, n); P = s.at(t, s.low); return P, unit(s.at(t, s.low, .01)-P)

"""MakeHuman's CC0 base body (hm08) as numpy: shape it, style the face, find its joints, take weights from the mannequin."""
import bpy, json, os
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import skel
D = os.path.join(skel.CACHE, 'mh')

class Human:
    """v: all 19158 points of the base (body, helpers, joint markers); tris: the body; lids, eyes: helper parts."""
    def __init__(s, mix, height=1.7):
        s.pack = json.load(open(f'{D}/hm08.json')); s.v = np.fromfile(f"{D}/{s.pack['positions']}", '<f4').reshape(-1, 3).astype(float)
        for k, a in {**mix, **{k: mix.get(k, 0)+a for k, a in EXTRA.items()}}.items(): s.target(k, a)
        s.tris = np.fromfile(f"{D}/{s.pack['body']['triangles']}", '<u4').reshape(-1, 3).astype(int); s.body = np.unique(s.tris)
        s.lips = np.fromfile(f"{D}/{s.pack['regions']['lips']}", 'u1')
        lo, hi = s.v[s.body, 1].min(), s.v[s.body, 1].max(); s.v[:, 1] -= lo; s.v *= height/(hi-lo)
    def target(s, k, a=1.0):
        t = s.pack['targets'][k]
        if not t['count']: return
        b = open(f"{D}/{t['file']}", 'rb').read(); n = t['count']
        if t['dense']: s.v += np.frombuffer(b, '<i2').reshape(-1, 3)*t['step']*a
        else: s.v[np.frombuffer(b[:n*4], '<u4')] += np.frombuffer(b[n*4:], '<i2').reshape(-1, 3)*t['step']*a
    def j(s, n): return s.v[s.pack['joints'][n]].mean(0)
    def joints(s):
        """Places for the 53 bones."""
        J = {}; mid = (s.j('upperleg01.L____head')+s.j('upperleg01.R____head'))/2; h = mid[1]/0.932
        J['pelvis'] = mid+np.array([0, -0.015, -0.05])*h; sh = (s.j('upperarm01.L____head')+s.j('upperarm01.R____head'))/2; nk = s.j('neck01____head'); hd = s.j('head____head')
        # the library's own spacing of the spine, stretched to this trunk
        o = skel.base_rig(); a, b = o.pos('pelvis')[1], o.pos('neck_01')[1]
        for n in ('spine_01', 'spine_02', 'spine_03', 'neck_01'):
            p = o.pos(n); t = (p[1]-a)/(b-a); J[n] = np.array([0, J['pelvis'][1]+(nk[1]-J['pelvis'][1])*t, 0]); J[n][2] = np.interp(t, [0, .3, .65, 1], [J['pelvis'][2], mid[2]-.004, s.j('spine02____head')[2]-.005, nk[2]-.008])
        J['Head'] = hd
        for S, t in (('L', '_l'), ('R', '_r')):
            J['clavicle'+t] = s.j(f'clavicle.{S}____head'); J['upperarm'+t] = s.j(f'upperarm01.{S}____head'); J['lowerarm'+t] = s.j(f'lowerarm01.{S}____head'); J['hand'+t] = s.j(f'wrist.{S}____head')
            J['thigh'+t] = s.j(f'upperleg01.{S}____head'); J['calf'+t] = s.j(f'lowerleg01.{S}____head'); J['foot'+t] = s.j(f'foot.{S}____head'); b = np.mean([s.j(f'toe{k}-1.{S}____head') for k in (1, 2, 3)], 0); b[1] = 0.015; J['ball'+t] = b
            for k, f in ((1, 'thumb'), (2, 'index'), (3, 'middle'), (4, 'ring'), (5, 'pinky')):
                for q in (1, 2, 3): J[f'{f}_0{q}{t}'] = s.j(f'finger{k}-{q}.{S}____head')
                J[f'{f}_tip{t}'] = s.j(f'finger{k}-3.{S}____tail')
        return J
    def scale_about(s, c, r, k, soft=1.0, pts=None):
        """Swell by k (per axis) about c, fading smoothly to nothing at radii r."""
        r = np.asarray(r, float)*np.ones(3); k = np.asarray(k, float)*np.ones(3); d = s.v-c; q = np.sqrt(((d/r)**2).sum(1)); f = fade(q, soft); s.v += d*(k-1)*f[:, None]
    def push(s, c, r, d, soft=1.0):
        r = np.asarray(r, float)*np.ones(3); q = np.sqrt((((s.v-c)/r)**2).sum(1)); s.v += np.asarray(d, float)*fade(q, soft)[:, None]
def fade(q, soft=1.0):
    t = np.clip((1-q)/soft, 0, 1); return t*t*(3-2*t)

def bvh(V, F): return BVHTree.FromPolygons([tuple(p) for p in V], [tuple(int(i) for i in f if i >= 0) for f in F])
def near(tree, P, far=1e9):
    """Closest points on a tree: place, face, distance."""
    q = np.zeros((len(P), 3)); f = np.zeros(len(P), int); d = np.zeros(len(P))
    for i, p in enumerate(P):
        a, _, k, e = tree.find_nearest(Vector(p), far) if far < 1e8 else tree.find_nearest(Vector(p))
        if a is None: q[i], f[i], d[i] = p, -1, far
        else: q[i], f[i], d[i] = a, k, e
    return q, f, d
def bary(P, A, B, C):
    u, v, w = B-A, C-A, P-A; a, b, c, d, e = (u*u).sum(1), (u*v).sum(1), (v*v).sum(1), (w*u).sum(1), (w*v).sum(1); k = np.maximum(a*c-b*b, 1e-20); y, z = (c*d-b*e)/k, (a*e-b*d)/k; r = np.clip(np.stack([1-y-z, y, z], 1), 0, 1); return r/r.sum(1, keepdims=True)
def transfer(P, V, F, X, tree=None, far=1e9):
    """Carry per-vertex data X from surface (V, F) to points P."""
    q, f, _ = near(tree or bvh(V, F), P, far); T = F[f]; b = bary(q, V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]); return (X[T]*b[:, :, None]).sum(1)
def neighbours(F, n):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]) if F.shape[1] == 3 else np.concatenate([F[:, [0, 1]], F[:, [1, 2]], np.where(F[:, 3:] >= 0, F[:, [2, 3]], F[:, [2, 0]]), np.where(F[:, 3:] >= 0, F[:, [3, 0]], F[:, [2, 0]])])
    e = np.unique(np.sort(e, 1), axis=0); return e[e[:, 0] != e[:, 1]]
def smooth(X, E, n=1, k=0.5, mask=None):
    """Even out per-vertex data along edges E."""
    X = np.array(X, float); deg = np.maximum(np.bincount(E.ravel(), minlength=len(X)), 1); g = (slice(None),)+(None,)*(X.ndim-1)
    for _ in range(n):
        s = np.zeros_like(X); np.add.at(s, E[:, 0], X[E[:, 1]]); np.add.at(s, E[:, 1], X[E[:, 0]]); Y = X+(s/deg[g]-X)*k; X = Y if mask is None else X+(Y-X)*(mask[g])
    return X
def normals(V, F):
    n = np.zeros_like(V); t = F[:, :3]
    def add(t): c = np.cross(V[t[:, 1]]-V[t[:, 0]], V[t[:, 2]]-V[t[:, 0]]); [np.add.at(n, t[:, k], c) for k in range(3)]
    add(t)
    if F.shape[1] == 4: q = F[F[:, 3] >= 0]; add(q[:, [0, 2, 3]])
    return n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def body_weights(h, rig, rounds=3):
    """53-bone weights for the whole base mesh from the mannequin stood in the same pose."""
    V, F, W, r = skel.mannequin(); P = skel.pose(V, W, r, rig); w = np.zeros((len(h.v), len(rig.names))); w[h.body] = transfer(h.v[h.body], P, F, W); w = smooth(w, neighbours(h.tris, len(h.v)), rounds, 0.5); return w/np.maximum(w.sum(1, keepdims=True), 1e-9), (P, F)

def style_face(h, eye=1.32, eye_up=0.003, apart=0.0015, tilt=0.10, jaw=0.86, chin=0.9, nose=0.82, lips=1.12, mouth=0.9, cheek=0.0015, skull=1.0, brow=0.002, neck=0.92):
    """Drawn proportions on a real face: larger tilted eyes, small nose, finer jaw. Every number is a share of the natural size (or metres)."""
    L = h.j('eye.L____head'); R = h.j('eye.R____head'); V = h.v; E = (L+R)/2; u = (L[0]-R[0])/2/0.031  # u: this head's scale
    eyes = np.fromfile(f"{D}/{h.pack['parts']['eyes']['vertices']}", '<u4'); rad = np.ptp(V[eyes][V[eyes, 0] > 0], 0).max()/2; front = L[2]+rad
    top = V[h.body, 1].max(); ch = E[1]-.105*u  # about the chin
    # jaw and chin narrow below the cheekbones
    y = V[:, 1]; inhead = (y > ch-.06*u)*(np.abs(V[:, 0]) < .11*u); t = np.clip((E[1]-.022*u-y)/(.075*u), 0, 1); t = t*t*(3-2*t); nb = np.clip((y-(ch-.055*u))/(.04*u), 0, 1); k = 1+(jaw-1)*t*nb*np.clip((V[:, 2]-(L[2]-.13*u))/(.06*u), 0, 1); V[:, 0] = np.where(inhead, V[:, 0]*k, V[:, 0])
    h.scale_about(np.array([0, ch+.004*u, front-.008]), (.04*u, .035*u, .06*u), (chin, 1.0, 1.0)); h.push(np.array([0, ch, front]), (.035*u, .03*u, .05*u), (0, .002*u*(1-chin)*20, .001))
    # nose
    N = np.array([0, E[1]-.044*u, front+.014*u]); h.scale_about(N, (.030*u, .036*u, .045*u), (nose*.92, nose, nose)); h.push(N, (.016*u, .016*u, .03*u), (0, .0025*u, -.001)); h.push(np.array([0, E[1]-.012*u, front+.004*u]), (.016*u, .03*u, .03*u), (0, 0, -.0012*u))
    # mouth
    lp = V[(h.lips > 0)]; M = lp.mean(0) if len(lp) else np.array([0, E[1]-.068*u, front]); h.scale_about(M, (.045*u, .026*u, .05*u), (mouth, lips, 1.0)); h.push(M, (.022*u, .018*u, .03*u), (0, .001, .0018*max(0, lips-1)*10))
    for c, s in ((L, 1), (R, -1)):
        h.push(c+np.array([s*.022*u, -.03*u, .0]), (.03*u, .025*u, .05*u), (s*cheek, cheek*.5, cheek)); h.push(c+np.array([0, .022*u, rad]), (.034*u, .016*u, .04*u), (0, brow, -.0012*u))
        # the eye with its lids: swell in the picture plane, then lean the outer corner up
        d = V-c; q = np.sqrt((d[:, 0]/(.036*u))**2+(d[:, 1]/(.034*u))**2+(d[:, 2]/(.05*u))**2); f = fade(q, .72)[:, None]*(d[:, 2:3] > -rad*1.4); e = d.copy(); e[:, 0] *= eye*.98; e[:, 1] *= eye*1.06; e[:, 2] *= 1+(eye-1)*.35; a = s*tilt; x, yy = e[:, 0].copy(), e[:, 1].copy(); e[:, 0] = x*np.cos(a)-yy*np.sin(a); e[:, 1] = x*np.sin(a)+yy*np.cos(a); e += np.array([s*apart, eye_up, 0]); V += (e-d)*f
    if neck != 1: n0 = h.j('neck01____head'); n1 = ch-.01*u; f = fade(np.abs((y-(n0[1]+.03))/(.075*u)), .8)*(np.abs(V[:, 0]) < .09*u); ax = np.interp(y, [n0[1], n1], [n0[2], n0[2]+.01]); V[:, 0] += V[:, 0]*(neck-1)*f; V[:, 2] += (V[:, 2]-ax)*(neck-1)*f
    if skull != 1: c = h.j('head____head'); f = np.clip((y-(ch-.03*u))/(.05*u), 0, 1)[:, None]*(np.abs(V[:, :1]) < .13*u); V += (V-c)*(skull-1)*f
def eye_parts(h):
    """The two eyeballs: points and triangles."""
    p = h.pack['parts']['eyes']; i = np.fromfile(f"{D}/{p['vertices']}", '<u4').astype(int); t = np.fromfile(f"{D}/{p['triangles']}", '<u4').astype(int).reshape(-1, 3); return h.v[i], (t if t.max() < len(i) else np.searchsorted(i, t))
def lid_curves(h, side=1, n=40):
    """The eye's opening seen from the front: n points along the upper and the lower lid edge, inner corner to outer, on the lid surface."""
    V, T = eye_parts(h); m = (V[T][:, :, 0].mean(1)*side) > 0; te, tb = bvh(V, T[m]), bvh(h.v, h.tris); P = V[np.unique(T[m])]; lo, hi = P.min(0), P.max(0); z = hi[2]+.06; up, dn = [], []
    def seen(x, y):
        o = Vector((x, y, z)); d = Vector((0, 0, -1)); a = te.ray_cast(o, d); b = tb.ray_cast(o, d); return a[0] is not None and (b[0] is None or a[3] < b[3])
    for x in np.linspace(lo[0], hi[0], 240):
        ys = [y for y in np.linspace(lo[1], hi[1], 90) if seen(x, y)]
        if len(ys) > 1: up.append((x, ys[-1])); dn.append((x, ys[0]))
    o = []
    for c in (up, dn):
        c = np.array(c); c = c if side > 0 else c[::-1]; x = np.linspace(c[0, 0], c[-1, 0], n); yy = np.interp(x if side > 0 else -x, c[:, 0] if side > 0 else -c[:, 0], np.convolve(np.pad(c[:, 1], 7, 'edge'), np.ones(15)/15, 'valid')); zz = []
        for a, b in zip(x, yy): q, *_ = tb.find_nearest(Vector((a, b, hi[2]-.004))); zz.append(q.z)
        zz = np.convolve(np.pad(zz, 3, 'edge'), np.ones(7)/7, 'valid'); o.append(np.stack([x, yy, zz], 1))
    return o
def stretch_legs(h, k, hip=None):
    """Longer legs: the floor sinks, the trunk stays. Returns how far the soles went down."""
    c = h.j('upperleg01.L____head')[1]+.01 if hip is None else hip; y = h.v[:, 1]; t = np.clip((c-y)/.06, 0, 1); h.v[:, 1] = np.where(y < c, c-(c-y)*(1+(k-1)*(t*t*(3-2*t))), y); return -h.v[h.body, 1].min()
def scale_hands(h, k, side='L'):
    """Bigger hands for heavy gloves; the joints go with them."""
    w = h.j(f'wrist.{side}____head'); d = h.j(f'finger3-1.{side}____head')-w; l = np.linalg.norm(d); d /= l; s = 1 if side == 'L' else -1; q = (h.v-w)@d; n = np.linalg.norm(h.v-w, axis=1); f = np.clip((q+.01)/.04, 0, 1)*(n < .3)*(h.v[:, 0]*s > .2); h.v += (h.v-w)*((k-1)*f)[:, None]
EXTRA = {}  # shape targets added to whatever a figure asks for, while its expressions are being taken
def outside(V, F, rays=24):
    """Which faces a viewer could ever see: false for the mouth's inside, nostrils and sockets."""
    t = bvh(V, F); n = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); c = V[F].mean(1); i = np.arange(rays)+.5; z = 1-2*i/rays; a = i*2.399963; D = np.stack([np.sqrt(1-z*z)*np.cos(a), np.sqrt(1-z*z)*np.sin(a), z], 1); o = np.zeros(len(F), bool)
    for k in range(len(F)):
        for d in D[D@n[k] > .1]:
            if t.ray_cast(Vector(c[k]+n[k]*1e-4), Vector(d))[0] is None: o[k] = True; break
    return o

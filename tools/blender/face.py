"""Living faces: expressions taken from the base body's own shape targets, a mouth that opens, teeth, and lips drawn where they really meet."""
import numpy as np
from mathutils import Vector
import body
from body import bvh, near, bary, fade
from lib import V3, mix, step, rgb, grid
from paint import over, shade, line
LR = lambda n, a: {f'expression/Left{n}': a, f'expression/Right{n}': a}
ML = lambda n, a: {f'expression/MouthLeft{n}': a, f'expression/MouthRight{n}': a}
# What a face can do: each is the whole figure shaped again with these on top. The game mixes them (src/heroes/face.ts).
FACES = {
    'brow_up': {**LR('OuterBrowUp', .9), **LR('InnerBrowUp', .9)},
    'brow_in': {**LR('InnerBrowUp', 1.3), **LR('BrowDown', .25)},
    'brow_down': {**LR('BrowDown', 1.25), 'expression/NoseWrinkler': .45, **LR('OuterBrowUp', .35)},
    'smile': {**ML('PullUp', .85), **ML('PullSide', .35), **LR('CheekUp', .6), **LR('LowerLidUp', .35)},
    'smirk': {'expression/MouthLeftPullUp': .95, 'expression/MouthLeftPullSide': .45, 'expression/LeftCheekUp': .5, 'expression/LeftLowerLidUp': .3},
    'grit': {**ML('PullSide', .75), **ML('PullDown', .35), 'expression/UpperLipUp': .75, 'expression/lowerLipDown': .9, 'expression/NoseWrinkler': .3, 'expression/NasolabialDeepener': .5},
    'open': {'expression/JawDrop': .62, 'expression/UpperLipUp': .12},
}
def express(h, figure):
    """h.face: how far every point of the base mesh goes for each expression."""
    h.face = {}; top = h.v[h.body, 1].max()
    for n, x in FACES.items():
        body.EXTRA.clear(); body.EXTRA.update(x); q = figure(); body.EXTRA.clear(); d = q.v-h.v; d -= np.median(d[h.body][h.v[h.body, 1] > top-.05], 0); d *= (fade((top-h.v[:, 1])/.34, .25)*(np.abs(h.v[:, 0]) < .12))[:, None]; d[np.linalg.norm(d, axis=1) < 2e-5] = 0; h.face[n] = d
def seen(h, F):
    """Faces that show, with the mouth shut or open. Notes in h.inn which points lie inside."""
    a = body.outside(h.v, F); lp = h.v[h.lips > 0]; lo, hi = lp.min(0)-[.006, .03, .035], lp.max(0)+[.006, .012, .002]; c = h.v[F].mean(1); b = ((c > lo)&(c < hi)).all(1)&~a; h.inn = np.zeros(len(h.v)); tr = bvh(h.v, h.tris)
    for i in np.unique(F[b]):
        x, y, z = h.v[i]; q = tr.ray_cast(Vector((x, y, 1)), Vector((0, 0, -1)))[0]; h.inn[i] = float(q is not None and q[2]-z > .0035)
    return a|b
def mouth(h, n=33):
    """The closed mouth from the front: x, the line where the lips meet, and the lips' upper and lower edge. Call express first."""
    if hasattr(h, 'mouth_'): return h.mouth_
    lp = h.v[h.lips > 0]; tr = bvh(h.v, h.tris); dy = h.face['open'][:, 1]; X = np.linspace(lp[:, 0].min()+.0008, lp[:, 0].max()-.0008, n); R = []
    for x in X:
        ys = np.linspace(lp[:, 1].max()+.006, lp[:, 1].min()-.006, 130); D, L = [], []
        for y in ys:
            q, _, f, _ = tr.ray_cast(Vector((x, y, 1)), Vector((0, 0, -1))); T = h.tris[f]; b = bary(np.array([q]), *(h.v[T[k]][None] for k in range(3)))[0]; D.append(dy[T]@b); L.append(h.lips[T]@b > .5)
        D, L = np.array(D), np.array(L); k = np.argmax(np.diff(-D)); on = ys[L] if L.any() else ys[k:k+1]; R.append((ys[k], on.max(), on.min()))
    R = np.array(R); R = np.stack([np.convolve(np.pad(c, 3, 'edge'), np.ones(7)/7, 'valid') for c in R.T], 1); h.mouth_ = (X, *R.T); return h.mouth_
def draw_lips(c, h, x, y, front, tint, line_, glint, strength=.6, upper=1.1, thick=.00085):
    """Lips on a face: a soft tint inside their edges, darker above, a tapering line where they meet, a glint below."""
    X, s, a, b = mouth(h); t = (x-X[0])/(X[-1]-X[0]); u = np.abs(t*2-1); sm, top, bot = (np.interp(x, X, q) for q in (s, a, b)); w = np.sqrt(np.clip(1-u*u, 0, 1)); top = sm+(top-sm)*np.clip(w*1.15, 0, 1); bot = sm+(bot-sm)*np.clip(w*1.15, 0, 1); m = front*(u < 1)*step(.0012, -.0008, y-top)*step(-.0012, .0008, y-bot); up = y > sm
    c = over(c, np.where(up[:, None], rgb(tint)*(2-upper)*.9, rgb(tint)), m*strength); c = over(c, rgb(line_), line(y-sm, thick*(.45+.75*w), .6)*step(1.06, .94, u)*front*.9); mid = (X[0]+X[-1])/2
    c = over(c, shade(c, np.full(len(x), .72)), front*np.exp(-((x-mid)/(.30*(X[-1]-X[0])))**2-((y-bot+.0042)/.0026)**2)*.55); return over(c, rgb(glint), m*~up*np.exp(-((x-mid-.002)/.008)**2-((y-mix(sm, bot, .45))/.0019)**2)*.55)
def teeth(h):
    """Two rows behind the lips, seen only when they part. The lower goes with the jaw."""
    X, s, _, _ = mouth(h); lp = h.v[h.lips > 0]; f = lp[:, 2].max(); mid = (X[0]+X[-1])/2; w = (X[-1]-X[0])*.40; y0 = np.interp(mid, X, s); a = np.linspace(-1, 1, 17); o = []; ch = np.argmin(np.linalg.norm(h.v-V3(mid, y0-.022, f-.004), axis=1))
    for n, (lo, hi), jaw in (('up', (-.0016, .0085), 0), ('dn', (-.0100, -.0012), 1)):
        G = np.stack([np.stack([mid+a*w, y0+q+.0010*a*a*(1 if jaw else -1), f-.0115-.0014*jaw-.020*a*a], 1) for q in (hi, (hi+lo)/2, lo)])
        p = grid('teeth', 'skin', G, paint=lambda t: shade(np.broadcast_to(rgb('#efe6da'), t.P.shape), (.55+.5*step(0, .5, np.minimum(t.st[:, 0], 1-t.st[:, 0])*2))*(1-.35*line(((t.st[:, 0]*8+.5) % 1-.5)*.01, .0009, .6))), ink=0, dens=.8)
        if p.N()[:, 2].mean() < 0: p.F = np.where(p.F[:, 3:] >= 0, p.F[:, ::-1], p.F[:, [2, 1, 0, 3]]); p.st = p.st[:, ::-1]
        p.morph = {k: np.broadcast_to(h.face[k][ch]*jaw*(.8 if k != 'grit' else .35), p.V.shape).copy() for k in h.face}; o.append(p)
    return o
def face_parts(h, parts):
    """Gives every piece of the head its share of the expressions."""
    from mathutils.kdtree import KDTree
    K = list(h.face); D = np.concatenate([h.face[k] for k in K], 1); live = np.abs(D).max(1) > 0; box = h.v[live]; lo, hi = box.min(0)-.02, box.max(0)+.035; kd = KDTree(len(h.body)); [kd.insert(tuple(h.v[i]), int(i)) for i in h.body]; kd.balance(); skin = h.tris[(h.v[h.tris][:, :, 1] > lo[1]-.05).all(1)]; tr = bvh(h.v, skin)
    for p in parts:
        m = ((p.V > lo)&(p.V < hi)).all(1)
        if not m.any() or p.name in ('eye', 'teeth') or not (p.mat == 'skin' or p.name.startswith(('brow', 'beard'))): continue
        X = np.zeros((len(p.V), D.shape[1])); i = np.nonzero(m)[0]
        if p.name == 'face':
            for j in i: _, q, e = kd.find(tuple(p.V[j])); X[j] = D[q]*(e < 1e-4); p.X.setdefault('inn', np.zeros(len(p.V)))[j] = h.inn[q]*(e < 1e-4)
        else: q, f, d = near(tr, p.V[i]); T = skin[np.maximum(f, 0)]; b = bary(q, h.v[T[:, 0]], h.v[T[:, 1]], h.v[T[:, 2]]); X[i] = (D[T]*b[:, :, None]).sum(1)*np.clip((.05-d)/.02, 0, 1)[:, None]
        if np.abs(X).max() > 1e-4: p.morph = {k: X[:, n*3:n*3+3] for n, k in enumerate(K)}
def finish(h, parts, rig):
    """Once all pieces of a figure lie ready: teeth, then expressions for everything on the face."""
    for p in teeth(h): p.W = np.zeros((len(p.V), len(rig.names))); p.W[:, rig.i('Head')] = 1; parts.append(p)
    for p in parts:
        if p.name == 'face':  # light runs over a face as over a smooth egg: hollows are for the brush
            N = body.smooth(p.N(), body.neighbours(p.F, len(p.V)), 22, .6); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); o = getattr(p, 'soft', None); N = N if o is None else N*(1-o[1])[:, None]+np.asarray(o[0])*o[1][:, None]; p.soft = (N, np.full(len(p.V), .9)); e = h.j('eye.L____head'); p.ink = p.ink*(1-np.exp(-((np.abs(p.V[:, 0])-e[0])/.036)**4-((p.V[:, 1]-e[1]-.004)/.030)**4))  # lids are drawn by brush; an outline there only tangles
    face_parts(h, parts); parts += [g for p in parts if p.name == 'face' for g in [gums(p)] if g is not None]
def gums(p):
    """Takes the mouth's inside out of the head's own piece: on the head's unwrapping it would lie over the cheeks."""
    n = p.X.pop('inn', None)
    if n is None: return None
    inside = ((n > .5)[np.maximum(p.F, 0)]&(p.F >= 0)).any(1); g = p.copy(); g.name = 'gums'
    for q, f in ((p, ~inside), (g, inside)):
        u = np.unique(q.F[f][q.F[f] >= 0]); k = np.full(len(q.V), -1); k[u] = np.arange(len(u)); F = q.F[f]; q.F = np.where(F >= 0, k[np.maximum(F, 0)], -1); q.st = q.st[f]; q.V, q.ink = q.V[u], q.ink[u]; q.W = q.W[u]; q.soft = tuple(a[u] for a in q.soft) if getattr(q, 'soft', None) is not None else None; q.X = {a: b[u] for a, b in q.X.items()}; q.morph = {a: b[u] for a, b in q.morph.items()} if getattr(q, 'morph', None) else None
        if q.morph is None: del q.morph
    g.ink[:] = 0; g.st = np.clip((g.st-g.st.min((0, 1)))/np.ptp(g.st, (0, 1)), 0, 1); g.size = (.02, .02); g.dens = .6; g.X = {}; g.paint = lambda t: shade(np.broadcast_to(rgb('#4a161c'), t.P.shape), np.full(len(t.P), .8)); return g if inside.any() else None
def dark(c, t): """Colours the mouth's inside."""; return over(c, rgb('#3c1016'), step(.3, .8, t.x['inn'])) if 'inn' in t.x else c

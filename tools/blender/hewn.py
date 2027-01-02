"""Hewn stone: big angular slabs with struck edges, carved bands inlaid with gold, moss, turf, small firs and crystals. Golem, titan and props are made of it.
Every slab is a `Block`: a convex body known by its planes, so the painter can measure the way to the nearest edge exactly and carve on any face.
The picture's alpha says what a place is made of: 1 stone or leaf, .66 gold, .33 light. A second picture holds the small relief (image-space normals)."""
import os, sys, math, subprocess, tempfile, json
import numpy as np, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import lib, glb
from lib import Part, unit, mix, step, rgb, V3, frame
from paint import weld, pack as shelf, raster, spread, occlusion, shade, over, line
from skel import axis_rot, Rig
GOLD, LIGHT = .66, .33

# ---- quick noise ---------------------------------------------------------------------------------------------------
_L = np.random.default_rng(5).random((32, 32, 32), np.float32)
def nz(P, f=1., seed=0):
    Q = np.asarray(P, np.float32)*np.float32(f)+np.float32(200+seed*7.313); I = np.floor(Q).astype(np.int32); t = Q-I; t = t*t*(3-2*t); I &= 31; J = (I+1) & 31; a = 1-t; x, y, z = (I[..., k] for k in range(3)); X, Y, Z = (J[..., k] for k in range(3))
    return ((_L[x, y, z]*a[..., 2]+_L[x, y, Z]*t[..., 2])*a[..., 1]+(_L[x, Y, z]*a[..., 2]+_L[x, Y, Z]*t[..., 2])*t[..., 1])*a[..., 0]+((_L[X, y, z]*a[..., 2]+_L[X, y, Z]*t[..., 2])*a[..., 1]+(_L[X, Y, z]*a[..., 2]+_L[X, Y, Z]*t[..., 2])*t[..., 1])*t[..., 0]
def fb(P, f=1., n=4, seed=0): return sum(nz(P, f*2.03**k, seed+k)*.5**k for k in range(n))/sum(.5**k for k in range(n))
def cell(P, f=1., seed=0):
    """Worley cells over the nearest eight: way to the heart, way to the wall, chance of the cell."""
    Q = np.asarray(P, np.float32)*np.float32(f)+np.float32(200+seed*3.17); I = np.floor(Q-.5).astype(np.int32); a = np.full(Q.shape[:-1], 9., np.float32); b = a.copy(); c = np.zeros_like(a)
    for k in range(8):
        J = I+np.array([k & 1, k >> 1 & 1, k >> 2], np.int32); M = J & 31; x, y, z = M[..., 0], M[..., 1], M[..., 2]; h = np.stack([_L[x, y, z], _L[y, z, x], _L[z, x, y]], -1); d = np.sqrt((((J+.5+(h-.5)*.8)-Q)**2).sum(-1)); n = d < a; b = np.where(n, a, np.minimum(b, d)); c = np.where(n, _L[(x+7) & 31, y, z], c); a = np.where(n, d, a)
    return a, b-a, c

# ---- signs -----------------------------------------------------------------------------------------------------------
KEY = [[(0, 0), (6, 0)], [(0, 0), (0, 4), (4.5, 4), (4.5, 1.5), (1.6, 1.5), (1.6, 2.75), (3, 2.75)]]  # one meander, six wide, four high
SIGNS = {
    'spiral': [[(-1, -1), (-1, 1), (1, 1), (1, -.6), (-.5, -.6), (-.5, .5), (.45, .5), (.45, -.1), (0, -.1)]],
    'twin': [[(-1, -1), (-1, 1), (-.1, 1), (-.1, -.35), (-.55, -.35), (-.55, .45)], [(1, 1), (1, -1), (.3, -1), (.3, .5), (.65, .5), (.65, -.45)]],
    'gate': [[(-1, -1), (-1, 1), (1, 1), (1, -1)], [(-.45, -1), (-.45, .45), (.45, .45), (.45, -1)], [(0, -1), (0, -.1)]],
    'eye': [[(-1, 0), (0, .95), (1, 0), (0, -.95), (-1, 0)], [(-.42, 0), (0, .42), (.42, 0), (0, -.42), (-.42, 0)]],
    'bolt': [[(.55, 1), (-.5, .1), (.4, .1), (-.55, -1)], [(.95, .7), (.3, .15)], [(-.95, -.7), (-.3, -.05)]],
    'wave': [[(-1, -.7), (-1, .15), (-.55, .75), (.1, .75), (.1, .1), (-.4, .1)], [(1, .7), (1, -.15), (.55, -.75), (-.1, -.75), (-.1, -.25), (.45, -.25)]],
    'wind': [[(-1, .6), (.45, .6), (.9, .95)], [(-1, 0), (.95, 0), (.95, .45), (.5, .45)], [(-.5, -.6), (.6, -.6), (.6, -1), (.1, -1)]],
    'mount': [[(-1, -.8), (-.25, .9), (.2, 0), (.5, .45), (1, -.8), (-1, -.8)], [(-.35, -.35), (.35, -.35)]],
    'star': [[(0, 1), (0, -1)], [(-1, 0), (1, 0)], [(-.55, .55), (.55, -.55)], [(-.55, -.55), (.55, .55)]],
    'diamond': [[(0, 1), (.55, 0), (0, -1), (-.55, 0), (0, 1)], [(0, .45), (.22, 0), (0, -.45), (-.22, 0), (0, .45)]],
}
def strokes(L, u, v):
    """Way to the nearest of some bent lines, square at the corners."""
    d = np.full(u.shape, 9., np.float32)
    for l in L:
        for (ax, ay), (bx, by) in zip(l, l[1:]):
            dx, dy = bx-ax, by-ay; q = math.hypot(dx, dy); x = ((u-ax)*dx+(v-ay)*dy)/q; y = ((v-ay)*dx-(u-ax)*dy)/q; d = np.minimum(d, np.maximum(np.abs(y), np.maximum(-x, x-q)))
    return d
def meander(u, v): return np.minimum(strokes(KEY, u % 6, v), strokes([[(-6, 0), (0, 0)]], u % 6, v))

# ---- slabs ----------------------------------------------------------------------------------------------------------
class Block(Part):
    """P: points whose hull is the slab, in its own space (x across, y up, z front). R, c: where it stands. `strike` corners are knocked off, `lump` metres of unevenness, `grain` the longest edge left."""
    def __init__(s, name, P, c=(0, 0, 0), R=np.eye(3), bone='root', bevel=.03, grain=.12, lump=.012, strike=3, deep=.14, chip=.5, seed=0, mat='stone', ink=1., dens=1., cuts=(), paint=None, **look):
        g = np.random.default_rng(seed+11); bm = bmesh.new(); [bm.verts.new([float(x) for x in p]) for p in P]; bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); flat = lambda: bmesh.ops.dissolve_limit(bm, angle_limit=.03, verts=bm.verts, edges=bm.edges); flat(); size = np.ptp(np.array([v.co[:] for v in bm.verts]), axis=0); m = float(size.min())
        def off(n, d): bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=Vector(n)*d, plane_no=Vector(n), clear_outer=True); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); flat()
        for n, d in cuts: n = np.asarray(n, float); l = np.linalg.norm(n); off(n/l, d/l)
        for _ in range(strike):  # knock corners off, never more than a corner
            E = sorted(bm.edges, key=lambda e: -e.calc_length()); e = E[int(g.integers(0, max(1, len(E)*2//3)))]; n = sum((np.array(f.normal) for f in e.link_faces), np.zeros(3)); n = unit(n+g.normal(size=3)*.35); q = np.array(e.verts[int(g.integers(0, 2))].co); d = float(q@n)-m*deep*g.uniform(.25, 1)
            for _ in range(14):
                D = {v: float(n@np.array(v.co))-d for v in bm.verts}; gone = [v for v in D if D[v] > 0]
                if len(gone) <= 2 and all(D[v]/(D[v]-D[k.other_vert(v)]) < .42 for v in gone for k in v.link_edges if D[k.other_vert(v)] < 0): break
                d += m*deep*.12
            else: continue
            off(n, d)
        bm.normal_update(); s.pl = np.array([[*f.normal, f.normal.dot(f.verts[0].co)] for f in bm.faces], np.float32)
        if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect='EDGES', profile=.5, clamp_overlap=True)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        for _ in range(7):
            L = [e for e in bm.edges if e.calc_length() > grain]
            if not L: break
            bmesh.ops.subdivide_edges(bm, edges=L, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        bm.verts.index_update(); V = np.array([v.co[:] for v in bm.verts]); F = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free()
        super().__init__(name, mat, V, F, None, crease=34., ink=ink, dens=dens); s.R, s.c, s.bone, s.seed, s.look, s.unit = np.asarray(R, float), np.asarray(c, float), bone, seed, look, m; s.paint = paint or s._paint
        if lump or chip:
            N = s.N(); e, i = s.edge(V); s.V = V-N*(lump*(fb(V, 2.2/max(m, .1), 3, seed)*2-1+.3)[:, None])-N*(chip*bevel*step(bevel*1.6, 0, e)*step(.5, .78, nz(V, 1.1/bevel/3, seed+3)))[:, None]
        s.V = s.V@s.R.T+s.c
    def own(s, P): return (P-s.c)@s.R
    def edge(s, p):
        """Metres along the face to its nearest edge, and which face."""
        h = s.pl[:, 3]-p@s.pl[:, :3].T; i = h.argmin(1); C = (s.pl[:, :3]@s.pl[:, :3].T)[i]; S = np.sqrt(np.maximum(1-C*C, 1e-4)); e = np.where(C > .9995, 99, (h-C*h[np.arange(len(p)), i][:, None])/S+9*step(.90, .965, C)); return e.min(1).astype(np.float32), i
    def turned(s, D, c, bone=None):
        """Lays the finished slab somewhere else: turn D about the origin, then move by c."""
        s.V = s.V@np.asarray(D).T+c; s.R = D@s.R; s.c = D@s.c+c; s.bone = bone or s.bone; return s
    def _paint(s, t): return carve(s, t, **s.look)
    def rigid(s, rig): s.W = lib.blend(rig, len(s.V), (s.bone, 1.)); return s

SLATE, PALE, MOSS, INLAY = '#62676a', '#bfb59e', '#4d6428', '#e8b64c'
def carve(b, t, base=PALE, tone=None, moss=.5, grit=1., bands=(), signs=(), glow=(), light='#c9a0ff', size=1., worn=1., up=None, gold=None):
    """Paints one slab. All lengths are in metres times `size`. bands: (axis, place, half width, 'key'|'rune'|'line' [, faces]); signs: (face, x, y, half size, name [, tilt]); glow: lit cracks as lines on a face [(face, [(x, y), ...], half width)]."""
    P = b.own(t.P).astype(np.float32); N = (t.N@b.R).astype(np.float32); k = size; e, fi = b.edge(P); Q = P/k+b.seed*1.7; S = np.asarray(t.P, np.float32)/k; ao = t.ao; n1 = fb(Q, 1.5, 4, b.seed); n2 = fb(Q, 9, 3, b.seed+4); n3 = nz(Q, 46, b.seed+2); h = (n1-.5)*.02*k
    col = np.broadcast_to(rgb(base), P.shape).astype(np.float32).copy(); col = mix(col, np.broadcast_to(rgb(tone) if tone else np.clip(rgb(base)*V3(.80, .84, .94), 0, 1), P.shape), (step(.42, .62, n1+.15*(n2-.5)))[:, None]*.75)
    # beds in the stone, chisel marks, pits
    bed = np.abs(((Q[:, 1]+.35*Q[:, 0]*.3+.22*n1)*3.1) % 1-.5); f1, f2, ci = cell(Q+(n2[:, None]-.5)*.06, 5.2, b.seed); g1, g2, cj = cell(Q, 15, b.seed+2); v = 1+(n2-.5)*.26*grit+(ci-.5)*.15*grit-.10*step(.05, .0, bed)*grit-.06*step(.08, .0, f2)*grit+(n3-.5)*.10*grit
    pit = step(.66, .78, nz(Q, 24, b.seed+8))*step(.45, .65, n1+.1); v -= .20*pit*grit; h += (-.030*f1*f1-.012*step(.10, 0, f2)-.006*pit-.006*step(.05, 0, bed)+.004*(n3-.5)-.005*g1)*grit*k
    # long cracks
    w = Q+np.stack([nz(Q, 1.9, 31), nz(Q, 1.9, 32), nz(Q, 1.9, 33)], -1)*.5+np.stack([nz(Q, 9, 34), nz(Q, 9, 35), nz(Q, 9, 36)], -1)*.07; c1, c2, _ = cell(w, .85, b.seed+6); on = step(.52, .68, fb(Q, 1.1, 2, b.seed+12)); cr = step(.030, .006, c2)*on; lip = step(.075, .03, c2)*on*(1-cr); h -= .03*cr*k
    v = v*mix(.50, 1.07, ao)*(1+.10*t.N[:, 1]); col = shade(col, v); ink = rgb('#15171f'); col = over(col, ink, cr*.88); col = over(col, np.clip(col*1.3+.05, 0, 1), lip*.55); a = np.ones(len(P), np.float32)
    # worn edges: bright, ragged
    r = (.022+.05*step(.45, .75, n2))*k*worn; edge = step(r, r*.25, e); col = over(col, np.clip(rgb(base)*1.28+.09, 0, 1), edge*.8*step(.25, .5, n2+.18)); h -= .018*k*step(.03*k, 0, e)*n2
    A = {'x': (1, 2, 0), 'y': (0, 2, 1), 'z': (0, 1, 2)}; gy = rgb(gold or INLAY); cut = np.zeros(len(P), np.float32); au = cut.copy(); dark = cut.copy(); fire = cut.copy()
    fn = b.pl[fi, :3]; near = lambda d: step(.0, .012*k, d)
    def face(name): i = 'xyz'.index(name[1]); g = 1. if name[0] == '+' else -1.; o = [j for j in range(3) if j != i]; m = (np.abs(fn).argmax(1) == i)&(fn[:, i]*g > 0); u = P[:, o[0]]*(g if i == 2 else -g if i == 0 else 1); return m, (P[:, 2]*-g if i == 0 else P[:, 0]*g if i == 2 else P[:, 0]), (P[:, 1] if i != 1 else P[:, 2])
    for q in bands:
        ax, at, hw, kind = q[:4]; i = 'xyz'.index(ax); o = [j for j in range(3) if j != i]; d = P[:, i]-at; m = np.abs(fn[:, i]) < .75
        if len(q) > 4: m = m&np.any([face(x)[0] for x in q[4]], 0)
        U = np.where(np.abs(fn[:, o[0]]) > np.abs(fn[:, o[1]]), P[:, o[1]], P[:, o[0]]); inside = m*step(hw+.004*k, hw-.004*k, np.abs(d)); wear = step(.18, .36, n2+.15*(e > .05*k)); cut = np.maximum(cut, inside); rim = m*line(np.abs(d)-hw*.86, hw*.07)
        if kind == 'key': s_ = hw*1.24/4.4; x = meander(U/s_, (d+hw*.62)/s_)*s_; y = m*line(x, s_*.33, .25)
        elif kind == 'rune': s_ = hw*1.5; j = np.floor(U/s_).astype(int); x = np.full(len(P), 9., np.float32); NM = list(SIGNS)[:8]; [np.put(x, np.nonzero(z)[0], strokes(SIGNS[nm], ((U/s_) % 1)[z]*2.9-1.45, (d/hw/.58)[z])*hw*.5) for a_, nm in enumerate(NM) for z in [(j*7+b.seed) % 8 == a_]]; y = m*line(x, hw*.085, .25)
        else: y = m*line(d, hw*.34)
        y = np.maximum(y, rim if kind != 'line' else 0)*wear*inside; au = np.maximum(au, y); dark = np.maximum(dark, inside*(1-y))
    for q in signs:
        fc, x, y, r_, nm = q[:5]; m, u, w_ = face(fc); u, w_ = (u-x)/r_, (w_-y)/r_
        if len(q) > 5: c_, s_ = math.cos(q[5]), math.sin(q[5]); u, w_ = u*c_-w_*s_, u*s_+w_*c_
        box = np.maximum(np.abs(u), np.abs(w_)) if nm != 'diamond' else np.abs(u)*1.55+np.abs(w_)*.9; inside = m*step(1.42, 1.38, box); y = m*np.maximum(line(strokes(SIGNS[nm], u, w_), .105, .2), line(box-1.3, .045))*step(.16, .34, n2+.1); cut = np.maximum(cut, inside); au = np.maximum(au, y); dark = np.maximum(dark, inside*(1-y))
    keep = step(.0, .02*k, e-.012*k); au *= keep; h -= cut*.022*k; h += au*.014*k
    col = over(col, rgb('#2a303b')*(.75+.5*n2)[:, None]*mix(.7, 1, ao)[:, None], dark*keep*.86); G = np.clip(gy*(.82+.45*n2)[:, None]*mix(.6, 1.05, ao)[:, None], 0, 1); col = over(col, ink, step(.05, .5, np.where(au > .5, 0, au))*.7*cut); col = over(col, G, step(.4, .7, au)); a = np.where(au > .5, GOLD, a)
    # moss creeps over what looks up, along cracks and into corners
    if moss > 0:
        y = t.N[:, 1] if up is None else t.N@np.asarray(up); mm = step(.50, .60, .30*y+.62*fb(S, 2.6, 4, 77)+.16*nz(S, 17, 5)+.10*cr+.10*(1-ao)-.27+moss*.34)*step(-.35, .15, y); tip = nz(S, 60, 9)*.55+nz(S, 25, 3)*.45; g = mix(rgb('#37501f'), rgb(MOSS), step(.25, .55, tip)[:, None]); g = mix(g, np.broadcast_to(rgb('#8c9f45'), g.shape), (step(.55, .78, tip)*.7*step(.1, .8, y))[:, None])*mix(.62, 1.05, ao)[:, None]; col = over(col, rgb('#232b1a'), step(.02, .5, mm)*(1-mm)*.7); col = over(col, g, mm); a = np.where(mm > .5, 1, a); h += mm*(.016+.014*tip)*k; fire *= 1-mm
    for fc, L, hw in glow:
        m, u, w_ = face(fc); u = u+(n2-.5)*.05*k+(nz(Q, 5, 3)-.5)*.09*k; w_ = w_+(nz(Q, 5, 4)-.5)*.09*k; d = strokes([L], u, w_); x = m*step(hw, hw*.55, d); col = over(col, rgb('#171224'), m*step(hw*2.6, hw*1.2, d)*.85); y = step(hw*.9, hw*.1, d); col = over(col, mix(rgb('#6a2fd0'), rgb('#cfa6ff'), y[:, None]), x); a = np.where(x > .5, LIGHT, a); h -= m*step(hw*2, hw*.4, d)*.03*k
    return np.concatenate([np.clip(col, 0, 1), a[:, None], h[:, None]], 1)
def plain(f, kind=1.):
    """Turns an old painter (rgb only) into one for this sheet."""
    return lambda t: np.concatenate([np.clip(f(t), 0, 1), np.full((len(t.P), 1), kind), np.zeros((len(t.P), 1))], 1)
def goldwork(seed=0, f=1., base=INLAY):
    def p(t):
        n = fb(t.P, 9*f, 4, seed); k = (.72+.5*n)*mix(.5, 1.08, t.ao); c = shade(np.broadcast_to(rgb(base), t.P.shape), k); g = step(.60, .72, fb(t.P, 6*f, 3, seed+5))*(1-.5*t.ao); c = over(c, rgb('#4f6a58'), g*.7); d, w, i = cell(t.P, 22*f, seed); h = -.004*d/f; return np.concatenate([np.clip(c, 0, 1), np.where(g > .5, 1., GOLD)[:, None], h[:, None]], 1)
    return p
def gem(deep, body, tip, seed=0): from_ = __import__('paint'); return plain(lambda t: from_.crystal(t, deep, body, tip, seed), LIGHT)

def tablet(w, h, d, top=1., foot=1., back=1., inset=.12, lean=0., n=0):
    """Hull points of a slab w x h x d: `top`/`foot` scale its width at the ends, `back` its rear, `inset` chamfers the front face by a share of the depth."""
    o = []
    for z, s in ((d/2, 1-inset*d/w*1.4), (d/2*(1-inset*1.6), 1), (-d/2, back)):
        for y, q in ((h/2, top), (0, 1 if n else None), (-h/2, foot)):
            if q is None: continue
            for x in (-1, 1): o.append((x*w/2*q*s, y*(1-(1-s)*w/h*.8 if z == d/2 else 1), z+lean*y))
    return o
def prism(out, z0, z1, shrink=1., c=None):
    """Hull points of an outline [(x, y), ...] from z0 (shrunk about c) to z1."""
    o = np.asarray(out, float); c = o.mean(0) if c is None else np.asarray(c); return [(*p, z1) for p in o]+[(*(c+(p-c)*shrink), z0) for p in o]
def turn(x=0, y=0, z=0): return axis_rot([0, 1, 0], math.radians(y))@axis_rot([1, 0, 0], math.radians(x))@axis_rot([0, 0, 1], math.radians(z))

# ---- what grows on it -------------------------------------------------------------------------------------------------
class Leafy(Part):
    """Foliage: it follows one bone and is painted from one small chart."""
def _sward(t):
    a = t.st[:, 1]; u = t.st[:, 0]; c = mix(rgb('#263f1c'), rgb('#4b7028'), step(0, .45, a)[:, None]); c = mix(c, np.broadcast_to(rgb('#93ad48'), c.shape), (step(.5, 1, a)*(.55+.45*u))[:, None]); return np.concatenate([c*(.92+.16*step(.45, .55, u))[:, None], np.ones((len(a), 2))*[1, 0]], 1)
def _needle(t):
    a = t.st[:, 1]; u = t.st[:, 0]; c = mix(rgb('#12281f'), rgb('#2f5a33'), step(0, .6, a)[:, None]); c = mix(c, np.broadcast_to(rgb('#7fa050'), c.shape), (step(.62, 1, a)*.85)[:, None]); return np.concatenate([c*(.85+.3*step(.3, .7, nz(np.stack([u*40, a*9, a*0], 1), 1)))[:, None], np.ones((len(a), 2))*[1, 0]], 1)
def _bloom(t):
    a = t.st[:, 1]; u = t.st[:, 0]; c = np.where((u < .5)[:, None], mix(rgb('#f6c93f'), rgb('#fffaf0'), step(.25, .4, a)[:, None]), mix(rgb('#5a35b0'), rgb('#b79bff'), step(.1, .9, a)[:, None])); return np.concatenate([c, np.ones((len(a), 2))*[1, 0]], 1)
CHART = {}
def chart(kind, paint_):
    if kind not in CHART: CHART[kind] = Part('chart_'+kind, 'leaf', V3(0, 0, 0)+[[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [[0, 1, 2, 3]], np.array([[[0, 0], [1, 0], [1, 1], [0, 1]]], float), (.2, .2), paint_); CHART[kind].hidden = True
    return CHART[kind]
def tops(blocks, lo=.55):
    """Places, slopes and areas of whatever looks up."""
    V = np.concatenate([b.V for b in blocks]); n = np.cumsum([0]+[len(b.V) for b in blocks]); F = np.concatenate([b.tris()+k for b, k in zip(blocks, n)]); c = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); a = np.linalg.norm(c, axis=1)/2; N = unit(c); m = N[:, 1] > lo; return V[F[m]], N[m], a[m], BVHTree.FromPolygons(V.tolist(), F.tolist())
def scatter(blocks, n, seed, lo=.55, keep=None, open_=0.):
    """n places on the upper faces, thinned by `keep(P) -> 0..1`, left out where something lies within `open_` above."""
    g = np.random.default_rng(seed); T, N, a, tree = tops(blocks, lo); m = int(n*4); i = g.choice(len(T), m, p=a/a.sum()); r = np.sqrt(g.random(m)); s = g.random(m); P = T[i, 0]*(1-r)[:, None]+T[i, 1]*(r*(1-s))[:, None]+T[i, 2]*(r*s)[:, None]; N = N[i]; ok = np.ones(m, bool) if keep is None else g.random(m) < keep(P); P, N = P[ok], N[ok]
    if open_: ok = np.array([tree.ray_cast(Vector(p+V3(0, .03, 0)), Vector((0, 1, 0)), open_)[0] is None for p in P], bool) if len(P) else np.zeros(0, bool); P, N = P[ok], N[ok]
    return P[:n], N[:n]
def sward(name, blocks, bone, n, length, seed=0, lo=.5, keep=None, open_=.3, droop=.5, wide=.085, bloom=0.):
    """Grass and moss fronds standing on upper faces; the blades near an edge hang over it."""
    g = np.random.default_rng(seed); P, N = scatter(blocks, n, seed, lo, keep, open_); V, F, S, M = [], [], [], []; k = 0
    for p, q in zip(P, N):
        l = length*g.uniform(.45, 1.15); a = g.uniform(0, 6.283); o = V3(math.cos(a), 0, math.sin(a)); d = unit(q*.55+V3(0, .7, 0)+o*g.uniform(.1, .75)); w = unit(np.cross(d, o+V3(.01, 0, .02)))*l*wide*g.uniform(.7, 1.3); m1 = p+d*l*.55; tip = p+d*l+o*l*.35-V3(0, 1, 0)*l*droop*g.uniform(.1, .6); u = g.uniform(0, .9); V += [p-w-q*.02, p+w-q*.02, m1-w*.75, m1+w*.75, tip]; F += [[k, k+1, k+3, k+2], [k+2, k+3, k+4, -1]]; S += [[[u, 0], [u+.1, 0], [u+.1, .55], [u, .55]], [[u, .55], [u+.1, .55], [u+.05, 1], [0, 0]]]; M += [q*.4+V3(0, .9, 0)]*5; k += 5
    out = []
    def part(nm, V, F, S, M, ch): p = Part(nm, 'leaf', np.array(V), F, np.array(S, float), (.2, .2), None, 180., ink=0.); p.share = ch; p.soft = (unit(np.array(M)), np.full(len(V), .85)); p.bone = bone; return p
    if V: out.append(part(name, V, F, S, M, chart('grass', _sward)))
    if bloom:
        P, N = scatter(blocks, int(n*bloom), seed+5, max(lo, .7), keep, open_); V, F, S, M = [], [], [], []; k = 0
        for p, q in zip(P, N):
            l = length*g.uniform(.8, 1.3); r = length*g.uniform(.16, .26); c = p+V3(g.uniform(-.2, .2)*l, l, g.uniform(-.2, .2)*l); y = unit(V3(g.uniform(-.6, .6), 1, g.uniform(-.2, .9))); R = frame(y, (0, 0, 1)); h = 0. if g.random() < .6 else .5; V.append(c); M.append(V3(0, 1, 0))
            for j in range(10): a = j*.6283; V.append(c+R@V3(math.cos(a), math.sin(a), .25)*r*(1 if j % 2 else .55)); M.append(V3(0, 1, 0))
            for j in range(10): F.append([k, k+1+j, k+1+(j+1) % 10, -1]); S.append([[h+.2, 0], [h+.1, 1], [h+.3, 1], [0, 0]])
            k += 11
        if V: out.append(part(name+'_bloom', V, F, S, M, chart('bloom', _bloom)))
    return out
def fir(p, h, bone, seed=0, tiers=7, lean=(0, 0)):
    """A small drawn fir: ragged skirts on a trunk."""
    g = np.random.default_rng(seed); p = np.asarray(p, float); V, F, S, M = [], [], [], []; L = V3(lean[0], 1, lean[1])
    for i in range(tiers):
        q = i/(tiers-1); y = h*(.16+.66*q); r = h*.27*(1-q)**.85+h*.035; hi = h*(.30-.08*q); n = int(9-3*q); k = len(V); a0 = g.uniform(0, 6); V.append(p+L*(y+hi)); M.append(V3(0, 1, 0))
        for j in range(n*2): a = a0+j*math.pi/n; w = r*(g.uniform(.86, 1.18) if j % 2 == 0 else .56); o = V3(math.cos(a), 0, math.sin(a)); V.append(p+L*y+o*w-V3(0, 1, 0)*(hi*.34*g.uniform(.7, 1.3) if j % 2 == 0 else -hi*.10)); M.append(unit(o+V3(0, .55, 0)))
        V.append(p+L*(y+hi*.10)); M.append(V3(0, -1, 0))
        for j in range(n*2): b = (j+1) % (2*n); F += [[k, k+1+b, k+1+j, -1], [k+2*n+1, k+1+j, k+1+b, -1]]; u = j/2/n; t0, t1 = (1, .5) if j % 2 == 0 else (.5, 1); S += [[[u, .12], [u, t1], [u, t0], [0, 0]], [[u, 0], [u, t0*.3], [u, t1*.3], [0, 0]]]
    for j in range(5): a = j*1.2566; b = a+1.2566; r = h*.028; k = len(V); V += [p+V3(math.cos(a), 0, math.sin(a))*r-V3(0, h*.05, 0), p+V3(math.cos(b), 0, math.sin(b))*r-V3(0, h*.05, 0), p+L*h*.3]; M += [V3(math.cos(a), 0, math.sin(a))]*3; F.append([k+1, k, k+2, -1]); S.append([[0, .05], [.1, .05], [.05, .1], [0, 0]])
    o = Part('fir', 'leaf', np.array(V), F, np.array(S, float), (.2, .2), None, 180., ink=.55); o.share = chart('needle', _needle); o.soft = (np.array(M), np.full(len(V), .8)); o.bone = bone; return o
def vine(pts, bone, w=.05, seed=0, leaves=14):
    """A hanging strand: a stem with paired leaves, thinning downward."""
    g = np.random.default_rng(seed); n = int(leaves*1.5); P = lib.spline(pts, n); V, F, S, M = [], [], [], []
    for i in range(n-1):  # the stem, two crossed strips
        for x in (V3(1, 0, 0), V3(0, 0, 1)): k = len(V); r = w*.10; V += [P[i]-x*r, P[i]+x*r, P[i+1]+x*r, P[i+1]-x*r]; F.append([k, k+1, k+2, k+3]); S.append([[.1, .1], [.2, .1], [.2, .2], [.1, .2]]); M += [V3(.3, .5, .8)]*4
    for i in range(n):
        q = i/(n-1); a0 = i*2.4
        for s in (0, 1):
            a = a0+s*math.pi+g.uniform(-.4, .4); d = unit(V3(math.cos(a), g.uniform(-.9, -.1), math.sin(a))); l = w*g.uniform(1.5, 2.3)*(1.05-.55*q); x = unit(np.cross(d, V3(.1, 1, .2)))*l*.40; u = V3(0, 1, 0)*l*.10; k = len(V); V += [P[i], P[i]+d*l*.42-x-u, P[i]+d*l-u*3, P[i]+d*l*.42+x-u]; F.append([k, k+1, k+2, k+3]); c = g.uniform(0, .85); S.append([[c, .25], [c, .5], [c+.05, .95], [c+.1, .7]]); M += [unit(d*.5+V3(0, .8, .3))]*4
    o = Part('vine', 'leaf', np.array(V), F, np.array(S, float), (.2, .2), None, 180., ink=0.); o.share = chart('grass', _sward); o.soft = (np.array(M), np.full(len(V), .9)); o.bone = bone; return o
def shard(name, p, d, length, r, bone='root', colors=('#3a1a86', '#9a5cff', '#f4e4ff'), seed=0, sides=6, ink=.6, **k):
    q = lib.crystal(name, 'crystal', p, d, length, r, sides, seed, ink=ink, **k); q.paint = gem(*colors, seed); q.bone = bone; return q

# ---- finishing --------------------------------------------------------------------------------------------------------
def sheet(parts, size=2048, over_=1, pad=5, tex=None):
    """Lays out, paints, and returns the colour picture (RGBA), and the relief as normals."""
    parts = parts+[c for c in CHART.values() if c not in parts and any(p.share is c for p in parts)]; [lib.unwrap(p, .03, 50) for p in parts if p.st is None and p.share is None]; own = [p for p in parts if p.share is None]; lo, hi = 4., 9000.
    rects = lambda s: [(int(min(p.size[0]*p.dens*s, size-2*pad))+2*pad+2, int(min(p.size[1]*p.dens*s, size-2*pad))+2*pad+2) for p in own]
    for _ in range(26): m = (lo+hi)/2; lo, hi = (m, hi) if shelf(rects(m), size)[1] <= size else (lo, m)
    R = rects(lo); at, used = shelf(R, size); print(f'sheet: {lo:.0f} texels a metre, {used}/{size} rows, {len(own)} charts', flush=True); H = size*over_; img = np.zeros((H, H, 7), np.float32); mask = np.zeros((H, H), bool); place = {}
    for p, (w, h), (x, y) in zip(own, R, at):
        iw, ih = w-2*pad, h-2*pad; place[id(p)] = (iw, ih, x, y); p.uv = (p.st*[iw, ih]+[x+pad, y+pad])/size; tr = p.tris(); q = p.F[:, 3] >= 0; st = np.concatenate([p.st[:, :3], p.st[q][:, [0, 2, 3]]]); W, H2 = iw*over_, ih*over_; idx, bc = raster(st, tr, W, H2); m = idx >= 0
        if not m.any(): continue
        T = tr[idx[m]]; b = bc[m]; pick = lambda X: (X[T]*b.reshape(b.shape+(1,)*(X.ndim-1))).sum(1); import paint as pt; t = pt.Texels(); t.P = pick(p.V); t.N = unit(pick(p.N())) if not isinstance(p, Block) else unit(np.cross(p.V[T[:, 1]]-p.V[T[:, 0]], p.V[T[:, 2]]-p.V[T[:, 0]])); t.st = (st[idx[m]]*b[..., None]).sum(1); t.m = t.st*p.size; t.size = np.array(p.size); t.ao = pick(p.ao) if hasattr(p, 'ao') else np.ones(len(T)); t.hol = pick(p.hol) if hasattr(p, 'hol') else np.zeros(len(T)); t.x = {k: pick(v) for k, v in p.X.items()}
        c = p.paint(t); o = np.zeros((H2, W, 5), np.float32); o[m] = c; d = lo*p.dens*over_; z = o[..., 4]; gx = np.zeros_like(z); gy = gx.copy(); mx = m[:, 1:]&m[:, :-1]; my = m[1:]&m[:-1]; gx[:, 1:] += np.where(mx, z[:, 1:]-z[:, :-1], 0)*d*.5; gx[:, :-1] += np.where(mx, z[:, 1:]-z[:, :-1], 0)*d*.5; gy[1:] += np.where(my, z[1:]-z[:-1], 0)*d*.5; gy[:-1] += np.where(my, z[1:]-z[:-1], 0)*d*.5; nn = unit(np.stack([-gx, -gy, np.ones_like(gx)], -1))
        ox, oy = (x+pad)*over_, (y+pad)*over_; img[oy:oy+H2, ox:ox+W][m] = np.concatenate([o[..., :4], nn*.5+.5], -1)[m]; mask[oy:oy+H2, ox:ox+W] |= m
    for p in parts:
        if p.share is not None: iw, ih, x, y = place[id(p.share)]; p.uv = (np.clip(p.st, .02, .98)*[iw, ih]+[x+pad, y+pad])/size
    img[~mask] = [.3, .3, .3, 1, .5, .5, 1]; img = spread(img, mask, pad*over_)
    if over_ > 1: img = img.reshape(size, over_, size, over_, 7).mean((1, 3))
    return img[..., :4], img[..., 4:]
def save(img, path, q=88):
    n = img.shape[2]; raw = (np.clip(img, 0, 1)*255+.5).astype(np.uint8); f = tempfile.mktemp('.raw'); raw.tofile(f); subprocess.run(['python3', '-c', f'import sys;from PIL import Image;Image.frombytes("{"RGBA" if n == 4 else "RGB"}",({raw.shape[1]},{raw.shape[0]}),open(sys.argv[1],"rb").read()).save(sys.argv[2],quality={q},method=6,exact=True)', f, path], check=True); os.remove(f); return path
def corner(p):
    """Corner normals. A slab's big faces shade as the true plane they were cut by (the relief picture says the rest); its struck edges stay crisp."""
    N = glb.corner_normals(p)
    if not isinstance(p, Block): return N
    V = (p.V-p.c)@p.R; F = p.F[:, :3]; g = unit(np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]])); D = g@p.pl[:, :3].T; h = p.pl[:, 3]-V[F].mean(1)@p.pl[:, :3].T; i = np.where(D > .9, h, 99).argmin(1); k = np.take_along_axis(D, i[:, None], 1)[:, 0] > .9; W = p.pl[i, :3]@p.R.T; N[k] = unit(N[k]*.12+W[k][:, None]*.88); return N
def skeleton(J):
    """{name: (parent, place)} with every bone square to the world at rest."""
    r = Rig(); [r.add(n, p, c) for n, (p, c) in J.items()]; return r
def write(path, groups, img, rig=None, anims=None):
    """groups: {name: parts}. One mesh a material a group. anims: {name: (fps, {bone: quats}, {bone: places})}."""
    o = glb.Out(); raw = open(img, 'rb').read(); J = o.rig(rig) if rig else 0; total = 0
    if rig:
        n = len(rig.names); M = np.zeros((n, 16), np.float32)
        for i in range(n): m = np.eye(4); m[:3, :3] = rig.W[i].T; m[:3, 3] = -rig.W[i].T@rig.P[i]; M[i] = m.T.ravel()
        o.j['skins'] = [{'joints': list(range(J, J+n)), 'skeleton': J, 'inverseBindMatrices': o.acc(M, 'MAT4')}]
    o.j.update(images=[{'mimeType': 'image/webp', 'bufferView': o.view(raw)}], textures=[{'extensions': {'EXT_texture_webp': {'source': 0}}, 'sampler': 0}], samplers=[{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}], extensionsUsed=['EXT_texture_webp'], extensionsRequired=['EXT_texture_webp']); mats = {}
    for name, parts in groups.items():
        cnt = 0
        for mat in dict.fromkeys(p.mat for p in parts):
            cols = [[] for _ in range(6)]; I = []; base = 0
            for p in [q for q in parts if q.mat == mat]:
                N = corner(p); fi, ci = np.nonzero(p.F >= 0); v = p.F[fi, ci]; W, inv = weld(p.V); sn = np.zeros((len(W), 3)); tr = p.tris(); cr = np.cross(p.V[tr[:, 1]]-p.V[tr[:, 0]], p.V[tr[:, 2]]-p.V[tr[:, 0]]); [np.add.at(sn, inv[tr[:, k]], cr) for k in range(3)]; sn = unit(sn)[inv]
                key = np.concatenate([v[:, None], np.round(p.uv[fi, ci]*65535).astype(int), np.round(N[fi, ci]*200).astype(int)], 1); u, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); vv = v[first]; idx = np.full(p.F.shape, -1); idx[fi, ci] = back.ravel(); t = np.concatenate([idx[:, :3], idx[idx[:, 3] >= 0][:, [0, 2, 3]]]); b = rig.i(getattr(p, 'bone', rig.names[0])) if rig else 0
                cols[0].append(p.V[vv]); cols[1].append(N[fi, ci][first]); cols[2].append(p.uv[fi, ci][first]); cols[3].append(np.tile([b, 0, 0, 0], (len(vv), 1))); cols[4].append(np.tile([255, 0, 0, 0], (len(vv), 1))); cols[5].append(np.concatenate([sn[vv], p.ink[vv][:, None]], 1)); I.append(t+base); base += len(vv)
            C = [np.concatenate(c) for c in cols]; I = np.concatenate(I); cnt += len(I)
            if mat not in mats: mats[mat] = len(o.j['materials']); o.j['materials'].append({'name': mat, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0., 'roughnessFactor': 1.}})
            at = {'POSITION': o.acc(C[0].astype('<f4'), 'VEC3', True), 'NORMAL': o.acc(C[1].astype('<f4'), 'VEC3'), 'TEXCOORD_0': o.acc(C[2].astype('<f4'), 'VEC2'), '_INK': o.acc(C[5].astype('<f4'), 'VEC4')}
            if rig: at['JOINTS_0'] = o.acc(C[3].astype('u1'), 'VEC4'); at['WEIGHTS_0'] = o.acc(C[4].astype('u1'), 'VEC4', norm=True)
            o.j['meshes'].append({'name': f'{name}_{mat}', 'primitives': [{'attributes': at, 'indices': o.acc(I.astype('<u4').ravel(), 'SCALAR'), 'material': mats[mat]}]}); o.j['nodes'].append({'name': f'{name}_{mat}', 'mesh': len(o.j['meshes'])-1, **({'skin': 0} if rig else {})}); o.j['scenes'][0]['nodes'].append(len(o.j['nodes'])-1)
        total += cnt; print(f'  {name}: {cnt} triangles', flush=True)
    if anims:
        o.j['animations'] = []; T = {}
        for nm, (fps, R, P) in anims.items():
            a = {'name': nm, 'channels': [], 'samplers': []}
            for b, v, pth, kind in [(b, v, 'rotation', 'VEC4') for b, v in R.items()]+[(b, v, 'translation', 'VEC3') for b, v in P.items()]:
                v = np.asarray(v, float); v = v[:1] if np.ptp(v, 0).max() < 1e-4 else v; n = len(v); T.setdefault((fps, n), None)
                if T[(fps, n)] is None: T[(fps, n)] = o.acc((np.arange(n)/fps).astype('<f4'), 'SCALAR', True)
                a['channels'].append({'sampler': len(a['samplers']), 'target': {'node': J+rig.i(b), 'path': pth}}); a['samplers'].append({'input': T[(fps, n)], 'output': o.acc(v.astype('<f4'), kind), 'interpolation': 'LINEAR'})
            o.j['animations'].append(a)
    print(f'{total} triangles', flush=True); return o.save(path)

"""Sera, the Tide Dancer: emerald silk over a leather corset, gold pauldrons with jade, a bun full of pins, ribbons that follow her hands."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from lib import *
import paint as pt, glb, look
from paint import line, over, shade
GOLD, GOLDHI, GOLDLO, SILK, SILKDK, TEAL, LINING, TROU, LEA, SKIN, HAIR, HAIRHI, TIP = '#b3823c', '#dcb96c', '#5a3b1a', '#17744c', '#0c4a3c', '#124b49', '#1f7264', '#3a2a27', '#553826', '#cf9f86', '#33201d', '#86553d', '#17595c'
INK = rgb('#15120f')
Q = os.environ.get('QUICK'); ONLY = os.environ.get('ONLY', '')

def human():
    m = 'macrodetails/'; A = '-averagemuscle-averageweight'; e = 'expression/'
    h = body.Human({m+'caucasian-female-young': .62, m+'asian-female-young': .38, m+'universal-female-young'+A: .85, m+'universal-female-young-maxmuscle-averageweight': .15, m+f'proportions/female-young{A}-idealproportions': 1., e+'MouthLeftPullUp': .60, e+'MouthRightPullUp': .38, e+'LeftUpperLidOpen': .22, e+'RightUpperLidOpen': .18, e+'RightOuterBrowUp': .25, e+'lowerLipUp': .15}, 1.66)
    body.style_face(h, eye=1.52, tilt=.12, skull=1.06, lips=1.0, mouth=.80, jaw=.82, chin=.84, nose=.80, cheek=.003, neck=.86); [body.scale_hands(h, 1.06, s) for s in 'LR']; h.v[:, 1] += .030; h.floor = -body.stretch_legs(h, 1.13)-.030; return h

# ---- painters ----------------------------------------------------------------------------------------------------
def gold_(t, g, seed=0):
    """Painted gold thread and cord: olive-brown low, straw high. g 0..1 is how lit it is."""
    g = np.clip(g, 0, 1); c = mix(rgb(GOLDLO), rgb(GOLD), step(0, .5, g)[:, None]); return mix(c, rgb(GOLDHI), step(.55, 1, g)[:, None])
def p_gold(t):
    """Old gold: three tones drawn by the turn of the surface, a dark lower band, pale worn rims."""
    n = fbm(t.P, 17, 3, 5)-.5; s = t.N[:, 1]*.55+.30*t.N[:, 2]*0+n*.5; g = .50+.30*step(.05, .35, s)-.28*step(.0, -.35, s)+.18*line(s-.28, .07); g = g*mix(.45, 1.05, t.ao)-.35*np.clip(t.hol, 0, 1)+.15*np.clip(-t.hol, 0, 1); c = gold_(t, g); return over(c, rgb('#ecd08a'), np.clip(t.x.get('edge', 0*n), 0, 1)*.26*step(.2, .5, noise(t.P, 60, 2)+.25))
def p_jade(t): return jade(t, t.m[:, 0], t.m[:, 1])
def jade(t, u, v): n = fbm(t.P, 15, 4, 71); c = mix(rgb('#0b5040'), rgb('#1f9a74'), step(.25, .75, n)[:, None]); return over(c, rgb('#8fe3bd'), line(n-.55, .010)*.5)
def p_lash(t): return np.broadcast_to(rgb('#140f12'), t.P.shape)
def p_hair(t):
    """Long drawn strands, dark at root and hollow, teal dye at the loose ends."""
    a = t.x.get('along', t.st[:, 1]); s = t.x.get('str', t.st[:, 0]*6); pc = t.x.get('piece', a*0); n = noise(np.stack([s*3.1, a*1.1+pc*7, a*0+pc], 1), 1, 51); f = noise(np.stack([s*11, a*.9+pc*3, a*0], 1), 1, 52); k = (.84+.26*n+.10*(f-.5))*mix(.50, 1.06, t.ao)*(1-.45*np.clip(t.hol, 0, 1)+.35*np.clip(-t.hol, 0, 1)); c = shade(np.broadcast_to(rgb(HAIR)*1.55, t.P.shape), k); c = over(c, rgb(HAIRHI), step(.62, .74, f*.35+n*.65)*.34*t.ao); c = over(c, INK*.8, step(.22, .14, f)*.45); d = t.x.get('dye', a*0); return over(c, shade(np.broadcast_to(rgb(TIP)*1.15, t.P.shape), k*1.1), step(.35, .8, d+.35*(f-.5)))
def p_eye(t):
    x, y = t.x['ex'], t.x['ey']; r = np.hypot(x, y*.94); c = shade(np.broadcast_to(rgb('#cfc8c6'), t.P.shape), .56+.48*step(.70, -.10, y)); c = over(c, rgb('#d99a86'), step(.66, 1.02, np.abs(x))*.30); a = np.arctan2(y, x); I = .54; f = noise(np.stack([a*7, r*3, a*0], 1), 1.7, 3)
    k = mix(rgb('#073d33'), rgb('#4fc98d'), (step(.48, -.48, y)*.88+.15*f)[:, None]); k = over(k, rgb('#e9e29a'), line(r-.215, .05)*.5*(.5+f)); k = over(k, INK, step(I-.12, I-.02, r)); k = over(k, INK*.5, 1-step(.165, .20, r)); k = shade(k, 1-.50*step(.06, .42, y)); c = over(c, k, 1-step(I-.01, I+.015, r)); c = over(c, V3(1, 1, 1), 1-step(.115, .14, np.hypot(x+.17, (y-.17)*.85))); return over(c, V3(.85, 1, .94), (1-step(.045, .065, np.hypot(x-.17, y+.20)))*.9)
def p_skin(h):
    """The face, drawn: cheeks, lids, liner, brows, lips, and the gold tide mark on her brow."""
    L = h.j('eye.L____head'); E = V3(0, L[1], L[2]); ex = L[0]; lc = [body.lid_curves(h, s) for s in (1, -1)]; lp = h.v[h.lips > 0]; lipx = lp[:, 0].mean()
    def f(t):
        x, y, z = (t.P+[0, h.floor, 0]).T; ax = np.abs(x); dy = y-E[1]; n = fbm(t.P, 20, 3, 61)-.5; b = rgb(SKIN); calm = np.exp(-((ax-ex)/.034)**4-((dy+.008)/.030)**4); c = shade(np.broadcast_to(b, t.P.shape), (1+.06*n)*mix(mix(.90, 1.02, t.ao), 1., calm)); fr = step(.03, .10, z-E[2]+.09)*(dy > -.13); g = lambda cx, cy, rx, ry: np.exp(-((ax-cx)/rx)**2-((dy-cy)/ry)**2)
        c = over(c, rgb('#d9776a'), np.clip(g(.046, -.034, .022, .013)*.24+g(0, -.044, .013, .010)*.16, 0, 1)*fr); c = over(c, shade(c, np.full(len(x), .72)), np.clip(g(ex-.016, .012, .018, .010)*.30+g(0, -.060, .010, .004)*.8+g(0, -.0965, .015, .0045)*.45+g(.058, -.058, .014, .030)*.20, 0, 1)*fr)
        c = over(c, rgb('#ffe9d8'), (np.exp(-(x/.0034)**2)*step(-.040, -.030, dy)*step(.008, -.006, dy)*.42+np.exp(-(x/.0042)**2-((dy+.0425)/.004)**2)*.6+g(.046, -.022, .014, .005)*.35+g(0, -.066, .006, .002)*.3)*fr)
        for s, (u, d) in zip((1, -1), lc):  # shadow on the lid, liner, a fine crease
            m = (x*s > 0)&(fr > 0); xs, o = u[:, 0]*s, np.argsort(u[:, 0]*s); X = x[m]*s; yu = np.interp(X, xs[o], u[o, 1]); yd = np.interp(X, xs[o], d[o, 1]); w = (X-xs.min())/np.ptp(xs); ins = step(-.10, .08, w)*step(1.16, .98, w); q = np.zeros(len(x)); q[m] = ins*step(.0115, .001, y[m]-yu)*(y[m] > yu-.003)*.58*(.35+.65*w); c = over(c, rgb('#6a3f45'), np.clip(q, 0, 1)); q[:] = 0; q[m] = ins*step(1.02, .80, w)*line(y[m]-yu-.0072-.002*np.sin(np.clip(w, 0, 1)*np.pi), .0008, .7)*.75; c = over(c, rgb('#5b2f2c'), q); q[:] = 0; q[m] = step(.25, .7, w)*step(1.0, .86, w)*line(y[m]-yd+.0005, .0012, .7)*.85; c = over(c, rgb('#3b1d20'), q)
        bx, by = np.array([(.0115, .0236), (.022, .0268), (.037, .0300), (.051, .0288), (.0630, .0214)]).T; q = np.interp(ax, np.linspace(bx[0], bx[-1], 40), spline(np.stack([bx, by], 1), 40)[:, 1])+np.where(x < 0, .0016*step(.02, .05, ax), 0); w = (ax-bx[0])/(bx[-1]-bx[0]); hair = noise(np.stack([ax*900-y*500, y*90, 0*y], 1), 1, 5)-.5; th = .0043*(1-step(.45, 1.02, w)*.88)*step(-.08, .12, w)*(1+.22*hair); c = over(c, rgb('#35211c'), (1-step(.72, 1.05, np.abs(dy-q-.0012)/np.maximum(th, 1e-5)))*(w > -.03)*(w < 1.02)*fr*.96)
        xl = x-lipx; hw = np.ptp(lp[:, 0])/2*1.02; My = lp.mean(0)[1]+.0010; u = np.clip(np.abs(xl)/hw, 0, 1.4); sm = My+.0020*u**2+xl*.035; H_ = np.ptp(lp[:, 1]); top = sm+H_*(.33*np.clip(1-u*u, 0, 1)**.75*(1-.32*np.exp(-(u/.15)**2))); bot = sm-H_*.44*np.clip(1-u*u, 0, 1)**.7; l = step(.0009, -.0006, y-top)*step(-.0009, .0006, y-bot)*(u < 1)*step(1, .9, u)*(z > E[2]); c = over(c, rgb('#bf6664')*(.97+.10*(y < sm))[:, None], l*.62); c = over(c, rgb('#4f2027'), line(y-sm, .0009, .6)*step(1.10, .92, u)*(z > E[2])*.9); c = over(c, rgb('#f7c3b6'), l*np.exp(-((ax-.005)/.0065)**2-((y-My+.0056)/.0020)**2)*.65)
        # the tide mark: a small drop between two curling waves
        X, Y = ax, dy-.050; m = np.minimum.reduce([(X*1.5+np.abs(Y-.001)*.75)/.0038, np.abs(np.hypot(X-.0055, Y+.0015)-.0036)/.0008+9*((Y > .0005)&(X < .0055)), np.abs(np.hypot(X-.0028, Y+.0062)-.0022)/.0007+9*(Y > -.0058)]); return over(c, mix(rgb('#a87a2c'), rgb('#f3dc96'), step(-.006, .006, Y)[:, None]), (1-step(.8, 1.1, m))*fr*.9)
    return f
def p_arm(t): n = fbm(t.P, 20, 3, 61)-.5; return shade(np.broadcast_to(rgb(SKIN), t.P.shape), (1+.06*n)*mix(.80, 1.02, t.ao)-.10*np.clip(t.hol, 0, 1)+.06*np.clip(-t.hol, 0, 1))

# ---- the build ---------------------------------------------------------------------------------------------------
class Kit:
    """What every piece needs: the body, its rig and weights, and ways to hang things on it."""
    def __init__(k):
        h = k.h = human(); J = h.joints()
        for s in ('_l', '_r'): J['ball'+s][1] = h.floor+.022
        k.rig = skel.fit(J); k.W, _ = body.body_weights(h, k.rig); k.tree = bvh(h.v, h.tris); k.P = []; k.dom = k.W.argmax(1); nm = k.rig.names; k.arm = np.array([any(a in nm[d] for a in ('arm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')) for d in k.dom]); k.E = h.j('eye.L____head'); k.late = []
    def add(k, p): k.P.append(p); return p
    def onbody(k, p, n=2, far=0):
        w = transfer(p.V, k.h.v, k.h.tris, k.W, k.tree); E = neighbours(np.where(p.F >= 0, p.F, p.F[:, :1]), len(p.V)); p.W = smooth(w, E[E[:, 0] != E[:, 1]], n, .5); return p
    def on(k, p, *b): p.W = blend(k.rig, len(p.V), *(b if not isinstance(b[0], str) else [(b[0], 1.)])); return p

def head(k):
    h, rig, tree, E, add, on = k.h, k.rig, k.tree, k.E, k.add, k.on; cy = E[1]
    top = np.zeros(len(h.v), bool); top[h.body] = True; top &= (h.v[:, 1] > rig.pos('neck_01')[1]-.045)&~k.arm&(np.abs(h.v[:, 0]) < .13); hf = h.tris[top[h.tris].all(1)]; V, F, ix = cut(h.v, hf[body.outside(h.v, hf)], top); sk = Part('face', 'skin', V, F, paint=p_skin(h), dens=3.4, ink=.7); cylinder_uv(sk, (0, V[:, 1].min(), .02), (0, 1.8, .02), (0, 0, 1)); sk.X['top'] = np.hypot(V[:, 0], V[:, 2]-.02); hd = np.clip((V[:, 1]-(cy-.115))/.03, 0, 1)[:, None]; sk.W = k.W[ix]*(1-hd)+blend(rig, len(V), ('Head', 1.))*hd
    # light falls on a simpler head than the real one
    ball = unit((V-V3(0, cy-.012, E[2]-.075))*[1, .62, 1.]); nose = np.exp(-(V[:, 0]/.016)**2)*step(cy-.07, cy-.045, V[:, 1])*step(cy+.02, cy-.01, V[:, 1]); q = (.80-.45*nose+.18*np.exp(-((np.abs(V[:, 0])-E[0])/.030)**2-((V[:, 1]-cy+.006)/.024)**2))*hd[:, 0]*step(-.02, .03, V[:, 2]-E[2]+.06); sk.soft = (ball, q); add(sk)
    V, T = body.eye_parts(h)
    for s in (1, -1):
        v, f, ix = cut(V, T, V[:, 0]*s > 0); c = h.j('eye.L____head' if s > 0 else 'eye.R____head'); r = np.ptp(v[:, 0])/2; e = Part('eye', 'eye', v, f, paint=p_eye, dens=7.5, ink=np.clip((v[:, 1]-c[1])/r*.5+.5, 0, 1), ex=(v[:, 0]-c[0]+s*.0014)/r/.88, ey=(v[:, 1]-c[1]-.0004)/r/.88); q = v[:, :2]; fr = v[:, 2] > c[2]+r*.1; q = np.where(fr[:, None], q, c[:2]+unit(q-c[:2])*r); lo, hi = c[:2]-r*1.01, c[:2]+r*1.01; e.st = (q[np.where(e.F >= 0, e.F, e.F[:, :1])]-lo)/(hi-lo); e.size = (2*r, 2*r); add(on(e, 'Head'))
        up, _ = body.lid_curves(h, s); wing = up[-1]+np.outer(np.linspace(0, 1, 7)[1:], [s*.0085, .0052, -.0060]); U = np.concatenate([up, wing]); w = np.linspace(0, 1, len(U)); th = .0007+.0034*step(0, .6, w)*(1-step(.84, 1, w)*.97); z0 = 0*w; G = np.stack([U+np.stack([z0, -th*.25, .0016+z0], 1), U+np.stack([z0, th*.45, .0036+z0], 1), U+np.stack([z0, th*1.1, .0010+z0], 1)]); add(on(face_out(grid('lash', 'skin', G[:, ::2], paint=p_lash, ink=0, dens=.3), c-V3(0, 0, .05)), 'Head'))
    hair(k)

def hair(k):
    """Swept from a parting to a loose bun: a skull cap of drawn clumps, big waves over it, strands that frame the face, flicks at the nape."""
    h, rig, tree, E, on = k.h, k.rig, k.tree, k.E, k.on; cy = E[1]; O = V3(0, cy+.028, .012); H = k.hair = []
    def sk(a, e, off=0.):
        """A place on the skull: azimuth a (0 front, + her left) and height e in degrees, lifted."""
        a, e = np.radians(a), np.radians(e); d = V3(np.sin(a)*np.cos(e), np.sin(e), np.cos(a)*np.cos(e)); return ray(d, off)
    R_ = {}
    def ray(d, off=0.): d = unit(d); r = tree.ray_cast(Vector(O), Vector(d), .2); r = .09 if r[0] is None else r[3]; return O+d*(r+off)
    way = lambda a, e: (lambda a, e: V3(np.sin(a)*np.cos(e), np.sin(e), np.cos(a)*np.cos(e)))(np.radians(a), np.radians(e))
    bd = unit(V3(.03, .74, -.67)); B = k.bun = ray(bd, .012); k.bd, k.way, k.ray, k.O = bd, way, ray, O; part_ = -9.
    line_ = np.array([(part_, 41), (part_+13, 40), (17, 38), (32, 32), (44, 22), (52, 8), (60, -8), (72, -27), (82, -14), (90, -1), (102, -4), (113, -20), (138, -36), (162, -41), (180, -42), (198, -41), (222, -36), (247, -20), (258, -4), (270, -1), (278, -14), (288, -27), (300, -8), (308, 8), (316, 22), (328, 32), (343, 38), (360+part_, 41)], float)
    nu, nv = 120, 15; rim = spline(line_, nu+1)[:-1]; u = np.arange(nu)/nu; v = np.linspace(0, 1, nv); C = np.zeros((nv, nu, 3)); D0 = np.array([way(a, e) for a, e in rim]); g = np.random.default_rng(4); cl = np.cumsum(g.uniform(.6, 1.4, 30)); cl = cl/cl[-1]; lo = np.concatenate([[0], cl[:-1]]); j = np.searchsorted(cl, u, 'right').clip(0, 29); f = (u-lo[j])/(cl[j]-lo[j]); clump = np.sin(np.clip(f, 0, 1)*np.pi)**.55
    az = np.degrees(np.arctan2(np.sin(np.radians(rim[:, 0]-part_)), np.cos(np.radians(rim[:, 0]-part_)))); front = np.exp(-(az/62)**2)
    for i, t in enumerate(v):
        for q in range(nu):
            w = np.arccos(np.clip(D0[q]@bd, -1, 1)); d = (np.sin((1-t)*w)*D0[q]+np.sin(t*w)*bd)/np.sin(w); lift = .0035+.012*step(0, .22, t)*(1-.35*t)+front[q]*.016*np.sin(np.clip(t*1.15, 0, 1)*np.pi)**.8-.010*np.exp(-(az[q]/5.)**2)*(1-step(.2, .6, t)); C[i, q] = ray(d, lift+(.0055*clump[q]-.003)*step(0, .12, t))
    for _ in range(2): C[1:-1] = (C[:-2]+2*C[1:-1]+C[2:])/4
    cap = face_out(grid('haircap', 'hair', C, True, paint=p_hair, dens=1.15), O); cap.X['along'] = np.repeat(v, nu); cap.X['str'] = np.tile(u*44, nv); cap.ink = np.repeat(step(0, .1, v), nu)*.9; H.append(cap)
    def hl(pts, w, out, dye=0., n=14, thick=.35, curl=0., grp=None, root=0.):
        p = lock('hair', 'hair', pts, w, spline(out, n) if np.ndim(out) == 2 else out, thick, n, paint=p_hair, dens=1.35, curl=curl); p.X['dye'] = p.X['along']*dye; p.grp = grp; H.append(p); return p
    # waves laid from the hairline to the bun
    def sweep(a, e, off, w, t1=.96, bend=0.):
        d0 = way(a, e); pts = []
        for t in np.linspace(0, t1, 7): w_ = np.arccos(np.clip(d0@bd, -1, 1)); d = (np.sin((1-t)*w_)*d0+np.sin(t*w_)*bd)/np.sin(w_); d = d+np.cross(d, bd)*bend*np.sin(t*np.pi); pts.append(ray(d, off*np.sin(np.clip(t*1.04, 0, 1)*np.pi)**1.1+.0045))
        hl(pts, [.002, w*.8, w*1.1, w*.95, w*.6], unit(np.array(pts[3])-O), n=16, thick=.34)
    for a, e, o, w, b in ((2, 37, .022, .040, .12), (20, 33, .021, .044, .07), (40, 20, .017, .044, .0), (-22, 36, .022, .042, -.12), (-42, 20, .018, .044, -.04), (78, 6, .012, .032, -.05), (-78, 6, .012, .032, .05), (120, -18, .010, .034, 0), (-120, -18, .010, .034, 0), (152, -33, .010, .034, 0), (-150, -33, .010, .034, 0), (180, -36, .011, .036, 0)): sweep(a, e, o, w, bend=b)
    # strands that frame the face: her left side falls longer
    def frame_(s, L, grp):
        p0 = sk(part_+s*3, 44, .012)
        hl([p0, (s*.030+p0[0]*.5, cy+.084, .118), (s*.060, cy+.058, .122), (s*.079, cy+.016, .104), (s*.083, cy-.032, .092), (s*.074, cy-.074*L, .094), (s*.076, cy-.108*L, .104), (s*.090, cy-.128*L, .110)], [.016, .036, .042, .040, .034, .026, .015, .001], (s*.7, .1, 1), 0, 20, .40, s*.25, grp)
        hl([p0, (s*.036, cy+.088, .108), (s*.068, cy+.056, .104), (s*.086, cy+.004, .082), (s*.088, cy-.050, .074), (s*.080, cy-.100*L, .078), (s*.088, cy-.142*L, .084), (s*.082, cy-.165*L, .096)], [.014, .030, .036, .034, .028, .021, .012, .001], (s, .1, .7), .5, 20, .40, s*.35, grp)
        hl([sk(s*30, 40, .014), (s*.050, cy+.078, .120), (s*.073, cy+.040, .120), (s*.077, cy+.004, .114), (s*.070, cy-.024, .114), (s*.072, cy-.044, .120)], [.010, .018, .018, .013, .007, .0008], (s*.6, .1, 1), 0, 14, .4, s*.3, grp)
    frame_(1, 1.10, 'l'); frame_(-1, .92, 'r')
    hl([sk(part_, 44, .012), (-.004, cy+.084, .128), (.008, cy+.066, .138), (.022, cy+.046, .139), (.028, cy+.030, .136)], [.008, .013, .011, .006, .0006], (.2, 0, 1), 0, 12, .4)
    # flicks at the nape, dyed at the ends
    for i, (a, e, l, o, w) in enumerate(((118, -20, .085, .050, .026), (-120, -21, .078, .048, .026), (142, -33, .100, .040, .030), (-140, -33, .108, .044, .030), (164, -38, .090, .030, .030), (-166, -38, .104, .034, .030), (180, -38, .078, .046, .024), (104, -10, .070, .046, .018), (-105, -10, .064, .046, .018))):
        p = sk(a, e, .004); d = way(a, 0); q = [p+V3(0, .03, 0)*.6+d*.004, p+d*.006, p-V3(0, l*.45, 0)+d*o*.10, p-V3(0, l*.82, 0)+d*o*.42, p-V3(0, l, 0)+d*o*1.05]; hl(q, [w*.5, w, w*.95, w*.55, .0008], d, 1.15, 13, .42, .3*(-1)**i, 'n')
    # the bun: a knot of fat coils with loose ends
    X = unit(np.cross([0, 1, 0], bd)); Y = np.cross(bd, X); cen = B+bd*.030; a = np.linspace(0, 2*np.pi, 13)
    core = []; th = np.linspace(.05, np.pi*.62, 5)
    for t in th: core.append(cen-bd*.006+np.outer(np.cos(a[:-1]), X)*.050*np.sin(t)+np.outer(np.sin(a[:-1]), Y)*.050*np.sin(t)+bd*.044*np.cos(t))
    c_ = face_out(grid('buncore', 'hair', np.array(core), True, paint=p_hair, dens=.8), cen); c_.X['along'] = np.repeat(np.linspace(.2, .8, 5), 12); H.append(c_)
    for i, (r, z, tx, ty, w, a0, a1) in enumerate(((.050, -.020, .10, .05, .046, .3, 6.2), (.049, .004, -.24, .25, .044, 2.0, 8.0), (.038, .022, .40, -.22, .042, 3.6, 9.4), (.022, .037, -.25, -.35, .036, 5.2, 10.6))):
        aa = np.linspace(a0, a1, 9); N_ = unit(bd+X*tx+Y*ty); x_ = unit(np.cross(Y, N_)); y_ = np.cross(N_, x_); P_ = cen+N_*z+np.outer(np.cos(aa), x_)*r+np.outer(np.sin(aa), y_)*r; hl(P_, [.010, w*.8, w, w, w*.9, w*.5, .004], unit(P_-cen+N_*.02), n=26, thick=.62)
    for i, (x_, y_, l, w) in enumerate(((.9, .5, .078, .018), (-.9, .1, .070, .016), (.2, -1, .072, .016))): d = unit(X*x_+Y*y_+bd*.35); p = cen+d*.032; hl([p, p+d*.022+bd*.010, p+d*.042+bd*.006-V3(0, .002, 0), p+d*l-V3(0, .014, 0)], [w, w*.9, w*.5, .0006], bd, .9, 10, .45)

def scroll(x, d, p=.085, a=.011):
    """Distance to a running wave of curls: x along, d across (0 its middle), period p."""
    u = (x/p) % 1; w = np.abs(d-a*np.sin(2*np.pi*u))*.72; up = u < .5; cx = np.where(up, .25, .75)*p; cy = np.where(up, -.15*a, .15*a); dx, dy = u*p-cx, (d-cy)*np.where(up, 1, -1); r = np.hypot(dx, dy); th = (np.arctan2(dy, dx) % (2*np.pi))/(2*np.pi); R = p*.155; q = np.abs(r-R*(1-.62*th)); return np.minimum(w, np.where(r < R*1.25, q, 9))
def spiral(x, y, cx, cy, R, turns=1.6, a0=0., hand=1):
    """Distance to one big curl about a place."""
    dx, dy = (x-cx)*hand, y-cy; r = np.hypot(dx, dy); th = (np.arctan2(dy, dx)-a0)/(2*np.pi); b = R/turns; k = (r/b-th); q = np.abs(k-np.round(k))*b; return np.where(r < R, q, 9)
def thread(c, t, dist, w, lit=None):
    """Lays gold thread of half-width w where dist is small, with its own ink."""
    c = over(c, INK*1.2, (1-step(w*1.25+.0008, w*1.25+.0018, dist))*.85); g = .62-.42*np.clip(dist/w, 0, 1)**2+.35*(noise(t.P, 34, 9)-.5)+.18*t.N[:, 1]; return over(c, gold_(t, g if lit is None else g*lit), 1-step(w-.0005, w+.0005, dist))
def band(c, t, d, w):
    """A flat gold border from an edge (d metres away) with a bright lip and a dark inner line."""
    c = over(c, INK, 1-step(w+.0012, w+.0026, d)); u = d/w; g = .42+.50*np.exp(-((u-.18)/.14)**2)-.30*step(.62, 1., u)+.34*(noise(t.P, 26, 8)-.5)+.14*t.N[:, 1]-.2*np.clip(t.hol, 0, 1); return over(c, gold_(t, g*mix(.72, 1.05, t.ao)), 1-step(w-.0007, w+.0007, d))
def silk(t, col=SILK, deep=SILKDK, v=None, seed=2, fold=1.25):
    """Silk takes light in long soft runs: bright on the ridges, sea-deep in the valleys and toward the hem."""
    b = np.broadcast_to(rgb(col), t.P.shape) if v is None else mix(rgb(col), rgb(deep), step(.15, 1.05, v)[:, None]); c = pt.cloth(t, b, 1.06, fold, .07, seed); r = np.clip(-t.hol, 0, 1); return over(c, rgb('#4fb987'), .42*step(.12, .75, r)*step(.35, .7, noise(t.P*[1, .3, 1], 14, seed+4)))
def p_lining(t): return shade(pt.cloth(t, LINING, 1., 1., .08, 5), .62+.38*t.ao)
def p_skirt(t):
    v = t.st[:, 1]; c = silk(t, v=v); d = (1-v)*t.size[1]; e = np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0]*(.62+.38*v*1.2); w = .0125; x = np.where(t.st[:, 0] < .5, t.st[:, 0], 1-t.st[:, 0])*t.size[0]*(.62+.45*v)
    q = np.minimum.reduce([spiral(x, d, .088, .105, .050, 1.7, 1.2), spiral(x, d, .062, .215, .030, 1.5, -2.2, -1), spiral(x, d, .175, .078, .033, 1.5, .4, -1), np.abs(np.hypot(x-.012, (d-.015)*.62)-.172)*1.15+9*((d < .02)|(x < .02))]); c = over(c, shade(c, np.full(len(d), .74)), (1-step(.170, .176, np.hypot(x-.012, (d-.015)*.62)))*.8); c = thread(c, t, q, .0021); m = d < .09; c = thread(c, t, np.where(x > .215, scroll(t.m[:, 0]*1.45, d-.052, .105, .011), 9), .0019); c = thread(c, t, np.minimum(np.abs(d-.026), np.where(d > .026, np.abs(e-.0235), 9)), .0012); c = thread(c, t, np.where(x > .2, np.abs(d-.079), 9), .0014); return band(c, t, np.minimum(d, e), w)
def p_tabard(t):
    v = t.st[:, 1]; c = silk(t, v=v*.8, seed=6); d = (1-v)*t.size[1]; x = (t.st[:, 0]-.5)*t.size[0]*(.66+.55*v); e = np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0]*(.66+.55*v); ax = np.abs(x); y = d
    k = (1-step(.088, .090, y-ax*.35)); c = over(c, gold_(t, .40+.3*noise(t.P, 24, 3)+.16*t.N[:, 1]), k); grid_ = np.minimum.reduce([np.abs(ax-.026), np.abs(y-.044), np.abs(y-ax*.35-.066)]); c = over(c, INK, (1-step(.0009, .0020, grid_))*k*(ax+np.abs(y-.060) > .034)); dia = ax+np.abs(y-.118)*.9; q = np.minimum.reduce([np.abs(dia-.040), np.abs(y-ax*.35-.090), spiral(x, y, np.where(x > 0, .038, -.038), .205, .026, 1.5, .5, 1), np.abs(ax-.008-.030*np.clip((y-.24)/.16, 0, 1))+9*((y < .24)|(y > .40)), np.abs(dia-.052)+9*(dia < .03)]); c = thread(c, t, q, .0021)
    jw = 1-step(.030, .0315, dia); c = over(c, INK, 1-step(.0325, .034, dia)); c = over(c, jade(t, x, y), jw); top = np.minimum(np.abs(ax*1.9+(y-t.size[1]+.075)*.9), 9)*.5; c = thread(c, t, np.where(y > t.size[1]-.24, np.minimum(np.abs(ax-(y-t.size[1]+.24)*.20), np.abs(ax-(y-t.size[1]+.20)*.20)), 9), .0018); return band(c, t, np.minimum(e, d), .0115)
def p_ribbon(t):
    v = t.st[:, 1]; c = silk(t, v=v, seed=12, fold=.9); d = (1-v)*t.size[1]; wd = t.size[0]; x = (t.st[:, 0]-.5)*wd; e = np.minimum(t.st[:, 0], 1-t.st[:, 0])*wd; ax = np.abs(x); y = (d % .15); k = (d < .32); z = np.abs(ax*1.25+np.abs(y-.075)-.058); z2 = np.abs(ax*1.25+np.abs(y-.075)-.036); q = np.where(k, np.minimum(z, z2), 9); q = np.where((d > .32), scroll(d, x, .12, .012)+9*(d > .62), q); c = thread(c, t, q, .0017); return band(c, t, np.minimum(e, d), .0085)
def p_bodice(t):
    a = t.x['ang']; a = np.where(a > np.pi, a-2*np.pi, a); aa = np.abs(a); y = t.P[:, 1]+t.floor; x = a*.13; yk = y-heart(a); c = silk(t, v=step(1.24, .98, y)*.45, seed=8, fold=1.05); c = over(c, pt.cloth(t, TEAL, 1., 1.1, .08, 14), step(-.0008, .0008, yk)); s1 = (aa-.52-.25*step(1.17, 1.24, y)*(1.24-y)*4)*.13; c = over(c, INK*1.3, line(s1, .0011)*(yk < 0)*(aa < 1.5)*.8); c = over(c, rgb('#58c090'), line(s1-.0032, .0010)*(yk < 0)*(aa < 1.5)*.35); up = (yk > .004)
    fr = np.minimum.reduce([np.abs(aa*.13-.018-(y-1.00)*.14)+9*(y > 1.155), spiral(aa*.13, y, .034, 1.168, .0150, 1.25, 3.3)]); return thread(c, t, np.where(aa < .6, fr, 9), .0019)
def heart(a):
    """Height of the bodice's upper line round the body."""
    aa = np.abs(np.angle(np.exp(1j*a))); return np.interp(aa, [0, .16, .42, .75, 1.1, 1.6, 2.3, 3.15], [1.222, 1.245, 1.272, 1.276, 1.262, 1.245, 1.250, 1.235])
def p_corset(t):
    c = pt.leather(t, LEA, 3, .3); s_ = t.st[:, 0]*t.size[0]; c = shade(c, .86+.3*t.st[:, 1]); q = np.minimum.reduce([np.abs(s_-.045-.014*t.st[:, 1]), np.abs(s_-.095), np.abs(s_-.150)]); c = over(c, INK, line(q, .0011)*.9); c = over(c, shade(np.broadcast_to(rgb('#b98d62'), t.P.shape), np.full(len(q), .95)), line(q-.0042, .0007, .6)*(np.sin(t.m[:, 1]*700) > -.1)*.7); r = t.x['rim']; c = over(c, p_gold(t), step(.45, .55, r)); return over(c, INK, line(r-.42, .08)*.9)
def p_enamel(t):
    """Jade enamel between gold scrolls, in a gold rim."""
    x, y = (t.st[:, 0]-.5)*t.size[0], t.st[:, 1]*t.size[1]; L = t.size[1]; c = jade(t, x, y); c = shade(c, .74+.34*t.st[:, 1]); ax = np.abs(x); q = np.minimum.reduce([spiral(ax, y, .030, L*.62, .0225, 1.35, 2.6), spiral(ax, y, .060, L*.42, .0165, 1.25, -.4, -1), np.abs(ax-.004-.030*np.sin(np.clip(y/L, 0, 1)*np.pi)**2)+9*(y > L*.55), np.abs(ax-.055*(1-(y/L-.25)**2*1.5))+9*(y > L*.5)]); c = thread(c, t, q, .0032); r = t.x['rim']; c = over(c, p_gold(t), step(.45, .55, r)); return over(c, INK, line(r-.42, .08)*.9)
def p_plate(t): c = p_gold(t); r = t.x['rim']; return over(c, INK, line(r-.5, .10)*.55)
def p_gemcell(t): a = t.x['core']; n = fbm(t.P, 40, 3, 7); c = mix(rgb('#0b6a55'), rgb('#37d3a4'), step(.1, .9, 1-a+.5*(n-.5))[:, None]); return over(c, rgb('#e4fff2'), np.exp(-((a-.72)/.16)**2)*step(.45, .6, n)*.55)
def p_orb(t): n = fbm(t.P+[.3*np.sin(3), 0, 0], 26, 4, 3); c = mix(rgb('#0f9c86'), rgb('#6ff0cf'), step(.35, .62, n)[:, None]); return over(c, rgb('#f2fff8'), step(.60, .72, n)*.9)
def p_trou(t): c = pt.cloth(t, TROU, 1.05, 1.25, .09, 12); a = t.x['ang']; s = np.abs(((a-np.pi/2+np.pi) % (2*np.pi))-np.pi)*.07; c = over(c, INK, line(s, .0014)*.9); return over(c, rgb('#8c6a4a'), line(s-.005, .0009)*(np.sin(t.P[:, 1]*900) > -.2)*.5)
def p_boot(t): c = pt.leather(t, '#145c44', 21, .25); v = t.st[:, 1]; c = shade(c, 1.12-.34*v); a = t.x.get('ang', v*0); s = np.abs(np.angle(np.exp(1j*(a-np.pi))))*.05; return over(c, INK, line(s, .0015)*.85)
def p_sole(t): return pt.leather(t, '#2a211b', 23, .6)
def p_bracer(t):
    c = pt.leather(t, LEA, 9, .35); v = t.st[:, 1]; d = np.minimum(v, 1-v)*t.size[1]; a = t.x['ang']; q = np.abs(np.angle(np.exp(1j*a)))*.035; z = np.abs(q-.014-.006*np.cos(v*np.pi*6)); c = over(c, INK*1.1, line(np.abs(np.angle(np.exp(1j*(a-np.pi))))*.035, .0012)); c = thread(c, t, np.where(d > .012, z, 9), .0012); return band(c, t, d, .008)

def loft(sh, name, mat, nu, nv, t0, t1, off, fold=None, a0=None, a1=None, **k):
    """Like Sheath.tube, but its two ends (t) and its lift may change round the body; a0..a1 leaves it open."""
    op = a0 is not None; a = np.linspace(a0, a1, nu) if op else np.linspace(0, 2*np.pi, nu, endpoint=False); A, V = np.meshgrid(a, np.linspace(0, 1, nv)); f = lambda x: x(A) if callable(x) else x; T = f(t0)+(f(t1)-f(t0))*V; h = fold(A/(2*np.pi), V) if fold else 0*V; o = off(A, V) if callable(off) else off; p = grid(name, mat, sh.at(A, T, o+h), not op, fold=h.ravel(), ang=A.ravel(), along=V.ravel(), **k); return face_out(p, sh.C.mean(0))

def dress(k):
    h, rig, tree, add, on, onbody = k.h, k.rig, k.tree, k.add, k.on, k.onbody; fl = h.floor
    V_, F_, _ = cut(h.v, h.tris, ~k.arm); tt = bvh(V_, F_); torso = k.torso = Sheath(tt, [(0, .80, .005), (0, .93, .0), (0, 1.08, .0), (0, 1.23, -.01), (0, 1.34, -.012), (0, 1.41, .003)], nt=64, na=96, rmax=.21, round_=12, even=4); ty = k.ty = lambda y: np.interp(y, torso.C[:, 1], np.linspace(0, 1, torso.nt)); tv = lambda f: (lambda a: ty(f(a)))
    fT = creases([(.06, .62, .20, .50, .012, .0045, .01), (.94, .62, .80, .50, .012, .0045, .01), (.30, .55, .44, .66, .014, .004, .02), (.70, .55, .56, .66, .014, .004, -.02), (.03, .78, .18, .70, .012, .004, 0), (.97, .78, .82, .70, .012, .004, 0)]); wf = lambda p: (lambda t: (setattr(t, 'floor', fl), p(t))[1])
    add(onbody(loft(torso, 'bodice', 'cloth', 48, 24, ty(.865), ty(1.405), .0075, fT, paint=wf(p_bodice), dens=1.3)))
    def lay(fy, a, off): a = np.asarray(a, float); R = torso.at(a, ty(fy(a)), off); return R, unit(R-torso.at(a, ty(fy(a)), -.06))
    def trim(nm, fy, a, w, off=.0095, th=.0045, closed=False, **q): R, N = lay(fy, a, off); return add(onbody(ribbon(nm, 'metal', R, N, w, th, closed, paint=p_gold, dens=1.1, **q)))
    full = np.linspace(0, 2*np.pi, 48, endpoint=False); trim('heart', heart, full, .0125, closed=True)
    # corset halves, gold-rimmed, laced behind
    for s in (1, -1):
        W_ = lambda S, T: (s*mix(.34+.30*T**1.3, np.pi-.07, S), ty(mix(.955+.0*S, 1.150-.020*np.sin(S*np.pi)+.030*S**2, T))); p = plate('corset', 'leather', torso.at, W_, 13, 8, .0065, .0025, .0075, off=.0095, paint=p_corset, dens=1.2); add(onbody(face_out(p, V3(0, 1.05, 0))))
    for i in range(7):
        y0 = .985+i*.027
        for s in (1, -1): q = torso.at(np.array([np.pi-.10, np.pi, np.pi+.10])[::s], ty(np.array([y0, y0+.013, y0+.026])), .0185); add(onbody(ribbon('lace', 'leather', spline(q, 6), np.repeat([[0, 0, -1.]], 6, 0), .0055, .003, paint=lambda t: pt.leather(t, '#a87f58', 4), dens=.7, ink=.3)))
    # collar: open in front, gold lipped
    ca = np.linspace(.20, 2*np.pi-.20, 40); nk = rig.pos('neck_01'); cv = np.linspace(0, 1, 7); A, V = np.meshgrid(ca, cv); fr = np.exp(-(np.angle(np.exp(1j*A))/.75)**2); y = mix(1.380-.018*fr, 1.462-.018*fr+.006*np.cos(A+np.pi), V); rx = mix(.080, .066, V**.7)+.006*V**3; C = np.stack([rx*np.sin(A), y, mix(.0, .010, V)+(rx*1.02+.002)*np.cos(A)], -1); co = face_out(grid('collar', 'cloth', C, paint=lambda t: band(pt.cloth(t, TEAL, 1.05, 1., .08, 15), t, np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0], .006), dens=1.2), V3(0, 1.40, 0)); [add(onbody(q)) for q in solid(co, .004, ('cloth', p_lining))]; ed = C[-1]; add(onbody(ribbon('colrim', 'metal', ed+[0, .001, 0], unit((ed-[0, 0, .01])*[1, 0, 1]), .008, .0045, paint=p_gold)))
    # a short silk mantle over the collarbones
    a = np.linspace(0, 2*np.pi, 44, endpoint=False); mr = [(.070, .066, 1.418, .008), (.092, .080, 1.404, .004), (.120, .094, 1.382, .0), (.146, .104, 1.352, -.004), (.158, .110, 1.318, -.008)]; M = np.stack([np.stack([rx*np.sign(np.sin(a))*np.abs(np.sin(a))**.9, y-.010*np.cos(a)**2*(i/4), cz+rz*np.cos(a)], 1) for i, (rx, rz, y, cz) in enumerate(mr)]); M = clear(spline(M.reshape(5, -1), 8).reshape(8, 44, 3), tree, .0120, 3); mt = face_out(grid('mantle', 'cloth', M, True, paint=lambda t: band(pt.cloth(t, TEAL, 1.05, 1.2, .08, 15), t, (1-t.st[:, 1])*t.size[1], .0065), dens=1.1), V3(0, 1.34, 0)); [add(onbody(q, 5)) for q in solid(mt, .004, ('cloth', p_lining))]
    # crossed cords from the collar to the heart line, and its jewel
    for s in (1, -1): a = np.linspace(.0, .62, 14)*s; fy = lambda a: np.interp(np.abs(a), [0, .2, .62], [1.335, 1.325, 1.278]); R, N = lay(fy, a, .0215); add(onbody(ribbon('cord', 'metal', R, N, .0075, .004, paint=p_gold)))
    for s in (1, -1): a = np.array([.0, .06, .13, .20, .27])*s; R = np.stack([torso.at(x_, ty(y_), .0215+.005*i/4) for i, (x_, y_) in enumerate(zip(a, (1.335, 1.350, 1.365, 1.376, 1.384)))]); add(onbody(ribbon('cord2', 'metal', spline(R, 8), np.repeat([[0, .3, 1.]], 8, 0), .0075, .004, paint=p_gold)))
    k.girdle = []
    def at(a, y, off): p = torso.at(np.array(float(a)), ty(y), off); return p, unit(p-torso.at(np.array(float(a)), ty(y), -.06))
    k.at = at; p, n = at(0, 1.335, .022); jewel(k, p, unit(n+[0, .2, 0]), V3(0, 1, 0), .022, .032, 'spine_03'); p, n = at(0, 1.222, .013); jewel(k, p, n, V3(0, 1, 0), .010, .016, 'spine_02', False); p, n = at(0, 1.176, .013); jewel(k, p, n, V3(0, 1, 0), .021, .034, 'spine_02')
    # girdle: leather belt, gold hip plates with jade eyes, a pointed clasp
    R, N = lay(lambda a: .945-.006*np.cos(a), full, .018); add(onbody(ribbon('belt', 'leather', R, N, .046, .006, True, paint=lambda t: band(pt.leather(t, LEA, 28), t, np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0], .0075), dens=1.2)))
    for s in (1, -1):
        for nm, a0, a1, y1, y0, o, z in (('hipA', .30, 1.28, lambda S: .968-.012*S, lambda S: .905-.040*S, .026, 0), ('hipB', .62, 2.15, lambda S: .915-.030*np.sin(S*np.pi), lambda S: .872-.062*np.sin(S*np.pi)**.8, .020, 1)):
            W_ = lambda S, T: (s*mix(a0+.10*(1-np.abs(2*T-1)), a1-.14*(1-np.abs(2*T-1))*0, S), ty(mix(y0(S), y1(S), T))); add(on(face_out(plate(nm, 'metal', torso.at, W_, 12, 7, .007, .003, .007, off=o, crown=.006, paint=p_plate if z == 0 else p_enamel, dens=1.1), V3(0, .9, 0)), ('pelvis', 1.)))
        p, n = at(s*1.02, .900, .040); cab(k, p, n, .027, 'pelvis'); p, n = at(s*1.72, .872, .034); cab(k, p, n, .015, 'pelvis')
    cl = lambda a, t, off: V3(0, .934, 0)+np.stack([np.asarray(a), np.asarray(t), 0*np.asarray(a)], -1)+np.stack([0*np.asarray(a), 0*np.asarray(a), at(0, .934, 0)[0][2]+.030-np.asarray(a)**2*3.2-.10*np.abs(np.asarray(t))+np.asarray(off)], -1)
    for sc, o, pn in ((1., 0, p_plate), ):
        W_ = lambda S, T: ((S-.5)*.118*(1-.30*np.abs(2*T-1)), (T-.5)*.070+.022*(1-np.abs(2*S-1))*np.where(T > .5, 1, -1)*np.abs(2*T-1)); add(on(face_out(plate('clasp', 'metal', cl, W_, 11, 7, .007, .003, .006, off=o, paint=pn, dens=1.4), V3(0, .93, 0)), ('pelvis', 1.)))
    jewel(k, cl(0., 0., .010), V3(0, 0, 1), V3(0, 1, 0), .027, .043, 'pelvis')
    # behind: a jade clasp where the streamers begin
    p, n = at(np.pi, .945, .028); jewel(k, p, n, V3(0, 1, 0), .034, .034, 'pelvis')

def jewel(k, c, n, up, w, hh, bone, gem=True):
    """A cut jade diamond in a gold setting."""
    R = frame(n, up); sh = lambda a: 1/(np.abs(np.cos(a))/w+np.abs(np.sin(a))/hh); k.add(k.on(ring('setting', 'metal', c, R, 1., min(w, hh)*.22, .0065, 24, lambda a: sh(a)*.84, paint=p_gold, dens=1.8), bone)); a = np.arange(4)*np.pi/2+1e-6; r0, r1 = sh(a)*.70, sh(a)*.36; ring_ = lambda r, z: np.stack([r*np.cos(a), r*np.sin(a), 0*a+z], 1); V = np.concatenate([ring_(r0, .001), ring_(r1, .0075)]); F = np.array([(i, (i+1) % 4, (i+1) % 4+4, i+4) for i in range(4)]+[(4, 5, 6, 7)]); g = Part('gem', 'crystal' if gem else 'metal', V, F, paint=p_facet if gem else p_gold, crease=10, ink=0, dens=1.8, facet=np.r_[np.zeros(4), np.ones(4)]); k.add(k.on(g.move(R, c), bone))
def p_facet(t): f = t.x['facet']; c = mix(rgb('#0c7a5e'), rgb('#3fdcaa'), (f*.7+.3*fbm(t.P, 60, 3, 3))[:, None]); return over(c, rgb('#dffff0'), step(.55, .7, t.N[:, 1]*.5+.5*noise(t.P, 90, 2)+f*.15)*.5)
def cab(k, c, n, r, bone):
    """A round polished jade in a gold cup."""
    R = frame(n); a = np.linspace(0, 2*np.pi, 20, endpoint=False); z = ((1, 0), (.97, .22), (.80, .42), (.48, .56), (.02, .62)); G = np.stack([np.stack([r*np.cos(a)*q, r*np.sin(a)*q, 0*a+r*h_], 1) for q, h_ in z]); p = face_out(grid('cab', 'crystal', G, True, paint=p_gemcell, dens=1.7, ink=0), V3(0, 0, -.2)); p.X['core'] = np.repeat([0, .25, .55, .8, 1.], 20); k.add(k.on(p.move(R, c), bone)); k.add(k.on(ring('cup', 'metal', c-np.asarray(n)*.003, R, r*1.13, r*.20, r*.30+.003, 24, paint=p_gold, dens=1.4), bone))

def arms(k):
    h, rig, tree, add, on, onbody = k.h, k.rig, k.tree, k.add, k.on, k.onbody; k.ribbons = []
    for s, sd in ((1, '_l'), (-1, '_r')):
        sh, el, wr = (rig.pos(n+sd) for n in ('upperarm', 'lowerarm', 'hand')); ax = unit(wr-el); ua = Sheath(tree, [mix(sh, el, -.06), mix(sh, el, .5), mix(sh, el, 1.04)], ref=V3(s*.8, .5, .0), nt=32, na=40, rmax=.085, round_=3, even=3); fa = Sheath(tree, [mix(el, wr, .06), mix(el, wr, .55), mix(el, wr, .98)], ref=-s*rig.W[rig.i('lowerarm'+sd)][:, 0], nt=32, na=48, rmax=.07, round_=2, even=3)
        # bare forearm and hand in one piece
        nm = rig.names; m = (h.v[:, 0]*s > 0)&np.array([nm[d].endswith(sd) and nm[d].startswith(('lowerarm', 'upperarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')) for d in k.dom])&((h.v-el)@ax > -.035); V, F, ix = cut(h.v, h.tris, m); hnd = (V-wr)@ax > .005; p = Part('arm'+sd, 'skin', V, F, paint=p_arm, dens=1.5, ink=.7); p.W = k.W[ix]; unwrap(p, angle=75); add(p)
        fS = creases([(.10, .1, .35, .5, .05, .005, .03), (.6, .05, .85, .45, .05, .005, -.03), (.3, .5, .7, .75, .05, .006, .04), (.8, .55, 1.15, .8, .05, .006, -.03), (.05, .95, .2, .55, .04, .006, 0), (.45, 1., .5, .6, .04, .006, 0)])
        bell = lambda A, v: .007+.030*step(.45, 1, v)**1.3+.012*step(.6, 1, v)*np.cos(A-np.pi); sl = loft(ua, 'sleeve'+sd, 'cloth', 24, 11, .0, lambda A: .93+.05*np.cos(A), bell, fS, paint=lambda t: band(silk(t, v=t.st[:, 1]*.5, seed=20), t, (1-t.st[:, 1])*t.size[1], .0095), dens=1.1); [add(onbody(q, 4)) for q in solid(sl, .0045, ('cloth', p_lining))]
        a = np.linspace(0, 2*np.pi, 24, endpoint=False); R = ua.at(a, .44, .0135); add(onbody(ribbon('armlet', 'metal', R, unit(R-ua.at(a, .44, -.04)), .013, .004, True, paint=p_gold)))
        br = loft(fa, 'bracer'+sd, 'leather', 24, 9, .40, .93, lambda A, v: .0065+.007*(1-v)**2+.0015*np.sin(v*np.pi), paint=p_bracer, dens=1.5); [add(onbody(q)) for q in solid(br, .004, ('leather', p_sole))]
        for t_, w, o in ((.415, .011, .0135), (.925, .011, .0085)): R = fa.at(a, t_, o); add(onbody(ribbon('bangle', 'metal', R, unit(R-fa.at(a, t_, -.03)), w, .0045, True, paint=p_gold)))
        c = fa.at(np.array(0.), np.array(.64), .0095); n = unit(c-fa.at(np.array(0.), np.array(.64), -.04)); jewel(k, c, n, ax, .015, .026, 'lowerarm'+sd)
        fd = unit(rig.pos('middle_01'+sd)-wr); do = -s*rig.W[rig.i('hand'+sd)][:, 0]; c, nn, *_ = tree.find_nearest(Vector(mix(wr, rig.pos('middle_01'+sd), .62)+do*.03)); jewel(k, np.array(c)+do*.002, do, fd, .0095, .014, 'hand'+sd)
        # the long ribbon from the sleeve's lower edge
        nu, nv = 7, 24; L = .80; u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv)); top = ua.at(np.pi+u*1.25, .93+.05*np.cos(np.pi+u*1.25), .046+0*u); c0 = top[0, nu//2]; wd = unit(V3(s*.42, 0, -.9)); e_ = np.sign((top[0, -1]-top[0, 0])@wd); w_ = .090*(1-.20*v)*(1-.0*v); cut_ = (.075*(1-np.abs(u)))*step(.5, 1, v); drop = v*(L-.075)+cut_; X = c0+np.stack([s*(.015*v+.010*np.sin(v*5)), -drop, -.03*v+.012*np.sin(v*6+.7)], -1)+(u*w_*e_)[..., None]*wd+np.cross(wd, [0, 1, 0])*(.008*np.sin(u*2.4+v*7)*step(0, .3, v))[..., None]; b = step(0, .16, v)[..., None]; X = (top-[0, .0, 0]+np.stack([0*v, -drop, 0*v], -1))*(1-b)+X*b
        r_ = grid('ribbon', 'cloth', X, paint=p_ribbon, dens=1.15, u=u.ravel()*.5+.5, v=v.ravel()); r_ = face_out(r_, c0-V3(s*.3, .3, -.1)); k.ribbons.append((r_, s, sd, X[:, nu//2], ua))
        # pauldron: a flared shell over a second, smaller one
        up = unit(V3(s*.62, .78, .0)); out = unit(V3(s*.80, -.60, .0)); Z = V3(0, 0, 1); RR = np.stack([out, unit(np.cross(Z, out))*np.sign(np.cross(Z, out)@up), Z], 1); pc = sh+V3(-s*.012, -.020, -.004); dm = dome(pc, RR, (.083, .074, .082))
        def shell(l0, l1, w, bow): return lambda S, T: (lambda X, Y: (np.arctan2(Y, X), np.hypot(X, Y)))((l0+(l1-l0)*T)+bow*(1-(2*S-1)**2)*T-.5*bow*(1-T)*(1-(2*S-1)**2), (S-.5)*w*(.72+.42*T)) 
        dd = lambda a, t, off: dm(np.pi/2-np.asarray(a), t, off)
        for nm_, l0, l1, w, bow, o, fl, cw in (('pauldronB', .10, .46, .78, .12, .004, .020, .50), ('pauldronA', -.34, .25, .96, .19, .016, .050, .72)):
            add(on(face_out(plate(nm_+sd, 'metal', dd, shell(l0, l1, w, bow), 11, 9, .0075, .003, .0095, off=o, bump=lambda S, T, fl=fl: fl*T**2.6*(.55+.45*(1-(2*S-1)**2))+.10*fl*(1-T)**3, paint=p_enamel, dens=1.35), pc), ('upperarm'+sd, 1-cw), ('clavicle'+sd, cw)))

def legs(k):
    h, rig, add, on, onbody = k.h, k.rig, k.add, k.on, k.onbody; k.leg = {}
    for s, sd in ((1, '_l'), (-1, '_r')):
        th, kn, an = (rig.pos(n+sd) for n in ('thigh', 'calf', 'foot')); V, F, _ = cut(h.v, h.tris, (h.v[:, 0]*s > .001)&~k.arm); leg = k.leg[sd] = Sheath(bvh(V, F), [th+V3(s*.005, .03, .0), mix(th, kn, .5)+V3(0, 0, .01), kn+V3(0, 0, -.004), mix(kn, an, .5)+V3(0, 0, -.022), an+V3(0, .012, -.012)], nt=64, na=64, rmax=.13, round_=2, even=3)
        fL = creases([(.05, .75, .30, .62, .018, .005, .02), (.95, .76, .70, .63, .018, .005, -.02), (.02, .55, .25, .45, .016, .004, .02), (.30, .25, .05, .40, .020, .005, 0), (.75, .30, .95, .50, .020, .005, 0), (.1, .95, .4, .88, .016, .005, .02), (.9, .96, .6, .88, .016, .005, -.02)]); add(onbody(loft(leg, 'trousers'+sd, 'cloth', 22, 14, .02, .56, .0065, fL, paint=p_trou)))
        cuff = lambda A: .470-.062*np.exp(-(np.angle(np.exp(1j*A))/.42)**2)+.012*np.cos(A+np.pi); fB = creases([(.1, .55, .4, .62, .03, .004, .02), (.6, .7, .95, .6, .03, .004, .02), (.3, .86, .7, .92, .03, .005, .02), (.8, .93, 1.2, .88, .03, .004, .02), (.1, .16, .4, .22, .03, .003, .02), (.6, .2, .9, .15, .03, .003, .02)])
        bt = loft(leg, 'boot'+sd, 'leather', 24, 17, cuff, .995, lambda A, v: .0095+.006*(1-step(0, .18, v))+.004*step(.85, 1, v), fB, paint=p_boot); add(onbody(bt)); a = np.linspace(0, 2*np.pi, 32, endpoint=False); R = leg.at(a, cuff(a), .0165); add(onbody(ribbon('bootrim', 'metal', R, unit(R-leg.at(a, cuff(a), -.05)), .0125, .005, True, paint=p_gold)))
        an_ = .885; R = leg.at(a[::2], an_+.014*np.cos(a[::2]), .0125); add(onbody(ribbon('anklet', 'metal', R, unit(R-leg.at(a[::2], an_, -.05)), .012, .0045, True, paint=p_gold)))
        shin = lambda a, t, off: leg.at(a, .535+t*.30, off); add(onbody(face_out(plate('shin'+sd, 'metal', shin, lambda S, T: ((S-.5)*2*(.62-.40*T), T-.10*(1-np.abs(2*S-1))*(1-T)+.10*(1-np.abs(2*S-1))*T), 8, 9, .006, .0025, .0075, off=.0115, bump=lambda S, T: .006*np.exp(-np.abs(S-.5)/.12), paint=p_enamel, dens=1.1), leg.C.mean(0))))
        gar = lambda a: .255-.045*np.exp(-(np.angle(np.exp(1j*a))/.5)**2); R = leg.at(a, gar(a), .0105); add(onbody(ribbon('garter', 'leather', R, unit(R-leg.at(a, gar(a), -.05)), .024, .005, True, paint=lambda t: band(pt.leather(t, LEA, 33), t, np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0], .0052)))); p = leg.at(np.array(0.), np.array(.212), .016); jewel(k, p, unit(p-leg.at(np.array(0.), np.array(.212), -.05)), V3(0, 1, 0), .013, .019, 'thigh'+sd)
        # the foot: slim, pointed, gold at the toe
        fy = h.floor+.017; fd = unit((rig.pos('ball'+sd)-an)*[1, 0, 1]); fx = np.cross([0, 1, 0], fd); sec = spline(np.array([(-.060, .004, .075, .030), (-.056, .024, .098, .010), (-.036, .0300, .122, .0), (.0, .0310, .126, .0), (.045, .0310, .098, .0), (.090, .0335, .070, .0), (.126, .0355, .053, .0), (.158, .0305, .044, .001), (.186, .0205, .037, .004), (.206, .0105, .033, .011), (.220, .0015, .032, .022)]), 21); a = np.linspace(0, 2*np.pi, 22, endpoint=False); ca, sa = np.cos(a), np.sin(a)
        def last(g=0.): return np.stack([an*[1, 0, 1]+fd*(z+.002+(g if z > .2 else 0))+fx*((w_+g)*np.sign(sa)*np.abs(sa)**.8+s*.004*np.sin(np.clip(z/.2, 0, 1)*np.pi))[:, None]+np.outer(fy+(tp+bt_)/2+((tp-bt_)/2+g)*np.where(ca > 0, np.abs(ca)**1.15, -np.abs(ca)**.45), [0, 1, 0]) for z, w_, tp, bt_ in sec])
        def two_(p): z = (p.V-rig.pos('ball'+sd))@fd; w = step(-.02, .03, z); return on(p, ('foot'+sd, 1-w), ('ball'+sd, w))
        B = last(); add(two_(face_out(grid('foot'+sd, 'leather', B, True, paint=p_boot, ang=np.tile(a, 21)+np.pi), B.mean((0, 1))))); cp = last(.0032)[13:]; edge = np.exp(-((ca-1)/.5)**2)*.018; cp[0] -= fd*edge[:, None]; cp[0] = B[13]*.4+cp[0]*.6-fd*edge[:, None]*.2; add(two_(face_out(grid('toe'+sd, 'metal', cp, True, paint=p_gold), cp.mean((0, 1)))))
        m_ = np.linspace(-1, 1, 15); zz = np.sin(m_*np.pi/2)*.139+.079; hw = np.interp(zz, sec[:, 0], sec[:, 1])*1.05+.0015; hw[0] = hw[-1] = .006; arc = np.interp(zz, [-.07, -.01, .0, .05, .09, .14, .24], [0, 0, .016, .014, .0, .0, .012]); E_ = lambda q, y, sg: an*[1, 0, 1]+np.outer(zz*q+.079*(1-q)+.002, fd)+np.outer(hw*q*sg+s*.004*np.sin(np.clip(zz/.2, 0, 1)*np.pi), fx)+np.outer(h.floor+y, [0, 1, 0]); rim_ = lambda q, y: np.concatenate([E_(q, y, 1), E_(q, y, -1)[::-1]]); z0 = np.zeros(15); add(two_(face_out(grid('sole'+sd, 'leather', np.stack([rim_(.93, z0+.027), rim_(.99, z0+.023), rim_(1.0, arc*.6+.012), rim_(.99, arc), rim_(.2, arc+.001)]), True, paint=p_sole, crease=45))))

def skirts(k):
    h, rig, add = k.h, k.rig, k.add
    def panel(name, p0, p1, hem, y0, rows, cols, fold, paint, flare=1.):
        u, v = np.meshgrid(np.linspace(0, 1, cols), np.linspace(0, 1, rows)); ph = mix(p0(v), p1(v), u); y = y0+(hem(u)-y0)*v; Y = [.10, .30, .55, .78, .88, .95]; rx = np.interp(y, Y, [.345*flare, .300*flare, .252*flare, .216, .201, .182]); rz = np.interp(y, Y, [.325*flare, .275*flare, .222*flare, .176, .154, .140]); fo = fold(u, v) if fold else 0*u; X = np.stack([rx*np.sin(ph), y, rz*np.cos(ph)-.010*v], -1)+np.stack([np.sin(ph), 0*ph, np.cos(ph)], -1)*fo[..., None]; p = face_out(grid(name, 'cloth', X, paint=paint, dens=1.1, fold=fo.ravel()), V3(0, .6, 0)); p.X['u'], p.X['v'] = u.ravel(), v.ravel(); p.shape = (rows, cols); return p
    fS = creases([(.045+.101*i, .0, .030+.105*i, 1.35, .019, .026+.006*(i % 2), .006*(-1)**i) for i in range(10)], False); sb = panel('skirt', lambda v: .80-.16*v, lambda v: 2*np.pi-.80+.16*v, lambda u: .235+.050*np.cos(u*6*np.pi)*.35-.125*(np.exp(-((u-.03)/.07)**2)+np.exp(-((u-.97)/.07)**2)), .925, 21, 51, fS, p_skirt)
    fT = creases([(.22, .0, .16, 1.3, .07, .010, 0), (.78, 0, .84, 1.3, .07, .010, 0), (.5, .1, .5, 1.3, .08, .007, 0)], False); tb = panel('tabard', lambda v: -.30-.06*v, lambda v: .30+.06*v, lambda u: .245-.070*(1-np.abs(2*u-1)), .925, 17, 9, fT, p_tabard, .96)
    lt = [q for q in k.P if q.name.startswith('trousers')]; lt = bvh(np.concatenate([lt[0].V, lt[1].V]), np.concatenate([lt[0].tris(), lt[1].tris()+len(lt[0].V)])); sb.V = clear(sb.V, lt, .012); tb.V = clear(tb.V, lt, .012); k.sheets = [(sb, 'gown', [i/8 for i in range(9)], 5), (tb, 'tab', [.12, .88], 4)]
    # two streamers fall from the clasp behind
    k.tails = []; p, n = k.at(np.pi, .935, .036)
    for s in (1, -1): nu, nv = 5, 18; u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv)); w = mix(.018, .050, step(0, .35, v)); L = .74 if s > 0 else .64; drop = v*(L-.05)+.05*(1-np.abs(u))*step(.5, 1, v); X = p+np.stack([s*(.012+.085*v)+u*w, -drop, -.02-.175*v**.8-.010*np.sin(v*7+s)+.006*np.cos(u*2)], -1); q = grid('streamer', 'cloth', X, paint=p_ribbon, dens=1.1, u=u.ravel()*.5+.5, v=v.ravel()); k.tails.append((face_out(q, V3(0, .6, 0)), s, X[:, nu//2]))

def jewels(k):
    """Pins and leaves in her hair, drops at her ears, the astrolabe orbs."""
    add, on, rig, cy = k.add, k.on, k.rig, k.E[1]; B, bd = k.bun, k.bd; X = unit(np.cross([0, 1, 0], bd)); Y = np.cross(bd, X)
    def horn(P, r, out, mat='metal', paint=p_gold, n=12, thick=.6): q = lock('horn', mat, P, r, out, thick, n, paint=paint, dens=1.5); q.X['edge'] = q.X['edge']*.6; add(on(q, 'Head'))
    # a rising sun behind the bun: seven rays on an arc, jade at their feet
    d_ = lambda t: Y*np.cos(t)+X*np.sin(t); C = B+bd*.016; th = np.linspace(-1.62, 1.62, 24); R = C+np.array([d_(t) for t in th])*.066; w = .013*(1-.55*np.abs(np.linspace(-1, 1, 24))**2); add(on(ribbon('comb', 'metal', R, np.array([bd+d_(t)*.35 for t in th]), w, .006, False, paint=p_gold, dens=1.5), 'Head'))
    for q, l in zip((-1.38, -.94, -.47, 0, .47, .94, 1.38), (.026, .042, .058, .076, .058, .042, .026)): d = d_(q); p = C+d*.069; horn([p, p+d*l*.35, p+d*l*.75, p+d*l], [.007, .0125+l*.05, .009, .0006], unit(bd+d*.2), 'crystal', lambda t: mix(rgb('#a8752c'), rgb('#f0cf7e'), step(0, 1, t.st[:, 1])[:, None]), thick=.42)
    for q in (-.70, 0, .70): d = d_(q); jewel(k, C+d*.066+bd*.005, unit(bd+d*.3), d, .008 if q else .011, .012 if q else .017, 'Head', False)
    a = np.linspace(0, 2*np.pi, 28, endpoint=False); R = B+bd*.004+np.outer(np.cos(a), X)*.058+np.outer(np.sin(a), Y)*.058; add(on(ribbon('bunband', 'metal', R, unit(R-B), .011, .005, True, paint=p_gold), 'Head'))
    for s, a0 in ((1, 52), (-1, -58)):  # jade leaves laid over the temples
        for i, (da, e, l, w) in enumerate(((0, 42, .070, .030), (16, 30, .058, .024)) if s > 0 else ((0, 40, .062, .026),)):
            d0 = k.way(a0+s*da, e); d1 = unit(d0+unit(bd-d0*(d0@bd))*.62); P = [k.ray(unit(mix(d0, d1, t)), .030-.004*i) for t in (0, .33, .66, 1)]; o = unit(P[1]-k.O); horn(P, [.001, w, w*.86, .001], o, 'crystal', lambda t: over(p_jade(t), rgb('#0b4a3e'), line(t.st[:, 0]-.5, .03)*0), 10, .30); horn([p-o*.003 for p in P], [.004, w*1.32, w*1.20, .004], o, 'metal', p_gold, 10, .22)
    for s, hs in ((1, 'L'), (-1, 'R')):
        V = k.h.v; m = (np.abs(V[:, 0]) > .060)&(V[:, 0]*s > 0)&(np.abs(V[:, 1]-cy+.045) < .03)&(V[:, 2] < .05)&(V[:, 2] > -.02); q = V[m]; lobe = q[np.argmin(q[:, 1]-.6*np.abs(q[:, 0]))] if m.any() else V3(s*.07, cy-.05, .02); k.lobe = lobe; c = lobe+V3(s*.004, -.004, .002); add(on(box('stud', 'metal', c, np.eye(3), (.007, .007, .007), .002, paint=p_gold), 'Head')); horn([c-V3(0, .004, 0), c-V3(-s*.002, .016, 0), c-V3(-s*.003, .030, .001), c-V3(-s*.003, .046, .002)], [.003, .014, .016, .0008], (s, 0, .2), 'crystal', p_jade, 10, .55)
    # orbs on bones of their own; the game sends them round her
    for i in range(3):
        a = i*2*np.pi/3+.5; c = V3(np.sin(a)*.62, 1.12+.1*np.cos(a*2), np.cos(a)*.62-.02); rig.add(f'orbit_{i}', None, c); r = .040; th = np.linspace(.001, np.pi-.001, 9); ph = np.linspace(0, 2*np.pi, 14, endpoint=False); G = np.array([c+r*np.stack([np.sin(t)*np.sin(ph), 0*ph+np.cos(t), np.sin(t)*np.cos(ph)], 1) for t in th]); k.orbs.append((face_out(grid('orb', 'glow', G, True, paint=p_orb, dens=.9, ink=0), c), i))
        for n, rr in ((V3(.35, 1, .1), .060), (V3(1, .25, -.5), .068)): k.orbs.append((ring('orbring', 'metal', c, frame(unit(n)), rr, .0042, .0042, 26, paint=p_gold, dens=.6, ink=.3), i))

def springs(k):
    """Chains for all that swings; fills in the weights of what hangs on them."""
    rig, H, cy = k.rig, k.hair, k.E[1]
    for c, s in ((0, 1), (2, -1)):
        P = [(s*.083, cy-.02, .088), (s*.080, cy-.075, .088), (s*.082, cy-.125, .094), (s*.086, cy-.170, .100)]
        for r in range(3): rig.add(f'sp_hair_{c}_{r}', 'Head' if r == 0 else f'sp_hair_{c}_{r-1}', P[r], frame_y(V3(*P[r+1])-P[r]))
        rig.add(f'sp_hair_{c}_end', f'sp_hair_{c}_2', P[3], frame_y(V3(*P[3])-P[2]))
    nz = -.075; P = [(0, cy-.045, nz), (0, cy-.095, nz-.012), (0, cy-.150, nz-.035)]
    for r in range(2): rig.add(f'sp_nape_0_{r}', 'Head' if r == 0 else 'sp_nape_0_0', P[r], frame_y(V3(*P[r+1])-P[r]))
    rig.add('sp_nape_0_end', 'sp_nape_0_1', P[2], frame_y(V3(*P[2])-P[1]))
    W = k.W
    def chain(group, c, P, parent):
        n = len(P)-1
        for r in range(n): rig.add(f'sp_{group}_{c}_{r}', parent if r == 0 else f'sp_{group}_{c}_{r-1}', P[r], frame_y(P[r+1]-P[r]))
        rig.add(f'sp_{group}_{c}_end', f'sp_{group}_{c}_{n-1}', P[n], frame_y(P[n]-P[n-1]))
    def strip(p, group, c, rows, parent, hold):
        """Weights for a ribbon on one chain."""
        v = p.X['v']; r = np.clip((v-hold)/(1-hold), 0, 1)*rows-.5; r0 = np.floor(r).astype(int); g = r-r0; top = 1-step(hold*.2, hold*1.3, v); w = np.zeros((len(v), len(rig.names)))
        for b, a in ((0, 1-g), (1, g)): np.add.at(w, (np.arange(len(v)), np.array([rig.i(f'sp_{group}_{c}_{q}') for q in np.clip(r0+b, 0, rows-1)])), a*(1-top))
        return w+(blend(rig, len(v), (parent, 1.)) if isinstance(parent, str) else pad(parent, rig))*top[:, None]
    for p, s, sd, mid_, ua in k.ribbons:
        at = lambda v: np.stack([np.interp(v, np.linspace(0, 1, len(mid_)), mid_[:, q]) for q in range(3)], -1); chain('ribbon', 0 if s > 0 else 2, [at(v) for v in np.linspace(.06, 1, 7)], 'upperarm'+sd); p.W = strip(p, 'ribbon', 0 if s > 0 else 2, 6, transfer(p.V, k.h.v, k.h.tris, W, k.tree)*0+blend(rig, len(p.V), ('upperarm'+sd, .55), ('lowerarm'+sd, .45))[:, :W.shape[1]], .07)
    for p, s, mid_ in k.tails: at = lambda v: np.stack([np.interp(v, np.linspace(0, 1, len(mid_)), mid_[:, q]) for q in range(3)], -1); chain('ribbon', 4 if s > 0 else 6, [at(v) for v in np.linspace(.04, 1, 6)], 'pelvis'); p.W = strip(p, 'ribbon', 4 if s > 0 else 6, 5, 'pelvis', .05)
    for p, g, us, rows in k.sheets:
        q = p.V.reshape(*p.shape, 3)
        for c, u in enumerate(us): chain(g, c, [q[int(round(v*(p.shape[0]-1))), int(round(u*(p.shape[1]-1)))] for v in np.linspace(.08, 1, rows+1)], 'pelvis')
        uu = p.X['u'] if g == 'gown' else np.clip((p.X['u']-.12)/.76, 0, 1); p.W = sheet_weights(rig, g, len(us), rows, uu, p.X['v'], 'pelvis', .09)
    for p, t_ in [(a[0], .0130) for a in k.sheets]+[(a[0], .0060) for a in k.ribbons+k.tails]: k.P.extend(solid(p, t_, ('cloth', p_lining)) if p.name in ('skirt', 'tabard') else solid(p, t_, ('cloth', lambda t: shade(band(pt.cloth(t, TEAL, 1., 1., .08, 5), t, np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0], .0085), .72+.3*t.ao))))
    for p, i in k.orbs: k.add(k.on(p, f'orbit_{i}'))
    for p in H:
        y = p.V[:, 1]; g = getattr(p, 'grp', None)
        if g in ('l', 'r'): c = 0 if g == 'l' else 2; a, b, d = (step(cy+u, cy+v, y) for u, v in ((.01, -.05), (-.05, -.10), (-.10, -.15))); p.W = blend(rig, len(y), ('Head', 1-a), (f'sp_hair_{c}_0', a*(1-b)), (f'sp_hair_{c}_1', a*b*(1-d)), (f'sp_hair_{c}_2', a*b*d))
        elif g == 'n': a, b = step(cy-.04, cy-.09, y), step(cy-.08, cy-.13, y); p.W = blend(rig, len(y), ('Head', 1-a), ('sp_nape_0_0', a*(1-b)), ('sp_nape_0_1', a*b))
        else: k.on(p, 'Head')
        k.add(p)

def build():
    k = Kit(); k.orbs, k.ribbons, k.tails, k.sheets = [], [], [], []; head(k)
    if ONLY != 'head': dress(k); arms(k); legs(k); skirts(k)
    jewels(k); springs(k)
    for p in k.P: p.W = pad(p.W, k.rig); p.V = p.V-[0, k.h.floor, 0]
    for q in k.rig.P[1:]: q -= [0, k.h.floor, 0]
    return k.P, k.rig, k.h

if __name__ == '__main__':
    import time; T0 = time.time(); look.clear(); P, rig, h = build(); print('built', round(time.time()-T0, 1), 's', len(P), 'parts', sum(len(p.tris()) for p in P), 'triangles', len(rig.names), 'bones'); pt.occlusion(P, 10 if Q else 48, .16); print('light', round(time.time()-T0, 1)); S = 1024 if Q else 2048
    img = pt.sheet(P, S, 1 if Q else 2); out = os.environ.get('OUT', '.'); tex = pt.save(img, f'{out}/sera_base.webp', 92); print('painted', round(time.time()-T0, 1)); glb.figure(f'{out}/sera_raw.glb', 'sera', P, rig, tex); print('done', round(time.time()-T0, 1))

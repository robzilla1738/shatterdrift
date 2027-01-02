"""Vane, the Lightning Runner: tousled hair tipped cyan, brass goggles, a tall lit collar, two arc pistols and a spark cell on his back."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from lib import *
import paint as pt, glb, look
from paint import line, over, shade
NAVY, SILVER, SHIRT, TROU, LEA, BLACK, BRASS, COPPER, STEEL, SKIN = '#26314e', '#65738b', '#7f8490', '#2d303c', '#48352e', '#252730', '#856a45', '#74382a', '#454e5d', '#dab1a0'
FLOOR = [0.]; INK = rgb('#12141c'); CY0, CY1, CY2 = '#0a5f86', '#22c4f0', '#d2fbff'
Q = os.environ.get('QUICK'); ONLY = os.environ.get('ONLY', '')
turn = lambda t: np.arctan2(t.x['sa'], t.x['ca'])  # the angle round a sleeve, sound across its join
sg = np.sign; tone = lambda t, c: np.broadcast_to(rgb(c) if isinstance(c, str) else c, t.P.shape)

def figure():
    m = 'macrodetails/'; A = '-averagemuscle-averageweight'; e = 'expression/'
    h = body.Human({m+'caucasian-male-young': .78, m+'asian-male-young': .17, m+'african-male-young': .05, m+'universal-male-young'+A: .62, m+'universal-male-young-maxmuscle-averageweight': .38, m+f'proportions/male-young{A}-idealproportions': .9, e+'MouthRightPullUp': .72, e+'MouthRightPullSide': .25, e+'MouthLeftPullUp': .22, e+'MouthLeftPullSide': .10, e+'RightCheekUp': .20, e+'CheeksSuck': .25, e+'LeftBrowDown': .25, e+'RightOuterBrowUp': .3}, 1.78)
    body.style_face(h, eye=1.50, eye_up=.002, skull=1.10, lips=.66, mouth=1.0, jaw=.93, chin=.98, nose=.80, neck=.93, tilt=.06, cheek=.0008); y = h.v[:, 1]; E = h.j('eye.L____head'); low = np.clip((E[1]+.02-y)/.05, 0, 1)*np.clip((y-E[1]+.19)/.05, 0, 1); h.v[:, 0] *= 1-.055*low*(np.abs(h.v[:, 0]) < .12); [body.scale_hands(h, 1.12, s) for s in 'LR']; h.floor = -body.stretch_legs(h, 1.07)-.020; return h

# ---- painters ----------------------------------------------------------------------------------------------------
def p_navy(t, base=NAVY, seed=2):
    """Waxed navy hide: fine grain, lifted ridges, cool hollows."""
    c = pt.cloth(t, base, 1.0, 1.15, .10, seed); g = noise(t.P, 900, seed); return shade(c, 1+.07*(g-.5))
def seam(c, d, w=.0013, side=1):
    """An inked seam at distance d (metres) with a lit lip and a row of stitches beside it."""
    c = over(c, INK, line(d, w)*.9); return over(c, shade(c, np.full(len(d), 1.5)), line(d-side*.0036, .0009)*.6)
def p_jacket(t):
    c = p_navy(t); a = t.x['ang']; y = t.P[:, 1]; v = t.x['v']; u = t.x['u']; c = shade(c, mix(1.16, .84, step(.05, .95, v))); R = .15
    c = seam(c, (np.abs(np.abs(a)-1.62)+.05*np.sin(v*3))*R); k = np.abs(a) > 1.7; z = (np.pi-np.abs(a))*R
    c = over(c, shade(c, np.full(len(a), .80)), ((z < .095-.10*v)&k)*1.)  # a darker back panel that narrows to the waist
    c = np.where(k[:, None], seam(c, z-.095+.10*v), c); hem = (1-v)*t.size[1]; r = np.abs((a*R/.0068) % 1-.5)*2
    b = over(shade(c, .72+.5*r), INK, 1-step(.06, .2, r)*.9-.1); c = over(c, b, 1-step(.030, .0315, hem)); c = over(c, INK, line(hem-.0315, .0016)); return c
def p_lining(t): return pt.cloth(t, '#1b2436', .9, 1, .08, 5)
def p_sleeve(t):
    c = p_navy(t, seed=7); a = turn(t); q = t.x['along']; c = shade(c, mix(1.12, .86, q)); c = seam(c, (np.abs(np.abs(a)-2.2))*.05); return seam(c, (q-.43)*t.size[1])
def p_rib(col, n, seed=0):
    def f(t): a = turn(t)*n/(2*np.pi); r = np.abs(a % 1-.5)*2; c = pt.cloth(t, col, 1., .7, .07, seed); c = shade(c, .70+.42*step(.05, .75, r)); return over(c, shade(c, np.full(len(r), .5)), (1-step(.04, .22, r))*.8)
    return f
def p_shirt(t):
    """Grey jersey crossed over a dark neck, with a bound edge, a placket line and a sewn mark."""
    c = pt.cloth(t, SHIRT, 1.02, 1.3, .08, 9); a = turn(t); y = t.P[:, 1]+FLOOR[0]; x = a*.13; H = len(a); e1 = x-(y-1.345)*.50; e2 = -x-(y-1.345)*.50; top = np.maximum(e1, e2); e = np.where(y > 1.345, np.minimum(-e1, -e2), 9.); inn = (e > 0)&(y > 1.335)
    d = x-.50*(y-1.345); low = (y < 1.36); c = seam(c, np.where(low, d, 9.)); c = over(c, shade(c, np.full(H, .80)), ((d > 0)&(d < .012)&low)*.8); g = np.where(y > 1.345, -np.minimum(-e1, -e2), 9.); c = over(c, shade(tone(t, '#565c6b'), .8+.4*noise(t.P, 300)), step(.0135, .0125, g)*(g > -.001)); c = over(c, INK, line(g-.013, .0012)*.8)
    k = pt.cloth(t, '#2c3038', 1., 1., .08, 11); r = np.abs((x/.0062) % 1-.5)*2; c = over(c, shade(k, .8+.3*r), step(-.0005, .0005, e)*inn); c = over(c, INK, line(np.where(y > 1.33, e, 9.), .0016)); q = np.hypot((x+.052)/1., y-1.275); return over(c, rgb('#3c6f8c'), np.maximum(line(q-.011, .0014), line(np.abs(x+.052)*.5+np.abs(y-1.275)-.0045, .0016))*.8)
def p_neck(t): c = pt.cloth(t, '#3a3d45', 1., 1., .08, 11); q = t.x['along']; return over(c, INK, line(np.abs(q-.5)-.44, .03)*.9)
def p_yoke(t):
    """Silver hide, quilted by two sunk lines that follow its edge."""
    c = pt.leather(t, SILVER, 13, .6); s, e = t.st, np.minimum(np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0], np.minimum(t.st[:, 1], 1-t.st[:, 1])*t.size[1]); c = shade(c, 1.05-.16*s[:, 1]+.08*t.N[:, 1]); c = over(c, rgb('#4a5468'), line(e-.0105, .0013)*.95); c = over(c, V3(1, 1, 1), line(e-.0130, .0011)*.35); return over(c, INK, (1-step(.0008, .0018, e))*.8)
def p_hide(col, seed=0, stitch=True):
    def f(t):
        c = pt.leather(t, col, seed, .45)
        if stitch: e = np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0]; c = over(c, INK, (1-step(.0008, .0017, e))*.9); c = over(c, tone(t, '#c9a98a'), line(e-.0050, .0007, .6)*(np.sin(t.m[:, 1]*820) > -.1)*.6)
        return shade(c, 1.06-.20*np.abs(t.st[:, 0]-.5)*2)
    return f
def p_trou(t):
    c = pt.cloth(t, TROU, 1.04, 1.25, .10, 12); a = turn(t); q = t.x['along']; s = np.abs(np.angle(np.exp(1j*(a-np.pi/2))))*.075; s2 = np.abs(np.angle(np.exp(1j*(a+np.pi/2))))*.075; c = shade(c, 1.10-.20*q); return seam(seam(c, s), s2)
def p_boot(t):
    c = pt.leather(t, BLACK, 21, .6); c = shade(c, 1+.12*t.N[:, 1]); z, y = t.P[:, 2], t.P[:, 1]; low = y < .135; toe = z-.150+.55*(y-.06); c = over(c, pt.leather(t, '#434957', 22, .6), (toe > 0)*low*1.); c = seam(c, np.where(low, toe, 9.), .0014, -1); heel = z+.030-.35*(y-.06); c = over(c, pt.leather(t, '#3a3f4c', 24, .6), (heel < 0)*low*1.); return seam(c, np.where(low, heel, 9.), .0014)
def p_sole(t):
    y = t.P[:, 1]; c = pt.leather(t, '#7d8694', 23, .4); return over(over(c, rgb('#23262f'), 1-step(.012, .0135, y)), INK, line(y-.0128, .0012))
def p_metal(col, seed=0, tar='#353b47', wear=.9, rim=None):
    def f(t):
        c = pt.metal(t, col, seed, wear, tar, .9)
        if rim: r = t.x.get('rim', t.ao*0); c = over(c, pt.metal(t, rim, seed+1, 1., tar), step(.45, .55, r)); c = over(c, INK, line(r-.44, .07)*.9)
        return c
    return f
def p_brass(t): c = pt.metal(t, BRASS, 5, .95, '#33291f', .9); n = fbm(t.P, 60, 3, 9); return over(c, rgb('#5d6a58'), np.clip(t.hol, 0, 1)*step(.45, .7, n)*.55)
def p_copper(t):
    c = pt.metal(t, COPPER, 15, 1., '#2d2622', .9); n = fbm(t.P, 34, 4, 19); c = over(c, rgb('#6f3e33'), step(.50, .68, n)*.5); return over(c, rgb('#5f8f86'), step(.62, .74, fbm(t.P, 48, 3, 29))*np.clip(t.hol*2, 0, 1)*.6)
def p_glow(t): k = t.x.get('core', None); n = noise(t.P, 90, 3); c = mix(rgb(CY1), rgb(CY2), (.15+.35*n if k is None else k)[:, None]); return c
def p_strip(t): e = np.abs(t.st[:, 0]-.5)*2; return mix(rgb(CY2)*.97, rgb(CY1), step(.15, .85, e)[:, None])
def p_collar(t):
    """The collar's living inside: a deep cyan cloth crossed by bright threads."""
    d, e, i = cells(t.P, 44, 8); v = t.st[:, 1]; c = mix(rgb('#0a4a68'), rgb('#1387ac'), (step(0, 1, v)*.8+.3*(i-.5))[:, None]); c = over(c, rgb('#56dcff'), line(e, .045)*.85); q = np.hypot((t.m[:, 0] % .075)-.0375, (v-.55)*t.size[1]); c = over(c, rgb('#8befff'), line(q-.022, .0022)*.9); return over(c, rgb('#03202e'), (1-step(.0, .10, v))*.8)
def p_hair(t):
    a = t.x.get('along', t.st[:, 1]); c = pt.hair(t, '#0e1224', '#1f2f5a', 51, .60); k = t.x.get('tip', a*0); s = t.st[:, 0]; n = noise(np.stack([s*26, a*3, a*0+t.x.get('piece', a*0)*9], 1), 1, 4); g = step(1.02-k, 1.30-k, a+.22*(n-.5)); c = over(c, mix(rgb('#0f6f9d'), rgb('#3fd8ff'), step(.35, 1., g)[:, None])*(.80+.40*n)[:, None], g*.96); return c
def p_brow(t): n = noise(np.stack([t.m[:, 1]*500, t.m[:, 0]*160, 0*t.ao], 1), 1, 5); return shade(tone(t, '#231f27'), .75+.6*n)
def p_lash(t): return tone(t, '#15131a')
def p_lens(t):
    x, y = t.x['lx'], t.x['ly']; r = np.hypot(x, y); c = mix(rgb('#9fc4d6'), rgb('#2f6384'), step(-.5, .9, y+.25*x)[:, None]); d = x*.8+y*.6; c = over(c, rgb('#eefcff'), (step(.06, .10, d)*step(.40, .36, d)+.8*step(.50, .53, d)*step(.62, .59, d))*step(.92, .80, r)*.75); return over(c, rgb('#14202c'), step(.80, .98, r)*.9)
def p_eye(t):
    x, y = t.x['ex'], t.x['ey']; r = np.hypot(x, y*.95); c = tone(t, '#eeeae8')*1.; c = shade(c, .62+.42*step(.72, -.10, y)); c = over(c, rgb('#cf9a8e'), step(.66, 1., np.abs(x))*.30); a = np.arctan2(y, x); I_ = .485; f = noise(np.stack([a*8, r*3, a*0], 1), 1.7, 3)
    k = mix(rgb('#0c4a86'), rgb('#69dcff'), (step(.45, -.45, y)*.85+.15*f)[:, None]); k = over(k, rgb('#c9f7ff'), line(r-.215, .05)*.45*(.5+f)); k = over(k, rgb('#0a1c38'), step(I_-.10, I_, r)); k = over(k, INK*.5, 1-step(.165, .20, r)); k = shade(k, 1-.40*step(.10, .42, y)); c = over(c, k, 1-step(I_-.01, I_+.015, r)); c = over(c, V3(1, 1, 1), 1-step(.095, .115, np.hypot(x+.15, y-.17))); return over(c, V3(.85, .97, 1), (1-step(.045, .065, np.hypot(x-.17, y+.18)))*.85)
def p_flesh(t): n = fbm(t.P, 20, 3, 61)-.5; c = shade(tone(t, SKIN), (1+.08*n)*mix(.74, 1.03, t.ao)); c = over(c, rgb('#c97f6c'), t.x.get('nail', t.ao*0)*.25); return shade(c, 1-.16*np.clip(t.hol, 0, 1))

BROW = {1: np.array([(.0130, .0165), (.026, .0210), (.043, .0255), (.056, .0235), (.0665, .0165)]), -1: np.array([(.0130, .0215), (.026, .0280), (.043, .0345), (.057, .0320), (.0675, .0235)])}  # the right one is raised
def p_face(h):
    """The face, drawn: blush, brow shade, lids, a half-smile with a glint of teeth, a nicked brow, hair cropped close at the sides."""
    L = h.j('eye.L____head'); E = V3(0, L[1], L[2]); ex = L[0]; lc = [body.lid_curves(h, s) for s in (1, -1)]; lp = h.v[h.lips > 0]; cl, cr = lp[lp[:, 0].argmax()], lp[lp[:, 0].argmin()]; mid = lp[np.abs(lp[:, 0]) < .006]; top_, bot_ = mid[:, 1].max(), mid[:, 1].min(); My = mix(bot_, top_, .52)
    def f(t):
        x, y, z = (t.P+[0, h.floor, 0]).T; ax = np.abs(x); Y = y-E[1]; n = fbm(t.P, 20, 3, 61)-.5; fr = step(.03, .10, z-E[2]+.09)*(Y > -.15); g = lambda cx, cy, rx, ry, X=None: np.exp(-(((ax if X is None else X)-cx)/rx)**2-((Y-cy)/ry)**2)
        calm_ = np.exp(-((ax-ex)/.036)**4-((Y+.006)/.032)**4); c = shade(tone(t, SKIN), (1+.07*n)*mix(mix(.84, 1.03, t.ao), 1., calm_)-.03*np.clip(t.hol, 0, 1)*(1-calm_))
        c = over(c, rgb('#cc7f74'), np.clip(g(.050, -.036, .024, .015)*.22+g(0, -.046, .015, .011)*.18, 0, 1)*fr); c = over(c, rgb('#c9857a'), step(.083, .094, ax)*(np.abs(z-.045) < .05)*(Y < .02)*(Y > -.06)*.45)  # ears
        c = over(c, shade(c, np.full(len(x), .70)), np.clip(g(ex-.016, .010, .018, .010)*.34+g(0, -.063, .010, .004)*.35+g(0, -.108, .018, .006)*.45+g(.068, -.072, .018, .030)*.22, 0, 1)*fr)
        c = over(c, rgb('#f6d3bb'), (np.exp(-(x/.0042)**2)*step(-.042, -.032, Y)*step(.010, -.004, Y)*.42+np.exp(-(x/.0045)**2-((Y+.0455)/.0045)**2)*.5+g(.050, -.022, .015, .005)*.25+g(0, -.128, .012, .008)*.18)*fr)
        for s, (u, d) in zip((1, -1), lc):
            m = (x*s > 0)&(fr > 0); xs, o = u[:, 0]*s, np.argsort(u[:, 0]*s); X = x[m]*s; yu = np.interp(X, xs[o], u[o, 1]); yd = np.interp(X, xs[o], d[o, 1]); w = (X-xs.min())/np.ptp(xs); ins = step(-.10, .05, w)*step(1.22, 1.0, w); q = np.zeros(len(x)); put = lambda v: q.__setitem__(m, v)
            put(ins*step(.0095, .001, y[m]-yu)*(y[m] > yu-.003)*.46*(.4+.6*w)); c = over(c, rgb('#6d3f42'), np.clip(q, 0, 1)); put(ins*line(y[m]-yu-.0062-.002*np.sin(np.clip(w, 0, 1)*np.pi), .0008, .7)*.8); c = over(c, rgb('#53302d'), q); put(step(.05, .45, w)*step(1.10, .95, w)*line(y[m]-yd+.0006, .0010, .7)*.6); c = over(c, rgb('#5d3632'), q)
        # the mouth: a line that climbs to his right corner, parted there
        hwl, hwr = cl[0]*1.0, -cr[0]*1.0; u = np.where(x > 0, x/hwl, x/hwr); k = np.clip(np.abs(u), 0, 1.3); cy = np.where(x > 0, cl[1], cr[1]); sm = My+(cy-My)*k**1.7+.0008*np.cos(k*6); H = top_-bot_; up_ = sm+H*.36*np.clip(1-k*k, 0, 1)**.75*(1-.28*np.exp(-(u/.15)**2)); lo_ = sm-H*.44*np.clip(1-k*k, 0, 1)**.65; l = step(.0010, -.0006, y-up_)*step(-.0010, .0006, y-lo_)*(k < 1)*fr; c = over(c, rgb('#cf9083')*(.93+.09*(y < sm)+.1*n)[:, None], l*np.where(y < sm, .34, .30))
        gap = .0036*np.clip(1-((u+.38)/.50)**2, 0, 1)**.7; teeth = step(.0006, -.0006, y-sm-gap*.45)*step(-.0006, .0006, y-sm+gap*.55)*(gap > .0008)*fr; c = over(c, rgb('#f1ece6'), teeth); edge_ = np.minimum(np.abs(y-sm-gap*.45), np.abs(y-sm+gap*.55)); c = over(c, rgb('#5a2a2a'), line(edge_, .0009, .6)*step(1.10, .96, k)*fr*.9); c = over(c, rgb('#8d4e43'), (np.exp(-((x-cr[0]+.0035)/.0018)**2-((y-cr[1]-.001)/.005)**2)*.45+np.exp(-((x-cl[0]-.003)/.0020)**2-((y-cl[1])/.0045)**2)*.5)*fr); c = over(c, rgb('#f0bfae'), l*(y < sm)*np.exp(-((x+.004)/.010)**2-((y-sm+H*.24)/.0018)**2)*.5)
        # hair cropped close: a soft edge at the brow, temples, before the ears, and to the nape
        hl = np.interp(z, [-.06, .0, .030, .060, .078, .098, .125, .17], [-.080, -.060, -.052, -.030, -.036, .040, .078, .092]); behind = (z < .028)|(ax < .080)|(Y > .018); e = Y-hl+.006*(noise(np.stack([ax*300, z*300, Y*30], 1), 1, 3)-.5); cap = step(-.003, .004, e)*behind; s_ = noise(np.stack([z*700+Y*260, Y*120, x*90], 1), 1, 7); c = over(c, mix(rgb('#1e2029'), rgb('#3b3f4e'), (s_*.7)[:, None]), cap*.97); c = over(c, rgb('#8a7269'), line(e+.0045, .003)*behind*.30*(Y > -.05)); return c
    return f

# ---- shapes ------------------------------------------------------------------------------------------------------
def turned(name, mat, prof, n=28, shape=None, **k):
    """A body of revolution about local Z: prof holds (radius, height), outside to inside or front to back."""
    a = np.linspace(0, 2*np.pi, n, endpoint=False); q = shape(a) if shape else np.ones(n); P = np.stack([np.stack([r*q*np.cos(a), r*q*np.sin(a), 0*a+z], 1) for r, z in prof]); p = grid(name, mat, P, True, crease=k.pop('crease', 35.), **k); p.X['ang'] = np.tile(a, len(prof)); p.X['row'] = np.repeat(np.linspace(0, 1, len(prof)), n); return face_lathe(p)
def face_lathe(p):
    """Rows must run front to back along the outside; turns the faces if they do not face out at the widest row."""
    t = p.F[:, :3]; n = np.cross(p.V[t[:, 1]]-p.V[t[:, 0]], p.V[t[:, 2]]-p.V[t[:, 0]]); m = p.V[t].mean(1); r = np.hypot(m[:, 0], m[:, 1]); k = r > r.max()*.93; s = (n[k, :2]*m[k, :2]).sum()
    if s < 0: p.F, p.st = p.F[:, ::-1], p.st[:, ::-1]
    return p
def prism(name, mat, pts, w, bevel=.002, **k):
    """A side outline (forward, up) given a width across: gun frames, grips."""
    P = [(s*w/2, a, b) for a, b in pts for s in (-1, 1)]; return hull(name, mat, P, bevel, **k)
def trail(name, mat, S, pts, width, off, n=24, th=.003, closed=False, **k):
    """A strip drawn on a sheath through (angle, t) places."""
    q = spline(np.array(pts, float), n, closed) if len(pts) > 2 else np.linspace(pts[0], pts[1], n); P = S.at(q[:, 0], q[:, 1], off); N = unit(P-S.at(q[:, 0], q[:, 1], -.04)); return ribbon(name, mat, P, N, width, th, **k)

class Kit:
    """What every part needs: the body, its rig and weights, and the pile of finished pieces."""
    def __init__(k):
        k.h = figure(); FLOOR[0] = k.h.floor; k.J = k.h.joints()
        for s in ('_l', '_r'): k.J['ball'+s][1] = k.h.floor+.022
        k.rig = skel.fit(k.J); k.W, _ = body.body_weights(k.h, k.rig); k.tree = bvh(k.h.v, k.h.tris); k.P = []; k.E = k.h.j('eye.L____head'); k.dom = k.W.argmax(1); k.arm = np.array([any(q in k.rig.names[d] for q in ('arm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')) for d in k.dom])
    def add(k, p, *bones, skin=0, n=2):
        """bones: names or (name, share) pairs for stiff pieces; none = follow the body under it."""
        if bones: p.W = blend(k.rig, len(p.V), *[(b, 1.) if isinstance(b, str) else b for b in bones])
        elif p.W is None: w = transfer(p.V, k.h.v, k.h.tris, k.W, k.tree); p.W = smooth(w, neighbours(p.F, len(p.V)), n, .5)
        k.P.append(p); return p
    def part(k, name): return next(p for p in k.P if p.name == name)

# ---- head --------------------------------------------------------------------------------------------------------
def head(k):
    h, E, W, rig = k.h, k.E, k.W, k.rig; ny_ = h.j('neck01____head')[1]; hv = np.zeros(len(h.v), bool); hv[h.body] = True; hv &= (h.v[:, 1] > ny_-.045) & ~k.arm & (np.abs(h.v[:, 0]) < .125); hf = h.tris[hv[h.tris].all(1)]; V, F, ix = cut(h.v, hf[body.outside(h.v, hf)], hv); sk = Part('face', 'skin', V, F, paint=p_face(h), dens=3.0, ink=.8); cylinder_uv(sk, (0, V[:, 1].min(), .03), (0, 1.9, .03), (0, 0, 1)); sk.X['top'] = np.hypot(V[:, 0], V[:, 2]-.03); hd = np.clip((V[:, 1]-(E[1]-.13))/.03, 0, 1)[:, None]; sk.W = W[ix]*(1-hd)+blend(rig, len(V), ('Head', 1.))*hd
    ball = unit((V-V3(0, E[1]-.012, E[2]-.085))*[1, .55, 1.]); nose = np.exp(-(V[:, 0]/.017)**2)*step(E[1]-.072, E[1]-.045, V[:, 1])*step(E[1]+.02, E[1]-.01, V[:, 1]); kk = (.66-.46*nose+.28*np.exp(-((np.abs(V[:, 0])-E[0])/.032)**2-((V[:, 1]-E[1]+.006)/.026)**2))*hd[:, 0]*step(-.02, .03, V[:, 2]-E[2]+.06); sk.soft = (ball, kk); k.add(sk)
    V, T = body.eye_parts(h)
    for s in (1, -1):
        v, f, ix = cut(V, T, V[:, 0]*s > 0); c = h.j('eye.L____head' if s > 0 else 'eye.R____head'); r = np.ptp(v[:, 0])/2; e = Part('eye', 'eye', v, f, paint=p_eye, dens=6.5, ink=np.clip((v[:, 1]-c[1])/r*.5+.5, 0, 1), ex=(v[:, 0]-c[0]+s*.0010)/r/.86, ey=(v[:, 1]-c[1]-.0002)/r/.86); q = v[:, :2]; m = v[:, 2] > c[2]+r*.1; q = np.where(m[:, None], q, c[:2]+unit(q-c[:2])*r); lo, hi = c[:2]-r*1.01, c[:2]+r*1.01; e.st = (q[np.where(e.F >= 0, e.F, e.F[:, :1])]-lo)/(hi-lo); e.size = (2*r, 2*r); k.add(e, 'Head')
        up, dn = body.lid_curves(h, s); wing = up[-1]+np.outer(np.linspace(0, 1, 5)[1:], [s*.0035, -.0004, -.0030]); U = np.concatenate([up, wing]); w = np.linspace(0, 1, len(U)); th = .0007+.0020*step(0, .6, w)*(1-step(.86, 1, w)*.95); G = np.stack([U+np.stack([0*w, -th*.25, .0015+0*w], 1), U+np.stack([0*w, th*.45, .0030+0*w], 1), U+np.stack([0*w, th*1.1, .0010+0*w], 1)]); k.add(face_out(grid('lash', 'skin', G[:, ::2], paint=p_lash, ink=0, dens=.3), c-V3(0, 0, .05)), 'Head')
        # brows: thick drawn slabs, one cocked
        b = spline(BROW[s]*[s, 1]+[0, E[1]], 15); w = np.linspace(0, 1, 15); th = .0062*(1-.62*step(.45, 1, w))*step(-.25, .12, w); rows = []
        for o, z in ((-1, .0), (-.75, .0032), (.0, .0048), (.75, .0034), (1, .0)):
            row = []
            for (bx, by), tt in zip(b, th): hit = k.tree.ray_cast(Vector((bx+.0012*o*s, by+o*tt, .4)), Vector((0, 0, -1))); row.append(np.array(hit[0])+V3(0, 0, z*min(1, tt/.004)-.0004))
            rows.append(row)
        k.add(face_out(grid('brow', 'hair', np.array(rows), paint=p_brow, ink=.35, dens=1.5), c-V3(0, 0, .06)), 'Head')
    # ---- hair: rows of locks from crown to nape, each thrown its own way
    C0 = V3(0, E[1]+.030, .048); g = np.random.default_rng(4); H = []
    def scalp(az, el): a, e = np.radians(az), np.radians(el); d = V3(np.sin(a)*np.cos(e), np.sin(e), np.cos(a)*np.cos(e)); q = k.tree.ray_cast(Vector(C0+d*.3), Vector(-d)); return np.array(q[0]), unit(d*[1, .9, 1])
    def lk(az, el, L, go, w, tip=.3, lift=.03, flick=(0, .4, 0), chain='', curl=0., thick=.42, n=10):
        """A lock combed over the head: from its root it runs along `go`, riding `lift` above the scalp, and its point flicks free."""
        p, nn = scalp(az, el); go = unit(np.array(go, float)); P = [p-nn*.006]; q = p; d = go
        for i, hh in enumerate((.62, 1., .95, .72)):
            d = unit(go-nn*(go@nn)*(.85 if i < 3 else .4)); q = q+d*L*(.15 if i == 0 else .22); r = q-C0; u = unit(r); f = k.tree.ray_cast(Vector(C0+u*.3), Vector(-u)); q = C0+u*max(np.linalg.norm(np.array(f[0])-C0)+lift*hh*(1. if i < 3 else .9), np.linalg.norm(r)*(0 if i < 3 else 1)); nn = u; P.append(q)
        fl = np.array(flick)*L; P += [q+d*L*.17+fl*.17, q+d*L*.27+fl*.50]; q = lock('hair', 'hair', P, [w*.74, w, w*1.06, w*1.0, w*.84, w*.52, .0006], unit(np.mean(P, 0)-C0), thick, n, curl=curl, paint=p_hair, dens=1.25); q.X['tip'] = np.full(len(q.V), tip); q.chain = chain; H.append(q)
    for j, (az, el, L, go, w, tip, lf, fl) in enumerate([  # front row: up off the brow and over, parted a little to his right
        (-60, 32, .125, (-.42, .50, -.70), .052, .50, .020, (-.50, .15, .05)), (-40, 41, .140, (-.48, .70, -.50), .056, .62, .032, (-.55, .25, .15)), (-20, 45, .155, (-.30, .85, -.45), .060, .50, .044, (-.40, .50, .20)), (1, 46, .160, (.10, .85, -.50), .062, .15, .050, (-.10, .62, .20)), (22, 45, .158, (.38, .75, -.50), .060, .08, .044, (.30, .50, .15)), (41, 40, .142, (.52, .60, -.55), .055, .10, .032, (.55, .25, .10)), (60, 32, .125, (.45, .40, -.75), .050, .12, .020, (.50, .10, .05)),
        # middle
        (-52, 56, .135, (-.45, .35, -.75), .054, .60, .030, (-.50, .25, .0)), (-26, 63, .150, (-.32, .55, -.75), .058, .45, .044, (-.40, .50, .05)), (6, 65, .158, (.05, .60, -.80), .060, .20, .052, (.12, .62, .05)), (34, 61, .150, (.40, .45, -.75), .056, .10, .042, (.38, .50, .05)), (58, 53, .134, (.50, .30, -.80), .052, .12, .028, (.50, .25, .0)),
        # crown
        (-80, 60, .130, (-.45, .10, -.85), .052, .55, .026, (-.45, .25, -.1)), (-36, 70, .150, (-.45, .40, -.75), .058, .45, .040, (-.35, .50, .0)), (2, 74, .158, (-.05, .40, -.90), .062, .25, .046, (-.1, .60, .05)), (38, 70, .150, (.42, .35, -.80), .058, .12, .040, (.35, .50, .0)), (80, 60, .134, (.50, .08, -.85), .052, .12, .028, (.50, .25, -.1)),
        (-110, 66, .135, (-.35, .0, -.90), .056, .45, .030, (-.35, .40, -.2)), (-165, 80, .145, (-.15, .0, -1.), .060, .30, .036, (-.1, .55, -.1)), (150, 76, .145, (.25, .0, -1.), .060, .15, .036, (.25, .50, -.1)), (108, 66, .135, (.40, .0, -.90), .056, .12, .030, (.40, .40, -.2))]): lk(az, el, L*(.84 if abs(az) < 45 else .93), V3(*go)+[.16*(-1)**j, 0, 0], w*1.05, tip, lf*.92, V3(fl[0]+(.35 if az > -10 else -.35)*(1 if j % 3 else -.6), fl[1]*.62, fl[2]), 'top', curl=.35*(-1)**j)
    for s in (1, -1):
        tp = .50 if s < 0 else .16
        for az, el, L, go, w, fl, lf in [(74, 36, .105, (.15, .05, -1.), .038, (.45, .05, -.1), .014), (92, 46, .115, (.20, -.05, -1.), .042, (.45, .20, -.1), .018), (118, 52, .120, (.12, -.15, -1.), .044, (.35, .30, -.15), .024), (146, 54, .124, (.05, -.30, -1.), .046, (.20, .40, -.2), .028), (104, 28, .098, (.05, -.30, -1.), .038, (.40, .0, -.15), .014), (128, 32, .106, (-.05, -.45, -1.), .040, (.30, .15, -.3), .020), (154, 32, .112, (-.02, -.55, -.9), .042, (.14, .20, -.4), .026), (124, 12, .082, (-.05, -.80, -.55), .034, (.30, .05, -.25), .013), (148, 12, .090, (-.03, -.90, -.45), .036, (.18, .10, -.40), .017), (146, -6, .070, (-.05, -.95, -.25), .030, (.14, .05, -.40), .010)]: lk(az*s, el, L, V3(s*go[0], *go[1:]), w*1.18, tp, lf, V3(s*fl[0], *fl[1:]), 'back' if el < 20 else '', thick=.40, n=9)
        for el, L, w in ((24, .060, .018), (12, .046, .014)): lk(74*s, el, L, (s*.02, -.95, .12), w, .0, .004, (0, -.1, .05), thick=.35, n=7)
    lk(180, 52, .124, (.03, -.35, -1.), .048, .32, .030, (-.05, .45, -.3), ''); lk(179, 30, .112, (-.02, -.60, -.8), .044, .30, .026, (.08, .20, -.45), ''); lk(180, 8, .092, (0, -.95, -.4), .038, .35, .017, (.0, .10, -.45), 'back', n=8); lk(180, -10, .070, (0, -.95, -.2), .032, .40, .010, (0, .05, -.45), 'back', n=8)
    # the fringe that falls over the goggles
    def fall(P, w, tip): q = lock('hair', 'hair', [C0+V3(*p) for p in P], [w*.6, w, w*.95, w*.72, w*.38, .0006], (0, .2, 1), .5, 10, paint=p_hair, dens=1.25); q.X['tip'] = np.full(len(q.V), tip); q.chain = ''; H.append(q)
    fall([(-.010, .082, .076), (-.022, .098, .100), (-.036, .090, .124), (-.050, .068, .133), (-.058, .046, .129), (-.060, .026, .119)], .030, .60); fall([(.002, .084, .078), (-.004, .100, .104), (-.012, .088, .128), (-.014, .062, .136), (-.008, .038, .130), (.002, .016, .118)], .027, .10); fall([(.020, .084, .076), (.034, .096, .098), (.050, .086, .118), (.060, .066, .122), (.064, .050, .114)], .026, .12)
    for q in H: q.soft = (unit((q.V-C0+V3(0, .02, .0))*[1, .9, 1]), np.full(len(q.V), .62)*(1-.7*q.X['along']**2))  # the crown takes light as one shape
    k.hair = H
    # ---- goggles: strap, two brass housings on a rubber seat, a riveted bridge
    az = np.linspace(0, 2*np.pi, 57)[:-1]; R = []
    for a in az: el = 17.5*np.cos(a)+7.5; p, n = scalp(np.degrees(a), el); R.append(p+n*(.0085+.004*(np.cos(a) < .2)))
    R = np.array(R); R = (np.roll(R, 1, 0)+np.roll(R, -1, 0)+2*R)/4; N = unit((R-C0)*[1, .25, 1]); k.add(ribbon('gstrap', 'leather', R, N, .021, .0042, True, paint=p_hide('#43352f', 33), dens=1.3), 'Head')
    oc = lambda a: 1/np.maximum(np.maximum(np.abs(np.cos(a)), np.abs(np.sin(a))*1.06), (np.abs(np.cos(a))+np.abs(np.sin(a)))*.735)*.93
    for s in (1, -1):
        c = V3(s*.0385, E[1]+.0625, 0); hit = k.tree.ray_cast(Vector((c[0], c[1], .4)), Vector((0, 0, -1))); c[2] = hit[0][2]+.004; n = unit(V3(s*.34, .20, 1)); F_ = frame(n, (s*-.06, 1, 0)); r = .0325
        k.add(turned('gseat', 'leather', [(r*.98, .012), (r*1.10, .006), (r*1.16, -.004), (r*1.12, -.016)], 26, oc, paint=p_hide('#2c2a2c', 34, False), dens=1).move(F_, c), 'Head')
        k.add(turned('gcup', 'metal', [(r*.70, .0195), (r*.76, .0235), (r*.84, .0245), (r*.92, .0225), (r*.96, .0185), (r*.965, .0150), (r*1.05, .0140), (r*1.08, .0110), (r*1.05, .0070)], 32, oc, paint=p_brass, dens=2.2, crease=28, edge=np.repeat([0, 1, .6, 1, .5, 0, 1, 1, 0], 32)).move(F_, c), 'Head')
        q = turned('lens', 'crystal', [(r*.02, .0235), (r*.30, .0230), (r*.55, .0213), (r*.74, .0180)], 24, oc, paint=p_lens, dens=2., ink=0, crease=80); q.X['lx'], q.X['ly'] = q.V[:, 0]/r/.74, q.V[:, 1]/r/.74; k.add(face_out(q, V3(0, 0, -.1)).move(F_, c), 'Head')
        for j in range(4): a = np.pi/4+j*np.pi/2; k.add(box('gpin', 'metal', c+F_@V3(np.cos(a)*r*1.0, np.sin(a)*r*1.0, .0145), F_@axis_rot([0, 0, 1], a), (.0055, .0055, .004), .0012, paint=p_metal('#7d7466', 6), dens=.8), 'Head')
        cl = c+F_@V3(s*r*1.13, 0, -.006); k.add(box('glug', 'metal', cl, frame(unit(V3(s*.75, .1, .6))), (.014, .024, .007), .002, paint=p_brass, dens=1.2), 'Head')
    hit = k.tree.ray_cast(Vector((0, E[1]+.060, .4)), Vector((0, 0, -1)))[0]; k.add(hull('gbridge', 'metal', [V3(x, E[1]+.060+y, hit[2]+z) for x, y, z in ((-.013, .009, .010), (.013, .009, .010), (-.013, -.006, .012), (.013, -.006, .012), (-.011, .006, .021), (.011, .006, .021), (-.011, -.003, .022), (.011, -.003, .022), (0, .008, .024), (0, -.002, .025))], .002, paint=p_brass, dens=1.6), 'Head')
def hair_weights(k):
    """The top sways as one soft crest, the back as another."""
    E, rig = k.E, k.rig; C0 = V3(0, E[1]+.030, .048); chains(rig, 'hair', [[C0+V3(-.035, .095, .03), C0+V3(-.055, .160, .0)], [C0+V3(.035, .095, .03), C0+V3(.055, .160, .0)], [C0+V3(0, .085, -.06), C0+V3(0, .115, -.16)], [C0+V3(0, -.01, -.095), C0+V3(0, -.075, -.155)]], 'Head')
    for p in k.hair:
        a = p.X['along']; w = np.clip(a, 0, 1)**1.6*.75; x = p.V[:, 0]; l = step(-.04, .04, x)
        prs = [('Head', 1-w), ('sp_hair_0_0', w*(1-l)), ('sp_hair_1_0', w*l)] if p.chain == 'top' and p.V[0, 2] > .03 else [('Head', 1-w), ('sp_hair_2_0', w)] if p.chain != 'back' else [('Head', 1-w), ('sp_hair_3_0', w)]; p.W = blend(rig, len(p.V), *prs); k.P.append(p)

# ---- clothes -----------------------------------------------------------------------------------------------------
def clothes(k):
    h, J, W, rig = k.h, k.J, k.W, k.rig; nobody = ~k.arm; VT, FT, _ = cut(h.v, h.tris, nobody); tt = k.tt = bvh(VT, FT); hip = J['pelvis'][1]; nk = J['neck_01']
    S = k.S = Sheath(tt, [(0, hip-.06, -.005), (0, hip+.06, -.005), (0, 1.20, -.005), (0, 1.33, -.008), (0, 1.43, -.004), (0, nk[1]-.015, nk[2]-.008)], nt=64, na=96, rmax=.24, round_=16, even=6); Y = lambda y: np.interp(y, S.C[:, 1], np.linspace(0, 1, S.nt)); k.Y = Y; L = lambda a: np.angle(np.exp(1j*np.asarray(a)))
    fS = creases([(.95, .40, 1.10, .34, .030, .007, .02), (.90, .30, 1.06, .22, .030, .006, .02), (.93, .18, 1.12, .24, .028, .006, -.02), (.02, .70, .10, .58, .03, .006, .0), (.90, .62, 1.06, .50, .034, .008, .02), (1.10, .64, .96, .48, .034, .008, .02), (.92, .46, 1.08, .42, .03, .006, -.02)])
    sh = S.tube('shirt', 'cloth', 52, 26, Y(hip+.016), Y(1.505), lambda a, t, q: .008+.006*(1-step(.0, .25, q)), fS, paint=p_shirt); keep = (np.abs(L(sh.X['ang'])) < .95)|(sh.V[:, 1] < 1.11); V, F, ix = sh.V, sh.F, None; sh.F, sh.st = F[keep[np.maximum(F, 0)].all(1)], sh.st[keep[np.maximum(F, 0)].all(1)]; k.add(sh)
    ns = Sheath(k.tree, [(0, nk[1]-.045, nk[2]+.006), (0, nk[1]+.01, nk[2]+.010), (0, nk[1]+.06, nk[2]+.022)], nt=20, na=48, rmax=.14, round_=4, even=3); k.add(ns.tube('neck', 'cloth', 36, 9, 0., .80, lambda a, t, q: .007+.004*np.sin(q*np.pi)+.003*(1-q)**2-.006*np.exp(-(L(a)/.25)**2)*step(.5, 1, q), None, paint=p_neck))
    # the jacket: short, open, heavy; t runs from the hem up
    nu, nv = 60, 27; u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); gap = np.interp(v, [0, .15, .45, .75, 1], [.36, .33, .40, .52, .70]); a = gap+(2*np.pi-2*gap)*u; top = 1.478-.050*np.exp(-(L(a)/.95)**2)+.006*np.exp(-(L(a-np.pi)/.9)**2); hem = 1.034-.026*np.exp(-(L(a)/.5)**2)-.016*np.exp(-(L(a-np.pi)/.9)**2); y = hem+(top-hem)*v; off = .020+.012*(1-v)**2+.006*np.exp(-((v-.12)/.07)**2)-.010*(1-step(.0, .07, v))
    fJ = creases([(.08, .95, .22, .60, .032, .018, .02), (.92, .95, .78, .60, .032, .018, -.02), (.03, .66, .20, .50, .028, .014, .02), (.97, .66, .80, .50, .028, .014, -.02), (.24, .66, .42, .44, .026, .018, .03), (.76, .66, .58, .44, .026, .018, -.03), (.26, .58, .36, .30, .024, .016, .02), (.74, .58, .64, .30, .024, .016, -.02), (.30, .78, .47, .62, .028, .014, .03), (.70, .78, .53, .62, .028, .014, -.03), (.18, .06, .30, .36, .024, .018, .02), (.82, .06, .70, .38, .024, .018, -.02), (.34, .07, .40, .30, .022, .015, .01), (.66, .07, .60, .32, .022, .015, -.01), (.05, .10, .17, .30, .024, .014, -.02), (.95, .10, .83, .28, .024, .014, .02), (.44, .08, .41, .26, .020, .012, 0), (.56, .08, .59, .24, .020, .012, 0), (.24, .20, .46, .14, .030, .012, -.03), (.76, .18, .54, .15, .030, .012, .03)], False); fo = fJ(u, v); G = S.at(a, Y(y), off+fo); jk = face_out(grid('jacket', 'cloth', G, paint=p_jacket, dens=1.25, fold=fo.ravel(), ang=L(a).ravel(), u=u.ravel(), v=v.ravel()), V3(0, 1.25, 0)); k.JG = G; k.jang = a
    k.add(jk, n=5); k.P.pop(); [k.P.append(q) for q in solid(jk, .0075, ('cloth', p_lining))]; k.jtree = bvh(jk.V, jk.tris()); k.jacket = jk
    # zip along both front edges
    for e in (0, -1): P = spline(G[:, e], 46); n = unit(P*[1, 0, 1]-[0, 0, -.06]); k.add(ribbon('zip', 'metal', P+n*.0015, n, .0085, .003, paint=lambda t: shade(tone(t, '#8b93a0'), .55+.75*step(.35, .6, np.abs((t.m[:, 1]/.0060) % 1-.5)*2)), dens=1.3))
    # the collar: tall, flared, lit inside
    m = 46; u2, v2 = np.meshgrid(np.linspace(0, 1, m), np.linspace(0, 1, 9)); b = spline(G[-1], m)-V3(0, .006, 0); ang = .70+(2*np.pi-1.40)*np.linspace(0, 1, m); fr = np.exp(-(L(ang)/1.15)**2); H = .118-.016*fr+.020*np.exp(-((np.abs(L(ang))-.80)/.16)**2)+.016*np.exp(-(L(ang-np.pi)/.7)**2); c = V3(0, 0, nk[2]-.004); rad = unit((b-c)*[1, 0, 1]); G2 = b[None]+rad[None]*(-.006-.012*np.sin(v2*np.pi)+.016*v2**2.2+.014*fr*v2**2+.010*np.exp(-(L(ang-np.pi)/.5)**2)*v2**2)[..., None]*1.+V3(0, 1, 0)*(H*v2)[..., None]; G2 = G2+rad[None]*(.004*np.sin(u2*38)*v2*(1-fr))[..., None]
    def p_out(t): c = p_navy(t, seed=3); d = np.minimum((1-t.st[:, 1])*t.size[1], np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0]); c = shade(c, .86+.30*t.st[:, 1]); c = over(c, rgb('#1b2338'), 1-step(.0085, .0095, d)); return seam(c, d-.0095)
    co = face_out(grid('collar', 'cloth', G2, paint=p_out, dens=1.3), V3(0, 1.5, 0)); w = blend(rig, len(co.V), ('spine_03', .55), ('neck_01', .30), ('clavicle_l', .075), ('clavicle_r', .075)); co.W = w; o, inn = solid(co, .0075, ('glow', p_collar)); inn.dens = 1.1; k.P += [o, inn]
    rim = np.concatenate([G2[::-1, 0][:-1], G2[-1], G2[::-1, -1][::-1][1:]]) if 0 else np.concatenate([G2[:-1, 0], G2[-1], G2[:-1, -1][::-1]]); rn = unit((rim-c)*[1, 0, 1]); pr = ribbon('piping', 'glow', rim+rn*.0016-V3(0, .0055, 0), rn, .0042, .0022, paint=p_strip, dens=.9, ink=0); pr.W = blend(rig, len(pr.V), ('spine_03', .55), ('neck_01', .30), ('clavicle_l', .075), ('clavicle_r', .075)); k.P.append(pr)
    # light let into the chest and the back
    Jt = Y(1.30); jo = lambda y, d=.0: .026+.012*(1-np.clip((y-1.07)/.38, 0, 1))**2+d
    for s in (1, -1): k.add(trail('chev', 'glow', S, [(s*.66, Y(1.205)), (s*.92, Y(1.165)), (s*.74, Y(1.100))], .0085, .037, 22, .0035, paint=p_strip, dens=1.2, ink=0)); k.add(trail('chevb', 'leather', S, [(s*.66, Y(1.205)), (s*.92, Y(1.165)), (s*.74, Y(1.100))], .0185, .0345, 22, .0025, paint=p_hide('#151a28', 40, False), dens=1.))
    def bolt(w, o, mat, pa, nm, ink):
        pts = np.array([(.030, .118), (-.022, .010), (.006, .016), (-.020, -.104), (.034, .026), (.004, .022), (.052, .118)])*[w, 1]; pts = pts-pts.mean(0); c0 = 1.205; d = unit(np.roll(pts, -1, 0)-pts); nr = unit(np.stack([d[:, 1], -d[:, 0]], 1)+np.roll(np.stack([d[:, 1], -d[:, 0]], 1), 1, 0)); q = pts+nr*o; V = [S.at(np.array(np.pi-x/.150), np.array(Y(c0+y)), .036+(.003 if mat == 'glow' else 0)+zz) for zz in (.0, -.010) for x, y in q]; n = len(q); tri = [(0, 1, 6), (1, 2, 5), (1, 5, 6), (2, 3, 4), (2, 4, 5)]; F = np.array([(*f, -1) for f in tri]+[(i, (i+1) % n, (i+1) % n+n, i+n) for i in range(n)]); p = Part(nm, mat, np.array(V), F, None, paint=pa, crease=30, ink=ink, dens=1.1); nn = np.cross(p.V[1]-p.V[0], p.V[6]-p.V[0])
        if nn[2] > 0: p.F = np.where(p.F[:, 3:] >= 0, p.F[:, [3, 2, 1, 0]], p.F[:, [2, 1, 0, 3]])
        return p
    k.add(bolt(1.5, .007, 'leather', p_hide('#131826', 41, False), 'boltb', .6)); k.add(bolt(1.5, 0, 'glow', p_glow, 'bolt', 0))
    k.waist = bvh(np.concatenate([sh.V, jk.V]), np.concatenate([sh.tris(), jk.tris()+len(sh.V)]))

def legs(k):
    h, J, rig = k.h, k.J, k.rig; k.leg = {}; fy = h.floor+.022
    for s, sd in ((1, '_l'), (-1, '_r')):
        th, kn, an = (rig.pos(n+sd) for n in ('thigh', 'calf', 'foot')); VL, FL, _ = cut(h.v, h.tris, (h.v[:, 0]*s > .001)&~k.arm); tl = bvh(VL, FL); leg = k.leg[sd] = Sheath(tl, [th+V3(s*.005, .035, .0), mix(th, kn, .5)+V3(0, 0, .012), kn+V3(0, 0, -.004), mix(kn, an, .5)+V3(0, 0, -.024), an+V3(0, .012, -.012)], nt=64, na=64, rmax=.15, round_=2, even=3)
        m = lambda L: [(u0, v0, u1, v1, w, hh, sag) if s > 0 else (1-u0, v0, 1-u1, v1, w, hh, -sag) for u0, v0, u1, v1, w, hh, sag in L]
        fL = creases(m([(.05, .60, .34, .47, .016, .014, .02), (.95, .61, .66, .49, .016, .014, -.02), (.02, .42, .27, .28, .016, .012, .02), (.62, .74, .34, .84, .016, .017, .03), (.36, .68, .66, .78, .015, .016, .0), (.32, .88, .72, .94, .014, .016, .02), (.10, .90, .36, .78, .015, .014, .0), (.74, .16, 1.02, .36, .018, .014, 0), (.26, .08, .03, .26, .018, .014, 0), (.88, .88, 1.16, .95, .014, .014, .02), (.60, .36, .38, .28, .018, .011, 0), (.80, .08, 1.10, .20, .018, .012, .02), (.58, .20, .82, .30, .018, .010, .0), (.90, .74, 1.12, .84, .014, .012, .0)])); k.add(leg.tube('trousers'+sd, 'cloth', 36, 34, .0, .745, lambda a, t, q: .010+.010*step(.25, .6, q)+.012*step(.72, .93, q)-.012*step(.95, 1, q), fL, paint=p_trou))
        # knee: pad, rim, two straps
        kc = leg.at(np.array(0.), np.array(.512), .016); kd = dome(kc-V3(0, 0, .040), np.stack([V3(1, 0, 0), V3(0, 0, 1), V3(0, -1, 0)], 1), (.064, .062, .084)); sq = lambda S_, T: ((lambda X, Y_: (np.arctan2(X, -Y_), np.clip(np.hypot(X, Y_)*.34, 0, .6)))((S_-.5)*1.75*(1-.34*np.abs(T-.42)**1.4*1.6), (T-.46)*2.35))
        k.add(plate('knee'+sd, 'leather', kd, sq, 11, 11, .009, .004, .010, off=.002, bump=lambda S_, T: .006*np.exp(-np.abs(S_-.5)/.16)-.004*np.exp(-((T-.62)/.05)**2), paint=p_metal('#66718a', 3, rim='#9aa5b5'), dens=1.35), ('calf'+sd, .55), ('thigh'+sd, .45)); [k.add(box('kpin', 'metal', (lambda q: q)(kd(*sq(np.array(x), np.array(y)), np.array(.011))), np.eye(3), (.008, .008, .007), .002, paint=p_metal(STEEL, 4), dens=.8), ('calf'+sd, .55), ('thigh'+sd, .45)) for x, y in ((.24, .22), (.76, .22))]
        for q in (.452, .575): a = np.linspace(0, 2*np.pi, 25)[:-1]; R = leg.at(a, q, .027); k.add(ribbon('kstrap'+sd, 'leather', R, unit(R-leg.at(a, q, -.05)), .017, .004, True, paint=p_hide('#3c3434', 24)))
        # boots: shaft, padded lip, foot, sole with lamps, a steel strap, a ring lamp at the ankle
        fB = creases(m([(.1, .45, .4, .56, .03, .005, .02), (.6, .66, .95, .54, .03, .006, .02), (.3, .78, .7, .84, .03, .006, .02), (.8, .9, 1.2, .82, .03, .005, .02)])); k.add(leg.tube('boot'+sd, 'leather', 26, 13, .700, .998, lambda a, t, q: .024-.008*q**.7+.008*step(.75, 1, q), fB, paint=p_boot)); k.add(leg.tube('blip'+sd, 'leather', 26, 7, .685, .735, lambda a, t, q: .024+.012*np.sin(q*np.pi)**.7, None, paint=p_hide('#3a3d49', 22, False)))
        k.add(leg.tube('acuff'+sd, 'leather', 30, 9, .885, 1.0, lambda a, t, q: .021+.014*np.sin(np.clip(q*1.08, 0, 1)*np.pi)**.6+.006*(1-q)*np.cos(a)**2, None, paint=p_hide('#353843', 26, False), crease=60), 'foot'+sd)
        fd = unit((rig.pos('ball'+sd)-an)*[1, 0, 1]); fx = np.cross([0, 1, 0], fd); sec = spline(np.array([(-.083, .0015, .062, .050), (-.082, .012, .084, .032), (-.078, .034, .108, .010), (-.052, .045, .138, .0), (-.004, .047, .150, .0), (.045, .049, .138, .0), (.095, .053, .112, .0), (.140, .0565, .092, .0), (.180, .0545, .080, .001), (.212, .042, .064, .004), (.228, .024, .046, .010), (.233, .002, .030, .018)]), 21); a = np.linspace(0, 2*np.pi, 24, endpoint=False); ca, sa = np.cos(a), np.sin(a); fw = lambda p: step(-.02, .03, (p.V-rig.pos('ball'+sd))@fd)
        B_ = np.stack([an*[1, 0, 1]+fd*(z+.002)+fx*(w*sg(sa)*np.abs(sa)**.8+s*.004*np.sin(np.clip(z/.2, 0, 1)*np.pi))[:, None]+np.outer(fy+(tp+bt)/2+(tp-bt)/2*np.where(ca > 0, np.abs(ca)**1.1, -np.abs(ca)**.45)+.004*(ca > .2)*np.sin(z*90)*(.05 < z)*(z < .16), [0, 1, 0]) for z, w, tp, bt in sec]); fo = face_out(grid('foot'+sd, 'leather', B_, True, paint=p_boot, ang=np.tile(a, 21)), B_.mean((0, 1))); f = fw(fo); k.add(fo, ('foot'+sd, 1-f), ('ball'+sd, f))
        mm = np.linspace(-1, 1, 19); zz = np.sin(mm*np.pi/2)*.160+.076; hw = np.interp(zz, sec[:, 0], sec[:, 1])*1.12+.004; hw[0] = hw[-1] = .013; arc = np.interp(zz, [-.07, .0, .035, .07, .12, .23], [0, 0, .011, .007, .0, .008])
        def rim(kk, y, ins=0.): e = lambda q: an*[1, 0, 1]+np.outer(zz*kk+.075*(1-kk)+.002, fd)+np.outer((hw-ins)*kk*q+s*.004*np.sin(np.clip(zz/.2, 0, 1)*np.pi), fx)+np.outer(h.floor+y, [0, 1, 0]); return np.concatenate([e(1), e(-1)[::-1]])
        z0 = np.zeros(19); so = face_out(grid('sole'+sd, 'leather', np.stack([rim(.92, z0+.046), rim(1.02, z0+.044), rim(1.05, z0+.036), rim(1.05, z0+.020+arc*.3), rim(1.02, arc+.002), rim(.97, arc), rim(.2, arc+.001)]), True, paint=p_sole, crease=40)); f = fw(so); k.add(so, ('foot'+sd, 1-f), ('ball'+sd, f))
        lamp = rim(1.058, z0+.0285+arc*.3); n = len(lamp)
        for i0, i1 in ((0, 5), (7, 11), (13, 18), (20, 24), (26, 30), (32, 37)): q = spline(lamp[i0:i1+1], 9); nn = unit((q-an*[1, 0, 1]-fd*.075)*[1, 0, 1]); p = ribbon('lamp'+sd, 'glow', q, nn, .0098, .0030, paint=p_strip, dens=.9, ink=0); f = fw(p); k.add(p, ('foot'+sd, 1-f), ('ball'+sd, f))
        ra = np.linspace(-1.75, 1.75, 15); R = an*[1, 0, 1]+fd*.070+np.outer(np.sin(ra)*.0570, fx)+np.outer(fy+.050+.078*np.maximum(np.cos(ra), -.12)**1., [0, 1, 0])+np.outer(.010*np.cos(ra), fd); rn = unit(np.outer(np.sin(ra), fx)+np.outer(np.cos(ra), V3(0, 1, 0))+fd*.25); k.add(ribbon('bstrap'+sd, 'metal', R, rn, .030, .005, paint=p_metal(SILVER, 8), dens=1.2), 'foot'+sd)
        ac = leg.at(np.array(s*np.pi/2+.12), np.array(.945), .032); nn = unit(V3(s, .10, .10)); k.add(turned('ank'+sd, 'metal', [(.014, .006), (.015, .0085), (.021, .0085), (.0245, .004), (.0255, -.006)], 24, paint=p_metal('#3d4454', 9), dens=1.4).move(frame(nn), ac), 'foot'+sd); q = ring('ankl'+sd, 'glow', ac+nn*.0068, frame(nn), .0115, .0028, .002, 24, paint=p_glow, ink=0); q.X['core'] = np.full(len(q.V), .6); k.add(q, 'foot'+sd)
        k.add(trail('shin'+sd, 'glow', leg, [(s*1.20, .755), (s*1.12, .810), (s*1.34, .862)], .0078, .0225, 14, .003, paint=p_strip, ink=0))

def arms(k):
    h, J, rig, W = k.h, k.J, k.rig, k.W; k.hand = {}
    for s, sd in ((1, '_l'), (-1, '_r')):
        sh, el, wr = (rig.pos(n+sd) for n in ('upperarm', 'lowerarm', 'hand')); far = unit(wr-el); m1 = rig.pos('middle_01'+sd)
        A = Sheath(k.tree, [sh+V3(-s*.030, .012, .0), mix(sh, el, .30), mix(sh, el, .65), mix(el, wr, .02), mix(el, wr, .5), mix(el, wr, .97)], ref=V3(s*.85, .55, .0), nt=64, na=48, rmax=.115, round_=3, even=3); tl = lambda P: np.argmin(np.linalg.norm(A.C-P, axis=1))/(A.nt-1); te, tc = tl(el), tl(mix(el, wr, .40)); k.A = getattr(k, 'A', {}); k.A[sd] = (A, te, tc, tl(wr))
        m = lambda L: [(u0, v0, u1, v1, w, hh, sag) if s > 0 else (1-u0, v0, 1-u1, v1, w, hh, -sag) for u0, v0, u1, v1, w, hh, sag in L]; qe = te/tc
        fA = creases(m([(.20, qe-.05, .60, qe-.14, .030, .013, .02), (.30, qe+.06, .70, qe+.13, .028, .012, .02), (.05, qe-.22, .38, qe-.30, .032, .010, .03), (.55, qe-.28, .90, qe-.18, .032, .010, .03), (.10, .20, .45, .32, .034, .010, .0), (.62, .16, .95, .30, .034, .009, .0), (.80, .80, 1.15, .90, .026, .011, .02), (.35, .88, .68, .95, .026, .011, .02), (.85, qe-.02, 1.1, qe+.06, .03, .008, .0)])); k.add(A.tube('sleeve'+sd, 'cloth', 30, 27, .0, tc, lambda a, t, q: .017+.003*np.sin(q*np.pi)+.008*step(.85, .97, q)-.012*step(.97, 1, q), fA, paint=p_sleeve))
        rb = lambda a, t, q: .014+.013*np.sin(np.clip(q*1.02, 0, 1)*np.pi)**.55+.0016*np.cos(a*22); k.add(A.tube('cuff'+sd, 'cloth', 66, 7, tc-.035, tc+.075, rb, None, paint=p_rib('#9b9da3', 22, 4), crease=60))
        # skin from the cuff to the glove
        d = (h.v-el)@far; side = h.v[:, 0]*s > 0; l = np.linalg.norm(wr-el); nm = [rig.names[i] for i in k.dom]; lower = side&k.arm&(d > l*.30)&(d < l*.97)&(np.linalg.norm(h.v-mix(el, wr, .6), axis=1) < .16); V, F, ix = cut(h.v, h.tris, lower); p = Part('fore'+sd, 'skin', V, F, paint=p_flesh, ink=.9, dens=.9); p.W = W[ix]; cylinder_uv(p, el, wr, (0, .3, 1)); k.P.append(p)
        # the hand: bare finger ends, a black glove that stops at the middle joint
        fn = ('index', 'middle', 'ring', 'pinky', 'thumb'); hd = side&np.array([n_[-2:] == sd and n_.startswith(('hand',)+fn) for n_ in nm])|(side&k.arm&((h.v-wr)@far > -.030)&(np.linalg.norm(h.v-wr, axis=1) < .25)); al = np.zeros(len(h.v))
        for f in fn: a, b, c = (rig.pos(f'{f}_0{q}{sd}') for q in (1, 2, 3)); on = np.array([n_.startswith(f) for n_ in nm])&side; q = (h.v-a)@unit(b-a)/np.linalg.norm(b-a) if f != 'thumb' else 1+(h.v-b)@unit(c-b)/np.linalg.norm(c-b)-.25; al = np.where(on, q, al)
        N = normals(h.v, h.tris); V, F, ix = cut(h.v, h.tris, hd&(al > .58)); p = Part('fingers'+sd, 'skin', V, F, paint=p_flesh, ink=.7, dens=.75); p.W = W[ix]; unwrap(p, angle=70); k.P.append(p)
        V, F, ix = cut(h.v, h.tris, hd&(al < .92)); kb = (V-wr)@unit(m1-wr); hem = step(.30, .66, al[ix]); V = V+N[ix]*(.0028+.0022*hem)[:, None]; g = Part('glove'+sd, 'leather', V, F, paint=lambda t: over(shade(pt.leather(t, BLACK, 25, .5), 1.05), INK, line(t.x['al']-.66, .09)*.9), dens=1.0, ink=.7, al=al[ix]); g.W = W[ix]; unwrap(g, angle=70); k.P.append(g)
        dors = -s*rig.W[rig.i('hand'+sd)][:, 0]; fd = unit(m1-wr); dors = unit(dors-fd*(dors@fd)); HR = np.stack([np.cross(fd, dors), fd, dors], 1); rad_ = unit(rig.pos('index_01'+sd)-rig.pos('pinky_01'+sd)); rad_ = unit(rad_-fd*(rad_@fd)); k.hand[sd] = (wr, m1, fd, rad_, dors)
        a = np.linspace(0, 2*np.pi, 25)[:-1]
        for off_, w_, t_, col in ((.0075, .034, -.035, BLACK), (.0115, .018, -.030, '#4a4d59')): R = A.at(a, k.A[sd][3]+t_, off_); k.add(ribbon('wrist'+sd, 'leather', R, unit(R-A.at(a, k.A[sd][3]+t_, -.03)), w_, .005, True, paint=p_hide(col, 27, False)))
        K = mix(wr, m1, .52)+dors*.013; k.add(plate('hback'+sd, 'leather', lambda a_, t, o: K+HR[:, 0]*np.asarray(a_)[..., None]+fd*np.asarray(t)[..., None]+dors*(np.asarray(o)-np.asarray(a_)**2*9-np.asarray(t)**2*3)[..., None], lambda S_, T: ((S_-.5)*.058*(1-.25*np.abs(T-.5)), (T-.5)*.056), 6, 6, .005, .002, .006, off=.003, paint=p_hide('#454955', 8, False)), 'hand'+sd)
        for f in fn[:4]: c = rig.pos(f'{f}_01{sd}')+dors*(.0125 if f != 'pinky' else .0105)+fd*.004; k.add(box('kbase'+sd, 'leather', c, HR, (.0165, .026, .0075), .003, paint=p_hide('#191b23', 9, False), dens=.6, ink=.5), ('hand'+sd, .6), (f'{f}_01{sd}', .4)); q = box('kglow'+sd, 'glow', c+dors*.0035, HR, (.0085, .0165, .0042), .0018, paint=p_glow, dens=.8, ink=0); q.X['core'] = np.full(len(q.V), .45); k.add(q, ('hand'+sd, .6), (f'{f}_01{sd}', .4))
        # lit band and the silver yoke: three lapped plates from the collar to the arm
        k.add(trail('band'+sd, 'glow', A, [(x, te*.66) for x in np.linspace(0, 2*np.pi, 25)], .0125, .0235, 25, .0035, paint=p_strip, dens=1.1, ink=0)); k.add(trail('bandb'+sd, 'leather', A, [(x, te*.66) for x in np.linspace(0, 2*np.pi, 25)], .027, .0215, 25, .003, paint=p_hide('#1a2033', 42, False)))
        up = unit(V3(s*.62, .78, .0)); ad = unit(el-sh); R = np.stack([V3(0, 0, 1)*-s, up, unit(np.cross(V3(0, 0, 1)*-s, up))], 1); R[:, 2] = np.cross(R[:, 0], R[:, 1]); pc = sh+V3(-s*.020, -.022, -.004); dm = dome(pc, R, (.100, .101, .104)); along = R.T@ad
        def lame(l0, l1, w, tip=.05): return lambda S_, T: (lambda X, Y_: (np.arctan2(X, Y_*sg(along[2])), np.hypot(X, Y_)))((S_-.5)*w*(1-.16*(2*T-1)**2), l0+(l1-l0)*T+tip*(1-(2*S_-1)**2))
        for i, (l0, l1, w, o_, t_) in enumerate([(-.26, .10, .94, .018, .03), (.04, .27, .86, .011, .05), (.20, .37, .52, .006, .04)]): k.add(plate(f'yoke{i}'+sd, 'leather' if i < 2 else 'metal', dm, lame(l0, l1, w, t_), 12, 8, .008, .0035, .0, off=o_, paint=p_yoke if i < 2 else p_metal(SILVER, 14), dens=1.45), ('upperarm'+sd, (.35, .62, .75)[i]), ('clavicle'+sd, (.65, .38, .25)[i]))
        c = dm(*lame(.04, .27, .86, .05)(np.array(.5), np.array(.42)), np.array(.0205)); n = unit(c-pc); F_ = frame(n, -ad); q = ring('mark'+sd, 'glow', c, F_, .0165, .0026, .0022, 24, lambda x: 1/np.maximum(np.abs(np.cos(x))*.9+np.abs(np.sin(x))*.55, .2)*.8, paint=p_glow, ink=0); q.X['core'] = np.full(len(q.V), .3); k.add(q, ('upperarm'+sd, .62), ('clavicle'+sd, .38))
        pistol(k, s, sd)

def pistol(k, s, sd):
    """The arc pistol. Local: +Y down the barrel, +Z up, grip below. Coils between copper shells, a lit drum, a steel spine."""
    wr, m1, fd, rad_, dors = k.hand[sd]; f = 1.06; B = []; side = np.cross(fd, rad_); R = np.stack([side, fd, rad_], 1); gy = axis_rot([1, 0, 0], .10); R = R@gy; at = mix(wr, m1, .80)-dors*.031+rad_*.004; rig = k.rig; rig.add('wp_gun'+sd, 'hand'+sd, at, rig.W[rig.i('hand'+sd)]); add = B.append; st, cu, dk = p_metal(STEEL, 50), p_copper, p_metal('#4c5362', 52)
    lat = np.stack([V3(1, 0, 0), V3(0, 0, -1), V3(0, 1, 0)], 1)  # turned pieces point down the barrel
    add(prism('frame', 'leather', [(-.050, .030), (-.046, .078), (-.020, .088), (.262, .088), (.268, .080), (.268, .070), (.030, .066), (.018, .018), (-.030, .014)], .024, .0025, paint=st)); add(prism('rail', 'metal', [(-.046, .086), (-.040, .097), (.248, .097), (.258, .088), (.258, .084), (-.046, .084)], .017, .002, paint=dk))
    for y0, l, hh in ((-.040, .022, .017), (.226, .020, .013), (.09, .05, .004)): add(prism('sight', 'metal', [(y0, .094), (y0+.004, .096+hh), (y0+l*.6, .096+hh), (y0+l, .094)], .011, .0016, paint=st))
    add(prism('under', 'leather', [(.020, .004), (.020, .030), (.262, .030), (.270, .022), (.270, .004), (.258, -.006), (.050, -.006)], .034, .003, paint=st)); add(prism('shoe', 'metal', [(.105, -.014), (.100, -.004), (.245, -.004), (.240, -.014)], .026, .002, paint=dk))
    for x in (1, -1):  # copper shells, one each side, cut away over the coil
        sk_ = lambda P: [V3(x*a, b, c) for a, b, c in P]; out = lambda y0, y1, z0, z1, w0=.0235, c=.006: sk_([(.010, y0, z0), (.010, y1, z0), (.010, y0, z1), (.010, y1, z1), (w0, y0, z0+c), (w0, y1-c, z0+c), (w0, y0, z1-c), (w0, y1-c, z1-c), (w0-.004, y1, z0+c), (w0-.004, y1, z1-c)]); add(hull('shellA', 'leather', out(.172, .272, .028, .090, .0265), .0028, paint=cu)); add(hull('shellB', 'leather', out(.080, .174, .074, .090, .0225, .004), .002, paint=cu)); add(hull('shellC', 'leather', out(.080, .174, .026, .038, .0225, .004), .002, paint=cu))
        for y0 in (.190, .204, .218): add(hull('vent', 'leather', sk_([(.0250, y0, .066), (.0250, y0+.007, .066), (.0250, y0, .086), (.0250, y0+.007, .086), (.0272, y0+.001, .067), (.0272, y0+.006, .067), (.0272, y0+.001, .084), (.0272, y0+.006, .084)]), .0005, paint=p_metal('#15171d', 3, wear=.1)))
        for y0, z0, r in ((.246, .046, .0050), (.090, .012, .0062), (.236, .012, .0062), (-.026, .050, .0070)): add(turned('rivet', 'metal', [(.0006, .0035), (r*.7, .0035), (r, .0018), (r*1.05, -.003)], 10, paint=p_brass if r > .006 else st, dens=.8).move(frame(V3(x, 0, 0), (0, 0, 1)), V3(x*(.0262 if z0 > .03 and y0 > 0 else .0175 if y0 > 0 else .0128), y0, z0)))
    for j, y0 in enumerate(np.linspace(.090, .164, 5)): add(turned('wind', 'metal', [(.0165, .0030), (.0195, .0026), (.0205, 0), (.0195, -.0026), (.0165, -.0030)], 16, paint=cu, dens=.7).move(lat, V3(0, y0, .0555)))
    add(turned('drum', 'metal', [(.006, .034), (.026, .034), (.031, .030), (.0315, .018), (.029, .016), (.029, -.016), (.0315, -.018), (.031, -.032), (.020, -.034)], 24, paint=p_metal('#5d6675', 55), dens=1.1, crease=30).move(lat, V3(0, .042, .052)))
    add(turned('muzzle', 'metal', [(.0125, .004), (.0135, .016), (.0165, .018), (.0200, .014), (.0215, .004), (.0215, -.006)], 22, paint=p_metal('#5b6473', 56), dens=1.1).move(lat, V3(0, .272, .0585))); add(turned('barrel2', 'metal', [(.004, .004), (.0055, .008), (.0085, .007), (.0090, -.004)], 14, paint=dk, dens=.8).move(lat, V3(0, .268, .012)))
    add(prism('grip', 'leather', [(-.046, .030), (.016, .022), (.010, -.012), (-.012, -.100), (-.056, -.108), (-.062, -.096), (-.048, -.030), (-.058, .006)], .031, .006, paint=p_hide('#5a3a30', 60, False))); add(prism('butt', 'metal', [(-.012, -.098), (-.058, -.106), (-.062, -.116), (-.054, -.122), (-.008, -.112)], .034, .003, paint=st)); add(prism('spine', 'metal', [(-.050, .034), (-.060, .004), (-.050, -.028), (-.058, -.070), (-.063, -.070), (-.056, -.030), (-.068, .010), (-.056, .050)], .020, .002, paint=st)); add(prism('hammer', 'metal', [(-.046, .078), (-.064, .100), (-.072, .100), (-.060, .070)], .010, .002, paint=dk))
    a = np.linspace(-.2, np.pi+.35, 15); gp = np.stack([0*a, .036-.026*np.cos(a)*1.0, .010-.040*np.sin(a)**.9 if 0 else .010-.038*np.clip(np.sin(a), 0, 1)**.8], 1); gn = unit(gp-V3(0, .036, .006)); add(ribbon('guard', 'metal', gp, gn, .012, .004, paint=st, dens=.9)); add(prism('trigger', 'metal', [(.030, .012), (.036, .012), (.034, -.014), (.028, -.018), (.029, -.004)], .007, .0015, paint=p_brass))
    G = []; q = turned('core', 'glow', [(.0118, .0450), (.0128, .030), (.0128, -.030), (.0118, -.045)], 14, paint=p_glow, dens=1., ink=0).move(lat, V3(0, .127, .0555)); q.X['core'] = np.full(len(q.V), .75); G.append(q); q = face_out(turned('bore', 'glow', [(.0006, .009), (.006, .0085), (.0128, .004)], 14, paint=p_glow, ink=0), V3(0, 0, -.1)).move(lat, V3(0, .272, .0585)); q.X['core'] = np.repeat([1., .8, .3], 14); G.append(q)
    for j in range(6): a = j*np.pi/3+np.pi/6; n = V3(np.sin(a), 0, np.cos(a)); q = box('slot', 'glow', V3(0, .042, .052)+n*.0296, np.stack([np.cross(V3(0, 1, 0), n), V3(0, 1, 0), n], 1), (.0095, .025, .0036), .0016, paint=p_glow, ink=0); q.X['core'] = np.full(len(q.V), .5); G.append(q)
    for p in B+G: p.name += sd; p.ink = p.ink*.85; p.dens *= 1.15; p.mat = 'glowl' if p.mat == 'glow' and s > 0 else p.mat; k.add(p.move(R, at, f), 'wp_gun'+sd)

def gear(k):
    """Harness, belt, pouches and the spark cell between his shoulder blades."""
    S, Y, rig, h = k.S, k.Y, k.rig, k.h; spin = (('spine_03', .7), ('spine_02', .3)); L = lambda a: np.angle(np.exp(1j*np.asarray(a))); jt = k.waist
    def lay(nm, pts, w, n=40, closed=False, col=LEA, lift=.004): k.add(strap(nm, 'leather', [S.at(np.array(a), np.array(Y(y)), .045) for a, y in pts], jt, w, .0055, lift, n, closed, 5, paint=p_hide(col, 32), dens=1.25), n=5)
    for s in (1, -1): lay('brace', [(s*.98, 1.215), (s*.78, 1.30), (s*.72, 1.385), (s*1.05, 1.470), (s*1.9, 1.478), (s*2.45, 1.420), (s*2.72, 1.355)], .036, 34, lift=.006)
    lay('round', [(x, 1.235-.020*np.cos(x)) for x in np.linspace(.80, 2*np.pi-.80, 15)], .032, 50); lay('sash', [(-.95, 1.245), (-.55, 1.205), (-.10, 1.155), (.36, 1.115), (.80, 1.085)], .034, 24, lift=.007)
    def buckle(a, y, up, r=.021, mat=SILVER, d=.006): P = S.at(np.array(a), np.array(Y(y)), .05); q, n, *_ = jt.find_nearest(Vector(P)); q, n = np.array(q), np.array(n); n = unit(n*[1, .3, 1]); F_ = frame(n, up); sq = lambda x: 1/np.maximum(np.abs(np.cos(x))*.84, np.abs(np.sin(x))*1.12); k.add(ring('bk', 'metal', q+n*(.010+d-.004), F_, r, r*.24, .0055, 28, sq, paint=p_metal(mat, 61) if mat != BRASS else p_brass, dens=1.8)); k.add(box('bkp', 'metal', q+n*(.0135+d-.004), F_, (.005, r*1.7, .004), .0012, paint=p_brass, dens=1.2))
    for s in (1, -1): buckle(s*.735, 1.345, (s*.15, 1, 0), .0225); buckle(s*.90, 1.243, (0, 1, 0), .0215, BRASS)
    buckle(-.10, 1.157, (-.75, 1, 0), .0215, BRASS); hip = k.J['pelvis'][1]
    # belt
    def loop(y, tilt, roll, off, n=44): a = np.linspace(0, 2*np.pi, n, endpoint=False); yy = y+tilt*np.cos(a)+roll*np.sin(a); R = S.at(a, Y(yy), off); R = (np.roll(R, 1, 0)+np.roll(R, -1, 0)+2*R)/4; c = np.stack([0*a, yy, np.interp(yy, S.C[:, 1], S.C[:, 2])], 1); return R, unit((R-c)*[1, 0, 1])
    R, N = loop(hip+.030, -.004, 0, .024); k.add(ribbon('belt', 'leather', R, N, .044, .006, True, paint=p_hide(LEA, 28), dens=1.2)); f = R[0]+V3(0, 0, .007); k.add(prism_z('clasp', f, [(-.034, -.016), (-.040, .0), (-.034, .016), (-.006, .020), (-.006, -.020)], .012, p_metal(SILVER, 62))); k.add(prism_z('clasp2', f, [(.034, -.016), (.040, .0), (.034, .016), (.002, .020), (.002, -.020)], .012, p_metal(SILVER, 63))); k.add(box('clasp3', 'metal', f+V3(-.002, 0, .002), np.eye(3), (.014, .013, .016), .002, paint=p_metal('#5b6474', 64)))
    def pouch(c, n, w, hh, d, *b, col=LEA): fr = frame(n); n = fr[:, 2]; k.add(box('pouch', 'leather', c, fr, (w, hh, d), .008, 2, paint=p_hide(col, 30, False), dens=1.1), *b); k.add(box('flap', 'leather', c+fr[:, 1]*hh*.26+n*.003, fr, (w*1.08, hh*.50, d*1.10), .007, 2, paint=p_hide('#5e463b', 31, False), dens=1.1), *b); k.add(box('tab', 'leather', c+fr[:, 1]*hh*.02+n*d*.56, fr, (w*.26, hh*.34, .005), .0015, paint=p_hide('#3a2c27', 35, False)), *b); k.add(turned('stud', 'metal', [(.0006, .004), (.0045, .0038), (.0062, .001), (.006, -.002)], 10, paint=p_brass).move(frame(n), c-fr[:, 1]*hh*.07+n*(d*.56+.0025)), *b)
    for i, w, hh in ((33, .050, .078), (37, .046, .072), (9, .056, .070), (14, .046, .064)): pouch(R[i]+N[i]*.024-V3(0, .030, 0), N[i], w, hh, .034, ('pelvis', .8), ('thigh_r' if R[i][0] < 0 else 'thigh_l', .2))
    # the thigh rig on his right, one strap on his left
    for sd, s in (('_r', -1), ('_l', 1)):
        leg = k.leg[sd]; a = np.linspace(0, 2*np.pi, 29)[:-1]
        for q in ((.175, .27) if s < 0 else (.235,)): P = leg.at(a, q+.010*np.cos(a), .022); k.add(ribbon('thigh'+sd, 'leather', P, unit(P-leg.at(a, q, -.06)), .026, .005, True, paint=p_hide(LEA, 36), dens=1.1), n=4); c = leg.at(np.array(s*.55), np.array(q+.008), .026); k.add(box('tclip', 'metal', c, frame(unit(c-leg.at(np.array(s*.55), np.array(q), -.06))), (.030, .032, .007), .002, paint=p_metal(SILVER, 65)), 'thigh'+sd)
        if s < 0:
            c = leg.at(np.array(-1.50), np.array(.215), .044); pouch(c, unit(V3(-1, .06, .12)), .066, .135, .040, 'thigh_r'); g = [R[34]-V3(0, .01, 0), mix(R[34], c, .5)+V3(-.012, .0, .012), c+V3(.0, .060, .010)]; P = spline(np.array(g), 12); k.add(ribbon('drop', 'leather', P, np.tile(unit(V3(-1, .1, .35)), (12, 1)), .022, .005, paint=p_hide(LEA, 37)), ('pelvis', .5), ('thigh_r', .5))
    # the spark cell: a caged coil that says from behind who he is
    c = S.at(np.array(np.pi), np.array(Y(1.385)), .060); up = unit(V3(0, 1, -.10)); n = unit(V3(0, .1, -1)); F_ = frame(n, up); ax = np.stack([F_[:, 0], -F_[:, 2], F_[:, 1]], 1); b = (('spine_03', 1.),)
    k.add(hull('cradle', 'metal', [c+F_@V3(x, y, z) for x, y, z in ((-.060, .040, -.028), (.060, .040, -.028), (-.050, -.062, -.028), (.050, -.062, -.028), (-.050, .034, -.008), (.050, .034, -.008), (-.040, -.052, -.008), (.040, -.052, -.008))], .004, paint=p_metal('#4b5365', 66), dens=1.2), *b); q = turned('cell', 'glow', [(.0200, .040), (.0215, .030), (.0215, -.030), (.0200, -.040)], 18, paint=p_glow, ink=0, dens=1.1).move(ax, c); q.X['core'] = np.full(len(q.V), .55); k.add(q, *b)
    for y, r, hh, pa in ((.046, .030, .012, p_copper), (-.046, .030, .012, p_copper)): k.add(turned('cap', 'metal', [(.0006, hh*1.25), (r*.55, hh*1.2), (r*.62, hh*.8), (r*.92, hh*.75), (r, hh*.3), (r, -hh*.6), (r*.9, -hh)] if y > 0 else [(r*.9, hh), (r, hh*.6), (r, -hh*.3), (r*.92, -hh*.75), (r*.62, -hh*.8), (r*.55, -hh*1.2), (.0006, -hh*1.25)], 22, paint=pa, dens=1.4).move(ax, c+up*y), *b)
    for y in (-.020, .0, .020): k.add(turned('cring', 'metal', [(.0220, .0042), (.0265, .0036), (.0280, 0), (.0265, -.0036), (.0220, -.0042)], 20, paint=p_copper, dens=1.2).move(ax, c+up*y), *b)
    for x in (-1, 1): k.add(prism_f('cbar', c, F_, [(x*.033, .060), (x*.044, .050), (x*.044, -.056), (x*.033, -.064), (x*.026, -.056), (x*.033, -.046), (x*.033, .044), (x*.026, .052)], -.012, .014, p_metal(STEEL, 67)), *b)
def prism_z(name, c, pts, d, paint): return hull(name, 'metal', [c+V3(x, y, z) for x, y in pts for z in (-d/2, d/2)], .0025, paint=paint, dens=1.4)
def prism_f(name, c, F_, pts, z0, z1, paint):
    """A closed outline (may be hollow-sided) given depth in frame F_."""
    n = len(pts); V = np.array([c+F_@V3(x, y, z) for z in (z1, z0) for x, y in pts]); bm = bmesh.new(); vs = [bm.verts.new(v) for v in V]; bm.faces.new(vs[:n]); bm.faces.new(vs[n:][::-1]); [bm.faces.new((vs[i], vs[i+n], vs[(i+1) % n+n], vs[(i+1) % n])) for i in range(n)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return from_bm(name, 'metal', bm, .0018, paint=paint, dens=1.3)

def tails(k):
    """Two tongues of cloth that stream from the back of his belt, edged with light."""
    S, Y, rig = k.S, k.Y, k.rig; hip = k.J['pelvis'][1]; nu, nv = 7, 16; T = []; rows = [.06, .37, .68, 1.]
    for i, s in enumerate((1, -1)):
        u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); w = .088*(1-.38*v**2.); x = s*(.056+.030*v)+(u-.5)*w; y = hip+.045-.56*v-.060*v*(1-np.abs(2*u-1))*step(.8, 1, v)-.02*v*(u if s > 0 else 1-u); z = S.at(np.pi-x[0]/.16, Y(np.full(nu, hip+.03)), .036)[:, 2][None]-.035*np.sin(v*np.pi*.6)-.030*v+.006*np.cos((u-.5)*2*np.pi)*step(0, .4, v); G = np.stack([x, y, z], -1); p = face_out(grid(f'tail{i}', 'cloth', G, paint=p_tail, dens=1.2, u=u.ravel(), v=v.ravel()), V3(0, .7, .2)); chains(rig, 'tail', [[]]*i+[[G[int(round(q*(nv-1))), nu//2] for q in rows]], 'pelvis') if 0 else T.append((p, [G[int(round(q*(nv-1))), nu//2] for q in rows], G))
    chains(rig, 'tail', [t[1] for t in T], 'pelvis')
    for i, (p, _, G) in enumerate(T):
        v = p.X['v']; w = sheet_weights(rig, 'tail', 2, 3, np.full(len(v), float(i)), v, 'pelvis', .08); p.W = w; k.P += solid(p, .0055, ('cloth', p_lining)); e = np.concatenate([G[2:-1, 0], G[-1], G[2:-1, -1][::-1]]); nb = np.tile(V3(0, 0, -1.), (len(e), 1)); c = G[:, nu//2].mean(0); ins = unit((np.stack([np.full(len(e), c[0]), np.clip(e[:, 1], c[1]-.2, 9), e[:, 2]], 1)-e)*[1, 1, 0])*.0075; r = ribbon('tedge', 'glow', e+ins+nb*.0012, nb, .0050, .0022, paint=p_strip, ink=0, dens=.9); yy = np.clip((G[0, 0, 1]-r.V[:, 1])/.56, 0, 1); r.W = sheet_weights(rig, 'tail', 2, 3, np.full(len(yy), float(i)), yy, 'pelvis', .08); k.P.append(r)
def p_tail(t): c = p_navy(t, seed=17); v = t.st[:, 1]; c = shade(c, 1.12-.30*v); d = np.minimum(np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0]*(1-.3*v), (1-v)*t.size[1]); return seam(c, d-.016)

def build():
    k = Kit(); head(k)
    if ONLY != 'head': clothes(k); legs(k); arms(k); gear(k)
    hair_weights(k)
    if ONLY != 'head': tails(k)
    for p in k.P: p.W = pad(p.W, k.rig); p.V = p.V-[0, k.h.floor, 0]
    for q in k.rig.P[1:]: q -= [0, k.h.floor, 0]
    return k.P, k.rig, k.h

if __name__ == '__main__':
    import time; T0 = time.time(); look.clear(); P, rig, h = build(); print('built', round(time.time()-T0, 1), 's', len(P), 'parts', sum(len(p.tris()) for p in P), 'triangles', len(rig.names), 'bones'); pt.occlusion(P, 12 if Q else 48, .16); S = 1024 if Q else 2048
    img = pt.sheet(P, S, 1 if Q else 2); out = os.environ.get('OUT', '.'); tex = pt.save(img, f'{out}/vane_base.webp', 92); png = pt.save(img, f'{out}/vane_base.png'); print('painted', round(time.time()-T0, 1)); glb.figure(f'{out}/vane_raw.glb', 'vane', P, rig, tex)
    for a in sys.argv[2:]:
        for i, p in enumerate(P): look.to_obj(f'{p.name}{i}', p.V, p.F, p.uv*[1, -1]+[0, 1], png)
        V = {'body': [(0, .08, 4.8, (0, .96, 0), 24), (35, .1, 4.8, (0, .96, 0), 24), (90, .08, 4.8, (0, .96, 0), 24), (180, .15, 4.8, (0, .96, 0), 24), (215, .2, 4.8, (0, .96, 0), 24)], 'face': [(0, 0, 1.3, (0, 1.78, .04), 22), (-32, 0, 1.3, (0, 1.78, .04), 22), (80, 0, 1.3, (0, 1.78, .04), 22), (165, .2, 1.3, (0, 1.78, 0), 22)], 'arms': [(60, .3, 1.2, (.46, 1.2, .1), 24), (-60, .3, 1.2, (-.46, 1.2, .1), 24), (-150, .3, 1.2, (-.46, 1.2, .1), 24), (150, .3, 1.2, (.46, 1.2, .1), 24)], 'legs': [(25, .2, 2, (0, .38, 0), 24), (160, .2, 2, (0, .38, 0), 24), (80, .2, 1.3, (.1, .2, 0), 24)], 'torso': [(0, .1, 1.8, (0, 1.35, 0), 24), (40, .2, 1.8, (0, 1.35, 0), 24), (180, .2, 1.8, (0, 1.35, 0), 24), (140, .3, 1.8, (0, 1.35, 0), 24)]}[a]
        look.shoot(f'{out}/vane_{a}.png', V, (420, 800) if a == 'body' else (480, 560), 10)
    print('done', round(time.time()-T0, 1))

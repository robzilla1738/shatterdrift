"""Kael, the Ember Fist: a flame of a mane, one lacquered shoulder, half a cape with the sun on it, and two furnaces for hands."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from lib import *
import paint as pt, glb, look
from paint import line, over, shade
GOLD, PALE, UMBER, CRIM, WINE, HIDE, BLACK, TROU, BONE, SKIN = '#a46c26', '#dcae62', '#42240f', '#7e1420', '#3d0e19', '#4b3128', '#2f251f', '#4b3a34', '#cbb594', '#875c48'
INK = rgb('#15110f')
Q = os.environ.get('QUICK')
TAU = 2*np.pi

def figure():
    m = 'macrodetails/'; B = 'maxmuscle-averageweight'; e = 'expression/'
    h = body.Human({m+'african-male-young': .36, m+'caucasian-male-young': .54, m+'asian-male-young': .10, m+'universal-male-young-'+B: .95, m+f'proportions/male-young-{B}-idealproportions': .9, 'torso/torso-muscle-pectoral-incr': .6, e+'MouthLeftPullUp': 1.0, e+'MouthRightPullUp': .6, e+'MouthLeftPullSide': .5, e+'MouthRightPullSide': .3, e+'LeftCheekUp': .5, e+'RightCheekUp': .2, e+'LeftOuterBrowUp': .4, e+'LeftInnerBrowUp': .15, e+'RightBrowDown': .2, e+'LeftUpperLidOpen': .25, e+'RightUpperLidOpen': .10}, 1.775)
    body.style_face(h, eye=1.34, eye_up=.001, apart=.0008, tilt=.10, jaw=.99, chin=1.08, nose=.84, lips=.90, mouth=1.04, cheek=.0016, skull=1.11, brow=-.0022, neck=1.10)
    # heroic breadth: the chest opens, the arms thicken, the waist stays
    V = h.v; n = h.j('neck01____head')[1]; y = V[:, 1]; k = step(1.04, 1.34, y)*(1-step(n-.02, n+.05, y)*(np.abs(V[:, 0]) < .13)); V[:, 0] *= 1+.075*k; V[:, 2] += .03*k*np.clip(V[:, 2], 0, .2)
    for s in 'LR':
        a, b, c = (h.j(f'{j}.{s}____head') for j in ('upperarm01', 'lowerarm01', 'wrist'))
        for p, q, g in ((a, b, .10), (b, c, .08)): d = unit(q-p); t = (V-p)@d/np.linalg.norm(q-p); r = V-p-np.outer((V-p)@d, d); f = np.exp(-((t-.5)/.42)**4)*(np.linalg.norm(r, axis=1) < .11)*(np.sign(V[:, 0]) == (1 if s == 'L' else -1))*(np.abs(V[:, 0]) > .15); V += r*(g*f)[:, None]
        body.scale_hands(h, 1.30, s)
    h.v[:, 1] += .022; h.floor = -body.stretch_legs(h, 1.07)-.022; return h

# ---- cutting the body's own surface into clothes ------------------------------------------------------------------
def clip(V, F, f, *X):
    """The part of a triangle mesh where f > 0, cut clean along f = 0. X: per-vertex arrays carried along."""
    V = [*V]; f = [*f]; X = [[*x] for x in X]; out = []; made = {}
    def cutp(a, b):
        k = (min(a, b), max(a, b))
        if k not in made: t = f[a]/(f[a]-f[b]); made[k] = len(V); V.append(V[a]*(1-t)+V[b]*t); f.append(0.); [x.append(x[a]*(1-t)+x[b]*t) for x in X]
        return made[k]
    for T in F:
        g = [f[i] > 0 for i in T]; n = sum(g)
        if n == 3: out.append([*T])
        elif n: 
            P = []
            for i in range(3):
                a, b = T[i], T[(i+1) % 3]
                if g[i]: P.append(a)
                if g[i] != g[(i+1) % 3]: P.append(cutp(a, b))
            out.append(P[:3]); len(P) == 4 and out.append([P[0], P[2], P[3]])
    F = np.array(out); u, i = np.unique(F, return_inverse=True); return np.array(V)[u], i.reshape(F.shape), np.array(f)[u], *[np.array(x)[u] for x in X]
def loops(p):
    """Open borders of a part, as lists of points in order."""
    e = {}; W, inv = pt.weld(p.V)
    for r in inv[p.tris()]:
        for a, b in ((0, 1), (1, 2), (2, 0)): e[r[a], r[b]] = 1
    nx = {a: b for a, b in e if (b, a) not in e}; out = []
    while nx:
        a = next(iter(nx)); c = [a]
        while c[-1] in nx: c.append(nx.pop(c[-1]))
        if len(c) > 8: out.append(W[c[:-1] if c[0] == c[-1] else c])
    return out

# ---- painters ----------------------------------------------------------------------------------------------------
full = lambda t, c: np.broadcast_to(rgb(c) if isinstance(c, str) else c, t.P.shape)*1.
def p_gold(t):
    """Old gold: umber in the hollows, warm body, a pale cool sky catch and a drawn dark horizon; never one flat yellow."""
    n = fbm(t.P, 17, 4, 5)-.5; s = t.N[:, 1]*.75+n*.45; c = full(t, GOLD)*(1+.22*n)[:, None]; c = mix(c, rgb('#5e3615'), (step(.02, -.30, s)*.8)[:, None]); c = mix(c, rgb('#c98f3c'), (step(.16, .40, s)*.60)[:, None]); c = over(c, rgb('#5c3820'), line(s-.08, .045)*.55); c = over(c, rgb(PALE), line(s-.55, .10)*.7)
    c = over(c, rgb(UMBER), np.clip(t.hol, 0, 1)*.7+step(.60, .80, fbm(t.P, 31, 3, 9))*.35); c = c*mix(.55, 1.03, t.ao)[:, None]; return over(c, rgb('#eec27a'), np.clip(t.x.get('edge', 0*n), 0, 1)*.7*step(.2, .55, noise(t.P, 60, 2)+.15))
def p_plate(col, trim=True, seed=0, hot=None):
    """Lacquered or blackened steel with a gold rim, an inked gap inside the rim and a soft painted bloom."""
    def f(t):
        b = rgb(col); n = fbm(t.P, 12, 4, seed)-.5; s = t.N[:, 1]*.8+.25*t.N[:, 2]+n*.3; c = full(t, b)*(1+.25*n)[:, None]; c = mix(c, b*.42+rgb(WINE)*.10, (step(.05, -.45, s)*.8)[:, None]); hi = np.clip(b*1.5+V3(.10, .045, .015), 0, 1); c = mix(c, hi, (step(.30, .62, s)*.60)[:, None]); c = over(c, np.clip(b*1.8+V3(.26, .15, .08), 0, 1), line(s-.66, .05)*.55); c = over(c, b*.35, line(s-.17, .035)*.5)
        c = c*mix(.55, 1.04, t.ao)[:, None]; c = over(c, INK, np.clip(t.hol, 0, 1)*.5); w = np.clip(t.x.get('edge', 0*n), 0, 1)*step(.35, .6, noise(t.P, 50, seed+3)+.15); c = over(c, np.clip(b*1.7+.16, 0, 1), w*.7); sc = line(np.sin(t.P@V3(210, 330, 90)+n*14), .02)*step(.62, .72, noise(t.P, 26, seed+9)); c = over(c, np.clip(b*1.8+.12, 0, 1), sc*.4)
        if trim: r = t.x.get('rim', 0*n); c = over(c, p_gold(t), step(.45, .55, r)); c = over(c, INK, line(r-.42, .10)*.95)
        return c
    return f
def p_hide(col, seed=0, stitch=None):
    """Oiled leather, edge darkened; `stitch` is a per-vertex number in metres from the cut edge."""
    def f(t):
        c = pt.leather(t, col, seed, .45); c = shade(c, 1+.16*t.N[:, 1])
        if stitch: d = t.x[stitch]; c = over(c, INK, step(.0022, .0008, d)); c = over(c, rgb('#c59a66'), line(d-.0165, .0008, .6)*(np.sin((t.P[:, 0]+t.P[:, 1]*1.3+t.P[:, 2])*620) > -.1)*.7)
        return c
    return f
def p_belt(col, seed=0, studs=0.):
    def f(t):
        c = pt.leather(t, col, seed, .5); e = np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0]; c = over(c, INK, step(.0018, .0008, e)*.9); c = over(c, rgb('#b98d58'), line(e-.0048, .0007, .6)*(np.sin(t.m[:, 1]*820) > -.15)*.7)
        if studs: u = (t.m[:, 1]/studs+.5) % 1-.5; d = np.hypot(u*studs, t.m[:, 0]-t.size[0]/2); c = over(c, INK, step(.0062, .0052, d)); c = over(c, mix(rgb(UMBER), rgb('#e9c684'), step(-.004, .004, t.m[:, 0]-t.size[0]/2)[:, None]), step(.0048, .0040, d))
        return c
    return f
def flame_band(t, c, d, x, w, per, seed=0):
    """A gold border of licking flames over an inked cord. d metres from the edge, x metres along."""
    u = (x/per) % 1; lean = .5+.22*np.sin(np.clip((d-.012)/w, 0, 1)*3.1); h = w*(.35+.65*np.maximum(0, 1-np.abs(u-lean)*2.2)**.8); inn = w*(.28+.38*np.maximum(0, 1-np.abs(u-lean+.02)*3.4)**.9); g = .82+.35*noise(t.P, 34, seed); c = over(c, shade(c, .66+0*d), step(w*1.25, w*1.1, d)); body_ = step(.0012, -.0012, d-h); c = over(c, INK, step(.0052, .0025, d-h)); c = over(c, shade(full(t, GOLD), g*mix(1.18, .8, step(0, w, d))), body_); return over(c, rgb('#7c1f17'), step(.0012, -.0012, d-inn)*(d > .012))
def sun(t, c, x, y, r, seed=0):
    """The emblem: a ringed disc with eight long flames and eight short, drawn in gold thread. x, y metres from its middle."""
    q = np.hypot(x, y); a = np.arctan2(x, y); R = q/r; sw = a+.22*np.sin(np.clip((R-.45)/.55, 0, 1)*np.pi)*1.; k = (sw/TAU*16) % 2; ray = np.abs(k-1); L = np.where(ray < .5, 1, 0); d1 = np.abs(((sw/TAU*8+.5) % 1)-.5)*2; d2 = np.abs(((sw/TAU*8) % 1)-.5)*2; long_ = (1-R)/.52*.40-d1*.75; short = (.80-R)/.32*.34-d2*.95; f = np.maximum(long_, short)*r*.36; f = np.where(R < .50, -1, f); disc = np.minimum(.42-R, 1)*r; ring = (.030-np.abs(R-.335))*r; core = (.20-R)*r; s = np.maximum(f, np.maximum(ring+.0, np.maximum((.045-np.abs(R-.455))*r, core)))
    th = noise(np.stack([a*26, R*9, 0*a], 1), 1, seed); g = .78+.30*th+.18*step(-.4, .8, y/r); c = over(c, INK, step(-.0042, -.0020, s)); c = over(c, shade(full(t, '#cf9a4a'), g), step(-.0010, .0010, s)); return over(c, rgb('#ffe2a0'), step(.0030, .0052, s)*.35*th)
def p_cape(t):
    fo = t.x['fold']; c = pt.cloth(t, '#8c1725', 1.0, 1.6, .12, 2); v = t.x['v']; fo = fo+.012*v; c = shade(c, .60+.62*step(-.002, .030, fo)+.10*step(.024, .040, fo)); c = mix(c, c*rgb('#6d4a52')*1.15, (step(.35, 1.05, v)*.72)[:, None]); d = (1-t.st[:, 1])*t.size[1]; c = flame_band(t, c, d, t.m[:, 0], .070, .058, 1); e = np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0]; k = d > .012; c = over(c, INK, step(.0135, .0118, e)*k); c = over(c, shade(full(t, GOLD), .8+.4*noise(t.P, 30)), step(.0092, .0078, e)*k); return sun(t, c, t.x['sx'], t.x['sy'], .128, 3)
def p_lining(t): c = pt.cloth(t, WINE, 1.15, 1., .08, 5); return shade(c, .75+.3*t.ao)
def p_scarf(t): c = pt.cloth(t, '#8c1725', 1.05, 1.9, .12, 6); c = shade(c, .74+.46*step(-.001, .012, t.x['fold'])); d = (1-t.st[:, 1])*t.size[1]; c = over(c, INK, step(.0105, .0092, d)); return over(c, shade(full(t, GOLD), .8+.4*noise(t.P, 40)), step(.0072, .0060, d))
def p_sash(t):
    q = (t.st[:, 1]*3.2+.28*np.sin(TAU*t.st[:, 0]+.8)) % 1; c = pt.cloth(t, '#b02a2a', 1., 1.2, .10, 3); c = shade(c, .66+.50*step(.0, .45, q)*step(1.02, .8, q)); return over(c, INK*1.1, step(.06, .03, np.minimum(q, 1-q)))
def p_tail(t):
    c = pt.cloth(t, '#b02a2a', 1.02, 1.2, .09, 4); v = t.st[:, 1]; c = mix(c, c*rgb('#7a5058')*1.1, (step(.2, .9, v)*.6)[:, None]); d = (1-v)*t.size[1]; e = np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0]; c = flame_band(t, c, d, t.m[:, 0]+.01, .050, .036, 7); k = d > .010; c = over(c, INK, step(.0078, .0066, e)*k); return over(c, shade(full(t, GOLD), .85+.3*noise(t.P, 40)), step(.0048, .0038, e)*k)
def p_coat(t):
    c = pt.leather(t, '#54352a', 8, .3); v = t.x['v']; c = shade(c, .62+.6*step(.0, .016, t.x['fold'])); c = shade(c, 1.08-.25*v); d = (1-t.st[:, 1])*t.size[1]; e = np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0]; m = np.minimum(d, e); c = over(c, INK, step(.0118, .0104, m)); c = over(c, shade(full(t, GOLD), .8+.35*noise(t.P, 30)), step(.0082, .0070, m)); return over(c, rgb('#c59a66'), line(m-.020, .0008, .6)*(np.sin((t.P[:, 0]+t.P[:, 1]+t.P[:, 2])*600) > -.1)*.6)
def p_trou(t):
    c = pt.cloth(t, TROU, 1.02, 1.3, .10, 12); a = t.x['ang']; s = np.abs(((a-np.pi/2+np.pi) % TAU)-np.pi)*.08; c = over(c, INK*1.3, line(s, .0015)*.9); return over(c, shade(c, np.full(len(a), 1.45)), line(s-.005, .001)*(np.sin(t.P[:, 1]*900) > -.2)*.5)
def p_boot(t): c = pt.leather(t, '#3a2822', 21, .5); return shade(c, 1+.2*t.N[:, 1])
def p_sole(t): return pt.leather(t, '#231a18', 23, .6)
def p_wrap(col, n, sl=.35, seed=3):
    def f(t): q = (t.st[:, 1]*n+sl*np.sin(TAU*t.st[:, 0])) % 1; c = pt.cloth(t, col, 1., 1., .10, seed); c = shade(c, .70+.42*step(.0, .35, q)); return over(c, INK*1.5, step(.07, .035, np.minimum(q, 1-q)))
    return f
def p_magma(t):
    """Fire behind the plates: crust cells over a white-gold heart."""
    d, e, i = cells(t.P+(fbm(t.P, 30, 2, 4)-.5)[:, None]*.012, 64, 43); k = step(.02, .30, e); n = fbm(t.P, 40, 3, 8); c = mix(rgb('#3a0d08'), rgb('#e8461a'), step(.28, .02, e)[:, None]*.85+.15); c = mix(c, rgb('#ffab38'), (step(.14, .0, e)*.9)[:, None]); c = mix(c, rgb('#fff0b8'), (step(.05, .0, e)*step(.4, .6, n))[:, None]); return c
def p_hot(t): a = t.x.get('core', t.st[:, 0]*0+.5); c = mix(rgb('#d4380f'), rgb('#ff9a2c'), step(0, .45, a)[:, None]); return mix(c, rgb('#fff3c4'), step(.45, .95, a)[:, None])
def p_hair(t):
    """Coal at the root, blood, ember, then flame at the tip, in combed strands."""
    a = t.x['along']; s = t.st[:, 0]; pc = t.x.get('piece', a*0); n = noise(np.stack([s*30, a*2.4+pc*7.3, pc*3.1], 1), 1, 51); f = noise(np.stack([s*75, a*3+pc*5.1, pc*1.7], 1), 1, 52); q = np.clip(a*t.x.get('heat', 0*a+1)+(n-.5)*.26, 0, 1.1); c = mix(rgb('#24100f'), rgb('#571710'), step(.03, .17, q)[:, None]); c = mix(c, rgb('#bd3a18'), step(.15, .38, q)[:, None]); c = mix(c, rgb('#ee6f1e'), step(.34, .66, q)[:, None]); c = mix(c, rgb('#ffb646'), step(.72, .97, q)[:, None]); c = shade(c, (.80+.36*f)*mix(.72, 1.03, t.ao)); e = t.x.get('edge', 0*a); c = over(c, c*.45, step(.55, .95, e)*step(.95, .6, a)*.6); return over(c, INK*1.2, step(.17, .10, n)*step(.9, .5, a)*.55)
def p_beard(t):
    n = noise(np.stack([t.P[:, 0]*260+t.P[:, 2]*120, t.P[:, 1]*60, t.P[:, 2]*90], 1), 1, 5); m = t.x['full']; c = mix(rgb('#2c1410'), rgb('#7a2a16'), step(.35, .9, n*.8+.25*t.N[:, 1]+.05)[:, None]); return c*mix(.7, 1.02, t.ao)[:, None]
def p_eye(t):
    x, y = t.x['ex'], t.x['ey']; r = np.hypot(x, y*.94); c = full(t, '#efe8df'); c = shade(c, .58+.46*step(.72, -.15, y)); c = over(c, rgb('#c98a72'), step(.62, 1., np.abs(x))*.35); a = np.arctan2(y, x); I = .46; f = noise(np.stack([a*7, r*3, a*0], 1), 1.7, 3); k = mix(rgb('#8a3a0c'), rgb('#ffb52e'), (step(.45, -.42, y)*.85+.18*f)[:, None]); k = over(k, rgb('#fff0a0'), line(r-.21, .055)*.6*(.5+f)); k = over(k, INK, step(I-.10, I, r)); k = over(k, INK*.6, 1-step(.155, .19, r)); k = shade(k, 1-.45*step(.10, .42, y)); c = over(c, k, 1-step(I-.01, I+.015, r)); c = over(c, V3(1, 1, 1), 1-step(.085, .105, np.hypot(x+.15, y-.17))); return over(c, V3(1, .93, .80), (1-step(.045, .065, np.hypot(x-.17, y+.18)))*.85)
def p_lash(t): return full(t, '#1a1012')

def p_flesh(h):
    """Body skin: warm brown with cooler hollows, rosier ends, and the muscle's drawing set in softly."""
    def f(t):
        n = fbm(t.P, 18, 3, 61)-.5; k = (1+.12*n)*mix(.66, 1.04, t.ao)-.20*np.clip(t.hol, 0, 1)+.12*np.clip(-t.hol, 0, 1)+.07*t.N[:, 1]; c = shade(full(t, SKIN), k); return over(c, rgb('#8a4a3a'), np.clip(t.hol, 0, 1)*.25)
    return f
def p_arm(h, side):
    g = p_flesh(h)
    def f(t):
        c = g(t)
        if side < 0:  # sun-brands: bands of ink-red flame round the bare arm
            v = t.m[:, 1]; u = t.st[:, 0]; w = np.abs((u*7) % 1-.5)*2; r = lambda v0, hgt: (v-v0)-hgt*(1-w)**1.3
            s = np.maximum(-np.abs(v-.118)+.0042, np.minimum(-(v-.128), 1)*0-1); fl = np.minimum(.126+.050*(1-w)**1.2-v, v-.126); s = np.maximum(s, fl); s = np.maximum(s, .0026-np.abs(v-.106)); c = over(c, c*rgb('#8f2f28')*1.05, step(-.0008, .0010, s)*.88)
        return c
    return f
def p_skin(h, look_):
    """The face, drawn: warm cheek and nose, deep-set brow, lids, a lopsided grin with a glint of teeth, brand and scar."""
    L = h.j('eye.L____head'); E = V3(0, L[1], L[2]); ex = L[0]; lc = [body.lid_curves(h, s) for s in (1, -1)]; K = ex/.0315; base = p_flesh(h); lp = h.v[h.lips > 0]; cl, cr = lp[np.argmax(lp[:, 0])], lp[np.argmin(lp[:, 0])]; mid_ = lp[np.abs(lp[:, 0]) < .004]; my = np.median(mid_[:, 1]); Mz = lp[:, 2].max()
    look_.update(E=E, ex=ex, K=K, cl=cl, cr=cr, my=my)
    A = np.linalg.solve(np.array([[cl[0]**2, cl[0], 1], [cr[0]**2, cr[0], 1], [0, 0, 1]]), [cl[1], cr[1], my])
    def f(t):
        x, y, z = (t.P+[0, h.floor, 0]).T; ax = np.abs(x); dy = y-E[1]; n = fbm(t.P, 20, 3, 61)-.5; on = step(-.10, -.03, z-E[2])*(dy > -.14*K); calm_ = np.exp(-((ax-ex)/(.034*K))**4-((dy+.008)/(.030*K))**4)*on; c = base(t); c = over(c, shade(full(t, SKIN), 1+.08*n), calm_*.8); g = lambda cx, cy, rx, ry: np.exp(-((ax-cx*K)/(rx*K))**2-((dy-cy*K)/(ry*K))**2)
        c = over(c, rgb('#a84a34'), np.clip(g(.046, -.034, .026, .016)*.36+g(0, -.044, .014, .011)*.30, 0, 1)*on); c = over(c, c*.66, np.clip(g(.0315-.012, .012, .020, .010)*.38+g(0, -.060, .013, .005)*.8+g(0, -.100, .018, .005)*.5+g(.050, -.060, .016, .030)*.22, 0, 1)*on)
        c = over(c, rgb('#d79a6c'), (np.exp(-(x/(.0042*K))**2)*step(-.040*K, -.030*K, dy)*step(.010*K, -.006*K, dy)*.45+np.exp(-(x/(.005*K))**2-((dy+.0435*K)/(.005*K))**2)*.6+g(.046, -.022, .016, .006)*.42+g(0, .052, .030, .012)*.16)*on)
        for s, (u, d) in zip((1, -1), lc):
            m = (x*s > 0)&(on > 0); xs, o = u[:, 0]*s, np.argsort(u[:, 0]*s); X = x[m]*s; yu = np.interp(X, xs[o], u[o, 1]); yd = np.interp(X, xs[o], d[o, 1]); w = (X-xs.min())/np.ptp(xs); ins = step(-.12, .05, w)*step(1.25, 1.0, w); q = np.zeros(len(x)); q[m] = ins*step(.0105, .001, y[m]-yu)*(y[m] > yu-.003)*.55*(.5+.5*w); c = over(c, rgb('#4a2320'), np.clip(q, 0, 1)); q[:] = 0; q[m] = ins*line(y[m]-yu-.0062-.0014*np.sin(np.clip(w, 0, 1)*np.pi), .0009, .7)*.85; c = over(c, rgb('#331512'), q); q[:] = 0; q[m] = step(.1, .5, w)*step(1.12, .95, w)*line(y[m]-yd+.0006, .0011, .7)*.7; c = over(c, rgb('#3c1814'), q); q[:] = 0; q[m] = ins*line(y[m]-yd+.0085+.002*w, .0010, .8)*.38; c = over(c, rgb('#5e2b20'), q)
        # brows: thick, low, one cocked; the scar breaks the left
        for s in (1, -1):
            up_ = .0042 if s > 0 else -.0012; B_ = np.array([(.0075, .0165), (.020, .0222+up_*.6), (.036, .0272+up_), (.050, .0258+up_), (.0610, .0175+up_)])*K; m = x*s > 0; q = np.interp(ax, np.linspace(B_[0, 0], B_[-1, 0], 60), np.interp(np.linspace(B_[0, 0], B_[-1, 0], 60), *spline(B_, 60).T)); w = (ax-B_[0, 0])/(B_[-1, 0]-B_[0, 0]); hr = noise(np.stack([ax*900-y*700*s, y*120, 0*y], 1), 1, 5)-.5; th = .0062*K*(1-step(.45, 1.03, w)*.85)*step(-.08, .12, w)*(1+.45*hr); b = step(1.05, .75, np.abs(dy-q)/np.maximum(th, 1e-5))*(w > -.05)*(w < 1.03)*m*on
            if s > 0: b = b*(1-step(.0024, .0014, np.abs(ax-.0405*K-(dy-.03*K)*.28)))
            c = over(c, mix(rgb('#2a120e'), rgb('#6b2513'), step(.0, .5, hr+.2*(dy-q)/.006)[:, None]), b*.97)
        sc = x-.0405*K-(dy-.03*K)*.28; rn = (dy < .046*K)&(dy > -.030*K)&((dy > .0125*K)|(dy < -.0135*K)); wd = .0017*K*step(.046*K, .030*K, dy)*step(-.030*K, -.018*K, dy)+1e-5; c = over(c, rgb('#5d2a20'), line(sc, wd*1.9, .4)*rn*.6*on); c = over(c, rgb('#d99a80'), line(sc+.0003, wd, .4)*rn*.95*on)
        # the grin
        W_ = cl[0]-cr[0]; u = (x-cr[0])/W_*2-1; yc = A[0]*x*x+A[1]*x+A[2]; z_ok = (z > E[2]-.02)&(dy < -.045*K); e = np.sqrt(np.clip(1-u*u, 0, 1)); op = .0084*K*np.clip((u+.80)/1.3, 0, 1)**.8*np.clip((.99-u)/.34, 0, 1)**.55; top = yc+op*.45; bot = yc-op*.70; lu = top+.0044*K*e**.8*(1-.3*np.exp(-(u/.12)**2)); ld = bot-.0066*K*e**.8; mm = z_ok*(np.abs(u) < 1.02); lips_ = step(.0008, -.0006, y-lu)*step(-.0008, .0006, y-ld)*mm; c = over(c, rgb('#7c3a30')*(.92+.14*step(.2, .7, n+.5)+.16*(y < yc))[:, None], lips_*.72); c = over(c, rgb('#c97f68'), lips_*np.exp(-((u-.1)/.30)**2-((y-bot+.0030*K)/(.0013*K))**2)*.6)
        c = over(c, rgb('#2a0f0f'), step(.0011, .0002, np.maximum(y-top, bot-y))*mm*step(1.06, .98, np.abs(u))); te = step(.0002, -.0005, np.maximum(y-top+.0004, bot+.0012-y))*mm*step(.0016, .0028, op)*step(.84, .76, u); c = over(c, rgb('#efe4d4')*(1-.05*line(((x*175) % 1)-.5, .06))[:, None], te)
        for cn, a_, k_ in ((cl, .9, 1), (cr, .6, -1)): dx_ = (x-cn[0])*k_; c = over(c, rgb('#3f1914'), line(dx_-.0022-.9*(y-cn[1]-.001)**2/.01, .0011, .6)*(np.abs(y-cn[1]-.002) < .0065*K)*z_ok*a_*.8)
        nl = (ax-(.0205*K+.55*np.clip(-(dy+.040*K), 0, 1)+.0*ax)); c = over(c, rgb('#5a2a1f'), line(nl, .0013, .8)*step(-.041*K, -.047*K, dy)*step(-.072*K, -.060*K, dy)*np.where(x > 0, .62, .30)*on)
        st_ = beard_mask(x, dy, z-E[2], K, .006); return over(c, rgb('#3a1c15')*(.8+.5*noise(t.P, 520, 3))[:, None], np.clip(st_, 0, 1)*.80)
    return f
def beard_mask(x, dy, dz, K, soft=.010):
    """1 inside the beard: jaw line to the ear, chin, and a moustache; clean cheeks, clean under the lip's sides."""
    ax = np.abs(x)/K; y = dy/K; z = dz/K; cheek = np.interp(ax, [0, .020, .034, .050, .066, .08], [-.0785, -.0790, -.0760, -.0620, -.0300, .006]); jaw = step(-soft, soft, cheek-y)*step(-.150, -.125, y); soul = np.exp(-(ax/.008)**4)*step(-.0890, -.0840, y)*0; mo = np.interp(ax, [0, .006, .018, .030, .036], [-.0520, -.0515, -.0560, -.0680, -.0780]); ml = np.interp(ax, [0, .006, .018, .030, .036], [-.0590, -.0590, -.0618, -.0730, -.0830]); mous = step(-soft*.3, soft*.3, mo-y)*step(-soft*.3, soft*.3, y-ml+.002)*(ax < .039); gap = np.exp(-(ax/.0022)**2)*.5; side = (ax > .027)*(ax < .039)*step(-.064, -.070, y); return np.clip(np.maximum(np.maximum(jaw*step(-.16, -.13, z), mous*(1-gap)*(z > -.06)), side*step(-.06, -.03, z)), 0, 1)

# ---- the build ---------------------------------------------------------------------------------------------------
def build():
    h = figure(); J = h.joints()
    for s in ('_l', '_r'): J['ball'+s][1] = h.floor+.024
    rig = skel.fit(J); W, _ = body.body_weights(h, rig); tree = bvh(h.v, h.tris); P = []; add = P.append; dom = W.argmax(1); limb = lambda *k: np.array([rig.names[d].startswith(k) for d in dom]); arm = limb('upperarm', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb'); isb = np.zeros(len(h.v), bool); isb[h.body] = True; Nb = normals(h.v, h.tris); EB = neighbours(h.tris, len(h.v)); ind = rig.i; info = {}
    E = h.j('eye.L____head'); K = E[0]/.0315; cy = E[1]; NK = rig.pos('neck_01'); SH = rig.pos('upperarm_l'); HP = rig.pos('thigh_l'); print('neck', NK.round(3), 'shoulder', SH.round(3), 'hip', HP.round(3), 'knee', rig.pos('calf_l').round(3), 'eye', E.round(3), 'K', round(K, 3), 'top', h.v[h.body, 1].max().round(3), 'floor', round(h.floor, 3))
    def onbody(p, k=2): w = transfer(p.V, h.v, h.tris, W, tree); e = neighbours(np.where(p.F >= 0, p.F, p.F[:, :1]), len(p.V)); p.W = smooth(w, e[e[:, 0] != e[:, 1]], k, .5); return p
    def on(p, *bones): p.W = blend(rig, len(p.V), *([(bones[0], 1.)] if isinstance(bones[0], str) else bones)); return p
    X = h.v; x_, y_, z_ = X.T; ax_ = np.abs(x_)
    # --- skin
    flesh = p_flesh(h); cut_ = NK[1]+.028; hf = h.tris[(isb & (y_ > cut_-.02) & ~arm & (ax_ < .15))[h.tris].all(1)]; hf = hf[body.outside(X, hf)]; V, F, fv, w, lips, nb = clip(X, hf, y_-cut_, W, (h.lips > 0).astype(float), Nb)
    sk = Part('face', 'skin', V, F, paint=p_skin(h, info), dens=3.0, ink=.75, lip=lips); cylinder_uv(sk, (0, V[:, 1].min(), .02), (0, 1.9, .02), (0, 0, 1)); sk.X['top'] = np.hypot(V[:, 0], V[:, 2]-.02); head = step(cy-.150*K, cy-.105*K, V[:, 1])[:, None]; hb = blend(rig, len(V), ('Head', 1.)); sk.W = w*(1-head)+hb*head
    ball = unit((V-V3(0, E[1]-.014*K, E[2]-.085*K))*[1, .60, 1.]); nose_ = np.exp(-(V[:, 0]/(.015*K))**2)*step(E[1]-.07*K, E[1]-.045*K, V[:, 1])*step(E[1]+.02*K, E[1]-.01*K, V[:, 1]); k_ = (.66-.5*nose_+.28*np.exp(-((np.abs(V[:, 0])-E[0])/(.030*K))**2-((V[:, 1]-E[1]+.006)/(.024*K))**2))*head[:, 0]*step(-.02, .03, V[:, 2]-E[2]+.06*K); sk.soft = (unit(ball*k_[:, None]+nb*(1-k_)[:, None]), np.maximum(k_, step(cut_+.03, cut_, V[:, 1]))); add(sk)
    V, T = body.eye_parts(h)
    for s in (1, -1):
        v, f, ix = cut(V, T, V[:, 0]*s > 0); c = h.j('eye.L____head' if s > 0 else 'eye.R____head'); r = np.ptp(v[:, 0])/2; e = Part('eye', 'eye', v, f, paint=p_eye, dens=7., ink=np.clip((v[:, 1]-c[1])/r*.5+.5, 0, 1), ex=(v[:, 0]-c[0]+s*.0010)/r/.86, ey=(v[:, 1]-c[1]-.0006)/r/.86); q = v[:, :2]; k = v[:, 2] > c[2]+r*.1; q = np.where(k[:, None], q, c[:2]+unit(q-c[:2])*r); lo, hi2 = c[:2]-r*1.01, c[:2]+r*1.01; e.st = (q[np.where(e.F >= 0, e.F, e.F[:, :1])]-lo)/(hi2-lo); e.size = (2*r, 2*r); add(on(e, 'Head'))
        up, dn = body.lid_curves(h, s); wing = up[-1]+np.outer(np.linspace(0, 1, 5)[1:], [s*.0026, -.0002, -.0030]); U = np.concatenate([up, wing]); w = np.linspace(0, 1, len(U)); th = .0006+.0022*step(0, .6, w)*(1-step(.86, 1, w)*.96); G = np.stack([U+np.stack([0*w, -th*.25, .0016+0*w], 1), U+np.stack([0*w, th*.45, .0032+0*w], 1), U+np.stack([0*w, th*1.1, .0010+0*w], 1)]); add(on(face_out(grid('lash', 'skin', G[:, ::2], paint=p_lash, ink=0, dens=.3), c-V3(0, 0, .05)), 'Head'))
    # the vest's outline, in metres from its cut edge, over the whole body
    zc = NK[2]+.01; Rn = .092; hole = SH[0]-.030-ax_; front = ax_-np.interp(y_, [1.06, 1.20, 1.34, NK[1]-.02], [.030, .052, .074, Rn]); ringd = np.hypot(x_, (z_-zc)*.9)-Rn; collar = np.where(z_ > zc, np.where(y_ > NK[1]-.02, np.minimum(front, ringd+.02), front), np.where(y_ > NK[1]-.16, ringd, .2)); fvest = np.minimum(np.minimum(hole*.9, collar), np.minimum(y_-1.05, NK[1]+.035-y_)); fvest = np.where(isb & ((ax_ < SH[0]-.02)), fvest, -1.); cut2 = SH[0]-.055
    bare = np.minimum(.030-fvest, 1); tor = isb & (y_ > 1.02) & (y_ < cut_+.03) & (ax_ < SH[0]+.06)
    V, F, _, w, nb, g1 = clip(X, h.tris[tor[h.tris].all(1)], np.minimum.reduce([bare, cut_-y_, cut2-ax_, y_-1.04]), W, Nb, y_*0); ch = Part('chest', 'skin', V, F, paint=flesh, dens=1.35, ink=.9); cylinder_uv(ch, (0, 1.0, zc), (0, 1.6, zc), (0, 0, 1)); ch.W = w; ch.soft = (nb, np.ones(len(V))); add(ch)
    for s, sd in ((1, '_l'), (-1, '_r')):
        sh, el, wr = (rig.pos(n+sd) for n in ('upperarm', 'lowerarm', 'hand')); d = unit(wr-el); far = (X-el)@d; side = isb & (x_*s > .10) & (y_ > 1.02); fa_ = np.minimum.reduce([.075-far, x_*s-cut2, (x_*s-.10)*1., bare]); arm2 = arm | (x_*s > cut2-.03); V, F, _, w, nb = clip(X, h.tris[(side & arm2)[h.tris].all(1)], fa_, W, Nb); p = Part('arm'+sd, 'skin', V, F, paint=p_arm(h, s), dens=1.35, ink=.9); p.W = w; cylinder_uv(p, sh, wr, (0, .3, 1)); p.soft = (nb, np.ones(len(V))); add(p)
    # --- vest: the body's own surface, calmed, lifted and cut
    S_ = smooth(X, EB, 7, .5); Ns = unit(smooth(Nb, EB, 8, .5)); up_ = ((S_-X)*Nb).sum(1); S_ = S_+Ns*np.maximum(.0135, .0105-up_)[:, None]; keepv = isb & (ax_ < SH[0]+.03) & (y_ > .98)
    V, F, fe, w, nb = clip(S_, h.tris[keepv[h.tris].all(1)], fvest, W, Ns); ve = Part('vest', 'leather', V, F, paint=p_hide(HIDE, 3, 'd'), dens=1.35, d=fe); cylinder_uv(ve, (0, 1.0, zc), (0, 1.6, zc), (0, 0, -1)); ve.W = w; rimv = loops(ve); add(solid(ve, .007)[0])
    vt = bvh(V, F)
    for L_ in rimv:
        if len(L_) < 12: continue
        n_ = max(16, int(np.linalg.norm(np.diff(L_, axis=0), axis=1).sum()/.016)); Q_ = spline(np.concatenate([L_[::2]]), n_, True)[:-1]; N_ = np.array([vt.find_nearest(Vector(q))[1][:] for q in Q_])
        for _ in range(3): N_ = unit(np.roll(N_, 1, 0)+np.roll(N_, -1, 0)+2*N_); Q_ = (np.roll(Q_, 1, 0)+np.roll(Q_, -1, 0)+2*Q_)/4
        keepr = Q_[:, 1] > 1.075; 
        if keepr.all(): add(onbody(ribbon('piping', 'metal', Q_-N_*.002, N_, .0125, .0055, True, paint=p_gold, dens=.9)))
        else: i0 = int(np.argmax(~keepr)); Q_, N_ = np.roll(Q_, -i0, 0), np.roll(N_, -i0, 0); kk = np.where(np.roll(keepr, -i0))[0]; seg = np.split(kk, np.where(np.diff(kk) > 1)[0]+1); [add(onbody(ribbon('piping', 'metal', Q_[g_]-N_[g_]*.002, N_[g_], .0125, .0055, paint=p_gold, dens=.9))) for g_ in seg if len(g_) > 5]
    # --- trunk as a table, for sash, belts and straps
    VT, FT, _ = cut(X, h.tris, isb & ~arm); tt = bvh(VT, FT); torso = Sheath(tt, [(0, .86, .0), (0, 1.0, .0), (0, 1.12, .0), (0, 1.26, -.012), (0, 1.38, -.016), (0, NK[1]-.05, -.005)], nt=60, na=96, rmax=.26, round_=14, even=5); ty = lambda y: np.interp(y, torso.C[:, 1], np.linspace(0, 1, torso.nt))
    pv = isb & ~arm & (y_ < 1.16) & (y_ > .78); S2 = smooth(X, EB, 12, .5); S2 = S2+Ns*np.maximum(.012, .010-((S2-X)*Nb).sum(1))[:, None]; V, F, _, w = clip(S2, h.tris[pv[h.tris].all(1)], np.minimum(1.09-y_, y_-.84), W); pe = Part('hips', 'cloth', V, F, paint=lambda t: pt.cloth(t, TROU, .95, 1.2, .1, 12), dens=.6); cylinder_uv(pe, (0, .8, 0), (0, 1.1, 0), (0, 0, 1)); pe.W = w; add(pe)
    fS = creases([(.02, .30, .40, .62, .09, .006, .05), (.98, .55, .60, .30, .09, .006, -.05), (.10, .72, .36, .80, .07, .005, .03), (.90, .82, .62, .70, .07, .005, .03), (.45, .15, .70, .35, .07, .005, .02), (.30, .12, .05, .10, .06, .005, .0)]); add(onbody(torso.tube('sash', 'cloth', 52, 13, ty(.975), ty(1.135), lambda a, t, q: .017+.013*np.sin(np.clip(q, 0, 1)*np.pi)**.6, fS, paint=p_sash, dens=1.1), 4))
    def belt(name, y, tilt, roll, off, wd, th, pnt, n=46): a = np.linspace(0, TAU, n, endpoint=False); yy = y+tilt*np.cos(a)+roll*np.sin(a); R_ = torso.at(a, ty(yy), off); R_ = (np.roll(R_, 1, 0)+np.roll(R_, -1, 0)+2*R_)/4; N_ = unit((R_-torso.at(a, ty(yy), -.08))*[1, .15, 1]); add(onbody(ribbon(name, 'leather', R_, N_, wd, th, True, paint=pnt, dens=1.2))); return R_, N_
    B1, N1 = belt('belt', 1.035, -.006, .0, .034, .050, .007, p_belt('#2b2224', 28, .0)); B2, N2 = belt('belt2', .985, -.018, -.040, .036, .030, .006, p_belt('#6b4028', 29, .034))
    def disc(c, n, up, r, bone, rays=12, hot='glow', lift=.0):
        """The sun in metal: toothed ring, inner ring, live coal."""
        R_ = frame(n, up); c = np.asarray(c)+np.asarray(n)*lift; w_ = lambda *b: on(b[0], bone) if isinstance(bone, str) else on(b[0], *bone); tooth = lambda a: 1+.20*np.maximum(0, 1-np.abs(((a/TAU*rays) % 1)-.5)*3.2); G = np.linspace(0, TAU, rays*6, endpoint=False); add(w_(ring('sunring', 'lacquer', c, R_, r*.80, r*.22, r*.20, rays*6, lambda a: tooth(a), paint=p_gold, dens=1.6, crease=35))); add(w_(ring('sunring2', 'metal', c+R_[:, 2]*r*.10, R_, r*.50, r*.10, r*.22, 28, None, paint=p_plate('#2a2629', False), dens=1.3)))
        a = np.linspace(0, TAU, 18, endpoint=False); C_ = np.stack([np.stack([r*.47*np.cos(a)*k, r*.47*np.sin(a)*k, 0*a+z], 1) for k, z in ((1, r*.08), (.92, r*.20), (.68, r*.30), (.35, r*.36), (.02, r*.38))]); p = grid('coal', hot, C_, True, paint=p_hot, dens=1.4, ink=0); p.X['core'] = np.repeat([0, .25, .6, .9, 1.], 18); add(w_(face_out(p, V3(0, 0, -.1)).move(R_, c)))
        back_ = np.stack([np.stack([r*.72*np.cos(a)*k, r*.72*np.sin(a)*k, 0*a+r*.05], 1) for k in (1, .02)]); add(w_(face_out(grid('sunback', 'metal', back_, True, paint=p_plate('#2a2629', False), ink=0, dens=.6), V3(0, 0, -.1)).move(R_, c)))
    disc(B1[0], unit(N1[0]*[1, .3, 1]), V3(0, 1, 0), .046, 'pelvis', 12, 'glow', .006)
    for i_ in (6, 40): add(on(box('keeper', 'metal', B1[i_]+N1[i_]*.005, frame(N1[i_]), (.014, .058, .008), .002, paint=p_gold, dens=1.3), 'pelvis'))
    # strap from the heavy shoulder across the chest
    pts = [torso.at(np.array(a_), np.array(t_), .020) for a_, t_ in ((2.5, .80), (1.9, .90), (1.15, .94), (.66, .86), (.20, .70), (-.35, .52), (-.95, .38), (-1.7, .32), (-2.5, .36), (-3.3, .52), (-3.75, .72))]; on_ = bvh(np.concatenate([VT, ve.V]), np.concatenate([FT, ve.tris()+len(VT)])); hs = strap('harness', 'leather', pts, on_, .042, .006, .005, 50, True, paint=p_belt('#5f3a27', 32, .046), dens=1.1); add(onbody(hs)); c = hs.V.reshape(-1, 6, 3)[:, 2:4].mean(1); i_ = int(np.argmin(np.hypot(c[:, 0]+.005, c[:, 1]-1.30)+(c[:, 2] < 0)*9)); n_ = unit(c[i_]-V3(0, c[i_][1]-.02, -.03)); add(onbody(ring('hbuckle', 'metal', c[i_]+n_*.002, frame(n_, (.75, 1, 0)), .027, .006, .006, 28, lambda a: 1/np.maximum(np.abs(np.cos(a))*.9, np.abs(np.sin(a))*1.1), paint=p_gold, dens=1.6)))
    # --- legs
    for s, sd in ((1, '_l'), (-1, '_r')):
        th, kn, an = (rig.pos(n+sd) for n in ('thigh', 'calf', 'foot')); VL, FL, _ = cut(X, h.tris, isb & (x_*s > .001) & ~arm); tl = bvh(VL, FL); leg = Sheath(tl, [th+V3(s*.005, .04, .0), mix(th, kn, .5)+V3(0, 0, .01), kn+V3(0, 0, -.004), mix(kn, an, .5)+V3(0, 0, -.022), an+V3(0, .012, -.012)], nt=64, na=64, rmax=.16, round_=2, even=3)
        fL = creases([(.05, .50, .32, .40, .020, .009, .02), (.95, .52, .68, .42, .020, .009, -.02), (.02, .34, .28, .26, .020, .008, .02), (.60, .74, .40, .88, .020, .010, .03), (.40, .70, .62, .80, .020, .010, .0), (.35, .93, .70, .97, .016, .009, .02), (.08, .90, .34, .78, .016, .008, .0), (.92, .92, .70, .80, .016, .008, .0), (.75, .16, .96, .32, .022, .007, 0), (.25, .10, .05, .22, .022, .007, 0), (.5, .2, .52, .6, .03, .006, .02)]); add(onbody(leg.tube('trousers'+sd, 'cloth', 32, 30, .0, .665, lambda a, t, q: .010+.016*step(.25, .8, q)*(1-.75*step(.88, 1, q)), fL, paint=p_trou)))
        fB = creases([(.1, .45, .4, .52, .03, .004, .02), (.6, .6, .95, .5, .03, .005, .02), (.3, .78, .7, .86, .03, .006, .02), (.8, .9, 1.2, .82, .03, .005, .02)]); add(onbody(leg.tube('boot'+sd, 'leather', 26, 12, .63, .995, lambda a, t, q: .011+.005*(1-q)+.005*step(.8, 1, q), fB, paint=p_boot))); add(onbody(leg.tube('cuff'+sd, 'leather', 26, 7, .615, .695, lambda a, t, q: .016+.014*np.sin(np.clip(q*1.15, 0, 1)*np.pi)**.6+.004*q, None, paint=p_hide('#54362a', 22))))
        fy = h.floor+.024; fd_ = unit((rig.pos('ball'+sd)-an)*[1, 0, 1]); fx = np.cross([0, 1, 0], fd_); k_ = 1.12; sec = spline(np.array([(-.070, .004, .080, .038), (-.066, .031, .106, .010), (-.042, .041, .130, .0), (.0, .0430, .136, .0), (.045, .0455, .116, .0), (.090, .0505, .092, .0), (.130, .0555, .078, .0), (.165, .0535, .070, .001), (.192, .042, .060, .004), (.208, .024, .046, .010), (.213, .002, .030, .020)])*[k_, 1.04, 1, 1], 21); a = np.linspace(0, TAU, 24, endpoint=False); ca, sa = np.cos(a), np.sin(a); B_ = np.stack([an*[1, 0, 1]+fd_*(z+.002)+fx*(w_*np.sign(sa)*np.abs(sa)**.8+s*.004*np.sin(np.clip(z/.2, 0, 1)*np.pi))[:, None]+np.outer(fy+(tp+bt)/2+(tp-bt)/2*np.where(ca > 0, np.abs(ca)**1.15, -np.abs(ca)**.45), [0, 1, 0]) for z, w_, tp, bt in sec]); fo = face_out(grid('foot'+sd, 'leather', B_, True, paint=p_boot, ang=np.tile(a, 21)), B_.mean((0, 1))); wf = lambda p: on(p, *(lambda q: (('foot'+sd, 1-q), ('ball'+sd, q)))(step(-.02, .03, (p.V-rig.pos('ball'+sd))@fd_))); add(wf(fo))
        m_ = np.linspace(-1, 1, 15); zz = np.sin(m_*np.pi/2)*.143*k_+.071*k_; hw = np.interp(zz, sec[:, 0], sec[:, 1])*1.10+.0035; hw[0] = hw[-1] = .012; arc = np.interp(zz/k_, [-.07, .0, .035, .07, .12, .22], [0, 0, .012, .008, .0, .006]); edge_ = lambda k, y, sg: an*[1, 0, 1]+np.outer(zz*k+.071*(1-k)+.002, fd_)+np.outer(hw*k*sg+s*.004*np.sin(np.clip(zz/.2, 0, 1)*np.pi), fx)+np.outer(h.floor+y, [0, 1, 0]); rim_ = lambda k, y: np.concatenate([edge_(k, y, 1), edge_(k, y, -1)[::-1]]); z0 = np.zeros(15); add(wf(face_out(grid('sole'+sd, 'leather', np.stack([rim_(.93, z0+.036), rim_(1.02, z0+.033), rim_(1.04, z0+.020), rim_(1.0, arc), rim_(.2, arc+.001)]), True, paint=p_sole, crease=45))))
        # toe cap, instep plate
        tpz = lambda z: np.interp(z, sec[:, 0], sec[:, 2]); wdz = lambda z: np.interp(z, sec[:, 0], sec[:, 1]); arch = lambda a_, z, off: an*[1, 0, 1]+fd_*(z+.002)[..., None]+fx*((wdz(z)+off)*np.sin(a_)+s*.004*np.sin(np.clip(z/.2, 0, 1)*np.pi))[..., None]+V3(0, 1, 0)*(fy+.010+(tpz(z)-.010+off)*np.abs(np.cos(a_))**.75)[..., None]
        add(wf(plate('toe'+sd, 'metal', lambda a_, z, off: arch(a_, np.asarray(z), np.asarray(off)), lambda S, T: ((S-.5)*2.7, .128+.100*T-.02*(1-np.abs(2*S-1))*(1-T)), 9, 7, .006, .0025, .007, off=.001, paint=p_plate(BLACK), dens=1.2))); add(wf(plate('instep'+sd, 'lacquer', lambda a_, z, off: arch(a_, np.asarray(z), np.asarray(off)), lambda S, T: ((S-.5)*1.7*(1-.25*T), .050+.072*T+.014*(1-np.abs(2*S-1))*T), 7, 6, .006, .0025, .006, off=.003, paint=p_plate(CRIM, seed=5), dens=1.2)))
        shin = lambda a_, t, off: leg.at(a_, .650+t*.290, off); add(onbody(plate('greave'+sd, 'metal', shin, lambda S, T: ((S-.5)*2*(1.20-.28*T), T+.12*(1-np.abs(2*S-1))*(1-T)*-1+.08*(1-np.abs(2*S-1))*T), 11, 10, .008, .003, .010, off=.030, bump=lambda S, T: .014*np.exp(-np.abs(S-.5)/.10)*(1-.4*T), paint=p_plate(BLACK, seed=7), dens=1.3)))
        gl = plate('vent'+sd, 'glowl' if s > 0 else 'glow', shin, lambda S, T: ((S-.5)*.16*(1-np.abs(2*T-1)**2*.9), .30+.42*T), 3, 6, .004, .0015, off=.0445, ink=0, paint=p_hot, dens=1.2, bump=lambda S, T: .004*(1-T)); gl.X['core'] = np.full(len(gl.V), .6); add(onbody(gl)) if 0 else None
        kc = leg.at(np.array(0.), np.array(.505), .018); kd = dome(kc-V3(0, 0, .038), np.stack([V3(1, 0, 0), V3(0, 0, 1), V3(0, -1, 0)], 1), (.066, .062, .074)); kw = (('calf'+sd, .55), ('thigh'+sd, .45)); add(on(plate('knee'+sd, 'lacquer', kd, lambda S, T: (np.arctan2((S-.5)*1.8, (T-.5)*-2.2), np.clip(np.hypot((S-.5)*1.8*(1-.25*np.abs(2*T-1)), (T-.5)*2.2)*.34, 0, .6)), 9, 9, .008, .003, .009, off=.002, bump=lambda S, T: .014*np.exp(-np.abs(S-.5)/.12), paint=p_plate(CRIM, seed=3), dens=1.3), *kw))
        for tt_ in (.745, .885): a = np.linspace(0, TAU, 25)[:-1]; R_ = leg.at(a, tt_+.012*np.cos(a), .0175); add(onbody(ribbon('gstrap'+sd, 'leather', R_, unit(R_-leg.at(a, tt_, -.05)), .018, .005, True, paint=p_belt('#6b4028', 24))))
    # --- gauntlets: a furnace on each forearm, both alike, both far too big
    def cyl(name, mat, c, d, prof, paint, n=14, **k):
        R_ = frame(d, (0, 1, .1)); a = np.linspace(0, TAU, n, endpoint=False); G = np.stack([np.stack([r*np.cos(a), r*np.sin(a), 0*a+z], 1) for z, r in prof]); return face_out2(grid(name, mat, G, True, paint=paint, crease=35, **k), np.array([[0, 0, z] for z, _ in prof], float)).move(R_, c)
    for s, sd in ((1, '_l'), (-1, '_r')):
        hot = 'glowl' if s > 0 else 'glow'; el, wr = rig.pos('lowerarm'+sd), rig.pos('hand'+sd); hand = isb & (x_*s > 0) & (limb('hand', 'index', 'middle', 'ring', 'pinky', 'thumb') | (((X-wr)@unit(wr-el) > -.035) & arm)); V, F, ix = cut(X, h.tris, hand); kb = (V-wr)@unit(rig.pos('middle_01'+sd)-wr); p = Part('hand'+sd, 'leather', V+Nb[ix]*(.0035*step(-.03, .02, kb))[:, None], F, paint=lambda t: pt.leather(t, '#2b2626', 25, .4), dens=.8, ink=.7); p.W = W[ix]; unwrap(p, angle=70); add(p)
        dz = -s*rig.W[ind('lowerarm'+sd)][:, 0]; fa = Sheath(tree, [mix(el, wr, .10), mix(el, wr, .55), mix(el, wr, .98)], ref=dz, nt=32, na=48, rmax=.085, round_=6, even=6); fa.R = .35*fa.R+.65*fa.R.mean(1, keepdims=True); dors = -s*rig.W[ind('hand'+sd)][:, 0]; fd = unit(rig.pos('middle_01'+sd)-wr); ax = unit(wr-el); HR = np.stack([np.cross(fd, dors), fd, dors], 1); flare = lambda t: .016+.030*np.sin(np.clip(.16+np.asarray(t)*.74, 0, 1)*np.pi)**1.3+.010*step(.30, .0, t); surf = lambda a, t, off: fa.at(a, t, off+flare(t))
        add(onbody(fa.tube('sleeve'+sd, 'leather', 22, 8, -.10, 1.04, .006, None, paint=p_wrap('#33282a', 5)))); add(on(fa.tube('fire'+sd, hot, 22, 7, .10, .93, lambda a, t, q: flare(t)-.007, None, paint=p_magma, ink=0, dens=1.1), 'lowerarm'+sd))
        # the barrel: a great back plate, two flanks, a belly, slots of fire between
        for nm, a0, hw_, t0, t1, col, pk in (('back', 0., .66, .02, .97, BLACK, .16), ('flankA', 1.52, .56, .10, .93, BLACK, .0), ('flankB', -1.52, .56, .10, .93, BLACK, .0), ('belly', np.pi, .74, .16, .90, BLACK, .0)):
            add(on(plate(nm+sd, 'metal', surf, lambda S, T: (a0+(S-.5)*2*hw_*(1-.10*np.sin(T*np.pi)), t0+(t1-t0)*T-pk*(1-np.abs(2*S-1))*(1-T)), 9, 9, .009, .003, .0085, off=.004, bump=(lambda S, T: .010*np.exp(-((S-.5)/.16)**2)*(1-.3*T)) if nm == 'back' else None, paint=p_plate(col, seed=11), dens=1.35), 'lowerarm'+sd))
        for tq, w_, o_ in ((.20, .017, .013), (.90, .020, .012)):  # hoops over the plates
            a = np.linspace(0, TAU, 33)[:-1]; R_ = surf(a, tq+0*a, o_+.004*np.exp(-(np.angle(np.exp(1j*a))/.3)**2)*2); add(on(ribbon('hoop'+sd, 'metal', R_, unit(R_-fa.at(a, tq, -.03)), w_, .006, True, paint=p_gold, dens=1.2), 'lowerarm'+sd))
            for k in range(6): a_ = TAU*(k+.5)/6; c = surf(np.array(a_), np.array(tq), o_+.007); add(on(box('rivet', 'metal', c, frame(unit(c-fa.at(np.array(a_), np.array(tq), -.03)), ax), (.010, .010, .007), .0025, paint=p_gold, dens=.9), 'lowerarm'+sd))
        # chimneys at the elbow, leaning back
        for a_, l_, r_ in ((.0, .085, .0165), (.62, .066, .0135), (-.62, .066, .0135)):
            c = surf(np.array(a_), np.array(.30), .006); o_ = unit(c-fa.at(np.array(a_), np.array(.30), -.05)); d = unit(-ax+o_*.52); add(on(cyl('pipe', 'metal', c-d*.02, d, [(0, r_*1.25), (.022, r_*1.25), (.026, r_), (l_*.8, r_*1.02), (l_*.82, r_*1.32), (l_+.018, r_*1.38), (l_+.020, r_*.92), (l_, r_*.85)], p_plate('#2c292c', False, 13), dens=1.2), 'lowerarm'+sd)); q = cyl('ember', hot, c-d*.02, d, [(l_+.004, r_*.9), (l_+.0045, .0005)], p_hot, 12, ink=0); q.X['core'] = np.repeat([.25, 1.], 12); add(on(q, 'lowerarm'+sd)); add(on(ring('lip', 'metal', c-d*.02+d*(l_+.006), frame(d), r_*1.30, .004, .005, 16, None, paint=p_gold, dens=1.), 'lowerarm'+sd))
        # wrist lames, hand plate with the coal, knuckles, fingers
        K_ = mix(wr, rig.pos('middle_01'+sd), .56)+dors*.017; slab = lambda a_, t, off: K_+HR[:, 0]*np.asarray(a_)[..., None]+fd*np.asarray(t)[..., None]+dors*(np.asarray(off)-np.asarray(a_)**2*6.5-np.asarray(t)**2*2.2)[..., None]
        add(on(plate('wristplate'+sd, 'lacquer', slab, lambda S, T: ((S-.5)*.088*(1-.1*T), -.078+.040*T+.010*(1-np.abs(2*S-1))), 8, 5, .006, .002, .006, off=.0, paint=p_plate(CRIM, seed=14), dens=1.3), ('hand'+sd, .6), ('lowerarm'+sd, .4)))
        add(on(plate('handplate'+sd, 'metal', slab, lambda S, T: ((S-.5)*.098*(1-.16*np.abs(2*T-1)**2), -.046+.092*T+.010*(1-np.abs(2*S-1))*(2*T-1)), 9, 9, .008, .003, .008, off=.006, paint=p_plate(BLACK, seed=15), dens=1.4), 'hand'+sd)); disc(K_+dors*.0155, dors, fd, .030, 'hand'+sd, 8, hot)
        for k, f_ in enumerate(('index', 'middle', 'ring', 'pinky')):
            b = rig.pos(f'{f_}_01{sd}'); c = b+dors*.016+fd*.004; w_ = .0265 if k < 3 else .0235; add(on(box('knuckle', 'metal', c, HR@axis_rot([1, 0, 0], -.35), (w_, .040, .026), .0055, 2, paint=p_plate(BLACK, False, 20+k), dens=1.1), 'hand'+sd)); add(on(box('knucklecap', 'metal', c+fd*.016+dors*.004, HR@axis_rot([1, 0, 0], -.35), (w_*.84, .016, .020), .004, paint=p_gold, dens=1.1), 'hand'+sd)); q = box('slit', hot, c+dors*.0125-fd*.004, HR@axis_rot([1, 0, 0], -.35), (w_*.42, .018, .006), .0015, paint=p_hot, ink=0, dens=.8); q.X['core'] = np.full(len(q.V), .55); add(on(q, 'hand'+sd))
        for k, f_ in enumerate(('index', 'middle', 'ring', 'pinky', 'thumb')):
            for q in (1, 2, 3):
                b = f'{f_}_0{q}{sd}'; i = ind(b); a = rig.P[i]; e = rig.pos(f'{f_}_0{q+1}{sd}') if q < 3 else a+unit(a-rig.pos(f'{f_}_02{sd}'))*.030; up = -s*rig.W[i][:, 0]; yy = unit(e-a); up = unit(up-yy*(up@yy)); l = np.linalg.norm(e-a); R_ = np.stack([np.cross(yy, up), yy, up], 1); w_ = (.0262 if f_ != 'pinky' else .0228)*(1-.06*(q-1)); c = mix(a, e, .5)+up*.0045; add(on(box('fing', 'metal', c, R_, (w_, l*(.86 if q < 3 else .98), w_*.96), .005, 1, paint=p_plate(BLACK, False, 30+q), dens=.75, ink=.6), b)); add(on(box('fingedge', 'metal', c+up*(w_*.46)+yy*(l*.28), R_, (w_*.80, l*.16, .007), .002, paint=p_gold, dens=.7, ink=.4), b))
    # --- arms above the furnaces
    for s, sd in ((1, '_l'), (-1, '_r')):
        sh, el = rig.pos('upperarm'+sd), rig.pos('lowerarm'+sd); ua = Sheath(tree, [mix(sh, el, .30), mix(sh, el, .6), mix(sh, el, .98)], ref=V3(s*.8, .5, .0), nt=30, na=40, rmax=.10, round_=1, even=2)
        add(onbody(ua.tube('wrapU'+sd, 'cloth', 24, 10, .58 if s > 0 else .66, .97, .0055, None, paint=p_wrap(BONE, 4, .3)))); a = np.linspace(0, TAU, 25)[:-1]; t_ = .30 if s > 0 else .62; R_ = ua.at(a, t_+.02*np.sin(a), .006); add(onbody(ribbon('astrap'+sd, 'leather', R_, unit(R_-ua.at(a, t_, -.04)), .022, .005, True, paint=p_belt('#4a2e22', 27, .03))))
    # --- the lacquered shoulder (made on the right, mirrored)
    M_ = V3(-1, 1, 1); sh, el = rig.pos('upperarm_l')*M_, rig.pos('lowerarm_l')*M_; up = unit(V3(-.66, .74, .04)); RR = np.stack([np.cross(up, V3(0, 0, 1)), up, V3(0, 0, 1)], 1); RR[:, 0] = unit(RR[:, 0]); RR[:, 2] = np.cross(RR[:, 0], RR[:, 1]); pc = sh+V3(.006, -.014, -.002); dm = dome(pc, RR, (.112, .112, .116)); sw = (('upperarm_l', .55), ('clavicle_l', .45))
    lame = lambda l0, l1, w, pk=.045: (lambda S, T: ((lambda X_, Y_: (np.arctan2(-Y_, X_), np.hypot(X_, Y_)))((S-.5)*w*(1-.12*(2*T-1)**2), l0+(l1-l0)*T+pk*(1-(2*S-1)**2))))
    for k, (l0, l1, w, o_, pn) in enumerate([(.25, .45, .74, .002, p_plate(BLACK, seed=42)), (.12, .32, .88, .010, p_plate(CRIM, seed=41)), (-.26, .18, .98, .019, p_plate(CRIM, seed=40))]): add(on(plate(f'pauldron{k}', 'lacquer' if k else 'metal', dm, lame(l0, l1, w), 15, 9, .009, .003, .012 if k == 2 else .009, off=o_, paint=pn, dens=1.5).mirror(), *sw))
    c = dm(np.array(0.), np.array(.012), np.array(.030))*M_; n_ = unit(c-pc*M_); disc(dm(np.array(.0), np.array(.02), np.array(.0285))*M_, unit((RR[:, 1])*M_), V3(0, .3, 1), .046, sw, 12, 'glowl')
    # a guard that stands up beside the neck
    gd = lambda a_, t, off: pc*M_+V3(-.062, .088, 0)+np.stack([-(.014+.030*np.asarray(t)+np.asarray(off))*1., .012+.090*np.asarray(t), .098*np.sin(np.asarray(a_))], -1)+np.stack([.055*(1-np.cos(np.asarray(a_))), 0*np.asarray(a_), 0*np.asarray(a_)], -1); g_ = plate('guard', 'lacquer', gd, lambda S, T: ((S-.5)*2*(1.02-.34*T), T*(1-.28*(2*S-1)**2)), 11, 7, .008, .003, .009, off=0., paint=p_plate(CRIM, seed=44), dens=1.3); add(on(face_out(g_, pc*M_+V3(-.0, .1, 0)+V3(.3, 0, 0)), ('clavicle_l', .8), ('spine_03', .2)))
    g2 = P[-1].copy(); g2.F = g2.F[:, ::-1]; g2.st = g2.st[:, ::-1]; g2.V = g2.V+V3(.004, 0, 0); g2.ink[:] = 0; g2.paint = p_plate(BLACK, True, 45); add(g2)
    # --- scarf and brooch
    a = np.linspace(0, TAU, 52, endpoint=False); ny = NK[1]; rows = [(.082, .082, ny+.030, .016), (.100, .096, ny+.046, .012), (.124, .116, ny+.030, .006), (.142, .128, ny-.006, .000), (.146, .130, ny-.040, -.004), (.132, .116, ny-.062, -.004)]; rr = spline(np.array(rows), 13); vv = np.linspace(0, 1, 13); C = []
    for i, (rx, rz, y, cz) in enumerate(rr): fr = np.exp(-(np.angle(np.exp(1j*(a-.25)))/.60)**2); C.append(np.stack([rx*np.sin(a), y-.034*fr*step(.0, .7, vv[i])+.012*np.cos(a+2.6), cz+(rz+.016*fr*step(.2, .8, vv[i]))*np.cos(a)], 1))
    C = np.array(C); AA, VV = np.meshgrid(a/TAU, vv); d = unit(C-V3(0, ny-.02, 0)); fo_ = creases([(.02, .10, .34, .55, .07, .010, .05), (.98, .20, .66, .60, .07, .010, -.05), (.08, .55, .44, .75, .07, .009, .04), (.92, .62, .55, .80, .07, .009, -.03), (.30, .15, .62, .30, .07, .008, .06), (.00, .75, .25, .95, .06, .008, .03), (.97, .80, .72, .95, .06, .008, -.03)])(AA, VV); C = clear(C, bvh(ve.V, ve.tris()), .012); C = clear(C, tree, .012)+d*fo_[..., None]; cw = face_out(grid('scarf', 'cloth', C, True, paint=p_scarf, fold=fo_.ravel(), dens=1.1), V3(0, ny-.02, 0)); [add(onbody(q, 6)) for q in solid(cw, .007, ('cloth', p_lining))]
    f = C[9, 6]; disc(f, unit(f-V3(0, ny-.05, -.02)), V3(0, 1, 0), .036, 'spine_03', 12, 'glowl', .004)
    # --- half cape: from the lacquered shoulder to just past the spine, cut on a slant
    nu, nv = 41, 24; u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); ph = mix(-.62-.10*v, 1.40-.05*v, u); top = ny-.045-.030*u**2; bot = mix(.74, .44, u**1.2)+.03*np.sin(u*np.pi)-.03*np.exp(-((u-1)/.10)**2)-.02*np.exp(-(u/.10)**2); y = top+(bot-top)*v; yr = [.45, .75, 1.0, 1.2, 1.36, 1.45, 1.52]; rx = np.interp(y, yr, [.375, .325, .285, .272, .272, .245, .190]); rz = np.interp(y, yr, [.330, .275, .225, .200, .186, .165, .120]); cz = np.interp(y, [.5, 1.0, 1.5], [-.020, -.010, -.006]); base_ = np.stack([rx*np.sin(ph), y, cz-rz*np.cos(ph)], -1); dirc = np.stack([np.sin(ph), 0*ph, -np.cos(ph)], -1)
    fK = creases([(.95, .00, .86, 1.3, .034, .040, .01), (.84, .00, .68, 1.3, .034, .042, -.01), (.74, .02, .50, 1.3, .034, .038, .01), (.62, .05, .32, 1.3, .034, .036, -.01), (.50, .10, .15, 1.3, .032, .030, .01), (.98, .02, .99, 1.3, .025, .028, 0), (.95, .02, .40, .22, .034, .012, .06), (.90, .05, .20, .36, .034, .012, .07), (.80, .0, .10, .12, .03, .010, .04)], False); fo_ = fK(u, v)-.012*v; Kc = clear(base_, bvh(np.concatenate([VT, ve.V]), np.concatenate([FT, ve.tris()+len(VT)])), .020)+dirc*fo_[..., None]; ck = face_out(grid('cape', 'cloth', Kc, paint=p_cape, dens=1.25, fold=fo_.ravel()), V3(0, 1.05, .05)); ck.X['u'], ck.X['v'] = u.ravel(), v.ravel(); au = np.concatenate([np.zeros((nv, 1)), np.cumsum(np.linalg.norm(np.diff(base_, axis=1), axis=2), 1)], 1); iu = int(round(.44*(nu-1))); ck.X['sx'] = -(au-au[:, iu:iu+1]).ravel(); ck.X['sy'] = (y-1.205).ravel()
    # --- coat tails, sash ends, hip plate
    def panel(name, mat, p0, p1, hemy, y0, rows_, cols, flare=1., fold=None, paint=None, extra=.0): u, v = np.meshgrid(np.linspace(0, 1, cols), np.linspace(0, 1, rows_)); ph = mix(p0(v), p1(v), u); yb = hemy(u); y = y0+(yb-y0)*v; yr = [.42, .6, .8, .92, 1.02, 1.1]; rx = np.interp(y, yr, [.285*flare, .262*flare, .228, .205, .190, .182])+extra; rz = np.interp(y, yr, [.245*flare, .220*flare, .186, .165, .150, .144])+extra; fo = fold(u, v) if fold else 0*u; Y = np.stack([rx*np.sin(ph), y, -.002+rz*np.cos(ph)], -1)+np.stack([np.sin(ph), 0*ph, np.cos(ph)], -1)*fo[..., None]; p = face_out(grid(name, mat, Y, paint=paint, dens=1.05, fold=fo.ravel()), V3(0, .75, 0)); p.X['u'], p.X['v'] = u.ravel(), v.ravel(); return p
    fC = creases([(.08+.14*k, .05, .05+.15*k, 1.3, .030, .018+.005*(k % 2), .006*(-1)**k) for k in range(7)], False); ct = panel('coat', 'leather', lambda v: 1.55+.0*v, lambda v: TAU-1.35-.06*v, lambda u: .600+.03*np.cos(u*TAU)-.05*np.abs(2*u-1)**2+.05*np.exp(-((u-.5)/.035)**2), 1.01, 18, 43, 1., fC, p_coat)
    lt = [q for q in P if q.name.startswith('trousers')]; lt = bvh(np.concatenate([lt[0].V, lt[1].V]), np.concatenate([lt[0].tris(), lt[1].tris()+len(lt[0].V)])); ct.V = clear(ct.V, lt, .014)
    ftl = creases([(.30, .0, .24, 1.3, .10, .010, 0), (.70, 0, .76, 1.3, .10, .010, 0)], False); ta = panel('sashA', 'cloth', lambda v: -.80-.05*v, lambda v: -.42-.02*v, lambda u: .515-.035*u, 1.03, 18, 9, 1.0, ftl, p_tail, .016); tb = panel('sashB', 'cloth', lambda v: -.58+.06*v, lambda v: -.24+.10*v, lambda u: .62-.03*u, 1.03, 15, 9, 1.0, ftl, p_tail, .010)
    for q in (ta, tb): q.V = clear(q.V, lt, .018)
    kp = torso.at(np.array(-.52), np.array(ty(1.05)), .050); kn_ = unit(kp*[1, 0, 1])
    for k, (dx_, dy_, r_, sz) in enumerate(((0, 0, .2, (.046, .040, .030)), (.030, .018, .9, (.050, .030, .022)), (-.030, .012, -.8, (.050, .030, .022)))): add(on(box('knot', 'cloth', kp+frame(kn_)@V3(dx_, dy_, -.004*abs(k)), frame(kn_)@axis_rot([0, 0, 1], r_), sz, .010, 2, paint=p_sash, dens=1.), 'pelvis'))
    hips = lambda a_, t, off: (lambda y: np.stack([(np.interp(y, [.62, .85, 1.02], [.262, .236, .206])+np.asarray(off))*np.sin(a_), y, (np.interp(y, [.62, .85, 1.02], [.220, .196, .164])+np.asarray(off))*np.cos(a_)], -1))(1.0-.30*np.asarray(t))
    for k, (t0, t1, hw_, o_, col) in enumerate(((.50, 1.0, .46, .006, BLACK), (.04, .66, .52, .020, CRIM))): add(on(plate(f'tasset{k}', 'lacquer' if k else 'metal', hips, lambda S, T: (1.16+(S-.5)*2*hw_*(1-.22*T), t0+(t1-t0)*T+.12*(1-np.abs(2*S-1))*T*(1 if k else 1)), 11, 9, .008, .003, .010, off=o_, bump=lambda S, T: .012*np.exp(-np.abs(S-.5)/.14), paint=p_plate(col, seed=50+k), dens=1.35), ('pelvis', .62), ('thigh_l', .38)))
    for a_ in (.98, 1.34): c = hips(np.array(a_), np.array(.06), np.array(.030)); add(on(box('hanger', 'leather', c+V3(0, .018, 0), frame(unit(c*[1, 0, 1])), (.022, .060, .010), .003, paint=p_hide('#5f3a27', 33), dens=1.), 'pelvis'))
    c = B2[30]; n_ = N2[30]; fr = frame(unit(n_*[1, 0, 1])); c = c+n_*.026-V3(0, .032, 0); add(on(box('pouch', 'leather', c, fr, (.072, .078, .044), .009, 2, paint=p_hide('#5f3a27', 30), dens=1.1), 'pelvis')); add(on(box('flap', 'leather', c+V3(0, .021, 0)+n_*.003, fr, (.078, .042, .048), .008, 2, paint=p_hide('#7a4b30', 31), dens=1.1), 'pelvis')); add(on(box('stud', 'metal', c+V3(0, .008, 0)+n_*.029, fr@axis_rot([0, 0, 1], .785), (.012, .012, .006), .002, paint=p_gold), 'pelvis'))
    # --- hair: one flame made of many
    H = mane(h, E, K, tree, info); hp = [np.array([0, cy, 0])+np.array(q)*K for q in ((.0, .085, -.110), (.0, .110, -.215), (.0, .085, -.315))]; cols = [-.085, -.030, .030, .085]; chains_ = [[hp[0]+V3(c_*K*.8, 0, 0), hp[1]+V3(c_*K*1.1, 0, 0), hp[2]+V3(c_*K*1.2, 0, 0)] for c_ in cols]
    G_ = lambda p, us, vs, c_, r_: [[p.V.reshape(r_, c_, 3)[int(round(v*(r_-1))), int(round(u*(c_-1)))] for v in vs] for u in us]
    chains(rig, 'mantle', G_(ck, [0, .25, .5, .75, 1], [.14, .36, .57, .79, 1], nu, nv), 'spine_03'); chains(rig, 'skirt', G_(ct, [0, .25, .5, .75, 1], [.10, .40, .70, 1], 43, 18), 'pelvis'); chains(rig, 'tab', [G_(ta, [.5], [.08, .39, .70, 1], 9, 18)[0]], 'pelvis'); chains(rig, 'tail', [G_(tb, [.5], [.08, .39, .70, 1], 9, 15)[0]], 'pelvis'); chains(rig, 'hair', chains_, 'Head')
    for p in P: p.W = pad(p.W, rig)
    w = smooth(transfer(ck.V, X, h.tris, W, tree), neighbours(ck.F, len(ck.V)), 12, .5); ck.W = sheet_weights(rig, 'mantle', 5, 4, ck.X['u'], ck.X['v'], w, .14); ct.W = sheet_weights(rig, 'skirt', 5, 3, ct.X['u'], ct.X['v'], 'pelvis', .12); ta.W = sheet_weights(rig, 'tab', 1, 3, ta.X['u'], ta.X['v'], 'pelvis', .10); tb.W = sheet_weights(rig, 'tail', 1, 3, tb.X['u'], tb.X['v'], 'pelvis', .10)
    for p in H:
        al = p.X['along']; loose = p.X.get('loose', al*0+1); w = step(.22, .75, al)*.85*loose; r = step(.55, 1, al); cx = np.clip((p.V[:, 0].mean()/K/1.1-cols[0])/(cols[-1]-cols[0]), 0, 1)*3; c0 = min(int(cx), 2); fx_ = cx-c0; p.W = blend(rig, len(p.V), ('Head', 1-w), *[(f'sp_hair_{c_}_{r0}', w*wc*(r if r0 else 1-r)) for c_, wc in ((c0, 1-fx_), (c0+1, fx_)) for r0 in (0, 1)]); add(p)
    for p, t_, li in ((ck, .006, ('cloth', p_lining)), (ct, .007, ('leather', p_hide('#2c1d1a', 4))), (ta, .005, ('cloth', p_lining)), (tb, .005, ('cloth', p_lining))): P.extend(solid(p, t_, li))
    add(on(ring('earring', 'metal', info['lobe'], frame(V3(1, 0, .2)), .0105, .0022, .0022, 18, None, paint=p_gold, dens=1.), 'Head')); P[-1].W = pad(P[-1].W, rig)
    for p in P: p.V = p.V-[0, h.floor, 0]
    for q in rig.P[1:]: q -= [0, h.floor, 0]
    return P, rig, h

def hairline(az):
    """Height over the eyes (in face units) where hair begins, by angle from the front."""
    return np.interp(np.abs(az), [0, .30, .55, .80, 1.05, 1.25, 1.42, 1.60, 1.85, 2.3, np.pi], [.060, .064, .072, .062, .024, -.020, -.024, .034, .018, -.050, -.070])
def mane(h, E, K, tree, info):
    """Cap, swept locks in rows from brow to nape, two that fall forward, a beard."""
    g = np.random.default_rng(11); cy = E[1]; zc = E[2]-.086*K; X = h.v; isb = np.zeros(len(X), bool); isb[h.body] = True; Nb = normals(X, h.tris); out = []; C0 = V3(0, cy+.020*K, zc); dy = (X[:, 1]-cy)/K; az = np.arctan2(X[:, 0], X[:, 2]-zc); m = isb & (dy > -.10) & (np.abs(X[:, 0]) < .12*K)
    f = np.where(m, (dy-hairline(az))*K, -1); em = m & (dy > -.07) & (dy < .03); ei = X[em][np.argsort(-np.abs(X[em][:, 0]))[:30]].mean(0); print('ear', (ei-[0, cy, E[2]])/K, X[em][:, 0].max()/K); lb = em & (X[:, 1] < ei[1]-.018*K) & (X[:, 0] > .07*K); info['lobe'] = X[lb][np.argmin(X[lb][:, 1])]+V3(.002, -.009, .002) if lb.any() else ei; el = np.hypot((X[:, 1]-ei[1]-.002*K)/(.040*K), (X[:, 2]-ei[2]+.002*K)/(.026*K)); f = np.minimum(f, np.where(np.abs(X[:, 0]) > .06*K, (el-1)*.03*K, 1)); V, F, fv = clip(X+Nb*(.0045*step(0, .012, f))[:, None]-Nb*.0006, h.tris[m[h.tris].all(1)], f); cap = Part('haircap', 'hair', V, F, paint=p_hair, dens=.9, along=.015+.05*step(0, .03, fv), loose=fv*0); cylinder_uv(cap, (0, cy-.1, zc), (0, cy+.2, zc), (0, 0, 1)); out.append(cap)
    def root(a, e): d = V3(np.sin(a)*np.cos(e), np.sin(e), np.cos(a)*np.cos(e)); q = tree.ray_cast(Vector(C0+d*.3), Vector(-d), .4); return np.array(q[0]), unit(np.array(q[1]))
    n_ = [0]
    def lk(p, width, o, heat=1., loose=1., n=12, thick=.42, curl=0., dens=1.): q = lock('lock', 'hair', p, np.array(width)*K, o, thick, n, paint=p_hair, dens=dens, curl=curl, piece=0); q.X['piece'] = np.full(len(q.V), float(n_[0])); q.X['heat'] = np.full(len(q.V), heat); q.X['loose'] = np.full(len(q.V), float(loose)); n_[0] += 1; out.append(q)
    def comb(a, e, L, H, width, flick=.5, spread=.25, drop=.0, heat=1., loose=1., wave=.010, n=9):
        """A lock that leaves the root, lies along the skull at height H as the wind of his own fire presses it back, and lets go behind."""
        p, nn = root(a, e); L *= K; H = H*K; P_ = [p-nn*.006*K]; q = p; ph = g.uniform(0, TAU); m_ = 13; ds = L/m_; sgn = np.sign(a) if abs(a) > .02 else g.choice([-1, 1]); last = None
        for i in range(1, m_+1):
            t = i/m_; c, nv_, *_ = tree.find_nearest(Vector(q)); c, nv_ = np.array(c), np.array(nv_); nv_ = unit(nv_+V3(0, .0001, 0)); free = step(.58, .92, t)*step(zc-.02*K, zc-.085*K, q[2]); want = unit(V3(sgn*spread*(1-free*.3)*abs(np.sin(a))+(-.20*q[0]/K/.08*0), -.10-drop, -1.)); want = want-nv_*(want@nv_)*(1-free); up_ = flick*free; d = unit(want+V3(0, up_, 0)); sv = unit(np.cross(d, nv_)); d = unit(d+sv*np.cos(ph+t*5.5)*wave*26); q = q+d*ds; hgt = H*np.sin(min(t*1.9, 1)*np.pi/2)**.8; c, n2, *_ = tree.find_nearest(Vector(q)); c, n2 = np.array(c), np.array(n2); h_ = (q-c)@n2; q = q+n2*(hgt-h_)*(1-free)*.85; P_.append(q.copy())
        P_ = np.array(P_); w_ = np.array([.45, .90, 1., 1.0, .80, .40, .004])*width*g.uniform(.92, 1.08); Nn = np.array([tree.find_nearest(Vector(q_))[1][:] for q_ in spline(P_, n)]); Nn = unit(smooth_row(Nn, 3)+V3(0, .15, 0)); lk(list(P_[::2])+[P_[-1]] if m_ % 2 == 0 else list(P_[::2]), w_, Nn, heat, loose, n, .36)
    for e, A_, L, H_, w, fl in ((.60, np.linspace(-.78, .78, 9), .315, .050, .042, .34), (.72, np.linspace(-.68, .68, 6), .300, .064, .034, .46), (1.02, np.linspace(-1.2, 1.2, 8), .270, .060, .044, .44), (1.36, np.linspace(-1.7, 1.7, 6), .240, .058, .046, .42), (1.50, np.linspace(-2.9, 2.9, 7), .215, .046, .050, .22)):
        for a in A_:
            k_ = g.uniform(); comb(a+g.uniform(-.05, .05), e+g.uniform(-.04, .04), L*(.86+.40*k_), H_*g.uniform(.82, 1.22), w, fl*(.3+1.2*k_), .30, wave=.013, n=11)
            if g.uniform() < .28: comb(a+g.uniform(-.12, .12), e+.05, L*1.1, H_*1.22, w*.50, fl*g.uniform(.9, 1.4), .34, heat=1.1, wave=.018, n=9)
    for s in (1, -1):
        for a, e, L, H_, w, fl, dr in ((1.06, .30, .215, .016, .034, .10, .10), (1.10, .48, .235, .026, .042, .25, .05), (1.30, .62, .225, .036, .046, .40, .0), (1.62, .42, .190, .026, .044, .20, .15), (1.70, .72, .195, .042, .048, .55, .0), (1.95, .22, .150, .020, .042, .0, .35), (2.10, .55, .170, .036, .048, .45, .1), (2.15, .92, .175, .050, .050, .8, .0), (2.45, .02, .125, .020, .042, -.1, .6), (2.50, .38, .150, .034, .048, .3, .3), (2.60, .74, .165, .048, .050, .7, .0), (2.90, -.18, .100, .016, .038, -.2, .9), (2.95, .18, .130, .030, .046, .1, .5), (3.02, .55, .150, .044, .050, .5, .1)): comb(s*(a+g.uniform(-.05, .05)), e, L*g.uniform(.88, 1.12), H_, w, fl*g.uniform(.6, 1.4), .30, dr, g.uniform(.86, 1.05), .8)
        lk([root(s*1.24, -.02)[0], root(s*1.20, -.14)[0]+V3(s*.004, 0, .002), root(s*1.17, -.28)[0]+V3(s*.004, 0, .003), root(s*1.13, -.40)[0]+V3(s*.002, 0, .002)], [.012, .018, .015, .002], V3(s, 0, .3), .45, 0, 7)
    # the lick that never stays back
    f0 = root(-.16, .62)[0]; lk([f0-V3(0, .004, .01), f0+V3(-.006, .030, .030)*K, f0+V3(-.024, .022, .052)*K, f0+V3(-.040, -.010, .056)*K, f0+V3(-.042, -.040, .046)*K, f0+V3(-.034, -.058, .038)*K], [.020, .030, .028, .022, .013, .0005], V3(-.3, .3, 1), .98, .0, 12); f0 = root(-.34, .64)[0]; lk([f0-V3(0, .004, .01), f0+V3(-.014, .024, .022)*K, f0+V3(-.034, .010, .034)*K, f0+V3(-.046, -.022, .030)*K, f0+V3(-.044, -.048, .020)*K], [.016, .024, .022, .014, .0005], V3(-.5, .2, 1), .85, .0, 10)
    # beard: the jaw's own surface swelled, and tufts along its edge
    x, y, z = X[:, 0], X[:, 1]-cy, X[:, 2]-E[2]; bm = np.where(isb & (y > -.16*K) & (y < .02*K) & (np.abs(x) < .09*K) & (z > -.10*K), beard_mask(x, y, z, K, .0075*K), 0); hf = h.tris[(isb & (y > -.17*K) & (y < .03*K) & (z > -.12*K) & (np.abs(x) < .1*K))[h.tris].all(1)]; th = .0042*K*step(.25, 1, bm)+.0030*K*np.exp(-(x/(.026*K))**2)*step(-.095*K, -.115*K, y); V, F, _, fu = clip(X+Nb*(th-.0008)[:, None], hf, bm-.25, bm); b = Part('beard', 'hair', V, F, paint=p_beard, dens=1.5, full=fu, along=fu*.1, loose=fu*0); cylinder_uv(b, (0, cy-.2, zc), (0, cy, zc), (0, 0, 1)); out.append(b)
    def face_pt(px, py): q = tree.ray_cast(Vector((px*K, cy+py*K, .5)), Vector((0, 0, -1)), 1.); return np.array(q[0]), np.array(q[1])
    for r_, m_, L0, w0 in ((1, 13, .024, .0135), (0, 12, .027, .0135)):
        for px in np.linspace(-.046, .046, m_):
            px = px+g.uniform(-.002, .002); py = -.110+13.*px**2+r_*.012; L = (L0-.20*abs(px))*g.uniform(.9, 1.15); p, n = face_pt(px, min(py, -.066)); D_ = unit(V3(-px*7, -1, .16)); lk([p-n*.003, p+n*.0020*K+D_*L*K*.35, p+n*.0024*K+D_*L*K*.7, p+n*.0012*K+D_*L*K+V3(0, 0, .001)], np.array([.8, 1, .72, .02])*w0, n, .13+.07*g.uniform(), 0, 6, .30, dens=.9)
    return out

if __name__ == '__main__':
    import time; T0 = time.time(); look.clear(); P, rig, h = build(); print('built', round(time.time()-T0, 1), 's', len(P), 'parts', sum(len(p.tris()) for p in P), 'triangles', len(rig.names), 'bones'); pt.occlusion(P, 12 if Q else 40, .16); print('light', round(time.time()-T0, 1)); S = 1024 if Q else 2048
    img = pt.sheet(P, S, 1 if Q else 2); out = os.environ.get('OUT', '.'); tex = pt.save(img, f'{out}/kael_base.webp', 90); png = pt.save(img, f'{out}/kael_base.png'); print('painted', round(time.time()-T0, 1)); glb.figure(f'{out}/kael_raw.glb', 'kael', P, rig, tex)
    for a in sys.argv[2:]:
        for i, p in enumerate(P): look.to_obj(f'{p.name}{i}', p.V, p.F, p.uv*[1, -1]+[0, 1], png)
        V = {'body': [(0, .08, 4.9, (0, .98, 0), 24), (35, .1, 4.9, (0, .98, 0), 24), (90, .08, 4.9, (0, .98, 0), 24), (180, .15, 4.9, (0, .98, 0), 24), (215, .2, 4.9, (0, .98, 0), 24)], 'face': [(0, 0, 1.4, (0, 1.75, .0), 22), (32, 0, 1.4, (0, 1.75, .0), 22), (150, .2, 1.6, (0, 1.75, 0), 24)]}[a]; look.shoot(f'{out}/kael_{a}.png', V, (420, 760) if a == 'body' else (520, 560), 12)
    print('done', round(time.time()-T0, 1))

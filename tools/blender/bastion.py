"""Bastion-09, the Standing Wall: a relic war machine in sea-green enamel over bronze, a furnace for a heart, chimneys for shoulders, and moss where he once stood still too long.
usage: python bastion.py x [body back face arms legs maul]   (env SD_CACHE, OUT, QUICK=1)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from hard import *
import paint as pt, glb, look
from paint import line, over, shade
Q = bool(os.environ.get('QUICK')); SEA, BRONZE, IRON, STEEL, RUST, INK, CREAM = '#4b8078', '#6c4d39', '#2b2729', '#7e8c9c', '#6e3f26', '#0d1b22', '#d9cfae'
K = 1.27; UP, FWD, OUT_ = V3(0, 1, 0), V3(0, 0, 1), V3(1, 0, 0); pi = np.pi; rad = np.radians

# ---- bones -------------------------------------------------------------------------------------------------------
def joints():
    """Where his joints stand: the shared skeleton 1.27 times the size, broader at shoulder and hip, longer in the arm."""
    b = skel.base_rig(); J = {n: p*K for n, p in zip(b.names, b.P)}; J['neck_01'] = V3(0, 1.93, -.02); J['Head'] = V3(0, 2.05, .01)
    for s, g in (('_l', 1), ('_r', -1)):
        f = lambda x, y, z: V3(g*x, y, z); J['clavicle'+s] = f(.05, 1.90, .05); J['upperarm'+s] = f(.445, 1.925, -.03); J['lowerarm'+s] = f(.845, 1.925, -.04); J['hand'+s] = f(1.235, 1.925, -.03)
        for n, z in (('index', .052), ('middle', .0), ('ring', -.052), ('pinky', -.102)):
            for i, x in enumerate((1.400, 1.468, 1.522)): J[f'{n}_0{i+1}{s}'] = f(x-(.012 if n == 'pinky' else 0), 1.925, z)
            J[n+'_tip'+s] = f(1.572, 1.925, z)
        for i, p in enumerate(((1.275, 1.885, .045), (1.330, 1.850, .088), (1.382, 1.820, .118))): J[f'thumb_0{i+1}{s}'] = f(*p)
        J['thumb_tip'+s] = f(1.43, 1.792, .145); J['thigh'+s] = f(.195, 1.184, .002); J['calf'+s] = f(.222, .675, .004); J['foot'+s] = f(.240, .132, -.045); J['ball'+s] = f(.240, .019, .150)
    return J
def rig():
    """The skeleton with its helpers: pauldrons that follow an arm by a share, kneecaps that halve the bend, hinged hip plates, and the maul in the right hand."""
    r = skel.fit(joints())
    for s, g in (('_l', 1), ('_r', -1)): r.add('mid_upperarm'+s, 'clavicle'+s, r.pos('upperarm'+s)); r.add('mid_calf'+s, 'thigh'+s, r.pos('calf'+s)); r.add('mid_lowerarm'+s, 'upperarm'+s, r.pos('lowerarm'+s), r.W[r.i('lowerarm'+s)])
    h = r.i('hand_r'); W = r.W[h]; r.add('wp_maul', 'hand_r', r.P[h]+W@V3(-.058, .128, .0), W); return r

# ---- paint -------------------------------------------------------------------------------------------------------
def chips(t, c, under, amount=1., seed=0, f=22):
    """Flakes of enamel gone: bare metal with an inked upper lip and a lit lower one."""
    e = np.clip(t.x.get('edge', 0*t.ao), 0, 1); n = fbm(t.P, f, 4, seed)+.19*e+.12*(fbm(t.P, 6, 2, seed+5)-.5)*2; th = .775-.055*amount; m = step(th, th+.012, n); d = V3(0, .0035, 0); n2 = fbm(t.P+d, f, 4, seed)+.19*e+.12*(fbm(t.P+d, 6, 2, seed+5)-.5)*2; m2 = step(th, th+.012, n2); ring = step(th-.022, th-.010, n)*(1-m); c = over(c, shade(c, np.full(len(m), .34)), ring*.85); c = over(c, under, m); c = over(c, np.clip(under*1.7+.06, 0, 1), m*(1-m2)*.0+np.clip(m-step(th+.02, th+.05, n), 0, 1)*.35); return over(c, shade(under, np.full(len(m), .45)), np.clip(m2-m, 0, 1)*.0)
def enamel(t, base=SEA, seed=0, amount=1., grad=.16, light=1.):
    """Old sea-green paint: brushed light to dark down each piece, green-black in the seams, pale worn edges, flakes and rust weeping from them."""
    b = rgb(base); up = t.x.get('up', t.st[:, 1]*0+.5); n = fbm(t.P*[1, .6, 1], 7, 4, seed)-.5; br = fbm(t.P*[1, .35, 1], 26, 3, seed+2)-.5; k = (1+grad*(up-.5)*2+n*.34+br*.14+.07*t.N[:, 1])*mix(.48, 1.05, t.ao)*light; c = shade(np.broadcast_to(b, t.P.shape), k); c = over(c, rgb('#58a79a'), step(.54, .66, fbm(t.P, 9, 3, seed+8))*.30); c = over(c, rgb('#1d5f6b'), step(.56, .68, fbm(t.P, 8, 3, seed+12))*.30)
    h = np.clip(t.hol, 0, 1); c = over(c, rgb('#0e2e36'), np.clip(h*1.1, 0, .75)); w = fbm(t.P*[1, .10, 1], 70, 3, seed+4); c = over(c, rgb('#5b4030'), step(.60, .74, w)*(.10+.34*step(.95, .55, t.ao))*.8); e = np.clip(t.x.get('edge', 0*n), 0, 1); c = over(c, rgb('#9cc9ba'), step(.45, .9, e)*step(.30, .5, noise(t.P, 40, seed+2)+.12)*.62); return chips(t, c, shade(np.broadcast_to(rgb('#6e4a35'), t.P.shape), .75+.5*noise(t.P, 90, seed)), amount, seed)
def bronze(t, base=BRONZE, seed=0, wear=.75):
    """Aged bronze: brown, never yellow; verdigris in the corners, pale rubbed edges."""
    b = rgb(base); n = fbm(t.P, 12, 4, seed)-.5; up = t.x.get('up', t.ao*0+.5); k = (1+.22*(up-.5)+n*.55+.10*t.N[:, 1]+.10*(fbm(t.P*[1, .3, 1], 40, 2, seed+1)-.5))*mix(.40, 1.06, t.ao); c = shade(np.broadcast_to(b, t.P.shape), k); c = over(c, rgb('#84503a'), step(.55, .7, fbm(t.P, 10, 3, seed+3))*.35); c = over(c, rgb('#4f8378'), np.clip(step(.52, .68, fbm(t.P, 19, 4, seed+6)+.22*(1-t.ao)+.18*np.clip(t.hol, 0, 1)), 0, 1)*.42); c = over(c, rgb('#22191a'), np.clip(t.hol*1.1, 0, .8)); e = np.clip(t.x.get('edge', 0*n), 0, 1); return over(c, rgb('#c39a70'), step(.45, .9, e)*step(.2, .5, noise(t.P, 45, seed+2)+.2)*wear)
def iron(t, base=IRON, seed=0, wear=.5): b = rgb(base); n = fbm(t.P, 15, 4, seed)-.5; c = shade(np.broadcast_to(b, t.P.shape), (1+n*.6+.12*t.N[:, 1])*mix(.42, 1.08, t.ao)); c = over(c, rgb('#5a3b2c'), step(.58, .74, fbm(t.P, 13, 3, seed+5))*.35); e = np.clip(t.x.get('edge', 0*n), 0, 1); return over(c, rgb('#7d8089'), step(.45, .9, e)*step(.2, .55, noise(t.P, 50, seed+2)+.15)*wear)
def steel(t, seed=0):
    """Ground blades: a cool flat, a bright bevel, nicks and a few drawn scratches."""
    n = fbm(t.P, 10, 4, seed)-.5; c = shade(np.broadcast_to(rgb(STEEL), t.P.shape), (1+n*.5)*mix(.55, 1.05, t.ao)); s = line(np.sin(t.P@V3(210, 330, 120)+n*12), .03)*step(.56, .66, noise(t.P, 22, seed+3)); c = over(c, rgb('#dfeaf4'), s*.5); c = over(c, rgb('#45505f'), step(.56, .7, fbm(t.P, 17, 3, seed+7))*.4); return over(c, rgb('#eef6fb'), step(.3, .8, np.clip(t.x.get('edge', 0*n), 0, 1))*.85)
def p_sea(seed=0, draw=None, amount=1., light=1., base=SEA): return lambda t: (lambda c: draw(t, c) if draw else c)(enamel(t, base, seed, amount, light=light))
def p_bronze(seed=0, draw=None, base=BRONZE): return lambda t: (lambda c: draw(t, c) if draw else c)(bronze(t, base, seed))
def p_iron(seed=0, base=IRON): return lambda t: iron(t, base, seed)
def p_rubber(t): c = iron(t, '#26262e', 5, .2); return c
def p_wrap(t): a = t.x['along']*46+np.arctan2(t.N[:, 0], t.N[:, 1])/(2*pi); c = pt.leather(t, '#4b382d', 4); return over(shade(c, 1.12-.5*np.abs((a % 1)-.5)), rgb('#15100f'), line((a % 1)-.5, .5, .1)*0+(1-step(.02, .10, np.minimum(a % 1, 1-a % 1)))*.9)
def groove(c, x, w=.0035):
    """A seam between plates: ink, with the lower lip catching light."""
    return over(over(c, shade(c, np.full(len(x), 1.45)), line(x-w*1.9, w*.7)*.55), rgb(INK), line(x, w)*.92)
def slot(t, c, R, w=.16):
    """A screw's slot and a ring round it on lathe work of radius R."""
    r = np.hypot(t.x['lx'], t.x['ly'])/R; top = step(.55, .8, np.abs(t.x['lz']*0+1)); c = groove(c, (r-.66)*R, .004); return over(c, rgb('#15100f'), (1-step(w*.5, w*.62, np.abs(t.x['lx']*.55+t.x['ly']*.83)/R))*(r < .58)*top)
def p_ember(t):
    """Fire behind bars: white-gold heart, orange body, red edge."""
    g = t.x.get('heat', .55+.4*fbm(t.P, 22, 3)); n = fbm(t.P, 30, 4, 3)-.5; g = np.clip(g+n*.5, 0, 1); c = mix(rgb('#a8240a'), rgb('#ff7a18'), step(.05, .5, g)[:, None]); return mix(c, rgb('#ffe59a'), step(.55, .95, g)[:, None])
def p_heart(t):
    """The furnace heart: a turning eye of fire."""
    x, y = t.x['lx'], t.x['ly']; r = np.hypot(x, y)/.098; a = np.arctan2(y, x); n = fbm(np.stack([np.cos(a+r*2.4)*r, np.sin(a+r*2.4)*r, 0*r], 1), 5, 4, 9)-.5; g = np.clip(1.05-r*.85+n*.9, 0, 1); c = mix(rgb('#c2310a'), rgb('#ff8a1e'), step(.08, .45, g)[:, None]); c = mix(c, rgb('#ffe9a8'), step(.48, .85, g)[:, None]); return over(c, rgb('#fff8dc'), step(.42, .2, np.hypot(x+.022, y-.026)/.098)*.9)
def p_eye(t): g = np.clip(t.x.get('edge', 0*t.ao), 0, 1); return mix(rgb('#fff0b8'), rgb('#ff9a24'), (g*.8)[:, None])
def p_coil(t): z = t.x.get('lz', t.ao*0); n = fbm(t.P, 34, 3)-.5; v = np.clip(.62+.38*np.sin(z*150+n*5)+n*.6, 0, 1); return mix(mix(rgb('#1456c4'), rgb('#4fc0ff'), step(.05, .5, v)[:, None]), rgb('#effcff'), step(.6, .95, v)[:, None])
def p_hollow(t): """The furnace mouth: soot at the lip, firelight deeper in."""; k = t.x['run']; c = over(iron(t, '#2a2328', 3, .2), rgb('#ff8a2a'), step(.45, 1., k)*.85); return over(c, rgb('#2a0f08'), line((k*7) % 1-.5, .09)*.5*step(.3, .6, k))

# ---- the kit -----------------------------------------------------------------------------------------------------
class Kit:
    def __init__(k): k.rig = rig(); k.P = []
    def add(k, p, *b, n=1):
        """Bones: names or (name, share or array) pairs."""
        p.W = blend(k.rig, len(p.V), *[(x, 1.) if isinstance(x, str) else x for x in b]); k.P.append(p); return p
    def twin(k, p, *b, own=False):
        """A piece of the left side (bones without _l) and its mirror, sharing one picture unless own."""
        nm = lambda x, s: x+s if x+s in k.rig.names else x; w = lambda s: [(nm(x if isinstance(x, str) else x[0], s), 1. if isinstance(x, str) else x[1]) for x in b]; k.add(p, *w('_l')); q = p.copy(); q.share = None; q.V = q.V*[-1, 1, 1]; flip(q); q.flipped = True
        if not own: q.share = p; q.st = q.st if q.st is not None else np.zeros((len(q.F), 4, 2))
        k.add(q, *w('_r')); return p
    def bolts(k, L, r, mat, paint, *b, twin=False, **o):
        a = None
        for p, n in L:
            q = bolt('bolt', mat, np.asarray(p, float), np.asarray(n, float), r, paint=paint, ink=.35, dens=o.get('dens', 1.))
            if a is None: a = q
            else: q.share = a
            (k.twin if twin else k.add)(q, *b)
def nrm(S, x, y): a = S(np.array([x]), np.array([y]), 0.)[0]; return a, unit(S(np.array([x]), np.array([y]), .01)[0]-a)

# ---- torso -------------------------------------------------------------------------------------------------------
CHEST = [(1.37, 0, -.02, .235, .215, .20, 2.3), (1.45, 0, -.02, .325, .30, .255, 2.5), (1.58, 0, -.02, .395, .375, .315, 2.6), (1.72, 0, -.02, .425, .41, .345, 2.7), (1.84, 0, -.02, .425, .385, .345, 2.7), (1.93, 0, -.03, .385, .30, .31, 2.6), (2.00, 0, -.03, .29, .215, .25, 2.4)]
HEART = V3(0, 1.665, .385)
def torso(k):
    F = k.chest = Form(CHEST); b = 'spine_03'; hole = lambda c: (np.hypot(c[:, 0]-HEART[0], c[:, 1]-HEART[1]) < .128)&(c[:, 2] > 0); back = V3(0, 1.66, -.36)
    def seams(t, c):
        a, y = t.x['a'], t.x['y']; c = groove(c, y-1.835-.03*np.cos(a*2)); c = groove(c, (np.abs(a)-1.02)*.38*(y < 1.82)+9*(y >= 1.82)); c = groove(c, y-1.50+.02*np.cos(a)); d = np.abs(y-1.50+.02*np.cos(a)+.018); return over(c, rgb('#102c32'), line(d, .004)*((a*.40*22) % 1 > .78)*(np.abs(a) < 2.2))
    k.add(F.shell('chest', 'lacquer', 1.375, 1.995, 56, 15, .02, .006, hole=lambda c: hole(c)|((np.hypot(c[:, 0], c[:, 1]-back[1]) < .135)&(c[:, 2] < 0)), paint=p_sea(1, seams), dens=1.15), b)
    # the heart: a bronze housing that stands well out, a stepped throat and the fire behind four claws
    k.add(turned('ring', 'lacquer', [(.150, -.05), (.168, -.02, 0), (.172, .022, 1), (.160, .042, 1), (.141, .046, 1), (.137, .036, 0), (.122, .034, 0), (.116, .046, 1), (.106, .046, 1), (.101, .036, 1), (.100, .0, 0)], 40, np.eye(3), HEART, paint=p_bronze(2, lambda t, c: over(c, rgb('#17100f'), line((np.arctan2(t.x['ly'], t.x['lx'])/(2*pi)*16) % 1-.5, .05)*(np.hypot(t.x['lx'], t.x['ly']) > .139)*(np.hypot(t.x['lx'], t.x['ly']) < .163)*.9)), dens=1.5), b)
    k.add(turned('throat', 'lacquer', [(.1005, .036), (.099, .020), (.104, .008), (.097, -.006), (.100, -.018), (.09, -.04)], 32, np.eye(3), HEART, paint=p_hollow, ink=0, dens=1.2), b); k.P[-1] = outward(k.P[-1], lambda c: (HEART-c)*[1, 1, 0])
    p = turned('heart', 'glow', [(.100, -.034), (.094, -.012), (.074, .006), (.044, .016), (.0005, .020)], 28, np.eye(3), HEART, paint=p_heart, ink=0, dens=1.6); k.add(p, b)
    for i in range(4): a = pi/4+i*pi/2; d = V3(math.cos(a), math.sin(a), 0); k.add(hull('claw', 'lacquer', [HEART+d*r+np.cross(FWD, d)*w+FWD*z for r, w, z in ((.106, .017, .044), (.106, -.017, .044), (.104, .017, .010), (.104, -.017, .010), (.070, .006, .034), (.070, -.006, .034), (.074, .006, .014), (.074, -.006, .014))], .003, paint=p_iron(3), ink=.5), b)
    S = F.patch(0, 1.665, .40)
    # belly plate under it, bronze, and the gorget above
    k.add(panel('belly', 'lacquer', S, chamfer([(-.175, -.06), (-.105, -.245), (.105, -.245), (.175, -.06), (.12, .05), (-.12, .05)], .02), .024, .006, .022, .006, paint=p_bronze(4), dens=1.1), b); k.bolts([nrm(lambda x, y, o: S(x, y, o+.019), x, y) for x, y in ((-.128, -.08), (.128, -.08), (-.083, -.215), (.083, -.215))], .013, 'lacquer', p_iron(1), b)
    T = F.patch(0, 1.90, .33); k.add(panel('gorget', 'lacquer', lambda x, y, o: T(x, y, o+.004), chamfer([(-.165, .085), (-.105, -.065), (.105, -.065), (.165, .085)], .02), .026, .006, .020, .006, paint=p_sea(5, light=1.1), dens=1.3), b)
    k.add(box('lock', 'lacquer', F.at(0., 1.872, .034), frame(nrm(T, 0, -.02)[1]), (.085, .050, .030), .006, paint=p_bronze(6, lambda t, c: c), dens=1.4), b)
    for g in (-1, 1): k.add(panel('pec', 'lacquer', F.patch(g*.66, 1.745, .40), chamfer([(-.12*g, .068), (.13*g, .076), (.155*g, -.02), (.10*g, -.075), (-.05*g, -.075), (-.12*g, -.02)], .018), .018, .005, .016, .004, paint=p_sea(7+g, light=1.05), dens=1.2), b)
    # clasps over the shoulders
    for g in (-1, 1):
        a = np.linspace(.62, 2.45, 12)*g; y = 1.955-.05*np.cos(np.linspace(-1, 1, 12)*1.35)**2*0; P = F.at(a, y, .0); N = unit(F.at(a, y, .01)-P); k.add(sweep('yoke', 'lacquer', P, N, bar(.070, .020, .005, .01), paint=p_bronze(10+g), dens=1.1), b)
        for x in (.72, 1.25, 1.85, 2.35): q = F.at(x*g, 1.955, .018); k.bolts([(q, unit(F.at(x*g, 1.955, .03)-q))], .014, 'lacquer', p_iron(1), b)
    # the collar: tall behind, open in front
    C = Form([(1.95, 0, -.035, .235, .19, .21, 2.3), (2.03, 0, -.035, .245, .20, .22, 2.3), (2.17, 0, -.05, .285, .235, .255, 2.3)]); hi = lambda a: 2.035+.10*step(.45, 1.5, np.abs(a))
    nu = 44; a = np.linspace(.42, 2*pi-.42, nu); w = np.where(a > pi, a-2*pi, a); v = np.linspace(0, 1, 6); Y = 1.955+(hi(w)[None]-1.955)*v[:, None]; L = [C.at(a[None], Y, .004)]; p = outward(grid('collar', 'lacquer', L[0], False, paint=p_sea(12, lambda t, c: c), dens=1.1, up=np.repeat(v, nu)), lambda c: (c-V3(0, 2, -.03))*[1, 0, 1]); p.W = blend(k.rig, len(p.V), (b, 1.)); k.P += solid(p, .018, ('lacquer', p_iron(8)))
    P = C.at(a, hi(w), -.005); k.add(sweep('lip', 'lacquer', P, unit(C.at(a, hi(w), .01)-P), [(-.016, -.018, 0), (-.016, .012, 1), (-.008, .020, 1), (.012, .020, 1), (.018, .012, 1), (.018, -.010, 1), (.010, -.018, 0)], paint=p_bronze(13), dens=1.2), b)
    # throat bellows
    n = 13; rows = [(y, 0, mix(-.02, .0, q), .105+.012*(i % 2), .10+.012*(i % 2), .105+.012*(i % 2), 2.) for i, (y, q) in enumerate(zip(np.linspace(1.94, 2.11, n), np.linspace(0, 1, n)))]; N = Form(rows, nt=61); p = N.shell('neck', 'leather', 1.945, 2.105, 20, 24, .01, .003, paint=p_rubber, dens=.5, ink=.3); u = np.clip((p.V[:, 1]-1.95)/.14, 0, 1); k.add(p, ('spine_03', 1-step(0, .4, u)), ('neck_01', step(0, .4, u)*(1-step(.5, 1, u))), ('Head', step(.5, 1, u)))
    # waist: ribbed bellows, a spine of iron and four pistons
    n = 15; rows = [(y, 0, mix(-.035, -.02, q), r, r*.86, r*.86, 2.2) for i, (y, q) in enumerate(zip(np.linspace(1.17, 1.44, n), np.linspace(0, 1, n))) for r in [.185+.020*(i % 2)]]; N = Form(rows, nt=71); p = N.shell('waist', 'leather', 1.175, 1.435, 26, 27, .01, .003, paint=p_rubber, dens=.6, ink=.35); u = (p.V[:, 1]-1.17)/.27; k.add(p, *waist(u))
    for g in (-1, 1):
        for x0, x1, z0, z1, r in ((.085, .150, .165, .215, .021), (.205, .265, .03, .05, .024)): piston(k, V3(g*x0, 1.235, z0-.01), V3(g*x1, 1.455, z1), r, 'pelvis', 'spine_03', wv=waist)
    for i in range(4): y = 1.215+i*.062; k.add(hull('vertebra', 'lacquer', [V3(x*w, y+h, -.195-z-.012*i) for x in (-1, 1) for w, h, z in ((.040, -.024, 0), (.040, .024, 0), (.022, -.018, .034), (.022, .020, .034))], .004, paint=p_iron(20+i), dens=.9), *waist(np.array((y-1.17)/.27)))
    # flank tank, lower left
    c = V3(.30, 1.505, -.235); M = frame(unit(V3(.55, -.12, -.35)), UP); k.add(turned('tank', 'lacquer', [(.0005, -.16, 0), (.05, -.15, 1), (.060, -.13, 1), (.062, .08, 0), (.072, .085, 1), (.072, .115, 1), (.060, .12, 1), (.056, .145, 0), (.046, .15, 1), (.040, .135, 0)], 22, M, c, paint=p_bronze(21), dens=.9), b); p = turned('tankglow', 'glow', [(.042, .132), (.03, .142), (.0005, .145)], 16, M, c, paint=p_ember, ink=0); k.add(p, b)
def waist(u): u = np.asarray(u, float); f = lambda c: np.clip(1-np.abs(u*3-c), 0, 1); return [('pelvis', f(0)), ('spine_01', f(1)), ('spine_02', f(2)), ('spine_03', f(3))]
def piston(k, a, b, r, ba, bb, wv=None, twin=False, seed=30):
    """A ram between two places: the sleeve rides on the first bone, the bright rod on the second, and both lean to keep in line."""
    d = b-a; L = np.linalg.norm(d); M = frame(d, FWD if abs(d[1]) > .5*L else UP); add = k.twin if twin else k.add; J = lambda p: ((wv(np.clip(((p.V-a)@(d/L))/L, 0, 1)),) if wv else ([(ba, 1-np.clip(((p.V-a)@(d/L))/L, 0, 1)), (bb, np.clip(((p.V-a)@(d/L))/L, 0, 1))],))[0]
    p = turned('sleeve', 'lacquer', [(r*.8, -.01, 0), (r*1.25, 0, 1), (r*1.25, L*.12, 1), (r, L*.14, 0), (r, L*.52, 0), (r*1.2, L*.54, 1), (r*1.2, L*.60, 1), (r*.6, L*.61, 0)], 12, M, a, paint=p_bronze(seed), dens=.8, ink=.6); add(p, *J(p)); p = turned('rod', 'metal', [(r*.56, L*.5, 0), (r*.56, L*.9, 0), (r*1.1, L*.92, 1), (r*1.1, L, 1), (r*.5, L+.01, 0)], 10, M, a, paint=lambda t: steel(t, 3), dens=.7, ink=.6); add(p, *J(p))

def back(k):
    """What he shows his player: a round furnace grate between two chimneys."""
    F, b = k.chest, 'spine_03'; c = V3(0, 1.66, -.355); M = frame(-FWD, UP)
    k.add(turned('hatch', 'lacquer', [(.150, -.05), (.172, -.01, 0), (.176, .022, 1), (.164, .040, 1), (.146, .042, 1), (.140, .030, 0), (.128, .028, 1), (.124, -.01, 0)], 40, M, c, paint=p_bronze(40, lambda t, c: over(c, rgb('#17100f'), line((np.arctan2(t.x['ly'], t.x['lx'])/(2*pi)*12) % 1-.5, .045)*(np.hypot(t.x['lx'], t.x['ly']) > .142)*.9)), dens=1.4), b)
    p = turned('oven', 'glow', [(.126, -.045), (.09, -.028), (.05, -.020), (.0005, -.017)], 28, M, c, paint=p_ember, ink=0, dens=1.1); r = np.hypot(p.X['lx'], p.X['ly']); p.X['heat'] = np.clip(1.0-r/.14, 0, 1)*.75+.25; k.add(p, b)
    for i in range(5): y = (i-2)*.048; w = math.sqrt(max(.126**2-y*y, 0)); k.add(box('louvre', 'lacquer', c+V3(0, y, -.012), frame(unit(V3(0, -.55, -1)), UP), (w*2, .030, .010), .003, paint=p_iron(41+i), dens=1.1, ink=.6), b)
    k.add(box('spar', 'lacquer', c+V3(0, 0, -.026), frame(-FWD, UP), (.030, .262, .016), .004, paint=p_bronze(46), dens=1.2), b)
    # plate work round it
    S = F.patch(pi, 1.66, .34); k.add(frame_of('surround', 'lacquer', S, chamfer([(-.215, .215), (.215, .215), (.245, -.03), (.150, -.225), (-.150, -.225), (-.245, -.03)], .03), .030, .020, .005, paint=p_bronze(47), dens=1.1), b); k.bolts([nrm(lambda x, y, o: S(x, y, o+.018), x, y) for x, y in ((-.195, .185), (.195, .185), (-.222, -.03), (.222, -.03), (-.140, -.200), (.140, -.200))], .013, 'lacquer', p_iron(1), b)
    for g in (-1, 1):
        ax = unit(V3(g*.20, 1, -.16)); o = V3(g*.262, 1.80, -.315); M = frame(ax, FWD); k.add(turned('root', 'lacquer', [(.094, -.06, 0), (.100, -.02, 1), (.100, .10, 0), (.116, .11, 1), (.116, .150, 1), (.100, .160, 0), (.088, .17, 0)], 26, M, o, paint=p_bronze(48+g), dens=1.1), b)
        p = turned('flame', 'glow', [(.066, .155), (.068, .25), (.068, .355), (.064, .37)], 18, M, o, paint=p_ember, ink=0, dens=.9); p.X['heat'] = 1.05-p.X['run']*.9; k.add(p, b)
        for i in range(7): a = i*2*pi/7+.2; d = M@V3(math.cos(a), math.sin(a), 0); k.add(box('stave', 'lacquer', o+ax*.262+d*.079, np.stack([np.cross(ax, d), ax, d], 1), (.040, .225, .024), .005, paint=p_iron(50), dens=.8, ink=.7), b)
        k.add(turned('crown', 'lacquer', [(.070, .345, 0), (.096, .350, 1), (.098, .385, 0), (.112, .395, 1), (.116, .435, 1), (.104, .452, 1), (.090, .452, 1), (.082, .435, 0), (.078, .36, 0)], 26, M, o, paint=p_bronze(52+g), dens=1.2), b); p = turned('soot', 'glow', [(.080, .385), (.05, .380), (.0005, .378)], 16, M, o, paint=lambda t: over(p_ember(t), rgb('#2a120c'), step(.02, .07, np.hypot(t.x['lx'], t.x['ly']))*.92), ink=0); k.add(p, b)
        k.add(hose('pipe', 'leather', [o+V3(g*.05, .00, -.08), V3(g*.36, 1.72, -.40), V3(g*.34, 1.56, -.40), V3(g*.24, 1.45, -.30)], .026, 20, 8, 12, paint=p_rubber, dens=.5, ink=.6), b)

# ---- head --------------------------------------------------------------------------------------------------------
HO = V3(0, 2.210, .022)
def head(k):
    """A chiselled helm: brow, cheeks and jaw are separate cut plates over a dark skull, so the lit eyes sit deep."""
    b, H = 'Head', lambda P: [HO+V3(*p) for p in P]; both = lambda P: P+[(-x, y, z) for x, y, z in P if x]
    def piece(name, mat, P, paint, bev=.004, sym=False, **o):
        o = {'dens': 1.8, **o}
        if sym: return k.add(hull(name, mat, H(both(P)), bev, paint=paint, **o), b)
        k.add(hull(name, mat, H(P), bev, paint=paint, **o), b); return k.add(hull(name, mat, H([(-x, y, z) for x, y, z in P]), bev, paint=paint, **o), b)
    top = lambda s: p_sea(s, lambda t, c: c, .9, 1.06)
    piece('skull', 'lacquer', [(0, .048, .166), (.088, .050, .143), (.136, .048, .055), (.142, .045, -.060), (.100, .045, -.150), (0, .045, -.180), (0, .142, .150), (.072, .138, .124), (.116, .130, .040), (.118, .125, -.060), (.080, .120, -.142), (0, .124, -.168), (0, .205, .072), (.052, .197, .060), (.070, .194, -.010), (.054, .190, -.085), (0, .194, -.108)], top(60), .006, True)
    piece('nape', 'lacquer', [(.134, .050, -.045), (.096, .050, -.150), (0, .050, -.180), (.118, -.095, -.055), (.084, -.118, -.128), (0, -.120, -.150)], top(61), .006, True); piece('inner', 'lacquer', [(.118, .06, .10), (.06, .06, .135), (.118, -.10, .02), (.07, -.15, .09), (.12, .06, -.08), (.08, -.12, -.10)], p_iron(62, '#1c1a20'), 0, True, dens=.5, ink=0)
    # brow: a heavy V that gives him his look
    piece('brow', 'lacquer', [(.002, .070, .176), (.002, .010, .196), (.030, .012, .190), (.104, .048, .152), (.148, .066, .060), (.148, .092, .056), (.098, .094, .150), (.002, .030, .150), (.098, .046, .118), (.136, .066, .040)], top(63), .005)
    k.add(hull('keystone', 'lacquer', H(both([(.020, .104, .168), (.014, .002, .206), (.024, .060, .190), (.018, .10, .15), (.012, .004, .17)])), .004, paint=p_bronze(64), dens=2.1), b)
    piece('eye', 'glow', [(.016, -.018, .164), (.018, .004, .163), (.104, .040, .122), (.112, .030, .112), (.108, .014, .114), (.060, -.008, .147), (.016, -.012, .13), (.10, .02, .09)], p_eye, 0, ink=0)
    piece('nose', 'lacquer', both([(.0, .012, .192), (.016, .006, .180), (.022, -.070, .172), (.0, -.074, .192), (.014, .0, .15), (.02, -.07, .14)]), top(65), .003)
    # cheeks: two planes meeting on a hard line from eye to jaw
    piece('cheek', 'lacquer', [(.014, -.022, .172), (.060, -.012, .158), (.112, .010, .122), (.144, .026, .046), (.146, -.050, .030), (.122, -.112, .050), (.070, -.116, .124), (.026, -.078, .168), (.10, .0, .07), (.11, -.10, .02), (.02, -.03, .13)], top(66), .005)
    piece('jaw', 'lacquer', [(.0, -.066, .190), (.036, -.070, .180), (.060, -.096, .146), (.056, -.160, .116), (.030, -.186, .120), (0, -.190, .134), (0, -.110, .186), (.05, -.10, .09), (.04, -.17, .08)], p_bronze(67, lambda t, c: (lambda x, y: over(over(c, rgb('#120c0c'), (1-step(.0034, .0046, np.abs(((y+.018*np.abs(x)/.03) % .022)-.011)))*(np.abs(x) < .034)*(y < -.098)*(y > -.160)), rgb('#ff8c2a'), (1-step(.0012, .0026, np.abs(((y+.018*np.abs(x)/.03) % .022)-.011)))*(np.abs(x) < .030)*(y < -.10)*(y > -.158)*.75))(t.P[:, 0]-HO[0], t.P[:, 1]-HO[1])), .005, True)
    piece('chops', 'lacquer', [(.066, -.110, .132), (.126, -.098, .046), (.124, -.140, .020), (.070, -.166, .098), (.05, -.11, .10), (.10, -.10, .0), (.06, -.16, .07)], p_bronze(68), .004)
    # a crest from brow to nape
    y = np.array([(.066, .194), (.118, .172), (.172, .128), (.212, .060), (.222, -.020), (.206, -.100), (.160, -.158), (.090, -.188)]); P = spline(np.stack([0*y[:, 0], y[:, 0], y[:, 1]], 1), 15)+HO; D = unit(np.gradient(P, axis=0)); N = np.cross(D, OUT_); N *= np.sign((N*(P-HO)).sum(1, keepdims=True)); k.add(sweep('crest', 'lacquer', P-N*.014, N, [(-.032, 0, 0), (-.026, .024, 1), (-.016, .034, 1), (.016, .034, 1), (.026, .024, 1), (.032, 0, 0)], scale=np.linspace(1.12, .78, 15), paint=p_bronze(69, lambda t, c: groove(c, (t.x['along'] % .25)-.125, .006)), dens=1.9), b)
    for g in (-1, 1):
        o = HO+V3(g*.136, .012, -.010); M = frame(V3(g, 0, 0), UP); k.add(turned('ear', 'lacquer', [(.056, -.02, 0), (.058, .010, 1), (.050, .022, 1), (.040, .022, 0), (.036, .034, 1), (.020, .036, 1), (.0005, .036, 0)], 20, M, o, paint=p_bronze(70+g, lambda t, c: slot(t, c, .040)), dens=1.8), b)
        k.add(hull('fin', 'lacquer', [o+V3(g*x, y, z) for x, y, z in ((.012, .020, .016), (.012, .020, -.040), (.030, .010, .012), (.030, .012, -.034), (.022, .150, -.082), (.030, .146, -.084), (.022, .128, -.050))], .003, paint=top(71), dens=1.6), b)

# ---- shoulders and arms ------------------------------------------------------------------------------------------
ARM = np.array([[0, 1, 0], [1, 0, 0], [0, 0, 1.]]); AY, AZ = 1.925, -.035
def digit(x, y, ch, h=.1, w=.022):
    """Distance to a stencilled 0 or 9 of height h about (0, 0)."""
    seg = {'0': [(-1, -1, -1, 1), (-1, 1, 1, 1), (1, 1, 1, -1), (1, -1, -1, -1)], '9': [(1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, 0), (-1, 0, 1, 0), (1, -1, -.9, -1)]}[ch]; d = np.full(x.shape, 9.)
    for a, b, c, e in seg: p0, p1 = V3(a*h*.27, b*h*.5), V3(c*h*.27, e*h*.5); v = p1-p0; t = np.clip(((x-p0[0])*v[0]+(y-p0[1])*v[1])/(v@v), 0, 1); d = np.minimum(d, np.maximum(np.abs(x-p0[0]-v[0]*t), np.abs(y-p0[1]-v[1]*t)))
    return d-w/2
def arms(k):
    J = k.rig.pos; sh = J('upperarm_l')
    for g in (1, -1):
        s = '_l' if g > 0 else '_r'; b = 'mid_upperarm'+s; D = Dome(sh+V3(.055, .010, .0), (.285, .285, .285), -.115, -.30, 2.25); fx = V3(g, 1, 1)
        def put(p, *w):
            if g < 0: p.V = p.V*fx; flip(p)
            return k.add(p, *(w or (b,)))
        def marks(t, c, g=g):
            th, ph = t.x['th'], t.x['ph']; c = groove(c, (ph-.52)*.28); c = groove(c, (np.abs(th)-.95)*.25*(ph < .52)+9*(ph >= .52)); x, y = -(th-.35)*.27, (ph-.13)*.28
            if g > 0:
                for ch, o in (('0', -.045), ('9', .045)): d = digit(x-o, y, ch, .115, .021); w = step(.42, .5, fbm(t.P, 45, 3, 7)+.06); c = over(c, rgb(CREAM), (1-step(-.001, .001, d))*w*.9*(np.abs(x-o) > .0035))
                m = step(.50, .62, fbm(t.P, 17, 4, 3)*.75+.42*step(.55, 1.15, ph)-.10*np.abs(th)); c = over(c, mix(rgb('#3f6b2c'), rgb('#8fae4a'), noise(t.P, 120, 2)[:, None]), m*.95)
            return c
        p = D.sheet('pauldron', 'lacquer', 40, 15, .985, paint=p_sea(80+g, marks), dens=1.25); p.X['up'] = np.clip((p.X['ph']+.3)/1.6, 0, 1); q = solid(p, .018, ('lacquer', p_iron(82))); [put(x) for x in q]
        P, N = D.arch(36); put(sweep('arch', 'lacquer', P, N, [(-.030, -.030, 0), (-.030, .022, 1), (-.020, .034, 1), (.022, .034, 1), (.032, .024, 1), (.032, -.030, 0)], paint=p_bronze(83+g), dens=1.2)); P, N = D.brim(40); put(sweep('brim', 'lacquer', P, N, [(-.034, -.024, 0), (-.046, .034, 1), (-.036, .048, 1), (-.020, .044, 1), (.010, .020, 1), (.030, .016, 1), (.034, .004, 1), (.034, -.024, 0)], paint=p_bronze(85+g), dens=1.2))
        for th in (-1.5, -.75, 0, .75, 1.5): q = D.at(th, -.08, .0); k.bolts([((q+unit(D.at(th, -.08, .01)-q)*.0)*fx, unit(D.at(th, -.08, .01)-q)*fx)], .015, 'metal', p_bronze(87), b)
        # vents that breathe fire: one on the crown, one forward
        for th, ph, r in ((.05, 1.02, .070), (-.95 if g > 0 else -.95, .80, .044)):
            q = D.at(th, ph, 0); n = unit(D.at(th, ph, .01)-q); put(turned('vent', 'lacquer', [(r*1.25, -.02, 0), (r*1.25, .016, 1), (r*1.05, .026, 1), (r, .052, 1), (r*.86, .060, 1), (r*.74, .056, 1), (r*.70, .02, 0)], 20, frame(n), q, paint=p_bronze(88), dens=1.3)); put(turned('ventglow', 'glow', [(r*.72, .026), (r*.4, .034), (.0005, .036)], 14, frame(n), q, paint=p_ember, ink=0))
        # a second leaf under it
        L = Form([(-.30, 0, 0, .150, .165, .165, 2.3), (-.16, 0, 0, .175, .19, .19, 2.3), (-.02, 0, 0, .17, .18, .18, 2.3)], o=sh+V3(.085, 0, 0)); a = np.linspace(-.5, pi+.5, 26); v = np.linspace(-.265, -.05, 5); put_ = outward(grid('leaf', 'lacquer', L.at(a[None], v[:, None], 0.), False, paint=p_sea(89), dens=.9, up=np.repeat(np.linspace(0, 1, 5), 26)), lambda c: (c-sh-V3(.085, 0, 0))*[1, 0, 1]); [put(x) for x in solid(put_, .016, ('lacquer', p_iron(90)))]; P = L.at(a, -.262, 0.); put(sweep('leafrim', 'lacquer', P, unit(L.at(a, -.262, .01)-P), bar(.030, .016, .004, .02), paint=p_bronze(91), dens=1.))
        if g > 0: moss(k, D, b)
    # the joint: an iron ball, and a great slotted boss before and behind
    k.twin(turned('socket', 'lacquer', [(.0005, -.12, 0), (.085, -.11, 1), (.118, -.06, 1), (.122, .06, 1), (.085, .11, 1), (.0005, .12, 0)], 20, frame(OUT_), sh, paint=p_iron(92), dens=.5), 'upperarm')
    for z in (1, -1): k.twin(turned('boss', 'lacquer', [(.080, -.04, 0), (.086, .012, 1), (.076, .026, 1), (.062, .026, 0), (.058, .036, 1), (.0005, .040, 0)], 26, frame(V3(.18, 0, z)), sh+V3(-.030, -.035, z*.205), paint=p_bronze(93, lambda t, c: slot(t, c, .060)), dens=1.3), ('spine_03', .5), ('clavicle', .5))
    U = lambda rows, **o: Form([(x, AY_+0, z, a, f, b_, q) for x, AY_, z, a, f, b_, q in rows], ARM, (0, AY, AZ), **o)
    A = U([(.50, 0, 0, .088, .088, .088, 2), (.80, 0, 0, .075, .075, .075, 2)]); k.twin(A.shell('humerus', 'lacquer', .50, .80, 14, 3, paint=p_iron(94), dens=.5), 'upperarm')
    A = U([(.615, 0, 0, .112, .118, .118, 3.4), (.70, 0, 0, .116, .122, .120, 3.4), (.785, 0, 0, .096, .104, .100, 3.4)]); k.twin(A.shell('sleeve', 'lacquer', .62, .782, 32, 4, .016, .006, paint=p_bronze(95, lambda t, c: groove(groove(c, t.x['y']-.655), t.x['y']-.752)), dens=.9), 'upperarm')
    for a in (pi/2, 0, pi): k.twin(panel('tag', 'lacquer', A.patch(a, .702, .115), chamfer([(-.048, -.040), (.048, -.040), (.048, .040), (-.048, .040)], .014), .016, .004, paint=p_sea(96), dens=.9), 'upperarm')
    # elbow: a pin through two cheeks
    e = J('lowerarm_l'); k.twin(turned('hinge', 'lacquer', [(.0005, -.105, 0), (.064, -.100, 1), (.070, -.06, 0), (.070, .06, 0), (.064, .100, 1), (.0005, .105, 0)], 20, frame(UP, OUT_), e, paint=p_iron(97), dens=.6), 'mid_lowerarm')
    for y in (1, -1): k.twin(turned('pin', 'lacquer', [(.060, -.02, 0), (.066, .014, 1), (.056, .028, 1), (.046, .028, 0), (.042, .038, 1), (.0005, .040, 0)], 22, frame(UP*y, OUT_), e+UP*y*.098, paint=p_bronze(98, lambda t, c: slot(t, c, .046)), dens=1.2), 'mid_lowerarm')
    k.twin(hull('cop', 'lacquer', [e+V3(x, y, z) for x, y, z in ((-.075, .060, -.060), (-.075, -.060, -.060), (.085, .070, -.070), (.085, -.070, -.070), (-.055, .046, -.120), (-.055, -.046, -.120), (.030, .05, -.150), (.030, -.05, -.150), (.10, .03, -.115), (.10, -.03, -.115))], .008, paint=p_sea(99), dens=1.), 'mid_lowerarm')
    # forearm: a bell of plate over iron, slotted to show the ram inside
    A = U([(.875, 0, 0, .078, .080, .080, 2.4), (.925, 0, 0, .118, .118, .122, 2.6), (1.00, 0, 0, .142, .136, .140, 2.7), (1.10, 0, 0, .140, .134, .134, 2.7), (1.195, 0, 0, .116, .114, .112, 2.5)]); k.twin(A.shell('fore', 'lacquer', .885, 1.165, 40, 8, .018, .006, paint=p_sea(100, lambda t, c: groove(groove(c, t.x['y']-.955), (np.abs(np.abs(t.x['a'])-.55)-.10)*.13*(t.x['y'] > .957)+9*(t.x['y'] <= .957))), dens=1.2), 'lowerarm')
    k.twin(A.shell('cuff', 'lacquer', 1.150, 1.222, 32, 3, .030, .007, .016, paint=p_bronze(101, lambda t, c: groove(c, t.x['y']-1.186)), dens=1.1), 'lowerarm'); k.twin(turned('wrist', 'lacquer', [(.05, -.03, 0), (.072, 0, 1), (.060, .012, 0), (.072, .024, 1), (.060, .036, 0), (.070, .048, 1), (.05, .06, 0)], 16, frame(OUT_), V3(1.195, AY, AZ+.004), paint=p_iron(102), dens=.5), 'lowerarm')
    S = A.patch(pi/2, 1.035, .14)
    for g, s in ((1, '_l'), (-1, '_r')):
        big = 1.18 if g > 0 else 1.; out = [(x*big*g, y*big) for x, y in ((-.085, -.115), (.085, -.115), (.105, .02), (.060, .115), (-.060, .115), (-.105, .02))]; S_ = (lambda x, y, o: S(x, y, o+.012)) if g > 0 else (lambda x, y, o: S(-x, y, o+.012)*[-1, 1, 1]); b = 'lowerarm'+s
        k.add(panel('shield', 'lacquer', S_, chamfer(out, .022), .030, .007, paint=p_sea(103+g, light=1.06), dens=1.3), b); k.add(frame_of('shieldrim', 'lacquer', lambda x, y, o: S_(x, y, o+.018), chamfer(out, .022), .018, .020, .004, paint=p_bronze(105+g), dens=1.1), b); q, n = nrm(S_, 0, .0); k.add(turned('disc', 'lacquer', [(.046, .02, 0), (.050, .046, 1), (.040, .056, 1), (.032, .056, 0), (.028, .064, 1), (.0005, .066, 0)], 20, frame(n), q, paint=p_bronze(107, lambda t, c: slot(t, c, .034)), dens=1.3), b)
        k.bolts([nrm(lambda x, y, o: S_(x, y, o+.030), x*big*g, y*big) for x, y in ((-.062, -.088), (.062, -.088), (.040, .085), (-.040, .085))], .011, 'lacquer', p_iron(1), b)
    hands(k)
def moss(k, D, b):
    """Where a wall stands long enough, things grow: three cushions of moss and two daisies on his left shoulder."""
    for i, (th, ph, r) in enumerate(((-.5, 1.25, .050), (1.5, 1.02, .060), (2.3, .98, .045), (.9, 1.30, .034))): q = D.at(th, ph, -.004); n = unit(D.at(th, ph, .01)-q); k.add(rock('moss', 'leather', q, frame(n), (r*2, r*1.5, r*.62), 5+i, 22, .0, .9, paint=lambda t: mix(rgb('#34591f'), rgb('#93b548'), np.clip(.5*noise(t.P, 90, 2)+.5*t.N[:, 1]*.9, 0, 1)[:, None]), crease=70., dens=.9, ink=.6), b)
    for th, ph, h, l in ((-.42, 1.22, .050, .2), (-.66, 1.18, .034, -.3)):
        q = D.at(th, ph, .01); n = unit(D.at(th, ph, .02)-q+V3(l*.004, .004, .003)); c = q+n*h; M = frame(unit(n+V3(.1, 0, .5))); V, F = [], []
        for i in range(9): a = i*2*pi/9; d = M@V3(math.cos(a), math.sin(a), .15); w = np.cross(M[:, 2], d)*.0068; j = len(V); V += [c+d*.004, c+d*.016+w, c+d*.027, c+d*.016-w]; F += [[j, j+1, j+2, j+3], [j+3, j+2, j+1, j]]
        k.add(Part('petal', 'leather', np.array(V), np.array(F), np.tile(np.array([[0, 0], [1, 0], [1, 1], [0, 1.]]), (len(F), 1, 1)), (.02, .02), paint=lambda t: np.broadcast_to(rgb('#f4f1e6'), t.P.shape), ink=.25), b); k.add(turned('pollen', 'leather', [(.0072, -.002), (.0066, .003), (.0005, .006)], 8, M, c, paint=lambda t: np.broadcast_to(rgb('#e8b53a'), t.P.shape), ink=.2), b); k.add(sweep('stem', 'leather', [q, mix(q, c, .5)+V3(.003, 0, 0), c], [0, .1, 1], [(-.002, -.002), (.002, -.002), (0, .0025)], paint=lambda t: np.broadcast_to(rgb('#4d7a2c'), t.P.shape), ink=.2), b)
def hands(k):
    r = k.rig; h = r.i('hand_l'); W, o = r.W[h], r.P[h]; loc = lambda x, y, z: o+W@V3(-x, y, -z)  # x back of the hand, y fingers, z away from the thumb
    k.twin(hull('palm', 'lacquer', [loc(x, y, z) for x, y, z in ((.034, .015, -.050), (.034, .015, .050), (.036, .158, -.085), (.036, .150, .122), (-.030, .020, -.050), (-.030, .020, .050), (-.030, .150, -.080), (-.026, .145, .115))], .009, paint=p_iron(110), dens=.7), 'hand')
    S = flat(loc(.034, .09, .016), np.stack([-W[:, 2], W[:, 1], -W[:, 0]], 1)); k.twin(panel('backhand', 'lacquer', S, chamfer([(-.082, .058), (.082, .058), (.060, -.064), (-.056, -.064)], .016), .026, .006, .014, .005, paint=p_sea(111, light=1.05), dens=1.2), 'hand')
    for n in ('index', 'middle', 'ring', 'pinky'):
        for i in range(3):
            q = r.i(f'{n}_0{i+1}_l'); p = r.P[q]; l = (.072, .056, .050)[i]; w = (.046, .043, .038)[i]; R = r.W[q]*[-1, 1, -1]; c = p+R[:, 1]*l*.5
            if i == 0: k.twin(turned('knuckle', 'lacquer', [(.0005, -.024, 0), (.026, -.021, 1), (.026, .021, 1), (.0005, .024, 0)], 10, frame(R[:, 2], R[:, 0]), p, paint=p_bronze(112), dens=.8), f'{n}_01')
            k.twin(hull('finger', 'lacquer', [p+R@V3(x, y, z*w/2) for z in (-1, 1) for x, y in ((.024-.002*i, .006), (.027-.002*i, l*.5), (.020-.003*i, l*.96), (-.020, l*.94), (-.022, .010))], .005, paint=(p_bronze(113+i) if i != 1 else p_bronze(113, None, '#6d4c33')), dens=.9, ink=.8), f'{n}_0{i+1}')
    for i in range(3): q = r.i(f'thumb_0{i+1}_l'); p = r.P[q]; l = (.066, .060, .056)[i]; R = r.W[q]*[-1, 1, -1]; k.twin(hull('thumb', 'lacquer', [p+R@V3(x, y, z*(.027-.003*i)) for z in (-1, 1) for x, y in ((.026, .0), (.026, l*.6), (.018, l*.98), (-.020, l*.95), (-.022, .006))], .005, paint=p_bronze(116+i), dens=.9, ink=.8), f'thumb_0{i+1}')

# ---- hips and legs -----------------------------------------------------------------------------------------------
def hips(k):
    F = Form([(1.02, 0, -.03, .130, .145, .130, 2.4), (1.10, 0, -.03, .205, .175, .165, 2.5), (1.18, 0, -.03, .245, .205, .195, 2.6), (1.26, 0, -.03, .250, .205, .200, 2.6)]); b = 'pelvis'; k.add(F.shell('basin', 'lacquer', 1.03, 1.25, 32, 6, .02, .006, paint=p_iron(120), dens=.7), b)
    k.add(F.shell('belt', 'lacquer', 1.185, 1.262, 40, 3, .03, .007, .022, paint=p_bronze(121, lambda t, c: groove(groove(c, t.x['y']-1.203), t.x['y']-1.244)), dens=1.2), b); k.bolts([(F.at(a, 1.223, .020), unit(F.at(a, 1.223, .03)-F.at(a, 1.223, .02))) for a in np.r_[np.linspace(.62, 2.7, 6), -np.linspace(.62, 2.7, 6)]], .013, 'lacquer', p_iron(1), b)
    S = lambda x, y, o: F.at(np.asarray(x)/.21, 1.16+np.asarray(y)*1., o+.035+.03*step(0, -.2, np.asarray(y)))+V3(0, 0, 0)
    z = lambda x, y, o: V3(0, 1.13, .175)+np.stack(np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), np.asarray(o, float)-np.abs(np.asarray(x))*.35+.05*np.clip(np.asarray(y)+.05, -.2, .1)), -1); cod = chamfer([(-.135, .085), (.135, .085), (.105, -.045), (.045, -.145), (-.045, -.145), (-.105, -.045)], .02); k.add(panel('cod', 'lacquer', z, cod, .050, .008, seg=.045, fill=3, paint=p_sea(122), dens=1.3), b); k.add(frame_of('codrim', 'lacquer', lambda x, y, o: z(x, y, o+.040), cod, .018, .018, .004, paint=p_bronze(123), dens=1.1), b); k.add(panel('buckle', 'lacquer', z, chamfer([(-.060, .125), (.060, .125), (.072, .05), (.0, -.03), (-.072, .05)], .012), .075, .007, .014, .006, paint=p_bronze(124), dens=1.4), b)
    rump = lambda x, y, o: V3(0, 1.12, -.215)+np.stack(np.broadcast_arrays(-np.asarray(x, float), np.asarray(y, float), -(np.asarray(o, float)-np.abs(np.asarray(x))*.30)), -1); k.add(panel('rump', 'lacquer', rump, chamfer([(-.120, .085), (.120, .085), (.100, -.075), (.040, -.150), (-.040, -.150), (-.100, -.075)], .02), .034, .008, .018, .005, seg=.045, paint=p_sea(125), dens=1.1), b)
    k.twin(turned('hip', 'lacquer', [(.0005, -.13, 0), (.10, -.11, 1), (.142, -.04, 1), (.142, .05, 1), (.10, .10, 1), (.0005, .11, 0)], 22, frame(OUT_), k.rig.pos('thigh_l'), paint=p_iron(126), dens=.5), 'thigh')
    # hinged plates over the thighs: each swings on its own pin
    rows = []; T = []
    for a, w, h in ((.72, .125, .150), (1.50, .145, .165), (2.34, .130, .150)):
        for g in (1, -1):
            n = V3(g*math.sin(a), 0, math.cos(a)); q = F.at(g*a, 1.205, .040); tilt = unit(n+V3(0, .34, 0)); M = np.stack([np.cross(UP, n), unit(np.cross(n, np.cross(UP, n))-n*(-.0)+n*-.0), n], 1); dn = unit(V3(0, -1, 0)+n*.30); M = np.stack([unit(np.cross(-dn, np.cross(np.cross(UP, n), -dn)))*0+np.cross(UP, n), -dn, unit(np.cross(np.cross(UP, n), -dn))], 1); i = len(T); T.append((q, M, w, h, g)); rows.append([q, q+dn*h])
    chains(k.rig, 'plate', rows, b)
    for i, (q, M, w, h, g) in enumerate(T): S = (lambda x, y, o, q=q, M=M, w=w: q+np.stack(np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), np.asarray(o, float)-(np.asarray(x)/w)**2*.07), -1)@M.T); pts = chamfer([(-w*.46, .030), (w*.46, .030), (w*.52, -h*.62), (w*.26, -h), (-w*.26, -h), (-w*.52, -h*.62)], .014); bn = f'sp_plate_{i}_0'; k.add(panel('tasset', 'lacquer', S, pts, .020, .006, paint=p_sea(127+i), dens=1.), bn); k.add(frame_of('tassrim', 'lacquer', lambda x, y, o, S=S: S(x, y, o+.012), pts, .016, .016, .004, paint=p_bronze(133), dens=.9), bn); k.add(panel('tassin', 'lacquer', lambda x, y, o, S=S: S(x, y, -o+.004), pts, .012, .003, paint=p_iron(134), dens=.35, ink=0), bn); k.bolts([nrm(lambda x, y, o, S=S: S(x, y, o+.020), 0., 0.)], .016, 'metal', p_bronze(135), bn)
def legs(k):
    J = k.rig.pos; th, kn, an = J('thigh_l'), J('calf_l'), J('foot_l'); X = lambda y: np.interp(y, [an[1], kn[1], th[1]], [an[0], kn[0], th[0]]); L = lambda rows, **o: Form([(y, X(y)+dx, z, a, f, b, q) for y, dx, z, a, f, b, q in rows], **o)
    k.twin(L([(.70, 0, 0, .075, .08, .08, 2), (1.10, 0, 0, .09, .09, .09, 2)]).shell('femur', 'lacquer', .70, 1.09, 14, 3, paint=p_iron(140), dens=.4), 'thigh')
    F = L([(.755, .005, .012, .118, .124, .118, 2.6), (.84, .018, .012, .158, .160, .152, 2.9), (.97, .030, .010, .182, .182, .174, 2.9), (1.08, .026, .006, .168, .170, .166, 2.7), (1.13, .01, .0, .135, .14, .14, 2.5)])
    k.twin(F.shell('thigh', 'lacquer', .775, 1.115, 44, 9, .018, .006, paint=p_sea(141, lambda t, c: groove(groove(c, t.x['y']-.865+.03*np.cos(t.x['a'])), (np.abs(t.x['a']-.15)-.95)*.15*(t.x['y'] > .84)+9*(t.x['y'] <= .84))), dens=1.15), 'thigh'); k.twin(F.shell('thighrim', 'lacquer', .762, .808, 36, 2, .026, .006, .014, paint=p_bronze(142), dens=1.), 'thigh')
    S = F.patch(.15, .955, .16); k.twin(panel('cuisse', 'lacquer', S, chamfer([(-.095, .105), (.095, .105), (.110, -.03), (.055, -.105), (-.055, -.105), (-.110, -.03)], .022), .022, .006, .018, .005, paint=p_sea(143, light=1.06), dens=1.2), 'thigh')
    q = F.at(1.50, .985, 0.); k.twin(turned('hipdisc', 'lacquer', [(.066, -.03, 0), (.074, .022, 1), (.062, .036, 1), (.050, .036, 0), (.046, .046, 1), (.0005, .048, 0)], 24, frame(unit(F.at(1.50, .985, .01)-q)), q, paint=p_bronze(144, lambda t, c: slot(t, c, .048)), dens=1.2), 'thigh')
    # knee
    k.twin(turned('kneepin', 'lacquer', [(.0005, -.125, 0), (.066, -.12, 1), (.074, -.07, 0), (.074, .07, 0), (.066, .12, 1), (.0005, .125, 0)], 20, frame(OUT_), kn, paint=p_iron(145), dens=.5), 'mid_calf')
    for s in (1, -1): k.twin(turned('kneedisc', 'lacquer', [(.060, -.02, 0), (.066, .012, 1), (.054, .024, 1), (.046, .024, 0), (.042, .034, 1), (.0005, .036, 0)], 20, frame(OUT_*s), kn+OUT_*s*.118, paint=p_bronze(146, lambda t, c: slot(t, c, .046)), dens=1.1), 'mid_calf')
    G = Form([(.55, kn[0], .0, .115, .145, .10, 2.3), (.675, kn[0], .0, .125, .185, .10, 2.3), (.80, kn[0], .0, .11, .150, .10, 2.3)]); S = G.patch(0, .68, .15); cap = chamfer([(-.090, .085), (-.045, .125), (.045, .125), (.090, .085), (.100, -.045), (.050, -.125), (-.050, -.125), (-.100, -.045)], .010); k.twin(panel('kneecap', 'lacquer', S, cap, .026, .007, .020, .006, fill=3, paint=p_bronze(147, lambda t, c: groove(c, np.abs(t.x['lx'])*9+np.abs(t.x['ly']-.0) if 0 else t.x['ly']-.02+np.abs(t.x['lx'])*.5)), dens=1.3), 'mid_calf'); k.bolts([nrm(lambda x, y, o: S(x, y, o+.020), x, y) for x, y in ((-.058, .055), (.058, .055), (-.048, -.07), (.048, -.07))], .013, 'lacquer', p_iron(1), 'mid_calf', twin=True)
    # greave: full calf, hollow shin line, flared over the foot
    k.twin(L([(.15, 0, -.03, .07, .07, .07, 2), (.64, 0, 0, .075, .08, .08, 2)]).shell('tibia', 'lacquer', .15, .635, 14, 3, paint=p_iron(148), dens=.4), 'calf')
    F = L([(.165, 0, -.030, .152, .164, .148, 2.8), (.23, 0, -.024, .134, .142, .134, 2.7), (.34, .004, -.014, .150, .150, .164, 2.7), (.47, .008, -.006, .164, .158, .184, 2.7), (.57, .002, .0, .130, .130, .134, 2.6), (.615, 0, .0, .104, .108, .104, 2.5)])
    k.twin(F.shell('greave', 'lacquer', .178, .595, 44, 10, .018, .006, paint=p_sea(149, lambda t, c: groove(groove(c, t.x['y']-.515-.02*np.cos(t.x['a'])), (np.abs(t.x['a'])-1.25)*.13*(t.x['y'] < .50)*(t.x['y'] > .25)+9*((t.x['y'] >= .50)|(t.x['y'] <= .25)))), dens=1.15), 'calf'); k.twin(F.shell('greaverim', 'lacquer', .168, .214, 36, 2, .028, .006, .014, paint=p_bronze(150), dens=1.), 'calf')
    S = F.patch(0, .375, .13); k.twin(panel('shin', 'lacquer', S, chamfer([(-.062, .150), (.062, .150), (.088, .06), (.050, -.140), (-.050, -.140), (-.088, .06)], .018), .024, .007, .016, .005, paint=p_sea(151, light=1.07), dens=1.25), 'calf')
    piston(k, V3(kn[0], .745, -.118), V3(kn[0]+.006, .500, -.165), .022, 'thigh', 'calf', twin=True)
    # foot
    b = 'foot'; f = lambda P: [V3(an[0]+x*1.14, y*1.12, z*1.04) for x, y, z in P]; k.twin(turned('ankle', 'lacquer', [(.0005, -.115, 0), (.050, -.11, 1), (.058, -.06, 0), (.058, .06, 0), (.050, .11, 1), (.0005, .115, 0)], 18, frame(OUT_), an+V3(0, .005, 0), paint=p_iron(152), dens=.5), b)
    for s in (1, -1): k.twin(turned('ankdisc', 'lacquer', [(.042, -.02, 0), (.047, .010, 1), (.038, .020, 1), (.0005, .024, 0)], 16, frame(OUT_*s), an+V3(s*.124, .005, 0), paint=p_bronze(153, lambda t, c: slot(t, c, .036)), dens=1.1), b)
    k.twin(hull('sole', 'lacquer', f([(s*x, y, z) for s in (-1, 1) for x, y, z in ((.085, 0, -.185), (.118, 0, -.10), (.122, 0, .155), (.085, .035, -.185), (.118, .04, -.10), (.122, .04, .155))]), .008, paint=p_iron(154), dens=.6), b)
    k.twin(hull('heel', 'lacquer', f([(s*x, y, z) for s in (-1, 1) for x, y, z in ((.072, .030, -.200), (.112, .030, -.110), (.112, .030, -.02), (.058, .105, -.175), (.090, .120, -.110), (.090, .085, -.01))]), .010, paint=p_bronze(155), dens=1.), b)
    k.twin(hull('instep', 'lacquer', f([(s*x, y, z) for s in (-1, 1) for x, y, z in ((.118, .036, -.045), (.118, .036, .150), (.080, .165, .000), (.050, .178, .010), (.082, .095, .150), (.050, .108, .155), (.08, .13, -.04))]), .010, paint=p_sea(156), dens=1.2), b)
    for s in (1, -1): k.twin(hull('toe', 'lacquer', f([(s*x, y, z) for x, y, z in ((.006, .0, .155), (.126, .0, .150), (.120, .0, .260), (.090, .0, .310), (.008, .0, .325), (.006, .098, .158), (.088, .090, .152), (.122, .050, .152), (.076, .064, .272), (.010, .070, .290), (.112, .040, .250), (.084, .030, .312), (.010, .032, .328))]), .010, paint=p_bronze(157, lambda t, c: groove(c, t.P[:, 2]-.268+(t.P[:, 1]-.05)*.4)), dens=1.2), 'ball')

# ---- the maul ----------------------------------------------------------------------------------------------------
def maul(k):
    """Trident, maul and harpoon gun in one: a caged lightning coil between a bronze breech and three steel tines. Local z runs to the points."""
    i = k.rig.i('wp_maul'); W, o = k.rig.W[i], k.rig.P[i]; b = 'wp_maul'; M = W; at = lambda z: o+W[:, 2]*z; tr = lambda n, mat, prof, s=24, **q: k.add(turned(n, mat, prof, s, M, o, **q), b); D = lambda x, y, z: o+W@V3(x, y, z)
    p = sweep('haft', 'leather', [at(z) for z in np.linspace(-.66, .46, 30)], W[:, 0], [(.027*math.cos(a), .027*math.sin(a)) for a in np.arange(10)*2*pi/10], paint=p_wrap, crease=60., dens=.9); k.add(p, b)
    tr('butt', 'lacquer', [(.0005, -.80, 0), (.022, -.79, 1), (.044, -.765, 1), (.050, -.72, 1), (.044, -.69, 1), (.034, -.685, 0), (.034, -.655, 1), (.026, -.65, 0)], 18, paint=p_bronze(160), dens=1.1)
    tr('breech', 'lacquer', [(.028, .42, 0), (.046, .43, 1), (.050, .47, 1), (.044, .48, 0), (.072, .50, 1), (.084, .525, 1), (.084, .60, 0), (.094, .61, 1), (.094, .66, 1), (.084, .67, 1), (.060, .675, 0)], 28, paint=p_bronze(161, lambda t, c: over(c, rgb('#17100f'), line((np.arctan2(t.x['ly'], t.x['lx'])/(2*pi)*10) % 1-.5, .06)*(t.x['lz'] > .53)*(t.x['lz'] < .595)*.85)), dens=1.3)
    for s in (1, -1): k.add(hull('hammer', 'lacquer', [D(s*x, y, z) for y in (-1, 1) for x, y_, z in ((.07, .050, .49), (.07, .050, .64), (.155, .062, .475), (.155, .062, .655), (.175, .050, .49), (.175, .050, .64)) for y in (y*y_,)], .007, paint=p_bronze(162+s), dens=1.2), b); k.add(panel('face', 'lacquer', flat(D(s*.174, 0, .565), np.stack([W[:, 1]*s, W[:, 2], W[:, 0]*s], 1)), chamfer([(-.046, -.070), (.046, -.070), (.046, .070), (-.046, .070)], .012), .012, .004, .010, .004, paint=p_iron(164), dens=1.2), b)
    tr('coil', 'glowl', [(.050, .665), (.066, .68), (.066, .94), (.050, .955)], 20, paint=p_coil, ink=0, dens=1.3)
    for z in (.715, .775, .835, .895): tr('turn', 'lacquer', [(.060, z-.010, 0), (.077, z-.008, 1), (.081, z, 1), (.077, z+.008, 1), (.060, z+.010, 0)], 22, paint=p_bronze(165), dens=.9)
    for a in np.arange(4)*pi/2+pi/4: d = W@V3(math.cos(a), math.sin(a), 0); P = spline([at(.63)+d*.085, at(.68)+d*.116, at(.81)+d*.126, at(.94)+d*.112, at(.985)+d*.070], 14); k.add(sweep('cage', 'lacquer', P, d, bar(.022, .016, .004, .004), paint=p_bronze(166), dens=.9), b)
    tr('collar', 'lacquer', [(.050, .935, 0), (.078, .945, 1), (.086, .965, 1), (.086, 1.02, 0), (.074, 1.04, 1), (.062, 1.10, 1), (.050, 1.11, 1), (.040, 1.10, 0)], 26, paint=p_bronze(167), dens=1.3)
    k.add(crystal('spike', 'glowl', at(1.09), W[:, 2], .30, .042, 6, 3, .62, .9, .0, paint=lambda t: mix(rgb('#2b8cf0'), rgb('#f2fdff'), step(.15, .9, t.x['tip'])[:, None]), ink=0, dens=1.2), b)
    # tines: two hooked blades spread along the hand's reach
    S = flat(o, np.stack([W[:, 1], W[:, 2], W[:, 0]], 1))
    for s in (1, -1):
        out = [(.050, 1.00), (.155, .985), (.215, 1.06), (.300, 1.035), (.268, 1.13), (.262, 1.30), (.205, 1.47), (.118, 1.62), (.140, 1.46), (.148, 1.30), (.118, 1.19), (.062, 1.13)]; k.add(prism('tine', 'metal', [(s*x, y) for x, y in out], S, -.013, .013, .008, paint=lambda t: steel(t, 5), dens=1., crease=24.), b)
        k.add(prism('root', 'lacquer', [(s*x, y) for x, y in ((.040, .965), (.150, .960), (.190, 1.06), (.172, 1.16), (.100, 1.155), (.044, 1.10))], S, -.027, .027, .006, paint=p_bronze(168+s), dens=1.2), b)
        for z in (1, -1): q = S(np.array([s*.118]), np.array([1.055]), z*.024)[0]; k.add(turned('rivet', 'lacquer', [(.036, -.006, 0), (.036, .008, 1), (.026, .016, 1), (.0005, .018, 0)], 16, frame(W[:, 0]*z), q, paint=p_iron(170), dens=1.2), b)
        P = [D(0, s*.06, .47), D(.03*s, s*.150, .49), D(.03*s, s*.168, .58), D(0, s*.150, .66), D(0, s*.095, .69)]; k.add(hose('lead', 'glowl' if 0 else 'leather', P, .013, 18, 7, 8, paint=p_rubber, dens=.5, ink=.6), b)

def build():
    k = Kit(); torso(k); back(k); head(k); arms(k); hips(k); legs(k); maul(k)
    for p in k.P: p.W = pad(p.W, k.rig)
    return k.P, k.rig
if __name__ == '__main__':
    import time; T0 = time.time(); look.clear(); P, r = build(); print('built', round(time.time()-T0, 1), 's', len(P), 'parts', sum(len(p.tris()) for p in P), 'triangles', len(r.names), 'bones', flush=True); from collections import Counter; c = Counter()
    for p in P: c[p.name] += len(p.tris())
    print(c.most_common(16)); pt.occlusion(P, 10 if Q else 40, .20); print('open', round(time.time()-T0, 1), flush=True); img = pt.sheet(P, 1280 if Q else 2560, 1 if Q else 2, 4); out = os.environ.get('OUT', '.'); tex = pt.save(img, f'{out}/bastion_base.webp', 92); png = pt.save(img, f'{out}/bastion_base.png'); print('painted', round(time.time()-T0, 1)); glb.figure(f'{out}/bastion_raw.glb', 'bastion', P, r, tex)
    for a in sys.argv[2:]:
        for i, p in enumerate(P): look.to_obj(f'{p.name}{i}', p.V, p.F, p.uv*[1, -1]+[0, 1], png)
        look.shoot(f'{out}/bastion_{a}.png', {'body': [(0, .08, 6.4, (0, 1.25, 0), 24), (35, .1, 6.4, (0, 1.25, 0), 24), (180, .15, 6.4, (0, 1.25, 0), 24)], 'face': [(0, 0, 1.6, (0, 2.2, .04), 22), (35, 0, 1.6, (0, 2.2, .04), 22)], 'maul': [(90, .1, 4, (-1.3, 1.9, .4), 30)]}[a], (560, 560), 8)
    print('done', round(time.time()-T0, 1))

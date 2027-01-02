"""Clips for bodies of loose slabs: poses by a few handles (hips, back, where hands and feet stand), limbs that part when they reach too far, and the fall into a heap. Every clip is {bone: turns}, {bone: places} at 30 frames a second."""
import math
import numpy as np
FPS = 30; V3 = lambda *a: np.array(a, float)
CH = [('p', 3), ('pr', 3), ('w', 3), ('c', 3), ('h', 3), ('jaw', 1), ('hl', 3), ('hr', 3), ('hlr', 3), ('hrr', 3), ('fix', 1), ('fixl', 1), ('el', 1), ('er', 1), ('fl', 3), ('fr', 3), ('flr', 3), ('frr', 3), ('gl', 1), ('gr', 1), ('open', 1), ('apart', 1), ('padl', 1), ('padr', 1)]
AT = {}; NC = 0
for n_, k_ in CH: AT[n_] = slice(NC, NC+k_); NC += k_
def rot(x=0, y=0, z=0):
    """Degrees: x nods forward, y turns to the left, z leans to the figure's right."""
    a, b, c = np.radians([x, y, z]); X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]]); Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]]); return Y@X@Z
def m2q(M):
    t = np.trace(M)
    if t > 0: s = math.sqrt(t+1)*2; return V3((M[2, 1]-M[1, 2])/s, (M[0, 2]-M[2, 0])/s, (M[1, 0]-M[0, 1])/s, s/4)
    i = int(np.argmax(np.diag(M))); j, k = (i+1) % 3, (i+2) % 3; s = math.sqrt(max(1+M[i, i]-M[j, j]-M[k, k], 1e-12))*2; q = np.zeros(4); q[i] = s/4; q[j] = (M[j, i]+M[i, j])/s; q[k] = (M[k, i]+M[i, k])/s; q[3] = (M[k, j]-M[j, k])/s; return q
def q2m(q): x, y, z, w = q/np.linalg.norm(q); return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def slerp(a, b, t):
    d = float(a@b); b = -b if d < 0 else b; d = min(abs(d), 1); th = math.acos(d); q = a*(1-t)+b*t if th < 1e-3 else (math.sin((1-t)*th)*a+math.sin(t*th)*b)/math.sin(th); return q/np.linalg.norm(q)
mixr = lambda A, B, t: A if t <= 0 else B if t >= 1 else q2m(slerp(m2q(A), m2q(B), t))
unit = lambda v: v/max(np.linalg.norm(v), 1e-9)
ease = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def frame(d, hint): d = unit(d); h = unit(hint-d*(hint@d)); return np.stack([d, h, np.cross(d, h)], 1)
def curve(T, Y, hit, x):
    """Eases through its keys, never past them; into a `hit` key it arrives at full speed and stops dead."""
    T, Y = np.asarray(T, float), np.asarray(Y, float); n = len(T)
    if n == 1: return np.full(len(x), Y[0])
    h = np.diff(T); d = np.diff(Y)/h; m = np.zeros(n)
    for i in range(1, n-1): m[i] = 0 if d[i-1]*d[i] <= 0 else 3*(h[i-1]+h[i])/((2*h[i]+h[i-1])/d[i-1]+(h[i]+2*h[i-1])/d[i])
    i = np.clip(np.searchsorted(T, x, 'right')-1, 0, n-2); t = np.clip((x-T[i])/h[i], 0, 1); m0 = np.where(hit[i], 0, m[i]); m1 = np.where(hit[i+1], d[i]*2.6, m[i+1]); return Y[i]*(1+2*t)*(1-t)**2+h[i]*m0*t*(1-t)**2+Y[i+1]*t*t*(3-2*t)+h[i]*m1*t*t*(t-1)
class Body:
    """J: joints {name: (parent, place)}; base: the stance every clip starts from and goes back to; lag: seconds a slab trails what carries it."""
    def __init__(s, J, base, lag): s.J, s.base, s.lag = J, s.vec(base), lag; s.X = {k: V3(*v[1]) for k, v in J.items()}
    def vec(s, d, v=None):
        v = np.zeros(NC) if v is None else v.copy()
        for k, x in d.items(): v[AT[k]] = x
        return v
    def keys(s, dur, K, base=None, loop=False, end=None, also=None):
        """K: [(second, {handle: value}[, 'hit'])]. A handle left out of a key passes it by. Gives a function second -> handles."""
        b0 = s.base if base is None else base; n = int(round(dur*FPS*2))+1; x = np.arange(n)/FPS/2; out = np.zeros((n, NC))
        for name, sl in AT.items():
            L = [k for k in K if name in k[1]]; T = [k[0] for k in L]; H = [len(k) > 2 for k in L]
            for j in range(sl.stop-sl.start):
                c = sl.start+j; Y = [float(np.atleast_1d(k[1][name])[j]) for k in L]; t, y, h = list(T), list(Y), list(H)
                if not t or t[0] > 0: t, y, h = [0.]+t, [b0[c]]+y, [False]+h
                if t[-1] < dur: t, y, h = t+[dur], y+[(b0 if end is None else end)[c]], h+[False]
                out[:, c] = curve(t, y, np.array(h), x)
        if also: out += np.array([also(q) for q in x])
        def f(t): q = (t % dur if loop else min(max(t, 0), dur))*FPS*2; i = min(int(q), n-2); return out[i]*(1-q+i)+out[i+1]*(q-i)
        return f
    def pose(s, f, t):
        """World turns and places of every slab at second t."""
        v = f(t); J, X0 = s.J, s.X; g = lambda k, q=None: (v if q is None else q)[AT[k]]; W, X = {}, {}; I = np.eye(3); W['root'], X['root'] = I, V3(0, 0, 0)
        def hang(b, R, q=None, move=None): p = J[b][0]; W[b] = W[p]@R; X[b] = X[p]+W[p]@(X0[b]-X0[p]+(0 if move is None else move))
        late = lambda b: f(t-s.lag.get(b, 0)) if s.lag.get(b) else v
        hang('pelvis', rot(*g('pr')), move=g('p')); hang('waist', rot(*g('w', late('waist')))); hang('chest', rot(*g('c', late('chest')))); q = late('head'); hang('head', rot(*(g('h', q)+.3*(g('c', q)-g('c'))))); hang('jaw', rot(g('jaw', q)[0]), move=V3(0, -.0016*g('jaw', q)[0]*X0['head'][1], 0)); hang('heart', I)
        for b in ('crown', 'horn'):
            if b in J: q = late(b); hang(b, rot(*((g('c', q)-g('c'))*.5)))
        ap, op = g('apart')[0], g('open')[0]
        for d, k in (('l', 1), ('r', -1)):
            if f'rib_{d}' in J: hang(f'rib_{d}', rot(0, k*op*14, k*op*4), move=V3(k*op*.05, 0, op*.03)*X0['chest'][1])
            q = late('pad_'+d); dq = g('c', q)-g('c'); hang('pad_'+d, rot(dq[0]*.8, dq[1]*.5, dq[2]*.8+k*g('pad'+d)[0]), move=V3(k*.2, 1, 0)*(g('pad'+d)[0]*.0022*X0['chest'][1]+ap*.2))
            U, F, H = 'upper_'+d, 'fore_'+d, 'hand_'+d; sh = X['chest']+W['chest']@(X0[U]-X0['chest']+V3(k*ap*.15, ap*.1, 0)); off = g('h'+d); fx = g('fix' if d == 'r' else 'fixl')[0]; free = X['chest']+W['chest']@(X0[H]-X0['chest']+off); to = free*(1-fx)+(X0[H]+off)*fx
            out = g('e'+d)[0]; hint = V3(k*(.35+out), -.1*out, -1); l1, l2 = np.linalg.norm(X0[F]-X0[U]), np.linalg.norm(X0[H]-X0[F]); W[U], X[U], W[F], X[F], X[H] = s.limb(sh, to, l1*(1+ap*.2), l2*(1+ap*.2), W['chest']@hint, X0[F]-X0[U], X0[H]-X0[F], V3(k*.35, 0, -1))
            r = rot(*g('h'+d+'r')); W[H] = mixr(W[F]@r, r, fx)
            c = g('g'+d)[0]; b = 'grip_'+d; W[b] = W[H]@rot(c*34); X[b] = X[H]+W[H]@(X0[b]-X0[H]+V3(0, 0, -.04*c*X0[H][1]))
            b = 'thumb_'+d
            if b in J: W[b] = W[H]@rot(-c*8, 0, -k*c*26); X[b] = X[H]+W[H]@(X0[b]-X0[H])
            T, S, A = 'thigh_'+d, 'shin_'+d, 'foot_'+d; hp = X['pelvis']+W['pelvis']@(X0[T]-X0['pelvis']); r = g('f'+d+'r'); W[A] = rot(*r); to = X0[A]+g('f'+d)+V3(0, abs(math.sin(math.radians(r[0])))*X0[A][1]*(1.3 if r[0] > 0 else .9), 0)
            W[T], X[T], W[S], X[S], X[A] = s.limb(hp, to, np.linalg.norm(X0[S]-X0[T]), np.linalg.norm(X0[A]-X0[S]), V3(k*.22, 0, 1)+.3*(W['pelvis']@V3(0, 0, 1)), X0[S]-X0[T], X0[A]-X0[S], V3(k*.22, 0, 1))
        for b in J:
            if b not in W: W[b], X[b] = I, X0[b]
        return W, X
    def limb(s, a, to, l1, l2, hint, r1, r2, h0):
        d = to-a; L = np.linalg.norm(d); d = unit(d); k = max(1, L/(l1+l2)*1.004); l1 *= k; l2 *= k; L = max(L, abs(l1-l2)+.02); c = np.clip((l1*l1+L*L-l2*l2)/(2*l1*L), -1, 1); n = unit(hint-d*(hint@d)); m = a+d*l1*c+n*l1*math.sqrt(1-c*c); return frame(m-a, n)@frame(r1, h0).T, a, frame(to-m, n)@frame(r2, h0).T, m, to
    def local(s, frames):
        """World poses to what the file wants: each slab against its parent."""
        Q, P = {}, {}
        for b, (p, _) in s.J.items():
            if b == 'root' or b.startswith('orbit'): continue
            q, x, last = [], [], None
            for W, X in frames: k = m2q(W[p].T@W[b]); k = -k if last is not None and k@last < 0 else k; last = k; q.append(k); x.append(W[p].T@(X[b]-X[p]))
            Q[b], P[b] = np.array(q), np.array(x)
        return FPS, Q, P
    def clip(s, dur, K, **k): f = s.keys(dur, K, **k); return s.local([s.pose(f, i/FPS) for i in range(int(round(dur*FPS))+1)])
    def free(s, fn, dur, loop=True):
        """A clip straight from a function second -> {handle: value} on the stance."""
        f = lambda t: s.vec(fn(t % dur if loop else t), s.base); return s.local([s.pose(f, i/FPS) for i in range(int(round(dur*FPS))+1)])
    def gait(s, dur, stride, stance, lift, bob, sway, lean, arm, yaw=9, roll=5, knuckle=0., wide=0., hop=0.):
        """One turn of a walk: `stride` metres of ground, `stance` the share of it a foot is down, left foot first. knuckle: the right fist walks too."""
        S = stride*stance; b = s.base; B = lambda k: b[AT[k]]
        def leg(u):
            u %= 1
            if u < stance: return V3(0, 0, S*(.5-u/stance)), V3(-16*ease(.09, 0, u)+22*ease(stance-.14, stance, u)**2, 0, 0)
            q = (u-stance)/(1-stance); return V3(0, lift*math.sin(math.pi*min(1, q*1.06))**1.0*(1-.25*q), S*(-.5+ease(0, 1, q*.97+.03*q*q))), V3(22*(1-q)**2*1.0+10*math.sin(math.pi*q)-16*q**3, 0, 0)
        def f(t):
            u = t/dur; a = 2*math.pi*u; l, lr = leg(u); r, rr = leg(u+.5); hit = sum(math.exp(-((u-c) % .5)*16) for c in (.03,)); c2 = math.cos(2*a-.9); x = math.sin(a+.5); side = V3(wide, 0, 0)
            o = {'p': B('p')+V3(x*sway, -bob*c2*.5-bob*.45*hit+hop*max(0, math.sin(2*a-1.7)), 0), 'pr': B('pr')+V3(lean*.35+2*c2, -yaw*math.cos(a), -roll*.6*x), 'w': B('w')+V3(lean*.25, yaw*.6*math.cos(a), roll*.5*x), 'c': B('c')+V3(lean*.4+3.5*hit, yaw*1.3*math.cos(a-.25), roll*.8*math.sin(a+.2)), 'h': B('h')+V3(-lean*.8-3*hit, -yaw*.8*math.cos(a-.3), -roll*.5*x),
                 'fl': B('fl')+l+side, 'fr': B('fr')+r-side, 'flr': B('flr')+lr, 'frr': B('frr')+rr, 'hl': B('hl')+V3(.04*arm, .16*arm*abs(math.cos(a-.2)), -arm*math.cos(a-.25)), 'hr': B('hr')+V3(-.04*arm, .16*arm*abs(math.cos(a-.2)), arm*math.cos(a-.25)), 'padl': 5*hit, 'padr': 5*hit, 'jaw': 3*hit}
            if knuckle: k, kr = leg(u+.02); o['hr'] = B('hr')+V3(0, k[1]*1.15, k[2]*.8+knuckle); o['fix'] = 1; o['hrr'] = V3(kr[0]*.8-6, 0, 0); o['gr'] = .6*ease(0, .6, k[1])
            return o
        return s.free(f, dur)
    def heap(s, start, parts, seed=0, out=1., rate=1., fall=9.8):
        """Where every slab lies once the light is gone, low ones first, each on what fell before; and how it gets there from a pose. Gives (fn second -> pose, seconds)."""
        g = np.random.default_rng(seed); W0, X0 = start; P = {}; top = {}
        for b in s.J:
            V = [p.V for p in parts if p.bone == b and p.name not in ('sward', 'vine', 'fir', 'leaf') and getattr(p, 'mat', '') != 'leaf']
            if V: P[b] = np.concatenate(V)-s.X[b]
        cell = .12*s.X['chest'][1]/1.72; key = lambda x, z: (int(round(x/cell)), int(round(z/cell))); fin = {}; C0 = {b: X0[b]+W0[b]@v.mean(0) for b, v in P.items()}; lows = sorted(P, key=lambda b: C0[b][1])
        for b in lows:
            if b.startswith('orbit'): continue
            v = P[b]; m = v.mean(0); i = int(np.argmin(np.ptp(v, axis=0)+np.array([0, .0, 0]))); D = W0[b]; ax = D[:, i]; flat = V3(0, 1. if ax[1] >= 0 else -1., 0); tip = frame_to(ax, unit(flat+.35*V3(g.normal(), 0, g.normal())*.8)); D = rot(0, g.uniform(-50, 50))@tip@D
            c = C0[b]; away = unit(V3(c[0], 0, c[2]-.1)+V3(g.normal(), 0, g.normal())*.12*s.X['chest'][1]); r = out*g.uniform(.16, .46)*(.35+c[1]/s.X['chest'][1]); q = V3(c[0], 0, c[2])*1.02+away*r*s.X['chest'][1]*.9; Y = (v-m)@D.T; ks = {}
            for a in Y[::max(1, len(Y)//300)]: k = key(a[0]+q[0], a[2]+q[2]); ks[k] = (min(ks.get(k, (9e9, 0))[0], a[1]), max(ks.get(k, (0, -9e9))[1], a[1]))
            y = max(max(top.get(k, 0)*.45-lo for k, (lo, _) in ks.items()), 0); q[1] = y-.03*s.X['chest'][1]
            for k, (_, hi) in ks.items(): top[k] = max(top.get(k, 0), min(hi+q[1], .62*s.X['chest'][1]))
            fin[b] = (D, q, m)
        hmax = s.X['head'][1]; T = {}
        for b in fin: wait = (.05+.42*(C0[b][1]/hmax)*g.uniform(.7, 1.1))*rate; drop = max(C0[b][1]-fin[b][1][1], .02); T[b] = (wait, math.sqrt(2*drop/fall)*rate)
        end = max(a+b for a, b in T.values())+.45*rate
        def at(t):
            W, X = {k: v for k, v in W0.items()}, {k: v for k, v in X0.items()}
            for b, (D, q, m) in fin.items():
                w, d = T[b]; u = max(0, (t-w)/d); c0 = C0[b]; u1 = min(u, 1); bnc = .05*hmax*.5*max(0, 1-((u-1.16)/.16)**2)*min(1, d/rate/.5) if 1 < u < 1.32 else 0; c = c0+(q-c0)*V3(u1**1.2, u1*u1, u1**1.2)+V3(0, bnc, 0); shake = .006*hmax*math.sin(t*70+len(b)*3)*min(1, t/.15)*(u == 0); R = mixr(W0[b], D, u1**1.5*.94+.06*ease(1, 1.35, u)); W[b] = R; X[b] = c-R@m+V3(shake, 0, shake*.6)
            return W, X
        return at, end
def frame_to(a, b):
    a, b = unit(a), unit(b); v = np.cross(a, b); c = float(a@b)
    if c < -.999: return rot(180)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3)+K+K@K/(1+c)
def merge(A, B, k): return {b: mixr(A[0][b], B[0][b], k) for b in A[0]}, {b: A[1][b]*(1-k)+B[1][b]*k for b in A[1]}

def golem(J, parts):
    b = Body(J, dict(p=(0, -.07, -.03), pr=(4, 0, 0), w=(5, 0, 0), c=(7, 0, 0), h=(-12, 0, 0), hl=(.05, .12, .10), hr=(-.05, .12, .10), hlr=(4, 0, 0), hrr=(4, 0, 0), el=.3, er=.3, fl=(.05, 0, .05), fr=(-.05, 0, -.09), flr=(0, 7, 0), frr=(0, -9, 0), gl=.35, gr=.35), dict(head=.07, pad_l=.06, pad_r=.06, chest=.02, horn=.05)); A = {}; B = lambda k: b.base[AT[k]]; pi2 = 2*math.pi
    def idle(t): a = pi2*t/4; s, c = math.sin(a), math.sin(a-.7); return {'p': B('p')+V3(.02*math.sin(a/2*2), .014*s, 0), 'c': B('c')+V3(-2.2*s, 1.5*math.sin(a+1), 0), 'w': B('w')+V3(-.8*s, 0, 0), 'h': B('h')+V3(1.6*c, 4*math.sin(a+.3), 1.5*math.sin(a)), 'hl': B('hl')+V3(.02*c, .02*c, .01), 'hr': B('hr')+V3(-.02*c, .02*c, .01), 'open': .18+.18*c, 'padl': 1.8*c, 'padr': 1.8*c, 'gl': .35+.1*c, 'gr': .35-.1*s}
    A['idle'] = b.free(idle, 4.)
    st = 3.1*.9; A['walk'] = b.gait(1.2, st, .56, .26, .10, .07, 10, .36, 10, 6); A['run'] = b.gait(.7, st, .40, .36, .15, .05, 24, .52, 13, 6, hop=.10)
    A['slam'] = b.clip(1.1, [(.0, {}), (.17, dict(p=(0, -.24, -.08), pr=(10, 0, 0), c=(18, 0, 0), h=(-6, 0, 0), hl=(.02, .05, .35), hr=(-.02, .05, .35))), (.40, dict(p=(0, .10, -.12), pr=(-9, 0, 0), w=(-10, 0, 0), c=(-20, 0, 0), h=(4, 0, 0), jaw=18, hl=(-.45, 2.35, .30), hr=(.45, 2.35, .30), hlr=(-25, 0, 0), hrr=(-25, 0, 0), fix=0, fixl=0, el=.9, er=.9, gl=1, gr=1, open=.5, padl=24, padr=24)), (.45, dict(p=(0, .12, -.12), c=(-22, 0, 0), hl=(-.45, 2.45, .20), hr=(.45, 2.45, .20), fix=0, fixl=0)),
        (34/60, dict(p=(0, -.34, .30), pr=(26, 0, 0), w=(20, 0, 0), c=(26, 0, 0), h=(-40, 0, 0), hl=(-.72, -.36, 2.44), hr=(.72, -.36, 2.44), hlr=(-20, 0, 0), hrr=(-20, 0, 0), fix=1, fixl=1, padl=-8, padr=-8, jaw=26, open=0), 'hit'), (.64, dict(p=(0, -.40, .28), padl=12, padr=12)), (.80, dict(p=(0, -.33, .26), c=(24, 0, 0), w=(18, 0, 0), h=(-34, 0, 0), hl=(-.66, -.33, 2.36), hr=(.66, -.33, 2.36), fix=1, fixl=1, jaw=10, gl=1, gr=1, padl=0, padr=0)), (.98, dict(fix=0, fixl=0))])
    A['sweep'] = b.clip(56/60, [(0, {}), (.26, dict(p=(-.10, -.12, -.05), pr=(4, -24, 0), w=(2, -22, 0), c=(4, -34, -6), h=(-6, 50, 0), hr=(-.70, .62, -.30), hl=(.05, .30, .55), er=1.2, hrr=(0, 0, 30), gr=1, padr=16, jaw=12, frr=(8, -20, 0))), (26/60, dict(p=(.14, -.20, .22), pr=(10, 26, 0), w=(8, 18, 0), c=(12, 26, 4), h=(-14, -36, 0), hr=(.55, .42, 1.55), hl=(.22, .35, -.50), hrr=(0, 40, 40), padr=-6, jaw=24, frr=(20, 0, 0)), 'hit'), (.56, dict(p=(.20, -.19, .20), pr=(10, 40, 0), c=(12, 48, 8), h=(-12, -46, 0), hr=(1.35, .50, .85), hrr=(0, 70, 30), padr=14)), (.70, dict(gr=.6, jaw=6))])
    roar = lambda t: V3(0, 0, 0)
    sh = lambda a, e: lambda t: b.vec(dict(h=(0, 3.5*math.sin(t*47), 3*math.sin(t*39)), jaw=3*math.sin(t*53), c=(1.2*math.sin(t*43), 0, 0), padl=3*math.sin(t*51), padr=3*math.sin(t*49+1)))*ease(a-.05, a+.03, t)*ease(e, e-.25, t)
    A['roar'] = b.clip(1., [(0, {}), (.20, dict(p=(0, -.22, .05), pr=(14, 0, 0), c=(26, 0, 0), h=(14, 0, 0), jaw=0, hl=(-.25, .28, .42), hr=(.25, .28, .42), el=.9, er=.9, gl=1, gr=1, open=-.1)), (20/60, dict(p=(0, .02, -.02), pr=(-4, 0, 0), w=(-8, 0, 0), c=(-18, 0, 0), h=(-16, 0, 0), jaw=38, hl=(.62, .42, -.10), hr=(-.62, .42, -.10), open=1.4, apart=.35, padl=16, padr=16, gl=.1, gr=.1), 'hit'), (.72, dict(c=(-16, 0, 0), h=(-18, 0, 0), jaw=34, hl=(.60, .40, -.06), hr=(-.60, .40, -.06), open=1.2, apart=.3, padl=12, padr=12, w=(-7, 0, 0)))], also=sh(1/3, .95))
    A['beam'] = A['roar']
    A['hit'] = b.clip(.5, [(0, {}), (.07, dict(p=(.02, -.06, -.16), c=(-12, 10, 5), w=(-5, 0, 0), h=(-20, 12, 0), apart=.35, padl=12, padr=12, jaw=12, open=.5)), (.2, dict(p=(.01, -.10, -.10), c=(4, 4, 2)))])
    A['stagger'] = b.clip(.9, [(0, {}), (.09, dict(p=(0, -.05, -.30), pr=(-12, 6, 0), w=(-12, 0, 0), c=(-22, 14, 8), h=(-22, 20, 6), hl=(.55, .70, .35), hr=(-.60, .55, .15), jaw=22, apart=.7, padl=26, padr=20, open=1)), (.26, dict(p=(.06, -.26, -.38), pr=(4, 8, -5), c=(10, 6, -12), h=(14, -10, -12), fr=(-.12, 0, -.55), apart=.35, hl=(.40, .30, .40), hr=(-.5, .2, .1))), (.48, dict(p=(-.04, -.30, -.26), pr=(12, -4, 4), c=(22, -8, 6), h=(10, 8, 6), hl=(.1, .05, .45), hr=(-.1, .05, .40), apart=.12, open=.2, jaw=4, padl=4, padr=4))])
    f = b.keys(.5, [(0, {}), (.12, dict(c=(-20, 8, 6), w=(-10, 0, 0), h=(-34, 0, 8), jaw=34, hl=(.5, .5, .3), hr=(-.5, .5, .3), apart=.5, open=1.6)), (.34, dict(p=(0, -.18, -.12), c=(6, 0, -4), h=(16, 0, 0), apart=.25))], end=b.vec(dict(p=(0, -.24, -.1), c=(16, 0, -4), h=(24, 0, 0), apart=.15, open=.5), b.base)); at, end = b.heap(b.pose(f, .5), parts, 4); n = int((.5+end)*FPS)+2
    A['crumble'] = b.local([b.pose(f, i/FPS) if i < 15 else at(i/FPS-.5) for i in range(n)])
    # wake: the heap drawn together again from under the turf, then up
    low = b.vec(dict(p=(0, -.52, 0), pr=(30, 0, 0), w=(26, 0, 0), c=(36, 0, 0), h=(28, 0, 0), hl=(-.05, -.34, .75), hr=(.05, -.34, .75), fix=1, fixl=1, gl=1, gr=1, fl=(.12, 0, .1), fr=(-.12, 0, -.1)), b.base); up = b.keys(1.1, [(0, {}), (.3, dict(p=(0, -.48, .02), c=(30, 0, 0), h=(4, 0, 0), padl=8, padr=8)), (.62, dict(p=(0, -.06, -.04), pr=(2, 0, 0), c=(-10, 0, 0), w=(-4, 0, 0), h=(-26, 0, 0), jaw=26, open=1.1, fix=0, fixl=0, hl=(.35, .30, .1), hr=(-.35, .30, .1), padl=16, padr=16, apart=.2)), (.82, dict(jaw=20, open=.9))], base=low, end=b.base); H = at(end); sunk = H[0], {k: v-V3(0, .34, 0) if k != 'root' else v for k, v in H[1].items()}; P0 = b.pose(up, 0); F = []
    for i in range(int(1.9*FPS)+1):
        t = i/FPS
        if t < .8:
            lift = ease(0, .5, t)*.34; q = {k: (v+V3(.018*math.sin(t*61+len(k)*5), .02*math.sin(t*73+len(k)*2)+lift, 0)*min(1, t*5)*ease(.8, .6, t)+V3(0, lift*(1-ease(.8, .6, t)), 0) if k != 'root' else v) for k, v in sunk[1].items()}; k_ = ease(.28, .8, t)**1.4; W, X = merge((sunk[0], q), P0, k_); X = {k: (x+V3(0, .5*math.sin(math.pi*k_)*(.3+.7*((len(k)*7) % 5)/5), 0) if k not in ('root',) and not k.startswith('foot') else x) for k, x in X.items()}; F.append((W, X))
        else: F.append(b.pose(up, t-.8))
    A['wake'] = b.local(F); return A

def titan(J, parts):
    wild = dict(p=(0, -.22, -.10), pr=(7, 0, 0), w=(8, 0, 0), c=(10, 0, 0), h=(-16, 0, 0), hl=(.18, .35, .35), hr=(-.05, .02, .75), hlr=(4, 0, 0), hrr=(-6, 0, 0), fix=1, el=.5, er=.25, fl=(.15, 0, .1), fr=(-.1, 0, -.45), flr=(0, 8, 0), frr=(0, -10, 0), gl=.4, gr=.35)
    b = Body(J, wild, dict(head=.14, pad_l=.12, pad_r=.13, chest=.05, horn=.10, crown=.18)); A = {}; B = lambda k: b.base[AT[k]]; pi2 = 2*math.pi
    def still(base, tame):
        def f(t): a = pi2*t/6; s, c = math.sin(a), math.sin(a-.7); q = lambda k: base[AT[k]]; return {**{k: q(k) for k in AT}, 'p': q('p')+V3(.05*math.sin(a+.4), .06*s, 0), 'c': q('c')+V3(-2.4*s, 1.2*math.sin(a+1), 0), 'w': q('w')+V3(-.9*s, 0, 0), 'h': q('h')+V3(1.8*c, (3 if tame else 6)*math.sin(a+.3), 1.2*s), 'hl': q('hl')+V3(.06*c, .09*c, .02), 'hr': q('hr')+(V3(-.05*c, .07*c, 0) if tame else 0), 'open': q('open')+.16+.16*c, 'padl': 1.8*c, 'padr': 2*c, 'gl': .4+.12*c, 'jaw': 2+2*c}
        return f
    A['idle'] = b.free(still(b.base, 0), 6.)
    st = 8.4*.9; A['walk'] = b.gait(2.7, st, .58, .62, .30, .24, 8, .7, 9, 6, knuckle=.35); A['run'] = b.gait(1.8, st, .50, .85, .42, .22, 20, 1., 11, 6, knuckle=.5)
    A['slam'] = b.clip(1.6, [(0, {}), (.24, dict(p=(-.1, -.55, -.15), pr=(10, -8, 0), c=(16, -8, -4), h=(-10, 8, 0), gr=.9, jaw=6, fix=1)), (.58, dict(p=(.05, .12, -.55), pr=(-8, -12, 0), w=(-10, -6, 0), c=(-20, -16, 6), h=(-2, 24, 0), hr=(.1, 7.6, -.6), hrr=(-30, 0, 0), fix=0, er=1.1, gr=1, padr=26, jaw=22, open=.9, hl=(.7, .9, .9))), (.72, dict(p=(.05, .20, -.62), pr=(-9, -13, 0), c=(-24, -18, 7), w=(-11, -6, 0), hr=(.1, 8.1, -1.5), fix=0, padr=30)),
        (54/60, dict(p=(.1, -.95, .95), pr=(24, 10, 0), w=(20, 6, 0), c=(26, 14, -6), h=(-44, -20, 0), hr=(3.0, -.25, 4.55), hrr=(-14, 8, 0), fix=1, gr=1, padr=-10, padl=-4, jaw=30, open=0, hl=(1.1, .9, -1.2)), 'hit'), (.99, dict(p=(.1, -1.12, .92), padr=14, padl=12, c=(28, 14, -6))), (1.2, dict(p=(.1, -.95, .88), c=(25, 13, -5), h=(-38, -18, 0), hr=(2.95, -.15, 4.45), hrr=(-12, 6, 0), fix=1, w=(18, 5, 0), pr=(22, 9, 0), jaw=12, padr=0, padl=0)), (1.42, dict(hr=(1.0, .75, 2.4), fix=1, gr=.8))])
    A['sweep'] = b.clip(64/60, [(0, {}), (.30, dict(p=(-.35, -.35, -.2), pr=(4, -22, 0), w=(4, -18, 0), c=(6, -34, -8), h=(-8, 46, 0), hr=(-2.2, 1.0, -1.6), hrr=(0, 0, 22), fix=0, er=1.1, gr=.2, padr=14, jaw=10, hl=(.3, .8, 1.2))), (.5, dict(p=(.35, -.75, .55), pr=(12, 22, 0), w=(10, 16, 0), c=(16, 22, 6), h=(-22, -30, 0), hr=(2.3, -.35, 3.9), hrr=(0, 35, 30), fix=.0, gr=.3, padr=-6, jaw=26, hl=(.8, .9, -1.3)), 'hit'), (.68, dict(p=(.5, -.70, .5), pr=(12, 36, 0), c=(16, 44, 8), h=(-20, -42, 0), hr=(4.6, .25, 1.9), hrr=(0, 60, 24), fix=0, padr=14)), (.86, dict(gr=.5, jaw=6))])
    sh = lambda a, e, k=1.: lambda t: b.vec(dict(h=(0, 2.2*math.sin(t*37), 2*math.sin(t*31)), jaw=2.5*math.sin(t*43), c=(.9*math.sin(t*33), 0, 0), padl=2.5*math.sin(t*39), padr=2.5*math.sin(t*37+1)))*k*ease(a-.05, a+.05, t)*ease(e, e-.3, t)
    A['roar'] = b.clip(80/60, [(0, {}), (.30, dict(p=(0, -.70, .15), pr=(14, 0, 0), c=(26, 0, 0), h=(12, 0, 0), jaw=0, hl=(-.5, 1.0, 1.3), hr=(.2, .1, 1.1), fix=1, el=1, gl=1, gr=1)), (.5, dict(p=(0, .15, -.25), pr=(-5, 0, 0), w=(-9, 0, 0), c=(-20, 0, 0), h=(-16, 0, 0), jaw=34, hl=(1.5, 1.5, -.2), hr=(-1.5, 1.7, -.2), fix=0, open=1.6, apart=.7, padl=16, padr=16, gl=0, gr=.0), 'hit'), (1.0, dict(c=(-18, 0, 0), h=(-18, 0, 0), w=(-8, 0, 0), jaw=31, hl=(1.45, 1.4, -.1), hr=(-1.45, 1.6, -.1), fix=0, open=1.4, apart=.6, padl=12, padr=12))], also=sh(.5, 1.25))
    A['beam'] = b.clip(2.1, [(0, {}), (.45, dict(p=(0, -.45, -.5), pr=(-4, 0, 0), w=(-6, 0, 0), c=(-16, 0, 0), h=(-22, 0, 0), open=1.8, hl=(.7, .8, -.5), hr=(-.35, .0, .35), fix=1, gl=.8, gr=.9, jaw=14, padl=18, padr=12)), (40/60, dict(p=(0, -.55, .45), pr=(14, 0, 0), w=(8, 0, 0), c=(6, 0, 0), h=(-10, 0, 0), open=2.6, jaw=36, hl=(.9, .7, -.7), padl=4, padr=2), 'hit'), (1.72, dict(p=(0, -.50, .38), pr=(13, 0, 0), w=(8, 0, 0), c=(5, 0, 0), h=(-10, 0, 0), open=2.4, jaw=32, hl=(.9, .75, -.65), hr=(-.35, .0, .35), fix=1, gr=.9, padl=6, padr=4))], also=sh(.68, 1.75, .6))
    A['hit'] = b.clip(.6, [(0, {}), (.09, dict(p=(.02, -.3, -.3), c=(4, 5, 3), h=(-22, 8, 0), padl=6, padr=6, jaw=9, apart=.25))])
    A['stagger'] = b.clip(1.3, [(0, {}), (.14, dict(p=(0, -.1, -.7), pr=(-8, 6, 0), w=(-10, 0, 0), c=(-16, 12, 8), h=(-20, 16, 6), hl=(1.4, 1.7, .8), hr=(-1.4, 1.5, .4), fix=0, jaw=24, apart=1.1, padl=20, padr=18, open=1.3)), (.45, dict(p=(.1, -.85, -.6), pr=(8, 6, -4), c=(18, 4, -10), h=(12, -8, -10), fr=(-.3, 0, -1.5), hr=(-.3, .05, .8), fix=1, apart=.4, hl=(.8, .6, .9))), (.8, dict(p=(-.1, -.8, -.4), c=(22, -6, 4), h=(6, 6, 4), apart=.1, open=.2, jaw=4, padl=3, padr=3))])
    # the fall: struck through, one hand goes up for a sky it has stood under for ages, a knee breaks the ground, it looks at you once more, bows, and comes apart
    F_ = 2.5; f = b.keys(F_, [(0, {}), (.26, dict(p=(0, .0, -.45), c=(-20, 8, 5), w=(-10, 0, 0), h=(-32, 0, 8), jaw=36, hl=(1.5, 1.9, .5), hr=(-1.2, 1.2, .2), fix=0, apart=1., open=2.6, padl=14, padr=14)), (.85, dict(p=(.05, -.10, -.5), pr=(-4, 0, 0), c=(-22, -6, -4), w=(-9, 0, 0), h=(-30, -8, -6), jaw=30, hl=(.6, .2, .6), hr=(.5, 6.6, .6), hrr=(-30, 0, 0), gr=-.3, er=.7, fix=0, apart=.5, open=2.)), (1.12, dict(p=(.05, -.25, -.4), fr=(-.3, 0, -1.2), frr=(20, 0, 0))), (1.36, dict(p=(0, -1.35, -.15), pr=(12, 0, 0), w=(12, 0, 0), c=(20, 2, 2), h=(18, 0, 0), fr=(-.3, 0, -1.75), frr=(38, 0, 0), fl=(.2, 0, .7), hr=(.15, -.12, 1.9), hrr=(-4, 0, 0), fix=1, gr=1, jaw=10, apart=.5, open=1., hl=(.3, -.2, .9), padl=16, padr=18), 'hit'),
        (1.85, dict(p=(0, -1.28, -.12), c=(14, 2, 1), h=(-22, 0, 3), jaw=4, apart=.15, open=1.3, padl=2, padr=2, hr=(.15, -.12, 1.9), fix=1, fr=(-.3, 0, -1.75), frr=(38, 0, 0), fl=(.2, 0, .7))), (2.1, dict(h=(-20, 0, 3), c=(14, 2, 1)))], end=b.vec(dict(p=(0, -1.5, -.1), pr=(14, 0, 0), w=(14, 0, 0), c=(26, 0, -3), h=(34, 0, 0), jaw=0, apart=.3, open=.6, fix=1, hr=(.15, -.12, 1.9), fr=(-.3, 0, -1.75), frr=(38, 0, 0), fl=(.2, 0, .7)), b.base), also=sh(1.36, 1.7, .5)); at, end = b.heap(b.pose(f, F_), parts, 7, out=.9, rate=1.15); n = int((F_+end)*FPS)+2; cut_ = int(F_*FPS)
    A['crumble'] = b.local([b.pose(f, i/FPS) if i < cut_ else at(i/FPS-F_) for i in range(n)])
    # wake: the great hand breaks the ground first, then the hills lift
    deep = b.vec(dict(p=(0, -7.6, .6), pr=(34, 0, 0), w=(22, 0, 0), c=(26, 0, 0), h=(30, 0, 0), hr=(.4, -3.6, 2.2), hl=(-.4, -4.5, 1.6), fix=1, fixl=1, fl=(.3, -3.4, .4), fr=(-.4, -3.4, -.8), gr=0, gl=1), b.base)
    A['wake'] = b.clip(3.2, [(0, {}), (.38, dict(hr=(.5, 2.6, 2.4), hrr=(-50, 0, 0), gr=-.2, p=(0, -7.2, .6))), (.62, dict(hr=(.3, -.15, 2.9), hrr=(-4, 0, 0), gr=.5, p=(0, -6.6, .6)), 'hit'), (1.05, dict(p=(0, -4.6, .3), c=(30, 0, 6), h=(26, 0, 0), padr=10, hl=(-.2, .9, 2.4), hlr=(-40, 0, 0))), (1.25, dict(hl=(-.1, -1.9, 2.6), hlr=(0, 0, 0), fixl=1, p=(0, -4.1, .25), fl=(.3, -2., .5), fr=(-.4, -2.2, -.8)), 'hit'), (1.75, dict(p=(0, -1.7, .2), pr=(26, 0, 0), c=(28, 0, -4), h=(8, 0, 0), fl=(.25, 0, .5), fr=(-.35, 0, -.9), hr=(.2, -.1, 2.7), hl=(-.1, -1.7, 2.5), fix=1, fixl=1, padl=6, padr=6)), (2.1, dict(p=(0, -1.5, .1), pr=(22, 0, 0), c=(22, 0, 0), h=(2, 0, 0), jaw=0, hr=(.1, -.05, 2.2), fix=1, fixl=.9)), (2.5, dict(p=(0, .10, -.25), pr=(-4, 0, 0), w=(-7, 0, 0), c=(-18, 0, 0), h=(-20, 0, 0), jaw=34, open=1.7, apart=.7, hl=(1.4, 1.4, -.1), hr=(-1.3, 1.5, .0), hrr=(0, 0, 0), fix=0, fixl=0, padl=16, padr=16, gl=0, gr=0)), (2.85, dict(c=(-15, 0, 0), h=(-20, 0, 0), jaw=30, open=1.4, apart=.5, hl=(1.3, 1.3, 0), hr=(-1.2, 1.4, .1), fix=0, w=(-6, 0, 0)))], base=deep, end=b.base, also=sh(2.5, 3.1))
    # the squad's: upright, the great fist on the star
    tame = b.vec(dict(p=(0, .02, -.05), pr=(1, 0, 0), w=(1, 0, 0), c=(0, 0, 0), h=(0, 0, 0), hl=(.25, .30, .25), hr=(-.15, .02, .45), fix=1, hrr=(0, 0, 0), fl=(.12, 0, .05), fr=(-.12, 0, -.05), gl=.5, gr=.6), b.base)
    A['command'] = b.free(still(tame, 1), 6.)
    A['kneel'] = b.clip(2.2, [(0, {}), (.55, dict(p=(0, -1.25, -.1), pr=(10, 0, 0), w=(10, 0, 0), c=(16, 0, 0), h=(22, 0, 0), fr=(-.3, 0, -1.7), frr=(38, 0, 0), fl=(.2, 0, .7), hr=(.15, -.15, 1.9), hrr=(-4, 0, 0), fix=1, gr=1, hl=(-1.9, 1.9, 1.1), hlr=(-50, 0, 0), jaw=0, el=1.1, open=.9), 'hit'), (1.15, dict(p=(0, -1.3, -.1), c=(18, 0, 0), h=(27, 0, 0), hr=(.15, -.15, 1.9), fix=1, fr=(-.3, 0, -1.7), frr=(38, 0, 0), fl=(.2, 0, .7), hl=(-1.9, 1.95, 1.1), w=(10, 0, 0), pr=(10, 0, 0), open=1.4)), (1.8, dict(c=(-5, 0, 0), h=(-9, 0, 0), padl=6, padr=6))], end=tame); return A

"""Clips as numbers: read the library, pose by hand with reaching limbs, bend gaits to new directions, and write the shared file."""
import numpy as np
import skel
from skel import quat_mat, mat_quat, swing, axis_rot
FPS = 30
BASE = skel.base_rig(); NB = len(BASE.names); I = BASE.names.index; PAR = BASE.parent
L0 = np.array([BASE.local(i)[1] for i in range(NB)]); T0 = np.array([BASE.local(i)[0] for i in range(NB)])
UAL1 = {'DEF-hips': 'pelvis', 'DEF-spine.001': 'spine_01', 'DEF-spine.002': 'spine_02', 'DEF-spine.003': 'spine_03', 'DEF-neck': 'neck_01', 'DEF-head': 'Head', 'root': 'root'}
for a, b in (('shoulder', 'clavicle'), ('upper_arm', 'upperarm'), ('forearm', 'lowerarm'), ('hand', 'hand'), ('thigh', 'thigh'), ('shin', 'calf'), ('foot', 'foot'), ('toe', 'ball')):
    for s in 'LR': UAL1[f'DEF-{a}.{s}'] = f'{b}_{s.lower()}'
for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
    for k in (1, 2, 3):
        for s in 'LR': UAL1[f"DEF-{'' if f == 'thumb' else 'f_'}{f}.0{k}.{s}"] = f'{f}_0{k}_{s.lower()}'

def q2m(q):
    x, y, z, w = np.moveaxis(q/np.linalg.norm(q, axis=-1, keepdims=True), -1, 0); return np.stack([np.stack([1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], -1), np.stack([2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], -1), np.stack([2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)], -1)], -2)
def m2q(M): S = M.shape[:-2]; return np.array([mat_quat(m) for m in M.reshape(-1, 3, 3)]).reshape(*S, 4)
def slerp(a, b, t):
    d = (a*b).sum(-1, keepdims=True); b = np.where(d < 0, -b, b); d = np.abs(d).clip(0, 1); th = np.arccos(d); s = np.sin(th); t = np.asarray(t, float); t = t[..., None] if t.ndim and t.shape == a.shape[:-1] else t; k = s < 1e-4; s = np.where(k, 1, s); r = np.where(k, a*(1-t)+b*t, (np.sin((1-t)*th)*a+np.sin(t*th)*b)/s); return r/np.linalg.norm(r, axis=-1, keepdims=True)
def rot(x=0, y=0, z=0):
    """Degrees: x nods forward, y turns to the left, z leans to the figure's right."""
    x, y, z = np.radians([x, y, z]); return axis_rot([0, 1, 0], y)@axis_rot([1, 0, 0], x)@axis_rot([0, 0, 1], z)

class Clip:
    """Q (frames, bones, 4) local turns, P (frames, 3) pelvis place, R (frames, 3) root place."""
    def __init__(s, Q, P, loop=False): s.Q, s.P, s.loop = Q, P, loop
    n = property(lambda s: len(s.Q)); dur = property(lambda s: (len(s.Q)-1)/FPS)
    def copy(s): return Clip(s.Q.copy(), s.P.copy(), s.loop)
    def at(s, t):
        """Pose at second t."""
        x = np.clip(t*FPS, 0, s.n-1) if not s.loop else (t*FPS) % (s.n-1); i = min(int(x), s.n-2); f = x-i; return slerp(s.Q[i], s.Q[i+1], f), s.P[i]*(1-f)+s.P[i+1]*f
    def cut(s, a, b, speed=1.): t = np.linspace(a, b, max(2, int(round((b-a)*FPS/speed))+1)); r = [s.at(x) for x in t]; return Clip(np.array([x[0] for x in r]), np.array([x[1] for x in r]))
def world(Q, P, rig=BASE):
    """Frames of turns and pelvis places to world turns and places on a rig."""
    M = q2m(Q); n = len(Q); W = np.zeros((n, NB, 3, 3)); X = np.zeros((n, NB, 3)); T = np.array([rig.local(i)[0] for i in range(NB)])
    for i in range(NB):
        p = PAR[i]
        if p < 0: W[:, i], X[:, i] = M[:, i], 0
        else: W[:, i] = W[:, p]@M[:, i]; X[:, i] = X[:, p]+np.einsum('nij,nj->ni', W[:, p], P if BASE.names[i] == 'pelvis' else np.repeat(T[i:i+1], n, 0))
    return W, X
def library():
    """Every clip of both libraries on the 53 bones."""
    out = {}
    for f, mp in ((skel._lib('ual1/**/AnimationLibrary_Godot_Standard.glb'), UAL1), (skel._lib('ual2/**/UAL2_Standard.glb'), {})):
        j, acc = skel.read_glb(f); N = j['nodes']
        for a in j['animations']:
            ch = {}; end = 0
            for c in a['channels']:
                nm = N[c['target']['node']]['name']; nm = mp.get(nm, nm)
                if nm in BASE.names and c['target']['path'] != 'scale': s = a['samplers'][c['sampler']]; t = acc(s['input']); ch[nm, c['target']['path']] = (t, acc(s['output']).astype(float)); end = max(end, t.max())
            n = int(round(end*FPS))+1; tt = np.arange(n)/FPS; Q = np.repeat(m2q(L0)[None], n, 0); P = np.repeat(T0[I('pelvis')][None], n, 0)
            for (nm, k), (t, v) in ch.items():
                i = np.clip(np.searchsorted(t, tt, 'right')-1, 0, max(len(t)-2, 0)); f_ = np.clip((tt-t[i])/np.maximum(t[np.minimum(i+1, len(t)-1)]-t[i], 1e-9), 0, 1); b = v[np.minimum(i+1, len(t)-1)]
                if k == 'rotation': Q[:, I(nm)] = slerp(v[i], b, f_)
                elif nm == 'pelvis': P = v[i]*(1-f_[:, None])+b*f_[:, None]
                elif nm == 'root': P = P  # travel is the game's business
            out[a['name']] = Clip(Q, P, a['name'].endswith('_Loop'))
    return out

# ---- posing by hand ----------------------------------------------------------------------------------------------
REST = [BASE.W[i] for i in range(NB)]
def _u(v): v = np.asarray(v, float); return v/max(np.linalg.norm(v), 1e-9)
class Figure:
    """One pose on the library's own body. Places are metres from the soles' middle: shoulders 1.44 up, hips .93, arm .55 to the wrist, leg .83 to the ankle."""
    def __init__(s, hips=(0, .90, -.04), turn=rot(), spine=rot(), look=None, rh=(-.30, .95, .10), lh=(.30, .95, .10), rf=(-.12, 0, -.10), lf=(.12, 0, .12), rk=None, lk=None, re=(-.6, -.5, -.6), le=(.6, -.5, -.6), rhand=None, lhand=None, rcurl=.35, lcurl=.35, rfoot=rot(y=-18), lfoot=rot(y=14), rsh=(0, 0), lsh=(0, 0), rtoe=0, ltoe=0, splay=0.):
        L = L0.copy(); W = [np.eye(3)]*NB; X = [np.zeros(3)]*NB; H = np.array(hips, float); s.P = np.zeros(3)
        def put(i, w): W[i] = w; p = PAR[i]; L[i] = W[p].T@w if p >= 0 else w
        def fk(i): p = PAR[i]; X[i] = X[p]+W[p]@T0[i]
        put(0, REST[0]); i = I('pelvis'); X[i] = H; s.P = W[0].T@H; put(i, turn@REST[i]); acc_ = turn; third = _root(spine, 3)
        for k in ('spine_01', 'spine_02', 'spine_03'): i = I(k); fk(i); acc_ = acc_@third; put(i, acc_@REST[i])
        chest = acc_; look = chest if look is None else look; half = _root(chest.T@look, 2); i = I('neck_01'); fk(i); put(i, chest@half@REST[i]); i = I('Head'); fk(i); put(i, look@REST[i])
        for sd, sg, hand, pole, orient, curl, sh in (('_l', 1, lh, le, lhand, lcurl, lsh), ('_r', -1, rh, re, rhand, rcurl, rsh)):
            i = I('clavicle'+sd); fk(i); put(i, chest@rot(z=-sg*sh[0], y=-sg*sh[1])@REST[i]); a, b, c = I('upperarm'+sd), I('lowerarm'+sd), I('hand'+sd); fk(a); t = np.array(hand, float); two(a, b, c, X, W, put, fk, t, np.array(pole, float)); fk(c); f = _u(X[c]-X[b])
            if orient is None: hw = W[b]@L0[c]
            else: y = _u(orient[0]); bk = np.array(orient[1], float); bk = _u(bk-y*(y@bk)); x = -sg*bk; hw = np.stack([x, y, np.cross(x, y)], 1)
            d = hw@(W[b]@L0[c]).T; tw = np.arctan2(np.array([d[2, 1]-d[1, 2], d[0, 2]-d[2, 0], d[1, 0]-d[0, 1]])@f, np.trace(d)-1); put(b, axis_rot(f, tw*.5)@W[b]); put(c, hw)
            for n, fg in enumerate(('index', 'middle', 'ring', 'pinky', 'thumb')):
                for k in (1, 2, 3): i = I(f'{fg}_0{k}{sd}'); g = (curl if np.isscalar(curl) else curl[n]); L[i] = L0[i]@axis_rot([1, 0, 0], g*(1.25 if fg != 'thumb' else .55)*(1 if k > 1 else .85))@(axis_rot([0, 0, 1], sg*splay*(.16, .04, -.08, -.2, .1)[n]) if k == 1 else np.eye(3))
        for sd, sg, foot, pole, orient, toe in (('_l', 1, lf, lk, lfoot, ltoe), ('_r', -1, rf, rk, rfoot, rtoe)):
            a, b, c = I('thigh'+sd), I('calf'+sd), I('foot'+sd); fk(a); t = np.array(foot, float)+orient@np.array([0, .104, -.036]); fwd = orient@np.array([0, 0, 1.]); two(a, b, c, X, W, put, fk, t, np.array(pole, float) if pole is not None else _u(fwd*[1, 0, 1]+turn@np.array([sg*.12, 0, .6]))); put(c, orient@REST[c]); i = I('ball'+sd); put(i, orient@rot(x=-toe)@REST[i])
        s.Q = m2q(np.array(L))
def reeling(hands, T=1.5, base=None, n=8):
    """A body that has lost the floor: it circles over its feet, knees soft, the head a beat behind. hands(sin, cos, head's place) gives arms and whatever else differs."""
    K = []
    for i in range(n+1):
        a = 2*np.pi*i/n; s, c = np.sin(a), np.cos(a); s1, c1 = np.sin(a-.9), np.cos(a-.9); d = {**dict(hips=(.055*s, .80+.014*np.cos(2*a), -.05+.035*c), turn=rot(x=7+4*c, y=10*s, z=-6*s), spine=rot(17+9*c, 7*s, -7*s), look=rot(24+15*c1, -12*s1, -17*s1), lf=(.19, 0, .11), rf=(-.18, 0, -.12), lfoot=rot(y=-6), rfoot=rot(y=4), lk=(-.12, 0, 1), rk=(.14, 0, 1)), **(base(s, c) if base else {})}
        f = Figure(**d); h = world(f.Q[None], f.P[None])[1][0, I('Head')]; h = h+world(f.Q[None], f.P[None])[0][0, I('Head')]@np.array([0, .09, .05]); K.append((T*i/n, Figure(**{**d, **hands(s, c, h)}), 'line'))
    return play(K, True, .3)
def _root(R, n): q = mat_quat(R); a = 2*np.arctan2(np.linalg.norm(q[:3]), q[3]); return axis_rot(q[:3], a/n) if a > 1e-6 else np.eye(3)
def two(a, b, c, X, W, put, fk, t, pole):
    """Two-bone reach: joints a, b and end c to place t, bending toward pole."""
    l1, l2 = np.linalg.norm(T0[b]), np.linalg.norm(T0[c]); d = t-X[a]; r = np.clip(np.linalg.norm(d), .12, (l1+l2)*.9985); d = _u(d); pole = pole-d*(pole@d); pole = _u(pole); ca = np.clip((l1*l1+r*r-l2*l2)/(2*l1*r), -1, 1); el = d*ca+pole*np.sqrt(1-ca*ca); E = X[a]+el*l1; lo = _u(X[a]+d*r-E); x = np.cross(el, lo); x = _u(x) if np.linalg.norm(x) > 1e-3 else _u(np.cross(d, -pole))
    put(a, np.stack([x, el, np.cross(x, el)], 1)); fk(b); put(b, np.stack([x, lo, np.cross(x, lo)], 1)); fk(c)
EASE = {'out': lambda t: 1-(1-t)**2.6, 'in': lambda t: t**2.4, 'io': lambda t: t*t*(3-2*t), 'snap': lambda t: 1-(1-t)**4.5, 'line': lambda t: t, 'over': lambda t: 1+2.2*(t-1)**3+1.2*(t-1)**2}
LAG = {'hand': .10, 'index': .16, 'middle': .17, 'ring': .18, 'pinky': .2, 'thumb': .14, 'lowerarm': .05, 'Head': .08, 'neck': .05, 'foot': .0, 'ball': .0}
def play(keys, loop=False, lag=1., fps=FPS):
    """Joins keys [(second, Figure, ease into it)] with hands and head a touch behind the body."""
    n = int(round(keys[-1][0]*fps))+1; Q, P = np.zeros((n, NB, 4)), np.zeros((n, 3)); T = [k[0] for k in keys]; late = np.array([max([v for a, v in LAG.items() if b.startswith(a)] or [0]) for b in BASE.names])*lag
    for f in range(n):
        t = f/fps; i = min(max(np.searchsorted(T, t, 'right')-1, 0), len(keys)-2); a, b = keys[i], keys[i+1]; u = np.clip((t-a[0])/(b[0]-a[0]), 0, 1); e = EASE[b[2] if len(b) > 2 else 'io']; w = np.array([e(np.clip((u-l)/(1-l), 0, 1)) for l in late]); Q[f] = slerp(a[1].Q, b[1].Q, w); g = e(u); P[f] = a[1].P*(1-g)+b[1].P*g
    return Clip(Q, P, loop)
def bend_gait(c, deg, wide=.05, twist=.38, stretch=1.12, lean=5.):
    """A forward run turned toward `deg` (0 ahead, 90 to the left, 180 back): the feet travel that way while the chest stays ahead; the hips share `twist` of the turn."""
    th = np.radians(deg); W, X = world(c.Q, c.P); back = abs(deg) > 100; eff = deg-180*np.sign(deg) if back else deg; h = np.radians(eff*twist); H = rot(y=np.degrees(h)); out = c.copy(); idx = np.arange(c.n); idx = idx[::-1] if back else idx; W, X = W[idx], X[idx]; d = np.array([np.sin(th), 0, np.cos(th)]); fw = -1. if back else 1.
    for f in range(c.n):
        L = q2m(c.Q[idx[f]]); pl = X[f, I('pelvis')].copy(); Wn = [None]*NB; Xn = [None]*NB; lean_ = rot(x=-lean*.5*(1 if back else .3))
        def put(i, w): Wn[i] = w; L[i] = Wn[PAR[i]].T@w if PAR[i] >= 0 else w
        def fk(i): Xn[i] = Xn[PAR[i]]+Wn[PAR[i]]@T0[i]
        Wn[0], Xn[0] = W[f, 0], np.zeros(3); i = I('pelvis'); Xn[i] = pl*[0 if abs(eff) > 30 else 1, 1, .4]; put(i, H@lean_@W[f, i]); up = rot(y=-np.degrees(h))
        for k, s in (('spine_01', .34), ('spine_02', .67), ('spine_03', 1.)): i = I(k); fk(i); put(i, H@rot(y=-np.degrees(h)*s)@lean_@W[f, i])
        for sd, sg in (('_l', 1), ('_r', -1)):
            a, b, e = I('thigh'+sd), I('calf'+sd), I('foot'+sd); fk(a); p = X[f, e]; z = (p[2]-pl[2]-.02)*fw*stretch; side = np.array([np.cos(th), 0, -np.sin(th)]); t = d*z+side*0+np.array([sg*(.089+wide*abs(np.sin(th))*.4), p[1], (sg*wide*np.sin(th))*-1.0]); fd = H@W[f, e]@REST[e].T; kn = H@(X[f, b]-(X[f, a]+X[f, e])/2); kn = kn+np.array([0, 0, .10])+d*.05*(0 if back else 1); two(a, b, e, Xn, Wn, put, fk, t, kn); put(e, fd@REST[e])
        out.Q[f] = m2q(L); out.P[f] = Wn[0].T@Xn[I('pelvis')]
    return out
def write(name, C):
    """Writes clips {name: Clip} as <OUT>/<name>_raw.glb, ready for pack.mjs."""
    import glb, os; used = [b for b in BASE.names if b != 'root']; out = {}
    for n, c in C.items():
        Q = c.Q.copy()
        for f in range(1, len(Q)): Q[f] = np.where((Q[f]*Q[f-1]).sum(1, keepdims=True) < 0, -Q[f], Q[f])
        out[n] = (FPS, {b: Q[:, I(b)] for b in used}, {'pelvis': c.P})
    p = os.environ.get('OUT', '.')+f'/{name}_raw.glb'; glb.clips(p, BASE, out); print(len(out), 'clips', os.path.getsize(p)//1024, 'KB')

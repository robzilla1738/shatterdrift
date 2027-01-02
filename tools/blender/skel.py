"""The shared skeleton: Quaternius' 53 bones (UE names), its CC0 mannequin weights, and how a new body is fitted to it.
Space everywhere: metres, +Y up, +Z forward, +X the figure's left (glTF's own)."""
import json, os, struct, glob
import numpy as np
CACHE = os.environ.get('SD_CACHE', os.path.expanduser('~/.cache/shatterdrift'))  # holds mh/ (MakeHuman pack), ual1/, ual2/ as unpacked
HERE = os.path.dirname(os.path.abspath(__file__))

def quat_mat(q):
    x, y, z, w = np.asarray(q, float) / np.linalg.norm(q)
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def mat_quat(m):
    t = np.trace(m)
    if t > 0: s = np.sqrt(t+1)*2; q = [(m[2,1]-m[1,2])/s, (m[0,2]-m[2,0])/s, (m[1,0]-m[0,1])/s, s/4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i+1) % 3, (i+2) % 3; s = np.sqrt(max(1e-12, m[i,i]-m[j,j]-m[k,k]+1))*2; q = [0]*4
        q[i] = s/4; q[3] = (m[k,j]-m[j,k])/s; q[j] = (m[j,i]+m[i,j])/s; q[k] = (m[k,i]+m[i,k])/s
    q = np.array(q); return q/np.linalg.norm(q)*(1 if q[3] >= 0 else -1)
def swing(a, b):
    """Smallest turn taking direction a to b."""
    a, b = a/np.linalg.norm(a), b/np.linalg.norm(b); v = np.cross(a, b); c = a@b
    if c < -0.9999: o = np.cross(a, [1, 0, 0]); o = o if np.linalg.norm(o) > 1e-3 else np.cross(a, [0, 1, 0]); o /= np.linalg.norm(o); return 2*np.outer(o, o)-np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3)+K+K@K/(1+c)
def axis_rot(ax, t):
    ax = np.asarray(ax, float)/np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K

def read_glb(f):
    d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20+n]); b = d[28+n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; t = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        o = v.get('byteOffset', 0)+a.get('byteOffset', 0); s = v.get('byteStride', 0); w = np.dtype(t).itemsize*c
        if s and s != w: r = np.frombuffer(b, 'u1', a['count']*s-(s-w), o); r = np.lib.stride_tricks.as_strided(r, (a['count'], w), (s, 1)).copy().view(t)
        else: r = np.frombuffer(b, t, a['count']*c, o)
        r = r.reshape(-1, c) if c > 1 else r
        return r/{'i1': 127, 'u1': 255, '<i2': 32767, '<u2': 65535}[t] if a.get('normalized') else r
    return j, acc

class Rig:
    """names, parent index, local rest (t, R) and world rest (P, W). Extra bones are appended with add()."""
    def __init__(s): s.names, s.parent, s.P, s.W = [], [], [], []
    def copy(s): r = Rig(); r.names, r.parent, r.P, r.W = list(s.names), list(s.parent), [p.copy() for p in s.P], [w.copy() for w in s.W]; return r
    def i(s, n): return s.names.index(n)
    def add(s, name, parent, p, R=None): s.names.append(name); s.parent.append(s.i(parent) if parent else -1); s.P.append(np.array(p, float)); s.W.append(np.eye(3) if R is None else np.array(R, float)); return len(s.names)-1
    def local(s, i):
        p = s.parent[i]
        return (s.P[i], s.W[i]) if p < 0 else (s.W[p].T@(s.P[i]-s.P[p]), s.W[p].T@s.W[i])
    def pos(s, n): return s.P[s.i(n)]

def _lib(pat): return sorted(glob.glob(os.path.join(CACHE, pat), recursive=True))[0]
def base_rig():
    """The library's rest pose (T-pose), 53 bones."""
    r = Rig()
    for n, p, t, q in json.load(open(os.path.join(HERE, 'skeleton.json'))):
        R = quat_mat(q); t = np.array(t, float)
        if p: k = r.i(p); r.add(n, p, r.P[k]+r.W[k]@t, r.W[k]@R)
        else: r.add(n, None, t, R)
    return r
def mannequin(female=True):
    """Vertices, triangles and 53-bone weights of the library's mannequin in its rest pose, with its own rig."""
    j, acc = read_glb(_lib('ual2/**/Mannequin_F.glb') if female else _lib('ual2/**/UAL2_Standard.glb')); V, F, Wt, n = [], [], [], 0; names = [j['nodes'][k]['name'] for k in j['skins'][0]['joints']]; base = base_rig()
    N = j['nodes']; par = {c: i for i, a in enumerate(N) for c in a.get('children', [])}; rig = Rig()
    for nm in base.names:
        k = next(i for i, a in enumerate(N) if a['name'] == nm); t = np.array(N[k].get('translation', [0, 0, 0]), float); R = quat_mat(N[k].get('rotation', [0, 0, 0, 1])); p = N[par[k]]['name'] if k in par else ''
        if p in rig.names: q = rig.i(p); rig.add(nm, p, rig.P[q]+rig.W[q]@t, rig.W[q]@R)
        else: rig.add(nm, None, t, R)
    def slot(nm):
        while nm not in rig.names: nm = N[par[next(i for i, a in enumerate(N) if a['name'] == nm)]]['name']
        return rig.i(nm)
    mp = np.array([slot(a) for a in names])
    for p in j['meshes'][0]['primitives']:
        a = p['attributes']; v = acc(a['POSITION']); J = acc(a['JOINTS_0']).astype(int); w = acc(a['WEIGHTS_0']); W = np.zeros((len(v), len(rig.names)))
        for c in range(4): np.add.at(W, (np.arange(len(v)), mp[J[:, c]]), w[:, c])
        V.append(v); F.append(acc(p['indices']).reshape(-1, 3).astype(int)+n); Wt.append(W); n += len(v)
    return np.concatenate(V).astype(float), np.concatenate(F), np.concatenate(Wt), rig
def pose(V, W, a, b):
    """Linear blend skinning from rig pose a to rig pose b."""
    o = np.zeros_like(V)
    for i in range(W.shape[1]):
        w = W[:, i]
        if w.any(): o += w[:, None]*((V-a.P[i])@(b.W[i]@a.W[i].T).T+b.P[i])
    return o

def fit(J):
    """A rig whose joints stand at J {bone: place} (every bone but root). Spine, head and feet keep the library's own facing so its clips read right; limbs and fingers turn by the least amount."""
    r = base_rig(); o = r.copy(); D = [np.eye(3) for _ in r.names]
    nxt = {'clavicle': 'upperarm', 'upperarm': 'lowerarm', 'lowerarm': 'hand', 'thigh': 'calf', 'calf': 'foot'}
    for i, n in enumerate(r.names):
        p = r.parent[i]; d = D[p].copy() if p >= 0 else np.eye(3); r.P[i] = np.array(J[n], float) if n in J else r.P[i]
        s = n[-2:]; b = n[:-2]
        if b == 'hand':
            k = [f'{f}_01{s}' for f in ('index', 'middle', 'ring', 'pinky')]; A = np.array([o.pos(x)-o.P[i] for x in k]); B = np.array([J[x]-np.array(J[n]) for x in k]); fa, fb = (_frame(A), _frame(B)); d = fb@fa.T
            # the forearm shares half of the hand's twist
        elif b in nxt: a = o.pos(nxt[b]+s)-o.P[i]; c = np.array(J[nxt[b]+s])-np.array(J[n]); d = swing(d@a, c)@d
        elif b[:-3] in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            k = int(b[-1]); t = f'{b[:-1]}{k+1}{s}'; c = (np.array(J[t]) if t in J else np.array(J[b[:-3]+'_tip'+s]))-np.array(J[n]); a = o.pos(t)-o.P[i] if k < 3 else o.W[i][:, 1]; d = swing(d@a, c)@d
        elif b in ('foot', 'ball'):
            c = np.array(J['ball'+s])-np.array(J['foot'+s]); t = np.arctan2(c[0], c[2]); d = axis_rot([0, 1, 0], t)
        D[i] = d; r.W[i] = d@o.W[i]
    for s in ('_l', '_r'):
        i, h, u = r.i('lowerarm'+s), r.i('hand'+s), r.i('upperarm'+s); y = r.W[i][:, 1]; want = D[h]@D[i].T; ang = np.arctan2(*(lambda m: ((m[2, 1]-m[1, 2])*y[0]+(m[0, 2]-m[2, 0])*y[1]+(m[1, 0]-m[0, 1])*y[2], np.trace(m)-1))(want)); r.W[i] = axis_rot(y, ang*0.5)@r.W[i]
    return r
def _frame(A):
    """Palm frame from knuckles: along the fingers, across the palm, out of its back."""
    y = A.mean(0); y /= np.linalg.norm(y); x = A[0]-A[3]; x -= y*(x@y); x /= np.linalg.norm(x); return np.stack([x, y, np.cross(x, y)], 1)

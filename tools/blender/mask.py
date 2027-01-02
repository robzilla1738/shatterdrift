"""The stone faces of golem and Titan: a landscape of brow, sockets, nose and lips over (x, y), in the golem's own metres; `to` (scales x, y, z, then shifts y, z) carries it to a larger head."""
import numpy as np
import hewn
from hewn import Block
step, rgb = hewn.step, hewn.rgb
bump = lambda d, w: np.exp(-(d/w)**2)
HALF = lambda y: np.interp(y, [1.93, 1.99, 2.10, 2.205, 2.30, 2.45, 2.62, 2.80, 2.98, 3.10], [.075, .098, .142, .172, .205, .262, .304, .312, .290, .262])
TOP = lambda x: np.minimum(3.10-.25*np.abs(x)**1.5, np.where(x > .10, 3.085-(x-.10)*1.05-.02*np.sin(x*70), 9.))  # the left corner is gone
BROW = lambda ax: 2.600+.42*ax-.62*ax*ax
def socket(x, y):
    """0 on the face, 1 in the floor of an eye: a long almond, tilted so that it grieves and judges at once."""
    ax = np.abs(x); u, v = (ax-.146)/.098, (y-2.532-(ax-.146)*.16)/.040; r = np.sqrt(u*u+np.abs(v)**1.6); return step(1.06, .80, r)
RINGS = (.052, .088, .124)
def relief(x, y):
    ax = np.abs(x); z = .672-1.02*ax*ax-.16*np.maximum(0, y-2.72)**1.3-.30*np.maximum(0, 2.30-y)**1.5; br = BROW(ax); up = step(br-.012, br+.022, y)
    z = z+.018*up+.088*np.where(y > br+.03, bump(y-br-.03, .062), 1.)*up*step(.33, .20, ax)**.6-.030*(1-up)*step(2.40, 2.56, y)                 # the brow, a lintel over the eyes
    z -= .125*socket(x, y); w = np.interp(y, [2.30, 2.62], [.060, .030]); n = step(w+.016, w-.004, ax)*step(2.300, 2.318, y)*step(2.68, 2.60, y); z = np.maximum(z, n*(.672+np.interp(y, [2.30, 2.60], [.160, .078])-.35*ax)+(1-n)*-9)  # the nose, straight as a wedge
    ck = y-(2.325+.42*(ax-.06)); z -= .040*step(.0, -.045, ck)*step(.05, .09, ax)*step(2.06, 2.20, y)                                              # planes fall away under the cheekbones
    for c, h in ((2.236, .030), (2.176, .026)): z += h*bump(y-c-.10*ax*ax*3, .019)*step(.125, .07, ax)
    z -= .030*bump(y-2.206, .010)*step(.15, .11, ax); z += .030*bump(y-2.07, .05)*step(.12, .05, ax)                                               # lips, and the chin
    for q in (-.052, -.018, .018, .052): z -= .016*bump(x-q, .0055)*step(2.115, 2.09, y)                                                          # a plaited beard of stone
    t = ax-.150-.018*np.sin((y-2.2)*16); z -= .017*bump(t, .0085)*step(2.475, 2.45, y)*step(2.18, 2.22, y); t = ax-.196-.012*np.sin((y-2.2)*16); z -= .011*bump(t, .006)*step(2.46, 2.44, y)*step(2.28, 2.33, y)
    r = np.hypot(x, y-2.885); z += .016*step(.142, .136, r); [z := z-.018*bump(r-q, .0065) for q in RINGS]; z -= .05*step(.034, .024, r)           # a third eye, in rings like water
    a = np.arctan2(y-2.885, x); z -= .012*bump((a/(2*np.pi)*16+.5) % 1-.5, .13)*step(.090, .094, r)*step(.124, .120, r)
    k = (x-.235)*.80+(y-2.94)*.6; z -= .030*bump(k+.012*np.sin(y*47)+.008*np.sin(y*113), .0075)*step(2.52, 2.58, y)*(x > -.1)                     # cracked once, from the crown to the eye
    return z
class Mask(Block):
    """A stretch of the face between two heights, with thickness behind it."""
    def __init__(s, name, lo, hi, bone, nx=47, ny=60, to=(1, 1, 1, 0, 0), **k):
        s.to = to; kx, ky, kz, oy, oz = to
        P = [(g*HALF(y)*f, y, z) for g in (-1, 1) for y in np.linspace(lo, min(hi, 3.06), 5) for f, z in ((1, .56), (1, .42), (.45, .70))]; super().__init__(name, [(x*kx, y*ky+oy, z*kz+oz) for x, y, z in P], **{'bone': bone, 'seed': 41, 'bevel': 0, 'grain': 9., 'lump': 0., 'chip': 0., 'strike': 0, 'dens': 2.6, **k})
        u = np.linspace(-1, 1, nx); u = np.sign(u)*np.abs(u)**1.08; v = np.linspace(0, 1, ny); U, W = np.meshgrid(u, v); y = lo+(hi-lo)*W; x = U*HALF(y)
        if hi > 3: y = lo+(TOP(x)-lo)*W; x = U*HALF(y)
        z = relief(x, y)+.0045*(hewn.fb(np.stack([x, y, x*0], -1).reshape(-1, 3), 9, 3, 5).reshape(x.shape)*2-1); e = np.minimum(np.minimum(1-np.abs(U), W*(hi-lo)/.3), (1-W)*(hi-lo)/.3); z -= .018*step(.05, 0, e)
        ring = np.concatenate([np.arange(nx), np.arange(1, ny)*nx+nx-1, (ny-1)*nx+np.arange(nx-2, -1, -1), np.arange(ny-2, 0, -1)*nx]); V = np.stack([x, y, z], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(ny-1), np.arange(nx-1), indexing='ij'); i, j = i.ravel(), j.ravel(); q = i*nx+j; F = np.concatenate([np.stack([q, q+1, q+nx+1], 1), np.stack([q, q+nx+1, q+nx], 1)]); m = V[ring].mean(0); n = len(V); B_ = V[ring]*[.93, 1, 0]+[0, m[1]*0, .40]; B_[:, 1] = m[1]+(B_[:, 1]-m[1])*.96; V = np.concatenate([V, B_]); r = np.arange(len(ring)); r1 = np.roll(r, -1); F = np.concatenate([F, np.stack([ring[r], n+r, ring[r1]], 1), np.stack([ring[r1], n+r, n+r1], 1)]); o2 = V[ring][:, :2]-m[:2]; s.V = V*[kx, ky, kz]+[0, oy, oz]; s.F = np.concatenate([F, -np.ones((len(F), 1), int)], 1)
        o_ = o2; uv = np.concatenate([V[:n, :2], V[ring][:, :2]+o_/np.linalg.norm(o_, axis=1, keepdims=True)*.15]); a_ = uv.min(0); ext = np.ptp(uv, 0); s.st = ((uv-a_)/ext)[np.maximum(s.F, 0)]; s.size = (ext[0]*kx, ext[1]*ky)
        s.ink = np.full(len(V), .9); s.X = {'deep': np.concatenate([(.125*socket(x, y)/.125).ravel(), np.zeros(len(ring))]), 'cut': np.concatenate([(relief_cut(x, y)).ravel(), np.zeros(len(ring))])}
        s.pl = np.array([[0, .0, 1, 9.], [1, 0, 0, 9.], [-1, 0, 0, 9.], [0, 1, 0, 99.], [0, -1, 0, 99.]], np.float32)
    def _paint(s, t):
        o = super()._paint(t); kx, ky, kz, oy, oz = s.to; P = (t.P-[0, oy, oz])/[kx, ky, kz]; x, y = P[:, 0], P[:, 1]; d = socket(x, y); g = relief_cut(x, y); c = o[:, :3]; c = c*(1-.80*d)[:, None]+rgb('#120d1e')*(.80*d)[:, None]; c = c*(1-.62*np.clip(g, 0, 1))[:, None]
        hi = step(.004, .012, relief(x, y)-relief(x, y-.014))*(1-d)*step(.03, .0, np.abs(y-BROW(np.abs(x))-.045)); c = np.clip(c*(1+.22*hi)[:, None], 0, 1)
        for L, w in (([(-.150, 2.47), (-.165, 2.40), (-.140, 2.30)], .0035), ([(.150, 2.47), (.165, 2.40), (.140, 2.30)], .0035)):  # a little of the light has leaked and dried
            y_ = np.interp(y, [2.30, 2.47], [0, 1]); q = step(w*1.9, w*.5, np.abs(np.abs(x)-.150-.018*np.sin((y-2.2)*16)))*step(.0, .25, y_)*step(1.02, .98, y_)*y_; c = c*(1-q)[:, None]+rgb('#a273f2')*q[:, None]; o[:, 3] = np.where(q > .6, hewn.LIGHT, o[:, 3])
        o[:, :3] = c; o[:, 4] += -.006*g*ky; return o
def relief_cut(x, y):
    """Where the chisel went in: these lines hold the dark."""
    ax = np.abs(x); r = np.hypot(x, y-2.885); g = sum(bump(r-q, .0075) for q in RINGS)+bump(y-2.206, .009)*step(.15, .11, ax)+bump(ax-.150-.018*np.sin((y-2.2)*16), .009)*step(2.475, 2.45, y)*step(2.18, 2.22, y)+sum(bump(x-q, .006) for q in (-.052, -.018, .018, .052))*step(2.115, 2.09, y)+bump(y-BROW(ax)+.006, .012)*step(.27, .22, ax)*.6; return np.clip(g, 0, 1)

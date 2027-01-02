"""Moonhollow's great boulder: green crystal broken into facets, half drowned in a pale mineral crust that thins to veins. usage: blender-python crystal.py <out.glb>
Vertex colour: R open to the sky, G crust (1) or crystal (0), B a chance for each facet."""
import sys, os
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, '..', 'nature')]
import numpy as np
from sculpt import *
out = sys.argv[1]; F = Field((-5.4, -4.4, -.8), (5.4, 4.4, 5.2), 190, 21); P = F.P
def lobe(c, r, pw=2.3): d = np.abs((F.warp(.5, .28, 3) - np.array(c, np.float32)) / np.array(r, np.float32)); return ((d ** pw).sum(-1) ** (1 / pw) - 1) * min(r)
L = [((-1.5, .1, .4), (2.9, 2.9, 3.55)), ((1.7, -.3, .2), (3.0, 2.7, 3.0)), ((.2, 1.1, .1), (3.3, 2.5, 2.6)), ((-3.2, -.7, 0), (1.7, 1.9, 1.9)), ((3.4, .5, -.1), (1.6, 1.8, 1.7)), ((.4, -1.8, -.2), (2.5, 1.9, 2.1))]
d = None
for c, r in L: q = lobe(c, r); d = q if d is None else smin(d, q, .8)
V, Q = net(F, np.maximum(d, -.55 - P[..., 2]).astype(np.float32)); m = whole(mesh(ground(V, .5), Q)); P = co(m).astype(float); N = nor(m); print('dense', len(P), P.min(0), P.max(0), flush=True)
noise = lambda f, o: F.noise(f, o, P.astype(np.float32)); step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
i1, e1, r1, C1, q1 = cells(P, 1.25, 5, noise, .22); i2, e2, r2, C2, q2 = cells(P, .5, 9, noise, .2); top = P[:, 2].max(); h = P[:, 2] / top
cover = step(.30, .88, h + noise(.33, 4) * .17 + noise(.9, 7) * .08 + (N[:, 2] - .4) * .16)        # how far the crust has come down
open_ = r1[i1, 3] * .5 + .5; wide = .035 + .16 * cover + .9 * np.clip(cover - .48 - open_ * .30, 0, 1) * 2.2 + np.abs(noise(1.6, 12)) * .05
vein = 1 - step(wide * .75, wide * 1.25 + .035, e1); small = (1 - step(.02, .05 + .05 * cover, e2)) * step(-.15, .35, noise(.6, 40) + cover * .5) * .85; crust = np.maximum(vein, small); crust = np.maximum(crust, step(.02, -.06, P[:, 2] - .35 - .2 * noise(.8, 30)) * .5)
face = ((q2 - C2[i2]) * r2[i2, :3]).sum(1) * .17 + ((q1 - C1[i1]) * r1[i1, :3]).sum(1) * .10; fine = np.abs(noise(2.6, 14)) * .03 + noise(1.1, 18) * .05 + noise(5, 24) * .012
lift = crust * (.06 + .10 * cover + fine + .05 * noise(.5, 60)) + (1 - crust) * (face - .10); m.vertices.foreach_set('co', (P + N * lift[:, None]).astype(np.float32).ravel()); m.update()
finish('crystal', m, tris=(30000, 8000, 1400), keep=.45, masks=np.stack([crust, r2[i2, 3] * .5 + .5], 1)); export(out)

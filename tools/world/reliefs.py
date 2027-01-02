"""Carved reliefs for the walls of Moonhollow: four panels in one picture. usage: python reliefs.py public/world/reliefs.webp
Each is a height field drawn from plain shapes, then weathered. Red and green hold the slopes, blue the height (0 = deepest groove, where light may run)."""
import sys
import numpy as np
from PIL import Image
S, OVER = 512, 2
N = S * OVER
ax = (np.arange(N) + .5) / N * 2 - 1
X, Y = np.meshgrid(ax, -ax)  # -1..1, Y up
rng = np.random.default_rng(5)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(f, o=4):
    out = np.zeros((N, N)); amp = 1; tot = 0
    for k in range(o):
        n = int(f * 2 ** k) + 2; g = rng.random((n, n)); u = (X + 1) / 2 * (n - 1.001); v = (Y + 1) / 2 * (n - 1.001); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
        out += amp * ((g[j, i] * (1 - a) + g[j, i + 1] * a) * (1 - b) + (g[j + 1, i] * (1 - a) + g[j + 1, i + 1] * a) * b); tot += amp; amp *= .5
    return out / tot
def seg(ax_, ay, bx, by, x=X, y=Y):
    dx, dy = bx - ax_, by - ay; t = np.clip(((x - ax_) * dx + (y - ay) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1); return np.hypot(x - ax_ - dx * t, y - ay - dy * t), t
def smax(a, b, k=.06): h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h)
def G(h, s):  # gaussian blur, edges held
    r = int(s * 3) + 1; k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum(); h = np.pad(h, r, mode='edge'); f = np.fft.rfft2(h); q = np.zeros(h.shape); q[:2 * r + 1, :2 * r + 1] = np.outer(k, k); q = np.roll(q, (-r, -r), (0, 1)); return np.fft.irfft2(f * np.fft.rfft2(q), h.shape)[r:-r, r:-r]
class Panel:
    def __init__(s): s.h = np.full((N, N), .30)
    def line(s, d, w, deep=.3): s.h -= deep * (1 - ss(w * .45, w, d)); return s            # a groove
    def limb(s, ax_, ay, bx, by, r0, r1, high=.35):                                        # a rounded bar
        d, t = seg(ax_, ay, bx, by); r = r0 + (r1 - r0) * t; q = np.clip(1 - (d / r) ** 2, 0, 1); s.h = smax(s.h, np.where(d < r, .30 + high * np.sqrt(q), 0), .03); return s
    def bump(s, cx, cy, rx, ry, high, rot=0, base=.30):
        c, k = np.cos(rot), np.sin(rot); x, y = (X - cx) * c + (Y - cy) * k, (Y - cy) * c - (X - cx) * k; q = 1 - (x / rx) ** 2 - (y / ry) ** 2; s.h = smax(s.h, np.where(q > 0, base + high * np.sqrt(np.clip(q, 0, 1)), 0), .05); return s
    def dent(s, cx, cy, rx, ry, deep, rot=0):
        c, k = np.cos(rot), np.sin(rot); x, y = (X - cx) * c + (Y - cy) * k, (Y - cy) * c - (X - cx) * k; s.h -= deep * np.exp(-((x / rx) ** 2 + (y / ry) ** 2) * 1.6); return s
    def frame(s):
        """An arched niche: raised border, two fillets, a band of signs between them."""
        r = np.where(Y > .1, np.hypot(X, (Y - .1) * 1.02), np.abs(X)); e = np.maximum(r, -Y * .92)  # distance measure, .90 = outer edge
        s.h = np.where(e > .70, .52, s.h); s.line(np.abs(e - .70), .016, .22).line(np.abs(e - .86), .014, .22)
        s.h = np.where(e > .90, .52 + .12 * ss(.9, .95, e), s.h); a = np.where(Y > .1, np.arctan2(Y - .1, X), 0); run = np.where(Y > .1, (a - np.pi / 2) * .78, np.where(Y > -.72, np.sign(X) * -(np.pi / 2 * .78 + .1 - Y), X + 9)); k = run / .125; c = np.floor(k); u = (k - c - .5) * .125; v = e - .78; h1 = np.sin(c * 12.9) * 43758.5 % 1; h2 = np.sin(c * 78.2) * 43758.5 % 1; on = (e > .72) & (e < .84)
        g = np.full((N, N), 9.); g = np.minimum(g, np.where(h1 < .35, np.abs(np.hypot(u, v) - .028), 9)); g = np.minimum(g, np.where((h1 > .25) & (h1 < .7), np.abs(u) + 9 * (np.abs(v) > .042), 9)); g = np.minimum(g, np.where(h2 < .5, np.abs(v - (h2 - .25) * .09) + 9 * (np.abs(u) > .038), 9)); g = np.minimum(g, np.where(h1 > .62, np.abs(np.abs(u) + np.abs(v) - .036), 9))
        s.line(np.where(on, g, 9), .0095, .26); return s
    def done(s, worn=.5):
        h = G(s.h, 1.6 * OVER / 2); n = noise(7, 5); crack = np.abs(noise(3, 4) - .5); h = h * (1 - .22 * ss(.45, .8, n) * worn) + .05 * (noise(40, 3) - .5) - .11 * (1 - ss(0, .008, crack)) * ss(.52, .66, noise(2, 2)); gone = ss(.60, .72, noise(4, 4)) * worn; h = h * (1 - gone * .7) + gone * .7 * G(h, 12); return np.clip(h, 0, 1)
def star(p, cx, cy, r, rays=16, deep=.3):
    a = np.arctan2(Y - cy, X - cx); d = np.hypot(X - cx, Y - cy)
    for k in range(rays):
        q = k / rays * 2 * np.pi + np.pi / 2; L = r * (3.1 if k % 4 == 0 else 2.2 if k % 2 == 0 else 1.7); p.line(seg(cx + np.cos(q) * r * 1.25, cy + np.sin(q) * r * 1.25, cx + np.cos(q) * L, cy + np.sin(q) * L)[0], .013 if k % 2 == 0 else .009, deep)
    p.bump(cx, cy, r, r, .34); p.line(np.abs(d - r * 1.06), .012, .25)
    for k in range(8): q = k / 8 * 2 * np.pi; p.line(seg(cx, cy, cx + np.cos(q) * r * .8, cy + np.sin(q) * r * .8)[0], .009, .2)
# 1  hands that hold the star
def hands():
    p = Panel(); star(p, 0, .30, .13)
    for s in (-1, 1):
        p.limb(s * .30, -.95, s * .31, -.42, .15, .125); p.bump(s * .32, -.27, .155, .20, .36, rot=s * -.12)
        for k, (x0, y0, x1, y1, x2, y2, r) in enumerate([(.24, -.12, .20, .06, .135, .15, .040), (.315, -.10, .33, .14, .275, .29, .045), (.385, -.12, .44, .12, .40, .29, .043), (.445, -.18, .535, .03, .525, .20, .037)]): p.limb(s * x0, y0, s * x1, y1, r, r * .95, .30).limb(s * x1, y1, s * x2, y2, r * .97, r * .7, .30).line(seg(s * (x1 - r), y1, s * (x1 + r), y1)[0], .008, .10)
        p.limb(s * .20, -.27, s * .115, -.10, .05, .038, .30)
        for y in (-.50, -.56, -.80): p.line(np.where(np.abs(X - s * .305) < .16, np.abs(Y - y + .05 * (X * s - .3) ** 2), 9), .010, .2)
        p.line(np.where(np.abs(X - s * .305) < .145, np.abs(np.abs(((X * 9) % 1) - .5) * .11 + Y + .70), 9), .010, .2)
    for y in (-.90, -.965): p.line(np.where(np.abs(X) < .17, np.abs(Y - y), 9), .010, .2)
    return p.frame().done()
# 2  the broken moon over water
def moon():
    p = Panel(); cx, cy, R = -.03, .22, .37; d = np.hypot(X - cx, Y - cy); jag = .05 * (noise(9, 3) - .5) * 2; d2 = np.hypot(X - cx - .22, Y - cy - .05) + jag; on = (d < R) & (d2 > .33); p.h = np.where(on, .42 + .22 * np.sqrt(np.clip(1 - (d / R) ** 2, 0, 1)) + .05 * noise(14, 2), p.h); p.line(np.where(d2 < .36, np.abs(d - R), 9), .010, .16)
    for k in range(13): t = k / 12; a = .9 - t * 1.5 + rng.random() * .3; q = .12 + rng.random() * .34; r = .034 * (1 - t * .4) * (.5 + rng.random()); p.bump(cx + .16 + np.cos(a) * q, cy + .04 + np.sin(a) * q, r * 1.5, r, .30, rot=rng.random() * 3)
    for r in (.47, .53): p.line(np.where(Y > -.36, np.abs(d - r), 9), .009, .26)
    for k in range(24): a = k / 24 * 2 * np.pi; p.line(seg(cx + np.cos(a) * .485, cy + np.sin(a) * .485, cx + np.cos(a) * .515, cy + np.sin(a) * .515)[0], .009, .24)
    for k in range(6): y = -.40 - k * .085; w = np.sin(X * (15 - k) + k * 1.7) * .020 * (1 + k * .2); p.h += .07 * ss(.05, 0, np.abs(Y - y - w)) ; p.line(np.where(np.abs(X) < .7, np.abs(Y - y - w - .035), 9), .010, .22)
    return p.frame().done()
# 3  the titan asleep
def face():
    p = Panel(); p.bump(0, .04, .43, .72, .40).bump(0, -.34, .29, .34, .41)
    for s in (-1, 1): p.limb(s * .05, .135, s * .22, .19, .060, .062, .52).limb(s * .22, .19, s * .37, .11, .062, .030, .50).dent(s * .185, .045, .12, .065, .24).dent(s * .15, -.27, .10, .03, .07, rot=s * 1.1).bump(s * .185, .045, .095, .045, .44).line(np.where(np.abs(X - s * .185) < .10, np.abs(Y - .025 + .12 * ((X - s * .185) * 8) ** 2 * .1), 9), .010, .22).bump(s * .25, -.13, .15, .17, .455, rot=s * .5).limb(s * .09, -.60, s * .16, -.95, .07, .03, .36).limb(s * .20, -.52, s * .34, -.92, .07, .03, .34).limb(s * .31, -.38, s * .50, -.80, .06, .025, .32)
    p.limb(0, .20, 0, -.13, .050, .085, .58).bump(0, -.16, .105, .055, .60).limb(0, -.60, 0, -1, .075, .03, .38).bump(0, -.335, .15, .035, .46).bump(0, -.40, .12, .038, .47).line(np.where(np.abs(X) < .15, np.abs(Y + .366 - .25 * X * X), 9), .011, .26)
    for s in (-1, 1):
        for k in range(4): p.line(seg(s * (.05 + k * .10), .30 + k * .01, s * (.07 + k * .135), .66 - k * .07)[0], .010, .15)
        for k in range(7): f = ss(-.45, -.9, Y); p.line(np.where(Y < -.44, np.abs(X - s * (.045 + k * .075) * (1 + f * .35) - .012 * np.sin(Y * 24 + k)), 9), .008, .11)
        t = np.linspace(0, 1, 9)  # a horn sweeping round the brow
        for a, b in zip(t[:-1], t[1:]): f = lambda q: (s * (.30 + .30 * np.sin(q * 2.2)), .42 + .17 * np.sin(q * 3.0) - .42 * q * q); p.limb(*f(a), *f(b), .085 * (1 - a * .8), .085 * (1 - b * .8), .40).line(seg(f(b)[0] - s * .05, f(b)[1] - .03, f(b)[0] + s * .05, f(b)[1] + .03)[0], .006, .12)
    p.bump(0, .46, .06, .085, .52); p.line(np.abs(np.hypot(X, (Y - .46) * .75) - .085), .010, .26); return p.frame().done()
# 4  the tree that binds the land
def tree():
    p = Panel()
    def grow(x, y, a, L, r, n, down=False):
        if n == 0 or r < .006: return
        b = a + rng.normal(0, .10); mx, my = x + np.cos(a) * L * .55, y + np.sin(a) * L * .55; ex, ey = mx + np.cos(b) * L * .5, my + np.sin(b) * L * .5
        p.limb(x, y, mx, my, r, r * .88, .22 + r * 2.2).limb(mx, my, ex, ey, r * .88, r * .74, .22 + r * 2.2)
        for s in (-1, 1): grow(ex, ey, b + s * (.40 + rng.random() * .22), L * (.76 + rng.random() * .08), r * .70, n - 1, down)
    grow(-.005, -.34, np.pi / 2, .30, .085, 6); p.limb(0, -.45, 0, -.3, .12, .085, .42)
    for a, L in ((-2.55, .26), (-2.05, .22), (-1.57, .2), (-1.09, .22), (-.59, .26)): grow(.03 * np.cos(a), -.42, a, L, .05, 4, True)
    R = np.hypot(X, Y - .16)
    for k in range(26): a = k / 26 * 2 * np.pi; r = .56 + .015 * (k % 2); p.bump(np.cos(a) * r, .16 + np.sin(a) * r * .9, .026, .012, .30, rot=a)
    p.line(np.where(Y > -.3, np.abs(R - .63), 9), .010, .22); return p.frame().done()
def pack(h):
    h = h.reshape(S, OVER, S, OVER).mean((1, 3)); gy, gx = np.gradient(h); k = 16.; return np.stack([np.clip(.5 - gx * k * .5, 0, 1), np.clip(.5 + gy * k * .5, 0, 1), h], -1)
if __name__ == '__main__':
    a = [pack(f()) for f in (moon, tree, face, hands)]; m = np.concatenate([np.concatenate(a[:2], 1), np.concatenate(a[2:], 1)], 0); im = Image.fromarray((m * 255 + .5).astype(np.uint8)); im.save(sys.argv[1], quality=86, method=6)
    if len(sys.argv) > 2: n = np.stack([m[..., 0] * 2 - 1, m[..., 1] * 2 - 1, np.full(m.shape[:2], .55)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); l = np.clip(n @ np.array([-.5, .6, .62]), 0, 1) * (.35 + m[..., 2]); Image.fromarray((np.clip(l, 0, 1) * 255).astype(np.uint8)).save(sys.argv[2])

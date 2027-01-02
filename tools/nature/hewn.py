"""Draws the broken faces of rock: a tiling map of flat chipped planes with cracks between them, all made here from numbers. usage: python hewn.py <out folder>
R,G = tangent normal of the planes; B = where it is broken (0 deep crack, 0.5 plain face, 1 worn bright edge). The night's stones lay it over their own surface (stone.ts, `hewn`)."""
import sys, os, numpy as np
from PIL import Image
N = 768; rs = np.random.RandomState(11); yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N
def noise(f, o=4, seed=0):
    r = np.random.RandomState(seed); k = np.fft.fftfreq(N, 1 / N); R = np.hypot(*np.meshgrid(k, k)); w = np.exp(-(np.log2(np.maximum(R, .5) / f) / 1.1) ** 2) + (R > f) * (f / np.maximum(R, 1)) ** 1.7 * (o > 2)
    a = np.real(np.fft.ifft2(np.fft.fft2(r.randn(N, N)) * w)); return ((a - a.mean()) / a.std()).astype(np.float32)
def cells(nx, ny, tilt, drop, seed, warp, skew=0.0):
    """Slabs in rough courses: each a plane with its own lean and depth. Gives height and the distance to the nearest break."""
    r = np.random.RandomState(seed); soft = lambda a: noise(3, 2, a) * .5 + noise(11, 2, a + 50) * .10 + noise(38, 2, a + 60) * .022; x = (xx + warp * soft(seed)) * nx; y = (yy + warp * soft(seed + 2)) * ny
    jx, jy, a, b, h = [r.rand(ny, nx).astype(np.float32) for _ in range(5)]; d1 = np.full((N, N), 9e9, np.float32); d2 = d1.copy(); H = np.zeros((N, N), np.float32); ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    P = []
    for dj in (-2, -1, 0, 1, 2):
        for di in (-2, -1, 0, 1, 2):
            i, j = ix + di, iy + dj; u, v = i % nx, j % ny; px = x - (i + .5 + (jx[v, u] - .5) * .85 + .5 * (v % 2)); py = y - (j + .5 + (jy[v, u] - .5) * .7); d = np.maximum(np.abs(px + skew * py) * .95, np.abs(py) * 1.05) * .62 + np.hypot(px, py) * .38
            g = h[v, u] * drop + (a[v, u] - .5) * tilt * px + (b[v, u] - .5) * tilt * py; m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); H = np.where(m, g, H); d1 = np.minimum(d1, d)
    return H, (d2 - d1)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
H1, e1 = cells(3, 4, 2.3, .5, 5, .034, .3); H2, e2 = cells(6, 9, 2.6, .5, 9, .018, -.45); H3, e3 = cells(15, 19, 2.2, .4, 21, .009, .35)
some = ss(-.5, .7, noise(4, 2, 77)); few = ss(.1, .9, noise(6, 2, 78))  # not every face is broken small
deep = (1 - ss(0, .055, e1)) * ss(-1.3, -.2, noise(6, 2, 70)); mid = (1 - ss(0, .05, e2)) * some; fine = (1 - ss(0, .06, e3)) * few
H = H1 * .9 + H2 * .33 * some + H3 * .075 * few + noise(48, 2, 31) * .0035 + noise(8, 2, 33) * .012 - deep * .34 - mid * .11 - fine * .02
sm = lambda a, s: np.real(np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (np.fft.fftfreq(N)[:, None] ** 2 + np.fft.fftfreq(N)[None] ** 2)))).astype(np.float32)
H = sm(H, 1.0); k = N / 7.5; gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * .5 * k * .42; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * .5 * k * .42; l = np.sqrt(gx ** 2 + gy ** 2 + 1)
bump = H - sm(H, 9); edge = np.clip(bump / bump.std() * .16, 0, .4) * (1 - np.clip(deep + mid, 0, 1)); tone = .5 + edge - np.clip(-bump / bump.std() * .11, 0, .3) - deep * .5 - mid * .33 - fine * .16
im = np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, np.clip(tone, 0, 1)], -1); f = f'{sys.argv[1]}/hewn.webp'; Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=86, method=6); print(os.path.getsize(f) // 1000, 'kB')

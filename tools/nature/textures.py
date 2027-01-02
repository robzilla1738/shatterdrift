"""Paints CC0 photo surfaces into the game's tiling surface maps. usage: python textures.py <folder of Poly Haven 2k maps> <out folder>
R,G = tangent normal; B = tone (light and shade without hue, soot in the cracks). The hue comes from the shader's palette, so every stone in the world agrees."""
import sys, os, numpy as np
from PIL import Image
src, out = sys.argv[1:3]; N = 1024; os.makedirs(out, exist_ok=True)
def load(a, m, n=N, mode='RGB'): return np.asarray(Image.open(f'{src}/{a}/{m}.jpg').convert(mode).resize((n, n), Image.LANCZOS), np.float32) / 255
def box(a, r):
    for ax in (0, 1):
        p = np.concatenate([a.take(range(-r - 1, 0), ax), a, a.take(range(0, r), ax)], ax); c = np.cumsum(p, ax, dtype=np.float64); n = a.shape[ax]
        a = ((c.take(range(2 * r + 1, 2 * r + 1 + n), ax) - c.take(range(0, n), ax)) / (2 * r + 1)).astype(np.float32)
    return a
def paint(a, r=3, sharp=8):
    """Kuwahara in eight directions: flat strokes, kept edges."""
    k = r; l = a if a.ndim == 2 else a.mean(-1); m = box(a, k); v = np.maximum(box(l * l, k) - box(l, k) ** 2, 0) + 1e-5; num = 0; den = 0
    for i in range(8):
        dx, dy = round(np.cos(i * np.pi / 4) * (k + 1)), round(np.sin(i * np.pi / 4) * (k + 1)); w = np.roll(v, (dy, dx), (0, 1)) ** (-sharp / 2)
        num = num + np.roll(m, (dy, dx), (0, 1)) * (w if a.ndim == 2 else w[..., None]); den = den + w
    return num / (den if a.ndim == 2 else den[..., None])
def norm01(a, lo=2, hi=98): p, q = np.percentile(a, [lo, hi]); return np.clip((a - p) / (q - p), 0, 1)
def flat(a, r=160): return a - box(a, r) + a.mean()
def make(name, a, r=4, bump=1.0, lift=0.5, q=90, n=N, mix=0.35):
    d = load(a, 'Diffuse', n) ** 2.2; ao = load(a, 'AO', n, 'L'); h = load(a, 'Displacement', n, 'L'); nm = load(a, 'nor_gl', n) * 2 - 1
    lum = np.sqrt(d @ np.array([.3, .55, .15], np.float32)); t = norm01(flat(lum)) * (1 - mix) + norm01(flat(h)) * mix
    t = paint(paint(t, r), max(2, r - 1)); t = norm01(t) * (0.45 + 0.55 * paint(ao, 2)); t = norm01(t, .5, 99.5) ** (np.log(lift) / np.log(np.median(norm01(t, .5, 99.5))))
    nn = np.stack([paint(nm[..., i], r) for i in (0, 1)], -1) * bump; im = np.concatenate([np.clip(nn * .5 + .5, 0, 1), t[..., None]], -1)
    Image.fromarray((im * 255 + .5).astype(np.uint8)).save(f'{out}/{name}.webp', quality=q, method=6); print(name, os.path.getsize(f'{out}/{name}.webp') // 1000, 'kB', flush=True)
make('rock', 'dark_rock_02', 4, 1.3, .55); make('face', 'rock_face_03', 4, 1.3, .55); make('dirt', 'forest_ground_04', 3, 1.0, .5); make('turf', 'sparse_grass', 3, .9, .5, 86)
make('pebble', 'river_small_rocks', 3, 1.2, .5); make('bark', 'pine_bark', 2, 1.3, .5, n=512)

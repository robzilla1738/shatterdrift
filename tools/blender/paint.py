"""Paints parts by rule at every texel, as a hand would: base tone, light from above, cool shade in hollows, worn bright edges, ink in the seams. Packs everything into one picture."""
import io, math, subprocess, tempfile, os
import numpy as np
from mathutils import Vector
from body import neighbours, smooth, normals, bvh
from lib import mix, step, noise, fbm, cells, rgb, unit, V3

class Texels:
    """What a painter may read, one row per texel: P place, N normal, st 0..1, m metres from the piece's corner, size, ao 0 dark..1 open, hol (+) hollow or (-) ridge, x['name'] per-vertex numbers."""
def line(x, w, soft=.35): """1 on a line of half-width w (same unit as x), 0 off it."""; return 1-step(w*(1-soft), w*(1+soft), np.abs(x))
def over(c, k, a): """Lay colour k over c by amount a."""; return c+(np.asarray(k)-c)*np.asarray(a)[..., None]
def shade(c, k): """Multiply lightness, hue sliding cool in the dark and warm in the light."""; k = np.asarray(k)[..., None]; return np.clip(c*k*np.where(k < 1, 1+(1-k)*V3(-.10, -.02, .16), 1+(k-1)*V3(.06, .02, -.10)), 0, 1)
def cloth(t, base, light=1., fold=1., brush=.07, seed=0):
    """Soft drawn cloth: folds and hollows cool and dark, ridges lifted, brush patches, a little weave."""
    base = rgb(base) if isinstance(base, str) else base; n = fbm(t.P*[1, .55, 1], 9, 3, seed)-.5; h = np.clip(t.hol*fold, -1, 1); k = 1+n*2*brush+np.where(h > 0, -.42*h, -.30*h); k = k*mix(.74, 1.06, t.ao)*(1+.06*t.N[:, 1])*light; k += (noise(t.P, 420, seed)-.5)*.035; return shade(np.broadcast_to(base, t.P.shape), k)
def leather(t, base, seed=0, wear=.35):
    base = rgb(base) if isinstance(base, str) else base; n = fbm(t.P, 14, 4, seed)-.5; g = cells(t.P, 170, seed)[1]; h = np.clip(t.hol, -1, 1); k = 1+n*.34-.06*(1-step(0, .14, g))+np.where(h > 0, -.45*h, -.35*h); k *= mix(.66, 1.05, t.ao); c = shade(np.broadcast_to(base, t.P.shape), k); e = np.clip(t.x.get('edge', 0*n), 0, 1)*step(.3, .62, noise(t.P, 46, seed+3)+.25); return over(c, np.clip(base*1.75+.05, 0, 1), e*wear)
def metal(t, base, seed=0, wear=.8, tarnish='#39414f', bands=1.):
    """Steel or gold as drawn: a sky band and a dark horizon band painted in, bright chipped edges, grime in the hollows."""
    base = rgb(base) if isinstance(base, str) else base; n = fbm(t.P, 11, 4, seed)-.5; s = t.N[:, 1]*.8+n*.35; k = 1+bands*(.26*step(.18, .30, s)-.20*step(-.02, -.14, s)*1.0-.12*line(s-.12, .07)+.16*line(s-.52, .09)); k = k*mix(.55, 1.04, t.ao)*(1+.16*n); scr = line(np.sin(t.P@V3(310, 190, 70)+n*16), .02)*step(.62, .7, noise(t.P, 30, seed+9)); k -= .10*scr; h = np.clip(t.hol, 0, 1); c = shade(np.broadcast_to(base, t.P.shape), k); c = over(c, rgb(tarnish), np.clip(h*.8+.35*step(.58, .75, fbm(t.P, 23, 3, seed+4)), 0, .7)*.5); e = np.clip(t.x.get('edge', 0*n), 0, 1); return over(c, mix(base, V3(1, .955, .86), .55), e*wear*step(.22, .5, noise(t.P, 60, seed+2)+.2))
def stone(t, base, seed=0, moss=None):
    base = rgb(base) if isinstance(base, str) else base; n = fbm(t.P, 16, 5, seed)-.5; d, e, i = cells(t.P+(n[:, None])*.02, 26, seed); k = (1+n*.5+(i-.5)*.12)*mix(.55, 1.06, t.ao)*(1+.13*t.N[:, 1])-.35*(1-step(0, .07, e))*step(.35, .6, noise(t.P, 12, seed+5)); c = shade(np.broadcast_to(base, t.P.shape), k); g = np.clip(t.x.get('edge', 0*n), 0, 1); c = over(c, np.clip(base*1.5+.07, 0, 1), g*.75*step(.2, .5, noise(t.P, 70, seed+1)+.2))
    if moss is not None: c = over(c, rgb(moss)*(.8+.5*noise(t.P, 150, seed))[:, None], step(.52, .6, fbm(t.P, 20, 4, seed+7)+.14*t.N[:, 1])*.85)
    return c
def crystal(t, deep, body, tip, seed=0):
    a = t.x.get('tip', t.st[:, 1]); f = np.abs(unit(t.N)@unit(V3(.35, .5, .8))); n = fbm(t.P, 26, 3, seed)-.5; c = mix(rgb(deep), rgb(body), step(0, .65, a+n*.3)[:, None]); c = mix(c, rgb(tip), (step(.55, 1.02, a+n*.25)*.9)[:, None]); c = shade(c, .82+.42*step(.45, .75, f)+.2*n); d, e, i = cells(t.P, 75, seed); return over(c, rgb(tip), .55*line(e, .05)*step(.5, .7, noise(t.P, 20, seed+2)))
def glow(t, deep, body, core, seed=0, f=70):
    d, e, i = cells(t.P, f, seed); c = mix(rgb(body), rgb(core), step(.55, .05, d)[:, None]*.9); return over(c, rgb(deep), step(.16, .02, e)*.85)
def hair(t, base, sheen, seed=0, rootdark=.55):
    a = t.x.get('along', t.st[:, 1]); s = t.st[:, 0]; n = noise(np.stack([s*34, a*2.2+t.x.get('piece', a*0)*7, a*0], 1), 1, seed); k = mix(rootdark, 1.1, step(0, .55, a))*(.78+.5*n)*mix(.7, 1.03, t.ao); c = shade(np.broadcast_to(rgb(base), t.P.shape), k); return over(c, rgb(sheen), (line(a-.34-.10*(n-.5), .05)*.75+.35*line(a-.62-.1*(n-.5), .03))*step(.3, .6, n))

# ---- the sheet ---------------------------------------------------------------------------------------------------
def occlusion(parts, rays=40, far=.22, skip=()):
    """Per-vertex openness of the whole figure, and how hollow or ridged each place is."""
    V, F, n = [], [], 0
    for p in parts:
        if p.name in skip: continue
        V.append(p.V); F.append(p.tris()+n); n += len(p.V)
    T = bvh(np.concatenate(V), np.concatenate(F)); g = np.random.default_rng(3); i = np.arange(rays)+.5; z = np.sqrt(1-i/rays); a = i*2.399963; D = np.stack([np.sqrt(1-z*z)*np.cos(a), np.sqrt(1-z*z)*np.sin(a), z], 1)
    for p in parts:
        if p.share is not None: continue
        N = p.N(); o = np.zeros(len(p.V)); x = unit(np.cross(N, np.where(np.abs(N[:, :1]) < .8, [[1., 0, 0]], [[0, 1., 0]]))); y = np.cross(N, x)
        for k in range(len(p.V)):
            d = x[k]*D[:, :1]+y[k]*D[:, 1:2]+N[k]*D[:, 2:]; q = Vector(p.V[k]+N[k]*.0025); h = 0.
            for r in d: _, _, _, e = T.ray_cast(q, Vector(r), far); h += 0 if e is None else (1-e/far)**.6
            o[k] = 1-h/rays
        W, inv = weld(p.V); E = neighbours(inv[np.where(p.F >= 0, p.F, p.F[:, :1])], len(W)); E = E[E[:, 0] != E[:, 1]]; ao = np.zeros(len(W)); c = np.bincount(inv); np.add.at(ao, inv, o); ao /= c; p.ao = smooth(ao, E, 1, .5)[inv] if len(E) else o
        Nw = np.zeros((len(W), 3)); np.add.at(Nw, inv, N); Nw = unit(Nw); M = smooth(W, E, 1, 1.) if len(E) else W; L = np.ones(len(W))*1e-4; l = np.linalg.norm(W[E[:, 0]]-W[E[:, 1]], axis=1); deg = np.maximum(np.bincount(E.ravel(), minlength=len(W)), 1); s = np.zeros(len(W)); np.add.at(s, E[:, 0], l); np.add.at(s, E[:, 1], l); L = np.maximum(s/deg, 1e-4)
        h = ((M-W)*Nw).sum(1)/L*3.2; p.hol = np.clip(smooth(h, E, 1, .4) if len(E) else h, -1, 1)[inv]
    return T
def weld(V, e=1e5): q = np.round(V*e).astype(np.int64); u, i, v = np.unique(q, axis=0, return_index=True, return_inverse=True); return V[i], v.ravel()
def pack(R, W):
    """Shelf packing of (w, h) rectangles into width W: places and height used."""
    o = np.argsort([-h for _, h in R]); x = y = row = 0; at = [None]*len(R)
    for i in o:
        w, h = R[i]
        if x+w > W: x = 0; y += row; row = 0
        at[i] = (x, y); x += w; row = max(row, h)
    return at, y+row
def raster(st, tri, w, h):
    """For a unit-square chart: triangle index and barycentrics at each covered texel, with gutter filled from the nearest."""
    idx = np.full((h, w), -1); bc = np.zeros((h, w, 3)); Q = st*[w, h]-.5
    for k, t in enumerate(Q):
        x0, y0 = np.maximum(np.floor(t.min(0)-.5).astype(int), 0); x1, y1 = np.minimum(np.ceil(t.max(0)+.5).astype(int)+1, (w, h)); 
        if x1 <= x0 or y1 <= y0: continue
        (ax, ay), (bx, by), (cx, cy) = t; d = (bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
        if abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); b = ((X-ax)*(cy-ay)-(cx-ax)*(Y-ay))/d; c = ((bx-ax)*(Y-ay)-(X-ax)*(by-ay))/d; a = 1-b-c; m = (a > -.02)&(b > -.02)&(c > -.02); s = idx[y0:y1, x0:x1]; m &= (s < 0)|((a >= 0)&(b >= 0)&(c >= 0)); s[m] = k; bc[y0:y1, x0:x1][m] = np.stack([a, b, c], -1)[m]
    return idx, np.clip(bc, 0, 1)
def spread(img, mask, n=12):
    """Bleeds colour outward so smaller copies of the picture stay clean."""
    for _ in range(n):
        if mask.all(): break
        s = np.zeros_like(img); c = np.zeros(mask.shape)
        for a, b in ((0, 1), (0, -1), (1, 0), (-1, 0)): m = np.roll(mask, (a, b), (0, 1)); s += np.roll(img, (a, b), (0, 1))*m[..., None]; c += m
        g = (~mask)&(c > 0); img[g] = s[g]/c[g][:, None]; mask = mask|g
    return img
def sheet(parts, size=2048, over_=2, pad=6, aspect=1.):
    """Lays every part's chart in one picture, paints it at `over_` times the size and writes part.uv (per corner). Returns the picture (H, W, 3) 0..1."""
    from lib import unwrap
    own = []; [unwrap(p) for p in parts if p.st is None]
    for p in parts:
        if p.share is None: own.append(p)
    lo, hi = 50., 9000.; H = int(size*aspect)
    def rects(s): return [(int(min(p.size[0]*p.dens*s, size-2*pad))+2*pad+2, int(min(p.size[1]*p.dens*s, H-2*pad))+2*pad+2) for p in own]
    for _ in range(26): m = (lo+hi)/2; lo, hi = (m, hi) if pack(rects(m), size)[1] <= H else (lo, m)
    R = rects(lo); at, used = pack(R, size); print(f'sheet: {lo:.0f} texels per metre, {used}/{H} rows, {len(own)} charts'); img = np.zeros((H*over_, size*over_, 3), np.float32); mask = np.zeros(img.shape[:2], bool)
    for p, (w, h), (x, y) in zip(own, R, at):
        iw, ih = w-2*pad, h-2*pad; p.uv = (p.st*[iw, ih]+[x+pad, y+pad])/[size, H]; tr = np.concatenate([p.F[:, :3], p.F[p.F[:, 3] >= 0][:, [0, 2, 3]]]); st = np.concatenate([p.st[:, :3], p.st[p.F[:, 3] >= 0][:, [0, 2, 3]]]); W, H2 = iw*over_, ih*over_; o_ = np.argsort(-p.X['top'][tr].mean(1)) if 'top' in p.X else np.arange(len(tr)); idx, bc = raster(st[o_], tr[o_], W, H2); tr, st = tr[o_], st[o_]; m = idx >= 0
        if not m.any(): continue
        T = tr[idx[m]]; b = bc[m]; pick = lambda X: (X[T]*b.reshape(b.shape+(1,)*(X.ndim-1))).sum(1); t = Texels(); t.P = pick(p.V); t.N = unit(pick(p.N())); t.st = (st[idx[m]]*b[..., None]).sum(1); t.m = t.st*p.size; t.size = np.array(p.size); t.ao = pick(p.ao) if hasattr(p, 'ao') else np.ones(len(T)); t.hol = pick(p.hol) if hasattr(p, 'hol') else np.zeros(len(T)); t.x = {k: pick(v) for k, v in p.X.items()}; t.tex = 1/(lo*p.dens)
        if getattr(p, 'segs', None) is not None and len(p.segs):  # worn edges of a cut piece: how near the nearest one is
            d2 = np.full(len(T), 1e9); A_ = p.segs[:, 0]; B_ = p.segs[:, 1]-A_
            for q, v in zip(A_, B_): w = t.P-q; u = np.clip(w@v/max(v@v, 1e-12), 0, 1)[:, None]; w = w-u*v; np.minimum(d2, (w*w).sum(1), out=d2)
            t.x['edge'] = np.clip(1-np.sqrt(d2)/.011, 0, 1)
        if 'piece' in p.X: t.x['piece'] = p.X['piece'][T[:, 0]]
        c = p.paint(t); ox, oy = (x+pad)*over_, (y+pad)*over_; img[oy:oy+H2, ox:ox+W][m] = c; mask[oy:oy+H2, ox:ox+W] |= m
    for p in parts:
        if p.share is not None: u = p.share.uv; p.uv = np.where(p.F[:, 3:, None] >= 0, u[:, [3, 2, 1, 0]], u[:, [2, 1, 0, 3]]) if getattr(p, 'flipped', False) else u
    img = spread(img, mask, pad*over_); return img.reshape(H, over_, size, over_, 3).mean((1, 3))
def save(img, path, q=90):
    import bpy; raw = (np.clip(img, 0, 1)*255+.5).astype(np.uint8); f = tempfile.mktemp('.raw'); raw.tofile(f); subprocess.run(['python3', '-c', f'import sys;from PIL import Image;Image.frombytes("RGB",({raw.shape[1]},{raw.shape[0]}),open(sys.argv[1],"rb").read()).save(sys.argv[2],quality={q},method=6)', f, path], check=True); os.remove(f); return path

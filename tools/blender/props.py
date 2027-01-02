"""Things on the ground: relic, shard, anvil, well stones, the Crown, shrines and camp stones. OUT=folder python props.py [names...] -> OUT/props_raw.glb and OUT/props_n.webp. Then pack.mjs (see docs/HEROES.md)."""
import os, sys, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import hewn as hw
from hewn import Block, tablet, prism, turn, SLATE, PALE, V3, goldwork, shard, sward, scatter, vine
OUT = os.environ.get('OUT', '/tmp'); only = [a for a in sys.argv[1:] if a != 'x']; size = int(os.environ.get('SIZE', 2048)); G = {}
def prop(f):
    if not only or any(f.__name__.startswith(o) for o in only): G[f.__name__] = [q for p in f() for q in (p if isinstance(p, list) else [p])]
    return f
def gold(name, P, *at, seed=0, f=1., **k): return Block(name, P, *at, paint=goldwork(seed, f), **{'bevel': .012, 'lump': .003, 'strike': 0, 'grain': .14, 'seed': seed, **k})
def hoop(nm, r, w, d, n=8, ry=None, **k):  # a ring of straight gold bars
    o = []
    for i in range(n): R = turn(z=360/n*i); q = math.tan(math.pi/n); o.append(gold(f'{nm}{i}', [(x*(r+y*w)*q, r+y*w, z*d*(1-.35*(y > 0))) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], R@V3(0, 0, 0), R, seed=i, bevel=w*.3, grain=.2, **k))
    return o
LIT = ('#123a3a', '#35d8a8', '#e6fff4'); EMB = ('#5a1a08', '#ff7a2a', '#fff0c0'); SUN = ('#6a3a08', '#ffc04a', '#fffbe6')
@prop
def relic():  # a cut stone eye set in a gold frame: it hangs in the air and turns
    o = [shard('gem', (0, .02, 0), (0, 1, 0), .40, .13, tip=.62, seed=3, colors=('#3a1a86', '#a468ff', '#fbf2ff')), shard('gem2', (0, .04, 0), (0, -1, 0), .40, .13, tip=.62, seed=3, colors=('#3a1a86', '#a468ff', '#fbf2ff'))]
    o += hoop('h', .245, .045, .06, 8, f=4)
    for i in range(4):
        R = turn(z=90*i+45); o.append(Block(f'leaf{i}', prism([(-.10, .0), (.10, .0), (.17, .13), (.0, .34), (-.17, .13)], -.075, .075, 1), R@V3(0, .265, 0), R, bevel=.016, grain=.07, lump=.004, strike=1, deep=.10, seed=i+2, base=PALE if i % 2 else SLATE, moss=.1, size=.30, signs=[('+z', 0, .13, .07, 'diamond'), ('-z', 0, .13, .07, 'diamond')]))
        R = turn(z=90*i); o.append(gold(f'claw{i}', [(x, 0, z) for x in (-.045, .045) for z in (-.05, .05)]+[(0, .12, .06), (0, .12, -.06), (0, .30, 0), (.035, .12, 0), (-.035, .12, 0)], R@V3(0, .25, 0), R, seed=i, bevel=.006, f=4))
    return o
@prop
def crystal():  # a shard to pick up
    g = np.random.default_rng(4); o = [Block('root', tablet(.26, .12, .22, top=.7), (0, .05, 0), turn(8, 20, -5), bevel=.014, grain=.06, lump=.005, strike=3, seed=4, base=SLATE, size=.3, moss=.2)]
    for i, (a, l, r, b) in enumerate([(0, .46, .062, .06), (1.3, .32, .048, .5), (3.2, .28, .044, .55), (4.8, .24, .040, .6)]): o.append(shard(f's{i}', (math.sin(a)*.045, .07, math.cos(a)*.045), (math.sin(a)*b, 1, math.cos(a)*b), l, r, seed=i, colors=LIT, tip=.4))
    return o
@prop
def anvil():
    o = [Block('step', prism([(-1.05, -.8), (1.05, -.8), (1.25, -.45), (1.25, .45), (1.05, .8), (-1.05, .8), (-1.25, .45), (-1.25, -.45)], 0, .34, 1.06), (0, -.06, 0), turn(-90), bevel=.035, grain=.16, strike=3, deep=.2, seed=2, base=PALE, moss=.55),
         Block('foot', tablet(1.0, .34, .78, top=.82, back=.9), (0, .42, 0), bevel=.03, grain=.14, seed=3, base=SLATE, moss=.25, bands=[('y', .02, .085, 'key')]), Block('waist', tablet(.62, .42, .5, top=.95, back=.95), (0, .76, 0), bevel=.03, grain=.12, seed=5, base=SLATE, moss=0, signs=[('+z', 0, 0, .125, 'eye'), ('-z', 0, 0, .125, 'eye')]),
         Block('face', [(-.72, -.17, .24), (-.72, -.17, -.24), (-.78, .17, .30), (-.78, .17, -.30), (.52, -.17, .22), (.52, -.17, -.22), (.56, .17, .30), (.56, .17, -.30)], (0, 1.10, 0), bevel=.024, grain=.12, strike=1, deep=.08, seed=7, base='#5b6674', moss=0, worn=1.5, bands=[('y', .045, .068, 'rune', ('+z', '-z'))], glow=[('+y', [(-.5, .02), (-.2, -.05), (.05, .04), (.3, -.02)], .018)]),
         Block('horn', [(0, .12, .25), (0, .12, -.25), (0, -.15, .17), (0, -.15, -.17), (.58, .14, 0), (.34, .14, .17), (.34, .14, -.17), (.52, .05, 0)], (.53, 1.115, 0), bevel=.02, grain=.09, strike=0, lump=.006, seed=8, base='#5b6674', moss=0, worn=1.6), gold('strap', tablet(.16, .37, .64), (-.44, 1.105, 0), seed=4, bevel=.016), gold('strap2', tablet(.10, .37, .63), (.36, 1.105, 0), seed=6, bevel=.014)]
    # the smith's hammer, left leaning
    R = turn(x=-16, z=13); h = V3(-.98, .22, .36); o += [Block('haft', tablet(.065, 1.12, .065), h+R@V3(0, .52, 0), R, bevel=.012, lump=.003, strike=0, seed=3, base='#6b4a2c', tone='#4a3120', moss=0, size=.3), Block('head', tablet(.52, .24, .24, back=1), h+R@V3(0, 1.08, 0), R, bevel=.022, grain=.1, lump=.004, strike=1, seed=9, base=SLATE, moss=0, signs=[('+z', 0, 0, .062, 'diamond')]), gold('collar', tablet(.11, .27, .27), h+R@V3(0, 1.08, 0), R=R, seed=9), gold('pommel', tablet(.09, .09, .09), h+R@V3(0, -.02, 0), R=R, seed=10)]
    return o+sward('t', o[:1], 'root', 420, .17, 3, keep=lambda P: hw.step(.6, 1.1, np.abs(P[:, 0])))
def stone(seed, h, w, d, base, signs, lean, bands=(), glow=(), split=0., grass=330):
    def f():
        R = turn(lean[0], lean[2] if len(lean) > 2 else 0, lean[1]); o = [Block('a', tablet(w, h, d, top=.66, foot=1, back=.9), R@V3(0, h/2-.25, 0), R, bevel=.04, grain=.16, strike=5, deep=.26, seed=seed, base=base, moss=.55, signs=signs, bands=bands, glow=glow)]
        o += [Block('b', tablet(w*1.25, .42, d*1.5, top=.8), (0, .04, 0), turn(y=14+seed*9), bevel=.04, grain=.15, strike=4, deep=.25, seed=seed+1, base=PALE, moss=.62), Block('c', tablet(.5, .36, .42, top=.7), (w*.66, .05, d*.5), turn(8, 40, 12), bevel=.03, grain=.13, strike=3, seed=seed+2, base=SLATE, moss=.6)]
        if split: S = R@turn(z=-7); o.append(Block('d', tablet(w*.58, split, d*.8, top=.5, foot=1.1), R@V3(.05, h-.06+split*.30, 0), S, bevel=.035, grain=.14, strike=4, deep=.3, seed=seed+3, base=base, moss=.6))
        return o+sward('t', o, 'root', grass, .2, seed, lo=.6)
    return f
wellstone_a = stone(21, 2.35, .86, .44, PALE, [('+z', 0, .22, .235, 'twin'), ('-z', 0, .22, .235, 'spiral')], (-4, 3), [('y', .68, .10, 'key')]); wellstone_b = stone(27, 1.8, .78, .46, SLATE, [('+z', 0, .1, .21, 'gate'), ('-z', 0, .1, .21, 'wave')], (3, -6), [('y', -.34, .085, 'rune')], split=.5); wellstone_c = stone(35, 1.15, .95, .55, PALE, [('+z', .02, .12, .22, 'eye')], (9, 8), glow=[('+z', [(-.36, .5), (-.2, .2), (-.34, -.1), (-.22, -.4)], .016)])
for n in 'abc': f = globals()['wellstone_'+n]; f.__name__ = 'wellstone_'+n; prop(f)
@prop
def wellhead():  # a low basin with light standing in it
    o = []
    for i in range(8):
        a = i*math.pi/4; R = turn(y=math.degrees(a)); q = .415; o.append(Block(f'k{i}', [(x*(1.0+z*.55)*.43, y, z*.34) for x in (-1, 1) for y, z in ((-.28, -1), (-.28, 1), (.14, 1), (.22, .25), (.20, -.55), (.06, -1))], R@V3(0, .24+(.05 if i % 3 == 0 else 0), 1.02), R@turn(x=-4+3*(i % 2)), bevel=.026, grain=.13, strike=2 if i % 2 else 3, deep=.17, seed=40+i, base=PALE if i % 2 else SLATE, moss=.5, bands=[('y', -.06, .07, 'key', ('+z',))]))
    o.append(Block('floor', prism([(math.sin(k*.7854)*.78, math.cos(k*.7854)*.78) for k in range(8)], 0, .16, 1), (0, .0, 0), turn(-90), bevel=.02, grain=.2, strike=0, lump=.004, seed=50, base='#2c3440', moss=0, signs=[('+z', 0, 0, .40, 'star')], glow=[('+z', [(-.55, .1), (-.2, -.06), (.1, .1), (.5, -.08)], .02), ('+z', [(.1, .1), (.16, .5)], .016), ('+z', [(-.2, -.06), (-.1, -.5)], .016)]))
    return o+sward('t', o[:8], 'root', 460, .13, 8, keep=lambda P: hw.step(.9, 1.3, np.hypot(P[:, 0], P[:, 2])))
@prop
def crown():  # broken columns and gold about a small sun: it hangs over the hill it blesses
    o = [shard('sun', (0, .0, 0), (0, 1, 0), .62, .20, tip=.66, seed=7, colors=SUN), shard('sun2', (0, .04, 0), (0, -1, 0), .62, .20, tip=.66, seed=7, colors=SUN)]; H = [1.5, .82, 1.15, .62, 1.3, .95, .55, 1.1, .78]
    for i, h in enumerate(H):
        a = i*2*math.pi/9; R = turn(y=math.degrees(a)); up = R@V3(0, 0, 1.18); o.append(Block(f'col{i}', prism([(math.sin(k*.7854+.39)*.215, math.cos(k*.7854+.39)*.215) for k in range(8)], 0, h, .86)+[(0, .06, h+.14)], up+V3(0, .13, 0), R@turn(-90), bevel=.02, grain=.13, strike=2 if h > 1 else 3, deep=.3, seed=60+i, base=PALE, moss=.28, cuts=[(V3(.5*math.sin(i*2.1), .5*math.cos(i*2.1), 1), h*.94)]))
        if i != 3: o.append(gold(f'band{i}', [(x*(1+.16*(z > 0))*.405, y, z*.075) for x in (-1, 1) for y in (-.16, .16) for z in (-1, 1)]+[(0, -.34, .0), (0, .0, .15)], up+V3(0, -.02, .0)+R@V3(0, 0, .17), R, seed=i, bevel=.014)); o.append(Block(f'base{i}', [(x*(1+.12*z)*.40, y, z*.19) for x in (-1, 1) for y in (-.13, .13) for z in (-1, 1)], up, R, bevel=.018, grain=.14, strike=1, seed=80+i, base=SLATE, moss=.15))
        if i % 2 == 0: o.append(shard(f'g{i}', up+V3(0, -.05, 0)+R@V3(0, 0, .30), R@V3(0, 0, 1), .07, .055, seed=i, colors=SUN, tip=.7, sides=4))
    return o
@prop
def shrine():  # a gate of two pillars and a cracked lintel over an altar; the emblem of the boon hangs in it
    o = [Block('base', prism([(-1.6, -.75), (1.6, -.75), (1.75, 0), (1.6, .85), (-1.6, .85), (-1.75, 0)], 0, .36, 1.05), (0, -.1, 0), turn(-90), bevel=.04, grain=.2, strike=4, deep=.25, seed=90, base=PALE, moss=.6), Block('altar', tablet(.95, .55, .62, top=.9, back=.95), (0, .50, .18), bevel=.03, grain=.13, strike=2, seed=91, base=SLATE, moss=.25, bands=[('y', .13, .075, 'key')], signs=[('+z', 0, -.1, .11, 'diamond')])]
    for s in (-1, 1):
        R = turn(z=s*3.2, y=s*3); q = R@V3(0, 1, 0); b = V3(s*1.16, .2, -.1); o += [Block(f'plinth{s}', tablet(.72, .34, .72, top=.9), b+V3(0, .12, 0), turn(y=s*4), bevel=.03, grain=.15, strike=2, seed=93+s, base=SLATE, moss=.5), Block(f'pil{s}', tablet(.50, 1.95, .50, top=.84, back=.95), b+q*1.22, R, bevel=.034, grain=.16, strike=4, deep=.2, seed=95+s, base=PALE, moss=.34, bands=[('y', .78, .085, 'key'), ('y', -.74, .07, 'rune')], signs=[('+z', 0, -.1, .145, 'twin' if s > 0 else 'spiral', 0), ('-z', 0, -.1, .145, 'gate')]), Block(f'cap{s}', tablet(.70, .22, .68, top=1.1), b+q*2.28, R, bevel=.03, grain=.15, strike=2, seed=97+s, base=SLATE, moss=.4)]
    o += [Block('lin', [(-1.7, -.2, .31), (-1.7, -.2, -.31), (-1.55, .24, .30), (-1.55, .24, -.30), (.42, -.2, .31), (.42, -.2, -.31), (.18, .30, .30), (.18, .30, -.30)], (0, 2.84, -.1), turn(z=1.2), bevel=.04, grain=.18, strike=3, deep=.2, seed=101, base=PALE, moss=.6, bands=[('y', .0, .10, 'key', ('+z', '-z'))]), Block('lin2', [(1.68, -.2, .31), (1.68, -.2, -.31), (1.50, .22, .30), (1.50, .22, -.30), (.52, -.2, .31), (.52, -.2, -.31), (.30, .24, .30), (.30, .24, -.30)], (0, 2.80, -.1), turn(z=-3.5), bevel=.04, grain=.18, strike=3, deep=.25, seed=103, base=PALE, moss=.6, bands=[('y', .0, .10, 'key', ('+z', '-z'))]),
          gold('key', [(0, .42, .36), (.25, .05, .36), (0, -.36, .36), (-.25, .05, .36), (0, .36, -.36), (.2, .05, -.36), (0, -.3, -.36), (-.2, .05, -.36)], (.36, 2.86, -.1), turn(z=-4), seed=3, bevel=.02)]
    o += sward('t', [o[0], o[-3], o[-2]], 'root', 700, .2, 9, bloom=.05)
    return o+[vine([(-1.62, 2.98, .24), (-1.76, 2.6, .28), (-1.62, 2.1, .26), (-1.70, 1.7, .22)], 'root', .085, 3, 22), vine([(.9, 3.0, .24), (1.0, 2.6, .28), (.9, 2.35, .26)], 'root', .08, 4, 14), vine([(1.55, 3.0, -.42), (1.66, 2.5, -.5), (1.55, 1.8, -.46)], 'root', .085, 5, 20)]
def emblem(nm, sign, col, base):
    def f(): return [Block('disc', prism([(math.sin(k*.7854+.3927)*.47, math.cos(k*.7854+.3927)*.47) for k in range(8)], -.065, .065, 1), bevel=.016, grain=.1, lump=.004, strike=2, deep=.5, seed=ord(nm[0]), base=base, moss=.08, size=.35, signs=[('+z', 0, 0, .215, sign), ('-z', 0, 0, .215, sign)])]+hoop('r', .435, .04, .085, 8, f=3)+[gold(f'n{i}', [(x, 0, z) for x in (-.07, .07) for z in (-.06, .06)]+[(0, .17, 0), (0, .07, .08), (0, .07, -.08)], turn(z=90*i)@V3(0, .46, 0), turn(z=90*i), seed=i, bevel=.008, f=4) for i in range(4)]+[shard(f'c{s}', (0, .47, .05*s), (0, 0, s), .09, .05, seed=3, colors=col, sides=4, tip=.9) for s in (-1, 1)]
    f.__name__ = 'boon_'+nm; prop(f)
emblem('stone', 'mount', LIT, PALE); emblem('wind', 'wind', LIT, '#8d9a92'); emblem('storm', 'bolt', ('#1a2f86', '#6ab4ff', '#f4fbff'), SLATE); emblem('tide', 'wave', ('#0c3a6a', '#3ac4f0', '#eaffff'), '#6f8490')
@prop
def campstone():  # leaning guardian marker with a violet heart
    o = [Block('a', tablet(.9, 2.1, .6, top=.6, back=.85), turn(-7, 0, 6)@V3(0, .85, 0), turn(-7, 0, 6), bevel=.045, grain=.16, strike=5, deep=.28, seed=120, base=SLATE, moss=.5, bands=[('y', .55, .10, 'key')], glow=[('+z', [(-.05, .42), (.06, .2), (-.08, -.05), (.04, -.3), (-.02, -.62)], .024), ('+z', [(.06, .2), (.24, .1)], .014)]), Block('b', tablet(1.15, .5, .95, top=.75), (0, .02, 0), turn(y=20), bevel=.04, grain=.17, strike=4, deep=.25, seed=121, base=PALE, moss=.6)]
    for i, (x, z, l, r, b) in enumerate([(.55, .25, .8, .10, .35), (.72, .05, .5, .075, .7), (.42, .46, .46, .07, .3), (-.52, .3, .42, .07, -.5)]): o.append(shard(f's{i}', (x, .0, z), (b, 1, .25), l, r, seed=i))
    return o+sward('t', o[:2], 'root', 340, .2, 5)
SHARP = {'relic': 2.2, 'crystal': 2., 'boon': 1.7, 'crown': 1.1, 'anvil': 1.25}
for n, g in G.items():
    for p in g: p.dens = next((v for k, v in SHARP.items() if n.startswith(k)), 1.)*(1.25 if getattr(p, 'look', {}).get('signs') or getattr(p, 'look', {}).get('bands') else .8 if isinstance(p, Block) else 1.)
parts = [p for g in G.values() for p in g]
for g in G.values(): hw.occlusion(g, 24, .5)
img, nor = hw.sheet(parts, size, 1); hw.save(img, OUT+'/props.webp', 86); hw.save(nor, OUT+'/props_n.webp', 84); hw.write(OUT+'/props_raw.glb', G, OUT+'/props.webp')

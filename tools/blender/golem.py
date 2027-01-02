"""The golem: an old guardian of carved slabs held together by a violet heart. OUT=folder [SIZE=2048] [REST=1 no clips] python golem.py x"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import hewn as hw
from hewn import Block, tablet, prism, turn, SLATE, PALE, V3, goldwork, shard, sward, vine
OUT = os.environ.get('OUT', '/tmp'); size = int(os.environ.get('SIZE', 2048)); B = []
J = {'root': (None, (0, 0, 0)), 'pelvis': ('root', (0, 1.02, -.02)), 'waist': ('pelvis', (0, 1.26, -.02)), 'chest': ('waist', (0, 1.72, 0)), 'heart': ('chest', (0, 1.80, .20)), 'head': ('chest', (0, 2.36, .42)), 'jaw': ('head', (0, 2.30, .52)), 'horn': ('chest', (0, 2.45, -.2))}
for s, k in (('l', 1), ('r', -1)): J |= {f'rib_{s}': ('chest', (k*.44, 1.80, .24)), f'pad_{s}': ('chest', (k*.80, 2.42, -.02)), f'upper_{s}': ('chest', (k*.90, 2.20, .0)), f'fore_{s}': (f'upper_{s}', (k*1.10, 1.58, .02)), f'hand_{s}': (f'fore_{s}', (k*1.16, .86, .12)), f'grip_{s}': (f'hand_{s}', (k*1.15, .60, .20)), f'thigh_{s}': ('pelvis', (k*.34, .98, .0)), f'shin_{s}': (f'thigh_{s}', (k*.40, .62, .05)), f'foot_{s}': (f'shin_{s}', (k*.42, .20, .02))}
for i in range(6): J[f'orbit_{i}'] = ('root', (0, 2., 0))
def add(name, bone, P, *at, **k):
    b = Block(name, P, *at, **{'bone': bone, 'seed': len(B)*3+1, 'bevel': .028, 'grain': .11, 'lump': .012, 'deep': .2, 'size': .85, **k}); B.append(b); return b
def gold(name, bone, P, *at, f=1.6, **k): b = Block(name, P, *at, **{'bone': bone, 'seed': len(B), 'bevel': .012, 'lump': .002, 'strike': 0, 'grain': .2, 'paint': goldwork(len(B), f), **k}); B.append(b); return b
def crys(name, bone, *a, **k): b = shard(name, *a, bone=bone, seed=len(B), **k); B.append(b); return b
# ---- body
back = add('back', 'chest', [(x*w, y, z) for x in (-1, 1) for y, w, z in ((2.28, .66, -.10), (2.34, .60, -.46), (1.9, .62, -.56), (1.32, .36, -.36), (1.30, .36, -.06), (1.9, .60, .04))], base=SLATE, strike=5, moss=.55, signs=[('-z', 0, 1.95, .19, 'twin')], dens=.9)
yoke = add('yoke', 'chest', [(x*w, y, z) for x in (-1, 1) for y, w, z in ((2.16, .74, .30), (2.16, .70, -.40), (2.40, .78, .34), (2.50, .70, .06), (2.56, .52, -.40), (2.36, .66, -.52))], base=PALE, strike=5, moss=.66, bands=[('y', 2.30, .07, 'key', ('+z', '-x', '+x'))])
for s, k in (('l', 1), ('r', -1)):
    add('rib_'+s, 'rib_'+s, [(k*x, y, z) for x, y, z in ((.13, 2.12, .36), (.20, 1.46, .28), (.11, 1.80, .44), (.70, 2.13, .30), (.44, 1.38, .22), (.60, 1.72, .38), (.72, 2.13, -.02), (.50, 1.36, -.06), (.24, 2.13, .02), (.24, 1.42, .0), (.34, 2.08, .47), (.36, 1.55, .40))], base=PALE if s == 'l' else '#a89f8c', strike=2, deep=.14, moss=.30, dens=1.35, signs=[('+z', k*.42, 1.85, .125, 'spiral' if s == 'l' else 'gate')], glow=[('+z', [(k*.16, 1.95), (k*.27, 1.86), (k*.25, 1.70), (k*.34, 1.55)], .011)])
    # shoulders like lintels, heavy with turf
    R = turn(z=-k*15, x=4, y=k*6); c = V3(k*.94, 2.48, -.02); pad = add('pad_'+s, 'pad_'+s, [(x*w, y, z*d) for x in (-1, 1) for z in (-1, 1) for y, w, d in ((-.21, .40, .46), (.04, .47, .54), (.24, .36, .42))], c, R, base=SLATE, strike=5, deep=.26, moss=.72, bands=[('y', -.07, .085, 'key')], dens=1.1)
    gold('stud_'+s, 'pad_'+s, [(.0, .13, 0), (.0, -.13, 0), (0, 0, .10), (0, 0, -.10), (k*.07, 0, 0), (-k*.05, .05, .05), (-k*.05, -.05, -.05)], c+R@V3(k*.46, .05, 0), R)
    add('upper_'+s, 'upper_'+s, tablet(.36, .56, .40, top=.9, foot=.8, back=.9), (k*1.0, 1.91, .0), turn(z=k*16), base=SLATE, strike=3, moss=.2)
    # forearms are standing stones
    R = turn(z=k*3, x=-7); c = V3(k*1.13, 1.22, .07); add('fore_'+s, 'fore_'+s, [(x*w, y, z*d) for x in (-1, 1) for z in (-1, 1) for y, w, d in ((.40, .20, .22), (.28, .27, .30), (-.24, .33, .36), (-.38, .28, .31))], c, R, base=PALE, strike=4, deep=.22, moss=.42, dens=1.35, bands=[('y', .20, .062, 'rune'), ('y', -.20, .075, 'key')], signs=[('+x' if k > 0 else '-x', 0, .01, .10, 'eye')])
    add('hand_'+s, 'hand_'+s, tablet(.56, .30, .56, top=.95, foot=.9, back=.95), (k*1.16, .71, .13), turn(x=-7), base=SLATE, strike=3, moss=.25)
    for i, z in enumerate((.34, .14, -.06)): add(f'fin{i}_'+s, 'grip_'+s, [(x, y, q) for x in (-.13, .13) for y, q in ((.10, -.085), (.10, .085), (-.16, .08), (-.20, -.05), (-.12, -.085))], (k*1.24, .52, z), turn(x=-5, z=-k*7), base=SLATE if i != 1 else '#70746e', strike=1, bevel=.022, moss=.1)
    add('thumb_'+s, 'hand_'+s, tablet(.17, .32, .19, top=1, foot=.75), (k*.93, .58, .34), turn(x=-20, z=k*12), base=SLATE, strike=2, bevel=.02, moss=.1)
    add('thigh_'+s, 'thigh_'+s, tablet(.42, .42, .48, top=.85, foot=1), (k*.37, .80, .02), turn(z=k*5), base=SLATE, strike=3, moss=.2)
    add('shin_'+s, 'shin_'+s, [(x*w, y, z) for x in (-1, 1) for y, w, z in ((.30, .20, .22), (.30, .20, -.18), (.16, .25, .30), (-.25, .29, .24), (-.25, .29, -.28))], (k*.42, .40, .03), base=PALE, strike=3, deep=.2, moss=.42, dens=1.2, bands=[('y', -.13, .065, 'key')])
    gold('knee_'+s, 'shin_'+s, [(0, .13, 0), (0, -.15, .0), (.10, .0, 0), (-.10, .0, 0), (0, .0, .07), (.05, .06, -.06), (-.05, .06, -.06)], (k*.41, .60, .30), turn(x=-12))
    add('foot_'+s, 'foot_'+s, [(x*w, y, z) for x in (-1, 1) for y, w, z in ((.0, .32, .30), (.0, .30, -.36), (.16, .30, .26), (.26, .22, .05), (.24, .22, -.30))], (k*.43, 0, .03), turn(y=k*7), base=SLATE, strike=3, deep=.16, moss=.45)
    for i, x in enumerate((-.19, .02, .21)): add(f'toe{i}_'+s, 'foot_'+s, [(a, y, z) for a in (-.095, .095) for y, z in ((0, -.1), (0, .16), (.10, .13), (.15, -.06))], V3(k*.43, 0, .03)+turn(y=k*7)@V3(x, 0, .40), turn(y=k*7), base=SLATE, strike=1, bevel=.02, moss=.2)
add('waist', 'waist', tablet(.60, .30, .46, top=1.1), (0, 1.30, -.04), base=SLATE, strike=3, moss=.1, glow=[('+z', [(-.2, .05), (.0, -.04), (.2, .06)], .010)])
add('pelvis', 'pelvis', [(x*w, y, z) for x in (-1, 1) for y, w, z in ((1.14, .44, .24), (1.14, .42, -.28), (.98, .50, .28), (.98, .48, -.30), (.80, .26, .20), (.80, .26, -.22))], base=PALE, strike=3, deep=.18, moss=.35, dens=1.2, bands=[('y', 1.03, .065, 'key')])
add('loin', 'pelvis', [(x*w, y, z) for x in (-1, 1) for y, w, z in ((.26, .17, .03), (.26, .17, -.05), (-.16, .19, .05), (-.16, .19, -.03))]+[(0, -.34, .05), (0, -.34, 0)], (0, .86, .32), turn(x=3), base=SLATE, strike=1, moss=.15, dens=1.4, signs=[('+z', 0, .03, .105, 'wave')])
# ---- the mask
m = 'head'; add('skull', m, [(x*w, y, z) for x in (-1, 1) for y, w, z in ((2.74, .20, .46), (2.80, .17, .22), (2.56, .25, .08), (2.24, .20, .10), (2.22, .20, .40))], base=SLATE, strike=3, moss=.62, bevel=.022)
for k in (-1, 1): add(f'brow{k}', m, [(k*x, y, z) for x, y, z in ((.0, 2.485, .70), (.0, 2.60, .735), (.0, 2.70, .66), (.0, 2.50, .50), (.31, 2.575, .58), (.32, 2.68, .60), (.29, 2.74, .54), (.31, 2.60, .38), (.28, 2.74, .36), (.0, 2.70, .45))], base=PALE, strike=0, bevel=.016, moss=.2, dens=2., lump=.005)
add('front', m, [(x*w, y, z) for x in (-1, 1) for y, w, z in ((2.66, .27, .60), (2.66, .27, .34), (2.90, .30, .56), (2.92, .29, .30), (2.99, .20, .50), (3.0, .19, .34))]+[(0, 2.66, .69), (0, 2.90, .66), (0, 3.07, .55), (0, 3.06, .36)], base='#a89f8c', strike=1, deep=.1, bevel=.016, moss=.34, dens=2., lump=.005, bands=[('y', 2.80, .050, 'key')])
add('nose', m, [(0, 2.60, .74), (.05, 2.58, .60), (-.05, 2.58, .60), (.095, 2.31, .60), (-.095, 2.31, .60), (.045, 2.30, .785), (-.045, 2.30, .785), (.055, 2.25, .62), (-.055, 2.25, .62)], base='#cfc6ae', strike=0, bevel=.012, moss=0, dens=2., lump=.003, grain=.07)
for k in (-1, 1):
    add(f'cheek{k}', m, [(k*x, y, z) for x, y, z in ((.06, 2.44, .585), (.27, 2.46, .54), (.28, 2.44, .36), (.055, 2.24, .60), (.20, 2.18, .57), (.23, 2.20, .38), (.07, 2.20, .40), (.15, 2.35, .645))], base=PALE, strike=0, bevel=.014, moss=.1, dens=2., lump=.004, grain=.07)
    add(f'ear{k}', m, [(k*x, y, z) for x, y, z in ((.27, 2.66, .40), (.27, 2.34, .38), (.27, 2.62, .24), (.27, 2.36, .24), (.35, 2.74, .32), (.36, 2.28, .30), (.34, 2.70, .22), (.35, 2.30, .22))], base=SLATE, strike=1, bevel=.014, moss=.2, dens=1.6, bands=[('y', 2.50, .035, 'line')])
    crys(f'eye{k}', m, (k*.15, 2.475, .545), (k*.15, -.12, 1), .050, .052, sides=4, tip=.5, ink=0.)
add('jaw', 'jaw', [(x*w, y, z) for x in (-1, 1) for y, w, z in ((2.21, .19, .60), (2.21, .20, .40), (2.10, .17, .62), (2.06, .14, .42))]+[(0, 2.02, .63), (0, 2.215, .655), (0, 2.02, .48)], base=PALE, strike=0, bevel=.014, moss=.25, dens=2., lump=.004, grain=.08, bands=[('y', 2.15, .030, 'key')])
crys('maw', m, (0, 2.20, .50), (0, 0, 1), .05, .13, sides=6, tip=.3, ink=0.)
# ---- the heart, and light in the joints
crys('heart', 'heart', (0, 1.66, .20), (0, 1, .06), .36, .115, tip=.5, ink=.3); crys('heart2', 'heart', (0, 1.72, .20), (0, -1, .1), .26, .10, tip=.6, ink=.3)
for i, (x, y) in enumerate(((.10, .6), (-.11, .5), (.05, -.7), (-.06, -.6))): crys(f'heart{i+3}', 'heart', (x*.5, 1.74, .22), (x*5, y, .7), .17, .035, tip=.5, ink=.2)
for s, k in (('l', 1), ('r', -1)):
    for b, p, r in (('upper_'+s, (k*.93, 2.16, .0), .095), ('fore_'+s, (k*1.09, 1.60, .02), .085), ('hand_'+s, (k*1.15, .85, .10), .09), ('thigh_'+s, (k*.34, .99, .0), .085), ('shin_'+s, (k*.40, .65, .05), .075), ('foot_'+s, (k*.42, .18, .0), .07)): crys('j'+b, b, V3(*p)-V3(0, r*1.1, 0), (0, 1, 0), r*2.2, r, sides=5, tip=.4, ink=0., waist=.5)
crys('jneck', 'head', (0, 2.22, .24), (0, 1, .25), .24, .09, sides=5, tip=.4, ink=0.); crys('jwaist', 'waist', (0, 1.38, -.02), (0, 1, 0), .26, .12, sides=6, tip=.3, ink=0.); crys('jhip', 'pelvis', (0, 1.06, -.02), (0, 1, 0), .24, .12, sides=6, tip=.3, ink=0.)
# ---- what the strong ones wear: columns broken off across the back
for i, (x, h, a) in enumerate(((-.46, .62, 16), (-.17, 1.0, 5), (.15, .78, -6), (.45, .50, -18))): add(f'horn{i}', 'horn', prism([(np.sin(q*np.pi/3)*.125, np.cos(q*np.pi/3)*.125) for q in range(6)], 0, h, .8), (x, 2.40, -.34), turn(z=a, x=-14)@turn(-90), base=PALE if i % 2 else SLATE, strike=2, deep=.35, bevel=.018, moss=.35, bands=[('z', h*.35, .045, 'line')])
for i in range(6): add(f'orb{i}', f'orbit_{i}', hw.unit(np.random.default_rng(i+5).normal(size=(12, 3)))*V3(.13, .10, .12)*(.75+.1*(i % 3)*2), (0, 2., 0), base=SLATE if i % 2 else PALE, strike=1, bevel=.015, moss=.3)
# ---- green
S = [b for b in B if isinstance(b, Block)]; by = lambda *n: [b for b in S if b.name in n]; G = []
G += sward('tuft_y', by('yoke', 'back'), 'chest', 330, .16, 2, keep=lambda P: hw.step(.05, -.2, P[:, 2]-.1)+.15, bloom=.04)
for s in 'lr': G += sward('tuft_'+s, by('pad_'+s), 'pad_'+s, 330, .17, 4+ord(s), bloom=.05)+sward('tuf_'+s, by('fore_'+s), 'fore_'+s, 40, .10, 5)+sward('tu_'+s, by('foot_'+s), 'foot_'+s, 40, .10, 6)
G += sward('tuft_h', by('skull'), 'head', 90, .11, 7)
for k, s in ((1, 'l'), (-1, 'r')): G += [vine([(k*1.36, 2.38, .2), (k*1.45, 2.15, .24), (k*1.38, 1.9, .22), (k*1.42, 1.72, .2)], 'pad_'+s, .05, 3+k, 16), vine([(k*1.2, 2.34, -.42), (k*1.25, 2.1, -.48), (k*1.2, 1.8, -.46)], 'pad_'+s, .05, 9+k, 14)]
parts = B+G; rig = hw.skeleton(J)
if __name__ == '__main__':
    import blocks_motion as bm
    hw.occlusion([p for p in parts if not p.bone.startswith('orbit')], 28, .55); img, nor = hw.sheet(parts, size, 1); hw.save(img, OUT+'/golem.webp', 87); hw.save(nor, OUT+'/golem_n.webp', 84)
    hw.write(OUT+'/golem_raw.glb', {'golem': parts}, OUT+'/golem.webp', rig, None if os.environ.get('REST') else bm.golem(J, parts))

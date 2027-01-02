"""The Titan: the one whose ribs and hands lie across the land. OUT=folder [SIZE=2048] [REST=1 no clips] python titan.py x"""
import os, sys, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import hewn as hw
from hewn import Block, tablet, prism, turn, SLATE, PALE, V3, goldwork, shard, sward, vine, fir, unit
OUT = os.environ.get('OUT', '/tmp'); size = int(os.environ.get('SIZE', 2048)); B = []
J = {'root': (None, (0, 0, 0)), 'pelvis': ('root', (0, 2.55, -.35)), 'waist': ('pelvis', (0, 3.15, -.35)), 'chest': ('waist', (0, 4.4, -.2)), 'heart': ('chest', (0, 4.75, .85)), 'head': ('chest', (0, 6.05, 1.15)), 'jaw': ('head', (0, 5.95, 1.55)), 'crown': ('head', (0, 7.0, 1.0)), 'horn': ('chest', (0, 6.3, -.9)),
     'rib_l': ('chest', (1.2, 4.9, .4)), 'rib_r': ('chest', (-1.2, 4.9, .4)), 'pad_l': ('chest', (2.05, 6.15, -.1)), 'pad_r': ('chest', (-2.35, 6.35, -.1)), 'upper_l': ('chest', (2.25, 5.75, .0)), 'fore_l': ('upper_l', (2.75, 4.2, .15)), 'hand_l': ('fore_l', (2.95, 2.95, .55)), 'grip_l': ('hand_l', (2.95, 2.5, .7)),
     'upper_r': ('chest', (-2.75, 5.85, .0)), 'fore_r': ('upper_r', (-3.35, 3.85, .15)), 'hand_r': ('fore_r', (-3.5, 1.75, .75)), 'grip_r': ('hand_r', (-3.5, .95, 1.05)), 'thumb_r': ('hand_r', (-2.55, 1.35, 1.1))}
for s, k in (('l', 1), ('r', -1)): J |= {f'thigh_{s}': ('pelvis', (k*.85, 2.45, -.3)), f'shin_{s}': (f'thigh_{s}', (k*1.0, 1.55, -.1)), f'foot_{s}': (f'shin_{s}', (k*1.05, .5, -.1))}
for i in range(8): J[f'orbit_{i}'] = ('root', (0, 6., 0))
def add(name, bone, P, *at, **k): b = Block(name, P, *at, **{'bone': bone, 'seed': len(B)*3+2, 'bevel': .075, 'grain': .34, 'lump': .05, 'deep': .2, 'size': 1.75, 'moss': .5, **k}); B.append(b); return b
def gold(name, bone, P, *at, f=.6, **k): b = Block(name, P, *at, **{'bone': bone, 'seed': len(B), 'bevel': .03, 'lump': .005, 'strike': 0, 'grain': .5, 'paint': goldwork(len(B), f), **k}); B.append(b); return b
def crys(name, bone, *a, **k): b = shard(name, *a, bone=bone, seed=len(B), **{'colors': STAR, **k}); B.append(b); return b
STAR = ('#3a1a86', '#9a5cff', '#f6ecff'); two = (-1, 1); pair = lambda L: [(x*w, y, z) for x in two for y, w, z in L]
# ---- spine, hips, legs like piers
add('pelvis', 'pelvis', pair([(2.95, 1.05, .55), (2.95, 1.0, -.95), (2.5, 1.35, .6), (2.5, 1.3, -1.0), (2.0, .75, .4), (2.0, .7, -.8)]), base=PALE, strike=5, bands=[('y', 2.58, .15, 'key')])
add('loin', 'pelvis', pair([(.75, .48, .08), (.75, .48, -.12), (-.35, .55, .14), (-.35, .55, -.06)])+[(0, -.85, .14), (0, -.85, 0)], (0, 2.05, .62), turn(x=3), base=SLATE, strike=2, moss=.3, dens=1.3, signs=[('+z', 0, .12, .29, 'gate')])
for i, (y, w) in enumerate(((3.18, .74), (3.62, .84))): add(f'vert{i}', 'waist', tablet(w*2, .40, 1.15, top=.92, back=.7), (0, y, -.35), turn(y=6-12*i), base=SLATE if i else PALE, strike=3, moss=.3)
for s, k in (('l', 1), ('r', -1)):
    add('thigh_'+s, 'thigh_'+s, tablet(1.15, 1.05, 1.3, top=.86), (k*.98, 2.02, -.15), turn(z=k*5), base=SLATE, strike=4)
    add('shin_'+s, 'shin_'+s, pair([(.60, .50, .55), (.60, .50, -.50), (.25, .66, .76), (.20, .62, -.58), (-.55, .74, .68), (-.55, .74, -.66)]), (k*1.03, 1.05, -.08), base=PALE, strike=5, deep=.22, moss=.55, dens=1.1, bands=[('y', -.30, .145, 'key')]); gold('knee_'+s, 'shin_'+s, [(0, .36, 0), (0, -.42, 0), (.28, 0, 0), (-.28, 0, 0), (0, 0, .18), (.14, .16, -.2), (-.14, .16, -.2)], (k*1.03, 1.45, .66), turn(x=-10))
    add('foot_'+s, 'foot_'+s, pair([(0, .88, .85), (0, .82, -1.0), (.38, .84, .78), (.66, .62, .1), (.60, .60, -.85)]), (k*1.07, 0, .0), turn(y=k*8), base=SLATE, strike=4, deep=.18, moss=.62)
    for i, x in enumerate((-.52, .03, .55)): add(f'toe{i}_'+s, 'foot_'+s, [(a, y, z) for a in (-.25, .25) for y, z in ((0, -.2), (0, .44), (.26, .36), (.42, -.12))], V3(k*1.07, 0, 0)+turn(y=k*8)@V3(x, 0, 1.08), turn(y=k*8), base=SLATE, strike=2, moss=.5)
# ---- chest: a back like a cliff, a broken breast, and the cage of ribs
add('back', 'chest', pair([(6.3, 1.9, -.5), (6.35, 1.6, -1.55), (5.2, 1.75, -1.9), (4.0, 1.05, -1.35), (3.95, 1.0, -.45), (5.2, 1.7, -.15)]), base=SLATE, strike=6, deep=.24, moss=.62, signs=[('-z', 0, 5.15, .52, 'spiral')])
add('yoke', 'chest', pair([(6.0, 2.0, .75), (6.0, 1.9, -1.1), (6.55, 2.15, .8), (6.95, 1.7, -.1), (7.0, 1.4, -1.0), (6.5, 1.8, -1.45)]), base=PALE, strike=6, deep=.24, moss=.72, bands=[('y', 6.27, .17, 'key', ('+z', '-x', '+x', '-z'))])
def rib(s, k, n, y0, out, drop, w, rise=0.):  # from the spine round to the breast in cut lengths, pointed at the end like the horns on the crest
    P = [V3(k*.75, y0+.35, -1.1), V3(k*out*.92, y0+.28+rise, -.75), V3(k*out, y0, .25), V3(k*out*.80, y0-drop*.5, 1.05), V3(k*.62, y0-drop, 1.42)]; C = hw.lib.spline(P, 5*6+1)
    for i in range(4):
        a, b = C[1+int(i*7.1)], C[min(30, 1+int((i+1)*7.1)-0)]; m = (a+b)/2; d = b-a; L = np.linalg.norm(d); y = unit(d); o = unit(m-V3(0, m[1], 0)+V3(0, .1, 0)); x = unit(np.cross(y, o)); R = np.stack([x, y, np.cross(x, y)], 1); q = w*(1-.13*i); r = w*(1-.13*(i+1)) if i < 3 else .07
        add(f'rib{n}{i}_{s}', f'rib_{s}' if i else 'chest', [(u*q*.5, -L*.5, v*q*.42) for u in two for v in two]+[(u*r*.5, L*.5, v*r*.42) for u in two for v in two], m, R, base=[PALE, '#aaa18c', PALE, '#c8bfa8'][i], strike=2 if i < 3 else 0, deep=.16, moss=.42, size=1.3, bevel=.05, dens=1.1, signs=[('+z', 0, 0, q*.24, ['spiral', 'wave', 'twin', 'eye'][(n+i) % 4])] if i in (1, 2) else [])
for s, k in (('l', 1), ('r', -1)):
    rib(s, k, 0, 5.75, 1.95, .55, .66); rib(s, k, 1, 4.95, 1.95, .50, .62); rib(s, k, 2, 4.2, 1.70, .35, .54)
    add('breast_'+s, 'rib_'+s, [(k*x, y, z) for x, y, z in ((.50, 5.95, .85), (1.55, 5.95, .55), (.36, 5.45, 1.10), (1.35, 5.20, .90), (.62, 4.95, .95), (.52, 5.95, .25), (1.5, 5.9, .1), (.7, 5.0, .5), (1.3, 5.2, .4))], base=SLATE, strike=2, moss=.3, dens=1.2, glow=[('+z', [(k*.48, 5.75), (k*.75, 5.5), (k*.70, 5.3), (k*.95, 5.1)], .028)])
# ---- shoulders: two hills
def hill(s, k, c, w, h, d, rz): R = turn(z=rz, x=5, y=k*5); return add('pad_'+s, 'pad_'+s, [(x*w*q, y*h, z*d*q) for x in two for z in two for y, q in ((-.5, .42), (-.05, .50), (.28, .46), (.5, .30))], c, R, base=SLATE, strike=7, deep=.26, moss=.82, size=2., bands=[('y', -h*.20, .19, 'key')])
pl = hill('l', 1, V3(2.35, 6.45, -.1), 1.9, 1.05, 2.1, -12); pr = hill('r', -1, V3(-2.85, 6.75, -.1), 2.7, 1.45, 2.9, 10)
add('crag_r', 'pad_r', prism([(-.5, -.45), (.45, -.5), (.6, .2), (.1, .55), (-.55, .35)], 0, 1.25, 1.35), (-3.3, 7.2, -.75), turn(z=12)@turn(-90), base=SLATE, strike=4, deep=.3, moss=.7); add('crag_r2', 'pad_r', prism([(-.4, -.3), (.35, -.4), (.4, .3), (-.3, .35)], 0, .8, 1.3), (-2.35, 7.25, -1.0), turn(z=-8)@turn(-90), base=PALE, strike=3, moss=.7)
gold('boss_r', 'pad_r', [(0, .42, 0), (0, -.42, 0), (.3, 0, 0), (-.3, 0, 0), (0, 0, .2), (.15, .1, -.2), (-.15, .1, -.2)], (-2.95, 6.62, 1.40), turn(x=-4))
# ---- the great arm
add('upper_r', 'upper_r', pair([(.95, .48, .55), (.95, .48, -.5), (.1, .66, .70), (.1, .66, -.66), (-.85, .50, .55), (-.85, .50, -.5)]), (-3.05, 4.90, .05), turn(z=-16), base=SLATE, strike=5, moss=.5)
add('fore_r', 'fore_r', pair([(1.0, .60, .62), (1.0, .60, -.58), (.62, .84, .88), (.60, .82, -.80), (-.62, 1.02, 1.05), (-.60, 1.02, -.95), (-1.0, .86, .90), (-1.0, .86, -.82)]), (-3.45, 2.82, .40), turn(x=-13, z=-4), base=PALE, strike=6, deep=.24, moss=.58, size=1.9, dens=1.15, bands=[('y', -.62, .18, 'key'), ('y', .62, .13, 'rune')], signs=[('-x', -.05, .03, .33, 'twin'), ('+z', .0, .03, .33, 'eye')])
add('collar_r', 'fore_r', tablet(1.55, .30, 1.6, top=1.1), (-3.5, 1.72, .68), turn(x=-13), base=SLATE, strike=3, moss=.3)
add('hand_r', 'hand_r', pair([(.42, .84, .78), (.42, .84, -.74), (.0, .95, .88), (-.42, .88, .80), (-.42, .88, -.70)]), (-3.5, 1.28, .95), turn(x=-8), base=PALE, strike=4, deep=.18, moss=.5, bands=[('y', -.05, .12, 'line')])
for i, x in enumerate((-.68, -.02, .64)): add(f'fin{i}_r', 'grip_r', pair([(.34, .28, .34), (.34, .28, -.34), (-.10, .32, .42), (-.52, .26, .30), (-.58, .25, -.20), (-.36, .28, -.40)]), (-3.5+x, .58, 1.36-abs(x)*.14), turn(x=-6), base=SLATE if i != 1 else '#77796f', strike=2, moss=.35); add(f'fing{i}_r', 'grip_r', pair([(.22, .27, .30), (.22, .27, -.3), (-.28, .25, .26), (-.28, .25, -.3)]), (-3.5+x, .30, .72-abs(x)*.1), base=SLATE, strike=2, moss=.2)
add('thumb_r', 'thumb_r', pair([(.45, .24, .30), (.45, .24, -.3), (-.1, .30, .34), (-.62, .20, .22), (-.62, .20, -.2)]), (-2.42, .98, 1.28), turn(x=-24, z=14), base=PALE, strike=2, moss=.3)
# ---- the lesser arm ends in crystal
add('upper_l', 'upper_l', tablet(.85, 1.45, .95, top=.9, foot=.8), (2.5, 5.0, .05), turn(z=17), base=SLATE, strike=4); add('fore_l', 'fore_l', pair([(.70, .36, .40), (.70, .36, -.38), (.1, .52, .56), (-.55, .46, .48), (-.50, .46, -.46)])+[(.1, -.85, .2)], (2.88, 3.68, .30), turn(x=-16, z=5), base=PALE, strike=4, deep=.26, moss=.45, bands=[('y', .20, .12, 'rune')], glow=[('+x', [(-.3, .5), (.0, .2), (-.1, -.1), (.15, -.6)], .028)])
add('hand_l', 'hand_l', tablet(.72, .46, .7, top=.9), (2.95, 2.70, .66), turn(x=-16), base=SLATE, strike=3)
for i, (x, z) in enumerate(((-.24, .16), (.02, .26), (.26, .14), (.0, -.2))): add(f'fin{i}_l', 'grip_l', tablet(.24, .62, .26, foot=.7), (2.97+x, 2.20-.05*i, .82+z), turn(x=-10+30*(i == 3), z=-x*20), base=SLATE, strike=1, bevel=.04, moss=.2)
for i, (x, z, l, r, a) in enumerate(((.35, -.1, 1.1, .16, .9), (.42, .25, .8, .13, .6), (.30, -.4, .75, .12, .8), (.1, .45, .6, .1, .3))): crys(f'spike{i}', 'fore_l', (2.88+x, 3.5+.12*i, .25+z), (a, .5, z), l, r)
# ---- the face
m = 'head'; add('skull', m, pair([(7.25, .62, 1.05), (7.35, .5, .35), (6.7, .80, .15), (5.75, .58, .30), (5.7, .58, 1.05), (6.6, .78, 1.3)]), base=SLATE, strike=4, moss=.7, bevel=.06)
for k in two: add(f'brow{k}', m, [(k*x, y, z) for x, y, z in ((0, 6.50, 2.02), (0, 6.82, 2.12), (0, 7.10, 1.90), (0, 6.5, 1.4), (.95, 6.74, 1.62), (.98, 7.02, 1.68), (.88, 7.20, 1.45), (.92, 6.8, 1.0), (.84, 7.2, .9), (0, 7.1, 1.1))], base=PALE, strike=1, deep=.08, bevel=.045, moss=.45, dens=1.5, lump=.015, size=1.3)
add('front', m, pair([(7.05, .74, 1.70), (7.75, .44, 1.42), (7.70, .40, .9), (7.05, .72, .9)])+[(0, 7.05, 1.95), (0, 7.95, 1.52), (0, 7.85, 1.1)], base='#a89f8c', strike=2, deep=.1, bevel=.045, moss=.5, dens=1.5, lump=.015, size=1.3, signs=[('+z', 0, 7.38, .19, 'diamond')])
add('nose', m, [(0, 6.85, 2.10), (.15, 6.8, 1.75), (-.15, 6.8, 1.75), (.30, 6.02, 1.72), (-.30, 6.02, 1.72), (.15, 5.98, 2.28), (-.15, 5.98, 2.28), (.18, 5.84, 1.78), (-.18, 5.84, 1.78)], base='#cfc6ae', strike=0, bevel=.035, moss=.1, dens=1.5, lump=.01, size=1.3)
for k in two:
    add(f'cheek{k}', m, [(k*x, y, z) for x, y, z in ((.18, 6.42, 1.72), (.84, 6.50, 1.58), (.88, 6.42, 1.05), (.17, 5.80, 1.76), (.62, 5.60, 1.66), (.72, 5.68, 1.1), (.22, 5.68, 1.2), (.48, 6.14, 1.92))], base=PALE, strike=1, deep=.08, bevel=.04, moss=.25, dens=1.5, lump=.012, size=1.3)
    add(f'ear{k}', m, [(k*x, y, z) for x, y, z in ((.84, 7.1, 1.1), (.84, 6.05, 1.05), (.84, 7.0, .55), (.84, 6.1, .55), (1.12, 7.4, .85), (1.14, 5.85, .8), (1.08, 7.3, .5), (1.1, 5.95, .5))], base=SLATE, strike=2, bevel=.05, moss=.4, bands=[('y', 6.55, .11, 'key')])
    crys(f'eye{k}', m, (k*.47, 6.50, 1.58), (k*.2, -.14, 1), .17, .165, sides=4, tip=.5, ink=0.)
add('jaw', 'jaw', pair([(5.66, .58, 1.80), (5.68, .62, 1.15), (5.30, .50, 1.85), (5.20, .42, 1.25)])+[(0, 5.05, 1.9), (0, 5.68, 1.98), (0, 5.05, 1.4)], base=PALE, strike=1, deep=.08, bevel=.045, moss=.5, dens=1.5, lump=.015, size=1.3, bands=[('y', 5.50, .085, 'key')])
for i, x in enumerate((-.36, -.13, .1, .34)): add(f'beard{i}', 'jaw', pair([(.12, .11, .10), (.12, .11, -.1), (-.3-.22*(i in (1, 2)), .07, .05)]), (x, 5.05, 1.72), turn(x=-6), base=SLATE if i % 2 else PALE, strike=1, bevel=.025, moss=.5, grain=.25)
crys('maw', m, (0, 5.72, 1.45), (0, 0, 1), .16, .40, tip=.3, ink=0.)
# ---- a crown of broken columns
for i, (h, r, tl) in enumerate(((1.15, .25, 0), (1.75, .28, 1), (1.1, .26, 0), (2.25, .32, 1), (1.35, .28, 0), (1.95, .28, 1), (.85, .25, 0))):
    a = math.radians(-112+i*37.3); o = V3(math.sin(a)*.98, 0, math.cos(a)*.0-.0); z = .78-.62*math.cos(a)*1.0; p = V3(math.sin(a)*.95, 7.15+.25*math.cos(a), z); R = turn(z=-math.degrees(math.sin(a))*.20, x=-10*math.cos(a)); add(f'col{i}', 'crown', prism([(math.sin(q*.7854+.39)*r, math.cos(q*.7854+.39)*r) for q in range(8)], 0, h, 1.1), p, R@turn(-90), base=PALE, strike=3, deep=.35, bevel=.035, moss=.34, size=1.3, cuts=[(V3(.45*math.sin(i*2.3), .45*math.cos(i*2.3), 1), h*.93)], bands=[('z', .30, .075, 'line')])
    add(f'ring{i}', 'crown', prism([(math.sin(q*.7854+.39)*r*1.32, math.cos(q*.7854+.39)*r*1.32) for q in range(8)], -.08, .13, 1), p, R@turn(-90), base=SLATE, strike=1, bevel=.03, moss=.4)
# ---- horns of stone out of the back: what stands over the crest was once this
for i, (x, y, h, a, w) in enumerate(((.95, 6.2, 2.7, -24, .55), (-.95, 6.25, 3.0, 20, .60), (.0, 6.5, 2.2, 0, .5))):
    for q in range(3): u = q/3; t0 = V3(x-math.sin(math.radians(a))*h*u*1.15, y+h*u, -1.35-.75*math.sin(u*2.4)); u2 = (q+1)/3; t1 = V3(x-math.sin(math.radians(a))*h*u2*1.15, y+h*u2, -1.35-.75*math.sin(u2*2.4)); d = t1-t0; L = np.linalg.norm(d); Y = unit(d); X = unit(np.cross(Y, V3(0, 0, -1))); R = np.stack([X, Y, np.cross(X, Y)], 1); r0, r1 = w*(1-.24*q), w*(1-.24*(q+1)) if q < 2 else .08; add(f'horn{i}{q}', 'horn', [(c*r0*.5, -L*.49, e*r0*.5) for c in two for e in two]+[(c*r1*.5, L*.49, e*r1*.5) for c in two for e in two], (t0+t1)/2, R, base=[PALE, '#aaa18c', PALE][q], strike=2, deep=.18, moss=.5, bevel=.045, size=1.4, signs=[('-z', 0, -.05, r0*.25, ['twin', 'spiral', 'wave'][i])] if q < 2 else [])
# ---- the star
for i, (d, l, r) in enumerate((((0, 1, .1), .75, .26), ((0, -1, .1), .75, .26), ((1, .2, .25), .6, .17), ((-1, .2, .25), .6, .17), ((.7, .8, .5), .45, .11), ((-.7, .8, .5), .45, .11), ((.7, -.7, .5), .45, .11), ((-.7, -.7, .5), .45, .11), ((0, .1, 1), .42, .2))): crys(f'star{i}', 'heart', V3(0, 4.75, .85)+unit(V3(*d))*.06, d, l, r, tip=.72, ink=.2)
for b, p, r in (('upper_r', (-2.75, 5.8, 0), .34), ('fore_r', (-3.32, 3.9, .12), .36), ('hand_r', (-3.5, 1.68, .75), .42), ('grip_r', (-3.5, .92, 1.0), .34), ('thumb_r', (-2.6, 1.4, 1.1), .18), ('upper_l', (2.25, 5.75, 0), .25), ('fore_l', (2.72, 4.28, .1), .24), ('hand_l', (2.93, 2.98, .5), .22), ('waist', (0, 3.85, -.35), .34), ('pelvis', (0, 2.98, -.35), .34), ('head', (0, 5.9, .55), .32)): crys('j'+b+str(r), b, V3(*p)-V3(0, r*1.1, 0), (0, 1, 0), r*2.2, r, sides=6, tip=.35, ink=0., waist=.5)
for s, k in (('l', 1), ('r', -1)):
    for b, p, r in (('thigh_'+s, (k*.88, 2.5, -.25), .27), ('shin_'+s, (k*1.0, 1.58, -.1), .27), ('foot_'+s, (k*1.05, .52, -.1), .3)): crys('j'+b, b, V3(*p)-V3(0, r*1.1, 0), (0, 1, 0), r*2.2, r, sides=6, tip=.35, ink=0., waist=.5)
g = np.random.default_rng(12); orb = [add(f'orb{i}', f'orbit_{i}', unit(g.normal(size=(14, 3)))*V3(.5, .36, .46)*(.7+.28*(i % 3)), (0, 6., 0), base=SLATE if i % 2 else PALE, strike=3, bevel=.05, moss=.75, signs=[]) for i in range(8)]
# ---- what has grown in an age of sleep
S = [b for b in B if isinstance(b, Block)]; by = lambda *n: [b for b in S if b.name in n]; G = []
G += sward('gr', [pr]+by('crag_r', 'crag_r2'), 'pad_r', 1000, .46, 3, lo=.6, bloom=.05)+sward('gl', [pl], 'pad_l', 600, .42, 4, lo=.6, bloom=.05)+sward('gy', by('yoke', 'back'), 'chest', 620, .42, 5, lo=.6, keep=lambda P: hw.step(.9, .2, P[:, 2]), open_=.8, bloom=.04)+sward('gh', by('skull', 'front'), 'head', 190, .30, 6, lo=.5)+sward('gf', by('fore_r'), 'fore_r', 90, .28, 7, lo=.5)+sward('ghd', by('hand_r'), 'hand_r', 60, .26, 7, lo=.6)+[q for i in (1, 4, 6) for q in sward(f'go{i}', [orb[i]], f'orbit_{i}', 60, .26, 8+i)]
for s in 'lr': G += sward('gt'+s, by('foot_'+s, f'toe0_{s}', f'toe1_{s}', f'toe2_{s}'), 'foot_'+s, 130, .28, 8+ord(s), lo=.6)
T = hw.scatter([pr], 400, 31, .75)[0]; pick = []
for p in T[np.argsort(-T[:, 1])]:
    if all(np.linalg.norm(p-q) > .62 for q in pick) and len(pick) < 6 and p[2] > -1.0 or not pick: pick.append(p)
for i, p in enumerate(pick): G.append(fir(p-V3(0, .1, 0), [2.1, 1.35, 1.75, 1.05, 1.5, .9][i % 6], 'pad_r', i, lean=(-.05+.02*i, .03)))
T = hw.scatter([pl], 200, 32, .75)[0]; G += [fir(T[i]-V3(0, .1, 0), h, 'pad_l', 9+i) for i, h in ((3, 1.5), (40, .95), (80, 1.15))]; T = hw.scatter([orb[1]], 9, 33, .7)[0]; G.append(fir(T[0], .9, 'orbit_1', 20))
for p, d, b, n in (((-4.1, 6.5, .9), 1.9, 'pad_r', 26), ((-4.15, 6.4, -.5), 1.5, 'pad_r', 22), ((-3.2, 6.3, 1.5), .9, 'pad_r', 15), ((3.2, 6.2, .5), 1.4, 'pad_l', 20), ((3.15, 6.1, -.5), 1.0, 'pad_l', 16), ((-1.9, 5.95, -1.5), 1.7, 'chest', 22), ((.9, 5.9, -1.75), 1.4, 'chest', 20), ((1.75, 5.2, .7), .9, 'chest', 14), ((-4.35, 2.3, .6), .9, 'fore_r', 14)): p = V3(*p); G.append(vine([p, p+V3(.06, -d*.35, .05), p+V3(-.05, -d*.7, .02), p+V3(.03, -d, 0)], b, .105, n, n))
for q in G: q.mat = 'tree' if q.name == 'fir' else q.mat  # kept whole from afar
parts = B+G; rig = hw.skeleton(J)
if __name__ == '__main__':
    import blocks_motion as bm
    hw.occlusion([p for p in parts if not p.bone.startswith('orbit')], 28, 1.5); img, nor = hw.sheet(parts, size, 1); hw.save(img, OUT+'/titan.webp', 86); hw.save(nor, OUT+'/titan_n.webp', 84)
    hw.write(OUT+'/titan_raw.glb', {'titan': parts}, OUT+'/titan.webp', rig, None if os.environ.get('REST') else bm.titan(J, parts))

"""Sera's own clips: water and wind are led, never struck. Long arcs from the hips out through loose wrists, one hand always answering the other. usage: python clips_sera.py x"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from motion import *
C = {}; F = Figure
SOFT, OPEN, CUP = (.16, .26, .34, .30, .18), (.02, .07, .13, .20, .08), (.30, .34, .38, .42, .22)
stance = dict(hips=(.0, .855, -.03), turn=rot(y=-28), spine=rot(2, 12), look=rot(2, 0), rf=(-.10, 0, -.25), lf=(.09, 0, .22), rfoot=rot(y=-48), lfoot=rot(y=6), rcurl=SOFT, lcurl=SOFT, splay=.55)
st = lambda **k: F(**{**stance, **k})
turned = lambda b, **k: {**b, **k}
# palms: (where the fingers point, where the back of the hand faces)
r_away, l_away = ((.10, .86, .50), (.05, .50, -.86)), ((-.10, .86, .50), (-.05, .50, -.86))

# ---- at rest: weight on one leg, a small world turning over the left palm
def rest(a, b): return F(hips=(.045+b*.006, .902+a*.004, -.02), turn=rot(y=-14, z=-5), spine=rot(-3+a*1.6, 8, 5+b), look=rot(3-a, 6+b*2, -3), rf=(-.15, 0, .07), lf=(.09, 0, -.07), rfoot=rot(y=-26), lfoot=rot(y=10), lh=(.25+b*.008, 1.17+a*.022, .29), lhand=((-.35, .18, .92), (.10, -.97, .20)), lcurl=CUP, le=(1, -.75, -.2), rh=(-.335-b*.010, .93+a*.014, .13), rhand=((-.35, -.55, .76), (-.45, .80, .38)), rcurl=SOFT, re=(-1, -.3, -.5), splay=.7)
C['idle_sera'] = play([(0, rest(0, 0)), (1.1, rest(1, .7)), (2.2, rest(.2, 1)), (3.3, rest(.9, .1)), (4.4, rest(0, 0))], True)
def guard(a): return st(hips=(0, .852+a*.005, -.03), lh=(.13+a*.012, 1.25+a*.016, .44), lhand=((-.22, .62, .76), (.0, .76, -.64)), rh=(-.22-a*.010, 1.05-a*.012, .20), rhand=((.12, .25, .96), (-.2, -.95, .28)), le=(1, -.8, -.2), re=(-1, -.6, -.5))
ready = guard(0); C['ready_sera'] = play([(0, ready), (.9, guard(1)), (1.8, ready)], True)

# ---- water blades: right from the left hip, left from the right hip, then both thrown open
C['blade_a'] = play([(0, ready),
    (.15, st(hips=(.05, .79, -.07), turn=rot(y=14), spine=rot(12, 34, 6), rh=(.28, .98, .20), rhand=((.85, -.35, .30), (.25, .88, .35)), lh=(.10, 1.36, .30), lhand=((-.75, .5, .4), (.2, .8, -.5)), re=(-.3, -.5, .8), le=(1, -.1, .2), look=rot(6, 4)), 'out'),
    (.24, st(hips=(.03, .80, .08), turn=rot(y=-8), spine=rot(6, 2), rh=(-.06, 1.30, .64), rhand=((.25, .12, .96), (-.15, .98, -.05)), rcurl=OPEN, lh=(.30, 1.22, .10), lhand=((.4, .5, .6), (.3, .6, -.7)), lf=(.10, 0, .36), rfoot=rot(x=14, y=-40), rf=(-.10, .02, -.22), rtoe=14, re=(-.8, -.7, .2), rsh=(2, 16)), 'in'),
    (.36, st(hips=(-.02, .84, .09), turn=rot(y=-36), spine=rot(-4, -28, -6), rh=(-.60, 1.48, .26), rhand=((-.84, .42, .34), (.25, .85, -.45)), rcurl=OPEN, lh=(.36, 1.02, -.10), lhand=((.5, -.6, -.3), (.6, .7, -.2)), lf=(.10, 0, .36), rfoot=rot(x=20, y=-46), rf=(-.10, .03, -.22), rtoe=20, look=rot(0, -4)), 'snap'),
    (.58, st(hips=(-.01, .85, .05), turn=rot(y=-34), spine=rot(-1, -16, -3), rh=(-.54, 1.28, .22), rhand=((-.66, -.30, .68), (-.05, .95, .30)), lh=(.28, 1.10, .14), lf=(.10, 0, .34)), 'io'), (.80, ready, 'io')], lag=.7)
C['blade_b'] = play([(0, ready),
    (.15, st(hips=(-.06, .78, -.05), turn=rot(y=-62), spine=rot(12, -30, -6), lh=(-.26, .94, .20), lhand=((-.85, -.35, .30), (-.25, .88, .35)), rh=(-.20, 1.38, .22), rhand=((.7, .5, .4), (-.2, .8, -.5)), le=(.3, -.5, .8), re=(-1, -.1, .1), look=rot(6, -4)), 'out'),
    (.24, st(hips=(.03, .80, .08), turn=rot(y=-14), spine=rot(4, 18), lh=(.06, 1.34, .66), lhand=((-.2, .25, .95), (.15, .95, -.2)), lcurl=OPEN, rh=(-.34, 1.18, .02), rhand=((-.4, .4, .6), (-.3, .6, -.7)), lf=(.10, 0, .36), rfoot=rot(x=14, y=-40), rf=(-.10, .02, -.22), rtoe=14, le=(.8, -.7, .2), lsh=(2, 16)), 'in'),
    (.36, st(hips=(.05, .85, .09), turn=rot(y=10), spine=rot(-6, 32, 6), lh=(.56, 1.60, .22), lhand=((.74, .60, .28), (-.35, .75, -.55)), lcurl=OPEN, rh=(-.40, .98, -.12), rhand=((-.5, -.6, -.3), (-.6, .7, -.2)), lf=(.10, 0, .36), rfoot=rot(x=26, y=-34), rf=(-.10, .04, -.22), rtoe=26, look=rot(-2, 4)), 'snap'),
    (.58, st(hips=(.03, .85, .05), turn=rot(y=-4), spine=rot(-2, 22, 3), lh=(.50, 1.36, .24), lhand=((.60, -.20, .76), (.05, .95, .30)), rh=(-.30, 1.06, .08), lf=(.10, 0, .34)), 'io'), (.80, ready, 'io')], lag=.7)
open_ = dict(hips=(.03, .87, .14), turn=rot(x=6, y=-6), spine=rot(-16, 6), look=rot(-4, 0), lf=(.09, 0, .30), rf=(-.10, .22, -.52), rfoot=rot(x=62, y=-18), rtoe=8, rcurl=OPEN, lcurl=OPEN, rsh=(8, 0), lsh=(8, 0))
C['blade_c'] = play([(0, ready),
    (.10, st(hips=(-.04, .76, -.09), turn=rot(y=-52), spine=rot(20, -16), rh=(-.24, .88, .24), lh=(-.04, .92, .32), rhand=((.5, -.5, .7), (-.3, -.8, -.4)), lhand=((-.5, -.5, .7), (.3, .8, .4)), look=rot(8, 0)), 'out'),
    (.21, st(hips=(-.07, .70, -.11), turn=rot(y=-66), spine=rot(26, -22, -6), rh=(-.38, .74, .10), lh=(-.28, .84, .22), rhand=((-.1, -.7, .7), (-.6, -.6, -.5)), lhand=((-.7, -.5, .5), (.1, .8, .5)), look=rot(8, 0)), 'io'),
    (.32, st(hips=(.03, .80, .12), turn=rot(y=-8), spine=rot(8, 10), rh=(-.12, 1.36, .62), lh=(.12, 1.38, .64), rhand=((.35, .55, .76), (-.5, .7, -.5)), lhand=((-.35, .55, .76), (.5, .7, -.5)), rcurl=OPEN, lcurl=OPEN, lf=(.10, 0, .36), rf=(-.10, .05, -.34), rfoot=rot(x=34, y=-26), rtoe=24), 'in'),
    (.48, st(**open_, rh=(-.58, 1.66, .16), lh=(.58, 1.66, .18), rhand=((-.72, .62, .25), (.45, .7, -.55)), lhand=((.72, .62, .25), (-.45, .7, -.55)), splay=1), 'snap'),
    (.70, st(**turned(open_, hips=(.03, .865, .13), rf=(-.10, .12, -.44)), rh=(-.60, 1.40, .12), lh=(.60, 1.42, .14), rhand=((-.80, -.10, .50), (.1, .95, .2)), lhand=((.80, -.10, .50), (-.1, .95, .2)), splay=.8), 'io'), (1.0, ready, 'io')], lag=.6)

# ---- deflect: the two palms roll round one another and hold the gate
ring = lambda up, y, z=.44, t=-16: st(hips=(0, .80, .02), turn=rot(y=t), spine=rot(4, 14), rh=(-.05, y+(.14 if up else -.20), z), lh=(.05, y-(.20 if up else -.20), z), rhand=((.55, .80 if up else .25, .25), (0, .25, -.96)), lhand=((-.55, .25 if up else .80, .25), (0, .25, -.96)), rcurl=OPEN, lcurl=OPEN, splay=.9, re=(-1, .0 if up else -.6, .1), le=(1, -.6 if up else .0, .1), lf=(.11, 0, .30))
C['deflect'] = play([(0, ready), (.14, st(hips=(.02, .79, -.05), turn=rot(y=-44), spine=rot(8, -8), rh=(-.32, .96, .22), lh=(.20, 1.46, .26), rhand=((-.5, .2, .8), (-.3, -.9, .2)), lhand=((-.5, .7, .4), (.3, .5, -.8))), 'out'), (.24, ring(False, 1.24), 'in'), (.38, st(hips=(0, .80, .03), turn=rot(y=-12), spine=rot(4, 12), rh=(-.28, 1.22, .46), lh=(.28, 1.24, .46), rhand=r_away, lhand=l_away, rcurl=OPEN, lcurl=OPEN, splay=1, lf=(.11, 0, .30)), 'io'), (.52, ring(True, 1.24), 'io'), (.72, st(hips=(0, .81, .02), turn=rot(y=-14), spine=rot(2, 12), rh=(-.20, 1.40, .42), lh=(.16, 1.10, .40), rhand=r_away, lhand=l_away, lf=(.11, 0, .30)), 'io'), (.95, ready, 'io')], lag=.4)

# ---- tide orb: gathered between the palms at the hip, rolled up and let go
C['orb'] = play([(0, ready),
    (.13, st(hips=(-.04, .78, -.07), turn=rot(y=-56), spine=rot(10, -12), rh=(-.34, .86, .24), lh=(-.26, 1.20, .26), rhand=((.3, .0, .95), (-.1, -.98, .1)), lhand=((-.4, .0, .9), (0, 1, .1)), rcurl=CUP, lcurl=CUP, re=(-1, -.3, -.4), le=(1, .3, .4), look=rot(6, -6)), 'out'),
    (.25, st(hips=(-.07, .74, -.11), turn=rot(y=-68), spine=rot(14, -18), rh=(-.44, 1.10, .06), lh=(-.20, 1.02, .24), rhand=((.2, .3, .93), (-.8, -.5, .3)), lhand=((-.6, .1, .8), (.7, .5, .4)), rcurl=CUP, lcurl=CUP, look=rot(4, -4)), 'io'),
    (.35, st(hips=(.03, .78, .15), turn=rot(y=-2), spine=rot(10, 12), rh=(-.10, 1.34, .64), lh=(.10, 1.30, .64), rhand=((-.15, .88, .45), (.0, .46, -.89)), lhand=((.15, .88, .45), (.0, .46, -.89)), rcurl=OPEN, lcurl=OPEN, splay=1, lf=(.10, 0, .42), rf=(-.10, .03, -.28), rfoot=rot(x=22, y=-30), rtoe=22, rsh=(2, 14), lsh=(2, 10)), 'in'),
    (.52, st(hips=(.03, .80, .16), turn=rot(y=0), spine=rot(4, 10), rh=(-.20, 1.44, .58), lh=(.20, 1.40, .58), rhand=((-.3, .55, .78), (-.1, .84, -.52)), lhand=((.3, .55, .78), (.1, .84, -.52)), rcurl=OPEN, lcurl=OPEN, splay=1, lf=(.10, 0, .42), rf=(-.10, .04, -.28), rfoot=rot(x=26, y=-30), rtoe=26), 'snap'),
    (.74, st(hips=(.02, .83, .08), turn=rot(y=-12), spine=rot(3, 10), rh=(-.28, 1.16, .46), lh=(.26, 1.20, .48), lf=(.10, 0, .36)), 'io'), (1.0, ready, 'io')], lag=.6)

# ---- updraft: palms low as if under water, then the whole body goes up with them
C['updraft'] = play([(0, ready), (.15, st(hips=(0, .58, -.10), turn=rot(y=-10), spine=rot(34, 4), look=rot(12), rh=(-.34, .52, .20), lh=(.34, .52, .22), rhand=((-.1, -.4, .9), (-.3, -.85, -.4)), lhand=((.1, -.4, .9), (.3, -.85, -.4)), rcurl=CUP, lcurl=CUP, rf=(-.13, 0, -.16), lf=(.13, 0, .14)), 'out'),
    (.27, F(hips=(0, .97, .04), turn=rot(x=-4, y=-4), spine=rot(-14), look=rot(-20), rh=(-.24, 1.72, .30), lh=(.24, 1.74, .32), rhand=((-.1, .9, .4), (.1, .4, -.9)), lhand=((.1, .9, .4), (-.1, .4, -.9)), rcurl=OPEN, lcurl=OPEN, splay=.8, rf=(-.09, .07, -.04), lf=(.09, .07, .06), rfoot=rot(x=34, y=-10), lfoot=rot(x=34, y=8), rtoe=34, ltoe=34, re=(-1, -.3, .2), le=(1, -.3, .2)), 'in'),
    (.44, F(hips=(0, .99, .06), turn=rot(x=-10), spine=rot(-22), look=rot(-28), rh=(-.50, 1.84, .02), lh=(.50, 1.86, .04), rhand=((-.6, .78, -.1), (.3, .3, -.9)), lhand=((.6, .78, -.1), (-.3, .3, -.9)), rcurl=OPEN, lcurl=OPEN, splay=1, rf=(-.09, .12, -.20), lf=(.09, .22, .12), rfoot=rot(x=62), lfoot=rot(x=46), rtoe=10, ltoe=10), 'snap'),
    (.75, F(hips=(0, .90, .0), turn=rot(y=-12), spine=rot(-4, 4), look=rot(-4), rh=(-.56, 1.34, .10), lh=(.56, 1.36, .12), rhand=((-.85, -.1, .4), (.1, .95, .2)), lhand=((.85, -.1, .4), (-.1, .95, .2)), rcurl=SOFT, lcurl=SOFT, rf=(-.10, .03, -.12), lf=(.10, .02, .10), rfoot=rot(x=24, y=-14), lfoot=rot(x=10)), 'io'), (1.05, ready, 'io')], lag=.5)

# ---- slipstream: poured into the wind, arms trailing like sleeves; one for each way
wake = dict(rcurl=OPEN, lcurl=OPEN, splay=.6)
slip = {
    'f': F(hips=(0, .74, .16), turn=rot(x=34, y=-14), spine=rot(6, 10), look=rot(4), rh=(-.46, 1.02, -.44), lh=(.42, 1.20, -.40), rhand=((-.3, -.1, -.95), (-.2, .97, 0)), lhand=((.3, .1, -.95), (.2, .97, 0)), lf=(.07, .02, .34), rf=(-.09, .26, -.62), rfoot=rot(x=74), rtoe=6, lk=(.1, .2, 1), **wake),
    'b': F(hips=(0, .76, -.16), turn=rot(x=-16, y=-16), spine=rot(14, 10), look=rot(2), rh=(-.26, 1.22, .56), lh=(.26, 1.32, .54), rhand=((-.1, .3, .95), (-.1, .95, -.3)), lhand=((.1, .3, .95), (.1, .95, -.3)), lf=(.09, .12, .46), rf=(-.09, .0, -.22), lfoot=rot(x=-20), rfoot=rot(x=20), **wake),
    'l': F(hips=(.20, .74, .0), turn=rot(y=18, z=-20), spine=rot(8, 0, -8), look=rot(2), rh=(-.52, 1.30, .02), lh=(.26, 1.00, .34), rhand=((-.95, .25, .1), (.2, .95, -.1)), lhand=((.2, .2, .95), (.4, .85, -.2)), lf=(.40, .0, .06), rf=(-.38, .16, -.10), rfoot=rot(x=30, z=24), **wake),
    'r': F(hips=(-.20, .74, .0), turn=rot(y=-30, z=20), spine=rot(8, 6, 8), look=rot(2), lh=(.52, 1.30, .02), rh=(-.26, 1.00, .34), lhand=((.95, .25, .1), (-.2, .95, -.1)), rhand=((-.2, .2, .95), (-.4, .85, -.2)), rf=(-.40, .0, .06), lf=(.38, .16, -.10), lfoot=rot(x=30, z=-24), **wake)}
for k, f in slip.items(): C[f'dash_{k}_sera'] = play([(0, ready), (.03, f, 'out'), (.20, f, 'line'), (.33, ready, 'io')], lag=.3)

# ---- tempest eye: wound down tight, then she opens like the storm itself and hangs in its middle
eye_ = lambda a: F(hips=(0, 1.17+a*.03, .0), turn=rot(x=-4, y=-10+a*8), spine=rot(-16, 6), look=rot(-14, 0), rh=(-.33, 2.17+a*.01, .0), rhand=((.05, .97, .2), (.25, .2, -.95)), lh=(.60, 1.34-a*.03, .16), lhand=((.86, -.05, .45), (-.1, .98, .15)), rcurl=OPEN, lcurl=OPEN, splay=1, re=(-1, .1, .2), le=(.6, -.8, -.3), rsh=(14, 0), lf=(.10, .22+a*.02, -.06), rf=(-.06, .56+a*.02, .10), lfoot=rot(x=58, y=6), rfoot=rot(x=52, y=-8), ltoe=6, rk=(-.25, .1, 1))
C['tempest'] = play([(0, ready), (.20, st(hips=(0, .66, -.06), turn=rot(y=-60), spine=rot(30, -26), look=rot(14, -12), rh=(.20, .92, .22), lh=(-.26, .98, .26), rhand=((.8, -.4, .4), (.2, .8, .5)), lhand=((-.8, -.3, .4), (-.2, .9, .4)), re=(-.4, -.5, .8), le=(.4, -.3, .9)), 'out'), (.36, st(hips=(0, .60, -.04), turn=rot(y=-74), spine=rot(34, -34), look=rot(16, -14), rh=(.24, .84, .16), lh=(-.30, .90, .20), rhand=((.8, -.4, .4), (.2, .8, .5)), lhand=((-.8, -.3, .4), (-.2, .9, .4)), re=(-.4, -.5, .8), le=(.4, -.3, .9)), 'io'), (.50, eye_(0), 'in'), (.72, eye_(1), 'over'), (.95, eye_(0), 'io'), (1.15, st(hips=(0, .84, .0), turn=rot(y=-16), spine=rot(6, 6), rh=(-.46, 1.30, .22), lh=(.50, 1.16, .20), rhand=((-.7, -.1, .6), (.1, .95, .2)), lhand=((.7, -.1, .6), (-.1, .95, .2))), 'io'), (1.35, ready, 'io')], lag=.5)

# ---- glide: lying on the wind, a toe drawn up
gl = lambda a: F(hips=(0, .98, 0), turn=rot(x=48, y=a*4, z=a*3), spine=rot(-16, 0), look=rot(-2), rh=(-.60, 1.34+a*.03, .22), lh=(.60, 1.34-a*.03, .22), rhand=((-.95, .05, -.25), (.05, .97, -.2)), lhand=((.95, .05, -.25), (-.05, .97, -.2)), lf=(.05, .50, -.66), rf=(-.07, .78, -.42), lfoot=rot(x=100), rfoot=rot(x=112), rk=(-.3, -.5, .6), lk=(.1, -.6, .4), rcurl=OPEN, lcurl=OPEN, splay=.9)
C['glide_sera'] = play([(0, gl(0)), (.6, gl(1)), (1.2, gl(0)), (1.8, gl(-1)), (2.4, gl(0))], True)

# ---- choosing and winning
def show(a, b): return F(hips=(.055, .905+a*.004, -.02), turn=rot(y=-30, z=-7), spine=rot(-6+a*1.6, 16, 8), look=rot(4, 2, -5+b), rf=(-.16, .035, .15), lf=(.08, 0, -.06), rfoot=rot(x=24, y=-34), rtoe=24, lfoot=rot(y=14), rh=(-.40-b*.01, 1.56+a*.018, .22), rhand=((-.34, .78, .50), (.30, .55, -.78)), rcurl=(.06, .20, .34, .44, .16), re=(-1, -.7, -.2), lh=(.30, 1.12+a*.02, .34), lhand=((-.15, .20, .96), (.15, -.96, .22)), lcurl=CUP, le=(1, -.7, -.3), splay=.8)
# the small world is raised to her eye, set turning with one finger, and let down again
def muse(a, q=0.): return F(hips=(.05, .900, -.02), turn=rot(y=-20, z=-6), spine=rot(0, 14, 7), look=rot(9-a*3, 16, 7), rf=(-.16, .035, .15), lf=(.08, 0, -.06), rfoot=rot(x=24, y=-34), rtoe=24, lfoot=rot(y=14), rh=(.02+q*.09, 1.43+a*.02, .42-q*.03), rhand=((.72, .25-q*.2, .62), (-.2, .9, -.35)), rcurl=(.03, .45, .6, .7, .3), re=(-1, -.6, -.1), lh=(.24, 1.27+a*.02, .42), lhand=((-.25, .28, .92), (.15, -.95, .25)), lcurl=CUP, le=(1, -.8, -.2), splay=.6)
C['pose_sera'] = play([(0, show(0, 0)), (1.2, show(1, 1)), (2.4, show(.1, .6)), (3.4, muse(0)), (3.8, muse(.5, 1), 'over'), (4.15, muse(.6, 0)), (4.5, muse(.8, 1), 'over'), (5.3, muse(1, .2)), (6.3, show(1, .5)), (7.4, show(0, 0))], True)
# dazed: both palms at the temples, trying to hold the sky still
C['stun_sera'] = reeling(lambda s, c, h: dict(rh=h+[-.125, .0, .04], lh=h+[.125, .0, .04], rhand=((.35, .9, .1), (-.9, .3, .2)), lhand=((-.35, .9, .1), (.9, .3, .2)), rcurl=SOFT, lcurl=SOFT, re=(-1, -.6, .2), le=(1, -.6, .2)), 1.7, lambda s, c: dict(lf=(.10, 0, .12), rf=(-.11, 0, -.10)))
def bow(t, a=0.): return F(hips=(.03, .905+a*.004, -.01), turn=rot(y=t, z=-5), spine=rot(-10+a, 8, 4), look=rot(-9, 4, -4), rf=(-.13, .03, .12), lf=(.08, 0, -.05), rfoot=rot(x=22, y=-24+t*.4), rtoe=22, lfoot=rot(y=10+t*.4), rh=(-.36, 1.86+a*.012, .04), rhand=((.15, .96, .22), (.3, .2, -.93)), rcurl=(.04, .16, .30, .40, .14), re=(-1, .1, .1), rsh=(12, 0), lh=(.56, 1.24+a*.015, .16), lhand=((.84, .12, .50), (-.1, .97, -.12)), lcurl=OPEN, le=(.7, -.8, -.3), splay=.9)
C['win_sera'] = play([(0, rest(0, 0)), (.36, F(hips=(0, .72, -.04), turn=rot(y=-60), spine=rot(26, -24), look=rot(16, -10), rf=(-.16, 0, -.10), lf=(.14, 0, .12), rfoot=rot(y=-50), lfoot=rot(y=-20), rh=(.16, .84, .26), lh=(-.28, .94, .22), rhand=((.8, -.4, .4), (.2, .8, .5)), lhand=((-.8, -.3, .4), (-.2, .9, .4)), re=(-.4, -.5, .8), le=(.4, -.3, .9), rcurl=SOFT, lcurl=SOFT), 'io'), (.66, F(hips=(.02, .90, .02), turn=rot(y=12), spine=rot(-6, 20), look=rot(-4, 4), rf=(-.12, .04, .02), lf=(.10, .02, .04), rfoot=rot(x=26, y=-10), lfoot=rot(x=12, y=20), rh=(-.52, 1.48, .28), lh=(.56, 1.40, .10), rhand=((-.8, .4, .4), (.2, .85, -.4)), lhand=((.9, .2, .2), (-.1, .95, -.2)), rcurl=OPEN, lcurl=OPEN, splay=1), 'in'), (1.15, bow(-12), 'over'), (2.15, bow(-12, 1), 'io'), (3.15, bow(-12), 'io'), (4.15, bow(-12, 1), 'io'), (5.15, bow(-12), 'io')], lag=.35)
# ---- running: the shared gaits with open hands, wrists carried a little low and out
import clips as shared
FING = [i for i, n in enumerate(BASE.names) if n.startswith(('index', 'middle', 'ring', 'pinky', 'thumb'))]; hands = F(rcurl=SOFT, lcurl=SOFT, splay=.5).Q
for n, c in shared.C.items():
    if n in ('walk', 'jog', 'sprint', 'slide', 'rail', 'crouch', 'crouch_f') or n.startswith('jog_'):
        c = c.copy(); c.Q[:, FING] = hands[FING]
        for s in 'lr': i = I('hand_'+s); c.Q[:, i] = m2q(q2m(c.Q[:, i])@axis_rot([1, 0, 0], -.28))
        C[n+'_sera'] = c
if __name__ == '__main__': write('clips_sera', C)

"""Wren, the Titanwright: hooded cloak, ice on the left arm, living stone on the right."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from lib import *
import paint as pt, glb, look
from paint import line, over, shade
GOLD, DARKG, CLOAK, LINE_, TUNIC, TROU, LEA, BOOT, STEEL, SKIN = '#c99c4e', '#5b3f1d', '#3b424d', '#1f3036', '#4a5a5c', '#493b36', '#7a4f33', '#63422e', '#98a4b4', '#cf966f'
INK = rgb('#14161d')
Q = os.environ.get('QUICK')

def figure():
    m = 'macrodetails/'; A = '-averagemuscle-averageweight'
    h = body.Human({m+'caucasian-female-young': .5, m+'asian-female-young': .45, m+'african-female-young': .05, m+'universal-female-young'+A: .45, m+'universal-female-young-maxmuscle-averageweight': .55, m+f'proportions/female-young{A}-idealproportions': .9, 'expression/MouthLeftPullUp': .35, 'expression/MouthRightPullUp': .35, 'expression/LeftUpperLidOpen': .35, 'expression/RightUpperLidOpen': .35, 'expression/LeftInnerBrowUp': -.15, 'expression/RightInnerBrowUp': -.15, 'expression/lowerLipUp': .25}, 1.70)
    body.style_face(h, eye=1.38, skull=1.05, lips=.84, mouth=.92); body.scale_hands(h, 1.10, 'L'); body.scale_hands(h, 1.24, 'R'); h.v[:, 1] += .022; h.floor = -body.stretch_legs(h, 1.13)-.022; return h

# ---- painters ----------------------------------------------------------------------------------------------------
def hem(t, c, d, x, w=.075, per=.074, seed=0):
    """The Titanwright border: two gold cords with a woven zigzag and diamonds, inked. d: metres from the edge, x: metres along it."""
    c = over(c, shade(c, np.full(len(d), .62)), 1-step(w-.001, w+.001, d)); z = np.abs((x/per) % 1-.5)*2; u = (d-.016)/(w-.03); k = .0052/per*2
    lines = np.minimum.reduce([np.abs(d-.0055)/.0052, np.abs(d-w+.005)/.0032, np.where((u > -.05)&(u < 1.05), np.abs(z-u)/(k*1.15), 9), np.where((u > -.05)&(u < 1.05), np.abs(z-u*.52-.02)/(k*.62)+9*(u > .62), 9), (np.abs(z-1)*per/2+np.abs(d-.029))/.0068, (np.abs(z)*per/2+np.abs(d-w+.022))/.0060])
    c = over(c, INK, (1-step(1.25, 1.55, lines))*(d < w+.004)); g = .80+.34*step(.4, .7, noise(t.P, 30, seed))+.25*t.N[:, 1]-.3*np.clip(t.hol, 0, 1); return over(c, shade(np.broadcast_to(rgb(GOLD), t.P.shape), g*mix(.7, 1, t.ao)), 1-step(.82, 1.0, lines))
def p_cloak(t):
    c = pt.cloth(t, CLOAK, 1.0, 1.15, .09, 2); c = shade(c, 1.10-.22*t.st[:, 1]); d = (1-t.st[:, 1])*t.size[1]; c = hem(t, c, d, t.m[:, 0]); e = np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0]; k = d > .078; c = over(c, INK, (1-step(.0085, .0098, e))*k); return over(c, shade(np.broadcast_to(rgb(GOLD), t.P.shape), .85+.3*noise(t.P, 30)), (1-step(.0055, .0068, e))*k)
def p_lining(t): c = pt.cloth(t, LINE_, 1., 1., .08, 5); return shade(c, .7+.3*t.ao)
def p_hood(t):
    c = pt.cloth(t, CLOAK, 1.05, 1.2, .09, 4); d = t.st[:, 1]*t.size[1]; back = (1-t.st[:, 1])*t.size[1]; c = over(c, INK*1.3, line(back, .0019)*.7); c = over(c, shade(c, np.full(len(d), .78)), line(back-.009, .0010, .6)*(np.sin(t.P[:, 1]*700) > -.1)*.8); c = over(c, INK, 1-step(.0195, .0208, d)); g = rgb(GOLD); u = np.abs((t.st[:, 0]*t.size[0]/.034) % 1-.5)*2; c = over(c, shade(np.broadcast_to(g, t.P.shape), .78+.35*noise(t.P, 40)+.2*t.N[:, 1]), (1-step(.0165, .018, d))*(1-.8*line(u-.5, .09)*step(.004, .005, d)*(1-step(.0125, .0135, d)))); return c
def p_cowl(t):
    c = pt.cloth(t, '#424a56', 1.02, 1.3, .09, 6); d = (1-t.st[:, 1])*t.size[1]; c = over(c, INK, 1-step(.0115, .0128, d)); return over(c, shade(np.broadcast_to(rgb(GOLD), t.P.shape), .8+.35*noise(t.P, 40)+.2*t.N[:, 1]), 1-step(.0085, .0098, d))
def p_tunic(t):
    c = pt.cloth(t, TUNIC, .98, 1.1, .08, 8); a = t.x['ang']; a = np.where(a > np.pi, a-2*np.pi, a); y = t.P[:, 1]; x = a*.13; e = x-.028-(1.33-y)*.10; c = over(c, INK, (1-step(.0105, .0118, np.abs(e)))*(y > .9)); c = over(c, shade(np.broadcast_to(rgb(GOLD), t.P.shape), .8+.35*noise(t.P, 40)), (1-step(.0075, .0088, np.abs(e)))*(y > .9)); q = np.abs(np.abs(a)-1.15)*.13; c = over(c, shade(c, np.full(len(a), .55)), line(q, .0016)); return over(c, shade(c, np.full(len(a), 1.3)), line(q-.004, .0012)*.5)
def p_skirt(t):
    c = pt.cloth(t, '#3d4c58', 1., 1.15, .09, 9); c = shade(c, 1.12-.25*t.st[:, 1]); d = (1-t.st[:, 1])*t.size[1]; e = np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0]; c = hem(t, c, d, t.m[:, 0], .062, .064, 3); k = d > .064; c = over(c, INK, (1-step(.0085, .0098, e))*k); return over(c, shade(np.broadcast_to(rgb(GOLD), t.P.shape), .85+.3*noise(t.P, 30)), (1-step(.0055, .0068, e))*k)
def p_trou(t): c = pt.cloth(t, TROU, 1., 1.2, .10, 12); a = t.x['ang']; s = np.abs(np.sin(a-np.pi/2))*0+np.abs(((a-np.pi/2+np.pi) % (2*np.pi))-np.pi)*.07; c = over(c, INK*1.4, line(s, .0014)*.9); return over(c, shade(c, np.full(len(a), 1.35)), line(s-.0045, .001)*(np.sin(t.P[:, 1]*900) > -.2)*.5)
def p_leather(col, seed=0, stitch=True):
    def f(t):
        c = pt.leather(t, col, seed)
        if stitch: e = np.minimum(t.st[:, 0], 1-t.st[:, 0])*t.size[0]; c = over(c, INK, (1-step(.0008, .0016, e))*.9); c = over(c, shade(np.broadcast_to(rgb('#d9b98a'), t.P.shape), np.full(len(e), .9)), line(e-.0052, .0007, .6)*(np.sin(t.m[:, 1]*760) > -.15)*.75)
        return c
    return f
def p_boot(t): c = pt.leather(t, BOOT, 21, .5); y = t.P[:, 1]; return over(c, INK*1.2, line(y-.048-.010*np.sin(t.P[:, 2]*22), .0014)*.0+line(t.P[:, 2]-.155+.3*(y-.06), .0016)*(y > .03)*.9)
def p_sole(t): return pt.leather(t, '#3a2a22', 23, .6)
def p_wrap(col, n, sl=.35, seed=3):
    def f(t): q = (t.st[:, 1]*n+sl*np.sin(2*np.pi*t.st[:, 0])) % 1; c = pt.cloth(t, col, 1., 1., .10, seed); c = shade(c, .72+.42*step(.0, .35, q)); return over(c, INK, 1-step(.035, .07, np.minimum(q, 1-q)))
    return f
def p_steel(col=STEEL, seed=0, trim=True):
    def f(t):
        c = pt.metal(t, col, seed)
        if trim: r = t.x.get('rim', t.ao*0); c = over(c, p_gold(t), step(.45, .55, r)); c = over(c, INK, line(r-.44, .07)*.9)
        return c
    return f
def p_hex(t):
    c = p_steel()(t); q = t.m/.021; a, b = q[:, 0], q[:, 1]/.866; r = np.round(b); x = np.abs(((a+.5*(r % 2)) % 1)-.5); y = np.abs(b-r)*.866; e = .5-np.maximum(x, x*.5+y*.866); e = np.where(y > .5, 0, e); m = (t.x.get('rim', t.ao*0) < .2); c = over(c, INK*1.6, (1-step(.035, .075, e))*m*.85); return over(c, np.clip(c*1.25+.05, 0, 1), line(e-.11, .03)*m*.6)
def p_gold(t): c = pt.metal(t, '#e0a036', 5, tarnish=DARKG); return np.clip(c*[1.05, .92, .62], 0, 1)
def p_stone(t): return pt.stone(t, '#77736a', 31, '#5d7a38')
def p_stone2(t): return pt.stone(t, '#5c5a57', 37)
def p_ice(t): return pt.crystal(t, '#1f62ad', '#74c3f2', '#f0fdff', 41)
def p_cell(t): return pt.glow(t, '#178a34', '#4fe35a', '#eaffb4', 43, 62)
def p_eye(t):
    x, y = t.x['ex'], t.x['ey']; r = np.hypot(x, y*.94); c = np.broadcast_to(rgb('#efe9e4'), t.P.shape)*1.; c = shade(c, .60+.44*step(.75, -.15, y)); c = over(c, rgb('#d99a86'), step(.62, 1., np.abs(x))*.35); a = np.arctan2(y, x); I = .47; f = noise(np.stack([a*7, r*3, a*0], 1), 1.7, 3); k = mix(rgb('#0f5b46'), rgb('#7cf0a4'), (step(.45, -.45, y)*.85+.15*f)[:, None]); k = over(k, rgb('#f2dc7e'), line(r-.20, .055)*.55*(.5+f)); k = over(k, INK, step(I-.10, I, r)); k = over(k, INK*.6, 1-step(.155, .19, r)); k = shade(k, 1-.45*step(.10, .42, y)); c = over(c, k, 1-step(I-.01, I+.015, r)); c = over(c, V3(1, 1, 1), 1-step(.085, .105, np.hypot(x+.16*np.sign(t.P[:, 0])*0+.15, y-.17))); return over(c, V3(.85, 1, .92), (1-step(.045, .065, np.hypot(x-.17, y+.18)))*.85)
def p_lash(t): return np.broadcast_to(rgb('#17141a'), t.P.shape)
def p_hair(t): return pt.hair(t, '#2c2430', '#7d6f92', 51)
def p_hand(col, seed):
    return lambda t: pt.leather(t, col, seed, .3)

def p_skin(h):
    """The face, drawn: blush, brow shade, lids, lips, freckles, the Titanwright's three marks."""
    L = h.j('eye.L____head'); E = V3(0, L[1], L[2]); ex = L[0]; lc = [body.lid_curves(h, s) for s in (1, -1)]
    def f(t):
        x, y, z = (t.P+[0, h.floor, 0]).T; ax = np.abs(x); n = fbm(t.P, 20, 3, 61)-.5; b = rgb(SKIN); calm_ = np.exp(-((ax-ex)/.034)**4-((y-E[1]+.008)/.030)**4); c = shade(np.broadcast_to(b, t.P.shape), (1+.10*n)*mix(mix(.86, 1.03, t.ao), 1., calm_)-.03*np.clip(t.hol, 0, 1)*(1-calm_)); fr = step(.03, .10, z-E[2]+.09)*(y > E[1]-.13); g = lambda cx, cy, rx, ry: np.exp(-((ax-cx)/rx)**2-((y-E[1]-cy)/ry)**2)
        c = over(c, rgb('#d8694f'), np.clip(g(.047, -.036, .026, .016)*.34+g(0, -.044, .014, .011)*.26, 0, 1)*fr); c = over(c, shade(c, np.full(len(x), .70)), (np.clip(g(ex-.014, .012, .020, .010)*.28+g(0, -.061, .012, .005)*.75+g(0, -.0955, .016, .005)*.6, 0, 1))*fr)
        c = over(c, rgb('#ffdcbb'), (np.exp(-(x/.0040)**2)*step(-.040, -.030, y-E[1])*step(.008, -.006, y-E[1])*.38+np.exp(-((x)/.0045)**2-((y-E[1]+.0435)/.0045)**2)*.55+g(.045, -.024, .014, .005)*.25)*fr)
        for s, (u, d) in zip((1, -1), lc):
            m = (x*s > 0)&(fr > 0); xs, o = u[:, 0]*s, np.argsort(u[:, 0]*s); X = x[m]*s; yu = np.interp(X, xs[o], u[o, 1]); yd = np.interp(X, xs[o], d[o, 1]); w = (X-xs.min())/(np.ptp(xs)); ins = step(-.12, .05, w)*step(1.30, 1.0, w); q = np.zeros(len(x)); q[m] = ins*step(.0115, .001, y[m]-yu)*(y[m] > yu-.003)*.62*(.45+.55*w); c = over(c, rgb('#5b2f3d'), np.clip(q, 0, 1)); q[:] = 0; q[m] = ins*line(y[m]-yu-.0068-.002*np.sin(np.clip(w, 0, 1)*np.pi), .0008, .7)*.8; c = over(c, rgb('#4a2626'), q); q[:] = 0; q[m] = step(.0, .4, w)*step(1.12, .95, w)*line(y[m]-yd+.0006, .0011, .7)*.75; c = over(c, rgb('#4b2628'), q)
        bx_, by_ = np.array([(.0085, .0188), (.021, .0262), (.037, .0318), (.050, .0288), (.0605, .0205)]).T; q = np.interp(ax, np.linspace(bx_[0], bx_[-1], 40), spline(np.stack([bx_, by_], 1), 40)[:, 1]); w = (ax-bx_[0])/(bx_[-1]-bx_[0]); hair_ = noise(np.stack([ax*900-y*500, y*90, 0*y], 1), 1, 5)-.5; th = .0046*(1-step(.45, 1.02, w)*.86)*step(-.06, .10, w)*(1+.25*hair_); c = over(c, rgb('#241a22'), (1-step(.72, 1.05, np.abs(y-E[1]-q-.0012)/np.maximum(th, 1e-5)))*(w > -.03)*(w < 1.02)*fr*.96)
        lp = h.v[h.lips > 0]; hw = np.ptp(lp[:, 0])/2*1.02; My = lp.mean(0)[1]+.0012; u = np.clip(ax/hw, 0, 1.4); sm = My+.0022*u**2; top_ = sm+np.ptp(lp[:, 1])*(.30*np.clip(1-u*u, 0, 1)**.75*(1-.30*np.exp(-(u/.16)**2))); bot_ = sm-np.ptp(lp[:, 1])*.40*np.clip(1-u*u, 0, 1)**.7; l = step(.0009, -.0006, y-top_)*step(-.0009, .0006, y-bot_)*(u < 1)*step(1, .9, u)*(z > E[2]); c = over(c, rgb('#b5605c')*(.92+.12*step(0, .5, n+.3)+.10*(y < sm))[:, None], l*.66); c = over(c, rgb('#55242a'), line(y-sm, .00085, .6)*step(1.10, .92, u)*(z > E[2])*.85); c = over(c, rgb('#f4b5a2'), .8*l*np.exp(-((ax-.006)/.007)**2-((y-My+.0052)/.0022)**2)*.6)
        fk = (noise(t.P, 430, 77) > .84)*step(.5, .9, g(.03, -.03, .05, .016)+g(0, -.03, .03, .012)); c = over(c, rgb('#9a5638'), fk*.34*fr)
        for k in range(3): u = (x-(-ex-.004-.0085*k)); v = y-(E[1]-.030+.0015*k); c = over(c, rgb('#8ff0b4'), (line(u+.28*v, .0017, .4)*(np.abs(v) < .0062-.0010*k))*.95*(z > 0))
        return c
    return f

# ---- the build ---------------------------------------------------------------------------------------------------
def build():
    h = figure(); J = h.joints()
    for s in ('_l', '_r'): J['ball'+s][1] = h.floor+.022
    rig = skel.fit(J); W, _ = body.body_weights(h, rig); tree = bvh(h.v, h.tris); P = []; dom = W.argmax(1); arm = np.array([any(k in rig.names[d] for k in ('arm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')) for d in dom]); add = P.append; E = h.j('eye.L____head'); g = np.random.default_rng(7)
    hx = lambda s: V3(s, 1, 1); ind = lambda n: rig.i(n)
    def onbody(p, k=2):  # tight things follow the skin under them
        w = transfer(p.V, h.v, h.tris, W, tree); E_ = neighbours(np.where(p.F >= 0, p.F, p.F[:, :1]), len(p.V)); p.W = smooth(w, E_[E_[:, 0] != E_[:, 1]], k, .5); return p
    def on(p, *bones): p.W = blend(rig, len(p.V), *[(b, a) for b, a in bones]) if not isinstance(bones[0], str) else blend(rig, len(p.V), (bones[0], 1.)); return p
    # --- skin: head and neck, arms to the gauntlets
    hi = np.where(h.v[:, 1] > 1.422, 1, 0).astype(bool); headv = np.zeros(len(h.v), bool); headv[h.body] = True; headv &= hi & ~arm & (np.abs(h.v[:, 0]) < .13); hf = h.tris[headv[h.tris].all(1)]; V, F, ix = cut(h.v, hf[body.outside(h.v, hf)], headv); sk = Part('face', 'skin', V, F, paint=p_skin(h), dens=3.1, lip=(h.lips[ix] > 0).astype(float), ink=.75); cylinder_uv(sk, (0, V[:, 1].min(), .02), (0, 1.8, .02), (0, 0, 1)); sk.size = (sk.size[0]*1.0, sk.size[1]*1.0); sk.X['top'] = np.hypot(V[:, 0], V[:, 2]-.02); sk.W = W[ix]; head = np.clip((V[:, 1]-(E[1]-.115))/.03, 0, 1)[:, None]; hb = blend(rig, len(V), ('Head', 1.)); sk.W = sk.W*(1-head)+hb*head; ball = unit((V-V3(0, E[1]-.012, E[2]-.075))*[1, .62, 1.]); ny = np.exp(-(V[:, 0]/.016)**2)*step(E[1]-.07, E[1]-.045, V[:, 1])*step(E[1]+.02, E[1]-.01, V[:, 1]); k_ = (.74-.5*ny+.22*np.exp(-((np.abs(V[:, 0])-E[0])/.030)**2-((V[:, 1]-E[1]+.006)/.024)**2))*head[:, 0]*step(-.02, .03, V[:, 2]-E[2]+.06); sk.soft = (ball, k_); add(sk)
    V, T = body.eye_parts(h)
    for s in (1, -1):
        v, f, ix = cut(V, T, V[:, 0]*s > 0); c = h.j('eye.L____head' if s > 0 else 'eye.R____head'); r = np.ptp(v[:, 0])/2; e = Part('eye', 'eye', v, f, paint=p_eye, dens=7., ink=np.clip((v[:, 1]-c[1])/r*.5+.5, 0, 1), ex=(v[:, 0]-c[0]+s*.0012)/r/.86, ey=(v[:, 1]-c[1]-.0002)/r/.86); q = v[:, :2]; k = v[:, 2] > c[2]+r*.1; q = np.where(k[:, None], q, c[:2]+unit(q-c[:2])*r); lo, hi2 = c[:2]-r*1.01, c[:2]+r*1.01; e.st = (q[np.where(e.F >= 0, e.F, e.F[:, :1])]-lo)/(hi2-lo); e.size = (2*r, 2*r); add(on(e, 'Head'))
        up, dn = body.lid_curves(h, s); w = np.linspace(0, 1, 40); wing = up[-1]+np.outer(np.linspace(0, 1, 7)[1:], [s*.0062, .0034, -.0045]); U = np.concatenate([up, wing]); w = np.linspace(0, 1, len(U)); th = .0006+.0030*step(0, .6, w)*(1-step(.86, 1, w)*.96); G = np.stack([U+np.stack([0*w, -th*.25, .0016+0*w], 1), U+np.stack([0*w, th*.45, .0034+0*w], 1), U+np.stack([0*w, th*1.1, .0010+0*w], 1)]); add(on(face_out(grid('lash', 'skin', G[:, ::2], paint=p_lash, ink=0, dens=.3), c-V3(0, 0, .05)), 'Head'))
    for s, sd in ((1, '_l'), (-1, '_r')):
        sh, el, wr = (rig.pos(n+sd) for n in ('upperarm', 'lowerarm', 'hand')); d = unit(wr-el); far = (h.v-el)@d; side = h.v[:, 0]*s > 0; a = side & (np.array([rig.names[k].startswith(('upperarm', 'lowerarm', 'clavicle')) for k in dom])) & (far < .125) & ((h.v-sh)@unit(el-sh) > -.045) & (h.v[:, 0]*s > .128+.5*np.clip(1.30-h.v[:, 1], 0, .2)*(h.v[:, 1] > 1.18)); V, F, ix = cut(h.v, h.tris, a); p = Part('arm'+sd, 'skin', V, F, paint=p_skin(h) if 0 else (lambda t: shade(np.broadcast_to(rgb(SKIN), t.P.shape), (1+.12*(fbm(t.P, 20, 3, 61)-.5))*mix(.62, 1.03, t.ao)-.12*np.clip(t.hol, 0, 1)+.1*np.clip(-t.hol, 0, 1))), ink=.9); p.W = W[ix]; cylinder_uv(p, sh, wr, (0, .3, 1)); add(p)
    # --- cloth on the body
    nobody = ~arm; VT, FT, _ = cut(h.v, h.tris, nobody); tt = bvh(VT, FT); torso = Sheath(tt, [(0, .822, .005), (0, .95, .0), (0, 1.1, .0), (0, 1.25, -.01), (0, 1.36, -.012), (0, 1.43, .005)], nt=60, na=96, rmax=.21, round_=14, even=5)
    fT = creases([(.06, .62, .20, .50, .012, .006, .01), (.94, .62, .80, .50, .012, .006, .01), (.03, .70, .22, .66, .010, .005, .0), (.97, .72, .78, .64, .010, .005, 0), (.30, .55, .44, .66, .014, .006, .02), (.70, .55, .56, .66, .014, .006, -.02), (.34, .72, .50, .62, .012, .005, .0), (.66, .74, .52, .66, .012, .005, .0), (.15, .30, .24, .46, .012, .005, .0), (.85, .30, .76, .46, .012, .005, 0)])
    add(onbody(torso.tube('tunic', 'cloth', 48 if 1 else 32, 26, .98, .04, lambda a, t, q: .009+.006*step(.55, .9, q), fT, paint=p_tunic)))
    legs = {}
    for s, sd in ((1, '_l'), (-1, '_r')):
        th, kn, an = (rig.pos(n+sd) for n in ('thigh', 'calf', 'foot')); VL, FL, _ = cut(h.v, h.tris, (h.v[:, 0]*s > .001)&~arm); tl = bvh(VL, FL); leg = legs[sd] = Sheath(tl, [th+V3(s*.005, .03, .0), mix(th, kn, .5)+V3(0, 0, .01), kn+V3(0, 0, -.004), mix(kn, an, .5)+V3(0, 0, -.022), an+V3(0, .012, -.012)], nt=64, na=64, rmax=.13, round_=2, even=3)
        fL = creases([(.05, .55, .30, .46, .018, .006, .02), (.95, .56, .70, .47, .018, .006, -.02), (.02, .40, .25, .33, .016, .005, .02), (.60, .74, .42, .86, .016, .007, .03), (.40, .72, .62, .82, .016, .007, .0), (.35, .90, .68, .94, .014, .006, .02), (.10, .88, .30, .78, .014, .005, .0), (.75, .20, .95, .35, .020, .005, 0), (.25, .12, .05, .25, .020, .005, 0)]); add(onbody(leg.tube('trousers'+sd, 'cloth', 26, 24, .02, .62, lambda a, t, q: .007+.006*step(.8, 1, q), fL, paint=p_trou)))
        # boots: shaft, folded cuff, foot, sole, straps
        fB = creases([(.1, .55, .4, .62, .03, .004, .02), (.6, .7, .95, .6, .03, .005, .02), (.3, .82, .7, .88, .03, .005, .02), (.8, .9, 1.2, .84, .03, .004, .02)]); add(onbody(leg.tube('boot'+sd, 'leather', 24, 12, .60, .995, lambda a, t, q: .010+.004*(1-q)+.004*step(.8, 1, q), fB, paint=p_boot)))
        cu = leg.tube('cuff'+sd, 'leather', 24, 7, .575, .665, lambda a, t, q: .013+.013*np.sin(np.clip(q*1.15, 0, 1)*np.pi)**.6+.006*q, None, paint=p_leather(BOOT, 22)); add(onbody(cu))
        fy = h.floor+.022; fd_ = unit((rig.pos('ball'+sd)-an)*[1, 0, 1]); fx = np.cross([0, 1, 0], fd_); sec = spline(np.array([(-.066, .004, .075, .035), (-.062, .027, .100, .010), (-.040, .036, .125, .0), (.0, .0375, .130, .0), (.045, .0395, .108, .0), (.090, .0435, .082, .0), (.130, .0475, .066, .0), (.165, .0450, .058, .001), (.192, .034, .048, .004), (.206, .018, .036, .010), (.210, .002, .026, .018)]), 21); a = np.linspace(0, 2*np.pi, 24, endpoint=False); ca, sa = np.cos(a), np.sin(a); B_ = np.stack([an*[1, 0, 1]+fd_*(z+.002)+fx*(w_*np.sign(sa)*np.abs(sa)**.8+s*.004*np.sin(np.clip(z/.2, 0, 1)*np.pi))[:, None]+np.outer(fy+(tp+bt)/2+(tp-bt)/2*np.where(ca > 0, np.abs(ca)**1.15, -np.abs(ca)**.45), [0, 1, 0]) for z, w_, tp, bt in sec]); fo = face_out(grid('foot'+sd, 'leather', B_, True, paint=p_boot, ang=np.tile(a, 21)), B_.mean((0, 1))); fz = (fo.V-rig.pos('ball'+sd))@fd_; fw = step(-.02, .03, fz); add(on(fo, ('foot'+sd, 1-fw), ('ball'+sd, fw)))
        m_ = np.linspace(-1, 1, 15); zz = np.sin(m_*np.pi/2)*.143+.071; hw = np.interp(zz, sec[:, 0], sec[:, 1])*1.10+.0035; hw[0] = hw[-1] = .012; arc = np.interp(zz, [-.07, .0, .035, .07, .12, .22], [0, 0, .012, .008, .0, .006]); edge_ = lambda k, y, sg: an*[1, 0, 1]+np.outer(zz*k+.071*(1-k)+.002, fd_)+np.outer(hw*k*sg+s*.004*np.sin(np.clip(zz/.2, 0, 1)*np.pi), fx)+np.outer(h.floor+y, [0, 1, 0]); rim_ = lambda k, y: np.concatenate([edge_(k, y, 1), edge_(k, y, -1)[::-1]]); z0 = np.zeros(15); so = face_out(grid('sole'+sd, 'leather', np.stack([rim_(.93, z0+.034), rim_(1.02, z0+.031), rim_(1.04, z0+.020), rim_(1.0, arc), rim_(.2, arc+.001)]), True, paint=p_sole, crease=45)); fz = (so.V-rig.pos('ball'+sd))@fd_; fw = step(-.02, .03, fz); add(on(so, ('foot'+sd, 1-fw), ('ball'+sd, fw)))
        # greaves: shin plate, knee cop with fin, calf strap
        ang = lambda w: (lambda S, T: ((S-.5)*2*w(T), T)); shin = lambda a, t, off: leg.at(a, .600+t*.325, off)
        add(onbody(plate('greave'+sd, 'metal', shin, lambda S, T: ((S-.5)*2*(1.18-.30*T), T+.10*(1-np.abs(2*S-1))*(1-T)*-1+.06*(1-np.abs(2*S-1))*T), 9, 9, .007, .003, .009, off=.025, bump=lambda S, T: .012*np.exp(-np.abs(S-.5)/.10)*(1-.4*T), paint=p_steel(), dens=1.3)))
        kc = leg.at(np.array(0.), np.array(.515), .012); kd = dome(kc-V3(0, 0, .035), np.stack([V3(1, 0, 0), V3(0, 0, 1), V3(0, -1, 0)], 1), (.056, .058, .062)); add(on(plate('knee'+sd, 'metal', kd, lambda S, T: (np.arctan2((S-.5)*1.7, (T-.5)*-2.1*(1)), np.clip(np.hypot((S-.5)*1.7, (T-.5)*2.1)*.34, 0, .6)), 9, 9, .007, .003, .007, off=.002, bump=lambda S, T: .010*np.exp(-np.abs(S-.5)/.12), paint=p_steel(seed=3), dens=1.3), ('calf'+sd, .55), ('thigh'+sd, .45)))
        for tt_ in (.70, .86):
            a = np.linspace(0, 2*np.pi, 25)[:-1]; R_ = leg.at(a, tt_+.012*np.cos(a), .0155); N_ = unit(R_-leg.at(a, tt_, -.05)); add(onbody(ribbon('gstrap'+sd, 'leather', R_, N_, .016, .004, True, paint=p_leather(LEA, 24))))
    # --- hands and gauntlets
    for s, sd in ((1, '_l'), (-1, '_r')):
        el, wr = rig.pos('lowerarm'+sd), rig.pos('hand'+sd); big = 1.10 if s > 0 else 1.22; hv = h.v.copy(); hand = h.v[:, 0]*s > 0; hand &= np.array([rig.names[k][-2:] == sd and rig.names[k].startswith(('hand', 'index', 'middle', 'ring', 'pinky', 'thumb')) for k in dom]) | ((h.v-wr)@unit(wr-el) > -.03)&arm; V, F, ix = cut(h.v, h.tris, hand); N = normals(h.v, h.tris)[ix]; kb = (V-wr)@unit(rig.pos('middle_01'+sd)-wr); V = V+N*(.0022 if s > 0 else .0045)*step(-.03, .02, kb)[:, None]; p = Part('hand'+sd, 'leather', V, F, paint=p_hand('#2f3540', 25) if s > 0 else p_hand('#4b4843', 26), dens=.9, ink=.7); p.W = W[ix]; unwrap(p, angle=70); add(p)
        fa = Sheath(tree, [mix(el, wr, .12), mix(el, wr, .55), mix(el, wr, .98)], ref=-s*rig.W[ind('lowerarm'+sd)][:, 0], nt=32, na=48, rmax=.07, round_=2, even=3); dors = -s*rig.W[ind('hand'+sd)][:, 0]; fd = unit(rig.pos('middle_01'+sd)-wr); ax = unit(wr-el); dz = -s*rig.W[ind('lowerarm'+sd)][:, 0]; dx = np.cross(ax, dz); HR = np.stack([np.cross(fd, dors), fd, dors], 1)
        def fing(name, mat, pnt, sc, seed, **kw):  # a plate on the back of each finger bone
            for k, f in enumerate(('index', 'middle', 'ring', 'pinky', 'thumb')):
                for q in (1, 2, 3):
                    b = f'{f}_0{q}{sd}'; i = ind(b); a = rig.P[i]; e = rig.pos(f'{f}_0{q+1}{sd}') if q < 3 else a+unit(a-rig.pos(f'{f}_02{sd}'))*.022; up = -s*rig.W[i][:, 0]; up = unit(up-unit(e-a)*(up@unit(e-a))); l = np.linalg.norm(e-a); R_ = np.stack([np.cross(unit(e-a), up), unit(e-a), up], 1); yield k, q, b, mix(a, e, .5), R_, l, up
        if s > 0:  # ice: dark glove, steel cuff, shards
            add(onbody(fa.tube('wrapL', 'cloth', 20, 10, .0, .42, .004, None, paint=p_wrap('#3a3f49', 5)))); cuffp = lambda a, t, q: .010+.016*(1-q)**2+.004*np.sin(q*np.pi)
            bc = fa.tube('bracerL', 'metal', 24, 9, .30, .99, cuffp, None, paint=p_steel('#7f97b8', 7, False), crease=60); bc.X['edge'] = ((bc.X['along'] < .02)|(bc.X['along'] > .98)).astype(float); [add(onbody(q)) for q in solid(bc, .004)]
            for tq in (.33, .66, .955): a = np.linspace(0, 2*np.pi, 21)[:-1]; R_ = fa.at(a, tq, .0125+.016*(1-(tq-.3)/.69)**2+.003); add(onbody(ribbon('brL', 'metal', R_, unit(R_-fa.at(a, tq, -.03)), .011, .004, True, paint=p_gold)))
            C = []; spec = [(.52, 0., .225, .030, 1.15, 0), (.40, .55, .165, .023, 1.05, .25), (.42, -.55, .175, .024, 1.05, -.25), (.66, .30, .135, .021, .95, .12), (.68, -.34, .125, .020, .95, -.15), (.80, .02, .115, .019, .8, 0), (.34, 1.0, .105, .017, 1.1, .5), (.36, -1.05, .11, .018, 1.1, -.5), (.58, .85, .085, .015, .9, .5), (.60, -.9, .09, .015, .9, -.45)]
            for k, (t_, a_, l_, r_, lean, sp) in enumerate(spec): p0 = fa.at(np.array(a_), np.array(t_), .004); out_ = unit(p0-fa.at(np.array(a_), np.array(t_), -.04)); C.append(crystal('ice', 'crystal', p0-out_*.008, out_*1.0-ax*lean*.95+dx*sp*.25, l_, r_, 6, 60+k, paint=p_ice, dens=.9))
            K = mix(wr, rig.pos('middle_01_l'), .55)+dors*.020
            for k, (dx_, dy_, l_, r_) in enumerate([(0, 0, .062, .014), (.018, .008, .045, .011), (-.018, .006, .048, .011), (.004, -.022, .04, .010)]): C.append(crystal('ice', 'crystal', K+HR[:, 0]*dx_+HR[:, 1]*dy_-dors*.006, dors*.8-fd*.75+HR[:, 0]*dx_*9, l_, r_, 6, 80+k, paint=p_ice, dens=.9))
            ic = C[:10]; j1 = join('iceArm', ic); j1.ink[:] = .8; add(on(j1, 'lowerarm_l')); j2 = join('iceHand', C[10:]); j2.ink[:] = .8; add(on(j2, 'hand_l'))
            hp = plate('handL', 'metal', lambda a, t, off: K[None]*0+(mix(wr, rig.pos('middle_01_l'), .55)+dors*.011)+HR[:, 0]*np.asarray(a)[..., None]+fd*np.asarray(t)[..., None]+dors*(np.asarray(off)-np.asarray(a)**2*9-np.asarray(t)**2*3)[..., None], lambda S, T: ((S-.5)*.066*(1-.25*np.abs(T-.5)), (T-.5)*.070), 6, 6, .005, .002, .006, off=.004, paint=p_steel('#7f97b8', 8)); add(on(hp, 'hand_l'))
            for k, q, b, c, R_, l, up in fing('f', 'metal', None, 1, 0): add(on(box('fp', 'metal', c+up*.0085, R_, (.0125 if k != 3 else .0105, l*.80, .0075), .0022, paint=p_steel('#7f97b8', 9, False), dens=.6, ink=.5), b))
        else:  # living stone: slabs round the forearm, bronze frames, green cells
            add(onbody(fa.tube('wrapR', 'leather', 20, 10, -.05, .50, .004, None, paint=p_wrap(LEA, 4, .4)))); S_ = []; g = np.random.default_rng(5)
            add(onbody(fa.tube('stoneCore', 'stone', 20, 9, .24, 1.0, lambda a, t, q: .016+.012*(1-q), None, paint=p_stone2, crease=40)))
            for r_, (tq, n, l_, w_, h_) in enumerate([(.28, 6, .080, .060, .046), (.56, 6, .070, .054, .040), (.82, 5, .056, .050, .034)]):
                for k in range(n):
                    a_ = 2*np.pi*(k+.5*(r_ % 2))/n
                    if r_ < 3 and np.cos(a_) > .80: continue
                    c = fa.at(np.array(a_), np.array(tq+g.uniform(-.02, .02)), .018); o_ = unit(c-fa.at(np.array(a_), np.array(tq), -.04)); S_.append(rock('slab', 'stone', c, np.stack([np.cross(ax, o_), ax, o_], 1)@axis_rot([0, 0, 1], g.uniform(-.15, .15)), (w_, l_*g.uniform(.95, 1.2), h_*g.uniform(.9, 1.2)), 100+r_*10+k, 15, .0035, .42, paint=p_stone, dens=.9))
            j1 = join('slabs', S_); add(on(j1, 'lowerarm_r'))
            def cell(c, n, up_, r, bone, shape=None, nm='cell'):
                R_ = frame(n, up_); a = np.linspace(0, 2*np.pi, 18, endpoint=False); rr = r*(shape(a) if shape else 1); G = np.stack([np.stack([rr*np.cos(a)*k, rr*np.sin(a)*k, 0*a+z], 1) for k, z in ((1, 0), (.96, r*.20), (.72, r*.36), (.38, r*.46), (.02, r*.50))]); p = grid(nm, 'glow', G, True, paint=p_cell, dens=1.6, ink=0); p.X['core'] = np.repeat([0, .2, .6, .9, 1.], 18); p = face_out(p, V3(0, 0, -.1)).move(R_, c); add(on(p, bone)); b = ring('bezel', 'metal', c-np.asarray(n)*.004, R_, r*1.16, r*.24, r*.34+.004, 24, shape, paint=p_gold, dens=1.2); add(on(b, bone)); st_ = []
                for k in range(6): a_ = k*np.pi/3+.3; st_.append(rock('claw', 'stone', c+R_@V3(np.cos(a_)*r*1.5, np.sin(a_)*r*1.5, -.006), R_@axis_rot([0, 0, 1], a_), (r*.62, r*.85, r*.75), 200+k, 14, .0028, .45, paint=p_stone, dens=.9))
                add(on(join('claws', st_), bone))
            hexa = lambda a: np.cos(np.pi/6)/np.cos((a % (np.pi/3))-np.pi/6)
            c1 = fa.at(np.array(0.), np.array(.27), .046); cell(c1, unit(dz-ax*.35), ax, .034, 'lowerarm_r'); c2 = fa.at(np.array(0.), np.array(.70), .034); cell(c2, dz, ax, .022, 'lowerarm_r', hexa); K = mix(wr, rig.pos('middle_01_r'), .60)+dors*.027; cell(K, dors, fd, .0195, 'hand_r', hexa)
            H_ = [rock('kn', 'stone', rig.pos(f'{f}_01_r')+dors*.010+fd*.002, HR, (.024, .026, .022), 300+k, 14, .003, .5, paint=p_stone, dens=.9) for k, f in enumerate(('index', 'middle', 'ring', 'pinky'))]+[rock('hb', 'stone', mix(wr, rig.pos('middle_01_r'), .30)+dors*.010+HR[:, 0]*x_, HR, (.036, .045, .026), 310+int(x_*99), 15, .003, .45, paint=p_stone, dens=.9) for x_ in (-.022, .022)]; add(on(join('knuck', H_), 'hand_r'))
            for k, q, b, c, R_, l, up in fing('f', 'stone', None, 1, 0): add(on(rock('fr', 'stone', c+up*.004, R_, (.0245 if k != 3 else .021, l*1.02, .0245), 320+k*3+q, 18, .0028, .5, paint=p_stone, dens=.7, ink=.6), b))
            # one small cell that lives in the forearm's side
            c3 = fa.at(np.array(1.25), np.array(.50), .040); cell(c3, unit(c3-fa.at(np.array(1.25), np.array(.52), -.04)), ax, .014, 'lowerarm_r', hexa); c3 = fa.at(np.array(-1.25), np.array(.50), .040); cell(c3, unit(c3-fa.at(np.array(-1.25), np.array(.52), -.04)), ax, .014, 'lowerarm_r', hexa)
    # --- arm dressing: black bands on the left arm, strap and pauldron on the right
    ua = {}
    for s, sd in ((1, '_l'), (-1, '_r')): sh, el = rig.pos('upperarm'+sd), rig.pos('lowerarm'+sd); ua[sd] = Sheath(tree, [mix(sh, el, .30), mix(sh, el, .6), mix(sh, el, .98)], ref=V3(s*.8, .5, .0), nt=30, na=40, rmax=.08, round_=1, even=2)
    add(onbody(ua['_l'].tube('bandL', 'cloth', 20, 11, .22, .74, .0045, None, paint=p_wrap('#262a33', 4, .3)))); add(onbody(ua['_r'].tube('bandR', 'cloth', 20, 7, .62, .92, .0045, None, paint=p_wrap('#8d7a5e', 3, .3))))
    sh, el = rig.pos('upperarm_r'), rig.pos('lowerarm_r'); ad = unit(el-sh); up = unit(V3(-.75, .66, .05)); RR = np.stack([np.cross(up, V3(0, 0, 1)), up, V3(0, 0, 1)], 1); RR[:, 0] = unit(RR[:, 0]); RR[:, 2] = np.cross(RR[:, 0], RR[:, 1]); pc = sh+V3(.004, -.012, -.004)
    dm = dome(pc, RR, (.084, .088, .086)); flat = lambda w, l0, l1: (lambda S, T: (np.arctan2((S-.5)*w, -(l0+(l1-l0)*T)), np.hypot((S-.5)*w, l0+(l1-l0)*T)))
    # lames run from the crown of the shoulder down the arm; x of the dome frame points along the arm
    def lame(l0, l1, w, lift): return lambda S, T: ((lambda X, Y: (np.arctan2(-Y, X), np.hypot(X, Y)))((S-.5)*w*(1-.12*(2*T-1)**2), l0+(l1-l0)*T+.035*(1-(2*S-1)**2)*1))
    for k, (l0, l1, w, o_, pn) in enumerate([(-.22, .13, .86, .016, p_hex), (.08, .27, .80, .010, p_steel(seed=12)), (.22, .40, .70, .004, p_steel(seed=13))]): add(on(plate(f'pauldron{k}', 'metal', dm, lame(l0, l1, w, 0), 11, 7, .007, .003, .008, off=o_, paint=pn, dens=1.5), ('upperarm_r', .62-.0*k), ('clavicle_r', .38)))
    a = np.linspace(0, 2*np.pi, 21)[:-1]; R_ = ua['_r'].at(a, .22, .004); add(onbody(ribbon('pstrap', 'leather', R_, unit(R_-ua['_r'].at(a, .22, -.03)), .020, .004, True, paint=p_leather(LEA, 27))))
    # --- belts, harness, pouches
    waist = bvh(np.concatenate([p.V for p in P if p.name == 'tunic']), P[[p.name for p in P].index('tunic')].tris())
    def loop(y, tilt, roll, off, n=40): a = np.linspace(0, 2*np.pi, n, endpoint=False); q = np.stack([.15*np.sin(a), y+tilt*np.cos(a)+roll*np.sin(a), .12*np.cos(a)], 1); return torso_ring(q, off)
    def torso_ring(q, off): t = np.interp(q[:, 1], torso.C[:, 1], np.linspace(0, 1, torso.nt)); a = np.arctan2(q[:, 0], q[:, 2]); R_ = torso.at(a, t, off); R_ = (np.roll(R_, 1, 0)+np.roll(R_, -1, 0)+2*R_)/4; c = torso.at(a*0, t, 0)*0+np.stack([0*a, q[:, 1], np.interp(q[:, 1], torso.C[:, 1], torso.C[:, 2])], 1); return R_, unit((R_-c)*[1, 0, 1])
    R_, N_ = loop(1.0, -.004, .0, .022); add(onbody(ribbon('belt1', 'leather', R_, N_, .046, .006, True, paint=p_leather(LEA, 28), dens=1.2)))
    R2, N2 = loop(.955, -.012, .030, .030); add(onbody(ribbon('belt2', 'leather', R2, N2, .030, .005, True, paint=p_leather('#54382a', 29), dens=1.2)))
    f = R_[0]; add(onbody(ring('buckle', 'metal', f+V3(0, 0, .006), frame(V3(0, .1, 1)), .030, .006, .006, 32, lambda a: 1/np.maximum(np.abs(np.cos(a))*.86, np.abs(np.sin(a))*1.05), paint=p_gold, dens=2))); add(onbody(box('prong', 'metal', f+V3(0, 0, .011), np.eye(3), (.046, .006, .005), .0015, paint=p_gold, dens=1.5)))
    f = R2[38]; add(onbody(ring('buckle2', 'metal', f+N2[38]*.006, frame(N2[38]), .020, .0045, .005, 28, lambda a: 1/np.maximum(np.abs(np.cos(a)), np.abs(np.sin(a))), paint=p_gold, dens=2)))
    for i_, (w_, h_) in ((9, (.066, .075)), (12, (.050, .062)), (29, (.060, .070))):
        c, n = R2[i_], N2[i_]; fr = frame(n); c = c+n*.026-V3(0, .030, 0); add(on(box('pouch', 'leather', c, fr, (w_, h_, .040), .008, 2, paint=p_leather(LEA, 30, False), dens=1.1), ('pelvis', 1.))); add(on(box('flap', 'leather', c+V3(0, h_*.27, 0)+n*.003, fr, (w_*1.08, h_*.52, .044), .007, 2, paint=p_leather('#8a5c3c', 31, False), dens=1.1), ('pelvis', 1.))); add(on(box('stud', 'metal', c+V3(0, h_*.10, 0)+n*.027, fr@axis_rot([0, 0, 1], .785), (.011, .011, .006), .002, paint=p_gold), ('pelvis', 1.)))
    pts = [torso.at(np.array(a_), np.array(t_), .016) for a_, t_ in ((-2.45, .84), (-1.9, .93), (-1.1, .955), (-.62, .88), (-.18, .70), (.35, .52), (.95, .36), (1.7, .31), (2.5, .36), (3.3, .55), (3.75, .78))]; hs = strap('harness', 'leather', pts, waist, .034, .005, .004, 46, True, paint=p_leather(LEA, 32), dens=1.2); add(onbody(hs)); c = torso.at(np.array(.02), np.array(.62), .022); n = unit(c-torso.at(np.array(.02), np.array(.62), -.05)); add(onbody(ring('hbuckle', 'metal', c, frame(n, (.6, 1, 0)), .022, .005, .005, 28, lambda a: 1/np.maximum(np.abs(np.cos(a))*.9, np.abs(np.sin(a))*1.1), paint=p_gold, dens=2)))
    # --- hair
    H = []; cy = E[1]
    def hl(pts, w, out=(0, .2, 1), **k): H.append(lock('hair', 'hair', pts, w, out, paint=p_hair, dens=1.3, **k))
    for s in (1, -1):
        hl([(s*.004, cy+.088, .085), (s*.022, cy+.080, .122), (s*.051, cy+.052, .137), (s*.070, cy+.008, .124), (s*.073, cy-.040, .112), (s*.066, cy-.075, .106)], [.020, .036, .038, .030, .018, .001], (s*.3, 0, 1))
        hl([(s*.030, cy+.085, .07), (s*.060, cy+.064, .100), (s*.078, cy+.015, .096), (s*.083, cy-.045, .082), (s*.078, cy-.105, .082), (s*.082, cy-.140, .092), (s*.074, cy-.168, .104)], [.022, .040, .042, .038, .030, .018, .001], (s*.8, 0, 1), curl=s*.4)
        hl([(s*.045, cy+.07, .04), (s*.078, cy+.03, .060), (s*.088, cy-.04, .050), (s*.088, cy-.11, .050), (s*.090, cy-.14, .066), (s*.088, cy-.170, .082), (s*.080, cy-.190, .096)], [.03, .046, .046, .042, .034, .020, .001], (s, 0, .6), curl=s*.5)
        hl([(s*.002, cy+.090, .09), (s*.012, cy+.078, .133), (s*.027, cy+.060, .149), (s*.036, cy+.044, .150), (s*.038, cy+.033, .148)], [.014, .022, .020, .012, .001], (s*.2, 0, 1))
    hl([(.008, cy+.090, .09), (-.004, cy+.076, .136), (-.016, cy+.044, .153), (-.012, cy+.012, .152), (.000, cy-.012, .146)], [.014, .020, .017, .010, .0008], (0, 0, 1))
    th = np.linspace(-1, 1, 15); ph = np.linspace(0, 1, 7); TT, PP = np.meshgrid(th, ph); cap = np.stack([.083*np.sin(TT*1.75)*np.cos(PP*.9-.25), cy+.035+.075*np.sin(PP*1.3+.02)*(1-.25*TT**2)-.02*TT**2, .015+.100*np.cos(TT*1.75)*np.cos(PP*1.25)], -1); hc = face_out(grid('haircap', 'hair', cap, paint=p_hair, dens=.8), V3(0, cy, 0)); hc.V = clear(hc.V, tree, .004); H.append(hc)
    # --- cloth that swings: cloak, skirt, hood, cowl
    hood = np.array([[(.064, 1.432, .078), (.096, 1.505, .104), (.106, 1.600, .128), (.084, 1.700, .150), (0, 1.754, .168)], [(.094, 1.424, .050), (.118, 1.508, .062), (.129, 1.604, .070), (.106, 1.722, .086), (0, 1.789, .094)], [(.108, 1.420, .000), (.130, 1.500, -.006), (.138, 1.600, -.012), (.114, 1.732, -.018), (0, 1.815, -.030)], [(.098, 1.416, -.058), (.118, 1.490, -.086), (.122, 1.590, -.108), (.096, 1.722, -.120), (0, 1.820, -.150)], [(.060, 1.412, -.096), (.074, 1.476, -.138), (.076, 1.572, -.172), (.056, 1.700, -.188), (0, 1.776, -.212)], [(0, 1.410, -.108), (0, 1.470, -.156), (0, 1.566, -.196), (0, 1.680, -.214), (0, 1.744, -.226)]])*[.95, 1, .97]+[0, .006, 0]; full = np.concatenate([hood, (hood[:, 3::-1]*[-1, 1, 1])], 1); G = surface(full, 27, 57); u, v = np.meshgrid(np.linspace(0, 1, 57), np.linspace(0, 1, 27))
    fH = creases([(.04, .10, .30, .55, .028, .010, .03), (.96, .10, .70, .55, .028, .007, -.03), (.02, .35, .24, .80, .030, .009, .03), (.98, .35, .76, .80, .030, .009, -.03), (.36, .20, .44, .75, .030, .005, .01), (.64, .20, .56, .75, .030, .005, -.01), (.12, .05, .36, .22, .024, .005, .02), (.88, .05, .64, .22, .024, .005, -.02), (.00, .95, .30, .62, .034, .010, .05), (1., .95, .70, .62, .034, .010, -.05), (.06, .62, .46, .50, .034, .009, -.06), (.94, .62, .54, .46, .034, .009, .06), (.05, .78, .42, .74, .030, .010, -.05), (.95, .78, .58, .72, .030, .010, .05)], False); tmp = grid('t', 'x', G); nn = normals(tmp.V, tmp.F).reshape(G.shape); nn *= np.sign((nn*(G-V3(0, 1.6, 0))).sum())
    fo_ = fH(u, v); G = G+nn*(fo_-.0015)[..., None]; G[-1, :, 0] = 0; hd = face_out(grid('hood', 'cloth', G, paint=p_hood, dens=1.15, fold=fo_.ravel()), V3(0, 1.6, 0)); hd.X['u'], hd.X['v'] = u.ravel(), v.ravel()
    a = np.linspace(0, 2*np.pi, 52, endpoint=False); rows = [(.088, .088, 1.462, .018), (.104, .102, 1.484, .014), (.124, .116, 1.470, .008), (.142, .126, 1.436, .002), (.166, .140, 1.408, -.004), (.190, .152, 1.378, -.008), (.204, .160, 1.346, -.010)]; rr = spline(np.array(rows), 15); C = []
    fC = creases([(.02, .15, .30, .40, .05, .012, .05), (.98, .18, .68, .45, .05, .012, -.05), (.10, .45, .42, .62, .05, .010, .04), (.90, .48, .55, .66, .05, .010, -.03), (.00, .55, .22, .85, .045, .010, .05), (.97, .60, .76, .88, .045, .010, -.05), (.35, .25, .65, .28, .05, .009, .06)]); vv = np.linspace(0, 1, 15)
    for i, (rx, rz, y, cz) in enumerate(rr): fr = np.exp(-(np.angle(np.exp(1j*a))/.62)**2); C.append(np.stack([rx*np.sin(a), y-.048*fr*step(.1, .9, vv[i])-.012*(1-np.cos(a))*0+.0*a, cz+(rz+.018*fr*step(.3, 1, vv[i]))*np.cos(a)], 1))
    C = np.array(C); AA, VV = np.meshgrid(a/(2*np.pi), vv); d = unit(C-V3(0, 1.38, 0)); fo_ = fC(AA, VV); C = clear(C, bvh(np.concatenate([h.v[h.body]]), np.searchsorted(h.body, h.tris)), .022)+d*fo_[..., None]; cw = face_out(grid('cowl', 'cloth', C, True, paint=p_cowl, fold=fo_.ravel()), V3(0, 1.36, 0)); [add(onbody(q, 6)) for q in solid(cw, .006, ('cloth', p_lining))]
    # cloak: from the shoulders, behind the arms, to the thighs
    nu, nv = 45, 30; u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv)); top = 1.385-.030*np.abs(u)**2; bot = .640+.085*np.abs(u)**1.5-.105*np.clip(u, 0, 1)**5-.075*np.clip(-u, 0, 1)**5; y = top+(bot-top)*v; ph = u*mix(1.86, 1.28, step(.0, .30, v)); rx = np.interp(y, [.70, .95, 1.15, 1.30, 1.36, 1.40], [.290, .248, .220, .220, .207, .175]); rz = np.interp(y, [.70, .95, 1.15, 1.30, 1.36, 1.40], [.268, .220, .178, .162, .147, .124]); cz = np.interp(y, [.7, 1.0, 1.4], [-.012, -.004, -.008])
    fK = creases([(.50, .02, .47, 1.3, .030, .034, .01), (.40, .00, .34, 1.3, .028, .036, -.01), (.60, .02, .62, 1.3, .028, .034, .01), (.30, .02, .20, 1.3, .030, .034, -.01), (.70, .02, .76, 1.3, .030, .036, .01), (.18, .10, .08, 1.25, .026, .020, 0), (.82, .10, .90, 1.25, .026, .020, 0), (.10, .03, .46, .30, .030, .010, .05), (.90, .03, .54, .32, .030, .010, -.05), (.22, .0, .50, .20, .026, .008, .05), (.78, .0, .50, .22, .026, .008, -.05)], False); fo_ = fK((u+1)/2, v)-.010*v
    R1 = lambda o: np.stack([(rx+o)*np.sin(ph), y, cz-(rz+o)*np.cos(ph)], -1); K = clear(R1(0), tt, .014); K = K+np.stack([np.sin(ph), 0*ph, -np.cos(ph)], -1)*fo_[..., None]; ck = face_out(grid('cloak', 'cloth', K, paint=p_cloak, dens=1.15, fold=fo_.ravel()), V3(0, 1.05, .05)); ck.X['u'], ck.X['v'] = (u.ravel()+1)/2, v.ravel()
    # skirt: wraps the back and the left side, open over the right thigh; a tabard in front
    def panel(name, p0, p1, hemy, y0, rows_, cols, flare=1., fold=None, paint=p_skirt): u, v = np.meshgrid(np.linspace(0, 1, cols), np.linspace(0, 1, rows_)); ph = mix(p0(v), p1(v), u); yb = hemy(u); y = y0+(yb-y0)*v; rx = np.interp(y, [.45, .6, .8, .92, 1.0], [.238*flare, .228*flare, .206, .182, .158]); rz = np.interp(y, [.45, .6, .8, .92, 1.0], [.200*flare, .188*flare, .165, .145, .126]); cz = np.interp(y, [.45, .9, 1.], [.006, .0, .0]); fo = fold(u, v) if fold else 0*u; X = np.stack([rx*np.sin(ph), y, cz+rz*np.cos(ph)], -1); X = X+np.stack([np.sin(ph), 0*ph, np.cos(ph)], -1)*fo[..., None]; p = face_out(grid(name, 'cloth', X, paint=paint, dens=1.05, fold=fo.ravel()), V3(0, .75, 0)); p.X['u'], p.X['v'] = u.ravel(), v.ravel(); return p
    fS = creases([(.06+.118*k, .04, .03+.125*k, 1.3, .020, .020+.004*(k % 2), .006*(-1)**k) for k in range(9)], False); sb = panel('skirt', lambda v: .66+.06*v, lambda v: 2*np.pi-1.45-.10*v, lambda u: .505+.05*np.cos(u*2*np.pi)*0+.085*(np.abs(2*u-1)**3)-.025*np.exp(-((u-.94)/.06)**2), .965, 20, 51, 1., fS); ft_ = creases([(.30, .0, .24, 1.3, .07, .010, 0), (.70, 0, .74, 1.3, .07, .010, 0)], False); tb = panel('tabard', lambda v: -.40+.05*v, lambda v: .34-.05*v, lambda u: .600-.075*(1-np.abs(2*u-1)), .965, 16, 11, .98, ft_)
    lt = [q for q in P if q.name.startswith('trousers')]; lt = bvh(np.concatenate([lt[0].V, lt[1].V]), np.concatenate([lt[0].tris(), lt[1].tris()+len(lt[0].V)])); sb.V = clear(sb.V, lt, .012); tb.V = clear(tb.V, lt, .012)
    # spring bones
    R0 = rig.copy(); G_ = lambda p, cols, rows_, us, vs, c_, r_: [[p.V.reshape(r_, c_, 3)[int(round(v*(r_-1))), int(round(u*(c_-1)))] for v in vs] for u in us]
    chains(rig, 'cloak', G_(ck, 0, 0, [0, .25, .5, .75, 1], [.16, .37, .58, .79, 1], nu, nv), 'spine_03'); chains(rig, 'skirt', G_(sb, 0, 0, [0, .2, .4, .6, .8, 1], [.08, .39, .70, 1], 51, 20), 'pelvis'); chains(rig, 'tab', G_(tb, 0, 0, [.5], [.08, .39, .70, 1], 11, 16), 'pelvis'); hk = [[(s*.082, cy-.09, .075), (s*.090, cy-.18, .085), (s*.082, cy-.28, .108)] for s in (1, -1)]; chains(rig, 'hair', hk, 'Head'); chains(rig, 'hood', [[(0, 1.77, -.14), (0, 1.810, -.25)]], 'Head')
    for p in P: p.W = pad(p.W, rig)
    shw = lambda p: smooth(transfer(p.V, h.v, h.tris, W, tree), neighbours(p.F, len(p.V)), 10, .5); w = shw(ck); ck.W = sheet_weights(rig, 'cloak', 5, 4, ck.X['u'], ck.X['v'], w, .16); sb.W = sheet_weights(rig, 'skirt', 6, 3, sb.X['u'], sb.X['v'], 'pelvis', .10); tb.W = sheet_weights(rig, 'tab', 1, 3, tb.X['u'], tb.X['v'], 'pelvis', .10)
    low = step(1.50, 1.40, hd.V[:, 1]); tipw = step(.55, 1, hd.X['v'])*step(.28, .5, hd.X['u'])*step(.72, .5, hd.X['u'])*.9; hd.W = blend(rig, len(hd.V), ('Head', (1-low*.75)*(1-tipw)), ('sp_hood_0_0', tipw*(1-low)), ('spine_03', low*.55), ('neck_01', low*.2))
    for p in H: q = p.V[:, 1]; w = step(cy-.07, cy-.12, q); r = step(cy-.15, cy-.21, q); s = '0' if p.V[:, 0].mean() > 0 else '1'; w = w*(np.abs(p.V[:, 0]) > .05); p.W = blend(rig, len(p.V), ('Head', 1-w), (f'sp_hair_{s}_0', w*(1-r)), (f'sp_hair_{s}_1', w*r)); add(p)
    nh = hd.N(); eh = neighbours(hd.F, len(hd.V)); ns = unit(smooth(nh, eh, 14, .5)); hd.soft = (ns, np.full(len(hd.V), .8))
    for p, t_ in ((ck, .0055), (sb, .005), (tb, .005), (hd, .009)): P.extend(solid(p, t_, ('cloth', p_lining)))
    # --- gold: hood diamond, throat clasp, cord
    def diamond(c, n, up_, w_, h_, bone, gem=True):
        R_ = frame(n, up_); sh_ = lambda a: 1/(np.abs(np.cos(a))/w_+np.abs(np.sin(a))/h_); add(on(ring('diamond', 'metal', c, R_, 1., min(w_, h_)*.24, .006, 24, lambda a: sh_(a)*.82, paint=p_gold, dens=2.), bone)); a = np.arange(4)*np.pi/2; r_ = sh_(a+1e-6)*.62; V = np.concatenate([np.stack([r_*np.cos(a), r_*np.sin(a), 0*a+.001], 1), [[0, 0, .0075]]]); ge = Part('gem', 'crystal' if gem else 'metal', V, np.array([(i, (i+1) % 4, 4) for i in range(4)]), paint=(lambda t: pt.glow(t, '#178a34', '#57dd74', '#eaffc8', 43, 40)) if gem else p_gold, crease=10, ink=0, dens=1.6); ge.move(R_, c); add(on(ge, bone))
    top = hd.V.reshape(27, 57, 3)[11, 28]; nt_ = unit(hd.N().reshape(27, 57, 3)[11, 28]*[0, 1, 1]); diamond(top+nt_*.003, nt_, V3(0, .2, 1), .030, .050, 'Head', True)
    qb = hd.V.reshape(27, 57, 3); nb_ = unit(hd.N().reshape(27, 57, 3)[24, 28]*[0, 1, 1]); nb_ = nb_*np.sign(nb_@V3(0, .3, -1)); diamond(qb[24, 28]+nb_*.004, nb_, V3(0, 1, 0), .034, .052, 'Head', False)
    f = cw.V.reshape(15, 52, 3)[11, 0]; nf = unit(V3(0, .28, 1)); diamond(f+nf*.010, nf, V3(0, 1, 0), .027, .036, 'spine_03')
    for s in (1, -1): f2 = cw.V.reshape(15, 52, 3)[11, (4*s) % 52]; nf2 = unit(V3(s*.45, .28, 1)); add(on(box('wing', 'metal', f2+nf2*.008, frame(nf2, (s*.35, 1, 0)), (.040, .016, .006), .002, paint=p_gold, dens=1.5), 'spine_03'))
    for p in P: p.V = p.V-[0, h.floor, 0]
    for q in rig.P[1:]: q -= [0, h.floor, 0]
    return P, rig, h

if __name__ == '__main__':
    import time; T0 = time.time(); look.clear(); P, rig, h = build(); print('built', round(time.time()-T0, 1), 's', len(P), 'parts', sum(len(p.tris()) for p in P), 'triangles', len(rig.names), 'bones'); pt.occlusion(P, 12 if Q else 48, .16); print('light', round(time.time()-T0, 1)); S = 1024 if Q else 2048
    img = pt.sheet(P, S, 1 if Q else 2); out = os.environ.get('OUT', '.'); tex = pt.save(img, f'{out}/wren_base.webp', 92); png = pt.save(img, f'{out}/wren_base.png'); print('painted', round(time.time()-T0, 1)); glb.figure(f'{out}/wren_raw.glb', 'wren', P, rig, tex)
    for a in sys.argv[2:]:
        for i, p in enumerate(P): look.to_obj(f'{p.name}{i}', p.V, p.F, p.uv*[1, -1]+[0, 1], png)
        V = {'body': [(0, .08, 4.6, (0, .92, 0), 24), (35, .1, 4.6, (0, .92, 0), 24), (90, .08, 4.6, (0, .92, 0), 24), (180, .15, 4.6, (0, .92, 0), 24), (215, .2, 4.6, (0, .92, 0), 24)], 'face': [(0, 0, 1.2, (0, 1.6, .05), 22), (32, 0, 1.2, (0, 1.6, .05), 22), (150, .2, 1.4, (0, 1.6, 0), 24)], 'arms': [(60, .3, 1.1, (.42, 1.1, .08), 24), (-60, .3, 1.1, (-.42, 1.1, .08), 24), (-150, .3, 1.1, (-.42, 1.1, .08), 24), (150, .3, 1.1, (.42, 1.1, .08), 24)], 'legs': [(20, .2, 2, (0, .35, 0), 24), (160, .2, 2, (0, .35, 0), 24), (0, .3, 1.8, (0, 1.1, 0), 24)]}[a]
        look.shoot(f'{out}/wren_{a}.png', V, (420, 760) if a == 'body' else (520, 560), 12)
    print('done', round(time.time()-T0, 1))

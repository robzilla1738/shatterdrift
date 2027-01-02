"""Looks at every packed sound as the game will get it. usage: audit.py [pack ...]
ms to the blow (to within 10 dB of its loudest), loudness, true peak, what is left on a telephone (above 400 Hz), what is lost in mono, first sample, the seam of loops, floor under speech."""
import json, os, sys, numpy as np, dsp as d
from concurrent.futures import ThreadPoolExecutor
P = os.path.join(os.path.dirname(__file__), '../../public/audio/'); man = json.load(open(P + 'manifest.json')); SR = d.SR
def look(pack, n, k, c, data):
    b = data[c[0]:c[0] + c[1]]; a = d.decode(b, 2); mono = abs(a[:, 0] - a[:, 1]).max() < 1e-3; e = d.env(a, 4); p = e.max(); hit = np.argmax(e > p * d.amp(-10)) / SR * 1000; L = d.loud(a, .1) - 5 if len(a) < SR * .6 else d.loud(a); phone = (d.loud(d.hp(a, 400, 4), .1) - d.loud(a, .1)); m = a.mean(1, keepdims=True); loss = d.loud(np.repeat(m, 2, 1), .4) - d.loud(a, .4); w = []
    if hit > 45 and not c[5]: w.append(f'late {hit:.0f} ms')
    if d.tp(a) > -1: w.append('hot')
    if abs(a[:8]).max() > .02 and not c[5]: w.append(f'starts at {abs(a[:8]).max():.2f}')
    if abs(a[-48:]).max() > .01 and not c[5]: w.append(f'ends at {abs(a[-48:]).max():.3f}')
    if loss < -2.5: w.append(f'mono {loss:.1f}')
    if phone < -14: w.append(f'phone {phone:.0f}')
    if c[5]:
        i, j = int(.06 * SR), int(.06 * SR) + round(c[4] * SR); x = np.concatenate([a[j - 2400:j], a[i:i + 2400]]).mean(1); q = abs(np.diff(x, 2)); s = q[2395:2402].max() / (np.percentile(q, 99.5) + 1e-9); s and s > 1.6 and w.append(f'seam {s:.1f}'); lv = [d.lufs(y) for y in np.array_split(a, 8)]; max(lv) - min(lv) > 9 and w.append(f'uneven {max(lv) - min(lv):.0f} LU')
    if pack.startswith('say_'): floor = np.percentile(d.db(d.env(a, 20)), 4) - d.db(p); floor > -26 and len(a) > SR * .7 and w.append(f'floor {floor:.0f}')
    return f"{pack:12s}{n:14s}{k} {len(a) / SR:6.2f}s hit {hit:4.0f} ms  {L:6.1f} LUFS  peak {d.tp(a):5.1f}  phone {phone:5.1f}  mono {loss:4.1f} {'1' if mono else '2'}ch  bands {[float(v) for v in d.bands(a)]}  {'<<< ' + ', '.join(w) if w else ''}"
for p in sys.argv[1:] or man['packs']:
    data = open(P + p + '.webm', 'rb').read()
    with ThreadPoolExecutor(3) as ex:
        for r in ex.map(lambda x: look(*x), [(p, n, k, c, data) for n, v in man['packs'][p]['clips'].items() for k, c in enumerate(v)]): print(r, flush=True)

"""Reads what measure.mjs rendered. usage: measure.py out [picture.png]   (out.flac and out.json)
Loudness, true peak and range; balance against a reference curve; each bus; speech and own blows against everything else; mono, telephone; clicks; how far and how long the score steps back."""
import json, os, subprocess, sys, numpy as np, dsp as d
SR = 48000; H = SR // 10; f = sys.argv[1]; N = ['master', 'music', 'effects', 'voice', 'air', 'interface']; log = json.load(open(f + '.json'))['log'] if os.path.exists(f + '.json') else []
# A whole match is 90 million frames: everything is worked through a minute at a time.
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f + '.flac', '-f', 's16le', '-'], capture_output=True, check=True).stdout, '<i2').reshape(-1, 7); a = a[:len(a) // H * H]; secs = len(a) / SR; M_, R_ = (lambda x: x[:, :2]), (lambda x: x[:, [2, 3, 5, 6]].sum(1, keepdims=True).repeat(2, 1)); bus = lambda i: (lambda x: x[:, [1 + i, 1 + i]])
def parts(pick, n=60 * SR, lead=SR):
    for i in range(0, len(a), n): k = min(i, lead); yield i, k, pick(a[i - k:i + n].astype(np.float32) / 32768)
def power(pick, shape=lambda x: x):
    """K-weighted power of every tenth of a second."""
    return np.concatenate([(d.kw(shape(x))[k:] ** 2).sum(1).reshape(-1, H).mean(1) for _, k, x in parts(pick)])
def lv(p, n=4): c = np.concatenate([[0], np.cumsum(p)]); return -.691 + 10 * np.log10(np.maximum(c[n:] - c[:-n], 0) / n + 1e-10)
def gated(p): q = lv(p); q = q[q > -70]; g = 10 * np.log10((10 ** (q / 10)).mean()) - 10 if len(q) else 0; q = q[q > g]; return 10 * np.log10((10 ** (q / 10)).mean()) if len(q) else -99.
def lra(p): s = lv(p, 30); s = s[s > -70]; g = 10 * np.log10((10 ** (s / 10)).mean()) - 20; s = s[s > g]; return np.percentile(s, 95) - np.percentile(s, 10)
P = {'master': power(M_), **{n: power(bus(i + 1)) for i, n in enumerate(N[1:])}}; M = {n: lv(p) for n, p in P.items()}; s = M['master']; L = gated(P['master']); tp = max(d.tp(x) for _, _, x in parts(M_)); bad = []; flag = lambda c, t: bad.append(t) if c else None
mono = lambda x: x[:, :2].mean(1, keepdims=True).repeat(2, 1); mid = np.array([[((x[:, 0] - x[:, 1]) ** 2).sum(), ((x[:, 0] + x[:, 1]) ** 2).sum(), (abs(x).max(1) > .84).sum()] for _, _, x in parts(M_, lead=0)]).sum(0); third = lv(P['master'], 30)
print(f'{os.path.basename(f)} {secs:.0f} s: {L:.1f} LUFS integrated, true peak {tp:.2f} dBTP, range {lra(P["master"]):.1f} LU, loudest 0.4 s {s.max():.1f}, loudest 3 s {third.max():.1f}, quietest tenth {np.percentile(s, 10):.1f}'); flag(abs(L + 16) > 1, 'loudness'); flag(tp > -1, 'true peak')
print(f'  in mono {gated(power(mono)) - L:+.1f} LU; sides/mid {10 * np.log10(mid[0] / mid[1]):.1f} dB; on a telephone (above 400 Hz) {gated(power(M_, lambda x: d.hp(x, 400, 4))) - L:+.1f} LU; limiter reached {mid[2] / len(a) * 1e4:.1f} samples in 10000'); print('  minute by minute', [round(float(gated(P['master'][i:i + 600])), 1) for i in range(0, len(P['master']) - 200, 600)])
# A sensible balance: full to 100 Hz, then about 4 dB less an octave, faster above 6 kHz. Within 6 dB of it a mix is neither boomy, boxy nor harsh.
F = [31, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000]; W = np.array([-10, -5, -2, 0, 0, 0, -1, -2, -3, -4, -5, -5.5, -6, -7, -8, -9, -10, -11, -12, -13, -14, -15.5, -17, -18.5, -20.5, -23, -27, -33.])
p = 0
for _, _, x in parts(mono, lead=0): fr, q = d.S.welch(x[:, 0], SR, nperseg=16384); p = p + q * len(x)
q = np.array([10 * np.log10(p[(fr >= x * 2 ** (-1 / 6)) & (fr < x * 2 ** (1 / 6))].sum() + 1e-12) for x in F]); o = q - W; o -= np.median(o[3:25]); print('  against the reference:', ' '.join(f'{x if x < 1000 else str(round(x / 1000, 1)) + "k"}{v:+.0f}' for x, v in zip(F, o))); flag(abs(o[2:26]).max() > 6.5, 'balance at ' + str(F[2 + int(abs(o[2:26]).argmax())]))
for n in N[1:]: q = M[n][M[n] > -50]; print(f"  {n:10s} {gated(P[n]):6.1f} LUFS  middle {np.median(q) if len(q) else -99:6.1f}  loudest {M[n].max():6.1f}  sounding {len(q) / len(s) * 100:3.0f} %")
band = lambda x: d.lp(d.hp(x, 1000), 4500); talk = M['voice'] > -21
# The voice bus is heard before the glue and the rest after their presses: both as they reach the master.
v, r = lv(power(bus(3), band)), lv(power(R_, band)); T = [(l[0], l[2]) for l in log if l[1] == 'play' and l[2].startswith('herald.')]; t = np.arange(len(v)) / 10 + .2; hm = np.zeros(len(v), bool)
for at, n in T: hm |= (t > at + .1) & (t < at + 1.6)
for n, k in (('herald', hm & talk), ('all speech', talk)):
    if k.any(): x = (v - r)[k]; print(f'  {n} over the rest where words live (1-4.5 kHz): {np.median(x):+.1f} dB, worst tenth {np.percentile(x, 10):+.1f}, {k.sum() / 10:.0f} s'); n == 'herald' and flag(np.median(x) < 3, 'herald masked')
# Own heavy blows: how much the effects rise over the half second before, in the band where a blow bites.
up = []; lag = []
for l in log:
    if l[1] == 'blow' and l[3] > 15 and .8 < l[0] < secs - .6:
        i = int(l[0] * SR); x = a[i - int(.7 * SR):i + int(.25 * SR)].astype(np.float32) / 32768; fx = x[:, 3]; e = np.sqrt(np.convolve(d.hp(x[:, [2, 3, 5, 6]].sum(1, keepdims=True), 100)[:, 0] ** 2, np.ones(2400) / 2400, 'same')); c = int(.7 * SR); g = np.sqrt(np.convolve(d.hp(fx[:, None], 100)[:, 0] ** 2, np.ones(2400) / 2400, 'same')); up.append(d.db(g[c:c + 7200].max() + 1e-6) - d.db(np.median(e[:c - 2400]) + 1e-6)); w = abs(fx[c - 480:c + 3600]).reshape(-1, 48).max(1); top = w[10:].max(); lag.append(np.argmax(w[10:] > max(.25 * top, w[:10].max())))
if up: print(f'  {len(up)} own heavy blows stand {np.median(up):+.1f} dB over what was there before (worst tenth {np.percentile(up, 10):+.1f}); they begin {np.median(lag):.0f} ms after the tick of contact, nine in ten within {np.percentile(lag, 90):.0f} ms')
# A click is a jump much steeper than its neighbourhood, in the music where nothing should jump.
best = (0, 0); join = 0; J = np.array([l[0] for l in log if l[1] == 'part' and l[0] > .2])
for i, k0, x in parts(lambda x: x[:, 2], lead=2000):
    j = abs(np.diff(x, 2)); k = (j / (np.sqrt(np.maximum(np.convolve(j ** 2, np.ones(960) / 960, 'same'), 0)) + 1e-4))[k0:]; best = max(best, (float(k.max()), (i + k.argmax()) / SR))
    for at in J:
        q = int((at - .1) * SR) - i
        if 0 <= q < len(k): join = max(join, float(k[q:q + int(.3 * SR)].max()))
print(f'  steepest jump in the music {best[0]:.1f} times its surroundings at {best[1]:.1f} s; at the joins {join:.1f}')
q = [l for l in log if l[1] == 'duck' and l[2] == 'music']
if q:
    print(f'  the score steps back {np.median([l[3] for l in q]):.1f} dB (deepest {max(l[3] for l in q):.1f}) for {len(q) / 10 / secs * 100:.0f} % of the time')
    D = np.zeros(len(a) // H + 2)
    for l in q: D[min(round(l[0] * 10), len(D) - 1)] = l[3]
    # How long the score needs to be whole again after the last of a run of presses.
    back = []; i = 0
    while i < len(D):
        if D[i] > 3:
            j = i
            while j < len(D) and D[j] > 0: j += 1
            k = i + int(np.flatnonzero(D[i:j] > D[i:j].max() * .8)[-1]); back.append((j - k) / 10); i = j
        i += 1
    if back: print(f'  and is back within {np.median(back):.1f} s of the last press (nine in ten within {np.percentile(back, 90):.1f} s)')
print('  >>> ' + (', '.join(bad) if bad else 'within every target'))
if len(sys.argv) > 2:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as Q
    mm = np.concatenate([x[:, 0][::2] for _, _, x in parts(mono, lead=0)]); g, ax = Q.subplots(3, 1, figsize=(12, 7), dpi=100, gridspec_kw=dict(height_ratios=[2, 2, 1.3])); ax[0].specgram(mm + 1e-9, NFFT=4096, Fs=SR // 2, noverlap=1024, vmin=-130, vmax=-40, cmap='magma'); ax[0].set_yscale('symlog', linthresh=200); ax[0].set_ylim(30, 12000); ax[0].set_title(os.path.basename(f)); w = 30 if secs > 300 else 4
    for n, c in zip(N, ('black', '#d99a22', '#d1492c', '#7a4fb0', '#5d9b84', '#4c86bd')): z = lv(P[n], 30) if secs > 300 else M[n]; ax[1].plot(np.arange(len(z)) / 10, z, label=n, color=c, lw=.9)
    ax[1].set_ylim(-50, -5); ax[1].set_xlim(0, secs); ax[1].axhline(-16, color='#999', lw=.6); ax[1].legend(ncol=6, fontsize=7); ax[1].set_ylabel('LUFS'); ax[2].semilogx(F, o, color='#d1492c'); ax[2].axhspan(-6, 6, color='#33777a', alpha=.12); ax[2].set_ylim(-15, 15); ax[2].set_ylabel('dB off reference'); g.tight_layout(); g.savefig(sys.argv[2])

"""Reads what measure.mjs rendered. usage: measure.py out [picture.png]   (out.flac and out.json)
Loudness, true peak and range; balance against a reference curve; each bus; speech and own blows against everything else; mono, telephone; clicks; how far and how long the score steps back."""
import json, os, subprocess, sys, numpy as np, dsp as d
SR = 48000; f = sys.argv[1]; N = ['master', 'music', 'effects', 'voice', 'air', 'interface']; log = json.load(open(f + '.json'))['log'] if os.path.exists(f + '.json') else []
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f + '.flac', '-f', 's16le', '-'], capture_output=True, check=True).stdout, '<i2').reshape(-1, 7); m = a[:, :2].astype(np.float32) / 32768; B = {n: a[:, 2 + i].astype(np.float32) / 32768 for i, n in enumerate(N[1:])}; secs = len(a) / SR
two = lambda x: np.stack([x, x], 1)
def mom(x, w=.4): k = d.kw(x if x.ndim > 1 else two(x)); e = (k ** 2).sum(1); c = np.concatenate([[0], np.cumsum(e)]); w = int(w * SR); i = np.arange(0, len(e) - w, SR // 10); return -.691 + 10 * np.log10(np.maximum(c[i + w] - c[i], 0) / w + 1e-10)
def lra(x): s = mom(x, 3.); s = s[s > -70]; g = 10 * np.log10((10 ** (s / 10)).mean()) - 20; s = s[s > g]; return np.percentile(s, 95) - np.percentile(s, 10)
M = {'master': mom(m), **{n: mom(x) for n, x in B.items()}}; s = M['master']; L = d.lufs(m); tp = max(d.tp(m[i:i + SR * 30]) for i in range(0, len(m), SR * 30)); mono = m.mean(1); bad = []; flag = lambda c, t: bad.append(t) if c else None
print(f'{os.path.basename(f)} {secs:.0f} s: {L:.1f} LUFS integrated, true peak {tp:.2f} dBTP, range {lra(m):.1f} LU, loudest 0.4 s {s.max():.1f}, loudest 3 s {mom(m, 3.).max():.1f}, quietest tenth {np.percentile(s, 10):.1f}'); flag(abs(L + 16) > 1, 'loudness'); flag(tp > -1, 'true peak')
print(f'  in mono {d.lufs(two(mono)) - L:+.1f} LU; sides/mid {10 * np.log10(((m[:, 0] - m[:, 1]) ** 2).mean() / ((m[:, 0] + m[:, 1]) ** 2).mean()):.1f} dB; on a telephone (above 400 Hz) {d.lufs(d.hp(m, 400, 4)) - L:+.1f} LU; limiter reached {(abs(m).max(1) > .84).mean() * 1e4:.1f} samples in 10000'); print('  minute by minute', [round(float(v), 1) for v in [d.lufs(m[i:i + SR * 60]) for i in range(0, len(m) - SR * 20, SR * 60)]])
# A sensible balance: full to 100 Hz, then about 4 dB less an octave, faster above 6 kHz. Within 6 dB of it a mix is neither boomy, boxy nor harsh.
F = [31, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000]; W = np.array([-10, -5, -2, 0, 0, 0, -1, -2, -3, -4, -5, -5.5, -6, -7, -8, -9, -10, -11, -12, -13, -14, -15.5, -17, -18.5, -20.5, -23, -27, -33.])
fr, p = d.S.welch(mono, SR, nperseg=16384); q = np.array([10 * np.log10(p[(fr >= x * 2 ** (-1 / 6)) & (fr < x * 2 ** (1 / 6))].sum() + 1e-12) for x in F]); o = q - W; o -= np.median(o[3:25]); print('  against the reference:', ' '.join(f'{x if x < 1000 else str(round(x / 1000, 1)) + "k"}{v:+.0f}' for x, v in zip(F, o))); flag(abs(o[2:26]).max() > 6.5, 'balance at ' + str(F[2 + int(abs(o[2:26]).argmax())]))
for n in N[1:]: q = M[n][M[n] > -50]; print(f"  {n:10s} {d.lufs(two(B[n])) if len(q) else -99:6.1f} LUFS  middle {np.median(q) if len(q) else -99:6.1f}  loudest {M[n].max():6.1f}  sounding {len(q) / len(s) * 100:3.0f} %")
band = lambda x: d.lp(d.hp(two(x), 1000), 4500); talk = M['voice'] > -21; rest = sum(B[n] for n in N[1:] if n != 'voice')
# The voice bus is heard before the glue and the rest after their presses: both as they reach the master.
v, r = mom(band(B['voice'])), mom(band(rest)); H = [(l[0], l[2]) for l in log if l[1] == 'play' and l[2].startswith('herald.')]; t = np.arange(len(v)) / 10 + .2; hm = np.zeros(len(v), bool)
for at, n in H: hm |= (t > at + .1) & (t < at + 1.6)
for n, k in (('herald', hm & talk), ('all speech', talk)):
    if k.any(): x = (v - r)[k]; print(f'  {n} over the rest where words live (1-4.5 kHz): {np.median(x):+.1f} dB, worst tenth {np.percentile(x, 10):+.1f}, {k.sum() / 10:.0f} s'); n == 'herald' and flag(np.median(x) < 3, 'herald masked')
# Own heavy blows: how much the effects rise over the half second before, in the band where a blow bites.
E = mom(d.hp(two(B['effects']), 100), .1); K = mom(d.hp(two(rest), 100), .1); up = []; lag = []; fine = d.env(two(B['effects']), 3)
for l in log:
    if l[1] == 'blow' and l[3] > 15 and .6 < l[0] < secs - .6:
        i = int(l[0] * 10); up.append(E[i:i + 2].max() - np.median(K[max(i - 6, 0):i - 1])); j = int(l[0] * SR); w = fine[j:j + int(.12 * SR)]; before = fine[j - 480:j].max(); k = np.argmax(w > max(w.max() * .5, before)); lag.append(k / SR * 1000)
if up: print(f'  {len(up)} own heavy blows stand {np.median(up):+.1f} dB over what was there before (worst tenth {np.percentile(up, 10):+.1f}); they bite {np.median(lag):.0f} ms after the tick of contact, nine in ten within {np.percentile(lag, 90):.0f} ms')
# A click is a jump much steeper than its neighbourhood, in the music where nothing should jump.
x = B['music']; j = abs(np.diff(x, 2)); e = np.sqrt(np.convolve(j ** 2, np.ones(960) / 960, 'same')) + 1e-4; k = j / e; P = [l[0] for l in log if l[1] == 'part']; near = [(round(at, 1), round(float(k[max(int((at - .1) * SR), 0):int((at + .2) * SR)].max()), 1)) for at in P if at + .2 < secs and at > .2]; print(f'  steepest jump in the music {k.max():.1f} times its surroundings at {k.argmax() / SR:.1f} s; at the joins {max([y for _, y in near] or [0]):.1f}')
q = [l for l in log if l[1] == 'duck' and l[2] == 'music']
if q: print(f'  the score steps back {np.median([l[3] for l in q]):.1f} dB (deepest {max(l[3] for l in q):.1f}) for {len(q) / 10 / secs * 100:.0f} % of the time')
print('  >>> ' + (', '.join(bad) if bad else 'within every target'))
if len(sys.argv) > 2:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as Q
    g, ax = Q.subplots(3, 1, figsize=(12, 7), dpi=100, gridspec_kw=dict(height_ratios=[2, 2, 1.3])); ax[0].specgram(mono[::2] + 1e-9, NFFT=4096, Fs=SR // 2, noverlap=1024, vmin=-130, vmax=-40, cmap='magma'); ax[0].set_yscale('symlog', linthresh=200); ax[0].set_ylim(30, 12000); ax[0].set_title(os.path.basename(f)); w = 30 if secs > 300 else 4
    for n, c in zip(N, ('black', '#d99a22', '#d1492c', '#7a4fb0', '#5d9b84', '#4c86bd')): z = mom(m if n == 'master' else B[n], 3.) if secs > 300 else M[n]; ax[1].plot(np.arange(len(z)) / 10, z, label=n, color=c, lw=.9)
    ax[1].set_ylim(-50, -5); ax[1].set_xlim(0, secs); ax[1].axhline(-16, color='#999', lw=.6); ax[1].legend(ncol=6, fontsize=7); ax[1].set_ylabel('LUFS'); ax[2].semilogx(F, o, color='#d1492c'); ax[2].axhspan(-6, 6, color='#33777a', alpha=.12); ax[2].set_ylim(-15, 15); ax[2].set_ylabel('dB off reference'); g.tight_layout(); g.savefig(sys.argv[2])

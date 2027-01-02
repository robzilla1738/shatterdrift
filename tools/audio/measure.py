"""Reads what measure.mjs rendered: loudness, true peak, dynamics, the balance of the buses, speech against everything else, clicks. usage: measure.py in.f32 [picture.png]"""
import sys, numpy as np, dsp as d
SR = 48000; a = np.fromfile(sys.argv[1], '<f4').reshape(-1, 12).astype(float); N = ['master', 'music', 'effects', 'voice', 'air', 'interface']; B = {n: a[:, 2 * i:2 * i + 2] for i, n in enumerate(N)}; m = B['master']
# A-side: momentary loudness, 0.4 s every 0.1 s.
def mom(x): k = d.kw(x); e = (k ** 2).sum(1); c = np.concatenate([[0], np.cumsum(e)]); w = int(.4 * SR); i = np.arange(0, len(e) - w, SR // 10); return -.691 + 10 * np.log10((c[i + w] - c[i]) / w + 1e-10)
M = {n: mom(x) for n, x in B.items()}; s = M['master']; g = s[s > -50]
print(f"master {d.lufs(m):.1f} LUFS  true peak {d.tp(m):.2f} dBTP  loudest 0.4 s {s.max():.1f}  range {np.percentile(g, 95) - np.percentile(g, 10):.1f} LU  samples at full scale {(abs(m) >= 1).sum()}  before limiting: peak of sum {20 * np.log10(abs(sum(B[n] for n in N[1:])).max()):.1f} dB  sides/mid {10 * np.log10(((m[:, 0] - m[:, 1]) ** 2).mean() / ((m[:, 0] + m[:, 1]) ** 2).mean()):.1f} dB")
for n in N[1:]: q = M[n][M[n] > -50]; print(f"  {n:10s} {d.lufs(B[n]) if len(q) else -99:6.1f} LUFS  middle {np.median(q) if len(q) else -99:6.1f}  loudest {M[n].max():6.1f}  sounding {len(q) / len(s) * 100:3.0f} %  bands {[float(round(float(v), 1)) for v in d.bands(B[n])]}")
talk = M['voice'] > -20; rest = sum(B[n] for n in N[1:] if n != 'voice'); R = mom(rest)
if talk.any(): hp = lambda x: d.lp(d.hp(x, 1000), 4500); v, r = mom(hp(B['voice'])), mom(hp(rest)); print(f"speech over the rest: {np.median((M['voice'] - R)[talk]):+.1f} LU overall, {np.median((v - r)[talk]):+.1f} dB where words live (1-4.5 kHz), worst tenth {np.percentile((v - r)[talk], 10):+.1f}; {talk.sum() / 10:.1f} s of speech")
# A click is a jump much steeper than its neighbourhood, in the music where nothing should jump.
x = B['music'].mean(1); j = abs(np.diff(x, 2)); e = np.sqrt(np.convolve(j ** 2, np.ones(960) / 960, 'same')) + 1e-5; print('steepest jumps in the music against their surroundings', [(round(int(i) / SR, 2), round(float(j[i] / e[i]), 1)) for i in np.argsort(j / e)[::-1][:4]])
if len(sys.argv) > 2:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as P
    f, ax = P.subplots(3, 1, figsize=(9.6, 5.4), dpi=100, gridspec_kw=dict(height_ratios=[2, 1, 2])); ax[0].specgram(m.mean(1) + 1e-9, NFFT=4096, Fs=SR, noverlap=2048, vmin=-130, vmax=-40, cmap='magma'); ax[0].set_yscale('symlog', linthresh=200); ax[0].set_ylim(30, 20000); ax[0].set_title('master'); t = np.arange(len(m)) / SR; ax[1].plot(t[::40], m[::40, 0], lw=.3, color='#33777a'); ax[1].set_xlim(0, t[-1]); ax[1].set_ylim(-1, 1)
    for n, c in zip(N, ('black', '#d99a22', '#d1492c', '#7a4fb0', '#5d9b84', '#4c86bd')): ax[2].plot(np.arange(len(s)) / 10 + .2, M[n], label=n, color=c, lw=1)
    ax[2].set_ylim(-50, -5); ax[2].set_xlim(0, t[-1]); ax[2].legend(ncol=6, fontsize=7); ax[2].set_ylabel('LUFS, 0.4 s'); f.tight_layout(); f.savefig(sys.argv[2])

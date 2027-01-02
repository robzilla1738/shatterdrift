"""Hears by numbers: tempo, bar line, key, loudness, clipping and brightness of every section of every take. usage: judge.py [song ...]"""
import sys, numpy as np, librosa, pyloudnorm
from music import SONGS, TAKES, make
from eleven import many
N = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
SR = 48000; meter = pyloudnorm.Meter(SR)
MAJ = np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]); MIN = np.array([6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
def pcm(f): return np.frombuffer(open(f, 'rb').read(), '<i2').reshape(-1, 2).astype(np.float32) / 32768
def key(y):
    c = librosa.feature.chroma_cqt(y=y, sr=22050, hop_length=2048).mean(1)
    return sorted([(float(np.corrcoef(np.roll(p, k), c)[0, 1]), N[k] + s) for k in range(12) for p, s in ((MAJ, ''), (MIN, 'm'))])[::-1]
def beats(y, bpm):
    """Strength of the beat at exactly bpm, how late it falls (ms), and which beat of the bar is heaviest."""
    o = librosa.onset.onset_strength(y=y, sr=22050, hop_length=128); o = np.maximum(o - np.median(o), 0); t = np.arange(len(o)) * 128 / 22050; w = o / (o.sum() + 1e-9)
    z = (w * np.exp(2j * np.pi * t * bpm / 30)).sum(); late = np.angle(z) / (2 * np.pi) * 30 / bpm * 1000
    low = librosa.onset.onset_strength(y=librosa.effects.preemphasis(y, coef=-.95), sr=22050, hop_length=128, fmax=200, n_mels=8); b = ((t * bpm / 60 + .2) % 4).astype(int); return abs(z), late, [round(float(low[b == i].mean() / (low.mean() + 1e-9)), 2) for i in range(4)]
def judge(name, take):
    s = SONGS[name]; a = pcm(make(name, take)[0]); rows = []; at = 0
    for (part, bars) in s['parts']:
        n = round(bars * 240 / s['bpm'] * SR); q = a[at:at + n]; at += n
        y = librosa.resample(q.mean(1), orig_sr=SR, target_sr=22050); st, late, bar = beats(y, s['bpm']); k = key(y)
        sp = np.abs(np.fft.rfft(q.mean(1)[:2**int(np.log2(len(q)))])) ** 2; f = np.fft.rfftfreq(2**int(np.log2(len(q))), 1 / SR); band = lambda lo, hi: 10 * np.log10(sp[(f >= lo) & (f < hi)].sum() / sp.sum() + 1e-9)
        rows.append(f"  {part:11s} LUFS {meter.integrated_loudness(q):6.1f} pk {20*np.log10(abs(q).max()+1e-9):5.1f} clip {int((abs(q)>.999).sum()):5d} beat {st:.2f} late {late:5.0f}ms bar {bar} key {k[0][1]}:{k[0][0]:.2f} {k[1][1]}:{k[1][0]:.2f} sub {band(20,60):.0f} low {band(60,250):.0f} mid {band(250,2000):.0f} pres {band(2000,6000):.0f} air {band(6000,20000):.0f} width {1-np.corrcoef(q[:,0],q[:,1])[0,1]:.2f}")
    return f'{name} #{take} {len(a)/SR:.2f}s\n' + '\n'.join(rows)
if __name__ == '__main__':
    for n in sys.argv[1:] or SONGS:
        for r in many(lambda t: judge(n, t), range(TAKES), 3): print(r, flush=True)

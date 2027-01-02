"""The finishing bench: everything here works on float arrays shaped (samples, channels) at 48 kHz."""
import io, subprocess, numpy as np
from scipy import signal as S, ndimage as N
SR = 48000
db = lambda x: 20 * np.log10(np.maximum(x, 1e-9)); amp = lambda d: 10 ** (d / 20)
def load(f, ch=2): return np.frombuffer(open(f, 'rb').read(), '<i2').reshape(-1, ch).astype(np.float64) / 32768
def stereo(a): return a if a.shape[1] == 2 else np.repeat(a, 2, 1)
def hp(a, f, n=2): return S.sosfiltfilt(S.butter(n, f, 'hp', fs=SR, output='sos'), a, axis=0)
def lp(a, f, n=2): return S.sosfiltfilt(S.butter(n, f, 'lp', fs=SR, output='sos'), a, axis=0)
def shelf(a, f, g, high=True):
    """First order zero-phase shelf."""
    b = (hp if high else lp)(a, f, 1); return a + b * (amp(g) - 1)
def bell(a, f, g, q=1.0):
    A = amp(g / 2); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); b = [1 + al * A, -2 * np.cos(w), 1 - al * A]; c = [1 + al / A, -2 * np.cos(w), 1 - al / A]
    return S.lfilter(np.array(b) / c[0], np.array(c) / c[0], a, axis=0)
# ITU-R BS.1770 weighting at 48 kHz.
def kw(a): return S.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], S.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], a, axis=0), axis=0)
def loud(a, win=.4):
    """Loudest `win` seconds, in LUFS. A mono sound is measured as it will be heard: from one channel's worth of power."""
    p = (kw(np.pad(a, ((0, int(win * SR)), (0, 0)))) ** 2).sum(1); n = int(win * SR); c = np.cumsum(np.insert(p, 0, 0)); return -.691 + 10 * np.log10(max((c[n:] - c[:-n]).max() / n, 1e-12))
def lufs(a):
    """Gated integrated loudness."""
    p = (kw(a) ** 2).sum(1); n = int(.4 * SR); h = n // 4
    if len(p) < n: return loud(a)
    c = np.cumsum(np.insert(p, 0, 0)); m = np.array([(c[i + n] - c[i]) / n for i in range(0, len(p) - n + 1, h)]); m = m[m > 10 ** ((-70 + .691) / 10)]
    return -99. if not len(m) else -.691 + 10 * np.log10(m[m > m.mean() / 10].mean())
def tp(a):
    """True peak in dB, four times oversampled."""
    return float(db(max(abs(a).max(), abs(S.resample_poly(a, 4, 1, axis=0)).max())))
def limit(a, top=-1.5, look=.0015, rel=.06):
    """Look-ahead limiter that works on the oversampled peak."""
    u = abs(S.resample_poly(a, 4, 1, axis=0)).max(1)[:len(a) * 4].reshape(-1, 4).max(1); g = np.minimum(1, amp(top - .1) / np.maximum(u, 1e-9))
    if g.min() >= 1: return a
    n = max(3, int(look * SR)) | 1; g = N.minimum_filter1d(g, 2 * n + 1); k = np.exp(-1 / (rel * SR)); o = np.empty_like(g); y = 1.
    for i, x in enumerate(g): y = x if x < y else x + (y - x) * k; o[i] = y
    return a * N.uniform_filter1d(o, n)[:, None]
def drive(a, want, size, top=-1.5, most=7.):
    """Brings a blow to its loudness: what will not fit under the ceiling is rounded off softly (oversampled), never more than `most` dB, then limited."""
    c = amp(top - .2); g = want - size(a)
    for _ in range(3):
        u = S.resample_poly(a * amp(g), 4, 1, axis=0); k = .6 * c; x = abs(u); u = np.sign(u) * np.where(x < k, x, k + (c - k) * np.tanh((x - k) / (c - k))); o = limit(S.resample_poly(u, 1, 4, axis=0)[:len(a)], top); miss = want - size(o)
        if miss < .3 or db(abs(a).max()) + g > top + most: break
        g += min(miss, 3)
    return o
def mean(x, n): return np.maximum(N.uniform_filter1d(x, n), 0)
def env(a, ms=3): return np.sqrt(mean((a ** 2).max(1), max(1, int(ms * SR / 1000))))
def trim(a, head=-24, tail=-48, pre=.003, fade=.3, most=None):
    """Starts at the transient (so a blow is heard the moment it lands) and lets the tail fade out fully."""
    e = env(a); p = e.max(); i = max(0, int(np.argmax(e > p * amp(head))) - int(pre * SR)); j = len(e) - int(np.argmax(e[::-1] > p * amp(tail)))
    a = a[i:min(j, i + int(most * SR)) if most else j].copy(); n = min(len(a), int(pre * SR)); a[:n] *= np.linspace(0, 1, n)[:, None]
    m = max(int(.012 * SR), int(len(a) * fade)); m = min(m, len(a)); a[-m:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, m)))[:, None]; return a
def phone(a, win=.1): return loud(hp(a, 400, 4), win) - loud(a, win)
def speak_up(a, want=-9., most=.1):
    """Lets a deep sound be heard on a telephone: where too little lies above 400 Hz, overtones of its own lows are laid over it until `want` dB is reached."""
    if phone(a, most) >= want: return a
    x = hp(lp(a, 220), 45); e = np.sqrt(mean((x ** 2).max(1), 1200))[:, None] + 1e-5; y = S.resample_poly(np.tanh(2.2 * S.resample_poly(x / e, 2, 1, axis=0) + .5), 1, 2, axis=0)[:len(a)]; y = lp(hp(y, 380, 3), 2200) * e; full = loud(a, most); have = 10 ** (loud(hp(a, 400, 4), most) / 10); need = 10 ** ((full + want) / 10) - have
    return a + y * amp(10 * np.log10(max(need, 1e-9)) - loud(hp(y, 400, 4), most))
def strike(a, late=.03, pre=.012):
    """A blow must be heard the frame it lands: a slow run-up longer than `late` s is cut to `pre`."""
    e = env(a, 4); i = int(np.argmax(e > e.max() * amp(-10)))
    if i < late * SR: return a
    a = a[i - int(pre * SR):].copy(); n = int(pre * SR * .7); a[:n] *= np.sin(np.linspace(0, np.pi / 2, n))[:, None] ** 2; return a
def narrow(a, f=140):
    """Lows to the middle."""
    if a.shape[1] == 1: return a
    s = (a[:, :1] - a[:, 1:]) / 2; s = hp(s, f, 1); m = a.mean(1, keepdims=True); return np.hstack([m + s, m - s])
def bands(a, edges=(20, 60, 250, 2000, 6000, 20000)):
    f, p = S.welch(a.mean(1), SR, nperseg=min(8192, len(a))); t = p.sum() + 1e-20; return [round(10 * np.log10(p[(f >= l) & (f < h)].sum() / t + 1e-9), 1) for l, h in zip(edges, edges[1:])]
def soften(a, top=-9.5, most=6.):
    """Tames harshness: in every moment, when 2.2-9 kHz stands out more than `top` dB under the whole, that band is pressed down."""
    b = S.sosfiltfilt(S.butter(2, [2200, 9000], 'bp', fs=SR, output='sos'), a, axis=0); e = np.sqrt(mean((b ** 2).sum(1), 480)); w = np.sqrt(mean((a ** 2).sum(1), 480)) + 1e-7
    over = np.clip(db(e / w) - top, 0, None); g = amp(-np.minimum(over * .7, most)); return a + b * (N.uniform_filter1d(g, 240) - 1)[:, None]
def level(a, thr, ratio=2.5, att=.004, rel=.12):
    """A gentle compressor, 6 dB knee."""
    e = db(env(a, 5)) - thr; r = np.where(e < -3, 0, np.where(e > 3, e, (e + 3) ** 2 / 12)) * (1 / ratio - 1); o = np.empty_like(r); y = 0.; ka, kr = np.exp(-1 / (att * SR)), np.exp(-1 / (rel * SR))
    for i, x in enumerate(r): y = x + (y - x) * (ka if x < y else kr); o[i] = y
    return a * amp(o)[:, None]
def loop(a, x=.5):
    """Folds the last x seconds over the first, so the end runs into the beginning."""
    n = int(x * SR); t = np.linspace(0, np.pi / 2, n)[:, None]; b = a[:-n].copy(); b[:n] = b[:n] * np.sin(t) + a[-n:] * np.cos(t); return b
def pad_loop(a, p=.06): n = int(p * SR); return np.vstack([a[-n:], a, a[:n]])
def resample(a, r):
    """Plays r times faster (pitch moves with it)."""
    n = int(len(a) / r); return np.stack([np.interp(np.arange(n) * r, np.arange(len(a)), c) for c in S.resample_poly(a, 1, 1, axis=0).T], 1) if abs(r - 1) > 1e-4 else a
def pitch(a):
    """Strongest steady partial, by harmonic product; (Hz, how clearly it stands out)."""
    x = a.mean(1); i = int(np.argmax(env(a))); x = x[i:i + SR]; x = x * np.hanning(len(x)); f = abs(np.fft.rfft(x, SR * 4)); h = f[:32000].copy()
    for k in (2, 3): h *= f[::k][:32000] ** .5
    lo, hi = 110 * 4, 1400 * 4; j = lo + int(np.argmax(h[lo:hi])); return j / 4, float(f[j] / (np.median(f[lo:hi]) + 1e-9))
def tonal(a, want, most=4., oct=.8):
    """Brings the long-term balance of a piece toward `want` [(Hz, dB)], smoothly and never by more than `most` dB."""
    f, p = S.welch(a.mean(1), SR, nperseg=16384); c = np.geomspace(30, 16000, 40); q = np.array([10 * np.log10(p[(f >= x * 2 ** (-oct / 2)) & (f < x * 2 ** (oct / 2))].sum() + 1e-15) for x in c]); w = np.interp(np.log(c), np.log([x for x, _ in want]), [y for _, y in want])
    d = w - q; d -= np.median(d[(c > 100) & (c < 5000)]); d = np.clip(N.gaussian_filter1d(d, 2) * .6, -most, most); g = np.interp(np.log(np.maximum(np.linspace(0, SR / 2, 4097), 1)), np.log(c), d)
    h = S.firwin2(8193, np.linspace(0, 1, 4097), amp(g)); return S.fftconvolve(a, h[:, None], 'same', axes=0), [round(float(v), 1) for v in d[::6]]
def encode(a, kind, kbps):
    """WebM Opus or MP3 bytes."""
    o = ['-c:a', 'libopus', '-b:a', f'{kbps}k', '-vbr', 'on', '-application', 'audio', '-frame_duration', '60' if kbps <= 64 else '20', '-f', 'webm'] if kind == 'webm' else ['-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-compression_level', '0', '-f', 'mp3']
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(a.shape[1]), '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', *o, '-'], input=a.astype('<f4').tobytes(), capture_output=True, check=True).stdout
def decode(b, ch): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-'], input=b, capture_output=True, check=True).stdout, '<f4').reshape(-1, ch).astype(np.float64)

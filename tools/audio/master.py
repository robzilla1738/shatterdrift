"""Picks the best takes, finishes them and packs the game's sound. usage: master.py [sfx] [voices] [music]   (all when none is named)
A pack is many small sounds end to end in one file, each its own WebM (Opus) or MP3 stream; manifest.json says where each lies:
  clips[name] = [[opusAt, opusBytes, mp3At, mp3Bytes, seconds, loop?], ...variants]."""
import json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import dsp as d, sfx, voices, music
from eleven import RAW, many
OUT = os.path.join(os.path.dirname(__file__), '../../public/audio'); SR = d.SR
# How loud each class sits (LUFS of its loudest moment; short sounds are judged over 0.1 s less 5 dB). Loops are long, so they sit lower.
CLASS = {'foot': (-27, 70), 'hit': (-14, 28), 'hero': (-16, 28), 'ui': (-22, 90), 'amb': (-30, 50)}
LOOP = {'foot': -27, 'hit': -24, 'hero': -25, 'ui': -24, 'amb': -31}
size = lambda a: max(d.loud(a, .1) - 5, d.loud(a))
NOTE = {'D': 62, 'A': 69}
# Sounds whose slow beginning is meant; everything else that strikes does so at once.
BUILD = {'tell', 'rescue', 'heal', 'spawn', 'level', 'relic', 'geyser', 'vane_charge', 'titan_charge', 'bast_servo', 'golem_wake', 'titan_wake', 'titan_rest', 'titan_roar', 'kindle', 'boon', 'sleeps', 'camp_down', 'gale', 'moontide', 'thunder', 'kael_leap'}

def spectrum(a):
    f, p = d.S.welch(a.mean(1), SR, nperseg=2048 if len(a) > 2048 else len(a)); e = np.geomspace(40, 16000, 17); v = np.array([10 * np.log10(p[(f >= l) & (f < h)].sum() + 1e-12) for l, h in zip(e, e[1:])]); return v - v.max()
def choose(raw, n, o):
    """Keeps n takes: early clean single onsets, nothing odd against the family, nothing near silent."""
    sp = np.array([spectrum(a) for a in raw]); mid = np.median(sp, 0); s = []
    for a, q in zip(raw, sp):
        e = d.env(a, 8); p = e.max(); hot = e > p * .4; bursts = int((hot[1:] & ~hot[:-1]).sum()); s.append(np.sqrt(((np.clip(q, -40, 0) - np.clip(mid, -40, 0)) ** 2).mean()) / 6 + (0 if o.get('loop') else .25 * max(0, bursts - 1)) + max(0, -30 - d.db(p)) / 8 + np.argmax(hot) / SR * (.5 if o.get('loop') else 4) + max(0, -12 - d.phone(a)) / 10)
    if o.get('loop'):  # the steadiest
        s = [v + np.ptp(np.clip(w := [d.db(np.sqrt((c ** 2).mean()) + 1e-6) for c in np.array_split(a, 16)], max(w) - 40, 0)) / 2 for v, a in zip(s, raw)]
    return [int(i) for i in np.argsort(s)[:n]]
def tune(a, note):
    """Moves a pitched sound to the nearest D or A, the two notes both maps share; leaves it if no clear pitch."""
    hz, clear = d.pitch(a)
    if clear < 30: return a, 0
    m = 69 + 12 * np.log2(hz / 440); best = min((((NOTE[k] - m + 6) % 12) - 6 for k in ((note, 'A') if note == 'D' else (note, 'D'))), key=abs); return d.resample(a, 2 ** (best / 12)), round(float(best), 2)
def even(a):
    """Holds a loop at one level: swells and holes slower than a third of a second are ironed out."""
    e = d.db(np.sqrt(d.mean((a ** 2).max(1), int(.35 * SR))) + 1e-6); return a * d.amp(np.clip(np.median(e) - e, -12, 14) * .8)[:, None]
def finish(job):
    pack, cls, name = job; words, sec, n, o = sfx.P[pack][1][name]; lp = o.get('loop'); target, low = CLASS[cls]; target = (LOOP[cls] if lp else target) + o.get('lvl', 0)
    raw = [d.load(sfx.make(name, t)[0]) for _, t in sfx.takes(name, sfx.P[pack][1][name])]; keep = choose(raw, n, o); out = []; note = ''
    for k in keep:
        a = d.hp(raw[k], o.get('hp', low)); a = d.narrow(a)
        if not o.get('st'): a = a.mean(1, keepdims=True) if abs(np.corrcoef(a[:, 0], a[:, 1])[0, 1]) > .3 else a[:, :1]
        # What the two sides hold against each other is lost on one loudspeaker.
        while a.shape[1] == 2 and d.lufs(np.repeat(a.mean(1, keepdims=True), 2, 1)) - d.lufs(a) < -2: m = a.mean(1, keepdims=True); a = m + (a - m) * .85
        if o.get('tune'): a, by = tune(a, o['tune']); note += f' {by:+.1f}st'
        if not lp: a = d.trim(a, head=-20 if cls in ('hero', 'foot') else -24, most=o.get('max'))
        if cls in ('hit', 'hero', 'foot') and not lp and name not in BUILD: a = d.strike(a)
        if (cls in ('hit', 'hero', 'foot') and name != 'boom') or name == 'heart': a = d.speak_up(a, -14 if lp else -9)
        if lp: a = even(a)
        a = d.soften(a, -8 if cls == 'amb' else -9.5)
        # Blows are glued a little so their body is heard, not only their click.
        if cls in ('hit', 'hero') and not lp: a = d.level(a * d.amp(-16 - size(a)), -20, 1.8, .012, .1)
        if lp: a = d.loop(a, min(1., len(a) / SR * .15))
        a = d.limit(a * d.amp(target - d.lufs(a))) if lp else d.drive(a, target, size, top=-3.5 if target > -12 and a.shape[1] == 2 else -2.5 if target > -12 else -2); sec = len(a) / SR
        if not lp: n = int(.0012 * SR); a[:n] *= np.sin(np.linspace(0, np.pi / 2, n))[:, None] ** 2
        if lp: a = d.pad_loop(a)
        kb = 96 if a.shape[1] == 2 and not lp else 72 if a.shape[1] == 2 else 40 if lp else 56; out.append((d.encode(a, 'webm', kb), d.encode(a, 'mp3', 40 if cls == 'amb' else 56 if a.shape[1] == 2 else 48), round(sec, 6 if lp else 3), 1 if lp else 0, round(float(size(a)), 1), round(d.tp(a), 1)))
    return pack, name, out, f'{pack:8s}{name:16s} takes {keep} {note} sec {[x[2] for x in out]} loud {[x[4] for x in out]} peak {[x[5] for x in out]}'

def heard():
    """What a listener makes of every spoken take; kept so each is asked once."""
    f = RAW + '/heard.json'; h = json.load(open(f)) if os.path.exists(f) else {}; todo = [(w, l, t) for w, D in voices.LINES.items() for c, ls in D.items() if c not in ('hurt', 'effort', 'flung') for l in ls for t in range(voices.TAKES) if f'{w}|{l}|{t}' not in h]
    def one(x):
        wav = d.encode(np.pad(d.load(voices.say(*x), 1), ((9600, 9600), (0, 0))), 'mp3', 96); r = subprocess.run(['curl', '-s', '-K', os.environ['ELEVEN_CURL'], '-F', 'model_id=scribe_v2', '-F', 'language_code=en', '-F', 'tag_audio_events=false', '-F', 'file=@-;filename=a.mp3', 'https://api.elevenlabs.io/v1/speech-to-text'], input=wav, capture_output=True).stdout
        try: h['|'.join(map(str, x))] = json.loads(r)['text']
        except Exception: print('unheard', x, r[:120])
    many(one, todo, 5); json.dump(h, open(f, 'w')); return h
WORD = lambda s: re.sub(r'[^a-z ]', '', re.sub(r'\[.*?\]', '', s).lower().replace('-', ' ')).split()
def speak(job):
    who, cue, h = job; out = []; say = []
    for l in voices.LINES[who][cue]:
        best = None
        for t in range(voices.TAKES):
            a = d.load(voices.say(who, l, t), 1); a = d.hp(a, 45 if who == 'bastion' else 75, 2); a = d.trim(a, -32, -44, .004, .06); got = h.get(f'{who}|{l}|{t}'); want = WORD(l)
            bad = 0 if got is None else sum(w not in WORD(got) for w in want) + .5 * max(0, len(WORD(got)) - len(want)); goal = .35 + .3 * len(want); s = bad * 3 + abs(np.log(len(a) / SR / goal)) + (1 if d.db(abs(a).max()) < -20 else 0)
            if cue in ('hurt', 'effort'): s += max(0, len(a) / SR - .7) * 4
            if best is None or s < best[0]: best = (s, t, a, got)
        s, t, a, got = best; a = a * d.amp(-20 - d.lufs(a)); a = d.level(a, -24, 3, .003, .12); a = d.soften(a, -7.5, 7)
        a = d.bell(a, 240 if who != 'bastion' else 160, -1.5, .9); a = d.bell(a, 3200, 2.5, .8); a = d.shelf(a, 9000, 1.5)
        if who == 'bastion':  # a chest of iron: short combs and a slow shimmer under the voice
            x = a[:, 0]; w = x.copy()
            for ms, g in ((4.1, .32), (6.7, .26), (11.3, .18)): n = int(ms * 48); y = np.zeros(len(x) + n); y[n:] = x; w += g * y[:len(x)]
            w += .18 * x * np.sin(2 * np.pi * 52 * np.arange(len(x)) / SR); a = d.lp(w[:, None], 9000)
        if who == 'herald': a = d.bell(a, 140, 2, .8)
        a = a * d.amp((-16 if who == 'herald' else -18) - d.lufs(a)); a = d.limit(a)
        out.append((d.encode(a, 'webm', 56), d.encode(a, 'mp3', 48), round(len(a) / SR, 3), 0)); say.append((l, t, got, round(len(a) / SR, 2), round(d.tp(a), 1)))
    return who, cue, out, say

# Where the middle of each kind of section should sit, and the balance the score is led toward (pink, a warm bottom, air kept soft).
STATE = {'Calm': -22, 'Battle': -18.5, 'Peak': -17, 'Surge': -17, 'Overtime': -17.5, 'Groove': -19, 'Dawn': -18, 'Theme': -18, 'Bridge': -18, 'Grand': -18, 'Cue': -16}
WARM = [(30, -4), (60, 0), (120, 0), (250, -2), (500, -3.5), (1000, -5.5), (2000, -8), (4000, -12), (8000, -18), (16000, -28)]
PRE = .06; KBPS = (52, 48)
def score(name):
    """Cuts a song on its bar lines. Every section carries a breath before its first beat and one bar of what follows, so it can run on or be left anywhere. Sections of other takes (music.MORE) follow those of the chosen one."""
    out, say = cut(name, music.PICK.get(name, 0))
    for t in dict.fromkeys(t for t, _ in music.MORE.get(name, [])): o, q = cut(name, t, [k for u, k in music.MORE[name] if u == t]); out += o; say += f'\n  and #{t} ' + q
    return name, out, say
def cut(name, take, only=None):
    s = music.SONGS[name]; bar = 240 / s['bpm']; a = d.load(music.make(name, take)[0]); a = d.narrow(d.hp(a, 26), 110); a, eq = d.tonal(a, WARM, 4.5 if name.startswith('hollow') else 3.5); a = d.soften(a, -8, 4)
    slip = SLIP.get((name, take) if only else name, 0); a = np.vstack([np.zeros((int(SR * 1.), 2)), a, np.zeros((int(SR * (bar + 1)), 2))]); at = 1 + slip; parts = []; kinds = {}
    for p, bars in s['parts']: n = bars * bar; parts.append([p, bars, at, n]); kinds.setdefault(p.split()[0], []).append((at, n)); at += n
    if parts[-1][0] == 'Ring out': parts = [['Cue', 0, parts[0][2], at - parts[0][2] - .5]]
    loud = {k: [d.lufs(a[int(x * SR):int((x + n) * SR)]) for x, n in v] for k, v in kinds.items()}; gain = {}; out = []; say = f'{name:12s} eq {eq}'
    # A mood keeps some of its own rise and fall, but no part of it strays far from where the mood sits.
    for k, v in kinds.items():
        for (x, n), l in zip(v, loud[k]): gain[x] = STATE.get(k, -18) + float(np.clip((l - np.mean(loud[k])) * .6, -2, 1.6)) - l
    for i, (p, bars, at, n) in enumerate(parts):
        if only is not None and i not in only: continue
        k = p.split()[0]; x = a[round((at - PRE) * SR):round((at + n + (bar if bars else 0)) * SR)] * d.amp(gain[at] if k != 'Cue' else STATE['Cue'] - d.loud(a[int(at * SR):int((at + n) * SR)], 3))
        m = int(PRE * SR * .5); x[:m] *= np.linspace(0, 1, m)[:, None]; q = int(.3 * SR); x[-q:] *= np.linspace(1, 0, q)[:, None]; x = d.limit(x, -2.5)
        if k == 'Cue': e = d.env(x, 30); j = len(e) - int(np.argmax(e[::-1] > d.amp(-62))); x = x[:min(len(x), j + 2400)]
        out.append((d.encode(x, 'webm', KBPS[0]), d.encode(x, 'mp3', KBPS[1]) if k == 'Cue' or (only is None and i in FEW.get(name, [])) else b'', p, bars, 1 if only and i - 1 not in only else 0)); say += f'\n   {p:11s}{len(x)/SR:7.2f}s  {d.lufs(x):.1f} LUFS  peak {d.tp(x):.1f}  bands {d.bands(x)}'
    return out, say
# Seconds from the written bar line to the played one (judge.py: late - 35 ms, or an eighth further).
SLIP = {'crest1': .038, 'crest3': .15, 'hollow1': .005}
# The few sections that the MP3 fallback carries.
FEW = {'theme': [0, 1, 2, 3], 'crest1': [0, 3, 4, 6], 'hollow1': [0, 3, 4, 6], 'crestEnd': [0, 1, 4], 'hollowEnd': [0, 1, 4]}
# Songs the MP3 fallback leaves out to stay small; it plays these instead.
ALIAS = {'crest2': 'crest1', 'crest3': 'crest1', 'hollow2': 'hollow1', 'hollow3': 'hollow1', 'select': 'theme'}

def write(man, pack, clips):
    """clips: {name: [(webm, mp3, ...meta)]}"""
    o = m = b''; c = {}
    for n, vs in clips.items():
        c[n] = []
        for v in vs: c[n].append([len(o), len(v[0]), len(m), len(v[1]), *v[2:4]]); o += v[0]; m += v[1]
    for ext, b in (('webm', o), ('mp3', m)): open(f'{OUT}/{pack}.{ext}', 'wb').write(b)
    man['packs'][pack] = dict(size=[len(o), len(m)], clips=c)
if __name__ == '__main__':
    what = sys.argv[1:] or ['sfx', 'voices', 'music']; os.makedirs(OUT, exist_ok=True); f = OUT + '/manifest.json'; man = json.load(open(f)) if os.path.exists(f) else dict(v=1, pre=PRE, loop=.06, packs={}, songs={}); man.setdefault('songs', {}); log = open(RAW + '/../master.log', 'a')
    def note(s): print(s, file=log, flush=True)
    with ProcessPoolExecutor(3) as ex:
        packs = {}
        if 'sfx' in what:
            for p, n, o, s in ex.map(finish, [(p, c, n) for p, (c, L) in sfx.P.items() for n in L]): packs.setdefault({'move': 'core', 'hits': 'core', 'ui': 'core'}.get(p, p), {})[n] = o; note(s)
            json.dump({p: list(c) for p, c in packs.items()}, open(RAW + '/../packs.json', 'w'))
            for p in packs: write(man, p, packs[p])
        if 'voices' in what:
            h = heard(); vs = {}
            for w, c, o, s in ex.map(speak, [(w, c, h) for w, D in voices.LINES.items() for c in D]): vs.setdefault(w, {})[c] = o; [note(f'{w:8s}{c:12s} {x}') for x in s]
            for w in vs: write(man, 'say_' + w, vs[w])
        if 'music' in what:
            cues = {}; songs = {}
            for n, o, s in ex.map(score, music.SONGS):
                note(s)
                if n[-3:] in ('Win', 'ose', 'Act', 'own', 'tan'): cues[n] = [(o[0][0], o[0][1], round(len(d.decode(o[0][0], 2)) / SR, 3), 0)]; continue
                secs = []; ob = mb = b''
                for g, m, p, bars, new in o: secs.append([p.split()[0].lower(), bars, len(ob), len(g), len(mb), len(m)] + [1] * new); ob += g; mb += m
                open(f'{OUT}/{n}.webm', 'wb').write(ob); songs[n] = dict(bpm=music.SONGS[n]['bpm'], parts=secs)
                if n in ALIAS: songs[n]['alias'] = ALIAS[n]
                else: open(f'{OUT}/{n}.mp3', 'wb').write(mb)
            man['songs'] = songs; write(man, 'cues', cues)
    json.dump(man, open(f, 'w'), separators=(',', ':')); print('packed', sum(os.path.getsize(f'{OUT}/{x}') for x in os.listdir(OUT)) / 1e6, 'MB')

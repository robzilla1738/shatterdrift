"""Reads what measure.mjs listened in on: which sounds were heard and which never, what was crowded out, how the score told the match, who spoke. usage: story.py in.json"""
import json, sys, collections as C, os
r = json.load(open(sys.argv[1])); L = r['log']; man = json.load(open(os.path.join(os.path.dirname(__file__), '../../public/audio/manifest.json'))); D = C.defaultdict(list)
for t, w, n, a, b in L: D[w].append((t, n, a, b))
mins = r['secs'] / 60; out = lambda *x: print(*x)
out(f"{r['ask']} {mins:.1f} min, most voices {r['most']}, voices: middle {sorted(v[2] for v in D['voices'])[len(D['voices']) // 2]}, 95 % under {sorted(v[2] for v in D['voices'])[int(len(D['voices']) * .95)]}")
out('events without a sound:', ', '.join(f'{k} {n}' for k, (n, z) in sorted(r['mute'].items()) if n == z))
c = C.Counter(n.rstrip('*') for _, n, _, _ in D['play'] + D['hold']); all_ = [(p[4:] + '.' if p.startswith('say_') else '') + n for p, q in man['packs'].items() for n in q['clips']]; kinds = {k.split('.')[1] for k in r['mute'] if k.startswith('cast.')}; out('sounds never heard:', ', '.join(n for n in all_ if not c[n]))
for w in ('none', 'full', 'gap', 'quiet'): out(f'{w}:', ', '.join(f'{n} {k}' for n, k in C.Counter(x[1] for x in D[w]).most_common(14)))
# The same sound twice within 40 ms.
last = {}; near = C.Counter()
for t, n, a, d in D['play']:
    at = t + d
    if at - last.get(n, -9) < .0399: near[n] += 1
    last[n] = at
out('same sound within 40 ms:', dict(near.most_common(12)) or 'never')
out('most heard, a minute:', ', '.join(f'{n} {k / mins:.1f}' for n, k in C.Counter(x[1] for x in D['play']).most_common(40)))
out('interface cues, a minute:', {n: round(k / mins, 2) for n, k in C.Counter(x[1] for x in D['cue']).items()})
# The score: every part in turn.
P = D['part'] + [(r['secs'], '-', 0, 0)]; out('score:', ' '.join(f"{int(a[0]) // 60}:{int(a[0]) % 60:02d} {a[1]}({b[0] - a[0]:.0f})" for a, b in zip(P, P[1:]))); T = C.Counter(); N = C.Counter(); G = C.defaultdict(list)
for a, b in zip(P, P[1:]): T[a[1]] += b[0] - a[0]; N[a[1]] += 1; G[a[1]].append(a[0])
out('parts heard (times, seconds, shortest gap between starts):', {n: (k, round(T[n]), round(min([y - x for x, y in zip(G[n], G[n][1:])] or [0]))) for n, k in N.most_common(12)}); short = [b[0] - a[0] for a, b in zip(P, P[1:])]; out(f'parts left within 12 s: {sum(s < 12 for s in short)} of {len(short)}')
M = D['mood'] + [(r['secs'], '', 0, 0)]; S = C.Counter()
for a, b in zip(M, M[1:]): S[a[1]] += b[0] - a[0]
out('moods:', {k: f'{v / r["secs"] * 100:.0f} %' for k, v in S.items()}); out('moods in turn:', ' '.join(f'{int(t) // 60}:{int(t) % 60:02d} {n}' for t, n, _, _ in D['mood']))
out('events:', ' | '.join(f'{int(t) // 60}:{int(t) % 60:02d} {n} {int(a)}' for t, n, a, _ in D['event'] if n not in ('goalTaken', 'goalContested', 'lead', 'campDown')))
out('cues:', ' | '.join(f'{int(t) // 60}:{int(t) % 60:02d} {n}' for t, n, _, _ in D['play'] if n[:5] in ('crest', 'hollo'))); say = [(t, n[7:]) for t, n, _, _ in D['play'] if n.startswith('herald.')]; out(f'herald {len(say)} lines, {len(say) / mins:.1f} a minute:', dict(C.Counter(n for _, n in say).most_common())); out('herald unsaid:', dict(C.Counter(x[1] for x in D['drop']).most_common()))
barks = [n for _, n, _, _ in D['play'] if '.' in n and not n.startswith('herald.')]; out(f'heroes speak {len(barks) / mins:.1f} a minute:', dict(C.Counter(n.split('.')[1] for n in barks).most_common()))

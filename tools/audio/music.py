"""The score. Every song is a plan of sections that are whole numbers of bars long, so master.py can cut on the bar line and the game can walk between them.
usage: music.py [song ...]   makes the takes and prints a report; the chosen take of each song is PICK."""
import sys
from eleven import call, many
FOLK = ['instrumental cinematic folk orchestral game score', 'hardanger fiddle', 'hammered dulcimer', 'low whistle', 'warm deep sub bass', 'wide clean modern production']
NO = ['lyrics', 'sung words', 'rock drum kit', 'electric guitar', 'edm', 'tempo changes', 'lo-fi', 'harsh high frequencies']
# A shared leitmotif: up a fifth, a step down, and home.
MOTIF = 'the theme: a rising fifth, then stepping down and circling home'

def song(bpm, key, mood, parts, ref=None):
    bar = 240000 / bpm; ch = []
    for i, (name, bars, text, styles) in enumerate(parts):
        c = dict(text=f'[{name}]\n{{{text}}}', duration_ms=round(bars * bar), positive_styles=(FOLK + mood if i == 0 else mood[:2]) + styles + [f'exactly {bpm} BPM steady 4/4', key], negative_styles=NO + (['ending', 'fade out', 'final chord'] if i < len(parts) - 1 else []), context_adherence='high')
        ch.append(c)
    return dict(bpm=bpm, key=key, parts=[(p[0], p[1]) for p in parts], chunks=ch, ref=ref)

def act(bpm, key, n, mood, calm, fight, peak, ref='theme'):
    return song(bpm, key, mood, [(f'Calm {i+1}', n, t, ['gentle', 'spacious', 'no big drums'] + s) for i, (t, s) in enumerate(calm)] + [(f'Battle {i+1}', n, t, ['driving taiko and frame drums', 'urgent strings ostinato', 'energetic'] + s) for i, (t, s) in enumerate(fight)] + [(f'Peak {i+1}', n, t, ['full epic orchestra', 'wordless mixed choir', 'thunderous taiko ensemble', 'fortissimo'] + s) for i, (t, s) in enumerate(peak)], ref=ref)

D, BM = 'D dorian, tonic D', 'B minor, tonic B'
CREST = ['heroic mythic highland mood', 'bright morning air']
HOLLOW = ['cold mysterious moonlit night mood', 'nordic', 'nyckelharpa', 'glassy bowed psaltery', 'distant wordless solo female voice']
SONGS = {
  'theme': song(100, D, ['heroic mythic highland mood', 'noble and moving'], [
    ('Dawn', 16, f'solo hardanger fiddle alone over a low drone states {MOTIF}; the low whistle answers', ['intimate', 'slow swelling strings']),
    ('Theme', 16, f'hammered dulcimer ostinato and soft taiko carry {MOTIF} in fiddle and horns', ['warm strings', 'building']),
    ('Bridge', 16, 'low whistle sings a tender second melody over harp and cellos; choir hums', ['tender', 'wordless choir hum']),
    ('Grand', 16, f'{MOTIF} in full orchestra, choir and taiko, soaring and proud', ['full epic orchestra', 'wordless mixed choir', 'soaring'])]),
  'select': song(100, D, ['confident and adventurous mood', 'getting ready for battle'], [
    ('Groove 1', 16, 'plucked dulcimer riff, hand drums and deep bass pulse, sparse fiddle fills', ['tight hand percussion groove', 'understated']),
    ('Groove 2', 16, f'the riff goes on, fiddle and whistle trade pieces of {MOTIF}', ['playful', 'light stomps and claps']),
    ('Groove 3', 16, 'strings and low taiko lift the riff, still restrained', ['building a little', 'proud'])], ref='theme'),
  'crest1': act(100, D, 16, CREST,
    [(f'low whistle floats {MOTIF} over dulcimer and soft strings', ['pastoral']), ('hardanger fiddle and harp in quiet conversation, light frame drum', ['hopeful']), ('cellos walk beneath a dulcimer pattern, whistle far away', ['wandering'])],
    [('taiko and dulcimer sixteenths, fiddle attacks the theme', []), ('call and answer between horns and fiddle over rolling drums', ['dancing rhythm']), ('low strings riff, whistle flourishes, drums push on', ['adventurous'])],
    [('the theme in brass and choir over full drums', ['triumphant']), ('choir and fiddle climb together to the summit', ['soaring'])]),
  'crest2': act(100, 'D minor, tonic D', 16, ['heroic mythic mood under gathering storm clouds', 'restless wind'],
    [('solo cello and fiddle trade a shadowed form of the theme over a deep drone', ['brooding']), ('dulcimer harmonics, breathy whistle, distant rolling drum', ['uneasy']), ('slow strings swell like weather, low male choir hums', ['ominous warmth'])],
    [('syncopated taiko, biting low strings, fiddle double stops', ['fierce']), ('galloping frame drums and dulcimer, horn calls', ['galloping']), ('bass pulse, stabbing strings, whistle ornaments cut through', ['tense'])],
    [('choir chants wordless syllables over pounding drums', ['stormy']), ('brass and fiddle cry the theme in minor', ['defiant'])]),
  'crest3': act(100, 'D minor, tonic D', 16, ['colossal ancient titan awakening mood', 'mythic and grave'],
    [('deep low brass breaths and bowed bass, lone fiddle remembers the theme', ['vast', 'grave']), ('low choir and slow heavy single drum hits, dulcimer glimmers', ['awe']), ('strings rise in patient steps, whistle laments', ['elegiac'])],
    [('huge slow taiko with fast strings above, low brass riff', ['massive']), ('anvil strikes, war drums, fiddle fury', ['relentless']), ('choir and low strings march together', ['marching'])],
    [('titanic choir and brass, earth shaking drums', ['colossal']), ('the theme at its greatest, choir, brass, bells', ['climactic', 'church bells'])]),
  'crestEnd': song(120, 'D minor, tonic D', ['last stand mood', 'breathless and heroic'], [
    ('Surge 1', 16, 'fast taiko and racing strings, ticking dulcimer, rising tension', ['urgent', 'driving']), ('Surge 2', 16, 'fiddle and horns race with the theme, choir joins', ['full epic orchestra', 'wordless choir']), ('Surge 3', 16, 'everything at once, climbing modulating strings, thunderous drums', ['fortissimo', 'full epic orchestra', 'wordless choir']),
    ('Overtime 1', 16, 'tense low pulse, heartbeat taiko, trembling high strings, fiddle harmonics', ['suspense', 'do or die']), ('Overtime 2', 16, 'the pulse hardens, choir and brass rise toward a breaking point', ['extreme tension', 'wordless choir'])], ref=None),
  'hollow1': act(80, BM, 12, HOLLOW,
    [('bowed psaltery shimmer and deep drone, nyckelharpa whispers the theme in minor', ['sparse']), ('glassy dulcimer drops like water, distant female voice without words', ['dreamlike']), ('low whistle and harp over soft sub bass', ['lonely and beautiful'])],
    [('deep frame drums and pulsing cellos, nyckelharpa riff', ['stealthy']), ('taiko and col legno strings, dulcimer runs, voice calls above', ['hunting']), ('low strings ostinato, heavy drum accents, icy bells', ['dangerous'])],
    [('choir and low brass over huge half time drums', ['cold grandeur']), ('solo voice soars over full orchestra', ['haunting'])], ref=None),
  'hollow2': act(80, BM, 12, ['deepening night fog mood', 'nordic mystery', 'nyckelharpa', 'bowed psaltery', 'throat singing drone'],
    [('throat singing drone and sparse bells, fiddle glides', ['ritual']), ('slow cello theme with breathing whistle', ['sorrowful']), ('music box like dulcimer over dark warm pads', ['eerie'])],
    [('tribal drums and throat singing pulse, sharp nyckelharpa', ['ritual energy']), ('racing strings over half time taiko', ['chase']), ('syncopated bass and wood percussion, whistle shrieks softly', ['feral'])],
    [('choir and drums in ritual climax', ['primal']), ('brass and voice lift the theme out of the dark', ['cathartic'])], ref='hollow1'),
  'hollow3': act(80, BM, 12, ['broken moon falling mood', 'mythic tragedy and wonder', 'nyckelharpa', 'pipe organ low notes'],
    [('low organ and lone female voice, the theme slowed', ['sacred']), ('bowed bass swells and icy harmonics, single drum', ['vast']), ('fiddle and cello duet in farewell', ['tender grief'])],
    [('great drums and organ pedal, strings surge', ['massive']), ('war drums and choir answers', ['relentless']), ('dulcimer and strings race beneath low brass', ['fateful'])],
    [('organ, choir and taiko at full strength', ['colossal', 'pipe organ']), ('the theme at its greatest, voice above choir', ['transcendent'])], ref='hollow1'),
  'hollowEnd': song(100, BM, ['last light mood', 'cold fire', 'nordic'], [
    ('Surge 1', 16, 'quick frame drums and racing nyckelharpa, pulsing bass', ['urgent', 'driving']), ('Surge 2', 16, 'taiko joins, choir and strings climb', ['full epic orchestra', 'wordless choir']), ('Surge 3', 16, 'everything at once, organ and choir and thunder', ['fortissimo', 'full epic orchestra', 'wordless choir']),
    ('Overtime 1', 16, 'heartbeat drum, trembling strings, one held voice', ['suspense', 'do or die']), ('Overtime 2', 16, 'the pulse hardens, choir and brass rise toward a breaking point', ['extreme tension', 'wordless choir'])], ref=None),
}
def short(bpm, key, mood, text, bars, styles, ref):
    s = song(bpm, key, mood, [('Cue', bars, text, styles), ('Ring out', 2, 'the last chord rings and fades to silence', ['natural decay', 'silence at the end'])], ref=ref); return s
for m, k, bpm, mood, r in (('crest', 'D major', 100, ['heroic', 'bright'], 'theme'), ('hollow', 'B minor', 80, ['cold', 'mysterious', 'nordic'], None)):
    SONGS |= {
      m + 'Win': short(bpm, k.replace('minor', 'major'), mood, 'victory fanfare: the theme in brass, fiddle and choir landing on a glorious final major chord with taiko hit', 4, ['triumphant', 'full epic orchestra', 'wordless choir'], r),
      m + 'Lose': short(bpm, k.replace('major', 'minor'), mood, 'defeat: solo fiddle and cello let the theme fall, one low drum, resigned but noble', 4, ['sorrowful', 'dignified', 'quiet'], r),
      m + 'Act': short(bpm, k.replace('major', 'minor'), mood, 'short dramatic stinger: choir swell and low brass rising into a single huge taiko hit', 2, ['stinger', 'full epic orchestra'], r),
      m + 'Crown': short(bpm, k, mood, 'short golden stinger: dulcimer glissando, bells and a bright rising horn call', 2, ['stinger', 'wonder'], r),
      m + 'Titan': short(bpm, k.replace('major', 'minor'), mood, 'short terrifying stinger: massive low brass and low choir cluster with earth shaking drum', 2, ['stinger', 'colossal', 'dark'], r),
    }
# The chosen take of each song (see the report this prints).
PICK = {'theme': 0, 'crest1': 0, 'crest2': 0, 'crest3': 0, 'crestEnd': 1, 'hollow1': 2, 'hollow2': 1, 'hollow3': 3, 'hollowEnd': 3, 'crestWin': 2, 'crestLose': 0, 'crestAct': 0, 'crestCrown': 0, 'crestTitan': 2, 'hollowWin': 1, 'hollowLose': 2, 'hollowAct': 3, 'hollowCrown': 0, 'hollowTitan': 2}
TAKES = 4
# Sections borrowed from other takes, (take, which section), so that no battle is heard too often in ten minutes.
MORE = {'crest1': [(1, 1), (1, 5), (1, 6)], 'crest2': [(1, 1), (1, 5), (1, 6)], 'crest3': [(3, 1), (3, 5), (3, 6)], 'crestEnd': [(2, 0), (2, 1), (2, 2)], 'hollow1': [(1, 1), (1, 5), (1, 6)], 'hollow2': [(2, 1), (2, 5), (2, 6)], 'hollow3': [(1, 1), (1, 5), (1, 6)], 'hollowEnd': [(2, 0), (2, 1), (2, 2)]}

# A reference leads a song's key, tempo and band: 30 seconds from the chosen take of an earlier song.
REF = {'theme': 38400, 'hollow1': 108000}
def make(name, take):
    s = SONGS[name]; ch = [dict(c) for c in s['chunks']]; r = s['ref']
    if r: ch[0] |= dict(conditioning_ref=dict(song_id=make(r, PICK.get(r, 0))[1]['song-id'], range=dict(start_ms=REF[r], end_ms=REF[r] + 30000)), condition_strength='low')
    return call('/v1/music?output_format=pcm_48000', dict(model_id='music_v2_5', store_for_inpainting=True, composition_plan=dict(chunks=ch)), 'pcm', f'{name}#{take}')

if __name__ == '__main__':
    todo = [(n, t) for n in (sys.argv[1:] or SONGS) for t in range(TAKES)]
    def one(x):
        try: f, _ = make(x[0], x[1]); print(*x, f, flush=True)
        except Exception as e: print(*x, 'FAILED', e, flush=True)
    many(one, todo, 3)

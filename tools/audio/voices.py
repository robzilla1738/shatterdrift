"""The herald and the five heroes: voices designed from words (nobody real is imitated), then every line they say.
usage: voices.py design | make | check      design writes three auditions of each voice and a report; PICK holds the chosen one.
Finished voices are saved in the ElevenLabs account under plain names so lines can be added later."""
import base64, json, os, sys
from eleven import RAW, call, many
WHO = {
  'herald': ('Game announcer A', 'A commanding mature woman, a mythic herald. Low, warm, resonant contralto with a light Scottish lilt, slow noble gravity, ceremonial yet intimate. Studio quality, dry, very clear diction.',
    'The wells are awake, and the mountain is listening. Stand your ground, all of you. What falls today shall rise in song, and what rises shall remember who carried it. Three. Two. One. Begin!'),
  'wren': ('Game hero W', 'A determined young woman in her early twenties, a mountain stone-mage. Clear, slightly husky mezzo voice with a northern English edge, brave, dry humoured, breathy when straining. Studio quality, dry.',
    "Stone remembers, and so do I. Come on then, hit me again and see what the mountain does about it. Up! Get up! Hold on, I have you. That one's for the valley. Nobody falls while I'm standing here."),
  'vane': ('Game hero V', 'A cocky, fast talking young man in his twenties, a lightning runner. Bright agile tenor, light Irish accent, grinning, playful, breathless energy. Studio quality, dry.',
    "Too slow, far too slow! Did you blink? You blinked. Catch me if the sky lets you. Ha! That tickled. Right, one more lap and then I'm stealing your crown, so I am. Try to keep up!"),
  'bastion': ('Game hero B', 'An ancient gentle war robot. Extremely deep, slow, calm bass male voice, metallic chest resonance, precise polite diction, kindly and unstoppable. Studio quality, dry.',
    'I was built to hold a wall. There is no wall here. I shall be the wall. Please stand behind me. Impact in three, two, one. My apologies. You are safe now, small one. I do not fall easily.'),
  'sera': ('Game hero S', 'A serene, graceful woman in her thirties, a tide dancer. Silky clear voice with a soft Nordic accent, unhurried, quietly dangerous, smiling. Studio quality, dry.',
    'The tide does not argue. It simply arrives. Breathe with me, and then breathe no more. Everything you throw, the water returns. Be light, be still, and let go. There now. Was that so hard?'),
  'kael': ('Game hero K', 'A fierce, passionate man around thirty, a fire fighter and brawler. Rough, gravelly baritone with a slight Spanish accent, hot tempered, warm hearted, loud. Studio quality, dry.',
    "Come closer, I want you to feel this! I burn for everyone who cannot. You call that a punch? This is a punch! Look up, my friend, look up, the sky is falling and it has my name on it. Ha! Again!"),
}
PICK = {'herald': 2, 'wren': 2, 'vane': 2, 'bastion': 2, 'sera': 2, 'kael': 2}
def design(who):
    name, desc, text = WHO[who]
    f, _ = call('/v1/text-to-voice/design?output_format=pcm_48000', dict(voice_description=desc, text=text, model_id='eleven_ttv_v4'), 'json', who); d = json.load(open(f))
    for i, p in enumerate(d['previews']): open(f'{RAW}/audition_{who}_{i}.pcm', 'wb').write(base64.b64decode(p['audio_base_64']))
    return [p['generated_voice_id'] for p in d['previews']], [f'{RAW}/audition_{who}_{i}.pcm' for i in range(len(d['previews']))]
def voice(who):
    """The saved voice's id; makes it once."""
    f = f'{RAW}/voice_{who}.json'
    if not os.path.exists(f):
        ids, _ = design(who); g, _ = call('/v1/text-to-voice', dict(voice_name=WHO[who][0], voice_description=WHO[who][1][:900], generated_voice_id=ids[PICK[who]]), 'json', who); os.replace(g, f); 
    return json.load(open(f))['voice_id']
# name: lines (each line is a variant). Tags in square brackets direct the actor.
LINES = {
 'herald': {
  'three': ['Three.'], 'two': ['Two.'], 'one': ['One.'], 'go': ['[commanding] Begin!', '[commanding] To battle!'],
  'act1': ['Claim the wells.'], 'act2': ['[awed] The Crown awakens.'], 'act3': ['[grave] The earth moves. Titanfall.'],
  'crownOpen': ['The Crown appears.', 'A new Crown. Take the hill.'], 'crownSoon': ['The Crown is stirring.'], 'shrineOpen': ['A shrine is offering its blessing.'], 'anvilOpen': ['The anvil is lit.'],
  'wellOurs': ['The well is ours.', 'We hold the well.'], 'wellTheirs': ['They have taken a well.', 'A well is lost.'],
  'crownOurs': ['[proud] The Crown is ours!'], 'crownTheirs': ['They wear the Crown.'], 'shrineOurs': ['The shrine answers us.'], 'shrineTheirs': ['The shrine answers them.'],
  'campOurs': ['The guardians yield to us.'], 'campTheirs': ['They broke the guardians.'],
  'titanWakes': ['[grave] The Titan wakes.'], 'titanFalls': ['[awed] The Titan has fallen.'], 'titanOurs': ['[triumphant] The Titan fights for us!'], 'titanTheirs': ['[urgent] The Titan fights for them!'],
  'cliff': ['[urgent] The cliffs are breaking!', 'The ground is giving way.'], 'surge': ['[urgent] Three minutes. Every point counts double!'],
  'lead': ['We take the lead.', 'We are ahead.'], 'behind': ['We have lost the lead.', 'They pull ahead.'], 'tie': ['The scales are even.'],
  'ten': ['Ten minutes remain.'], 'five': ['Five minutes.'], 'minute': ['[urgent] One minute.'], 'overtime': ['[intense] Overtime. Settle it.'],
  'win': ['[triumphant] Victory! The mountain will remember.'], 'lose': ['[sombre] Defeat. We will rise again.'], 'draw': ['[calm] Neither side falls.'],
  'double': ['Double knock-out!'], 'triple': ['[thrilled] Triple knock-out!'], 'shutdown': ['Their streak is ended.'], 'shutdownUs': ['Our streak is ended.'], 'first': ['First to fall.'], 'wipe': ['[fierce] None left standing!'],
  'relic': ['Choose a relic.'], 'welcomeCrest': ['High above the clouds, the old bones wait.'], 'welcomeHollow': ['Under a broken moon, two hands hold a star.'] },
 'wren': {
  'pick': ["Right. Let's wake the mountain.", 'Stone remembers.'], 'ult': ['[shouting] Rise! Take them!', "[shouting] Titan's hand!"], 'ko': ["That one's for the valley.", 'Down you go.', '[dry amusement] Mind the edge.'],
  'hurt': ['[grunts in pain] Ngh!', '[sharp gasp of pain] Ah!', '[winded] Hff!'], 'effort': ['[straining effort] Hah!', '[throwing with effort] Hup!', '[effort] Rrah!'], 'flung': ['[yelling while flung through the air] Whoa!', '[falling scream] Aaah!'],
  'rescue': ['Got you!', "I've got you, hold on!"], 'thanks': ['Cheers. I owe you.'], 'spawn': ['Still standing.', 'Back up we get.'], 'win': ["[laughing with relief] We did it. We actually did it."] },
 'vane': {
  'pick': ['Try to keep up.', "[grinning] Oh, this'll be quick."], 'ult': ['[shouting] Blink and you miss it!', "[shouting] Now you see me!"], 'ko': ['[laughing] Too slow!', 'And stay down!', 'Did you even see that one?'],
  'hurt': ['[grunts in pain] Agh!', '[sharp gasp] Ow!', '[winded] Oof!'], 'effort': ['[quick effort] Ha!', '[quick effort] Hup!', '[effort] Hyah!'], 'flung': ['[yelling while flung through the air] Whoooa!', '[falling scream] Aaagh!'],
  'rescue': ['Gotcha!', 'Up you come!'], 'thanks': ['Knew you would.'], 'spawn': ['Did you miss me?', 'Round two!'], 'win': ['[laughing] Never in doubt!'] },
 'bastion': {
  'pick': ['I shall be the wall.', 'Ready to protect.'], 'ult': ['[booming] Gravity is mine.', '[booming] Everyone. Come closer.'], 'ko': ['My apologies.', 'Threat removed.', 'You should have stepped aside.'],
  'hurt': ['[deep grunt] Hrm!', '[deep grunt of pain] Ugh!', '[strained] Nngh!'], 'effort': ['[deep effort] Hmmph!', '[deep effort] Hoh!', '[deep straining effort] Hraah!'], 'flung': ['[alarmed] Oh dear!', '[deep yell] Whooooa!'],
  'rescue': ['I have you, small one.', 'You are safe.'], 'thanks': ['I am grateful.'], 'spawn': ['Systems restored.', 'I do not fall easily.'], 'win': ['We held. Well done, everyone.'] },
 'sera': {
  'pick': ['The tide arrives.', 'Be still. Then strike.'], 'ult': ['[calling out with power] Eye of the storm!', '[calling out with power] Let it all come down!'], 'ko': ['Let go.', 'There now.', '[softly amused] Washed away.'],
  'hurt': ['[soft gasp of pain] Ah!', '[sharp breath] Hh!', '[grunts in pain] Nh!'], 'effort': ['[graceful effort] Hah!', '[sharp exhale] Hsh!', '[effort] Hyah!'], 'flung': ['[yelling while flung through the air] Aaah!', '[falling cry] Oh no!'],
  'rescue': ['Breathe. I have you.', 'Come back to us.'], 'thanks': ['Thank you, friend.'], 'spawn': ['The tide returns.', 'Again.'], 'win': ['The water settles. It is done.'] },
 'kael': {
  'pick': ["Let's light it up!", 'I was hoping you would ask.'], 'ult': ['[shouting] Look up!', '[roaring] The sky is falling!'], 'ko': ['[laughing] Again!', 'That is a punch!', 'Burn bright, my friend.'],
  'hurt': ['[grunts in pain] Argh!', '[rough grunt] Urgh!', '[winded] Hough!'], 'effort': ['[fierce effort] Hah!', '[fierce effort] Hyah!', '[roaring effort] Raah!'], 'flung': ['[yelling while flung through the air] Woaaah!', '[falling yell] Nooo!'],
  'rescue': ['Not today! I have you!', 'Up, up, up!'], 'thanks': ['Hermano, I owe you.'], 'spawn': ['Still burning!', 'Miss me?'], 'win': ['[shouting with joy] Yes! Did you see that?'] },
}
TAKES = 3
def say(who, line, take): return call(f'/v1/text-to-speech/{voice(who)}?output_format=pcm_48000', dict(text=line, model_id='eleven_v4', voice_settings=dict(stability=.5 if who == 'herald' else .35, similarity_boost=.8)), 'pcm', f'{who}#{take}')[0]
if __name__ == '__main__':
    if sys.argv[1] == 'design':
        for w, r in zip(WHO, many(design, WHO, 2)): print(w, r[1])
    if sys.argv[1] == 'make':
        for w in WHO: voice(w)
        todo = [(w, l, t) for w, d in LINES.items() for ls in d.values() for l in ls for t in range(TAKES)]; print(len(todo), 'takes')
        def one(x):
            try: say(*x)
            except Exception as e: print(x, 'FAILED', str(e)[:200])
        many(one, todo, 5); print('done')

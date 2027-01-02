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
  'crownOpen': ['The Crown appears.', 'A new Crown. Take the hill.', 'A Crown burns on the hill.'], 'crownSoon': ['The Crown is stirring.'], 'shrineOpen': ['A shrine is offering its blessing.'], 'crownClosed': ['The Crown sleeps.'],
  'wellOurs': ['The well is ours.', 'We hold the well.', 'The well answers to us.', 'Another well for us.', 'Its waters run for us.'], 'wellTheirs': ['They have taken a well.', 'A well is lost.', 'The well turns against us.', 'They hold another well.', 'They drink from our well.'],
  'kindle': ['A well burns bright. Take it.', 'One well pays threefold.', 'The deep fire stirs in a well.'], 'elder': ['[grave] An elder golem walks.', '[grave] Something old has risen.'],
  'gale': ['[awed] The gale is rising.'], 'storm': ['[urgent] The storm breaks. Watch the sky.'], 'tide': ['[hushed] Moontide. The world grows light.'],
  'boonStone': ['Stone stands with us.'], 'boonWind': ['The wind carries us.'], 'boonStorm': ['The storm quickens us.'], 'boonTide': ['The tide will mend us.'],
  'crownOurs': ['[proud] The Crown is ours!', '[proud] We wear the Crown!'], 'crownTheirs': ['They wear the Crown.', '[urgent] The Crown is theirs.'], 'shrineOurs': ['The shrine answers us.'], 'shrineTheirs': ['The shrine answers them.'],
  'campOurs': ['The guardians yield to us.', 'The golems kneel.', 'Their shards are ours.'], 'campTheirs': ['They broke the guardians.', 'They have cleared a camp.', 'The guardians fell to them.'],
  'titanWakes': ['[grave] The Titan wakes.'], 'titanFalls': ['[awed] The Titan has fallen.'], 'titanOurs': ['[triumphant] The Titan fights for us!'], 'titanTheirs': ['[urgent] The Titan fights for them!'], 'titanLeaves': ['[calm] The Titan returns to stone.'],
  'cliff': ['[urgent] The cliffs are breaking!', '[urgent] The ground is giving way!'], 'cliffGone': ['[grave] The cliff is gone.', '[grave] The cliff has fallen.'], 'surge': ['[urgent] Three minutes. Every point counts double!'],
  'lead': ['We take the lead.', 'We are ahead.', 'The lead is ours.'], 'behind': ['We have lost the lead.', 'They pull ahead.', 'We have fallen behind.'], 'tie': ['The scales are even.'],
  'ten': ['Ten minutes remain.'], 'five': ['Five minutes.'], 'minute': ['[urgent] One minute.'], 'overtime': ['[intense] Overtime. Settle it.'],
  'win': ['[triumphant] Victory! The mountain will remember.'], 'lose': ['[sombre] Defeat. We will rise again.'], 'draw': ['[calm] Neither side falls.'],
  'double': ['Double knock-out!', 'Two at once!'], 'triple': ['[thrilled] Triple knock-out!'], 'shutdown': ['Their streak is ended.'], 'shutdownUs': ['Our streak is ended.'], 'first': ['First to fall.'], 'wipe': ['[fierce] None left standing!'],
  'relic': ['Choose a relic.'], 'welcomeCrest': ['High above the clouds, the old bones wait.'], 'welcomeHollow': ['Under a broken moon, two hands hold a star.'] },
 'wren': {
  'pick': ["Right. Let's wake the mountain.", 'Stone remembers.'], 'ult': ['[shouting] Rise! Take them!', "[shouting] Titan's hand!", '[shouting] Wake up, old man!'], 'ko': ["That one's for the valley.", 'Down you go.', '[dry amusement] Mind the edge.', 'Should have stayed on the path.', 'That was a good one.'],
  'hurt': ['[grunts in pain] Ngh!', '[sharp gasp of pain] Ah!', '[winded] Hff!', '[through gritted teeth] Gah!', '[pained] Ugh!'], 'effort': ['[straining effort] Hah!', '[throwing with effort] Hup!', '[effort] Rrah!', '[grunting with effort] Hngh!', '[sharp effort] Yah!'], 'flung': ['[yelling while flung through the air] Whoa!', '[falling scream] Aaah!', '[shouting while tumbling away] No no no!', '[yell fading] Waaah!'],
  'rescue': ['Got you!', "I've got you, hold on!", 'Not that way!'], 'thanks': ['Cheers. I owe you.', 'I had that. Mostly.'], 'spawn': ['Still standing.', 'Back up we get.', 'Right. Where were we?'], 'win': ["[laughing with relief] We did it. We actually did it."] },
 'vane': {
  'pick': ['Try to keep up.', "[grinning] Oh, this'll be quick."], 'ult': ['[shouting] Blink and you miss it!', "[shouting] Now you see me!", '[shouting] Hold onto your hats!'], 'ko': ['[laughing] Too slow!', 'And stay down!', 'Did you even see that one?', 'Mind the gap!', 'Ah, you nearly had me. Nearly.'],
  'hurt': ['[grunts in pain] Agh!', '[sharp gasp] Ow!', '[winded] Oof!', '[pained] Gah!', '[yelp] Ahh!'], 'effort': ['[quick effort] Ha!', '[quick effort] Hup!', '[effort] Hyah!', '[quick sharp effort] Hey!', '[quick effort] Tss-ha!'], 'flung': ['[yelling while flung through the air] Whoooa!', '[falling scream] Aaagh!', '[shouting while tumbling away] Not agaaain!', '[yell fading] Waaah!'],
  'rescue': ['Gotcha!', 'Up you come!', 'Easy, I have you!'], 'thanks': ['Knew you would.', 'That is one each, so.'], 'spawn': ['Did you miss me?', 'Round two!', 'Where was I?'], 'win': ['[laughing] Never in doubt!'] },
 'bastion': {
  'pick': ['I shall be the wall.', 'Ready to protect.'], 'ult': ['[booming] Gravity is mine.', '[booming] Everyone. Come closer.', '[booming] Hold still, please.'], 'ko': ['My apologies.', 'Threat removed.', 'You should have stepped aside.', 'Please mind the edge.', 'That was regrettable.'],
  'hurt': ['[deep grunt] Hrm!', '[deep grunt of pain] Ugh!', '[strained] Nngh!', '[deep grunt] Oof!', '[deep grunt] Hmph!'], 'effort': ['[deep effort] Hmmph!', '[deep effort] Hoh!', '[deep straining effort] Hraah!', '[deep effort] Hup!', '[deep effort] Hrrm!'], 'flung': ['[alarmed] Oh dear!', '[deep yell] Whooooa!', '[alarmed, deep] Not ideal!', '[deep yell fading] Ohhhh!'],
  'rescue': ['I have you, small one.', 'You are safe.', 'Steady now.'], 'thanks': ['I am grateful.', 'Most kind.'], 'spawn': ['Systems restored.', 'I do not fall easily.', 'The wall stands again.'], 'win': ['We held. Well done, everyone.'] },
 'sera': {
  'pick': ['The tide arrives.', 'Be still. Then strike.'], 'ult': ['[calling out with power] Eye of the storm!', '[calling out with power] Let it all come down!', '[calling out with power] Drown the sky!'], 'ko': ['Let go.', 'There now.', '[softly amused] Washed away.', 'So light, after all.', 'The sea takes you.'],
  'hurt': ['[soft gasp of pain] Ah!', '[sharp breath] Hh!', '[grunts in pain] Nh!', '[short pained breath] Uh!', '[pained] Ahn!'], 'effort': ['[graceful effort] Hah!', '[sharp exhale] Hsh!', '[effort] Hyah!', '[light effort] Ha!', '[flowing exhale] Haah!'], 'flung': ['[yelling while flung through the air] Aaah!', '[falling cry] Oh no!', '[shouting while tumbling away] Too far!', '[cry fading] Aaaah!'],
  'rescue': ['Breathe. I have you.', 'Come back to us.', 'The current holds you.'], 'thanks': ['Thank you, friend.', 'You have my thanks.'], 'spawn': ['The tide returns.', 'Again.', 'Every wave comes back.'], 'win': ['The water settles. It is done.'] },
 'kael': {
  'pick': ["Let's light it up!", 'I was hoping you would ask.'], 'ult': ['[shouting] Look up!', '[roaring] The sky is falling!', '[roaring] Burn with me!'], 'ko': ['[laughing] Again!', 'That is a punch!', 'Burn bright, my friend.', 'Too slow, amigo!', '[proud] Feel that? That is fire!'],
  'hurt': ['[grunts in pain] Argh!', '[rough grunt] Urgh!', '[winded] Hough!', '[pained] Agh!', '[grunt] Hnn!'], 'effort': ['[fierce effort] Hah!', '[fierce effort] Hyah!', '[roaring effort] Raah!', '[fierce effort] Ora!', '[fierce effort] Ha-ah!'], 'flung': ['[yelling while flung through the air] Woaaah!', '[falling yell] Nooo!', '[shouting while tumbling away] Ay, no!', '[yell fading] Waaargh!'],
  'rescue': ['Not today! I have you!', 'Up, up, up!', 'I have your hand!'], 'thanks': ['Hermano, I owe you.', 'Brother, that was close.'], 'spawn': ['Still burning!', 'Miss me?', 'Again! Again!'], 'win': ['[shouting with joy] Yes! Did you see that?'] },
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

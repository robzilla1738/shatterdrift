"""Every sound effect: what to ask for, how many variants, how it is packed and how loud its class sits.
usage: sfx.py [pack ...]   makes the takes. master.py picks the best and finishes them.
A line: name: (words, seconds, variants kept, options). Options: loop, st(ereo), tune (moved to this note), lvl (dB against the class), hp (high pass), pitch (semitones), max (longest length kept)."""
import sys
from eleven import call, many
DRY = ', isolated single sound effect, close and dry, crisp detailed high quality, no music, no voices'
LOOP = ', steady continuous seamless texture, no music, no voices'
BIG = ', isolated single cinematic game sound effect, punchy transient, deep low end, clean tail, no music, no voices'
P = {}
P['move'] = ('foot', {
  'step_grass': ('one single soft footstep of a leather boot on thick grass, gentle rustle' + DRY, .5, 6, {}),
  'step_stone': ('one single footstep of a leather boot on weathered stone slab, short and solid with slight grit' + DRY, .5, 6, {}),
  'step_water': ('one single footstep splashing in shallow stream water over stones' + DRY, .6, 5, {}),
  'step_metal': ('one single heavy footstep of an armoured steel robot, thud with small metal servo clank' + DRY, .6, 4, dict(lvl=2)),
  'jump': ('quick athletic jump take-off, cloth flap and boot push-off, short airy whoosh' + DRY, .5, 4, dict(lvl=2)),
  'airjump': ('magical double jump, tight airy burst of wind under the feet with a faint glassy sparkle' + DRY, .6, 4, dict(lvl=4)),
  'walljump': ('boot kicks hard off a stone wall, scuff and whoosh' + DRY, .6, 3, dict(lvl=3)),
  'land_grass': ('person lands on grass from a jump, soft body thump and rustle' + DRY, .6, 4, dict(lvl=3)),
  'land_stone': ('person in leather boots lands on stone from a jump, firm double foot thud with grit' + DRY, .6, 4, dict(lvl=3)),
  'land_water': ('person lands in shallow water, full splash' + DRY, .9, 3, dict(lvl=3)),
  'land_hard': ('very heavy landing from a great height on earth, deep thump, debris and dust scatter' + BIG, 1.0, 4, dict(lvl=8)),
  'dodge': ('fast evasive dash, sharp cloth whoosh, swift air cut' + DRY, .5, 5, dict(lvl=5)),
  'mantle': ('hands slap on a stone ledge and body pulls up, cloth and leather scuffs' + DRY, .8, 3, dict(lvl=2)),
  'slide_grass': ('body sliding fast down grass and earth, continuous rushing scrape' + LOOP, 4, 1, dict(loop=1)),
  'slide_stone': ('boots and leather sliding along stone, continuous gritty scrape' + LOOP, 4, 1, dict(loop=1)),
  'wind_rush': ('strong wind rushing past the ears while falling at high speed, flapping cloak' + LOOP, 6, 1, dict(loop=1, lvl=2)),
  'rail_on': ('boots lock onto a magical rail of light, bright resonant shing with a small rising sweep' + DRY, .8, 3, dict(lvl=5)),
  'rail': ('gliding at speed along a magical rail of light, resonant smooth metallic shimmer and wind' + LOOP, 5, 1, dict(loop=1)),
})
P['hits'] = ('hit', {
  'hit_light': ('quick tight punch impact on a body, snappy slap with small thump, fighting game' + DRY, .5, 6, dict(lvl=-5)),
  'hit_medium': ('solid punch impact on leather armour, meaty thump and crack, fighting game' + DRY, .5, 6, dict(lvl=-2)),
  'hit_heavy': ('huge heavy body blow impact, bone deep thud with a sharp crack, fighting game' + BIG, .8, 6, {}),
  'hit_finish': ('devastating finishing blow, explosive layered impact, deep sub boom, air shockwave' + BIG, 1.6, 5, dict(lvl=3)),
  'launch': ('body is launched away at tremendous speed, whip crack of air then fading whoosh' + DRY, 1.1, 5, dict(lvl=-3)),
  'boom': ('single deep sub bass boom, clean round low drop, short' + BIG, 1.0, 3, dict(lvl=-2)),
  'stone_s': ('small stone chunk smashes on impact, sharp rock crack and pebbles' + DRY, .6, 4, dict(lvl=-5)),
  'stone_l': ('massive boulder smashes, thunderous rock crack, rubble scatters' + BIG, 1.5, 4, {}),
  'ice_s': ('ice shard shatters on impact, bright crystalline crack and tinkles' + DRY, .6, 4, dict(lvl=-5)),
  'ice_l': ('large ice crystal bursts, deep frozen crack then a shower of glassy shards' + BIG, 1.4, 4, {}),
  'bolt_s': ('short electric zap strikes, snappy spark crackle' + DRY, .5, 5, dict(lvl=-6)),
  'bolt_l': ('powerful lightning strike hits close, tearing electric crack and short thunder' + BIG, 1.5, 4, {}),
  'aether_s': ('magical green energy impact, warm resonant pulse with soft crystalline ping' + DRY, .7, 4, dict(lvl=-5)),
  'aether_l': ('huge burst of ancient magical energy, deep resonant bell like bloom and shockwave' + BIG, 1.8, 4, {}),
  'wind_s': ('compressed blast of air slaps a target, tight puff' + DRY, .5, 4, dict(lvl=-5)),
  'wind_l': ('violent burst of wind explodes outward, deep gust shockwave, leaves swirl' + BIG, 1.5, 4, {}),
  'water_s': ('whip of water slaps a target, wet crisp splash' + DRY, .6, 4, dict(lvl=-5)),
  'water_l': ('great wave crashes into a target, heavy water slam, spray falls' + BIG, 1.6, 4, {}),
  'fire_s': ('flaming punch lands, short fiery burst and thump' + DRY, .6, 4, dict(lvl=-5)),
  'fire_l': ('fireball explosion, deep whoomp, roaring flame burst, embers crackle' + BIG, 1.6, 4, {}),
  'steel_s': ('steel strikes armour, short bright metal clang with thud' + DRY, .6, 4, dict(lvl=-5)),
  'steel_l': ('giant steel war hammer smashes armour, huge ringing metal slam' + BIG, 1.5, 4, {}),
  'void_s': ('dark magic hit, airy reversed whisper snaps into a hollow crack with a short ghostly ring, clear midrange' + DRY, .8, 4, dict(lvl=-5)),
  'void_l': ('dark energy implosion and burst, sucking air then hollow deep boom' + BIG, 1.8, 3, {}),
  'wall_hit': ('body slams hard into a stone wall, heavy thud, cracks spread, dust' + BIG, 1.0, 5, dict(lvl=-1)),
  'shatter': ('a body smashes straight through a stone wall, colossal crash, rock bursts to pieces, rubble falls' + BIG, 2.4, 4, dict(lvl=4)),
  'bounce': ('body bounces hard off the ground, thump and grass tear' + DRY, .6, 4, dict(lvl=-4)),
  'tech': ('quick skilful recovery roll against a wall, tight impact with bright magical chime' + DRY, .7, 3, dict(lvl=-4)),
  'broken': ('glass armour shield breaking, sharp dramatic crack then low dread hum' + BIG, 1.3, 3, dict(lvl=0)),
  'parry': ('perfect parry, brilliant ringing metallic clash with a powerful burst, time slows' + BIG, 1.3, 4, dict(lvl=1)),
  'deflect': ('swirling water shield deflects a projectile, wet whip and bright ring' + DRY, .8, 4, dict(lvl=-2)),
  'ko': ('knock-out, gigantic cinematic impact with a cracking shockwave and bright ring out' + BIG, 2.2, 4, dict(lvl=4, st=1)),
  'ko_sky': ('body rockets into the sky, rising scream of air and a distant starry twinkle burst' + BIG, 2.4, 2, dict(lvl=1)),
  'ko_abyss': ('body falls into a bottomless misty abyss, fading whoosh and deep echoing boom far below' + BIG, 2.6, 2, dict(lvl=1)),
  'rescue': ('magical catch, warm uplifting whoosh pulls a friend to safety, soft bell glow' + DRY, 1.3, 3, dict(lvl=-3)),
  'heal': ('gentle healing magic, warm rising sparkle and soft breath' + DRY, 1.2, 3, dict(lvl=-7)),
  'spawn': ('hero appears in a column of light, rising magical shimmer then soft landing pulse' + DRY, 1.6, 2, dict(lvl=-4)),
  'geyser': ('spiral of wind launches a person upward, powerful whirling whoosh rising' + BIG, 1.3, 4, dict(lvl=-2)),
  'hook': ('grappling hook bites into rock, sharp metallic clink and rope snap tight' + DRY, .6, 3, dict(lvl=-5)),
  'level': ('triumphant short magical level up, rising dulcimer shimmer with warm glow' + DRY, 1.6, 1, dict(lvl=-5, tune='D', st=1)),
  'relic': ('ancient relic awakens, deep stone resonance and golden bell shimmer' + DRY, 2.0, 2, dict(lvl=-3, tune='D', st=1)),
  'freeze': ('body freezes solid in an instant, fast crackling ice growth and glassy snap' + DRY, .9, 3, dict(lvl=-1)),
  'dry': ('tiny dull fizzle of a spell failing, soft muted puff' + DRY, .5, 2, dict(lvl=-12, max=.25)),
  'tell': ('ominous rising rumble warning before a giant slam, ground trembling' + BIG, 1.3, 2, dict(lvl=-6)),
})
P['wren'] = ('hero', {
  'wren_arc': ('green lightning arc snaps from a stone gauntlet, tight electric whip with a deep stony pulse' + DRY, .7, 5, dict(lvl=-3)),
  'wren_punch': ('heavy stone gauntlet swings through the air, short dense whoosh' + DRY, .5, 4, dict(lvl=-5)),
  'wren_ice': ('fan of ice shards cast forward, crystalline whisk and icy swish' + DRY, .8, 4, {}),
  'wren_rip': ('boulder torn out of the earth by magic, deep rock crack, soil and roots tear' + BIG, 1.2, 4, dict(lvl=2)),
  'wren_throw': ('huge boulder hurled, stone gauntlet smack and massive whoosh' + BIG, .9, 4, dict(lvl=2)),
  'wren_boulder': ('continuous heavy rock grinding and rumbling through the air, constant level' + LOOP, 4, 1, dict(loop=1)),
  'wren_pillar': ('stone pillar erupts violently from the ground, grinding rock slam upward' + BIG, 1.3, 4, dict(lvl=3)),
  'wren_crumble': ('stone pillar crumbles to rubble and dust' + DRY, 1.6, 3, dict(lvl=-3)),
  'wren_slide': ('sudden ice slide, frost races over the ground with a hissing glassy skate' + DRY, 1.0, 3, {}),
  'wren_iceloop': ('continuous smooth hiss of a blade gliding over ice, constant level, no strokes' + LOOP, 4, 1, dict(loop=1, lvl=-2)),
  'wren_hand': ('a titanic stone hand bursts from the earth, enormous grinding rock, ancient magical choir like resonance, ground splits' + BIG, 2.6, 2, dict(lvl=6, st=1)),
  'wren_seize': ('giant stone fingers clench shut around something, crushing rock slam' + BIG, 1.3, 2, dict(lvl=5)),
  'wren_hurl': ('titanic stone arm hurls its target, colossal slow whoosh and thunderous release' + BIG, 1.8, 2, dict(lvl=6)),
})
P['vane'] = ('hero', {
  'vane_shot': ('elegant arc pistol shot, tight electric snap with a punchy low kick' + DRY, .5, 6, dict(lvl=-4)),
  'vane_last': ('charged arc pistol double shot, stronger electric crack and tail' + DRY, .8, 3, dict(lvl=-1)),
  'vane_rail': ('charged lightning rail shot, piercing supersonic electric crack with deep kick and long sizzling tail' + BIG, 1.4, 3, dict(lvl=4)),
  'vane_bolas': ('electric bolas thrown spinning, whirling buzz whoosh' + DRY, .9, 3, {}),
  'vane_snare': ('electric bolas wrap tight around a target, rapid zaps and cable snap' + DRY, .9, 3, {}),
  'vane_pylon': ('small lightning pylon slams in the ground and powers up, thunk then rising electric hum' + DRY, 1.3, 2, {}),
  'vane_hum': ('electric pylon humming, soft steady tesla buzz and crackles' + LOOP, 5, 1, dict(loop=1)),
  'vane_boost': ('electric speed boost, charged zap slingshot whoosh' + DRY, .8, 3, dict(lvl=1)),
  'vane_dash': ('phase dash, teleporting lightning streak, reversed snap then crack' + DRY, .7, 4, dict(lvl=2)),
  'vane_charge': ('lightning blade charging, rapidly rising electric whine and crackle' + DRY, .9, 2, dict(lvl=2)),
  'vane_cleave': ('supersonic lightning slash, sonic boom crack and tearing thunder along a line' + BIG, 2.0, 3, dict(lvl=6, st=1)),
})
P['bastion'] = ('hero', {
  'bast_swing': ('huge steel war hammer swung past, coarse airy tearing whoosh with a faint metallic rattle, clear midrange' + DRY, .7, 5, dict(lvl=-2)),
  'bast_slam': ('colossal steel maul slams the ground, metal and earth shockwave' + BIG, 1.3, 4, dict(lvl=4)),
  'bast_servo': ('big robot servo motor winds up, short mechanical growl' + DRY, .6, 3, dict(lvl=-7)),
  'bast_heave': ('huge steel scoop swings upward tearing earth, heavy metal whoosh and dirt burst' + BIG, 1.0, 3, dict(lvl=2)),
  'bast_harpoon': ('harpoon cannon fires, pneumatic thump and chain unspools fast' + BIG, 1.0, 3, dict(lvl=2)),
  'bast_catch': ('harpoon grabs hold, metal clamp clang and chain snaps taut' + DRY, .8, 3, {}),
  'bast_wall': ('wall of crystal thrust up from the ground, grinding crystal growth and ringing slam' + BIG, 1.6, 3, dict(lvl=3)),
  'bast_wallbreak': ('crystal wall shatters into big ringing chunks' + BIG, 1.6, 3, dict(lvl=2)),
  'bast_barge': ('armoured robot charges like a train, jet boost and heavy metal rush' + BIG, 1.1, 3, dict(lvl=3)),
  'bast_dome': ('singularity dome snaps open, air sucked inward, metallic space bending groan, crackling shell, deep implosion' + BIG, 2.2, 2, dict(lvl=6, st=1)),
  'bast_domeloop': ('gravity field, slow swirling airy particles and warped metallic shimmer over a deep throbbing hum' + LOOP, 6, 1, dict(loop=1)),
  'bast_domeend': ('gravity dome collapses, sucking in then a huge bass burst' + BIG, 1.8, 2, dict(lvl=5)),
})
P['sera'] = ('hero', {
  'sera_blade': ('curling blade of water slices the air, silky wet swish' + DRY, .6, 6, dict(lvl=-3)),
  'sera_wave': ('large sweeping blade of water, powerful rushing wet whoosh' + DRY, .9, 4, {}),
  'sera_orb': ('sphere of swirling water forms and is cast, bubbling gather and airy release' + DRY, 1.0, 3, {}),
  'sera_orbloop': ('swirling sphere of water hovering, soft bubbling and circling wind' + LOOP, 4, 1, dict(loop=1)),
  'sera_burst': ('water sphere bursts, round splash pop and mist' + BIG, 1.0, 3, dict(lvl=2)),
  'sera_deflect': ('spinning water fan shield sweeps open, fluid whirl with a clear ring' + DRY, .8, 3, {}),
  'sera_updraft': ('column of wind and water surges upward, rising whirling rush' + BIG, 1.4, 3, dict(lvl=2)),
  'sera_windloop': ('steady upward column of whirling wind, airy and smooth' + LOOP, 5, 1, dict(loop=1)),
  'sera_glide': ('gliding on wind with silk cloth fluttering softly' + LOOP, 5, 1, dict(loop=1, lvl=-3)),
  'sera_slip': ('light silken dash on a stream of wind, soft fluttering whoosh with fine spray' + DRY, .7, 4, {}),
  'sera_tempest': ('great tempest eye opens, storm wind and water spiral into being, thunder far off' + BIG, 2.6, 2, dict(lvl=6, st=1)),
  'sera_stormloop': ('inside a violent whirling storm of wind and water, deep roar' + LOOP, 6, 1, dict(loop=1, lvl=2)),
  'sera_stormend': ('storm collapses in one huge crashing wave and gust' + BIG, 1.8, 2, dict(lvl=5)),
})
P['kael'] = ('hero', {
  'kael_punch': ('fast flaming punch through the air, short hot whoosh' + DRY, .5, 5, dict(lvl=-4)),
  'kael_kick': ('spinning flaming kick, wide roaring fire whoosh' + DRY, .8, 4, dict(lvl=-1)),
  'kael_fissure': ('ground cracks open in a line of fire, ripping earth and erupting flames' + BIG, 1.6, 3, dict(lvl=3)),
  'kael_burn': ('low steady burning flames on the ground, crackle' + LOOP, 5, 1, dict(loop=1)),
  'kael_guard': ('fighter braces to parry, tight flame ignition and leather snap' + DRY, .6, 3, {}),
  'kael_grapple': ('chain grapple thrown, quick metallic whip and whoosh' + DRY, .7, 3, {}),
  'kael_reel': ('pulled fast by a chain, ratcheting links and rushing air' + DRY, .9, 3, {}),
  'kael_step': ('burst of flame dash, quick hot whoosh and ember crackle' + DRY, .7, 4, dict(lvl=1)),
  'kael_leap': ('explosive fiery leap to the sky, jet of flame launch' + BIG, 1.4, 2, dict(lvl=4)),
  'kael_comet': ('burning comet falling, roaring flaming descent' + LOOP, 4, 1, dict(loop=1, lvl=3)),
  'kael_impact': ('comet strikes the earth, enormous fiery explosion, deep ground boom, falling burning debris' + BIG, 2.8, 3, dict(lvl=7, st=1)),
})
P['wild'] = ('hero', {
  'golem_wake': ('ancient stone golem awakens, slabs grind together, deep stony groan' + BIG, 2.2, 2, dict(lvl=2)),
  'golem_step': ('single giant stone foot sets down, rock grinds and cracks, gravel crunch over a thud' + BIG, .8, 4, {}),
  'golem_sweep': ('huge stone arm sweeps through the air, grinding low whoosh' + BIG, 1.0, 3, dict(lvl=1)),
  'golem_slam': ('two giant stone fists slam the earth, crushing boom and rubble' + BIG, 1.4, 3, dict(lvl=5)),
  'golem_hurt': ('stone creature hurt, cracking slab and low rocky grunt' + DRY, .8, 3, dict(lvl=-2)),
  'golem_fall': ('stone golem collapses in a heap of falling slabs, magical heart fades out' + BIG, 2.4, 3, dict(lvl=4)),
  'titan_step': ('colossal titan footstep, earthquake thud, trees shake' + BIG, 1.5, 4, dict(lvl=4)),
  'titan_wake': ('colossal stone titan rises from the earth, mountains grinding apart, enormous awakening groan' + BIG, 5.0, 1, dict(lvl=8, st=1)),
  'titan_roar': ('colossal ancient stone titan roars, earth shaking deep bellow, resonant and mournful' + BIG, 3.0, 2, dict(lvl=8, st=1)),
  'titan_sweep': ('colossal stone arm sweeps, hurricane low whoosh' + BIG, 1.6, 2, dict(lvl=4)),
  'titan_slam': ('colossal stone fist strikes the earth, catastrophic boom, ground splits, debris rain' + BIG, 2.6, 3, dict(lvl=8)),
  'titan_hurt': ('colossal stone titan wounded, rock fractures and deep pained groan' + BIG, 1.8, 2, dict(lvl=4)),
  'titan_charge': ('gigantic ancient magical beam charging, rising resonant hum gathering power' + BIG, 1.8, 1, dict(lvl=4)),
  'titan_beam': ('gigantic continuous magical energy beam, roaring deep resonance' + LOOP, 5, 1, dict(loop=1, lvl=6)),
  'titan_fall': ('colossal stone titan falls, slow groan then mountain sized crash and long rubble' + BIG, 5.0, 1, dict(lvl=9, st=1)),
  'cliff_crack': ('cliff begins to crack, deep splitting rock and trickling stones, warning' + BIG, 2.6, 2, dict(lvl=3, st=1)),
  'cliff_fall': ('enormous cliff breaks away and falls, avalanche of rock fading into a far abyss' + BIG, 5.0, 2, dict(lvl=8, st=1)),
  'well_loop': ('ancient well of light humming, warm soft resonant glow' + LOOP, 6, 1, dict(loop=1, lvl=-5, tune='D')),
  'crown_loop': ('golden crown of light floating, gentle choir like shimmer and bells' + LOOP, 6, 1, dict(loop=1, lvl=-3, tune='D')),
  'shard': ('small crystal shard collected, single delicate glass chime' + DRY, .6, 3, dict(lvl=-5, tune='A')),
  'camp_down': ('golem camp cleared, stone gate settles and a warm magical reward shimmer' + DRY, 1.8, 1, dict(lvl=0)),
  'skybolt': ('lightning bolt strikes the ground right here, blinding tearing crack, sizzling earth' + BIG, 1.6, 3, dict(lvl=5)),
  'gale': ('mighty mountain gale arrives, rising howling wind front sweeps over, grass and banners whip' + ', natural, no music, no voices', 5.0, 1, dict(lvl=0, st=1)),
  'moontide': ('the moon pulls the world light, soft glassy choir like swell rising and shimmering, weightless magic' + ', no voices, no drums', 5.0, 1, dict(lvl=-3, st=1, tune='D')),
  'kindle': ('ancient well flares up, deep breath of fire and light rushes upward with a warm resonant hum' + BIG, 2.4, 2, dict(lvl=1, st=1)),
  'boon': ('blessing settles on warriors, warm deep bell and rising stone chimes' + DRY, 2.2, 1, dict(lvl=-2, st=1, tune='D')),
  'sleeps': ('golden light folds in and goes out, soft falling shimmer and a low stone thud' + DRY, 1.8, 1, dict(lvl=-4, st=1, tune='D')),
  'titan_rest': ('colossal titan turns back to stone, slow heavy grinding settles, last deep breath, dust and silence' + BIG, 5.0, 1, dict(lvl=6, st=1)),
  'thunder': ('rolling thunder over mountains, medium distance' + ', natural, no music', 4.5, 3, dict(lvl=2, st=1)),
})
U = ', clean minimal game interface sound, short, no reverb, no music'
P['ui'] = ('ui', {
  'hover': ('very soft tiny wooden tick' + U, .5, 3, dict(lvl=-9, max=.12)),
  'click': ('crisp small stone click with a soft low tap' + U, .5, 3, dict(lvl=-2, max=.2)),
  'back': ('soft low wooden tap moving down' + U, .5, 1, dict(lvl=-3, max=.3)),
  'hero': ('hero card chosen, swift cloth whoosh and a warm dulcimer chord' + U, 1.0, 1, dict(tune='D', lvl=1)),
  'lock': ('hero locked in, heavy taiko hit with bright metal ring and dulcimer' + U, 1.5, 1, dict(tune='D', lvl=4, st=1)),
  'error': ('dull muted double wooden knock' + U, .5, 1, dict(lvl=-3, max=.4)),
  'open': ('parchment and stone panel slides open, soft airy swish' + U, .5, 1, dict(lvl=-5)),
  'count': ('single deep taiko drum hit, short' + U, .9, 1, dict(lvl=3)),
  'begin': ('great war horn blast with taiko hit, battle begins' + ', clean, no voices', 2.4, 1, dict(tune='D', lvl=6, st=1)),
  'ready': ('ability ready, tiny bright glass ping' + U, .5, 1, dict(tune='A', lvl=-6)),
  'ultready': ('ultimate ability ready, deep magical swell to a bright resonant chime' + U, 1.5, 1, dict(tune='D', lvl=2, st=1)),
  'hitmark': ('tiny sharp dry click tick' + U, .5, 2, dict(lvl=-8, max=.07)),
  'heart': ('steady human heartbeat heard close, full thump with a soft woody knock' + LOOP, 4, 1, dict(loop=1, lvl=-2)),
  'offer': ('three ancient relics revealed, mystical bells and stone resonance' + U, 1.9, 1, dict(tune='D', lvl=0, st=1)),
  'bell': ('single ancient bronze bell toll, solemn' + ', clean, no voices', 3.5, 1, dict(tune='D', lvl=2, st=1)),
  'gain': ('point scored for us, short bright rising two note dulcimer' + U, .9, 1, dict(tune='D', lvl=-1)),
  'loss': ('point lost, short dark falling two note low string pluck' + U, .9, 1, dict(tune='D', lvl=-1)),
  'taken': ('place captured, warm heroic horn swell and chime' + U, 1.8, 1, dict(tune='D', lvl=2, st=1)),
  'lost': ('place lost to the enemy, low ominous drum and falling brass' + U, 1.8, 1, dict(tune='D', lvl=2, st=1)),
  'contest': ('contested, quick tense metallic shimmer trill' + U, .8, 1, dict(lvl=-3)),
})
P['amb'] = ('amb', {
  'amb_wind': ('wide open wind over a high grassy headland above the clouds, gentle gusts moving through long grass' + LOOP, 24, 1, dict(loop=1, st=1)),
  'amb_birds': ('late morning mountain meadow birdsong, skylarks and finches, sparse and distant, very quiet background' + LOOP, 24, 1, dict(loop=1, st=1, lvl=-4)),
  'amb_firs': ('wind sighing through tall fir trees, soft branches' + LOOP, 20, 1, dict(loop=1, st=1, lvl=-3)),
  'amb_storm': ('gathering storm wind over a high cliff, strong low gusts, distant rumble' + LOOP, 24, 1, dict(loop=1, st=1, lvl=3)),
  'amb_night': ('still northern forest at night, soft crickets, faint insects, calm air' + LOOP, 24, 1, dict(loop=1, st=1)),
  'amb_ravine': ('cold low wind moaning through a deep rocky ravine at night' + LOOP, 24, 1, dict(loop=1, st=1)),
  'amb_stream': ('small shallow stream trickling over smooth stones, close, clear water' + LOOP, 16, 1, dict(loop=1)),
  'amb_crystal': ('giant magical crystal resonating softly, glassy slow shimmering hum' + LOOP, 12, 1, dict(loop=1, lvl=-3, tune='D')),
  'far_eagle': ('lone eagle cry high above mountains, distant with natural echo, no music', 2.2, 2, dict(lvl=-2)),
  'far_raven': ('two distant raven croaks over a valley, natural echo, no music', 2.0, 2, dict(lvl=-3)),
  'far_owl': ('lone owl hooting in a night forest, distant, natural echo, no music', 3.0, 3, dict(lvl=-3)),
  'far_wolf': ('single wolf howl very far away across a ravine at night, long natural echo, no music', 4.5, 1, dict(lvl=-5)),
  'far_rocks': ('few small stones fall down a cliff face, distant echo, no music', 2.0, 2, dict(lvl=-4)),
  'gust': ('one single strong gust of wind sweeps by through grass, rises and fades, no music', 3.5, 3, dict(lvl=-1, st=1)),
})

def takes(name, line):
    """More takes than needed, so the best can be kept."""
    words, sec, n, o = line; k = n * 2 + 2 if not o.get("loop") else 3
    return [(name, t) for t in range(k)]
def make(name, take):
    words, sec, n, o = next(c[name] for _, c in P.values() if name in c)
    b = dict(text=words, duration_seconds=max(.5, sec), prompt_influence=.55, model_id='eleven_text_to_sound_v3')
    if o.get('loop'): b['loop'] = True
    return call('/v1/sound-generation?output_format=pcm_48000', b, 'pcm', f'#{take}')
if __name__ == '__main__':
    todo = [x for p in (sys.argv[1:] or P) for n, l in P[p][1].items() for x in takes(n, l)]; print(len(todo), 'takes', flush=True)
    def one(x):
        try: make(*x)
        except Exception as e: print(x, 'FAILED', str(e)[:300], flush=True)
    many(one, todo, 6); print('done', flush=True)

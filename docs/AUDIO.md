# Sound

All sound is generated ahead of time with ElevenLabs, finished in Python and ffmpeg, and played by `src/audio` on Web Audio. Nothing is generated while playing and no key is in the game.

## In the game

```ts
import { Sound } from './audio'
const sound = new Sound()                    // { base: 'audio/' } if the files are elsewhere
addEventListener('pointerdown', () => sound.unlock()); addEventListener('keydown', () => sound.unlock())
await sound.load()                           // first 1.5 MB: movement, blows, interface
sound.setVolumes(prefs.volumes)              // { master, music, sfx, voice, ambient, ui, mute } 0..1
sound.music('menu')                          // 'menu' | 'select' | ''
ui.on('cue', ({ cue }) => sound.ui(cue))     // every interface cue name works
sound.voice('wren')                          // her line on the hero screen; sound.voice('wren', 'win')
await sound.prepare('crest', kinds)          // while the match loads (optional: a match also asks for it itself)
// once a frame, for the match or the view sent by a server:
sound.hear(match, { p: cameraPosition, d: cameraDirection }, dt)
sound.leave()                                // when the match is closed; then music('menu')
```

In menus call `sound.frame(dt)` once a frame. If one frame runs several ticks, call `sound.listen(match)` after each tick and `hear` once: events of a tick are never heard twice.

`hear` needs nothing else. Blows, abilities, footsteps and announcements come from `match.events`; loops (slides, domes, storms, wells, wind, heartbeat) from the state itself; the score from how hard the fighting is.

## The desk

- Six buses (music, effects, the player's own effects, voice, air, interface) into a tilt (+1.5 dB below 140 Hz, -3 dB above 6.5 kHz), a gentle glue compressor (2:1), then a look-ahead limiter that reads the true peak (`public/audio/limiter.js`, ceiling -1.3 dBTP). Without worklets a compressor and a soft clipper stand in.
- Ears sit between camera and player. Distance lowers level, closes a low-pass filter and adds room; sides come from the camera. Things behind are slightly duller, things well below duller still, things overhead ring more in the room.
- At most 34 single sounds and 22 loops. When full, the least important and quietest gives way. Each cue has its own limit, minimum gap and priority (`src/audio/cues.ts`). No sound starts twice within 40 ms: the second only raises the first if it is nearer.
- The room is a made impulse: an open summit for Crest (1.5 s), a hard ravine with slap echoes for Hollow (2.9 s).
- Strangers' effects pass a slow 2.5:1 compressor and lose 5 dB above 5.5 kHz; the player's own are not pressed, lose 2.5 dB above 6.5 kHz and sit 1.5 dB higher. The player's own heavy blows press strangers' effects 3.5 to 5 dB for a tenth of a second or two. The steady drip of a beam is told by its element alone, seven times a second at most.
- The announcer presses music 7 dB, effects 5.5 dB, own effects half of that, and takes 4.5 dB out of the score at 2.2 kHz. Great blows press the music 3 to 6 dB, by distance. A knock-out or a near escape closes the score for a moment.
- One announcer line at a time, by importance; stale lines are dropped. Wells are announced at most every 45 s (18 s when near). Heroes speak now and then, never over each other.

## The score

| | key | tempo | songs |
|---|---|---|---|
| Crest | D | 100, ending 120 | `crest1` `crest2` `crest3` (acts), `crestEnd` |
| Hollow | B minor | 80, ending 100 | `hollow1` `hollow2` `hollow3`, `hollowEnd` |
| Menus | D | 100 | `theme`, `select` |

Act songs hold four calm, four battle and three peak sections of about 38 s; endings hold six surge and two overtime sections. The last of each come from another take of the same song, so a mood has more than one idea. Every section is cut on exact bar lines with a bar of its own tail. The director plays a mood's sections in turn. A rise takes effect on the next bar, a fall at the end of a four-bar phrase, an act change on the next two bars. Heat is judged against the last minute or two, so long brawls still breathe.

The score follows the thirty minutes. A peak lasts one section in acts I and II and two in act III, then rests 130, 85 and 60 s; the Titan and a held Crown may cut that rest short. After 75 s of battle the next lull counts as calm. Every other calm section is followed by 16 to 28 s without music. The last three minutes have their own song. Written cues (`Act`, `Crown`, `Titan`, `Win`, `Lose` for each map) land on the beat while the score steps back; after the last one the results screen gets the theme, its bridge for a win and its dawn for a loss.

## Cues

Files hold 3 to 6 variations of each short sound; `*` marks loops.

- `core`: step/land `_grass _stone _water _metal`, land_hard, jump, airjump, walljump, dodge, mantle, slide_grass*, slide_stone*, wind_rush*, rail*; hit_light/medium/heavy/finish, launch, boom, `{stone ice bolt aether wind water fire steel void}_{s l}`, wall_hit, shatter, bounce, tech, broken, parry, deflect, freeze, dry, ko, ko_sky, ko_abyss, rescue, heal, spawn, geyser, hook, level, relic, tell, rail_on; interface: hover click back hero lock error open count begin ready ultready hitmark heart* offer bell gain loss taken lost contest.
- `wren vane bastion sera kael`: each hero's abilities. `wild`: golems, Titan, cliffs, wells, Crown, shrines (`boon`, `sleeps`), `kindle`, weather (`gale`, `thunder`, `moontide`, `skybolt`). `amb`: air of both maps and far calls.
- `say_herald`: announcer. `say_<hero>`: pick ult ko hurt effort flung rescue thanks spawn win.

A blow plays a body layer by weight, an element layer, and for hard ones a launch and a low boom.

## Files

`public/audio/<pack>.webm` is many WebM (Opus) sounds end to end; `<pack>.mp3` holds the same as MP3 for browsers that cannot decode Opus. The names and types are ones any host serves. `manifest.json` gives each sound's place, and for a loop the exact length of one round. Songs are fetched a section at a time by byte range, so a match streams 300 KB every 40 s. The MP3 fallback plays fewer songs (`alias`) and fewer sections to keep the folder small.

## Making it again

Needs Python with numpy, scipy, librosa, pyloudnorm and matplotlib, ffmpeg, and two variables: `ELEVEN_CURL`, a curl config holding the key header (keep it out of the repository), and `AUDIO_RAW`, a folder for raw takes. Every request is kept there, so only new or changed words cost credits.

```sh
python tools/audio/music.py; python tools/audio/sfx.py; python tools/audio/voices.py   # ask for takes (the words are in these files)
python tools/audio/judge.py                     # tempo, bar, key and loudness of each song take
python tools/audio/master.py [sfx|voices|music] # choose, finish, pack
python tools/audio/audit.py [pack ...]          # every clip: time to its attack, level after coding, telephone, mono, loop seam

# a match of bots through the real engine, from `skip` for `secs`; `dry` keeps only the diary, and is quick enough for whole matches
npm run build
node tools/audio/measure.mjs out '{"map":"crest","hero":"wren","seed":5,"skip":60,"secs":60}' && python tools/audio/measure.py out out.png
node tools/audio/measure.mjs out '{"map":"hollow","hero":"sera","seed":8,"dry":true}' && python tools/audio/story.py out.json
```

Generated output differs each time it is asked for, so a fresh set of raw takes will not be the same sounds.

Targets: effects by class (steps -27, blows -14, heroes -16, interface -22, air -30 LUFS of their loudest moment), announcer -16, heroes -18, calm -22, battle -18.5, peak and ending -17; true peak of every file below -1.5 dB; a busy fight near -16 LUFS and below -1 dBTP.

`?scene=audio` has every sound and mood under a button, a bot fight to listen to, bus meters and a spectrum.

## Measured

Nobody has listened to the result: it was made and judged by measurement only. Bot matches rendered through the real engine, with the true head-up view, gave:

| | loudness | true peak | range | announcer over all else (1 to 4.5 kHz) | own heavy blows over what was there |
|---|---|---|---|---|---|
| Crest, a whole match and its results | -16.5 LUFS | -1.3 dBTP | 4.3 LU | +7.9 dB | +7.6 dB |
| Hollow, a whole match and its results | -16.6 LUFS | -1.3 dBTP | 3.9 LU | +8.4 dB | +9.7 dB |
| Hollow, the last seconds and defeat | -17.2 LUFS | -3.2 dBTP | 9.0 LU | +13.6 dB | |
| Hollow, 40 quiet seconds of act I, MP3 fallback | -17.8 LUFS | -3.6 dBTP | 5.0 LU | +7.8 dB | +7.2 dB |

Own blows begin 5 ms after the tick of contact (nine in ten within 10 ms). In mono a whole match loses 0.8 LU, on a telephone (above 400 Hz) 3.4 LU. From 50 Hz to 10 kHz the balance stays within 6 dB of the reference curve in `measure.py`, full in the treble and a little lean at 100 Hz. At most 53 voices sound at once, half the time under 21. In whole matches calm takes about 30 % of the time, battle 40 %, peaks 20 % and the last three minutes 10 %; no section is heard more than four times in an act, nor again within two minutes.

Still weak: Titan fights are dense, and there own heavy blows rise only about 3 dB above the fight. Overtime was followed only in the diary of a dry run; a draw and a triple knock-out have not come up at all.

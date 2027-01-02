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

- Five buses (music, effects, voice, air, interface) into a gentle glue compressor (2:1), then a look-ahead limiter that reads the true peak (`public/audio/limiter.js`, ceiling -1.3 dBTP). Without worklets a compressor and a soft clipper stand in.
- Ears sit between camera and player. Distance lowers level, closes a low-pass filter and adds room; sides come from the camera. Things behind are slightly duller.
- At most 34 single sounds and 22 loops. When full, the least important and quietest gives way. Each cue has its own limit, minimum gap and priority (`src/audio/cues.ts`).
- The room is a made impulse: an open summit for Crest (1.5 s), a hard ravine with slap echoes for Hollow (2.9 s).
- The announcer presses music 7 dB, effects 5.5 dB, and takes 4.5 dB out of the score at 2.2 kHz. Great blows press the music 3 to 6 dB, by distance. A knock-out or a near escape closes the score for a moment.
- One announcer line at a time, by importance; stale lines are dropped. Heroes speak now and then, never over each other.

## The score

| | key | tempo | songs |
|---|---|---|---|
| Crest | D | 100, ending 120 | `crest1` `crest2` `crest3` (acts), `crestEnd` |
| Hollow | B minor | 80, ending 100 | `hollow1` `hollow2` `hollow3`, `hollowEnd` |
| Menus | D | 100 | `theme`, `select` |

Act songs hold three calm, three battle and two peak sections of about 39 s; endings hold three surge and two overtime sections. Every section is cut on exact bar lines with a bar of its own tail. The director plays a mood's sections in turn. A rise takes effect on the next bar, a fall at the end of a four-bar phrase, an act change on the next two bars. The peak is rationed to about a minute at a time, and heat is judged against the last minute or two, so long brawls still breathe. Written cues (`Act`, `Crown`, `Titan`, `Win`, `Lose` for each map) land on the beat while the score steps back.

## Cues

Files hold 3 to 6 variations of each short sound; `*` marks loops.

- `core`: step/land `_grass _stone _water _metal`, land_hard, jump, airjump, walljump, dodge, mantle, slide_grass*, slide_stone*, wind_rush*, rail*; hit_light/medium/heavy/finish, launch, boom, `{stone ice bolt aether wind water fire steel void}_{s l}`, wall_hit, shatter, bounce, tech, broken, parry, deflect, freeze, dry, ko, ko_sky, ko_abyss, rescue, heal, spawn, geyser, hook, level, relic, tell; interface: hover click back confirm hero lock error open close count begin ready ultready hitmark heart* offer bell gain loss taken lost contest.
- `wren vane bastion sera kael`: each hero's abilities. `wild`: golems, Titan, cliffs, wells, Crown. `amb`: air of both maps and far calls.
- `say_herald`: announcer. `say_<hero>`: pick ult ko hurt effort flung rescue thanks spawn win.

A blow plays a body layer by weight, an element layer, and for hard ones a launch and a low boom.

## Files

`public/audio/<pack>.ogg.bin` is many Ogg Opus sounds end to end; `.mp3.bin` holds the same as MP3 for browsers that cannot decode Ogg. `manifest.json` gives each sound's place. Songs are fetched a section at a time by byte range, so a match streams 300 KB every 40 s. The MP3 fallback plays fewer songs (`alias`) to keep the folder small.

## Making it again

Needs Python with numpy, scipy, librosa, pyloudnorm and matplotlib, ffmpeg, and two variables: `ELEVEN_CURL`, a curl config holding the key header (keep it out of the repository), and `AUDIO_RAW`, a folder for raw takes. Every request is kept there, so only new or changed words cost credits.

```sh
python tools/audio/music.py; python tools/audio/sfx.py; python tools/audio/voices.py   # ask for takes (the words are in these files)
python tools/audio/judge.py                     # tempo, bar, key and loudness of each song take
python tools/audio/master.py [sfx|voices|music] # choose, finish, pack
npm run build && node tools/audio/measure.mjs out.f32 '{"map":"crest","hero":"wren","seed":5,"skip":60,"secs":60}' && python tools/audio/measure.py out.f32 out.png
```

Generated output differs each time it is asked for, so a fresh set of raw takes will not be the same sounds.

Targets: effects by class (steps -27, blows -14, heroes -16, interface -22, air -30 LUFS of their loudest moment), announcer -16, heroes -18, calm -22, battle -18.5, peak and ending -17; true peak of every file below -1.5 dB; a busy fight near -16 LUFS and below -1 dBTP.

`?scene=audio` has every sound and mood under a button, a bot fight to listen to, bus meters and a spectrum.

## Measured

Nobody has listened to the result: it was made and judged by measurement only. Bot fights rendered through the real engine gave:

| | loudness | true peak | speech over all else (1 to 4.5 kHz) |
|---|---|---|---|
| Crest, act I brawl | -15.6 LUFS | -1.6 dBTP | +6.8 dB |
| Crest, act III into the last three minutes | -15.9 LUFS | -2.2 dBTP | +3.8 dB |
| Hollow, act I, MP3 fallback | -16.5 LUFS | -2.5 dBTP | +7.4 dB |
| Hollow, the last ten seconds and defeat | -18.8 LUFS | -2.9 dBTP | +10.4 dB |

No sample reaches full scale and no join in the score jumps more steeply than its own drums.

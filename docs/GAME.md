# The game (src/game)

`index.html` with no `?scene=` runs `game.scene.ts`, which makes one `Game`.

| File | What it does |
| --- | --- |
| `game.ts` | The flow: title, select, loading, fight, pause, podium, results. Carries settings to where they work. |
| `fight.ts` | One match: fixed 60 Hz sim with interpolation, aim, camera, death view, head-up view, effects, sound. |
| `eye.ts` | What the camera attends to: shoulder, slides, launches, falls, a friend while you wait, the last look; and where you will land. |
| `mark.ts` | The ring of light at that landing place. |
| `feel.ts` | What a blow does to camera, lens, clock and hands. |
| `cast.ts` | Figures, lent and given back; death and arrival. |
| `live.ts` | The living pictures behind title, select and results. `SHOTS` holds where they stand on each map. |
| `lessons.ts` | The Proving Ground's eleven lessons. |
| `podium.ts` `world.ts` `fx.ts` `tier.ts` `boot.ts` | The winners; one place at a time; the door to the effects; quality guessed and watched; first paint and plain error screen. |

Order in a frame: `view.step` (and after every tick `fx.hear`, `cast.hear`, `sound`), `feel.frame`, camera, figures, map, effects, sound, HUD, picture.

## Words in the address

`map=crest|hollow|range`, `hero=`, `size=2|3`, `tier=`, `seed=`, `skip=seconds` (plays on unseen), `auto=1` (a bot plays you), `cam=x,y,z,tx,ty,tz`, `q=low|medium|high|ultra`, `gl=1` (WebGL2), `shot=select` (menu picture), `live` (real time under a test driver).

## Speed

- **What is asked of the card**: `node tools/count.mjs "map=crest&size=3&q=high&seed=5" 960x540 900 7 13` walks through a bot match without drawing it and prints triangles and draws (median, 95 in 100, most) with who asked for them; `MAPS=1` splits the shadow maps, `PARTS=1` times the parts, `CPU=100` gives true processor time a frame, the same freed of what a crowded machine adds (a fixed piece of work is timed beside every frame), and the heaviest functions. It also lists what was uploaded and every shader written in the middle of play (there should be none).
- **`render/lean.ts`**: how sparing to be now. Bodies, plants, stones, grass and shadow maps read it every frame, so a lower level helps in the middle of a match; the rest of the level (fewer plants, no mirror) comes with the next place loaded.
- **`render/pace.ts`** finds the size of the 3D picture. It judges half a second at a time by the middle half of its frames, jumps straight to the size that should fit, gives the pixels back if smaller did not help, and doubles its wait after every failed try for more. `tier.ts` guesses the level from the card's name and steps down when `pace.stuck` says size alone is not enough; if a level less does not help either (a 30 Hz screen), the level is given back.
- **Figures** (`heroes/thrift.ts`): one line round all parts, one dark body for the shadow maps (made of the far shape), soft parts joined from about 22 m. A new part needs nothing; give it `noInk` to leave it unlined.
- **Shaders**: `Engine.warm` shows every hidden thing for one picture of one triangle each, shadow maps too, before the curtain rises. Add to the scene before it runs whatever may appear later, or pass it as `off`.
- **Fewer questions** (`render/quick.ts`): three asks everything drawn for all its numbers again in every picture. Ours passes over what has not moved and whose numbers are the same as last time; only the first of each kind is asked. An array of numbers that all things share needs `.setGroup(renderGroup)`, else its material is asked in full each time. Matrices of the scene are worked out once a picture, not once for each shadow map.
- **Fewer draws**: plants and rocks of one kind are gathered over the whole land and planted once by `Nature.begin()`, which a place calls before it is warmed; what falls gets its own (`sprig`, `alone`). All rocks of one look are one draw (`nature/pile.ts`) which picks each rock's shape by writing indices. Below `high`, still masonry is joined by `gather` and kinds are fewer (`FEWER`, `lean.join`). A see-through material with two sides is drawn twice unless it says `forceSinglePass`.
- **Another level in the middle of a match** builds nothing: `Engine` makes the passes of all levels once and a level only leaves some out. Keep it so; a shader made in play stops the picture.
- **Buffers**: never mark one `DynamicDrawUsage`; three then sends it anew for every picture, changed or not (that was 1 to 2 MB a frame). Set `needsUpdate` and a range instead.
- **Stand-ins**: copies may bring lighter shapes for the sun's maps and the mirror (`also` in `nature/kit.ts`, layers STAND, CLOSE, MIDDLE, WIDE); figures show the mirror their lightest level (`mirrored` in `render/lean.ts`).
- **Interface**: never ask for layout (`offsetWidth`, `getBoundingClientRect`) in a frame; `kick` in `ui/dom.ts` restarts animations without it.

## Driving it

`npm run build && node tools/drive.mjs "map=crest&auto=1&seed=5" 960x540 run:600 shot:a.png step:2 shot:b.png "js:game.engine.stats"`

`run:n` plays n frames unseen, `step:n` draws them; also `click:css`, `key:`, `move:x,y`, `wait:ms`, `until:js`. `down:KeyW,Mouse0` and `up:` hold real keys, `film:file.png,12,2,4` puts 12 pictures 2 frames apart on one sheet, `tap:css` or `tap:x,y` touches (with `TOUCH=1`), `size:WxH` changes the window, `snap:file.png` takes the menus alone and is quick, `-` takes more orders from standard input so one loaded page can be played for long. `GL=1`, `TOUCH=1`, `FRAME=1` (sandboxed iframe), `SUB=/deep/path`.

## Rules of the hand

- The view obeys mouse, stick and thumb at once. Only when a blow or a great height has taken the body away does the eye hold sky-line and landing place together (`loft`); the first touch takes over from just there.
- Near misses bend the blow, never the view (`aimPad`, `soft`). Sticks and thumbs get a wider `soft`, and `Steady` slows and carries them.
- **The hero is never lost** (`ActionCamera.update`): the way is felt from the body to the eye, as wide as the lens, so what would hide the hero brings the eye forward. As it comes nearer than about three metres it also draws in to the heart of the body; against a wall it goes over the other shoulder; it never comes nearer than `NEAREST` and rather stands inside the stone, which is not seen from within. Last of all the view itself is turned until the heart lies in the middle six tenths of the picture. `tests/eye.test.ts` plays long stretches with all five heroes on both maps and measures it.
- Whatever grows or stands across the way from lens to hero melts (`air.hero`, `clearWay`, `clearView` and `melting` in `src/world/nature/plants.ts`): leaves, trunks, posts, poles, banners, crystals. Slender things are passed by, anything wider than about a metre brings the eye forward.
- **Arrival** (`Eye.arrive`): the hero's face first, then round to the place behind the shoulder in four seconds. Eight sides, four distances and three heights are tried against stone, trunks, boughs (`standingFirs`) and comrades; the clearest wins.
- Colour fringes, drawn lines and the bright pop belong to great blows alone. Hurt takes green and blue away at the rim instead of laying red over them.
- A fall of your own is watched from about 17 m (`ActionCamera.watch`), on the side with the clearest line. A great art moves the eye back (`grand`), and glass shells and blades between lens and hero thin to a veil (`veil` in `src/fx/pool.ts`).

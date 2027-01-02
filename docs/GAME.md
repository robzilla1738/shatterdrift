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

## Driving it

`npm run build && node tools/drive.mjs "map=crest&auto=1&seed=5" 960x540 run:600 shot:a.png step:2 shot:b.png "js:game.engine.stats"`

`run:n` plays n frames unseen, `step:n` draws them; also `click:css`, `key:`, `move:x,y`, `wait:ms`, `until:js`. `down:KeyW,Mouse0` and `up:` hold real keys, `film:file.png,12,2,4` puts 12 pictures 2 frames apart on one sheet, `-` takes more orders from standard input so one loaded page can be played for long. `GL=1`, `TOUCH=1`, `FRAME=1` (sandboxed iframe), `SUB=/deep/path`.

## Rules of the hand

- The view obeys mouse, stick and thumb at once. Only when a blow or a great height has taken the body away does the eye hold sky-line and landing place together (`loft`); the first touch takes over from just there.
- Near misses bend the blow, never the view (`aimPad`, `soft`). Sticks and thumbs get a wider `soft`, and `Steady` slows and carries them.
- Whatever grows across the way from lens to hero melts (`air.hero`, `clearWay` in `src/world/nature/plants.ts`). Posts and trunks are passed by, walls bring the eye forward.
- Colour fringes, drawn lines and the bright pop belong to great blows alone. Hurt takes green and blue away at the rim instead of laying red over them.
- A fall of your own is watched from about 17 m (`ActionCamera.watch`), on the side with the clearest line. A great art moves the eye back (`grand`), and glass shells and blades between lens and hero thin to a veil (`veil` in `src/fx/pool.ts`).

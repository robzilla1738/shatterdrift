# The game (src/game)

`index.html` with no `?scene=` runs `game.scene.ts`, which makes one `Game`.

| File | What it does |
| --- | --- |
| `game.ts` | The flow: title, select, loading, fight, pause, podium, results. Carries settings to where they work. |
| `fight.ts` | One match: fixed 60 Hz sim with interpolation, aim, camera, death view, head-up view, effects, sound. |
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

`run:n` plays n frames unseen, `step:n` draws them; also `click:css`, `key:`, `move:x,y`, `wait:ms`, `until:js`. `GL=1`, `TOUCH=1`, `FRAME=1` (sandboxed iframe), `SUB=/deep/path`.

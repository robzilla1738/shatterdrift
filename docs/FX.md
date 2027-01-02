# Effects (src/fx)

```ts
const fx = new Fx(engine, scene); await fx.load()          // before engine.warm: lights and shaders must be there from the start
view.step(dt, before, (m) => { fx.hear(m, actors, TICK) })  // after every tick, while its events are fresh
fx.frame(m, view, dt, camera, actors)                       // once a picture, after the actors have moved
fx.clear()                                                  // a new match or a cut
fx.teams(ours, theirs)                                      // other palettes for friend and foe
fx.sky = 'rain' | 'gust' | 'ash' | 'moon' | '' | null       // null: follows m.weather
```

`actors[i]` is anything with `hand.left/right`, `chest`, `head`, `model` (src/heroes/actor.ts); a missing one is guessed from the body.

| File | What it holds |
| --- | --- |
| `pool.ts` | the clock, the palette (`HUE`: heart, body, drawn edge, glow), `Batch`: many copies in one buffer, written at birth |
| `bits.ts` `atlas.ts` | flat marks: stars, sparks, flames, drops, dust |
| `ribbons.ts` `looks.ts` | strips and trails of lightning, water, fire, wind, dust, chain, ice; forked lightning |
| `forms.ts` | `Blades` (sickles and rings), `Shells` (whirlwinds, domes, columns), `Floors` (marks that follow the ground, or a wall with `face`) |
| `chips.ts` | solid stone and ice that fly, bounce once and lie; petals, leaves, grass |
| `made.ts` | boulder, pillar, crystal wall, Titan's Hand, harpoon, pylon; `Ghosts` |
| `lamps.ts` | a fixed number of real lights lent to whatever shines most |
| `kit.ts` | the blows all of these make together: `impact`, `quake`, `turf`, `splash`, `whirl` |
| `hear.ts` `index.ts` | what each event, and each thing still going on, looks like |

Rules: blue is ours and red is theirs, for every ring on the ground. Glare steps back as the air fills (`crowd`), and fewer pieces are thrown. One frame of ink, only on the heaviest blows.

Look: `?scene=fx&what=rail&live`; all names are in `SHOWS` in `fx.scene.ts`. `what=brawl` is six at arm's length. Many at once: `GL=1 node tools/fx/sheet.mjs out.png rail:13,22 brawl:60`.

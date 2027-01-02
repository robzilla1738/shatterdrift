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
| `ribbons.ts` `looks.ts` | strips and trails of lightning, water, fire, wind, dust, chain, ice; forked lightning; `arc` is one bold bolt held between two moving places (Wren's Aether Arc, drawn each frame by `Fx.aether`) |
| `forms.ts` | `Blades` (sickles and rings), `Shells` (whirlwinds, domes, columns), `Floors` (marks that follow the ground, or a wall with `face`) |
| `chips.ts` | solid stone and ice that fly, bounce once and lie; petals, leaves, grass |
| `made.ts` | boulder, pillar, crystal wall, Titan's Hand (`public/nature/titan_hand.glb`, carved and boned by tools/world/titan_hand.py, which prints the joints kept in `JOINTS`), harpoon, pylon; `Ghosts` |
| `lamps.ts` | a fixed number of real lights lent to whatever shines most. They carry `userData.spell`: on people they lie only on what they almost touch and draw the nearest edges, never dye a body (`CelLighting.direct` in render/cel.ts; `broad` widens it for great stones) |
| `kit.ts` | the blows all of these make together: `impact`, `quake`, `turf`, `splash`, `whirl` |
| `hear.ts` `index.ts` | what each event, and each thing still going on, looks like |

Rules: blue is ours and red is theirs, for every ring on the ground. Glare steps back as the air fills (`crowd`), and fewer pieces are thrown. One frame of ink, only on the heaviest blows.

An effect shows the fight, it never buries it. What keeps that so:
- `veil` in `pool.ts`: whatever hangs between the lens and the hero it follows (`air.hero`), or whom he fights (`air.foe`, chosen by `Fight.rival`), thins out, and so does whatever comes near the lens.
- Lamps have a ceiling, for one and for all together.
- The glow bends as it adds up, and where it is broad the bright parts step back to their own colour (`render/engine.ts`): only a small heart burns white.
- Ends are soft: trails start and stop as a point, turned shells fade toward their outline, smoke is a wash without a drawn edge.
- A struck body flashes for two ticks, at most 0.4, in the colour of what struck it (`STRUCK` in `heroes/actor.ts`), and flinches.
- Whoever dies in the air is seen to fall on; his column of light is faint for himself.

Measured by `npm run build && GL=1 node tools/glare.mjs "map=hollow&q=high" 480x270 out/h_ "heap|sera-r"`: it plays every ult, skill, slam and storm, and heaps of them, and prints the share of near-white picture (at most 15%) and how much of hero and foe can still be made out, with a sheet of pictures for each.

Look: `?scene=fx&what=rail&live`; all names are in `SHOWS` in `fx.scene.ts`. `what=brawl` is six at arm's length. Many at once: `GL=1 node tools/fx/sheet.mjs out.png rail:13,22 brawl:60`.

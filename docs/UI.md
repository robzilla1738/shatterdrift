# Reading the fight (src/ui)

One thing at a time, and each kind of news has one place.

| Place | What may stand there | Code |
| --- | --- | --- |
| Top middle | Score, clock; under it one strip: act, places and owners, what comes next. Beside each score, why it just moved | `hud.ts` `board`, `why` |
| Under the strip | **One** announcement. `Herald` queues by rank: 4 turns of the match, 3 your own knock-outs, 2 goals, 1 the rest | `herald.ts` |
| Right, under the map | What others did, and anything that matters only a little (`aside`) | `hud.ts` `line` |
| Right of the crosshair | Chain count and small deeds (parry, save) | `nice` |
| Beside the foe | One number per foe. Blows within 0.85 s run together; it stands on the side away from the crosshair and drifts outward | `dmg`, `fly` |
| Rim of the view | Signs of goals. They push each other apart and keep off the fixed parts | `spread.ts`, `points` |
| Left, under the squad | The first match's guide | `guide.ts` |
| Foot of the screen | A warning at the moment it helps, never more than three times | `tip` |

- Something new to say? Ask first whether it can be a line at the side. Use `note` only for what a player should act on now.
- **Guide**: `COACH` in `words.ts` holds the words, `FIRST` and `MOMENTS` in `guide.ts` when they are asked and what counts as done. What is learned is kept at once in `shatterdrift.known`; bots and the Proving Ground never see it; Settings, Guidance, off and on starts again.
- **Finding people**: `Cast.frame` gives every figure a `mark` 0..1 by distance. `cel.ts` turns it into a coloured edge, a firmer ink line and a little light; `veilOf` is a hatch drawn only where something hides the body (`GreaterDepth`). Friends show through anything, foes only where the eye could reach them: through leaves, never through a hill.
- **Colour is never alone**: friends carry an arrowhead, foes a diamond; their score bars are hatched. All four palettes were measured for red-green and blue-yellow blindness.
- **Less motion** (`calm`, on by itself when the system asks): no pulses or slides, a quarter of the camera shake, no flashes.
- Sizes are in rem, one rem being a tenth of a 1080-high layout. `.small` is a phone: 48 px is the least a thumb gets.

Look at it alone: `node tools/shot.mjs out.png "scene=ui&screen=hud" 1280x720 58` (also `&dev=touch`, `&say=act`, `&screen=results|controls|pause|relic|dead`).

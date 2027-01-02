# How a map is made
`src/world/maps.ts` lists them. Each has `data()` (rules only, no renderer, runs in tests) and `view(engine, scene, quality)` (what is seen; it brings its own sky).

**Titan's Crest**: `crest_plan.ts` is the whole lie of the land in numbers. Half is written down, the other half is the same turned half a circle, so it stays fair. The view (`crest.ts`) and the solids read the same lists, so what you see is what you stand on. Look at it with `?scene=crest&view=gate` (`hill meadow top well east pit west wood titan rim camp anvil shrine back edge map`), `&men` puts Wren there, `&act=300` sets the clock, `&solid` shows the solids, `&live` lets it run.

- **Solids** (`land.ts`): `Solid` heaps up triangles: `wall` along a lip, `drum`, `stone` (low shapes of the kit's rocks, `hulls.ts`), `tube` for bones, `block`. `walkNet` lays waypoints by walking the real ground. `darn` in `crest_plan.ts` closes every seam the coarse pieces leave.
- **Stonework** (`masonry.ts`): `hewn` blocks with worn corners and room for carved signs, `ruin` for walls in courses, `join` to make one mesh.
- **Places** (`dressing.ts`): `dressing(data, landHeight, { glow, moss })` makes kerbs, light rings that fill with the holder's colour, beams, floating signs, camp crystals, wind spirals, rails and team banners for any `MapData`; `update(t, dt, match)` only reads the match.
- **Falling cliffs**: `BREAKS` says where and when (seconds left on the clock). The crack opens 26 s before, the shaking starts 9 s before; the piece then tips and falls for 7 s and its grass goes with it. `war` drops the solid at the same moment.
- `tests/crest.test.ts` checks fairness, seams, waypoints, falling pieces, and that six bots never stick.
- **Night light**: `PRESETS.hollow` in `src/render/sky.ts` (the moon's light comes from higher than its disc, so walls do not drown the floor), the land's colours in `night()` in `hollow.ts`, the star's lamp in `makeStar`. Small lights cost nothing: `paintPools` in `nature/kit.ts` paints every glowing flower and mushroom into one picture from above, and ground, blades, plants and stones read it (`poolLight`).
- **Walls** (`wallSheet`): buttresses, then columns, beds and whole slabs by turns; `low` keeps the foot behind what bodies meet; `brows` are edges for ivy; `CARVINGS` in `hollow.ts` lets a picture from `public/world/reliefs.webp` (made by `tools/world/reliefs.py`) into the rock. Moon west, tree east, hands at the shrines, titans south: they are there to steer by.
- **Falls** (`makeFalls`) are one draw. Water throws back the star, the moon and the four brightest lights of magic (`air.lampAt`) at every quality.
- `?scene=hollow` has `stand(x, z, yaw, pitch)`: the eye of someone playing there.

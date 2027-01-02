# The landscape kit (`src/world/nature`)
Grass, flowers, firs, stone, water and air for both places. Everything is instanced, culled in chunks, lit by the scene's own lights and moved by the shared wind of `src/render/air.ts`. Look at it with `?scene=meadow`, `?scene=stream`, `?scene=kit&show=rock|fir|flower|green|bone|cliff` (`&cam=x,y,z,tx,ty,tz`, `&q=low…ultra`, `&live`).

```ts
import { makeNature, brook, press, blast, pal, fbm2, sstep, pathDist, Spot } from './nature'
const n = await makeNature('high')          // fetches public/nature once (about 2.2 MB)
n.terrain({ area, height, paint, hole })    // FIRST: everything else stands on n.land
n.grass()
n.scatter('lupin', (x, z) => mask01, 0.5)   // kind, where (0..1), how many per square metre, area?, options?
scene.add(n.root)
// every frame, after the camera moved:
n.update(camera, seconds, dt)
```
Units are metres. Masks are `(x, z) => 0..1`. `Area` is `{ x, z, w, d }` (corner and size).

| call | gives |
|---|---|
| `terrain({ area, height, step = 0.5, paint?, hole?, steep = 0.72 })` | A `Terrain`. `paint(x, z, p)` fills `p.grass, p.dirt, p.moss, p.wet, p.pebble` (0..1, they arrive as 1,0,0,0,0). Rock shows by itself where it is steep. `hole` = no ground there (use it past a cliff's lip). Also `height(x,z)`, `slope`, `grassAt`, `solid(k)`. Later calls make extra ground (far hills: `step: 2`) |
| `grass({ height = 0.52, density = 1, far? })` | The sward over the land: up to six draws (rings, each only as dense and finely cut as its nearest blade needs), no popping, bends under bodies |
| `scatter(kind, mask, density, area?, { size:[lo,hi], gap, seed, bare })` | `daisy buttercup lupin heather glowflower mushroom bell herb seed tuft fern shrub ivy fir`. Only on grassy ground unless `bare` |
| `plant(kind, spots)` | The same at chosen `new Spot(x, y, z, size, yaw)`. Ivy hangs down from its spot; yaw points away from the wall |
| `rock(name, x, z, size, yaw, sink, look)` / `rocks(name, spots, look)` | Names: `outcrop0-2` (4 m stepped slabs), `boulder0-3`, `scan0-3`, `tooth0-2` (2 m), `shard0-1` (3 m tall), `slab0-2` (flat stepping stones), `stone0-2` (pebbles; scale 0.1-0.3), `crag0-1` (6 m), `col0-4` (cliff blocks). `look`: `{ moss: 0..1, wet: 0..1, solid, map?: 'hewn', scale? }`; `hewn` is rock broken in flat planes with cracks, and shines pale where it is wet |
| `keepOut(x, z, r)` | No plants here. Stones and bones do it by themselves, so **place stones before you scatter plants**. Mossy stones grow their own tufts |
| `cliff(path, { depth, size, top, shelves, moss, wet, loop, dress })` | A rock face along a lip. **The drop is on your right hand as you walk the path.** Stepped ledges, turf on top, ivy. Returns `{ root, blocks, ledge, hang }` |
| `bone(points, { r0, r1, block, glyphs: [{ at, len, wide, face }], moss, broken })` | A colossal carved titan rib, horn or finger along a curve |
| `boneMaterial(moss, glow?)`, `n.stone({ moss, wet, copies, map })` | The same stone for your own meshes (wants `color` = ambient, edge, crack; pass `masks: false` if it has none). `boneMaterial` also wants `gl` and `gt`; fill them with zeros for no signs |
| `brook(path, { width, depth, level(t) })` | Helper for a stream: call `b.carve(x, z, h)` in `height`, `b.paint(x, z, p)` in `paint` |
| `water({ area, level, where, flow, step, mirrorY })` | The water. With a brook: `level: b.level, where: b.where`. True mirror on `high` and `ultra` |
| `mist(mask, density, area, { size, strength })`, `motes('petal'\|'leaf'\|'pollen'\|'firefly', count)`, `birds(count, centre, radius)` | Air |
| `crystal(x, z, size, yaw)` | The green boulder |
| `solid()` | `{ ground, surf }` exactly as `MapData` wants: terrain, rocks, cliffs, bones, tree trunks, crystal. `addSolid(geometry, matrix, surf)` adds your own |
| `tris()` | Triangles shown now, without shadows |

- **Order**: terrain, stones, cliffs and bones, then grass and plants, then water and air.
- **Cost** of the whole `meadow` scene, shadows included, standing still: `high` 2.1 M triangles and 163 draws, `medium` 1.4 M, `low` 0.77 M; `stream` on `high` 1.4 M. When every shadow map is redrawn (first frame, fast turns) up to twice that. Counted, not timed on real hardware. Keep cliffs to what can be seen; `dress: 0` for far ones.
- **Bending**: `setActor` bodies press the grass and leave a trail, at any height: give radius 0 while someone is in the air. `blast(x, z, radius, force)` sends a ring of wind out (landings, heavy blows); `press(x, z, r, f, dx, dz)` once.
- **Melting**: `melting(material, keep, also?)` (`src/render/melt.ts`) turns `keep` 0..1 into so many of each pixel's four samples (alpha to coverage) with a faint fine grain between the steps, in both renderers and at every quality, for the picture is always drawn with four samples. It stays a solid: nothing to sort, layers do not add up. Set it last, it owns `maskNode` and `opacityNode`. `keep` is `clearWay(near, far, wide)` for bark, posts and cloth, `clearView(from, to)` for leaves.
- **Mood**: `pal` holds the land's colours as uniforms (`pal.leaf`, `pal.tip`, `pal.rockHi` …), `pal.wet` rains on everything, `pal.glow` lights night flowers and the crystal (1 in the hollow).
- Small things sit on layer 7, so mirrors leave them out; `update` turns it on for your camera. Any other camera that should see grass needs `camera.layers.enable(7)`.
- Cliff that breaks away in act 3: build it as its own `cliff()` and hide or move its `root`. Its ground: a second `Terrain` whose `cell(x, z)` says yes where the first one's says no; the two meet without a gap.
- Many cliffs at once: lay them out with `cliffSpots(path, opts, top)` (pure numbers, also for the rules) and draw them all with `n.face([...])`. Where the island is seen from outside, `brink()` (`src/world/brink.ts`) draws one broken skin of rock under the lip and `lip` leaves only the top blocks standing, so no row of boxes hangs in the air. Nobody touches the skin.
- Firs: four greens (`firTone`), light through the needles (`THROUGH`), sky light in the shade (`pal.firFill`). After changing bough shape or tone, build, then run `tools/nature/bake.sh`, or the far pictures will no longer match the near trees.
- Crest sky: painted by `tools/sky/clouds.c` through `tools/sky/make.mjs`. The evening is laid over the softer `dusk` version of it in `src/render/sky.ts`, so changes to the day do not touch it.
- Copied things keep their near, middle and far shapes on layers 5, 4 and 6, so each of the sun's shadow maps draws only what it can show. `update` turns these on for your camera too. `rocks(..., { full: true })` always shows the finest shape.
- One new rock: `rocks.py ... out.glb name`, then `join.py`, `npx gltf-transform meshopt`, `hulls.py`.

**Making the art**: `tools/nature/hewn.py` (broken rock, drawn from numbers), `tools/nature/textures.py` (surface maps from CC0 photographs, repainted), `leaves.mjs` (leaf sheet), `glyphs.mjs`, `rocks.py` (stone kit, then `npx gltf-transform meshopt`), `bake.sh` (far firs; rerun after changing `firs.ts`).

## Moonhollow
- `src/world/hollow_land.ts` is the place in numbers, free of the renderer: the gulf (`firm`, `ground`), the walls (`room`), turf height (`turfY`), stream, stones, roots, rails, goals, and `hollowData()` with about 21,000 triangles to stand on. The view reads the same functions, so what is seen and what is met agree. Everything that matters in play mirrors in x; only the crystal and its counterweight differ.
- `PIECES` are the cliffs that fall in Act III: each has its own ground, turf and rock, and follows `rules.acts.gone`.
- `src/world/hollow.ts` dresses it; `hollow_parts.ts` has the star, the crystal's glass and crust, twisted roots, falls, and `wallSheet`, a whole broken cliff in one skin (far cheaper than blocks for tall walls).
- `tools/world/hands.py` and `tools/world/crystal.py` sculpt the hands and the crystal; pack them with `npx gltf-transform meshopt raw.glb public/world/x.glb --level high`.
- Look at it with `?scene=hollow&cam=x,y,z,tx,ty,tz&q=high`; `&fall` shows the loose cliffs going.

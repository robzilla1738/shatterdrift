# Carved stone: props and creatures

Everything here is made by `tools/blender/hewn.py`: slabs that know their own planes, carved bands with gold laid in, moss, turf, firs, crystals.

## Props
`public/props/props.glb` (one picture for all) with `props_n.webp` (fine relief), made by `tools/blender/props.py`.
```
OUT=<folder> <python with bpy> tools/blender/props.py x        # or only some: props.py anvil crown
cp <OUT>/props_n.webp public/props/; node tools/heroes/pack.mjs <OUT>/props_raw.glb public/props/props.glb .8 .35 .1; node tools/heroes/slim.mjs public/props/props.glb public/props/props.glb .4 .12
```
```ts
const P = await Props.load()                         // src/world/props.ts
const o = P.make('shrine'); scene.add(o)             // THREE.LOD; { drawn: true } for the inked look of people
P.light(o, colour, strength)                         // whatever glows in it
scene.add(...P.many('wellstone_a', matrices))        // instanced, one draw a material
P.solid('anvil')                                     // low mesh for the map's ground
```
Names: `relic crystal anvil wellstone_a|b|c wellhead crown shrine boon_stone|wind|storm|tide campstone`; heights and radii in `SIZE`. They stand on y = 0 and face +Z; `relic`, `crown` and the boons are centred on their hearts, to hang in the air (a boon goes 1.75 m up, 0.1 m behind the middle of a shrine). Look at them: `?scene=props`, `&name=anvil,crown&turn=30&sky=hollow`.

# The creatures

`public/heroes/golem.glb` (3.1 m) and `titan.glb` (8.4 m, crown above that), each with a relief picture `_n.webp` and its own clips. All of it is made here; nothing is borrowed.

**Use.** `figure(kind, team)` from `src/heroes/beast.ts` gives the right class for any kind: `Actor` for people, `Beast` for these two. `Beast` has the same surface (`load update on watch setLevel look hand chest head pose dispose`) plus:

- `build`: `small | plain | brute | elder` for golems. Left empty, the id picks one and a name beginning with E is the elder. Only slabs are scaled, the rules' body is the same.
- `rubble`: seconds from death until the heap may dissolve (`cast.ts` waits for it).
- `shed`, `spill(o, a, b)`: how much dust runs off it now, and a place on a ledge for it. `src/fx/index.ts` draws the falls.
- The light within is violet while wild and goes over to `look.team` when `f.team < 2` and `look.teamAmt > 0`.

**Clips** (30 a second): `idle walk run slam sweep roar beam hit stagger crumble wake`, and for the Titan `command` (stance of a commanded one) and `kneel` (played when it rises for a squad). Blows are stretched over the rules' ticks by `HIT` in `beast.ts`: change a wind-up in `src/sim/moves.ts` and the fist still lands on the tick, but keep the clip's own strike second in step with `HIT`. A slam's arm parts along its joints to reach the place the rules settled (`f.from`).

**Making.** `tools/blender/golem.py`, `titan.py` (slabs, from `hewn.py`), `blocks_motion.py` (poses by handles, limbs that stretch, gaits, the heap). Every slab is a bone with no turn at rest. Then `node tools/heroes/pack.mjs raw.glb public/heroes/golem.glb .7 .3 .1`. `REST=1` skips the clips, `SIZE=1024` is quicker. Material `tree` is `leaf` that is never thinned from afar.

**Faces.** `mask.py`: one carved landscape `relief(x, y)` (lintel brow, sunk slits with the light behind them, wedge nose, shut lips, tracks under the eyes, a ringed third eye, a crack) cut into a face and a jaw for both; `to` carries it to the Titan's size. Waking, the eyes stay dark until the head is up (`lit` in beast.ts); dying, they gutter. The Titan's fall is 2.5 s of acting (a hand to the sky, a knee, a last look, a bow) before the heap.

**Look.** `?scene=beast&kind=titan&men=1`, `&pose=wake&t=1.4`, `&act=slam&actT=54`, `&v=4.4`, a strip over time with `&n=7&span=1&yaw=65&turn=0&fov=16`, `&build=small,plain,brute,elder&n=4`, `&team=0`. With effects: `?scene=fx&what=wake|titan|golem&at=tick`.

Triangles (near / mid / far): golem 34k / 14k / 5k, titan 49k / 24k / 9k (`slim.mjs`, titan with .42 .15).

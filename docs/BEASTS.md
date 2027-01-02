# Carved stone: props and creatures

Everything here is made by `tools/blender/hewn.py`: slabs that know their own planes, carved bands with gold laid in, moss, turf, firs, crystals.

## Props
`public/props/props.glb` (one picture for all) with `props_n.webp` (fine relief), made by `tools/blender/props.py`.
```
OUT=<folder> <python with bpy> tools/blender/props.py x        # or only some: props.py anvil crown
cp <OUT>/props_n.webp public/props/; node tools/heroes/pack.mjs <OUT>/props_raw.glb public/props/props.glb .8 .35 .1
```
```ts
const P = await Props.load()                         // src/world/props.ts
const o = P.make('shrine'); scene.add(o)             // THREE.LOD; { drawn: true } for the inked look of people
P.light(o, colour, strength)                         // whatever glows in it
scene.add(...P.many('wellstone_a', matrices))        // instanced, one draw a material
P.solid('anvil')                                     // low mesh for the map's ground
```
Names: `relic crystal anvil wellstone_a|b|c wellhead crown shrine boon_stone|wind|storm|tide campstone`; heights and radii in `SIZE`. They stand on y = 0 and face +Z; `relic`, `crown` and the boons are centred on their hearts, to hang in the air (a boon goes 1.75 m up, 0.1 m behind the middle of a shrine). Look at them: `?scene=props`, `&name=anvil,crown&turn=30&sky=hollow`.

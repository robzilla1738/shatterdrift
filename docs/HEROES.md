# Making a hero

Every figure is built by a script, so it can be rebuilt, changed and shared. `tools/blender/wren.py` is the worked example: copy its shape, not its clothes.

## Run it
```
SD_CACHE=<folder> OUT=<folder> <python with bpy> tools/blender/wren.py x body face arms legs   # the words pick clay-studio sheets
QUICK=1 ...                                                                                   # small picture, rough light: about 15 s
node tools/heroes/pack.mjs <OUT>/wren_raw.glb public/heroes/wren.glb                           # detail levels, meshopt, final file
npm run -s build && node tools/shot.mjs out.png "scene=actor&kind=wren&view=sheet" 960x540 3    # the real look
```
`SD_CACHE` holds untouched CC0 downloads: `mh/` (MakeHuman hm08 pack: `hm08.json` and its `.bin` files), `ual1/`, `ual2/` (Quaternius Universal Animation Library 1 and 2, unpacked).
Files: `skel.py` skeleton and fitting, `body.py` base body and face styling, `lib.py` modelling, `paint.py` painting, `glb.py` writing, `look.py` quick pictures, `clips.py` the shared animation file.

## The standard
- Space: metres, +Y up, **+Z is the way the figure faces**, +X its left. Soles at y = 0. Same as the game.
- **Skeleton**: the 53 Quaternius bones in their UE names (`root pelvis spine_01..03 neck_01 Head clavicle_l upperarm_l lowerarm_l hand_l index_01_l ... thigh_l calf_l foot_l ball_l`, and `_r`). Every hero keeps the library's rest *turns*; only joint *places* differ. Clips carry turns (plus the pelvis place, scaled by leg length), so one clip file fits all. `skel.fit(J)` does this from joint places. Never rename, re-roll or re-orient these bones.
- **Extra bones** swing by themselves: `sp_<group>_<column>_<row>`, each column ending in `_end`, made by `chains()`. Groups: `cloak`, `skirt`, `tab`, `hair`, `hood`; new group names work too (see `SPRING` in `src/heroes/actor.ts` for stiffness). Weapons: one bone `wp_<name>` on the hand.
- **Materials**, by name: `skin cloth leather metal hair crystal stone eye glow`. The cel factory decides how each takes light. One picture (2048 WebP) serves the whole figure.
- **`_INK`** (vec4, `_ink` in three): xyz is a smooth normal to push the outline along (skin it as you would a normal), w is outline width 0..1 (0 on eyes, lashes, linings and gems). Always displace by `_ink.xyz`, never by `normal`, or hard edges tear.
- 25-45 thousand triangles at level 0; levels 1 and 2 are made by `pack.mjs` (about 45 % and 15 %) and named `<kind>_<material>_L0|L1|L2`.

## How a figure is put together
1. **Body**: `Human({target: amount})` mixes MakeHuman shapes, `style_face()` draws the face larger-eyed and finer, `stretch_legs()`, `scale_hands()`. `joints()` then `skel.fit()` gives the rig; `body_weights()` gives skin weights from the library mannequin. Only keep skin that shows (`cut()`), and drop faces nobody can see (`outside()`).
2. **Clothes**: make a `Sheath` (the body as a table of radius by angle and place along an axis) for torso, each leg, each arm. Then:
   `sheath.tube()` sleeves, trousers, boots, wraps; `creases([...])` hand-drawn folds as strokes; `plate(surf, warp)` armour with chamfer and raised rim on a sheath or a `dome()`; `strap()`, `ribbon()` belts; `ring()` buckles; `box()`, `rock()`, `crystal()`, `hull()`; `lock()` hair; `grid(P)` any sheet (hoods from `surface(control net)`, cloaks, skirts); `solid()` gives a sheet thickness and a lining.
3. **Skinning**: `onbody(p)` follows the skin under it, `on(p, bone)` is rigid, `sheet_weights()` hangs cloth on spring chains.
4. **Painting**: each part has `paint(t) -> rgb`, run at every texel with place, normal, metres from the edge, openness (`ao`) and hollowness (`hol`). Start from `paint.cloth / leather / metal / stone / crystal / glow / hair`, then lay ink and trim with `line()` and `over()`. Paint the *drawing* (ink in seams, gold borders, worn edges, soft gradients), never a cast shadow: light is the game's job.
5. `occlusion()`, `sheet()`, `figure()`.

## What makes it look right
- Silhouette first. Look at the 180 degree view at 6 m: the head shape, one thing that swings, and the lit weapon must read as black shapes.
- Three sizes of detail: big quiet areas, a few medium pieces, small bright ones near face and hands. If everything is detailed nothing is.
- Two families of colour and one accent. Gold only on edges and clasps.
- Folds start at a point of pull (shoulder, belt, knee) and fade. Fewer and deeper beats many.
- Plates need a visible thickness, a rim and a shadow gap; 5-8 mm reads at play distance.
- Turn it, pose it, run it: `scene=actor&kind=..&clip=sprint&view=back`.

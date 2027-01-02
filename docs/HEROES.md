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
- **Extra bones** swing by themselves: `sp_<group>_<column>_<row>`, each column ending in `_end`, made by `chains()`. Groups: `cloak`, `mantle` (a half cape that may not fold over the shoulder), `skirt`, `tab`, `hair`, `hood`; new group names work too (see `SPRING` in `src/heroes/actor.ts` for stiffness). Weapons: one bone `wp_<name>` on the hand.
- **Materials**, by name: `skin cloth leather metal hair crystal stone eye glow`. The cel factory decides how each takes light. One picture (2048 WebP) serves the whole figure.
- **`_INK`** (vec4, `_ink` in three): xyz is a smooth normal to push the outline along (skin it as you would a normal), w is outline width 0..1 (0 on eyes, lashes, linings and gems). Always displace by `_ink.xyz`, never by `normal`, or hard edges tear.
- 25-45 thousand triangles at level 0; levels 1 and 2 are made by `slim.mjs`, which `pack.mjs` runs at its end (about 42 % and 15 %, sharing level 0's points) and named `<kind>_<material>_L0|L1|L2`.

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

## Movement
`tools/blender/clips.py` builds `public/heroes/clips.glb`, the one file all heroes share: library clips that are used, running turned to eight directions, and moves posed by hand. `python tools/blender/clips.py x`, then `node tools/heroes/pack.mjs clips_raw.glb public/heroes/clips.glb`.
- Pose by hand with `Figure(hips=, turn=, spine=, rh=, lh=, rf=, lf=, ...)`: say where hands and feet are in metres and the joints follow. `play([(second, Figure, 'out'|'in'|'snap'|'over'|'io'), ...])` joins them. `st(...)` begins from the fighting stance.
- Lights: material `glow` follows `a.glow.right`, `crystal` and `glowl` follow `a.glow.left`, and hair of a kind listed in `EMBER` (actor.ts) burns at its bright tips by `a.glow.hair`.
- `src/heroes/moves.ts` says which clip an act plays and the second its blow lands (`hit`). Windup and length come from the sim's own `MOVES`, so the hand is where the rules say. A new hero needs a row in `KITS`, and in `SHOW`, `WIN` if wanted.

- **Vane** (`vane.py`, `clips_vane.py`): his clips have one frame to a tick, so a shot at tick 5 is key 5 (`T(...)` in moves.ts). `grip_vane` is the closed hand laid over every clip (any hero with a `grip_<kind>` gets this). Pistols hang on `wp_gun_l` and `wp_gun_r`; `TWIRL` in actor.ts spins them about the trigger finger in chosen seconds of a clip. Lights: left pistol `glowl`, all else `glow`; stored charge (`f.x.charge`) warms both and each round flares the hand that fired.
- **A hero's own clips go in a file of their own**, so that people working side by side never fight over one binary: `tools/blender/clips_<kind>.py` (imports `motion`, ends with `write('clips_<kind>', C)`), packed to `public/heroes/clips_<kind>.glb`, listed in `ownClips` in `actor.ts`. A clip named `idle_vane` stands in for `idle` when Vane plays it, and so for any shared name.

- **Thrown, falling, dazed.** The actor turns a hurled body by what speed it has and lets it come out of the last turn softly (`turnQ`), `flail` swings arms and legs nobody is steering, and `stun_<kind>` (made with `motion.reeling`) is each hero's own way of losing the floor. Add such a clip and it is used.

## Faces
`tools/blender/face.py` gives a head seven expressions (`FACES`: brows up, in and down, smile, smirk, grit, open), from the base body's own shape targets, plus teeth and an inside to the mouth. A build script calls `face.express(h, figure)` after making the body, `face.seen` for the skin to keep, `face.finish(h, parts, rig)` before the soles go to zero, and `morphs=face.FACES` in `glb.figure`. They live on level 0 only.
`src/heroes/face.ts` mixes them: `MOOD` names whole moods, `feel()` picks one from what the body is doing, `NATURE` is how each wears a face at rest, `SCENES` what crosses it during a pose or a win. Eyes turn in the material (`turnEye` in actor.ts) towards the aim, or `face.at` in menus, with small jumps of their own.
`pack.mjs` takes `SLACK` (how far level 0 may stray) when a figure will not come under 45k: Wren .002 with shares .5 .28 .1, Kael .0026 with .31 .2 .08, Sera .0022 with .5 .3 .11.
Light runs over a face by smoothed normals (`p.soft`), so draw hollows with the brush.

**Judging motion.** `?scene=reel&kind=wren&foe=kael`: `await reel((k, h) => {...}, {n, every})` plays the real rules in an empty room and lays the frames side by side; `await row({ kinds, clips, mood, head })` stands figures in the light of hero select.

## In the game
```ts
const a = await new Actor('wren', teamColour).load(); scene.add(a.root)
a.update(fighter, dt * match.pace, view.k, view.f[i])   // every frame; the last argument (a smoothed place and turn) may be left out
a.watch(camera.position, camera.fov)                    // picks the detail level
for (const e of match.events) a.on(e, i)                // hits rock it, flips turn it, gloves flare
```
`a.look` flash, dissolve, fade, team; `a.glow.left/right` weapon light; `a.hand.left/right`, `a.chest`, `a.head` places in the world for effects; `a.pose = WIN.wren` holds a clip for menus; `setHeroFile(kind, url)` points to another file; `Actor.preload(kinds)`.

Scenes: `scene=actor&kind=&clip=|act=&actT=&v=x,y,z|stance=&view=front|back|three|face|bust|rear|play|sheet|strip` and `scene=fight&seed=&skip=&own=wren,vane` (real rules and bots; kinds not in `own` borrow Wren's body).

## Lessons
- Parts are lifted to the floor just before painting: a painter that compares places with the body must add `h.floor` back.
- `part.soft = (normals, weight)` gives shading a simpler shape than the surface. Faces and hoods need it, or the hard light edge shows every triangle.
- Judge cloth while the body really travels: the turntable moves the figure by `v`.
- Kael is packed leaner than the rest: `pack.mjs kael_raw.glb public/heroes/kael.glb .35 .2 .08`. Material `lacquer` is enamel: painted light instead of a mirror, which also keeps small gold readable.
- The Comet Drop clip runs in real time from the dive on: the landing sits 110 ticks later, where the rules jump to when he touches ground.

## Sera

`sera.py` and `clips_sera.py`. Bones `orbit_0..2` carry her astrolabe orbs; any figure with `orbit_<n>` bones at the root gets them sent round the chest, drawn in to the hands by an act (`orbit` in `actor.ts`). Her sleeve ribbons and waist streamers are the spring group `ribbon`, her skirt `gown`. Orbs light with `glow.right`, jade with `glow.left`.

## Bastion: a machine, no body under it
`tools/blender/bastion.py x` (all numbers in metres; `QUICK=1` half-size sheet) and `clips_bastion.py`. `hard.py` has the hard-surface pieces: `Form` (stacked superellipses; `.patch()` cuts plates from it, `.shell()` the whole), `panel()` chamfered plates with rim, `turned()` lathe work, `sweep()` beads and hoses, `prism()`, `bolt()`, `Dome` for the helm and pauldrons; `ridges()` notes sharp edges so paint wears there.
- `mid_<bone>` bones carry armour at a joint: the actor gives them a share of that bone's turn, so pauldrons and knee guards lag the limb. `sp_plate_*` are the hip plates.
- `glowl` is the coil of the maul (`actor.glow.left`), `glow` the eyes, furnace and chimneys (`actor.glow.right`); acts push both. `actor.vents` are the chimney mouths, where src/fx lets the smoke out.
- Clips: a key gives the grip `G`, the way the points aim `A`, and `sep` (left hand that far down the haft) or `lh`; every frame is solved anew, one frame to a tick, so a blow at tick 9 is key 9.

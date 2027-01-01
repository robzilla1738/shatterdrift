# How Shatterdrift is put together

Everything that is the game is Blood 0.0.30 in `src/`. `web/host.js` only forwards input, replays GPU command words and starts the mixer.

## Ground rules
- One namespace, `shatterdrift`: every top-level name in every file is shared. Prefix your private helpers with a short word of your own (`bk_`, `fx_`, `bt_` ...) so names never collide.
- +Y up, metres, seconds, radians. Yaw 0 looks down **+Z** and turns toward **+X**; a body's **left is +X**. Counter-clockwise triangles face you.
- The sim runs at 60 Hz in `Match.tick`, deterministic from its seed, no allocation once warm. Drawing reads it and never changes it. Things that happen are told once through `m.tell(Ev {...})` (see `core.blood`), and effects, sound, camera and interface listen with `hear`.
- No asset files, no outside fonts, pictures or recordings: shapes, textures, type and sound are computed.
- Colours in meshes are sRGB `0xAABBGGRR`.

## Files
| file | what |
|---|---|
| `core.blood` | the contract: fighters, pads, actions, projectiles, zones, events, `Match` |
| `math` `mesh` `kit` `sdf` `gfx` | vectors, triangle builder, patches and sweeps, sculpting (`surface`, `Mesh.clay`, `Mesh.mirror`), GPU words |
| `arena.blood` | isles of triangles in their own frames, rays, ball overlap, rails, geysers, marks, drift |
| `forge.blood` `masonry.blood` | builds picture and ground from one description |
| `map_coliseum` `map_rift` `maps` | the two places |
| `tex.blood` `shade_world.blood` | baked surfaces; material shaders by `M_*` id |
| `rig` `anim` `hero_*` | joint tables, poses, sculpted bodies with their own `skin_*` GLSL |
| `render` `shade` | frame graph; shared, sky, light and post shaders |
| `fx` `props` | particles, ribbons, rings, lamps; placed and thrown models |
| `sim` `kits` `bots` `modes` `relics` | movement and knockback; abilities; minds; rules; builds |
| `hud` `menu` `draw2d` `hud_shade` `type` | interface |
| `sound` `synth` `music` | what should be heard; the mixer on the audio thread |
| `app` `camera` `input` `main` | the loop, the eye, the controls, the exports |

## Working loop
```
sh tools/ws.sh NAME            # makes your private copy, prints its path; cd there
. ./env.sh; blood check --all-errors    # under a second
sh build.sh                    # a few seconds, makes dist/
node tools/shot.cjs dist script.json 960 540   # pictures, see the head of the file
sh tools/land.sh "What changed" src/a.blood src/b.blood   # puts your files in the shared project if all of it still compiles
sh tools/ws.sh NAME src/a.blood src/b.blood   # refresh the rest, keeping your files
```
Land early and often. Only land files you own. `vm_debug` in `main.blood` has hooks for posing and placing.

## Blood in one breath
`let` only, all locals mutable; params borrow, `mut x` / `move x` at the call; `@derive(Copy)` structs are values; `[0.0; 5]` arrays need an annotation (`let a: [f32; 5] = [0.0; 5]`); indices are `u64`; literals beside unknown types want a suffix (`0.0f32`); `.to_f32()` casts; `for i in 0..n`; `if` is an expression; no closures in variables (pass `|x| ...` straight to a call); no `+` on `str`; no `/* */`; no trailing `;`; overflow traps unless `@overflow(wrap)`. Parts never used are fine. Help: `/home/user/anomalyco/blood/skills/blood/SKILL.md` and `references/`.

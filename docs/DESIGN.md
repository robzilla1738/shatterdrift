# Shatterdrift: the plan everyone builds to

A 3D kinetic team brawler for the browser. Momentum, ring-outs and elemental combos on mossy titan ruins above a sea of cloud. Single-player with bots. Three.js 0.188 (`three/webgpu`, TSL, `WebGPURenderer` with its WebGL2 fallback), TypeScript, Vite, models made in Blender, sound and music from ElevenLabs.

## The look: hybrid cel-shading
- **The world is painterly and rich**: physically based light on real-feeling grass, firs, rock, moss, wildflowers, mist and cloud; soft golden or cold moonlit mood; deep contrast, never grey haze.
- **People are drawn**: two to three clean bands of light with a coloured, never black, shadow; warm terminator; hand-placed highlights; a crisp dark ink line around the silhouette and key inner edges; thin rim light. They must read instantly against the world.
- **Magic is drawn too, but alight**: shaped, layered elemental forms with a bright core, coloured body and dark-edged tips, over real bloom and light on the ground. Water curls, fire licks, lightning forks, stone erupts, ice splinters, wind draws lines and carries petals.
- Interface: slim, dark, angular plates with fine bright edges, condensed clean sans; green vitality over blue energy; four square ability tiles with key caps; round compass map top right; match plate top centre ("TITAN'S CREST ▪ 3v3 ▪ 24:45").

## Places
- **Titan's Crest** (`crest`, 3v3, late morning): a high grassy headland above cloud, framed by the colossal carved stone ribs or horns of a buried titan; fir woods, lupins, heather, daisies, outcrops, cliffs all round, wind spirals that throw you upward.
- **Moonhollow** (`hollow`, 2v2, night): a ravine under a broken crescent moon; two giant stone hands holding a star; shallow stream with reflections, wet slabs, ferns, glowing flowers, fog, a green crystal boulder.
- **Proving Ground** (`range`): a small corner of the Crest with dummies and lessons.

## People
- **Wren**, the Titanwright (new, the face of the game): hooded charcoal cloak with a gold hem pattern and clasp, steel pauldron and greaves, leather. Left arm an ice-crystal gauntlet, right arm a living-stone gauntlet with green aether cells. LMB green arc lightning (beam tap) / punches up close, RMB ice shard fan, Q boulder throw that can be struck again in flight, E stone pillar that launches self or foes and makes a wall to shatter against, Shift ice slide, R Titan's Hand: a giant stone hand seizes and hurls.
- **Vane** lightning runner: arc pistols, bolas, booster pylon, phase dash, Mach Cleave.
- **Bastion-09** earth and steel: maul, harpoon that also saves friends, crystal wall, barge, Singularity Dome.
- **Sera** water and wind: curling water blades, orb, deflect (turns flying foes), updraft, glide, Tempest Eye.
- **Kael** fire: punch-punch-kick, fissure, parry, grapple, Comet Drop.
- Wild: **golems** (carved slabs, moss, violet heart) and the **Titan**.
The older version's kits, numbers, bots and tests are in `blood/src` (`sim`, `kits*`, `modes`, `breach`, `bots*`, `relics`, `_tests_*`): carry over what was good.

## A match is thirty minutes
The clock reads 30:00 and the match lasts it out; the score (Crest points) decides, overtime settles a tie. It must never drag: something new every 60-90 seconds, a real choice at all times, comebacks possible, no long time out of play (respawn 4-7 s).
- **Act I, Claim (30:00-20:00)**: three wells to hold, golem camps to break for shards and levels, first relic.
- **Act II, Awakening (20:00-10:00)**: the Crown, a moving hill, opens every 2.5 minutes at a new place; shrines give a squad a boon; second relic; the weather turns.
- **Act III, Titanfall (10:00-0:00)**: the Titan wakes and both squads fight over it, the victor commands it for a time; cliffs break away; third relic; the last 3 minutes are a surge at double points.
Blows: launch = (base + scale * f(lost vitality)) / mass, as in the older version with `percent = (100 - hp) * 1.5`, rising further while `broken`. Knock-outs by ring-out, abyss, wall shatter, sky, or a heavy blow while broken. Hit-stop, steering of one's own flight, wall tech, ledge grab, air jump and air dodge keep every launch a story. Combat must feel heavy, fast, readable and forgiving of near misses.

## Who owns what
| folder | job |
|---|---|
| `src/core` | `types.ts` (the contract; change it only by adding), `math.ts`, `input.ts`, `settings.ts` |
| `src/sim` | rules, movement, kits, modes, bots. Pure: no DOM, no renderer; may use `three` maths and `three-mesh-bvh` |
| `src/render` | renderer, post, sky and light, `cel.ts` character materials and ink, quality levels, camera |
| `src/world` | nature kit, terrain, maps |
| `src/heroes` | loading, animating and dressing characters |
| `src/fx` | effects |
| `src/audio` | mixer, cues, music director |
| `src/ui` | interface, plain DOM or canvas over `#ui` |
| `tools` | Blender (Python) and audio makers, picture takers. What they make goes in `public/` |

## Rules
- Only art we may ship: made here, ElevenLabs, or CC0 (Poly Haven, Quaternius, ambientCG, MakeHuman base data). List every outside piece with its licence in `docs/CREDITS.md`. No reference pictures, keys or private paths in the repository: it is public.
- Budgets: first download under 25 MB, all of `public/` under 90 MB, at most 200 files. GLB with meshopt and WebP (KTX2 only if it decodes offline). Budget in a busy 3v3, shadow maps and mirror included: `high` 2.2 M triangles and 350 draws a frame, `medium` half of that, `low` a quarter; check with `tools/count.mjs`. Reached so far (middle / 95 in 100), Crest and Moonhollow: `high` 1.5 / 1.8 M with 193 / 256 draws and 1.6 / 1.9 M with 242 / 329; `medium` 1.0 / 1.25 M with 119 / 146 and 1.0 / 1.25 M with 139 / 174; `low` 0.52 / 0.64 M with 77 / 90 and 0.66 / 0.71 M with 104 / 116, the last still a little over. Never measured on a real graphics card. Phones and old laptops get `low`, shared graphics `medium`.
- No per-frame allocation in hot paths. No network calls beyond our own files. All paths relative.
- Each module exports a small surface, has a debug entry (`?scene=name`) so it can be looked at alone, and works when other modules are still stubs.

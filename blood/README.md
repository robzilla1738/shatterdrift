# Shatterdrift

A 3D kinetic brawler for the browser: momentum movement, percentage-based knockback and hero kits, fought over floating marble islands above a golden cloud sea. Written in [Blood](https://blood-lang.org) 0.0.30.

Four heroes (Vane, Bastion-09, Sera, Kael), bots at three levels, and three ways to play:

- **Prism** – 3v3 in the Sunspire Coliseum, first to 25 knock-outs.
- **Skyfall Breach** – six squads of three on the seven isles of the Aurelia Rift: camps, levels, relic anvils, anchors, the Core Titan and the Vault.
- **Proving Ground** – dummies, and a short set of lessons.

It is single-player: everyone else is a bot. There is no online play.

## Play

The compiled game is in `release/`, so no compiler is needed. Put it together with its page and serve it:

```
sh gather.sh
cd dist && python3 -m http.server 8000     # then open http://localhost:8000
```

| | Keyboard and mouse | Gamepad |
|---|---|---|
| Move, look | WASD, mouse | sticks |
| Strike | left button | RT |
| Abilities | Q, right button or F, E, R | LB, X, RB, Y |
| Jump, slide, dodge | Space, Ctrl or C, Shift | A, LT, B |
| Relic, use | 1 or X, G | up, down |
| Scores, pause | Tab, Esc or P | Back, Start |

Phones get a thumb stick and buttons; hold them sideways.

## What is Blood and what is not

Everything that is the game is Blood, in `src/`: rules, physics, bots, models, textures, animation, effects, interface, typeface, sound and music. There are no asset files. Two things are not Blood, because a browser will not take them from it:

- **Shaders.** Graphics cards only accept GLSL, so the shader text sits in Blood constants and Blood assembles and drives it.
- **The page.** `web/` is a small JavaScript host that passes input in, replays the graphics commands the game writes, and starts the audio thread.

## Build

Needs Blood 0.0.30 and a clang with the WebAssembly target; `env.sh` says where they are looked for.

```
. ./env.sh
blood check --all-errors
blood test --engine native
sh build.sh          # makes dist/ and release/shatterdrift.wasm
```

`wip/` holds paused, unfinished work and how to resume it. `docs/BUILDING.md` explains how the code is laid out. `tools/` holds the headless helpers: pictures (`shot.cjs`), bot matches (`bots.cjs`, `modes.cjs`, `tune.cjs`), sound analysis (`hear.cjs`) and a start-up check (`boot.cjs`).

## Known limits

- Developed without a graphics card or speakers. Frame rate on real hardware is unmeasured, and the sound was checked by measurement, not by ear.
- Blood is pre-alpha; later versions may need changes here.
- Finishing moves knock out a victim who steers well at about 100-120%, a little earlier than the design's 120-150%.
- Changed from the design: Breach squads have 18 respawns instead of 10, and Vane's ultimate is scaled down because the original numbers knocked out undamaged fighters.
- Still rough: faces up close, foliage next to the stonework, and the Core Titan, which is a large golem rather than its own design.

## Licence

MIT, see `LICENSE`. Parts of the renderer and tools began in Formula Blood, by the same author.

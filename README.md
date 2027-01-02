# Shatterdrift

A 3D team brawler for the browser. Two small squads fight for thirty minutes on a mountain above the clouds, and nobody goes down from a blow alone: you hit people until they fly, and the land does the rest.

![Wren in the meadow of Titan's Crest](docs/pictures/crest.jpg)

It is played against bots, with bots at your side. There is no online play, no account and nothing to buy.

## A match

The clock reads 30:00, and the score decides when it runs out.

| Act | Time | What is new |
| --- | --- | --- |
| I, Claim | 30:00 to 20:00 | Three wells to hold, golem camps to break |
| II, Awakening | 20:00 to 10:00 | The Crown opens, each time somewhere else; shrines bless a squad |
| III, Titanfall | 10:00 to 0:00 | The Titan wakes, twice, and follows the squad that hurt it most; cliffs break away; the last three minutes count double |

You choose a relic three times. Whoever is behind earns more for a knock-out.

**Titan's Crest** is a high meadow between a buried giant's ribs, late in the morning. **Moonhollow** is a cold ravine where two stone hands hold up a star. The **Proving Ground** teaches your hero's moves, one at a time.

![Moonhollow by night](docs/pictures/hollow.jpg)

## Five heroes

| | | |
| --- | --- | --- |
| **Wren** | Titanwright | Green lightning, ice, and stone she can throw, climb and break people against |
| **Vane** | Lightning Runner | Pistols, bolas and a dash; the faster he runs, the harder he hits |
| **Bastion-09** | Standing Wall | A maul, a harpoon that also saves friends, a wall of crystal |
| **Sera** | Tide Dancer | Curving water, a drawing orb, a wind that lifts everyone |
| **Kael** | Ember Fist | Fists, fire along the ground, a burning rope to swing on |

![Choosing a hero](docs/pictures/select.jpg)

## Run it

You need [Node](https://nodejs.org) 22 or newer and a browser with WebGPU or WebGL2.

```
npm install
npm run dev        # play at the address it prints
npm run build      # the finished game in dist/, to be served by any web server
npm test
```

The game picks a picture quality for your machine and adjusts it while you play. You can set it yourself under Settings, Picture.

## Controls

| | Keyboard and mouse | Gamepad |
| --- | --- | --- |
| Run, look | `W` `A` `S` `D`, mouse | Left stick, right stick |
| Jump, and again in the air | `Space` | `A` |
| Crouch, and slide at a run | `Ctrl` or `C` | `LS` |
| Dodge | `V` or middle button | `B` |
| Strike | Left button | `RT` |
| Abilities | `Q`, right button, `E`, `Shift` | `RB`, `LT`, `X`, `LB` |
| Ultimate | `R` | `Y` |
| Use, wake relic | `F`, `X` | D-pad up, D-pad down |
| Scores, pause | `Tab`, `Esc` | View, Menu |

Phones and tablets get buttons on the screen; hold the device sideways. Every key except `Tab` and `Esc` can be changed under Controls.

Settings also has four pairs of squad colours, less motion, flashes off, camera shake, and the size of the display.

![A fight over a well](docs/pictures/fight.jpg)

## How it is made

- **Picture**: [Three.js](https://threejs.org) with its WebGPU renderer and WebGL2 as the fallback. The land is lit and painted; people are drawn in bands of light with an ink line; magic is drawn, and glows.
- **Rules**: plain TypeScript in `src/sim`, sixty steps a second, without a picture. Whole matches can be played in a few seconds to check the balance (`tools/war.mjs`).
- **Models**: shaped and packed by scripts in `tools`, mostly in Blender.
- **Interface**: HTML and CSS, laid out for desktop, ultrawide and phone.

| Where | What |
| --- | --- |
| `src/sim` | Rules, heroes' moves, bots |
| `src/render`, `src/world`, `src/heroes`, `src/fx` | Light, places, figures, effects |
| `src/game`, `src/ui`, `src/audio` | Flow of the game, interface, sound |
| `docs` | A guide for each part; start with [DESIGN.md](docs/DESIGN.md) and [GAME.md](docs/GAME.md) |

## Credits and licence

The code is under the [MIT licence](LICENSE). Models and surfaces build on CC0 work by Quaternius, MakeHuman and Poly Haven. Music, effects and voices were made for this game with ElevenLabs and are **not** covered by the code licence. The full list is in [docs/CREDITS.md](docs/CREDITS.md).

## The earlier version

Shatterdrift began as a game written in the Blood language, with other maps and modes. It is kept, playable, in [`blood/`](blood/README.md).

# Work in progress

Paused on 2 January 2027. Nothing here is part of the game yet: each patch is one unfinished piece of the look-and-fun overhaul, saved as it stood. None has been finished or reviewed. Each compiles on its own; none has been run through the tests or judged in pictures together.

| patch | made on | what it is |
|---|---|---|
| `light` | 6f7d0e5 | further lighting and finish; its first part is already in the game |
| `vane` | fa486ec | new head, hair and costume (`hero_vane_head.blood`), and a small picture tool |
| `bastion` | fa486ec | hard plates in place of balloon shells (`plate.blood`) |
| `sera` | 6f7d0e5 | new face, hair and dress |
| `kael` | fa486ec | new face, mane and gauntlets |
| `guard` | fa486ec | golems and Core Titan redesigned |
| `stage` | fa486ec | hero select, title and poses (`stage.blood`) |
| `play` | fa486ec | fun: input forgiveness, hits, bots, rules, with tests |

## Picking it up again

```
git apply --3way wip/light.patch      # then vane, sera, kael, bastion, guard, stage, play
. ./env.sh; blood check --all-errors; sh build.sh
node tools/studio.cjs dist out.png 2,10,1.6,1.5,24
```

Applied in that order on 6f7d0e5 they all join except `guard`, which clashes with `light` in `src/shade.blood`. Taking the guard side there compiles; whether it looks right has not been checked.

`playtest/` holds the driver that plays through real keys and mouse: `node wip/playtest/host.cjs dist 800 450`, then send it commands by HTTP (see the head of the file).

## What is left

1. Finish each hero against the reference art: readable faces, hair in soft locks, layered costume, hard plates for Bastion.
2. Titan with its own silhouette; violet light only in heart, eyes and fists.
3. Outlines clean at a distance, warmer golden hour.
4. Play full matches by hand with every hero and fix what is confusing, unfair or dull.
5. Finishers should knock out a steering victim at 120-150%, not 100-120%.
6. Judge everything together, run all tests and `tools/boot.cjs 0` and `1`, rebuild `release/`, then delete this folder.

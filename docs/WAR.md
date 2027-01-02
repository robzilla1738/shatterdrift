# The war and its minds

- `src/sim/acts.ts`: what happens when (`WAR`), the Crown, shrines and boons, weather, falling cliffs, the Titan, overtime. Change the timetable there; `tests/sim_war.test.ts` keeps its gaps under 90 s.
- `src/sim/modes.ts`: points, wells, camps, respawn, levels. `m.rules.src` records where each side's points came from. `behind(m, team)` (0..1) shortens respawn and adds shards and ultimate charge; it never touches damage.
- Events for interface and sound (`MatchEv`): `kindle`, `elder`, `boon`, `weather` (x −1 when it ends), `goalClosed`, `titanLeaves`, and `cliffBreaks` (x 1 cracks, 0 falls). `m.next` says what comes next and in how many seconds.
- Minds: `bots.ts` (body, `SKILL` for three levels), `bots_squad.ts` (`council` shares out jobs; `BENT` is each hero's character), `bots_fight.ts` (whom, where, with what), `bots_nav.ts` (ways, edges, where to throw). They press the same pads as a person and see the past by `react` ticks.
- A map may leave out Crowns, shrines or the Titan's bed: `openActs` finds places for them.

`node tools/war.mjs map=crest|hollow|war n=40 jobs=3 [size=2] [tier=0..2] [low=0|1]` plays whole matches and prints scores, knock-outs, hero worth and every move's yield. Judge a hero over 80 matches or more: below that, ten points of win rate is noise. Hollow is meant for `size=2`.

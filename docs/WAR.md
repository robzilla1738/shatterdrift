# The war and its minds

- `src/sim/acts.ts`: what happens when (`WAR`), the Crown, shrines and boons, weather, falling cliffs, the Titan, overtime. Change the timetable there; `tests/sim_war.test.ts` keeps its gaps under 90 s.
- `src/sim/modes.ts`: points, wells, camps, respawn, levels. `m.rules.src` records where each side's points came from. `behind(m, team)` (0..1) shortens respawn and adds shards and ultimate charge; it never touches damage.
- Events for interface and sound (`MatchEv`): `kindle`, `elder`, `boon`, `weather` (x −1 when it ends), `goalClosed`, `titanLeaves`, and `cliffBreaks` (x 1 cracks, 0 falls). `m.next` says what comes next and in how many seconds.
- Minds: `bots.ts` (body, `SKILL` for three levels), `bots_squad.ts` (`council` shares out jobs; `BENT` is each hero's character), `bots_fight.ts` (whom, where, with what), `bots_nav.ts` (ways, edges, where to throw). They press the same pads as a person and see the past by `react` ticks.
- A map may leave out Crowns, shrines or the Titan's bed: `openActs` finds places for them.

- Opening: wells and camps kindle at 60 s, so something new comes at least every 75 s (`tests/sim_fair.test.ts`). The last Crown, at 29:00, pays double.
- Fairness, all in `blows.ts`: `grit` (harm that comes at once bites less; throws are never softened), `RISE` (great blows go outward, not up), `TANDEM` (a friend's setup throws further), `PULL` (what gentler minds hold back against a person), `slipped` (dodging through a blow pays).
- Around a person: friends mind the ground (`MIND_OURS`), aim at whoever just hit them, and hold their fire for a moment on a broken foe the person can reach (`gift`). Gentler foes leave more of the ground (`MIND_THEIRS`).

`node tools/war.mjs map=crest|hollow|war n=40 jobs=3 [size=2] [tier=0..2] [low=0|1]` plays whole matches and prints scores, knock-outs, how fast falls come, beats and gaps, hero worth and every move's yield. `person=novice|middling|skilled [hero=wren]` puts a stand-in for a person in the first place (`tools/pilot.ts`: late, shaky, without a plan). `out=file` keeps the results after each match, `read=a.json,b.json` prints them together. Judge a hero over 80 matches or more: below that, ten points of win rate is noise. Hollow is meant for `size=2`.

import type { Element, Hero, Kind, MapId, ModeId, Tier } from '../core/types'
// Every word the player reads, in one place.
export type Slot = 'basic' | 'alt' | 'q' | 'e' | 'shift' | 'r'
export const SLOTS: Slot[] = ['basic', 'alt', 'q', 'e', 'shift', 'r']
type Hint = [string, string]
export type HeroText = { name: string; role: string; lore: string; el: Element; hue: string; diff: 1 | 2 | 3; stats: [number, number, number, number]; trait: Hint } & Record<Slot, Hint>
/** `stats` are power, speed, reach, weight out of 5. */
export const HERO: Record<Hero, HeroText> = {
  wren: {
    name: 'Wren', role: 'Titanwright', el: 'aether', hue: '#6ff0a0', diff: 2, stats: [4, 3, 4, 3],
    lore: 'She rebuilt a dead titan’s hands and wears them. One remembers winter. One remembers the mountain.',
    trait: ['Two Hands', 'What she makes, she can use again. Strike her boulders on, and break foes against her walls.'],
    basic: ['Aether Arc', 'Hold for green lightning that leaps to whoever you look at, then to their neighbour. Up close, it becomes fists.'], alt: ['Ice Shards', 'A fan of ice. Land all five and a foe freezes solid.'],
    q: ['Boulder', 'Hurl a rock. Hit it again in flight and it goes harder every time.'], e: ['Pillar', 'Stone bursts up under a foe, or under your own feet, then stands as a wall.'],
    shift: ['Ice Slide', 'Ride a ribbon of ice and sweep their legs. Jump to fly off the end.'], r: ['Titan’s Hand', 'A giant hand seizes everyone in reach. Aim, then strike to hurl them.'],
  },
  vane: {
    name: 'Vane', role: 'Lightning Runner', el: 'bolt', hue: '#58d6ff', diff: 2, stats: [3, 5, 4, 1],
    lore: 'Nobody has caught him yet. He finds that very funny.',
    trait: ['Overdrive', 'Slide farther and faster than anyone. Every slide charges your next shot.'],
    basic: ['Arc Pistols', 'Three quick shots to a pull. Keep your distance and keep them busy.'], alt: ['Rail Shot', 'One shot that goes through everyone. Slide first to make it ruinous.'],
    q: ['Arc Bolas', 'Bounces off three walls and ties up whoever it winds round.'], e: ['Booster Pylon', 'A pad that throws friends onward and foes off their feet.'],
    shift: ['Phase Dash', 'Blink eleven metres. Your speed comes with you.'], r: ['Mach Cleave', 'Become a comet. The faster you were running, the farther they fly.'],
  },
  bastion: {
    name: 'Bastion-09', role: 'Standing Wall', el: 'steel', hue: '#ffb054', diff: 1, stats: [5, 1, 2, 5],
    lore: 'Built to hold a bridge. The bridge is long gone. He is still holding.',
    trait: ['Rooted Plating', 'Shrug off part of every blow. Crouch to plant your feet.'],
    basic: ['Seismic Maul', 'Three wide swings, each heavier than the last.'], alt: ['Heave', 'Scoop a foe into the air. Already up there? Dive, and shake the ground.'],
    q: ['Harpoon', 'Haul a foe to your feet, or reel a falling friend back home.'], e: ['Crystal Wall', 'Raise a wall to hide behind, block a path, or break bodies on.'],
    shift: ['Barge', 'Shoulder first. Nothing light will stop you.'], r: ['Singularity Dome', 'Foes in the air are dashed down. For a while, none of them can fly.'],
  },
  sera: {
    name: 'Sera', role: 'Tide Dancer', el: 'water', hue: '#4df0cf', diff: 3, stats: [3, 4, 4, 1],
    lore: 'The river taught her to move. The storm taught her to decide.',
    trait: ['Silks', 'Hold jump in the air to glide.'],
    basic: ['Tide Blades', 'Crescents of water that pierce, and curve to follow your aim.'], alt: ['Deflect', 'Shots, and foes in flight, go where you look. Friends near you run faster.'],
    q: ['Tide Orb', 'Floats where you send it and draws foes in. Your other arts can start from it.'], e: ['Updraft', 'A column of wind, sixteen metres straight up, for anyone who steps in.'],
    shift: ['Slipstream', 'A long, light dash that opens your silks again.'], r: ['Tempest Eye', 'Pull everyone near the orb into the storm, hold them, and fling them.'],
  },
  kael: {
    name: 'Kael', role: 'Ember Fist', el: 'fire', hue: '#ff8a3c', diff: 2, stats: [5, 4, 1, 3],
    lore: 'He fell from the sky once and liked how it felt.',
    trait: ['Three Coals', 'Hits on airborne foes feed the fire. At three, your next art burns.'],
    basic: ['Cinder Fists', 'Punch, punch, kick. Jump in the middle for a flying knee.'], alt: ['Ember Guard', 'Catch any blow on your guard and answer it at once.'],
    q: ['Fissure', 'A crack of fire runs along the ground and pops foes into the air.'], e: ['Grapple', 'Throw a burning line and swing. Let go at the low point and fly.'],
    shift: ['Flame Step', 'A dash that scorches whoever it passes.'], r: ['Comet Drop', 'Up, a breath, and down like a stone on whoever you look at.'],
  },
}
export const KIND_NAME: Record<Kind, string> = { wren: 'Wren', vane: 'Vane', bastion: 'Bastion-09', sera: 'Sera', kael: 'Kael', golem: 'Golem', titan: 'The Titan' }
export const EL_HUE: Record<Element, string> = { stone: '#d9b98a', ice: '#9fe6ff', bolt: '#6cd8ff', aether: '#7dff9e', wind: '#c8ffe9', water: '#5fd8ff', fire: '#ff9140', steel: '#ffcf8a', void: '#c58bff' }

export type RelicText = { name: string; line: string; tier: 1 | 2 | 3; active?: boolean }
export const RELIC: Record<string, RelicText> = {
  greaves: { name: 'Quicksilver Greaves', line: 'Slides run faster, and whoever you slide into is tripped into the air.', tier: 1 },
  leadcore: { name: 'Titan-Lead Core', line: 'Much heavier. Crouch as you fall: you land like a boulder and throw everyone near.', tier: 1 },
  sash: { name: 'Windrunner Sash', line: 'Carve harder through the air. Your first blow after a wall kick, a wind or a rail throws a third harder.', tier: 1 },
  feather: { name: 'Feather Ballast', line: 'You fall a fifth slower, and slower still while you hold jump. Fight from above.', tier: 1 },
  prism: { name: 'Shatterprism Gauntlet', line: 'Foes shatter on stone far sooner, and every hard slam bursts outward.', tier: 2 },
  cloak: { name: 'Gale-Rebound Cloak', line: 'A second dodge in the air. Dodge clean through a blow and your arts return sooner.', tier: 2 },
  mantle: { name: 'Recoil Mantle', line: 'Whoever strikes you up close is thrown back by part of their own blow.', tier: 2 },
  anklets: { name: 'Twin-Star Anklets', line: 'One more jump, and each blow landed in the air gives a jump and a dodge back.', tier: 2 },
  crown: { name: 'Hunter’s Meteor Crown', line: 'Downward blows hit a quarter harder, and the ground bursts where they land.', tier: 3 },
  zeropoint: { name: 'Zero-Point Heart', line: 'Wake it to mend a third of yourself and throw everyone near you away.', tier: 3, active: true },
  horizon: { name: 'Event Horizon Knuckle', line: 'Your blows throw a tenth farther and draw life out of whoever they hit.', tier: 3 },
  engine: { name: 'Perpetual Engine', line: 'The faster you move, the faster your arts return.', tier: 3 },
}
export const MAP: Record<MapId, { name: string; line: string; when: string; size: 1 | 2 | 3 }> = {
  crest: { name: 'Titan’s Crest', line: 'A high meadow between a buried giant’s ribs, with nothing but cloud below.', when: 'Late morning', size: 3 },
  hollow: { name: 'Moonhollow', line: 'A cold ravine where two stone hands hold up a star.', when: 'Night', size: 2 },
  range: { name: 'Proving Ground', line: 'A quiet corner of the Crest, and some patient dummies.', when: 'Any time you like', size: 1 },
}
export const MODE: Record<ModeId, { name: string; line: string; facts: string[] }> = {
  war: { name: 'War for the Crest', line: 'Thirty minutes. Hold the wells, take the Crown, bring down the Titan. When the clock runs out, the most points win.', facts: ['30 minutes', '2 squads', '3 acts'] },
  range: { name: 'Proving Ground', line: 'No clock and no score. Learn what your hands can do.', facts: ['No clock', 'Lessons', 'Dummies'] },
}
export const TIER: Record<Tier, Hint> = { 0: ['Initiate', 'They miss, and they forgive.'], 1: ['Challenger', 'They read you, and they work together.'], 2: ['Grandmaster', 'They will hunt you off the edge.'] }
export const ACT: Record<1 | 2 | 3, Hint> = { 1: ['Claim', 'Hold the wells. Break the golem camps.'], 2: ['Awakening', 'The Crown opens. Stand in it alone for a point every second.'], 3: ['Titanfall', 'The Titan wakes, twice. The squad that hurts it most commands it.'] }
export const ROMAN = ['', 'I', 'II', 'III']
export const HOW: Record<string, Hint> = { ring: ['Ring-out', 'knocked off the edge'], abyss: ['Into the deep', 'dropped into the abyss'], shatter: ['Shattered', 'broken against the stone'], sky: ['Sky-out', 'sent past the clouds'], broken: ['Crushed', 'finished with one heavy blow'] }
export const GOAL: Record<string, string> = { well: 'Well', crown: 'The Crown', shrine: 'Shrine', camp: 'Golem camp', anvil: 'Anvil', titan: 'The Titan' }
export const MULTI = ['', '', 'Double', 'Triple', 'Rampage', 'Unstoppable']
/** Shown while you wait to come back, by how you fell. */
export const TIPS: Record<string, string[]> = {
  ring: ['Thrown over the edge? Steer back, jump again, and aim for the lip. Ledges catch you by themselves.', 'Save your dodge for the way home, not the way out.'],
  abyss: ['Keep one jump in hand near the drop.', 'The ledge arrow shows the nearest way back whenever you are out over nothing.'],
  shatter: ['About to hit a wall? Press jump as you touch it to spring off unharmed.', 'Fight with open ground behind you, not stone.'],
  sky: ['Hold toward the ground while you fly. Your own steering counts.', 'High vitality keeps you low. Heal before you brawl.'],
  broken: ['When your bar cracks, one heavy blow ends it. Back off and let it mend.', 'A cracked foe flashes white. That is your moment.'],
  any: ['Every blow throws harder the less vitality is left.', 'Slide down slopes to gather speed, then jump to keep it.', 'Friends can hit you back to safety. So can you.', 'Energy comes back faster when you land blows.'],
}
export const LOADING = ['Every blow throws harder the less vitality is left.', 'Walls are weapons. Knock someone into one.', 'The wells pay while you hold them. Visit often.', 'Wind spirals lift you. Jump at the top for more.', 'The Titan kneels to the squad that hurts it most.', 'Press jump as you hit a wall to spring off it.']
/** Small lessons, shown when they would help; `{x}` is replaced by the right key. */
export const HINTS: Record<string, string> = {
  ult: 'Your ultimate is ready. Press {r}.', frail: 'You are cracked. One heavy blow ends you. Get clear.', ripe: 'That foe is cracked. Hit hard.',
  home: 'Get back. Follow the arrow and jump.', tech: 'Flying at a wall? {jump} as you touch it.',
}
/** The side card of a first match: what to do, and why it matters. */
export const COACH: Record<string, Hint> = {
  go: ['Run to {at}', 'Follow the bright marker. Most points after thirty minutes wins, and wells are where points begin.'],
  hold: ['Stand in the ring', 'It fills with your colour. A well you hold pays your squad a point every six seconds, even while you are away.'],
  strike: ['Strike a foe', 'Blows drain the bar over their head. The emptier it is, the farther they fly.'],
  arts: ['Use your abilities', 'They cost energy, the blue bar. Landing blows brings it back.'],
  air: ['Jump, then jump again', 'The second jump, in the air, is how you come home when someone throws you.'],
  ko: ['Knock someone out', 'Wear them down, then hit them off an edge or into stone. Every knock-out pays six points, and up to ten while your squad is behind.'],
  camp: ['Break a golem camp', 'Five points, and everyone in your squad grows stronger.'],
  relic: ['Choose a relic', 'You get three in a match, and each one lasts to the end.'],
  crown: ['Take the Crown', 'It opens for about a minute, each time in a new place. While only your squad stands in it, it pays a point every second.'],
  shrine: ['Claim the shrine', 'Hold its ring for a few seconds. Six points, and a blessing for your whole squad.'],
  titan: ['Bring down the Titan', 'Twenty points for each third you break, sixty for the last. Then it fights for you.'],
  ult: ['Your ultimate is ready', 'It fills as you fight. Save it for when two foes stand together, or to turn a lost fight.'],
}
/** Why the score just moved. */
export const WHY: Record<string, string> = { wells: 'Wells', 'knock-outs': 'Knock-out', camps: 'Golem camp', crown: 'Crown', shrines: 'Shrine', titan: 'Titan', elders: 'Elder Golem' }
export const WHY_LONG: [string, string, string][] = [['wells', 'Wells', '1 every 6 seconds each'], ['knock-outs', 'Knock-outs', '6 each, more from behind'], ['crown', 'Crown', '1 a second alone in it'], ['camps', 'Golem camps', '5 each'], ['shrines', 'Shrines', '6 and a blessing'], ['elders', 'Elder Golems', '16 each'], ['titan', 'Titan', '20 a third, 60 to take it; half the second time']]
export type Dev = 'keys' | 'pad' | 'touch'
export const KEYS: Record<Dev, Record<string, string>> = {
  keys: { move: 'W A S D', forward: 'W', back_: 'S', left: 'A', right: 'D', look: 'Mouse', basic: 'LMB', alt: 'RMB', q: 'Q', e: 'E', r: 'R', shift: 'Shift', jump: 'Space', crouch: 'Ctrl', dodge: 'C', use: 'F', relic: 'X', board: 'Tab', pause: 'Esc', ok: 'Enter', back: 'Esc' },
  pad: { move: 'Left stick', look: 'Right stick', basic: 'RT', alt: 'LT', q: 'LB', e: 'RB', r: 'Y', shift: 'X', jump: 'A', crouch: 'L3', dodge: 'B', use: 'Right', relic: 'Up', board: 'View', pause: 'Menu', ok: 'A', back: 'B' },
  touch: { move: 'Left thumb', look: 'Right thumb', basic: 'Strike', alt: '', q: '', e: '', r: '', shift: '', jump: 'Jump', crouch: 'Slide', dodge: 'Dodge', use: 'Use', relic: '', board: '', pause: '', ok: '', back: '' },
}
/** Name on the key cap, what it does, and the action it can be given to (none: it stays). */
export const ACTIONS: [string, string, string?][] = [['look', 'Look'], ['forward', 'Run forward', 'forward'], ['back_', 'Run back', 'back'], ['left', 'Run left', 'left'], ['right', 'Run right', 'right'], ['jump', 'Jump, and again in the air', 'jump'], ['crouch', 'Crouch, and slide at a run', 'crouch'], ['dodge', 'Dodge', 'dodge'], ['basic', 'Strike', 'attack'], ['q', 'First ability', 'q'], ['alt', 'Second ability', 'alt'], ['e', 'Third ability', 'e'], ['shift', 'Movement ability', 'shift'], ['r', 'Ultimate', 'r'], ['use', 'Use', 'use'], ['relic', 'Wake relic', 'relic'], ['board', 'Scores'], ['pause', 'Pause']]

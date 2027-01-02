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
    trait: ['Two Hands', 'Strike with ice, then stone. Chilled foes crack for far more.'],
    basic: ['Arc Lash', 'Hold a fork of green lightning on a foe. Up close, it becomes your fists.'], alt: ['Rime Fan', 'Throw five ice shards in a fan. They chill whoever they cut.'],
    q: ['Boulder', 'Tear a rock from the ground and hurl it. Hit it again in flight to send it faster.'], e: ['Pillar', 'Raise stone under your feet, a friend or a foe. It throws them, then stands as a wall.'],
    shift: ['Ice Slide', 'Lay a ribbon of ice and ride it. Your speed is yours to keep.'], r: ['Titan’s Hand', 'A stone hand breaks the earth, seizes a foe, and throws them where you look.'],
  },
  vane: {
    name: 'Vane', role: 'Lightning Runner', el: 'bolt', hue: '#58d6ff', diff: 2, stats: [3, 5, 4, 1],
    lore: 'Nobody has caught him yet. He finds that very funny.',
    trait: ['Overdrive', 'Slide farther and faster than anyone. Every slide charges your next shot.'],
    basic: ['Twin Arc Pistols', 'Three quick shots to a pull. Keep your distance and keep them busy.'], alt: ['Slipstream Pylon', 'Plant a booster. Anyone who crosses it is thrown up and onward.'],
    q: ['Ricochet Bolas', 'A tethered disc that banks off walls and ties up the first foe it finds.'], e: ['Phase Dash', 'Blink a short way in any direction. Your speed comes with you.'],
    shift: ['Sidestep', 'A quick burst of speed, on the ground or in the air.'], r: ['Mach Cleave', 'Become a comet. The faster you were running, the farther they fly.'],
  },
  bastion: {
    name: 'Bastion-09', role: 'Gravity Anchor', el: 'steel', hue: '#ffb054', diff: 1, stats: [5, 1, 2, 5],
    lore: 'Built to hold a bridge. The bridge is long gone. He is still holding.',
    trait: ['Rooted Plating', 'Shrug off part of every blow. Crouch to plant your feet.'],
    basic: ['Seismic Maul', 'Three wide swings, each heavier than the last.'], alt: ['Bulwark', 'Raise a wall of crystal. Knock someone into it and they shatter.'],
    q: ['Harpoon', 'Haul a foe to your feet, or reel a falling friend back home.'], e: ['Thruster Surge', 'Drop your shoulder and barge through anyone in the way.'],
    shift: ['Brace Step', 'A short, heavy lunge that is hard to stop.'], r: ['Singularity Dome', 'Triple the pull of the earth. Nobody inside stays in the air.'],
  },
  sera: {
    name: 'Sera', role: 'Stormweaver', el: 'water', hue: '#4df0cf', diff: 3, stats: [3, 4, 4, 1],
    lore: 'The river taught her to move. The storm taught her to decide.',
    trait: ['Featherfall', 'Hold jump in the air to glide.'],
    basic: ['Tide Blades', 'Crescents of water that pierce, and curve to follow your aim.'], alt: ['Turn the Wind', 'Foes in flight go where you point. Friends run faster.'],
    q: ['Zephyr Orb', 'Send out an orb of wind. It drags foes toward it.'], e: ['Updraft', 'A column of wind, straight up, for anyone who steps in.'],
    shift: ['Ripple', 'Slip aside on a swell of water.'], r: ['Tempest Eye', 'Pull everyone into the storm, hold them there, and blow them apart.'],
  },
  kael: {
    name: 'Kael', role: 'Comet Fist', el: 'fire', hue: '#ff8a3c', diff: 2, stats: [5, 4, 1, 3],
    lore: 'He fell from the sky once and liked how it felt.',
    trait: ['Kindling', 'Hits on airborne foes light your fists. At three, your next ability burns.'],
    basic: ['Cinder Fists', 'Punch, punch, kick. Jump in the middle for a flying knee.'], alt: ['Ember Guard', 'Take a blow on your guard and give back a worse one.'],
    q: ['Fissure', 'Split the ground ahead and pop foes into the air.'], e: ['Skyhook', 'Throw a line to any stone. Swing, steer, let go.'],
    shift: ['Flare Step', 'A hot burst of speed, on the ground or in the air.'], r: ['Comet Drop', 'Up, aim, and down. Meet someone on the way for a true spike.'],
  },
}
export const KIND_NAME: Record<Kind, string> = { wren: 'Wren', vane: 'Vane', bastion: 'Bastion-09', sera: 'Sera', kael: 'Kael', golem: 'Golem', titan: 'The Titan' }
export const EL_HUE: Record<Element, string> = { stone: '#d9b98a', ice: '#9fe6ff', bolt: '#6cd8ff', aether: '#7dff9e', wind: '#c8ffe9', water: '#5fd8ff', fire: '#ff9140', steel: '#ffcf8a', void: '#c58bff' }

export type RelicText = { name: string; line: string; tier: 1 | 2 | 3; active?: boolean }
export const RELIC: Record<string, RelicText> = {
  quicksilver: { name: 'Quicksilver Greaves', line: 'Slides run faster, and your second jump climbs higher.', tier: 1 },
  lead: { name: 'Titan-Lead Core', line: 'You are much heavier. Blows throw you less far.', tier: 1 },
  sash: { name: 'Windrunner Sash', line: 'Carve harder through the air and ride the wind faster.', tier: 1 },
  feather: { name: 'Feather Ballast', line: 'The ground calls to you a little less.', tier: 1 },
  shatterprism: { name: 'Shatterprism Gauntlet', line: 'Foes shatter on walls sooner, and every slam bursts outward.', tier: 2 },
  gale: { name: 'Gale-Rebound Cloak', line: 'A second dodge in the air. Kicking off a wall heals you.', tier: 2 },
  recoil: { name: 'Recoil Mantle', line: 'Whoever strikes you up close is thrown back by part of the blow.', tier: 2 },
  twinstar: { name: 'Twin-Star Anklets', line: 'One more jump.', tier: 2 },
  meteor: { name: 'Meteor Crown', line: 'Downward blows hit far harder, and time slows for the clean ones.', tier: 3 },
  zeropoint: { name: 'Zero-Point Heart', line: 'Wake it to heal at once and throw everyone near you away.', tier: 3, active: true },
  horizon: { name: 'Event Horizon Knuckle', line: 'Your blows throw farther, and give back some of what they take.', tier: 3 },
  engine: { name: 'Perpetual Engine', line: 'The faster you move, the faster your abilities return.', tier: 3 },
}
export const MAP: Record<MapId, { name: string; line: string; when: string; size: 1 | 2 | 3 }> = {
  crest: { name: 'Titan’s Crest', line: 'A high meadow between a buried giant’s ribs, with nothing but cloud below.', when: 'Late morning', size: 3 },
  hollow: { name: 'Moonhollow', line: 'A cold ravine where two stone hands hold up a star.', when: 'Night', size: 2 },
  range: { name: 'Proving Ground', line: 'A quiet corner of the Crest, and some patient dummies.', when: 'Any time you like', size: 1 },
}
export const MODE: Record<ModeId, { name: string; line: string; facts: string[] }> = {
  war: { name: 'War for the Crest', line: 'Thirty minutes. Hold the wells, take the Crown, wake the Titan. The clock runs out; the points decide.', facts: ['30 minutes', '2 squads', '3 acts'] },
  range: { name: 'Proving Ground', line: 'No clock and no score. Learn what your hands can do.', facts: ['No clock', 'Lessons', 'Dummies'] },
}
export const TIER: Record<Tier, Hint> = { 0: ['Initiate', 'They miss, and they forgive.'], 1: ['Challenger', 'They read you, and they work together.'], 2: ['Grandmaster', 'They will hunt you off the edge.'] }
export const ACT: Record<1 | 2 | 3, Hint> = { 1: ['Claim', 'Hold the wells. Break the golem camps.'], 2: ['Awakening', 'The Crown opens. Be the last one standing in it.'], 3: ['Titanfall', 'The Titan wakes. Whoever fells it commands it.'] }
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
export const LOADING = ['Every blow throws harder the less vitality is left.', 'Walls are weapons. Knock someone into one.', 'The wells pay while you hold them. Visit often.', 'Wind spirals lift you. Jump at the top for more.', 'The Titan fights for whoever lands the last blow.', 'Press jump as you hit a wall to spring off it.']
/** Small lessons, shown when they would help; `{x}` is replaced by the right key. */
export const HINTS: Record<string, string> = {
  move: '{move} to run. {look} to look around.', jump: '{jump} to jump. Press it again in the air.', slide: 'Hold {crouch} while running to slide.', strike: '{basic} to strike. Three blows make a chain.',
  abilities: '{q} {e} {alt} are your abilities. They spend energy.', well: 'Stand in the glowing ring to claim a well.', ult: 'Your ultimate is ready. Press {r}.', frail: 'You are cracked. One heavy blow ends you. Get clear.', ripe: 'That foe is cracked. Hit hard.',
  home: 'Get back. Follow the arrow and jump.', tech: 'Flying at a wall? {jump} as you touch it.', relic: 'Pick a relic. It lasts the whole match.', crown: 'The Crown is open. Hold it for points.', titan: 'The Titan is awake. Help bring it down.',
}
export type Dev = 'keys' | 'pad' | 'touch'
export const KEYS: Record<Dev, Record<string, string>> = {
  keys: { move: 'W A S D', look: 'Mouse', basic: 'LMB', alt: 'RMB', q: 'Q', e: 'E', r: 'R', shift: 'Shift', jump: 'Space', crouch: 'Ctrl', use: 'F', relic: 'X', board: 'Tab', pause: 'Esc', ok: 'Enter', back: 'Esc' },
  pad: { move: 'Left stick', look: 'Right stick', basic: 'RT', alt: 'LT', q: 'LB', e: 'RB', r: 'Y', shift: 'B', jump: 'A', crouch: 'L3', use: 'X', relic: 'Up', board: 'View', pause: 'Menu', ok: 'A', back: 'B' },
  touch: { move: 'Left thumb', look: 'Right thumb', basic: 'Strike', alt: '', q: '', e: '', r: '', shift: '', jump: 'Jump', crouch: 'Slide', use: 'Use', relic: '', board: '', pause: '', ok: '', back: '' },
}
export const ACTIONS: [string, string][] = [['move', 'Move'], ['look', 'Look'], ['basic', 'Strike'], ['alt', 'Second ability'], ['q', 'First ability'], ['e', 'Third ability'], ['shift', 'Dodge or slide ability'], ['r', 'Ultimate'], ['jump', 'Jump, and again in the air'], ['crouch', 'Crouch, slide, drop'], ['use', 'Use'], ['relic', 'Wake relic'], ['board', 'Scores'], ['pause', 'Pause']]

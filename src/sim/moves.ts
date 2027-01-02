// When each act does its work. Animators, effects and the interface key to the same numbers, so they live here as plain data.
import type { Act, Element, Hero, Kind } from '../core/types'
/** Ticks: `w` the blow lands or the thing leaves the hand; `c` the tail may be cut short by an ability, dodge or jump; `k` the next of a string may begin; `n` the body is its own again. `free` is how much running speed is kept. */
export type Move = { w: number; c: number; k: number; n: number; free: number; cd: number; cost: number; el: Element; name: string; text: string }
const M = (w: number, c: number, n: number, free: number, el: Element, cd = 0, cost = 0, name = '', text = '', k = n): Move => ({ w, c, k, n, free, cd, cost, el, name, text })
/** A blow of a string: [windup, cut, chain, length, freedom, element]. */
const S = (...a: [number, number, number, number, number, Element][]) => a.map(([w, c, k, n, f, el]) => M(w, c, n, f, el, 0, 0, '', '', k))
type Kit = { basic: Move[] } & Partial<Record<Exclude<Act, 'basic'>, Move>>
const SLAM = M(34, 99, 66, 0.05, 'stone'), SWEEP = M(26, 99, 56, 0.05, 'stone'), ROAR = M(20, 99, 60, 0.05, 'void'), BEAM = M(36, 99, 120, 0.05, 'void')
const SHARED = { dodge: M(1, 10, 15, 0, 'wind'), mantle: M(8, 99, 8, 0, 'stone'), tech: M(0, 5, 14, 1, 'wind') }
export const MOVES: Record<Kind, Kit> = {
  wren: {
    basic: S([4, 6, 12, 17, 0.6, 'ice'], [4, 6, 12, 17, 0.6, 'stone'], [6, 9, 25, 29, 0.45, 'stone']),
    beam: M(3, 3, 11, 0.85, 'aether', 0, 0, 'Aether Arc', 'Hold for lightning that leaps to whoever you look at, and on to their neighbour. Up close it becomes fists.'),
    alt: M(6, 10, 22, 0.75, 'ice', 3.5, 12, 'Ice Shards', 'A fan of ice. Five splinters freeze a body where it stands; frozen things fly further.'),
    q: M(9, 13, 24, 0.6, 'stone', 6.5, 22, 'Boulder', 'Hurls a boulder. Strike it again, with fist, lightning, slide or Q, and it flies harder each time.'),
    e: M(4, 9, 18, 0.5, 'stone', 6.5, 22, 'Pillar', 'Stone bursts up under the foe you look at, or under your own feet, and stands as a wall to break bodies on.'),
    shift: M(2, 8, 56, 0, 'ice', 5, 15, 'Ice Slide', 'Ride a ribbon of ice and sweep legs on the way. Hold to go on, jump to fly off it.'),
    r: M(18, 24, 40, 0.3, 'stone', 1, 0, "Titan's Hand", 'A giant hand of stone takes hold of everyone there. Aim, then strike to hurl them.'),
  },
  vane: {
    basic: S([2, 2, 21, 22, 0.9, 'bolt'], [2, 2, 21, 22, 0.9, 'bolt'], [2, 2, 21, 22, 0.9, 'bolt']),
    alt: M(12, 15, 26, 0.5, 'bolt', 5, 15, 'Rail Shot', 'One piercing shot. Charge won by sliding makes it ruinous.'),
    q: M(8, 12, 20, 0.85, 'bolt', 6, 20, 'Arc Bolas', 'Banks off three walls and holds whoever it winds round.'),
    e: M(8, 12, 20, 0.9, 'wind', 10, 22, 'Booster Pylon', 'A pad that throws friends where they were going, and foes off their feet.'),
    shift: M(2, 7, 9, 0, 'bolt', 5, 14, 'Phase Dash', 'Eleven metres in a blink, with all your speed kept.'),
    r: M(10, 99, 52, 0, 'bolt', 1, 0, 'Mach Cleave', 'A comet of a dash. The faster you came, the harder it lands.'),
  },
  bastion: {
    basic: S([9, 13, 21, 28, 0.5, 'steel'], [9, 13, 21, 28, 0.5, 'steel'], [10, 15, 36, 40, 0.4, 'stone']),
    alt: M(11, 16, 32, 0.3, 'stone', 4.5, 15, 'Heave', 'A scooping blow that lifts. In the air, a dive that shakes the ground.'),
    q: M(10, 15, 34, 0.3, 'steel', 7, 20, 'Harpoon', 'Hauls a foe to you, or a falling friend home.'),
    e: M(14, 19, 30, 0.15, 'stone', 10, 25, 'Crystal Wall', 'A wall to shield, block or break bodies on.'),
    shift: M(2, 14, 26, 0, 'steel', 6, 16, 'Barge', 'Shoulder first, and nothing light will stop you.'),
    r: M(16, 24, 38, 0.2, 'void', 1, 0, 'Singularity Dome', 'Foes in the air are dashed down; for a while nobody of theirs can fly.'),
  },
  sera: {
    basic: S([5, 7, 16, 20, 0.88, 'water'], [5, 7, 16, 20, 0.88, 'water'], [6, 8, 25, 28, 0.8, 'water']),
    alt: M(6, 10, 20, 0.85, 'wind', 6, 18, 'Deflect', 'Turns shots, and bodies in flight, to where you look. Friends nearby run quicker.'),
    q: M(8, 12, 20, 0.85, 'water', 5, 18, 'Tide Orb', 'Floats where you send it, drawing foes in. Your other arts can start from it.'),
    e: M(5, 9, 14, 0.9, 'wind', 7, 20, 'Updraft', 'A column of wind that lifts anyone, sixteen metres high.'),
    shift: M(2, 9, 12, 0, 'wind', 5, 14, 'Slipstream', 'A light, long dash that opens the silks again.'),
    r: M(14, 20, 34, 0.3, 'wind', 1, 0, 'Tempest Eye', 'Everyone near the orb is drawn into the eye, held, and flung.'),
  },
  kael: {
    basic: S([4, 6, 11, 15, 0.6, 'fire'], [4, 6, 11, 15, 0.6, 'fire'], [5, 8, 24, 27, 0.5, 'fire']),
    knee: M(4, 8, 24, 0.9, 'fire'), riposte: M(4, 10, 24, 0.1, 'fire'),
    alt: M(1, 27, 36, 0.25, 'fire', 5, 12, 'Ember Guard', 'Catches any blow and answers it at once.'),
    q: M(8, 12, 26, 0.2, 'fire', 6, 20, 'Fissure', 'A crack of fire that runs along the ground and pops them up.'),
    e: M(2, 99, 9999, 0, 'fire', 6, 14, 'Grapple', 'A burning line to swing on. Let go at the low point and fly.'),
    shift: M(2, 8, 12, 0, 'fire', 5, 15, 'Flame Step', 'A dash that scorches whoever it passes and feeds the fire.'),
    r: M(18, 999, 150, 0, 'fire', 1, 0, 'Comet Drop', 'Up, a breath, and down like a stone on whoever you look at.'),
  },
  golem: { basic: S([26, 99, 99, 56, 0.05, 'stone']), slam: SLAM, sweep: SWEEP, roar: ROAR, beam: BEAM },
  titan: { basic: S([26, 99, 99, 56, 0.05, 'stone']), slam: M(54, 999, 96, 0.05, 'stone'), sweep: M(30, 999, 64, 0.05, 'stone'), roar: M(30, 999, 80, 0.05, 'void'), beam: M(40, 999, 126, 0.05, 'void') },
}
const NONE = M(0, 0, 0, 1, 'aether')
export const moveOf = (kind: Kind, act: Act, seq = 0): Move => act === '' ? NONE : act === 'basic' ? MOVES[kind].basic[Math.min(seq, MOVES[kind].basic.length - 1)] : (MOVES[kind][act] ?? (SHARED as Record<string, Move>)[act] ?? NONE)
/** For the hero screen. */
export const HERO_INFO: Record<Hero, { title: string; line: string; role: string }> = {
  wren: { title: 'The Titanwright', line: 'Raises the earth, rides the ice, and calls the hand that once shaped both.', role: 'Combos and terrain' },
  vane: { title: 'The Lightning Runner', line: 'Speed is charge, and charge is everything.', role: 'Speed and range' },
  bastion: { title: 'The Standing Wall', line: 'Stands where others fall, and fetches them back.', role: 'Strength and rescue' },
  sera: { title: 'The Tide Dancer', line: 'Never where the blow lands; always where it sends you.', role: 'Control and flight' },
  kael: { title: 'The Ember Fist', line: 'One more step in. Always one more step in.', role: 'Close combat' },
}
export const RUN: Record<Kind, number> = { wren: 8.7, vane: 9.4, bastion: 7.7, sera: 8.4, kael: 9.2, golem: 4.4, titan: 2.8 }
/** How hard each pushes itself about in the air. */
export const AIR: Record<Kind, number> = { wren: 31, vane: 34, bastion: 22, sera: 31, kael: 30, golem: 8, titan: 4 }

import type { Bus } from './mix'
/** How a sound is treated. near/far in metres; gain in dB over its mastered level; send is its share of room; sway its spread of pitch and level; most at once; gap seconds before it may sound again; prio decides who yields when all voices are busy. */
export type Cue = { bus: Bus; gain: number; near: number; far: number; send: number; sway: number; most: number; gap: number; prio: number }
const C = (bus: Bus, near: number, far: number, send: number, prio: number, most = 4, gap = 0.03, sway = 0.07, gain = 0): Cue => ({ bus, near, far, send, prio, most, gap, sway, gain })
const FX = C('fx', 7, 90, 0.16, 4), NONE = C('fx', 7, 90, 0.16, 4)
/** By name, or by the part before the first underscore. */
const T: Record<string, Cue> = {
  step: C('fx', 4, 32, 0.06, 1, 5, 0.05, 0.12), jump: C('fx', 5, 40, 0.06, 2), airjump: C('fx', 5, 45, 0.1, 2), walljump: C('fx', 5, 45, 0.1, 2), land: C('fx', 5, 50, 0.1, 2), land_hard: C('fx', 8, 80, 0.2, 4), dodge: C('fx', 5, 45, 0.08, 3), mantle: C('fx', 4, 35, 0.06, 2),
  slide: C('fx', 4, 40, 0.06, 2, 3), wind: C('fx', 7, 90, 0.2, 4), wind_rush: C('amb', 4, 30, 0, 3, 1, 0, 0), rail: C('fx', 5, 60, 0.15, 3, 3), skybolt: C('fx', 16, 200, 0.4, 8, 2), kindle: C('fx', 20, 300, 0.3, 6, 2), sleeps: C('fx', 16, 120, 0.3, 5, 2), gale: C('amb', 60, 900, 0, 5, 1), moontide: C('amb', 60, 900, 0, 5, 1), boon: C('ui', 9, 90, 0.2, 6, 1, 0.5, 0),
  hit: C('fx', 8, 85, 0.12, 6, 5, 0.025), hit_finish: C('fx', 12, 150, 0.3, 8, 2), launch: C('fx', 8, 80, 0.15, 4, 3), boom: C('fx', 10, 120, 0.1, 6, 2, 0.12),
  stone: C('fx', 8, 95, 0.18, 5), ice: C('fx', 8, 90, 0.2, 5), bolt: C('fx', 8, 110, 0.2, 5, 4), aether: C('fx', 8, 100, 0.25, 5), water: C('fx', 8, 90, 0.16, 5), fire: C('fx', 8, 95, 0.16, 5), steel: C('fx', 8, 110, 0.22, 5), void: C('fx', 9, 110, 0.25, 5),
  wall_hit: C('fx', 9, 100, 0.25, 6, 3), shatter: C('fx', 14, 190, 0.4, 9, 2, 0.1), bounce: C('fx', 6, 60, 0.1, 3), tech: C('fx', 7, 60, 0.15, 5), broken: C('fx', 9, 90, 0.25, 7, 2), parry: C('fx', 11, 120, 0.35, 8, 2), deflect: C('fx', 8, 85, 0.2, 6),
  ko: C('fx', 18, 260, 0.35, 9, 2, 0.15, 0.03), ko_sky: C('fx', 20, 260, 0.35, 8, 2), ko_abyss: C('fx', 18, 220, 0.4, 8, 2), rescue: C('fx', 9, 90, 0.25, 7), heal: C('fx', 5, 45, 0.15, 3, 2, 0.4), spawn: C('fx', 7, 70, 0.25, 4), geyser: C('fx', 8, 90, 0.2, 5), hook: C('fx', 6, 60, 0.12, 4),
  level: C('ui', 6, 60, 0.15, 5, 1, 0.5, 0), relic: C('ui', 8, 80, 0.25, 6, 1, 0.5, 0), tell: C('fx', 10, 90, 0.15, 7, 2), dry: C('ui', 5, 30, 0, 2, 1, 0.25, 0.02), freeze: C('fx', 8, 80, 0.2, 6, 2),
  wren: FX, vane: FX, bast: C('fx', 8, 100, 0.18, 5), sera: FX, kael: FX, vane_shot: C('fx', 7, 90, 0.14, 4, 5), wren_hand: C('fx', 16, 200, 0.4, 9, 2), wren_hurl: C('fx', 14, 170, 0.35, 8, 2), vane_cleave: C('fx', 16, 220, 0.4, 9, 2), vane_rail: C('fx', 12, 170, 0.35, 8, 2), bast_dome: C('fx', 18, 200, 0.35, 9, 2), sera_tempest: C('fx', 16, 200, 0.35, 9, 2), kael_impact: C('fx', 18, 240, 0.4, 9, 2), kael_leap: C('fx', 12, 140, 0.25, 8, 2),
  golem: C('fx', 9, 90, 0.2, 5), titan: C('fx', 30, 320, 0.4, 8, 3), titan_step: C('fx', 24, 240, 0.3, 6, 3), cliff: C('fx', 30, 320, 0.45, 9, 2), well: C('fx', 7, 40, 0.1, 2, 3, 0, 0), crown: C('fx', 9, 70, 0.15, 4, 1, 0, 0), shard: C('fx', 5, 30, 0.12, 2, 3, 0.05, 0.02), camp: C('fx', 14, 120, 0.3, 6), thunder: C('amb', 60, 900, 0.1, 5, 2),
  amb: C('amb', 10, 900, 0, 3, 2, 0, 0), far: C('amb', 60, 900, 0.5, 3, 2), gust: C('amb', 60, 900, 0, 3, 2), ui: C('ui', 9, 90, 0, 6, 2, 0.04, 0.015), say: C('voice', 9, 75, 0.12, 8, 2, 0.1, 0), herald: C('voice', 9, 900, 0.1, 10, 1, 0.1, 0), cue: C('music', 9, 900, 0, 10, 1, 1, 0),
}
const UI = new Set(['hover', 'click', 'back', 'hero', 'lock', 'error', 'open', 'count', 'begin', 'ready', 'ultready', 'hitmark', 'heart', 'offer', 'bell', 'gain', 'loss', 'taken', 'lost', 'contest'])
const SAY = new Set(['wren.', 'vane.', 'bast.', 'sera.', 'kael.']), kept = new Map<string, Cue>()
const find = (n: string): Cue => T[n] ?? (n.startsWith('herald.') ? T.herald : n.includes('.') && SAY.has(n.slice(0, 4) + '.') ? T.say : UI.has(n) ? T.ui : n.startsWith('crest') || n.startsWith('hollow') ? T.cue : (T[n.split('_')[0]] ?? NONE))
export const CUES = (n: string): Cue => { let c = kept.get(n); if (!c) kept.set(n, (c = find(n))); return c }

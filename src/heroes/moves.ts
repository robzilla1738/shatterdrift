import type { Act, Kind } from '../core/types'
import { moveOf } from '../sim/moves'
// Which clip plays for which act, and where in it the blow lands. `w` and `n` are the rules' own ticks (windup, whole length): the clip is stretched so that the hand is where the rules say it is.
export type Play = { clip: string; /** Second in the clip when it lands. */ hit: number; /** Last useful second. */ end: number; w: number; n: number; /** Legs take part while standing. */ legs: boolean; loop?: boolean; /** Turns with the aim. */ aim: number }
const P = (clip: string, hit: number, end: number, w: number, n: number, aim = 0.8, legs = true, loop = false): Play => ({ clip, hit, end, w, n, aim, legs, loop })
const FISTS = [P('fist_0', 0.1, 0.36, 4, 17), P('fist_1', 0.1, 0.38, 4, 17), P('fist_2', 0.135, 0.56, 6, 29, 0.5)]
const SHARED: Partial<Record<Act, Play[]>> = { dodge: [P('dash_f', 0.03, 0.3, 1, 15, 0)], mantle: [P('climb', 0.06, 0.24, 4, 9, 0)], tech: [P('tuck', 0.1, 0.3, 2, 14, 0)], basic: FISTS, alt: [P('push', 0.09, 0.36, 6, 22)], q: [P('throw', 0.5, 1.1, 9, 24)], e: [P('pillar', 0.1, 0.42, 6, 20)], r: [P('seize', 0.305, 0.74, 18, 40)], shift: [P('dash_f', 0.03, 0.3, 2, 12, 0)], knee: [P('kick', 0.095, 0.44, 4, 24)], riposte: [P('fist_1', 0.1, 0.38, 4, 24)], beam: [P('beam', 0, 0.3667, 0, 22, 1, true, true)], slam: [P('fist_2', 0.135, 0.6, 34, 66)], sweep: [P('swing_a', 0.2, 0.43, 26, 56)], roar: [P('pillar', 0.16, 0.44, 20, 60)] }
const KITS: Partial<Record<Kind, Partial<Record<Act, Play[]>>>> = {
  wren: { beam: [P('beam', 0, 0.3667, 0, 22, 1, true, true)], alt: [P('fan', 0.115, 0.44, 6, 22)], q: [P('boulder', 0.15, 0.5, 9, 24), P('push', 0.09, 0.36, 5, 20)], e: [P('pillar', 0.1, 0.42, 4, 18, 0)], shift: [P('surf', 0, 1.2, 0, 72, 0, true, true)], r: [P('seize', 0.305, 0.74, 18, 40, 0.6)] },
  vane: { basic: [P('shoot', 0.05, 0.4, 2, 22, 1)], alt: [P('shoot', 0.05, 0.4, 12, 26, 1)], q: [P('throw', 0.5, 1.1, 8, 20)], e: [P('pillar', 0.055, 0.42, 8, 20)], r: [P('dash_f', 0.05, 0.3, 10, 52, 0)] },
  bastion: { basic: [P('swing_a', 0.2, 0.43, 9, 28), P('swing_b', 0.2, 0.43, 9, 28), P('swing_c', 0.25, 0.7, 10, 40)], alt: [P('swing_b', 0.2, 0.43, 11, 32)], q: [P('throw', 0.5, 1.1, 10, 34)], e: [P('pillar', 0.055, 0.42, 14, 30)], r: [P('fist_2', 0.135, 0.56, 16, 38, 0.3)] },
  sera: { basic: [P('fan', 0.115, 0.44, 5, 20, 1), P('push', 0.09, 0.36, 5, 20, 1), P('fist_2', 0.135, 0.56, 6, 28, 0.6)], alt: [P('fan', 0.115, 0.44, 6, 20)], q: [P('push', 0.09, 0.36, 8, 20)], e: [P('pillar', 0.1, 0.42, 5, 14, 0)], r: [P('pillar', 0.16, 0.42, 14, 34, 0)] },
  kael: { basic: [FISTS[0], FISTS[1], P('kick', 0.095, 0.44, 5, 27)], alt: [P('guard', 0.05, 0.7, 1, 36)], q: [P('fist_2', 0.135, 0.56, 8, 26, 0.3)], e: [P('push', 0.09, 0.36, 2, 24)], r: [P('fist_2', 0.135, 0.56, 18, 150, 0)] },
}
/** The rules' own numbers win over the ones written here. */
const timed = new Set<Play>()
export const playOf = (k: Kind, a: Act, seq: number): Play | null => { if (!a) return null; const s = KITS[k]?.[a] ?? SHARED[a]; if (!s) return null; const p = s[Math.min(seq, s.length - 1)]; if (!p.loop && !timed.has(p)) { const m = moveOf(k, a, seq); if (m && m.n > 0) { p.w = Math.max(1, Math.min(m.w, m.n - 1)); p.n = m.n } timed.add(p) } return p }
/** Standing still, choosing and winning. */
export const IDLE: Partial<Record<Kind, string>> = { bastion: 'sword_idle' }
export const SHOW: Partial<Record<Kind, string>> = { wren: 'pose_wren', kael: 'fold', vane: 'idle', bastion: 'sword_idle', sera: 'idle' }
export const WIN: Partial<Record<Kind, string>> = { wren: 'win_wren', vane: 'dance', kael: 'fold' }
/** Waiting in a fight. */
export const READY: Partial<Record<Kind, string>> = {}
/** Heroes with a clip file of their own, heroes/clips_<kind>.glb: its clips win over the shared ones. */
export const OWN = new Set<Kind>([])

import type { Act, Kind } from '../core/types'
import { moveOf } from '../sim/moves'
// Which clip plays for which act, and where in it the blow lands. `w` and `n` are the rules' own ticks (windup, whole length): the clip is stretched so that the hand is where the rules say it is.
export type Play = { clip: string; /** Second in the clip when it lands. */ hit: number; /** Last useful second. */ end: number; w: number; n: number; /** Legs take part while standing. */ legs: boolean; loop?: boolean; /** Turns with the aim. */ aim: number }
const P = (clip: string, hit: number, end: number, w: number, n: number, aim = 0.8, legs = true, loop = false): Play => ({ clip, hit, end, w, n, aim, legs, loop })
/** A clip drawn one frame to a tick. */
const T = (clip: string, w: number, n: number, aim = 0.8) => P(clip, w / 30, n / 30, w, n, aim)
const FISTS = [P('fist_0', 0.1, 0.36, 4, 17), P('fist_1', 0.1, 0.38, 4, 17), P('fist_2', 0.135, 0.56, 6, 29, 0.5)]
const SHARED: Partial<Record<Act, Play[]>> = { dodge: [P('dash_f', 0.03, 0.3, 1, 15, 0)], mantle: [P('climb', 0.06, 0.24, 4, 9, 0)], tech: [P('tuck', 0.1, 0.3, 2, 14, 0)], basic: FISTS, alt: [P('push', 0.09, 0.36, 6, 22)], q: [P('throw', 0.5, 1.1, 9, 24)], e: [P('pillar', 0.1, 0.42, 6, 20)], r: [P('seize', 0.305, 0.74, 18, 40)], shift: [P('dash_f', 0.03, 0.3, 2, 12, 0)], knee: [P('kick', 0.095, 0.44, 4, 24)], riposte: [P('fist_1', 0.1, 0.38, 4, 24)], beam: [P('beam', 0, 0.3667, 0, 22, 1, true, true)], slam: [P('fist_2', 0.135, 0.6, 34, 66)], sweep: [P('swing_a', 0.2, 0.43, 26, 56)], roar: [P('pillar', 0.16, 0.44, 20, 60)] }
const KITS: Partial<Record<Kind, Partial<Record<Act, Play[]>>>> = {
  wren: { beam: [P('beam', 0, 0.3667, 0, 22, 1, true, true)], alt: [P('fan', 0.115, 0.44, 6, 22)], q: [P('boulder', 0.15, 0.5, 9, 24), P('push', 0.09, 0.36, 5, 20)], e: [P('pillar', 0.1, 0.42, 4, 18, 0)], shift: [P('surf', 0, 1.2, 0, 72, 0, true, true)], r: [P('seize', 0.305, 0.74, 18, 40, 0.6)] },
  vane: { basic: [T('duo_0', 2, 22, 1), T('duo_1', 2, 22, 1), T('duo_0', 2, 22, 1)], alt: [T('lance_vane', 12, 26, 1)], q: [T('bolas_vane', 8, 20)], e: [T('pylon_vane', 8, 20, 0.5)], r: [T('mach_vane', 10, 52, 0)] },
  bastion: { basic: [P('swing_a', 0.2, 0.43, 9, 28), P('swing_b', 0.2, 0.43, 9, 28), P('swing_c', 0.25, 0.7, 10, 40)], alt: [P('swing_b', 0.2, 0.43, 11, 32)], q: [P('throw', 0.5, 1.1, 10, 34)], e: [P('pillar', 0.055, 0.42, 14, 30)], r: [P('fist_2', 0.135, 0.56, 16, 38, 0.3)] },
  sera: { basic: [P('blade_a', 0.24, 0.78, 5, 20, 1), P('blade_b', 0.24, 0.78, 5, 20, 1), P('blade_c', 0.32, 0.95, 6, 28, 0.6)], alt: [P('deflect', 0.24, 0.9, 6, 20)], q: [P('orb', 0.35, 0.95, 8, 20)], e: [P('updraft', 0.27, 0.95, 5, 14, 0)], r: [P('tempest', 0.5, 1.3, 14, 34, 0)] },
  // Comet Drop runs in real time once the dive starts, so that the last ticks (the rules jump to 128 on touching ground) find the landing.
  kael: { basic: [P('k_left', 0.1, 0.34, 4, 15), P('k_right', 0.1, 0.36, 4, 15), P('k_kick', 0.125, 0.44, 5, 27, 0.4)], knee: [P('k_knee', 0.09, 0.4, 4, 24, 0.3)], riposte: [P('k_upper', 0.1, 0.44, 4, 24, 0.3)], alt: [P('k_guard', 0.035, 0.7, 1, 36, 0.5)], q: [P('k_fissure', 0.2, 0.62, 8, 26, 0)], e: [P('k_hook', 0.06, 0.3, 2, 24)], shift: [P('k_step', 0.035, 0.28, 2, 12, 0)], r: [P('k_comet', 0.3, 2.5, 18, 150, 0)] },
}
/** The rules' own numbers win over the ones written here. */
const timed = new Set<Play>()
export const playOf = (k: Kind, a: Act, seq: number): Play | null => { if (!a) return null; const s = KITS[k]?.[a] ?? SHARED[a]; if (!s) return null; const p = s[Math.min(seq, s.length - 1)]; if (!p.loop && !timed.has(p)) { const m = moveOf(k, a, seq); if (m && m.n > 0) { p.w = Math.max(1, Math.min(m.w, m.n - 1)); p.n = m.n } timed.add(p) } return p }
/** Standing still, choosing and winning. */
export const IDLE: Partial<Record<Kind, string>> = { bastion: 'sword_idle' }
export const SHOW: Partial<Record<Kind, string>> = { wren: 'pose_wren', kael: 'pose_kael', vane: 'pose_vane', bastion: 'sword_idle', sera: 'pose_sera' }
export const WIN: Partial<Record<Kind, string>> = { sera: 'win_sera', wren: 'win_wren', vane: 'win_vane', kael: 'win_kael' }

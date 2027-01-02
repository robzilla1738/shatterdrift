// What a squad is after. Twice a second each side shares out the work of the map among whoever stands, minding what each is like and where the person they play with is going.
import type { Goal, Hero, V3 } from '../core/types'
import { type Body, type Sim, hero, living, rand } from './core'
import type { Beast } from './beasts'
import { type Round, round } from './bots_nav'
import { clamp, dist2, fdist2, put, v3 } from './vec'

export type Job = 'hunt' | 'hold' | 'beast' | 'wing' | 'mend'
/** Who someone is: `nerve` presses on when hurt, `greed` runs the goals, `loyal` keeps by a friend, `flair` slides, leaps and gambles. */
export type Nature = { nerve: number; greed: number; loyal: number; flair: number }
export type Mind = Nature & {
  job: Job; goal: number; who: number; /** Ticks spent on it. */ jobT: number
  foe: number; see: boolean; far: number; /** Where it wants to stand, the next step there, and how near is near enough. */ spot: V3; step: V3; stepT: number; slack: number; direct: boolean
  /** Presses for a while, then draws off for a while. */ easy: boolean; beat: number; lapse: number
  side: number; sideT: number; hopT: number; lowT: number; stuck: number; was: V3; free: V3; freeT: number
  yaw: number; pitch: number; wy: number; wp: number; ey: number; ep: number; look: V3; live: boolean
  hold: Int16Array; held: number
  cast: number; on: number; mark: V3; speed: number; tol: number; castT: number; rest: number; fire: boolean; after: number
  tech: number; hurt: boolean; seen: number; homeT: number; over: boolean; weight: number; /** What lies about its foe, and about itself. */ them: Round; me: Round; out: V3; /** The way to throw them. */ free2: V3; mate: number; dread: number; /** Ticks it has left a ripe foe to the person beside it. */ gift: number
}
const BENT: Record<Hero, [number, number, number, number]> = { wren: [0.6, 0.36, 0.5, 0.75], vane: [0.5, 0.7, 0.25, 0.85], bastion: [0.75, 0.7, 0.8, 0.25], sera: [0.35, 0.56, 0.8, 0.55], kael: [0.95, 0.42, 0.35, 0.65] }
export const mind = (): Mind => ({ nerve: 0.5, greed: 0.5, loyal: 0.5, flair: 0.5, job: 'hunt', goal: -1, who: -1, jobT: 0, foe: -1, see: false, far: 99, spot: v3(), step: v3(), stepT: 0, slack: 1.5, direct: true, easy: false, beat: 60, lapse: 300, side: 1, sideT: 0, hopT: 60, lowT: 0, stuck: 0, was: v3(), free: v3(), freeT: 0, yaw: 0, pitch: 0, wy: 0, wp: 0, ey: 0, ep: 0, look: v3(), live: false, hold: new Int16Array(11), held: 0, cast: 0, on: -1, mark: v3(), speed: 300, tol: 0.1, castT: 0, rest: 30, fire: false, after: 0, tech: 0, hurt: false, seen: 0, homeT: 0, over: false, weight: 0, them: round(), me: round(), out: v3(), free2: v3(), mate: -1, dread: -1, gift: 0 })
/** Rolls a character: mostly what suits the hero, partly chance. */
export function nature(m: Sim, f: Body, w: Mind) { const b = BENT[f.kind as Hero], r = () => (rand(m) - 0.5) * 0.5; w.nerve = clamp(b[0] + r(), 0.05, 1); w.greed = clamp(b[1] + r(), 0.05, 1); w.loyal = clamp(b[2] + r(), 0.05, 1); w.flair = clamp(b[3] + r(), 0.05, 1) }

/** Everyone as they were these last thirty-two ticks: minds see the past, as eyes and hands do. */
export const PAST = 32, KEEP = 7
type Lore = { snap: Float32Array; focus: [number, number]; /** How many press each fighter. */ press: Int8Array }
const lores = new WeakMap<object, Lore>()
export const loreOf = (m: Sim): Lore => { let l = lores.get(m); if (!l) lores.set(m, (l = { snap: new Float32Array(64 * PAST * KEEP), focus: [-1, -1], press: new Int8Array(64) })); return l }
export const past = (m: Sim, i: number, ago: number, p: V3, v: V3): boolean => { const s = loreOf(m).snap, o = (i * PAST + ((m.tick + 64 - ago) % PAST)) * KEEP; p.x = s[o]; p.y = s[o + 1]; p.z = s[o + 2]; v.x = s[o + 3]; v.y = s[o + 4]; v.z = s[o + 5]; return s[o + 6] > 0.5 }

/** Runs before the minds, every tick. */
export function council(m: Sim) {
  const L = loreOf(m), s = L.snap; for (const f of m.f) { const o = (f.idx * PAST + (m.tick % PAST)) * KEEP; s[o] = f.p.x; s[o + 1] = f.p.y; s[o + 2] = f.p.z; s[o + 3] = f.v.x; s[o + 4] = f.v.y; s[o + 5] = f.v.z; s[o + 6] = f.grounded ? 1 : 0 }
  if (m.mode === 'range' || m.phase === 'count') return
  if (m.tick % 10 === 0) { L.press.fill(0); for (const f of m.f) if (hero(f) && f.bot && living(f)) { const w = m.minds[f.idx] as Mind; if (w.foe >= 0 && !w.easy && w.far < 16) L.press[w.foe]++ } }
  if (m.tick % 30 === 0) { share(m, 0); share(m, 1) }
}
type Work = { job: Job; goal: number; who: number; p: V3; v: number; room: number; r: number }
const works: Work[] = Array.from({ length: 24 }, () => ({ job: 'hunt' as Job, goal: -1, who: -1, p: v3(), v: 0, room: 1, r: 5 }))
let W = 0
const AHEAD = v3(), /** By level, first for two a side or fewer, where one person is half a squad, then for three. */ MIND_OURS = [[11, 13, 7], [14, 16, 7]], MIND_THEIRS = [[-7, -12, 0], [-12, -14, 0]]
const offer = (job: Job, goal: number, who: number, p: V3, v: number, room: number, r: number) => { if (W >= works.length) return; const w = works[W++]; w.job = job; w.goal = goal; w.who = who; put(w.p, p); w.v = v; w.room = room; w.r = r }
function share(m: Sim, team: number) {
  const L = loreOf(m), ahead = AHEAD, late = m.rules?.surge ? 1.3 : 1; W = 0; let up = 0, foes = 0, you: Body | null = null; for (const f of m.f) if (hero(f) && living(f)) { if (f.team === team) { up++; if (!f.bot) you = f } else foes++ }
  if (!up) return
  // Where a person plays, friends mind the ground so that the fight may be theirs, and gentler foes come for the fight and leave more of the ground.
  let soul = -1, tier = 2; for (const f of m.f) if (hero(f)) { if (!f.bot) soul = f.team; else if (f.team === team) tier = f.tier } const mind = soul < 0 ? 0 : (soul === team ? MIND_OURS : MIND_THEIRS)[+(m.size > 2)][tier]
  const worth = (g: Goal, k: number) => { let near = 0; for (const o of m.f) if (hero(o) && living(o) && o.team !== team && fdist2(o.p, g.p) < (g.r + 7) ** 2) near++
    if (g.kind === 'crown') offer('hold', k, -1, g.p, 62 * late + mind, 3, g.r); else if (g.kind === 'shrine') offer('hold', k, -1, g.p, 44 + mind, near ? 2 : 1, g.r); else if (g.kind === 'well') { const hot = g.value > m.data.goals[k].value, mine = g.team === team; offer('hold', k, -1, g.p, (mine ? (near || g.hold * (team ? -1 : 1) < 0.95 ? 30 : hot ? 22  : 4) : hot ? 50 : 31) + (mine ? 0 : mind), near > 1 || hot ? 2 : 1, g.r) } }
  m.goals.forEach((g, k) => { if (g.open) worth(g, k) })
  for (const o of m.f) { if (hero(o) || !living(o) || o.team === team) continue
    if (o.kind === 'titan') offer('beast', -1, o.idx, o.p, o.team > 1 ? 66 : 18, 3, 9); else offer('beast', -1, o.idx, (m.minds[o.idx] as Beast).home, o.name[0] === 'E' ? 46 : 27 - (m.act - 1) * 4, o.name[0] === 'E' ? 3 : 1, 5) }
  // Someone to gather on: hurt, alone, close to us.
  let cx = 0, cz = 0; for (const f of m.f) if (hero(f) && living(f) && f.team === team) { cx += f.p.x / up; cz += f.p.z / up }
  let best = -1, top = -1e9; for (const o of m.f) { if (!hero(o) || !living(o) || o.team === team || o.safe > 30) continue; let pal = 30; for (const q of m.f) if (q !== o && hero(q) && living(q) && q.team === o.team) pal = Math.min(pal, Math.sqrt(dist2(q.p, o.p))); const v = (1 - o.hp / o.hpMax) * 26 - Math.hypot(o.p.x - cx, o.p.z - cz) * 0.7 + pal * 0.3 + (o.idx === L.focus[team] ? 9 : 0); if (v > top) { top = v; best = o.idx } }
  L.focus[team] = best; if (best >= 0) offer('hunt', -1, best, m.f[best].p, 24 + (up > foes ? 9 : 0), 2, 8)
  // Whoever plays beside a person watches where they go: one keeps by them, and what they are doing counts as being done.
  if (you) { ahead.x = you.p.x + you.v.x * 1.5; ahead.y = you.p.y; ahead.z = you.p.z + you.v.z * 1.5; for (let k = 0; k < W; k++) if (fdist2(ahead, works[k].p) < (works[k].r + 8) ** 2) { works[k].v += 14; if (works[k].room === 1) works[k].v -= 16 } offer('wing', -1, you.idx, you.p, you.hurtT < 2.5 && you.hp < you.hpMax * 0.5 ? 56 : m.size < 3 ? 30 : 38 + mind, 1, 5) }
  let left = 0
  for (const f of m.f) { if (!hero(f) || !f.bot || f.team !== team || !living(f)) continue; const w = m.minds[f.idx] as Mind, part = f.hp / f.hpMax // The badly hurt slip away to a quiet well of their own, and come back whole.
    if (w.job === 'mend' ? part < 0.72 && w.jobT < 900 : part < 0.38 - 0.28 * w.nerve && f.hurtT < 8) { let b = -1, t = 55; m.goals.forEach((g, k) => { if (g.kind !== 'well' || g.team !== team) return; let d = Math.sqrt(fdist2(g.p, f.p)); for (const o of m.f) if (hero(o) && living(o) && o.team !== team && fdist2(o.p, g.p) < 200) d += 30; if (d < t) { t = d; b = k } }); if (b >= 0) { if (w.job !== 'mend') w.jobT = 0; w.job = 'mend'; w.goal = b; w.who = -1; w.jobT += 30; continue } }
    left |= 1 << f.idx }
  for (let n = 0; left && n < 6; n++) {
    let who = -1, what = -1, t = -1e9
    for (let i = 0; i < m.f.length; i++) { if (!(left >> i & 1)) continue; const f = m.f[i], w = m.minds[i] as Mind, hurt = 1 - f.hp / f.hpMax
      for (let k = 0; k < W; k++) { const q = works[k]; if (q.room <= 0) continue
        let v = q.v - Math.sqrt(fdist2(q.p, f.p)) * 0.42; if (q.job === 'hold') v += (w.greed - 0.5) * 12; else if (q.job === 'hunt') v += (w.nerve - 0.5) * 12 - hurt * 12; else if (q.job === 'wing') v += (w.loyal - 0.5) * 26; else v -= hurt * 14
        if (q.job === w.job && q.goal === w.goal && q.who === w.who) v += w.jobT < 240 ? 11 : 5; if (v > t) { t = v; who = i; what = k } } }
    if (who < 0) break; const q = works[what], w = m.minds[who] as Mind; left &= ~(1 << who); q.room--; q.v -= 9; if (q.job === 'wing') q.v = -99
    if (w.job === q.job && w.goal === q.goal && w.who === q.who) w.jobT += 30; else { w.job = q.job; w.goal = q.goal; w.who = q.who; w.jobT = 0; w.stepT = 0 }
  }
}

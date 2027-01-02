// The rules of a match: wells, camps, knock-outs, levels, relics, respawn, three acts and a clock. What happens when is in acts.ts.
import { TICK, WILD, type Goal, type MatchEv, type V3 } from '../core/types'
import { type Body, type Sim, hero, living, rand, revive, tell } from './core'
import { mend } from './body'
import { type Acts, behind, duringActs, greatFell, openActs, overtimeActs, suddenDeath, titanHurt } from './acts'
import { type Beast, spawnBeast } from './beasts'
import { MAX_LEVEL, chooseRelicOf, offerRelics, refit, xpNeed } from './relics'
import { loot } from './things'
import { clamp, fdist2, own } from './vec'

export const MATCH_SECONDS = 1800, ACT2 = 1200, ACT3 = 600, SURGE = 180
export const POINTS = { ko: 6, bounty: 5, shutdown: 6, camp: 5, wellEvery: 6 }
/** The rules' own memory. Add to it freely. */
export type Rules = { count: number; camps: number[]; drip: number; first: boolean; lead: number; minute: number; surge: boolean; relics: number; multi: { n: number; t: number }[]; over: number; x: Record<string, number>; acts: Acts; /** Where each side's points came from. */ src: Record<string, [number, number]> }
const say = (m: Sim, what: MatchEv, team = -1, x = 0, p?: V3) => tell(m, { k: 'match', what, team, x, ...(p ? { p: own(p) } : {}) })
/** Crest points for a side; the last three minutes count double. */
export function award(m: Sim, team: number, n: number, why = 'wells') {
  if ((team !== 0 && team !== 1) || m.phase === 'over') return; n *= m.rules.surge ? 2 : 1; m.score[team] += n; (m.rules.src[why] ??= [0, 0])[team] += n; const d = m.score[0] - m.score[1], l = d > 0 ? 0 : d < 0 ? 1 : -1
  if (l >= 0 && l !== m.rules.lead) { if (m.t > 60 && m.t - (m.rules.x.lead ?? -99) > 12) { m.rules.x.lead = m.t; say(m, 'lead', l, Math.abs(d)) } m.rules.lead = l }
  if (m.phase === 'overtime' && l >= 0) finish(m, l)
}
export function gainXp(m: Sim, f: Body, x: number) { if (!hero(f) || f.level >= MAX_LEVEL) return; f.xp += x; while (f.level < MAX_LEVEL && f.xp >= xpNeed(f.level)) { f.xp -= xpNeed(f.level); f.level++; refit(f); tell(m, { k: 'level', who: f.id, p: own(f.p), mag: f.level }) } }
export const gainAll = (m: Sim, team: number, x: number) => { for (const f of m.f) if (f.team === team) gainXp(m, f, x) }
export function finish(m: Sim, winner: number) { m.phase = 'over'; m.winner = winner; m.rules.over = 0; say(m, 'end', winner, m.score[0] - m.score[1]) }

export function openRules(m: Sim) {
  const r: Rules = (m.rules = { count: m.mode === 'war' ? 5 : 0, camps: m.data.camps.map(() => 0), drip: 0, first: false, lead: -1, minute: 30, surge: false, relics: 0, multi: m.f.map(() => ({ n: 0, t: 0 })), over: 0, x: {}, src: {}, acts: null as never })
  m.goals = m.data.goals.map((g): Goal => ({ ...g, p: own(g.p), team: -1, hold: 0, open: g.kind === 'well' && m.mode === 'war', t: 0 }))
  m.data.camps.forEach((_, k) => camp(m, k)); if (m.mode === 'war') openActs(m); m.phase = r.count ? 'count' : 'play'; if (r.count) say(m, 'count', -1, r.count)
}
const golemHp = (m: Sim) => 120 + 12 * Math.min(m.t / 60, 18)
function camp(m: Sim, k: number) { const c = m.data.camps[k]; for (let n = 0; n < c.n; n++) { const a = c.yaw + n * 2.4; spawnBeast(m, 'golem', WILD, { x: c.p.x + Math.sin(a) * 2.6 * (c.n > 1 ? 1 : 0), y: c.p.y + 0.1, z: c.p.z + Math.cos(a) * 2.6 * (c.n > 1 ? 1 : 0) }, c.yaw, golemHp(m), k) } }

/** Before the bodies move: what may be pressed, and who comes back. */
export function rulesBefore(m: Sim) {
  const r: Rules = m.rules
  if (m.phase === 'count') { const was = Math.ceil(r.count); r.count -= TICK; if (r.count <= 0) { m.phase = 'play'; say(m, 'go'); say(m, 'act', -1, 1); for (const g of m.goals) if (g.open) say(m, 'goalOpen', -1, 0, g.p) } else if (Math.ceil(r.count) !== was) say(m, 'count', -1, Math.ceil(r.count)) }
  if (m.phase === 'count' || m.phase === 'over') for (const f of m.f) if (hero(f)) { const p = m.pads[f.idx]; p.go.x = p.go.z = 0; p.held = p.hit = 0; f.safe = Math.max(f.safe, 2) }
  for (const f of m.f) { if (living(f) || !hero(f)) continue; f.backT -= TICK; if (f.backT <= 0 && m.phase !== 'over') { const s = spawnSpot(m, f); revive(m, f, s.p, s.yaw) } }
}
/** Of a side's own places, the one where a life may begin in peace and near the work. */
export function spawnSpot(m: Sim, f: Body) {
  let best = m.data.spawns[0], top = -1e9
  for (const s of m.data.spawns) { if (s.team !== f.team) continue; let v = rand(m) * 3; for (const o of m.f) if (o !== f && living(o) && hero(o)) { const d = Math.sqrt(fdist2(o.p, s.p)); v += o.team === f.team ? (d < 2 ? -20 : 0) : Math.min(d, 40) * 0.5 } if (v > top) { top = v; best = s } } return best
}
/** After the bodies moved: points, goals, clock. */
export function rulesAfter(m: Sim) {
  const r: Rules = m.rules
  for (let i = 0, n = m.events.length; i < n; i++) { const e = m.events[i]; if (e.k === 'ko') fell(m, m.f[e.other], e.who >= 0 ? m.f[e.who] : null); else if (e.k === 'assist') { gainXp(m, m.f[e.who], 18); m.f[e.who].score += 2 } else if (e.k === 'rescue' && e.who >= 0) m.f[e.who].score += 2; else if (e.k === 'gem') { const f = m.f[e.who]; gainXp(m, f, 4); f.ult = Math.min(f.ult + 0.012, 1); mend(f, 2) } else if (e.k === 'hit' && e.who >= 0 && m.f[e.other].kind === 'titan' && r.acts) titanHurt(m, m.f[e.who].team, e.dmg) }
  for (const f of m.f) { if (!hero(f)) continue; if (f.offer && (f.offer.t -= TICK) <= 0) chooseRelicOf(m, f, 0); const q = r.multi[f.idx]; if (q) q.t -= TICK }
  for (let k = 0; k < r.camps.length; k++) if (r.camps[k] > 0 && (r.camps[k] -= TICK) <= 0) campBack(m, k)
  if (m.mode === 'range') { for (const f of m.f) if (f.bot && hero(f) && living(f) && f.hurtT > 5) mend(f, 30 * TICK); return }
  if (m.phase === 'over') { r.over += TICK; return } if (m.phase === 'count') return
  if (m.phase === 'overtime') return overtimeActs(m)
  // Losing badly brings the great arts round sooner. It never makes a blow harder.
  if (m.tick % 30 === 0) for (let t = 0; t < 2; t++) { const k = behind(m, t); if (k > 0) for (const f of m.f) if (f.team === t && hero(f)) f.ult = Math.min(f.ult + 0.5 / 130 * 0.7 * k, 1) }
  for (const g of m.goals) if (g.kind === 'well' && g.open) well(m, g)
  r.drip += TICK; if (r.drip >= POINTS.wellEvery) { r.drip -= POINTS.wellEvery; for (const g of m.goals) if (g.kind === 'well' && g.team >= 0) award(m, g.team, g.value, 'wells') }
  for (const f of m.f) gainXp(m, f, 0.5 * TICK)
  m.clock = Math.max(m.clock - TICK, 0); const min = Math.ceil(m.clock / 60); if (min < r.minute) { r.minute = min; if (min > 0) say(m, 'minute', -1, min) }
  const act = m.clock > ACT2 ? 1 : m.clock > ACT3 ? 2 : 3; if (act !== m.act) { m.act = act; say(m, 'act', -1, act) }
  // A relic two minutes in, and one early in each act that follows.
  if (r.relics < 3 && m.clock <= [1680, 1170, 570][r.relics]) { r.relics++; for (const f of m.f) if (hero(f)) offerRelics(m, f, r.relics) }
  if (!r.surge && m.clock <= SURGE) { r.surge = true; say(m, 'surge') }
  duringActs(m)
  if (m.clock <= 0) { if (m.score[0] !== m.score[1]) finish(m, m.score[0] > m.score[1] ? 0 : 1); else { m.phase = 'overtime'; say(m, 'overtime'); suddenDeath(m) } }
}
function well(m: Sim, g: Goal) {
  const r: Rules = m.rules
  let a = 0, b = 0; for (const f of m.f) if (hero(f) && living(f) && fdist2(f.p, g.p) < g.r * g.r && Math.abs(f.p.y - g.p.y) < 5) { if (f.team === 0) a++; else if (f.team === 1) b++; if (f.team === g.team && f.hurtT > 2) { mend(f, f.hpMax * 0.048 * TICK); f.energy = Math.min(f.energy + 6 * TICK, 100) } }
  const k0 = r.acts?.titan ?? -1, t = k0 >= 0 ? m.f[k0] : null; if (t && living(t) && t.team < 2 && fdist2(t.p, g.p) < (g.r + 3) ** 2) t.team ? b++ : a++ // The Titan takes ground for its masters.
  const was = g.t; g.t = a && b ? 1 : 0; if (g.t && !was && m.t - (r.x['c' + g.id] ?? -99) > 10) { r.x['c' + g.id] = m.t; say(m, 'goalContested', -1, 0, g.p) }
  if (!a && !b) { const home = g.team === 0 ? 1 : g.team === 1 ? -1 : 0; g.hold += clamp(home - g.hold, -TICK / 12, TICK / 12); return } if (g.t) return
  const k = a ? 1 : -1, n = a || b; g.hold = clamp(g.hold + k * TICK / 7 * (0.7 + 0.3 * n), -1, 1); if (g.team >= 0 && (g.team === 0 ? g.hold <= 0 : g.hold >= 0)) g.team = -1
  const now = g.hold >= 1 ? 0 : g.hold <= -1 ? 1 : -1; if (now >= 0 && g.team !== now) { g.team = now; say(m, 'goalTaken', now, 0, g.p); award(m, now, 2, 'wells'); gainAll(m, now, 8) }
}
/** Seconds out: four to seven, longer as the match goes on, less for a side that is well behind. */
export const downTime = (m: Sim, f: Body) => m.mode === 'range' ? 2.5 : clamp(4.6 + m.t / 800 - 2 * behind(m, f.team), 4, 7)
function fell(m: Sim, o: Body, by: Body | null) {
  const r: Rules = m.rules
  if (!hero(o)) {
    if (greatFell(m, o, by)) return
    const w = m.minds[o.idx] as Beast; loot(m, o.p, 4); if (w.camp < 0) return
    if (!m.f.some((f) => f !== o && !hero(f) && living(f) && (m.minds[f.idx] as Beast).camp === w.camp)) { r.camps[w.camp] = 130; if (by && hero(by)) { say(m, 'campDown', by.team, w.camp, o.p); award(m, by.team, POINTS.camp, 'camps'); gainAll(m, by.team, 30); by.score += POINTS.camp } } return
  }
  o.backT = downTime(m, o); if (m.phase === 'over') return
  const team = by ? by.team : 1 - o.team; const pay = POINTS.ko + Math.round(POINTS.bounty * behind(m, team)); award(m, team, pay, 'knock-outs'); loot(m, o.home, 2 + Math.round(3 * behind(m, 1 - o.team))); if (!by || !hero(by)) return
  by.score += pay; gainXp(m, by, 34 + 4 * o.level); if (o.x.run >= 3) { say(m, 'shutdown', by.team, o.x.run, o.p); award(m, team, POINTS.shutdown, 'knock-outs'); by.score += POINTS.shutdown } o.x.run = 0; by.x.run = (by.x.run ?? 0) + 1
  if (!r.first) { r.first = true; say(m, 'firstKo', by.team, by.id, o.p) }
  const q = r.multi[by.idx]; q.n = q.t > 0 ? q.n + 1 : 1; q.t = 6; if (q.n > 1) say(m, 'multiKo', by.team, q.n, o.p)
}
function campBack(m: Sim, k: number) {
  const c = m.data.camps[k]; for (const o of m.f) if (hero(o) && living(o) && fdist2(o.p, c.p) < 81) { m.rules.camps[k] = 3; return }
  for (const f of m.f) { const w = m.minds[f.idx] as Beast; if (!hero(f) && w.camp === k && !living(f)) { f.hpMax = golemHp(m); revive(m, f, w.home, w.yaw) } }
}

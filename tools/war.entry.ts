// What tools/war.mjs runs in each of its jobs: one match, and an account of it.
import { HEROES, type Hero, type MapData } from '../src/core/types'
import { createMatch, flatMap, tickMatch, warMap, type Sim } from '../src/sim'
import { crestData } from '../src/world/crest_plan'
import { hollowData } from '../src/world/hollow_land'
const maps: Record<string, () => MapData> = { flat: flatMap, war: warMap, crest: crestData, hollow: hollowData }, made: Record<string, MapData> = {}
const mul = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export function play(o: { seed: number; tier: 0 | 1 | 2; size: 1 | 2 | 3; map: string; len: number; low: number }) {
  const r = mul(o.seed * 7919), side = () => { const a = HEROES.slice(), q: Hero[] = []; for (let k = 0; k < o.size; k++) q.push(a.splice(Math.floor(r() * a.length), 1)[0]); return q }, a = side(), b = side(), t0 = performance.now()
  const m = createMatch({ mode: 'war', map: (made[o.map] ??= maps[o.map]()), size: o.size, hero: a[0], tier: o.tier, seed: o.seed, auto: true, squad: [a.slice(1), b] }) as Sim
  if (o.low >= 0) for (const f of m.f) if (f.team === 1) f.tier = o.low as 0
  const how: Record<string, number> = {}, src: Record<string, [number, number]> = {}, ev: Record<string, number> = {}, kit: Record<string, { n: number; hit: number; dmg: number; ko: number }> = {}, contact: number[] = [], dull: number[] = [], now = new Float64Array(8), hitBy = new Float64Array(64).fill(-99)
  let kos = 0, leads = 0, half = -2, last = 0, busy = 0, up = 0, out = 0, quiet = 0, worst = 0; const was = [0, 0], K = (k: string) => (kit[k] ??= { n: 0, hit: 0, dmg: 0, ko: 0 }), H = m.f.filter((f) => f.kind !== 'golem' && f.kind !== 'titan'), N = H.length, used = new Set<string>(), act = new Array<string>(64).fill('')
  while (m.phase !== 'over' && m.t < o.len + 400) {
    tickMatch(m); if (o.len < 1800 && m.t > o.len) break; quiet += 1 / 60; let why = 'wells'
    for (const e of m.events) {
      if (e.k === 'cast' && e.who < N) { const k = m.f[e.who].kind + '.' + e.what; K(k).n++; used.delete(k + e.who); act[e.who] = k }
      else if (e.k === 'hit' && e.who >= 0) { const f = m.f[e.who]; if (e.who < N && e.what) { const k = f.kind + '.' + e.what, q = K(k); q.dmg += e.dmg; if (!used.has(k + e.who)) { used.add(k + e.who); q.hit++ } } if (e.who < N && e.other < N) { hitBy[e.who] = hitBy[e.other] = m.t; worst = Math.max(worst, quiet); quiet = 0 } }
      else if (e.k === 'ko' && e.other < N) { kos++; how[e.how] = (how[e.how] ?? 0) + 1; contact.push(now[e.other]); now[e.other] = 0; why = 'knock-outs'; const by = e.who >= 0 && e.who < N ? m.f[e.who] : null; if (by && m.f[e.other].byWhat) K(by.kind + '.' + m.f[e.other].byWhat).ko++ }
      else if (e.k === 'match') { if (e.what === 'lead') leads++; if (e.what !== 'minute' && e.what !== 'count') ev[e.what] = (ev[e.what] ?? 0) + 1 }
    }
    const S = (m.rules as any).src as Record<string, [number, number]> | undefined; if (!S) for (const t of [0, 1]) if (m.score[t] !== was[t]) { (src[why] ??= [0, 0])[t] += m.score[t] - was[t]; was[t] = m.score[t] }
    if (half === -2 && m.clock <= 1200) half = m.score[0] === m.score[1] ? -1 : m.score[0] > m.score[1] ? 0 : 1
    for (const f of H) if (f.stance !== 'dead') { up++; if (m.t - hitBy[f.idx] < 4) { busy++; now[f.idx] += 1 / 60 } } else out++
    if (m.t - last > 120) { dull.push(Math.max(worst, quiet)); last = m.t; worst = 0 }
  }
  return { seed: o.seed, t: m.t, score: m.score.map(Math.round), win: m.winner >= 0 ? m.winner : +(m.score[1] > m.score[0]), half, kos, how, src: (m.rules as any).src ?? src, ev, kit, contact, dull, leads, busy: busy / up, out: out / (up + out), ms: Math.round(performance.now() - t0), f: H.map((f) => ({ kind: f.kind, team: f.team, kos: f.kos, falls: f.falls, assists: f.assists, rescues: f.rescues, dealt: f.dealt, level: f.level })) }
}

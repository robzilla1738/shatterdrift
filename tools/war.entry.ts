// What tools/war.mjs runs in each of its jobs: one match, and an account of it.
import { HEROES, type Hero, type MapData } from '../src/core/types'
import { createMatch, flatMap, tickMatch, warMap, type Sim } from '../src/sim'
import { crestData } from '../src/world/crest_plan'
import { hollowData } from '../src/world/hollow_land'
import { chooseRelic } from '../src/sim/match'
import { type Person, pilot } from './pilot'
const maps: Record<string, () => MapData> = { flat: flatMap, war: warMap, crest: crestData, hollow: hollowData }, made: Record<string, MapData> = {}
const mul = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export function play(o: { seed: number; tier: 0 | 1 | 2; size: 1 | 2 | 3; map: string; len: number; low: number; person?: Person | 'none'; hero?: Hero }) {
  const r = mul(o.seed * 7919), side = () => { const a = HEROES.slice(), q: Hero[] = []; for (let k = 0; k < o.size; k++) q.push(a.splice(Math.floor(r() * a.length), 1)[0]); return q }, a = side(), b = side(), me = o.person && o.person !== 'none' ? pilot(o.person, r) : null, t0 = performance.now()
  if (o.hero) { const k = a.indexOf(o.hero); if (k > 0) a[k] = a[0]; a[0] = o.hero }
  // Every other pair of matches the squads change ends, so what the land gives can be told from what the order of the squads gives.
  const whole = (made[o.map] ??= maps[o.map]()), swap = o.seed % 4 > 1, land = swap ? { ...whole, spawns: whole.spawns.map((s) => ({ ...s, team: 1 - s.team })) } : whole
  const m = createMatch({ mode: 'war', map: land, size: o.size, hero: a[0], tier: o.tier, seed: o.seed, auto: !me, squad: [a.slice(1), b] }) as Sim
  if (o.low >= 0) for (const f of m.f) if (f.team === 1) f.tier = o.low as 0
  const how: Record<string, number> = {}, src: Record<string, [number, number]> = {}, ev: Record<string, number> = {}, kit: Record<string, { n: number; hit: number; dmg: number; ko: number; away?: number }> = {}, contact: number[] = [], dull: number[] = [], now = new Float64Array(8), hitBy = new Float64Array(64).fill(-99)
  let kos = 0, leads = 0, half = -2, last = 0, busy = 0, up = 0, out = 0, quiet = 0, worst = 0; const was = [0, 0], K = (k: string) => (kit[k] ??= { n: 0, hit: 0, dmg: 0, ko: 0 }), H = m.f.filter((f) => f.kind !== 'golem' && f.kind !== 'titan'), N = H.length, used = new Set<string>()
  // How fast vitality goes (share lost in any three seconds, and from three quarters to a tenth), what is at stake, and what a person lives through.
  const RING = 180, past = H.map(() => new Float32Array(RING).fill(1)), high = H.map(() => 0), falls: number[] = [], burst: number[] = [], spark = H.map(() => 0), born = H.map(() => 0), life: number[] = [], beats: [number, string, number][] = [[0, 'go', -1], [120, 'relic', -1], [630, 'relic', -1], [1230, 'relic', -1]], calm: [number, number][] = [], lonely: number[] = [], late: number[][] = []; let stake = 0, mine = 0, deed = 0, aid = 0, allyKo = 0, resc = 0
  const BEATS = ['goalOpen', 'kindle', 'elder', 'boon', 'weather', 'titanWakes', 'titanCracks', 'titanFalls', 'titanLeaves', 'cliffBreaks', 'act', 'surge', 'lead', 'multiKo', 'shutdown', 'firstKo', 'overtime', 'bounty', 'lastStand', 'rival']
  while (m.phase !== 'over' && m.t < o.len + 400) {
    if (me && me(m, m.f[0])) chooseRelic(m, 0, Math.floor(r() * 3))
    tickMatch(m); if (o.len < 1800 && m.t > o.len) break; quiet += 1 / 60; let why = 'wells'
    { const hot = m.goals.some((g, k) => g.open && (g.kind !== 'well' || g.t > 0 || g.value > m.data.goals[k].value)) || m.f.some((f) => f.name[0] === 'E' && f.kind === 'golem' && f.stance !== 'dead') || quiet < 6; if (hot || m.phase !== 'play') { if (m.t - stake > 12) calm.push([Math.round(stake), Math.round(m.t - stake)]); stake = m.t }
      const f = m.f[0]; if (f.stance === 'dead' || m.goals.some((g, k) => g.open && Math.hypot(g.p.x - f.p.x, g.p.z - f.p.z) < g.r + 4 && (g.kind !== 'well' || g.team !== 0 || g.t > 0))) { if (m.t - mine > 20) lonely.push(m.t - mine); mine = m.t } }
    if (m.tick % 600 === 0) late.push([m.score[0], m.score[1]])
    for (const e of m.events) {
      if (e.k === 'hit' && (e.who === 0 || e.other === 0)) { if (m.t - mine > 20) lonely.push(m.t - mine); mine = m.t }
      if (e.k === 'ko' && e.other < N) { burst.push(spark[e.other]); life.push(m.t - born[e.other]); if (e.who === 0) deed++; else if (e.who > 0 && e.who < N && m.f[e.who].team === 0) allyKo++ } else if (e.k === 'assist' && e.who === 0) aid++; else if (e.k === 'rescue' && e.other === 0) resc++
      if (e.k === 'match' && BEATS.includes(e.what)) beats.push([Math.round(1800 - m.clock), e.what, e.team])
      if (e.k === 'cast' && e.who < N) { const k = m.f[e.who].kind + '.' + e.what; if (H.some((o) => o.team !== m.f[e.who].team && o.stance !== 'dead' && Math.hypot(o.p.x - e.p.x, o.p.y - e.p.y, o.p.z - e.p.z) < 15)) { K(k).n++; used.delete(k + e.who) } else { K(k).away = (K(k).away ?? 0) + 1; used.add(k + e.who) } }
      else if (e.k === 'hit' && e.who >= 0) { const f = m.f[e.who]; if (e.who < N && e.what) { const k = f.kind + '.' + e.what, q = K(k); q.dmg += e.dmg; if (!used.has(k + e.who)) { used.add(k + e.who); q.hit++ } } if (e.who < N && e.other < N) { hitBy[e.who] = hitBy[e.other] = m.t; worst = Math.max(worst, quiet); quiet = 0 } }
      else if (e.k === 'ko' && e.other < N) { kos++; how[e.how] = (how[e.how] ?? 0) + 1; contact.push(now[e.other]); now[e.other] = 0; why = 'knock-outs'; const by = e.who >= 0 && e.who < N ? m.f[e.who] : null; if (by && m.f[e.other].byWhat) K(by.kind + '.' + m.f[e.other].byWhat).ko++ }
      else if (e.k === 'match') { if (e.what === 'lead') leads++; if (e.what !== 'minute' && e.what !== 'count') ev[e.what] = (ev[e.what] ?? 0) + 1 }
    }
    for (let k = 0; k < N; k++) { const f = H[k], p = past[k], q = f.stance === 'dead' ? 1 : f.hp / f.hpMax, i = m.tick % RING; if (f.stance === 'dead') { p.fill(1); born[k] = m.t; high[k] = m.t; spark[k] = 0; continue } const lost = p[i] - q; if (lost > spark[k]) spark[k] = lost; p[i] = q; if (q >= 0.75) high[k] = m.t; else if (q <= 0.1 && high[k] >= 0) { falls.push(m.t - high[k]); high[k] = -1 } else if (q > 0.5 && high[k] < 0) high[k] = m.t }
    const S = (m.rules as any).src as Record<string, [number, number]> | undefined; if (!S) for (const t of [0, 1]) if (m.score[t] !== was[t]) { (src[why] ??= [0, 0])[t] += m.score[t] - was[t]; was[t] = m.score[t] }
    if (half === -2 && m.clock <= 1200) half = m.score[0] === m.score[1] ? -1 : m.score[0] > m.score[1] ? 0 : 1
    for (const f of H) if (f.stance !== 'dead') { up++; if (m.t - hitBy[f.idx] < 4) { busy++; now[f.idx] += 1 / 60 } } else out++
    if (m.t - last > 120) { dull.push(Math.max(worst, quiet)); last = m.t; worst = 0 }
  }
  return { seed: o.seed, swap, t: m.t, score: m.score.map(Math.round), win: m.winner >= 0 ? m.winner : +(m.score[1] > m.score[0]), half, kos, how, src: (m.rules as any).src ?? src, ev, kit, contact, dull, falls, burst, life, beats, calm, lonely, late, me: { ko: deed, aid, ally: allyKo, resc, falls: m.f[0].falls, score: m.f[0].score }, leads, busy: busy / up, out: out / (up + out), ms: Math.round(performance.now() - t0), f: H.map((f) => ({ kind: f.kind, team: f.team, kos: f.kos, falls: f.falls, assists: f.assists, rescues: f.rescues, dealt: f.dealt, level: f.level })) }
}

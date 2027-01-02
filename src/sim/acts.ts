// The thirty minutes as an experience: what happens when. Something every minute or so, never two great things at once, and the last ten minutes louder than the first twenty.
import { BOONS, SKIES, TICK, WILD, type Goal, type MatchEv, type V3 } from '../core/types'
import { type Beast, spawnBeast } from './beasts'
import { mend } from './body'
import { wave } from './blows'
import { type Body, type Mods, type Sim, hero, living, pick, rand, revive, tell } from './core'
import { fallenLand, onward } from './bots_nav'
import { award, gainAll, type Rules } from './modes'
import { refit } from './relics'
import { BLOW, lay, loot } from './things'
import { touch } from './ground'
import { clamp, dist2, fdist2, heading, own, put, sat, set, v3 } from './vec'

export type BeatKind = 'kindle' | 'elder' | 'crown' | 'shrine' | 'weather' | 'titan'
/** Seconds from the start, and how long it lasts. */
export type Beat = { at: number; what: BeatKind; len: number }
const B = (at: number, what: BeatKind, len: number): Beat => ({ at, what, len })
export const WAR: Beat[] = [
  B(60, 'kindle', 45), B(195, 'kindle', 45), B(270, 'elder', 0), B(345, 'kindle', 45), B(420, 'elder', 0), B(495, 'kindle', 45), B(555, 'elder', 0),
  B(675, 'crown', 75), B(750, 'shrine', 60), B(810, 'weather', 60), B(825, 'crown', 75), B(900, 'shrine', 60), B(975, 'crown', 75), B(1035, 'weather', 60), B(1050, 'shrine', 60), B(1125, 'crown', 75),
  B(1260, 'titan', 180), B(1440, 'crown', 70), B(1510, 'shrine', 60), B(1545, 'weather', 60), B(1575, 'elder', 0), B(1635, 'titan', 85), B(1700, 'kindle', 40), B(1740, 'crown', 60),
]
/** Seconds left on the clock when a cliff goes, for maps that do not say, and how long before it cracks. */
const CLIFFS = [480, 400, 285, 210, 130], WARN = 12
/** `TITAN_PAY` goes to whoever it kneels to, `STAGE_PAY` to whoever did most of each third before; it rises a second time in the surge, smaller, and there every point is doubled anyway. */
export const TITAN_HP = 3100, AGAIN = 0.45, TITAN_PAY = 60, STAGE_PAY = 20, SERVE = 70, CROWN_PAY = 1, BOON_TIME = 75, /** What the Crown of the last minute is worth to one that came before: enough that nobody who is behind has lost yet. */ LAST_CROWN = 2
const GIFT: Record<(typeof BOONS)[number], Partial<Mods>> = { stone: { mass: 0.25, guard: 0.86 }, wind: { speed: 1.12, air: 1.2, extra: 1 }, storm: { haste: 0.7, ult: 1.5 }, tide: { leech: 0.12 } }
const A = v3(), D = v3(), T = touch()
const say = (m: Sim, what: MatchEv, team = -1, x = 0, p?: V3) => tell(m, { k: 'match', what, team, x, ...(p ? { p: own(p) } : {}) })

/** How far behind a side is, 0 level to 1 in real trouble. It buys a quicker return, a readier ultimate and more shards: never a harder blow. */
export const behind = (m: Sim, team: number) => { const a = m.score[team], b = m.score[1 - team]; return b > a + 15 ? sat((b - a) / Math.max(b, 90) / 0.3) : 0 }

export type Acts = { beat: number; until: Record<string, number>; cliff: number; harm: [number, number]; serve: number; titan: number; /** Where it sleeps, how often it has risen, its stage, and the harm counted up to the last one. */ bed: V3; rose: number; stage: number; mark: [number, number]; elder: number; last: number; bolt: number; gone: number[] }
/** Completes the map's goals and lays by the bodies that will be wanted later, so nobody has to be made in the middle of a fight. */
export function openActs(m: Sim) {
  const r: Rules = m.rules, have = (k: Goal['kind']) => m.goals.filter((g) => g.kind === k).length, add = (kind: Goal['kind'], p: V3, r: number) => m.goals.push({ id: `${kind}${have(kind)}`, kind, p: own(p), r, team: -1, hold: 0, open: false, t: 0, value: kind === 'titan' ? TITAN_PAY : 1 })
  const far = (from: V3[], r: number) => { let best = m.data.blast.c, top = -1; for (const n of m.data.nav) { const c = Math.sqrt(fdist2(n.p, m.data.blast.c)); let d = 60; for (const q of from) d = Math.min(d, Math.sqrt(fdist2(q, n.p))); d -= c * 0.25; if (d > top && roomy(m, n.p, r)) { top = d; best = n.p } } return best }
  const at = (...k: Goal['kind'][]) => m.goals.filter((g) => k.includes(g.kind)).map((g) => g.p)
  if (m.data.nav.length) { if (!have('titan')) add('titan', far([], 8), 12); while (have('crown') < 3) add('crown', far([...at('crown', 'well')], 5), 5); while (have('shrine') < 2) add('shrine', far([...at('crown', 'shrine', 'well')], 3), 3.5) }
  const a: Acts = (r.acts = { beat: 0, until: {}, cliff: 0, harm: [0, 0], serve: 0, titan: -1, bed: v3(), rose: 0, stage: 1, mark: [0, 0], elder: -1, last: -1, bolt: 0, gone: [] })
  const t = m.goals.find((g) => g.kind === 'titan'), c = m.data.camps
  if (t) { a.bed = own(t.p); const f = spawnBeast(m, 'titan', WILD, t.p, 0, 100, -2); rest(f); a.titan = f.idx }
  if (c.length) { const f = spawnBeast(m, 'golem', WILD, c[0].p, c[0].yaw, 100, -3); f.name = 'Elder Golem'; rest(f); a.elder = f.idx }
  m.events.length = 0; m.boons = [null, null]; m.weather = null; m.next = null
}
const roomy = (m: Sim, p: V3, r: number) => { for (let k = 0; k < 8; k++) { heading(D, k * 0.785); if (!m.g.below(T, p.x + D.x * r, p.y, p.z + D.z * r, 2, 3)) return false } return true }
const rest = (f: Body) => { f.stance = 'dead'; f.stanceT = 9999; f.falls = 0; f.p.y -= 60 }
const clockAt = (m: Sim) => 1800 - m.clock
/** The place of its kind for the next opening: never the same twice running, and a little nearer whoever is losing. */
function place(m: Sim, kind: Goal['kind'], all = false): Goal | null {
  const a: Acts = m.rules.acts, lose = behind(m, 0) > 0.4 ? 0 : behind(m, 1) > 0.4 ? 1 : -1; let best: Goal | null = null, top = -1e9
  m.goals.forEach((g, i) => { if (g.kind !== kind || (g.open && !all) || i === a.last) return; let v = rand(m) * 10 - (a.until['n' + i] ?? 0) * 12; if (lose >= 0) for (const s of m.data.spawns) if (s.team === lose) { v -= Math.sqrt(fdist2(s.p, g.p)) * 0.12; break } if (v > top) { top = v; best = g } })
  if (best) { const i = m.goals.indexOf(best); a.last = i; a.until['n' + i] = (a.until['n' + i] ?? 0) + 1 } return best
}
const cliffAt = (m: Sim, k: number) => { const b = m.data.breaks[k]; return b.at > 0 && b.at < 600 ? b.at : CLIFFS[k % CLIFFS.length] - 20 * Math.floor(k / CLIFFS.length) }

export function duringActs(m: Sim) {
  const r: Rules = m.rules, a = r.acts, e = clockAt(m)
  while (a.beat < WAR.length && e >= WAR[a.beat].at) begin(m, WAR[a.beat++])
  for (let k = 0; k < m.goals.length; k++) { const g = m.goals[k]; if (!g.open) continue; if (g.kind === 'crown') crown(m, g, k); else if (g.kind === 'shrine') shrine(m, g, k); else if (g.kind === 'well' && g.value > m.data.goals[k].value && (a.until['g' + k] -= TICK) <= 0) { g.value = m.data.goals[k].value; say(m, 'goalClosed', g.team, 0, g.p) } }
  for (let t = 0; t < 2; t++) { const b = m.boons![t]; if (b && (b.t -= TICK) <= 0) { m.boons![t] = null; for (const f of m.f) if (f.team === t && hero(f)) { f.boon = null; refit(f) } } else if (b?.id === 'tide') for (const f of m.f) if (f.team === t && hero(f) && living(f)) mend(f, 2.2 * TICK) }
  struck(m); sky(m); cliffs(m); titan(m); if (m.tick % 30 === 0) foretell(m, e)
}
function begin(m: Sim, b: Beat) {
  const a: Acts = m.rules.acts
  switch (b.what) {
    case 'kindle': { const g = place(m, 'well', true); if (!g) return; const k = m.goals.indexOf(g); g.value = m.data.goals[k].value * 3; a.until['g' + k] = b.len; say(m, 'kindle', -1, b.len, g.p); break }
    case 'crown': case 'shrine': { const g = place(m, b.what); if (!g) return; const k = m.goals.indexOf(g); g.open = true; g.team = -1; g.hold = 0; g.t = 0; a.until['g' + k] = b.len; if (b.what === 'shrine') g.value = pick(m, BOONS.length); else g.value = b === WAR[WAR.length - 1] ? LAST_CROWN : 1; say(m, 'goalOpen', -1, b.what === 'shrine' ? g.value : b.len, g.p); break }
    case 'elder': { const f = m.f[a.elder]; if (!f || living(f)) return; const c = m.data.camps[pick(m, m.data.camps.length)], w = m.minds[f.idx] as Beast; w.home = { x: c.p.x + Math.sin(c.yaw) * 3.5, y: c.p.y + 0.1, z: c.p.z + Math.cos(c.yaw) * 3.5 }; if (!m.g.below(T, w.home.x, w.home.y, w.home.z, 2, 4)) put(w.home, c.p); w.yaw = c.yaw; w.target = -1; f.hpMax = 260 + 24 * Math.min(m.t / 60, 20); revive(m, f, w.home, w.yaw); say(m, 'elder', -1, 0, f.p); break }
    case 'weather': { const k = m.map === 'hollow' ? [1, 2, 1][m.act - 1 + (clockAt(m) > 1000 ? 1 : 0) - 1] ?? 2 : [0, 1, 2][(a.until.sky ?? 0) % 3]; a.until.sky = (a.until.sky ?? 0) + 1; m.weather = { kind: SKIES[k], dir: heading(v3(), rand(m) * 6.2832), t: b.len }; a.bolt = 2; light(m, k === 2); say(m, 'weather', -1, k); break }
    case 'titan': wake(m, b.len)
  }
}
/** Only whoever stands in it alone is paid; an empty Crown forgets its king. */
function crown(m: Sim, g: Goal, k: number) {
  const r: Rules = m.rules, a = r.acts; stand(m, g); const [x, y] = N, was = g.t; g.t = x && y ? 1 : 0; if (g.t && !was && m.t - (a.until['c' + k] ?? -99) > 10) { a.until['c' + k] = m.t; say(m, 'goalContested', -1, 0, g.p) }
  if (!g.t) { if (x || y) g.hold = clamp(g.hold + (x ? 1 : -1) * TICK / (3.4 - 0.5 * Math.max(x, y)), -1, 1); else g.hold -= clamp(g.hold, -TICK / 5, TICK / 5); if (g.team >= 0 && (g.team === 0 ? g.hold <= 0 : g.hold >= 0)) g.team = -1
    const now = g.hold >= 1 ? 0 : g.hold <= -1 ? 1 : -1; if (now >= 0 && now !== g.team) { g.team = now; gainAll(m, now, 10); say(m, 'goalTaken', now, 0, g.p); award(m, now, 3, 'crown') }
    if (g.team >= 0 && N[g.team]) { a.until['p' + k] = (a.until['p' + k] ?? 0) + TICK; if (a.until['p' + k] >= 1) { a.until['p' + k] = 0; award(m, g.team, CROWN_PAY * g.value, 'crown'); for (const f of m.f) if (f.team === g.team && hero(f) && living(f) && fdist2(f.p, g.p) < g.r * g.r) f.score += 1 } } }
  if (m.phase === 'play' && (a.until['g' + k] -= TICK) <= 0) { g.open = false; say(m, 'goalClosed', g.team, 0, g.p); g.team = -1; g.hold = 0; g.t = 0 }
}
function shrine(m: Sim, g: Goal, k: number) {
  const a: Acts = m.rules.acts; stand(m, g); const [x, y] = N, was = g.t; g.t = x && y ? 1 : 0; if (g.t && !was && m.t - (a.until['c' + k] ?? -99) > 10) { a.until['c' + k] = m.t; say(m, 'goalContested', -1, 0, g.p) }
  if (!g.t) { if (x || y) g.hold = clamp(g.hold + (x ? 1 : -1) * TICK / (5 - 0.8 * Math.max(x, y)), -1, 1); else g.hold -= clamp(g.hold, -TICK / 14, TICK / 14)
    const now = g.hold >= 1 ? 0 : g.hold <= -1 ? 1 : -1; if (now >= 0) { g.team = now; say(m, 'goalTaken', now, 0, g.p); bless(m, now, g.value); award(m, now, 6, 'shrines'); gainAll(m, now, 14); g.open = false; return } }
  if ((a.until['g' + k] -= TICK) <= 0) { g.open = false; say(m, 'goalClosed', -1, 0, g.p); g.hold = 0; g.t = 0 }
}
const N = [0, 0]
function stand(m: Sim, g: Goal) { N[0] = N[1] = 0; for (const f of m.f) if (hero(f) && living(f) && f.safe < 60 && fdist2(f.p, g.p) < g.r * g.r && Math.abs(f.p.y - g.p.y) < 5) N[f.team]++ }
export function bless(m: Sim, team: number, k: number) { const id = BOONS[k]; m.boons![team] = { id, t: BOON_TIME }; for (const f of m.f) if (f.team === team && hero(f)) { f.boon = { ...GIFT[id] }; refit(f) } say(m, 'boon', team, k) }

// ── weather ──
/** Under the moontide everything falls more slowly. */
const light = (m: Sim, on: boolean) => { for (const f of m.f) if (hero(f)) { f.x.light = on ? 1 : 0; refit(f) } }
/** How hard the gale blows just now, 0..1: it comes in long breaths. */
export const gustOf = (t: number) => sat(Math.sin(t * 0.85) * 1.6)
function sky(m: Sim) {
  const w = m.weather; if (!w) return; w.t -= TICK; if (w.t <= 0) { if (w.kind === 'moontide') light(m, false); m.weather = null; say(m, 'weather', -1, -1); return }
  if (w.kind === 'gale') { const k = gustOf(w.t) * TICK; if (k > 0) for (const f of m.f) if (hero(f) && living(f) && !f.grounded && f.stop === 0 && f.stance !== 'rail' && f.stance !== 'held') { const q = f.flying ? 11 : 7.5; f.v.x += w.dir.x * q * k; f.v.z += w.dir.z * q * k } return }
  if (w.kind !== 'storm') return
  for (const f of m.f) if (hero(f) && living(f)) f.energy = Math.min(f.energy + 5 * TICK, 100)
  const a: Acts = m.rules.acts; a.bolt -= TICK; if (a.bolt > 0) return; a.bolt = 1.7 + rand(m)
  const on = m.f.filter((f) => hero(f) && living(f) && f.grounded); if (!on.length) return; const f = on[pick(m, on.length)], q = rand(m) * 6.2832, l = rand(m) * 2.5
  if (m.g.below(T, f.p.x + f.v.x * 0.7 + Math.sin(q) * l, f.p.y, f.p.z + f.v.z * 0.7 + Math.cos(q) * l, 3, 8)) { const z = lay(m, null, 'tell', T.p, 2.7, set(D, 0, 1, 0), 1.15, 2); z.step = 77 }
}
/** A bolt from the sky comes down where its ring has closed. */
function struck(m: Sim) { for (const z of m.zones) if (z.kind === 'tell' && z.step === 77 && z.t + TICK >= z.life) { z.step = 78; set(A, z.p.x, z.p.y + 0.5, z.p.z); wave(m, null, WILD, A, 2.7, BLOW(13, 12.5, 2.4, D, 'beam', 'bolt', { freeze: 2 }), null, 1.5); lay(m, null, 'skybolt', z.p, 2.7, set(D, 0, 1, 0), 0.4, 2) } }

// ── cliffs ──
function cliffs(m: Sim) {
  const a: Acts = m.rules.acts, all = m.data.breaks
  for (let k = 0; k < all.length; k++) { const b = all[k], at = cliffAt(m, k), s = a.gone[k] ?? 0
    if (s === 0 && m.clock <= at + WARN && m.act === 3) { a.gone[k] = 1; fallenLand(m, b.tris); say(m, 'cliffBreaks', -1, 1, b.p) }
    if (s === 1 && m.clock <= at) { a.gone[k] = 2
      for (const f of m.f) if (living(f) && m.g.below(T, f.home.x, f.home.y, f.home.z, 1, 3) && over(m, f.home, b.tris)) { const n = nearestLand(m, f.home); if (n) put(f.home, n) }
      m.g.drop(b.tris[0], b.tris[1]); say(m, 'cliffBreaks', -1, 0, b.p) } }
}
/** Whether what lies under `p` belongs to a piece of cliff. */
const over = (m: Sim, p: V3, t: [number, number]) => { if (!m.g.below(T, p.x, p.y, p.z, 1.5, 6)) return false; const y = T.p.y; m.g.drop(t[0], t[1]); const same = m.g.below(T, p.x, p.y, p.z, 1.5, 6) && Math.abs(T.p.y - y) < 0.05; m.g.drop(t[0], t[1], false); return !same }
function nearestLand(m: Sim, p: V3) { let b: V3 | null = null, top = 1e9; for (const n of m.data.nav) { const d = dist2(n.p, p); if (d < top && !m.rules.acts.gone.some((s: number, k: number) => s && over(m, n.p, m.data.breaks[k].tris)) && m.g.below(T, n.p.x, n.p.y, n.p.z, 1.5, 3)) { top = d; b = n.p } } return b }

// ── the Titan ──
function wake(m: Sim, len: number) {
  const a: Acts = m.rules.acts, g = m.goals.find((q) => q.kind === 'titan'), f = m.f[a.titan]; if (!g || !f) return; if (living(f)) leave(m, f); put(g.p, a.bed); a.rose++; a.stage = 1; a.mark = [0, 0]
  const w = m.minds[f.idx] as Beast; g.open = true; g.value = a.rose > 1 ? TITAN_PAY / 2 : TITAN_PAY; g.team = -1; g.hold = 0; g.t = 0; a.harm = [0, 0]; a.serve = 0; a.until.titan = len; f.team = WILD; f.name = 'The Titan'; f.hpMax = TITAN_HP * (0.35 + 0.65 * m.size / 3) * (a.rose > 1 ? AGAIN : 1); f.falls = 0; w.part = 1; w.home = own(g.p); w.roam = 20; w.rest = 2.5; w.last = 0; f.mods.speed = 1
  revive(m, f, g.p, rand(m) * 6.2832); f.safe = 90; f.want = 8; f.wantT = 0; say(m, 'titanWakes', -1, a.rose, g.p)
  for (const o of m.f) if (o !== f && hero(o) && living(o) && fdist2(o.p, g.p) < 36) { level3(o, g.p); o.v.y = 9; o.grounded = false }
}
const level3 = (o: Body, p: V3) => { const x = o.p.x - p.x, z = o.p.z - p.z, l = Math.sqrt(x * x + z * z) || 1; o.v.x = x / l * 14; o.v.z = z / l * 14 }
export function titanHurt(m: Sim, team: number, dmg: number) { const a: Acts = m.rules.acts; if (a.serve <= 0 && (team === 0 || team === 1)) a.harm[team] += dmg }
function titan(m: Sim) {
  const a: Acts = m.rules.acts, f = m.f[a.titan]; if (!f || !living(f)) return; const g = m.goals.find((q) => q.kind === 'titan')!, sum = a.harm[0] + a.harm[1]
  if (f.team === WILD) {
    put(g.p, f.p); g.hold = sum > 0 ? (a.harm[0] - a.harm[1]) / sum : 0; a.until.titan -= TICK
    const part = f.hp < f.hpMax * 0.34 ? 3 : f.hp < f.hpMax * 0.67 ? 2 : 1; if (part > a.stage) crack(m, f, g, part)
    // It tires: a war has no time for a stalemate.
    if (a.until.titan < 45) f.hp = Math.max(f.hp - f.hpMax / 70 * TICK, 1); if (a.until.titan <= 0) yieldTo(m, f)
    return
  }
  a.serve -= TICK; put(g.p, f.p); const w = m.minds[f.idx] as Beast
  if (m.tick % 30 === 0) { // It walks from one contested place to the next, and where it stands its masters take hold.
    let to: V3 | null = null, top = 1e9; for (const q of m.goals) if (q.open && q.kind !== 'titan' && q.team !== f.team) { const d = fdist2(q.p, f.p) * (q.kind === 'crown' ? 0.3 : 1); if (d < top) { top = d; to = q.p } }
    if (!to) for (const o of m.f) if (hero(o) && living(o) && o.team !== f.team) { const d = fdist2(o.p, f.p); if (d < top) { top = d; to = o.p } }
    if (to) put(w.home, onward(m, f.p, to))
  }
  if (a.serve <= 0) leave(m, f)
}
/** A third of it is broken away: whoever did most of that is paid at once, shards fall, and for two seconds it reels and every blow bites deeper. Then it roars. */
function crack(m: Sim, f: Body, g: Goal, part: number) {
  const a: Acts = m.rules.acts, x = a.harm[0] - a.mark[0], y = a.harm[1] - a.mark[1], team = x === y ? pick(m, 2) : x > y ? 0 : 1; a.stage = part; a.mark[0] = a.harm[0]; a.mark[1] = a.harm[1]
  f.stun = Math.max(f.stun, 130); f.act = ''; f.hook = null; f.stance = 'stun'; f.stanceT = 0; award(m, team, Math.round(STAGE_PAY * g.value / TITAN_PAY), 'titan'); gainAll(m, team, 20); loot(m, f.p, 5); say(m, 'titanCracks', team, part, f.p)
}
/** Brought to its knees, by blows or by time: it gets up again for whoever hurt it most. */
export function yieldTo(m: Sim, f: Body) {
  const a: Acts = m.rules.acts, g = m.goals.find((q) => q.kind === 'titan')!, team = a.harm[0] === a.harm[1] ? pick(m, 2) : a.harm[0] > a.harm[1] ? 0 : 1, yaw = f.yaw, at = own(m.g.below(T, f.p.x, f.p.y, f.p.z, 2, 8) ? T.p : nearestLand(m, f.p) ?? g.p)
  award(m, team, g.value, 'titan'); gainAll(m, team, 60); gainAll(m, 1 - team, 25); for (const o of m.f) if (hero(o)) { o.ult = Math.min(o.ult + (o.team === team ? 0.35 : 0.2), 1); if (o.team === team) o.score += 8 }
  loot(m, at, 10); f.team = team; f.hpMax *= 0.6; f.falls = 0; revive(m, f, at, yaw); f.safe = 100; f.mods.speed = 1.55; f.name = 'The Titan'; const w = m.minds[f.idx] as Beast; w.roam = 16; w.rest = 2.2; w.target = -1; w.part = 2; a.serve = SERVE; g.team = team; g.hold = team === 0 ? 1 : -1; g.open = true
  say(m, 'titanFalls', team, SERVE, at)
}
function leave(m: Sim, f: Body) { const a: Acts = m.rules.acts, g = m.goals.find((q) => q.kind === 'titan')!; a.serve = 0; g.open = false; say(m, 'titanLeaves', f.team, 0, f.p); tell(m, { k: 'ko', who: -1, other: f.id, p: own(f.p), how: 'broken' }); f.stance = 'dead'; f.stanceT = 0 }
/** A great beast has fallen. Returns whether this file has dealt with it. */
export function greatFell(m: Sim, o: Body, by: Body | null): boolean {
  const a: Acts = m.rules.acts; if (!a) return false
  if (o.idx === a.elder) { loot(m, o.p, 9); if (by && hero(by)) { award(m, by.team, 16, 'elders'); gainAll(m, by.team, 45); by.score += 10; say(m, 'campDown', by.team, -1, o.p) } return true }
  if (o.idx !== a.titan) return false
  if (o.team === WILD) yieldTo(m, o); else { const t = 1 - o.team; award(m, t, 20, 'titan'); loot(m, o.p, 8); a.serve = 0; m.goals.find((q) => q.kind === 'titan')!.open = false; say(m, 'titanLeaves', o.team, 1, o.p) } return true
}
/** The last Crown settles a tie: everything else sleeps. */
export function suddenDeath(m: Sim) {
  let best: Goal | null = null, top = 1e9; for (const g of m.goals) { g.open = false; if (g.kind === 'crown') { const d = fdist2(g.p, m.data.blast.c); if (d < top) { top = d; best = g } } } if (!best) return
  best.open = true; best.value = 1; best.team = -1; best.hold = 0; best.t = 0; say(m, 'goalOpen', -1, 0, best.p)
}
export function overtimeActs(m: Sim) { m.goals.forEach((g, k) => { if (g.open && g.kind === 'crown' && m.phase === 'overtime') crown(m, g, k) }); struck(m); sky(m) }

/** What the interface may promise next. */
function foretell(m: Sim, e: number) {
  const a: Acts = m.rules.acts, n = m.next ?? (m.next = { what: 'kindle', t: 0 }); n.t = 1e9; delete n.p
  const b = WAR[a.beat]; if (b) { n.what = b.what; n.t = b.at - e }
  for (const [at, what] of SIGNS) if (at > e && at - e < n.t) { n.t = at - e; n.what = what }
  for (let k = 0; k < m.data.breaks.length; k++) if (!a.gone[k]) { const t = m.clock - cliffAt(m, k) - WARN; if (t > 0 && t < n.t) { n.t = t; n.what = 'cliff'; n.p = m.data.breaks[k].p } }
  if (n.t > 9e8) m.next = null
}
const SIGNS: [number, 'act' | 'relic' | 'surge'][] = [[120, 'relic'], [600, 'act'], [630, 'relic'], [1200, 'act'], [1230, 'relic'], [1620, 'surge']]

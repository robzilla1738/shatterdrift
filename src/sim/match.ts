// Putting it together: a match is made here and moves on one sixtieth of a second at a time.
import { unpin } from './pinned'
import { B, HEROES, TICK, type Hero, type MapData, type Match, type ModeId, type Tier } from '../core/types'
import { apart, bounds, frozen, move } from './body'
import { beastMind } from './beasts'
import { RECOVER, fall } from './blows'
import { botMind, council, mind } from './bots'
import { type Body, type Sim, hero, idle, living, makeBody, pick, pose, refresh, revive } from './core'
import { Ground } from './ground'
import { KEEP, kit } from './kit'
import { finish, openRules, rulesAfter, rulesBefore } from './modes'
import { chooseRelicOf, refit } from './relics'
import { fields, shots } from './things'
import { len } from './vec'

export type Setup = { mode: ModeId; map: MapData; size: 1 | 2 | 3; hero: Hero; tier: Tier; seed: number; /** Who stands where, side by side; anyone left out is chosen. */ squad?: [Hero[], Hero[]]; /** Every fighter thinks for itself, yours too. */ auto?: boolean; name?: string }
const NAMES = ['Ash', 'Brannoc', 'Corrin', 'Dusk', 'Edda', 'Fenn', 'Garrick', 'Hale', 'Isolde', 'Juno', 'Kestrel', 'Lark', 'Maren', 'Nyx', 'Orrin', 'Pell', 'Quill', 'Rook', 'Sable', 'Thane', 'Una', 'Voss', 'Wilder', 'Yarrow']
export function createMatch(o: Setup): Match {
  const m: Sim = { mode: o.mode, map: o.map.id, size: o.size, seed: o.seed, tick: 0, t: 0, clock: 1800, phase: 'count', act: 1, score: [0, 0], winner: -1, f: [], pads: [], proj: [], zones: [], goals: [], events: [], pace: 1, you: 0, g: new Ground(o.map), data: o.map, rnd: (o.seed * 2654435761) | 0, nextId: 1, slowT: 0, rules: null, minds: [] }
  const names = NAMES.slice()
  for (let t = 0; t < 2; t++) {
    const left = HEROES.filter((h) => !(t === 0 && h === o.hero)), at = o.map.spawns.filter((s) => s.team === t)
    for (let k = 0; k < o.size; k++) {
      const me = t === 0 && k === 0, kind = me ? o.hero : o.squad?.[t]?.[k - (t === 0 ? 1 : 0)] ?? left.splice(pick(m, left.length), 1)[0], i = m.f.length
      const f = makeBody(i, kind, t, me ? o.name ?? 'You' : names.splice(pick(m, names.length), 1)[0], !me || !!o.auto, o.tier); m.f.push(f); m.pads.push(idle()); m.minds[i] = mind()
      const s = at[k % Math.max(at.length, 1)] ?? { p: { x: 0, y: 1, z: 0 }, yaw: 0 }; refit(f); revive(m, f, s.p, s.yaw); refresh(f)
    }
  }
  openRules(m); return m
}
/** One sixtieth of a second. Write `m.pads[m.you]` before, read `m.events` after: they last until the next tick. */
export function tickMatch(match: Match) {
  const m = match as Sim; m.events.length = 0; m.tick++; m.t += TICK
  if (m.slowT > 0) { m.slowT -= TICK / Math.max(m.pace, 0.1); if (m.slowT <= 0) m.pace = 1 } else m.pace = 1
  council(m)
  // By turns from either end of the list: when two strike in the same instant, neither squad is always the first.
  const n = m.f.length, turn = m.tick & 1
  for (let i = 0; i < n; i++) { const f = m.f[turn ? n - 1 - i : i]; if (!hero(f)) beastMind(m, f, m.minds[f.idx]); else if (f.bot) botMind(m, f, m.minds[f.idx]) }
  rulesBefore(m)
  for (let i = 0; i < n; i++) { const f = m.f[turn ? n - 1 - i : i]
    if (!living(f)) { f.stanceT++; continue }
    clocks(m, f)
    if (f.stop > 0) { frozen(m, f); continue }
    if (f.doom > 0 && --f.doom === 0) { fall(m, f, 'broken'); continue }
    kit(m, f)
    if (living(f) && f.stop === 0) move(m, f)
    if (living(f)) bounds(m, f)
    if (living(f) && hero(f)) unpin(m, f)
  }
  shots(m); fields(m); apart(m); rulesAfter(m)
  for (const p of m.pads) p.hit = 0
}
/** Time passing for one fighter, and its fresh presses. */
function clocks(m: Sim, f: Body) {
  const p = m.pads[f.idx], x = f.x, T = TICK; f.age += T; const a = p.aim, l = len(a); if (l > 0.5) { f.aim.x = a.x / l; f.aim.y = a.y / l; f.aim.z = a.z / l } f.at.x = p.at.x; f.at.y = p.at.y; f.at.z = p.at.z
  // Whoever put a body in the air keeps the credit for as long as it has not had its feet under it since.
  if (f.grounded || f.byT < 6 || f.stance === 'rail' || f.airT * T + 0.6 < f.byT) f.byT += T
  f.aidT += T; f.comboT += T; if (f.comboT > 1.2) f.combo = 0; for (let k = 0; k < 20; k++) if (f.stale[k] > 0) f.stale[k] *= 1 - 0.06 * T
  for (const k of TIMERS) x[k] = Math.max(x[k] - T, 0); x.frozen = Math.max(x.frozen - T, -5); if (m.tick % 30 === 0 && x.chill > 0 && x.frozen <= 0) x.chill -= 0.5
  x.rush *= 1 - RECOVER * T
  f.railCd = Math.max(f.railCd - T, 0); f.dashCd = Math.max(f.dashCd - T, 0); f.ventCd = Math.max(f.ventCd - T, 0); f.slideCd = Math.max(f.slideCd - T, 0); f.hurtT += T
  if (hero(f)) {
    const rate = T * (1 + f.mods.surge * Math.min(len(f.v), 30) / 20), c = f.cd; c.q = Math.max(c.q - rate, 0); c.e = Math.max(c.e - rate, 0); c.r = Math.max(c.r - rate, 0); c.shift = Math.max(c.shift - rate, 0); c.alt = Math.max(c.alt - rate, 0); c.relic = Math.max(c.relic - T, 0)
    f.energy = Math.min(f.energy + (f.hurtT > 3 ? 11 : 8.5) * T, 100); if (m.phase !== 'count') f.ult = Math.min(f.ult + T / 130 * f.mods.ult, 1)
    // Left in peace a body knits itself together, up to a point; a broken one comes back to its feet.
    if (f.hurtT > 5) { if (x.over > 0) x.over = Math.max(x.over - 12 * T, 0); else if (f.hp < f.hpMax * 0.6) { f.hp += 3 * T; if (f.hp > 6) f.broken = false } }
  }
  if (f.safe > 0) f.safe--; f.stanceT++; f.press++; f.jumpT++; f.tech++; f.wallT++; f.chainT++; f.landT++; f.wantT++
  // Hammering the button does not make a tech: a fresh press only counts some time after the last.
  if (p.hit & B.JUMP) { f.press = 0; if (f.tech > 18) f.tech = 0 }
  if (hero(f)) for (const b of WANTS) if (p.hit & b && !(b === B.ATTACK && f.want !== B.ATTACK && f.wantT <= KEEP)) { f.want = b; f.wantT = 0 } // Hammering the strike does not drown an art that waits its turn.
  if (f.stop === 0 && f.stun > 0 && --f.stun === 0) {
    // Free again: everything needed to come back is returned.
    if (f.stance === 'tumble') { f.jumps = Math.max(f.jumps, 1 + f.mods.extra); f.dodges = f.mods.dodges; f.cd.shift = Math.min(f.cd.shift, 0.4); f.energy = Math.max(f.energy, 20) }
    if (f.stance === 'tumble' || f.stance === 'stun' || f.stance === 'held') { f.hook = null; pose(f, f.grounded ? 'ground' : 'air') }
  }
}
const TIMERS = ['slow', 'haste', 'armor', 'heavy', 'hot', 'gust', 'trip'] as const, WANTS = [B.ATTACK, B.ALT, B.Q, B.E, B.DODGE, B.SHIFT, B.RELIC, B.R]
/** Answers a relic offer with the first, second or third. Call between ticks. */
export const chooseRelic = (m: Match, who: number, k: number) => chooseRelicOf(m as Sim, (m as Sim).f[who], k)
/** Gives the match up. */
export const surrender = (m: Match) => { if (m.phase !== 'over') finish(m as Sim, 1) }

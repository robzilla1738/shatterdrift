import { B, type Hero, type Kind, type Match, type V3 } from '../src/core/types'
import { createMatch, flatMap, tickMatch, type Body, type Sim } from '../src/sim'
import { refresh } from '../src/sim/core'
import { refit } from '../src/sim/relics'
const MAP = flatMap()
/** A quiet room: one hero a side on the flat, rules asleep, nobody thinking. */
export function lab(you: Hero = 'kael', them: Hero = 'kael', size: 1 | 2 | 3 = 1, seed = 3): Sim {
  const m = createMatch({ mode: 'range', map: MAP, size, hero: you, tier: 1, seed, squad: [[you, you], [them, them, them]] }) as Sim
  for (const f of m.f) if (f.kind === 'golem') { f.stance = 'dead'; f.p.y = -20 } else { f.safe = 0; f.ult = 1; f.hp = f.hpMax = 100 }
  place(m, 0, 0, 0, -4); m.f.slice(1).forEach((f, i) => { if (f.kind !== 'golem') place(m, f.idx, f.team === 0 ? -6 : 0, 0, f.team === 0 ? -6 - i : 2 + i * 2, Math.PI) })
  for (const c of m.data.camps) void c; (m.rules as any).camps = []
  run(m, 2); for (const f of m.f) { f.safe = 0; f.bot = false } return m
}
export function place(m: Sim, i: number, x: number, y: number, z: number, yaw = 0) { const f = m.f[i]; f.p = { x, y, z }; f.v = { x: 0, y: 0, z: 0 }; f.yaw = yaw; f.grounded = y === 0; f.stance = y === 0 ? 'ground' : 'air'; f.stun = f.stop = 0; f.flying = false; f.home = { x, y: 0, z }; f.fromY = y; look(m, i, { x: x + Math.sin(yaw) * 10, y: y + 1, z: z + Math.cos(yaw) * 10 }); refresh(f) }
export function look(m: Sim, i: number, at: V3) { const f = m.f[i], p = m.pads[i], x = at.x - f.p.x, y = at.y - f.p.y - 1.3, z = at.z - f.p.z, l = Math.hypot(x, y, z) || 1; p.aim = { x: x / l, y: y / l, z: z / l }; p.at = { ...at }; f.aim = { ...p.aim }; f.at = { ...at } }
export const lookAt = (m: Sim, i: number, j: number) => look(m, i, { x: m.f[j].p.x, y: m.f[j].p.y + 1, z: m.f[j].p.z })
export const press = (m: Sim, i: number, b: number, hold = 0) => { m.pads[i].hit |= b; m.pads[i].held = b | hold }
export const go = (m: Sim, i: number, x: number, z: number) => { m.pads[i].go = { x, y: 0, z } }
export type Any = { k: string; who?: number; other?: number; [x: string]: any }
/** Runs ticks and gathers what happened. */
export function run(m: Match, n: number, each?: (k: number) => void): Any[] { const out: Any[] = []; for (let k = 0; k < n; k++) { each?.(k); tickMatch(m); for (const e of m.events) out.push({ ...e, tick: m.tick }) } return out }
export const wear = (m: Sim, i: number, ...ids: string[]) => { m.f[i].relics = ids; refit(m.f[i]) }
export const hurt = (f: Body, pct: number) => { f.hp = Math.max(f.hpMax * (1 - pct / 150), 0); f.broken = f.hp <= 0; f.x.over = Math.max(pct - 150, 0) }
export const sound = (f: Body) => [f.p.x, f.p.y, f.p.z, f.v.x, f.v.y, f.v.z, f.yaw, f.hp, f.energy, f.ult, f.aim.x, f.dir.x, f.dir.y].every(Number.isFinite) && Math.hypot(f.v.x, f.v.y, f.v.z) < 400 && Math.abs(f.p.x) < 400 && Math.abs(f.p.y) < 400
export { B, MAP, type Kind }

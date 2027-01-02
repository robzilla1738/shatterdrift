// Between two ticks: keeps the last place of everything so that pictures move smoothly at any frame rate, and runs the clock.
import { TICK, type Match, type V3 } from '../core/types'
import { tickMatch } from './match'
import { v3, wrap } from './vec'
type Was = { p: V3; yaw: number; life: number }
/** `p` and `yaw` of body `i`, and the places of shots and fields by id, blended between the last tick and this one. Read-only, reused every frame. */
export type View = {
  m: Match; /** How far into the next tick, 0..1. */ k: number; f: { p: V3; yaw: number }[]
  /** Runs as many ticks as `dt` seconds of real time ask for (slow motion included). `before` fills pads, `after` reads events; both run for every tick. Returns the ticks run. */
  step(dt: number, before?: (m: Match) => void, after?: (m: Match) => void): number
  /** Smooth place of a shot or field. */ at(o: V3, thing: { id: number; p: V3; v?: V3 }): V3
}
export function viewOf(m: Match): View {
  const was: Was[] = []; let left = 0
  const view: View = {
    m, k: 0, f: [],
    step(dt, before, after) {
      left += Math.min(dt, 0.25) * m.pace; let n = 0
      while (left >= TICK && n < 8) {
        for (let i = 0; i < m.f.length; i++) { const f = m.f[i], w = (was[i] ??= { p: v3(), yaw: 0, life: 0 }); w.p.x = f.p.x; w.p.y = f.p.y; w.p.z = f.p.z; w.yaw = f.yaw; w.life = f.falls * 2 + (f.stance === 'dead' ? 1 : 0) }
        const pace = m.pace; before?.(m); tickMatch(m); after?.(m); left -= TICK; n++; if (m.pace < pace) left *= m.pace
      }
      if (n === 8) left = 0
      const k = (view.k = Math.min(left / TICK, 1))
      for (let i = 0; i < m.f.length; i++) {
        const f = m.f[i], w = was[i], o = (view.f[i] ??= { p: v3(), yaw: 0 }), x = w ? f.p.x - w.p.x : 0, y = w ? f.p.y - w.p.y : 0, z = w ? f.p.z - w.p.z : 0
        // A new life or a leap across the map is not slid over.
        if (!w || w.life !== f.falls * 2 + (f.stance === 'dead' ? 1 : 0) || x * x + y * y + z * z > 36) { o.p.x = f.p.x; o.p.y = f.p.y; o.p.z = f.p.z; o.yaw = f.yaw } else { o.p.x = w.p.x + x * k; o.p.y = w.p.y + y * k; o.p.z = w.p.z + z * k; o.yaw = w.yaw + wrap(f.yaw - w.yaw) * k }
      }
      return n
    },
    at(o, q) { const b = q.v ? (view.k - 1) * TICK : 0; o.x = q.p.x + (q.v?.x ?? 0) * b; o.y = q.p.y + (q.v?.y ?? 0) * b; o.z = q.p.z + (q.v?.z ?? 0) * b; return o },
  }
  view.step(0); return view
}
/** Everything that changes, as plain data: for replays, tests and comparing two runs. */
export const snapshot = (m: Match) => JSON.stringify([m.tick, m.clock, m.score, m.phase, m.f, m.proj, m.zones, m.goals, (m as any).rnd, (m as any).rules])

// Vane: two pistols, and a body that turns speed into charge.
import { TICK, type Pad } from '../core/types'
import { type Body, type Sim, mid } from './core'
import { cleave, strike } from './blows'
import { miss, BLOW, lean, toss } from './things'
import { touch } from './ground'
import { shift } from './body'
import { fire, hand, line, way } from './kit'
import { clamp, len, level, lifted, mad, mix, mul, norm, put, set, v3 } from './vec'
const A = v3(), C = v3(), D = v3(), E = v3(), T = touch()
export function vane(m: Sim, f: Body, p: Pad) {
  const t = f.actT
  switch (f.act) {
    case 'basic': {
      level(f.dir, f.aim, f.dir); if (t !== 2 && t !== 5 && t !== 8) return
      const n = t === 2 ? 0 : t === 5 ? 1 : 2, side = (n + f.seq) % 2 ? -0.24 : 0.24; level(D, f.aim); set(A, f.p.x + D.x * 0.6 - D.z * side, f.p.y + 1.34, f.p.z + D.z * 0.6 + D.x * side); line(D, f, A); lean(m, f, A, D, 84, 34)
      // Charge won by sliding goes out with the first round.
      const c = n === 0 && f.x.charge > 0.25 ? f.x.charge : 0; if (c) f.x.charge = 0
      toss(m, f, 'bolt', A, mul(C, D, c ? 96 : 84), 0.3 + c * 0.25, 0.55, { power: c, el: 'bolt' }); return fire(m, f, A, D, 1 + c * 2)
    }
    case 'alt': {
      if (!f.grounded && t < 12) f.v.y = Math.max(f.v.y, -1.5); if (t !== 12) return
      const c = Math.max(f.x.charge, 0.15); f.x.charge = 0; hand(A, f); line(D, f, A); lean(m, f, A, D, 900, 60, 0.985); const l = m.g.sight(T, A, D, 62) ? T.t : 62; mad(C, A, D, l); fire(m, f, A, D, 1 + c * 2, C)
      for (const o of m.f) if (o.team !== f.team && o.stance !== 'dead' && miss(o, A, C) < 0.45 + c * 0.25) strike(m, f, o, BLOW(11 + 8 * c, 8 + 5 * c, 4.4 + 7 * c, lifted(E, D, 20), 'alt', 'bolt', { freeze: 2 }))
      f.v.x -= D.x * 7; f.v.z -= D.z * 7; if (!f.grounded) f.v.y = Math.max(f.v.y, 2.5 - D.y * 9); return
    }
    case 'q': if (t === 8) { hand(A, f); line(D, f, A); lean(m, f, A, D, 42, 26, 0.95); toss(m, f, 'bolas', A, mul(C, D, 42), 0.6, 0.9, { bounce: 3, el: 'bolt' }); fire(m, f, A, D) } return
    case 'e': if (t === 8) { hand(A, f); line(D, f, A); mul(C, D, 19); C.y += 3.5; mad(C, C, f.v, 0.4); toss(m, f, 'pylon', A, C, 0.3, 1.6); fire(m, f, A, D) } return
    case 'shift':
      if (t === 2) { way(f.dir, f, p); f.power = f.flying ? 11 : len(f.v); f.safe = Math.max(f.safe, 7); fire(m, f, mid(A, f), f.dir, 2) }
      if (t >= 2 && t < 6) { // Eleven metres in four ticks, laid down in halves.
        mul(f.v, f.dir, 11 / (4 * TICK) * 0.5); if (f.dir.y > 0.05) f.grounded = false; f.drive = true; put(E, f.v); shift(m, f, f.v.x * TICK, f.v.y * TICK, f.v.z * TICK); put(f.v, E)
        set(A, f.p.x, f.p.y + 1, f.p.z); cleave(m, f, A, f.dir, 0.9, -1.1, BLOW(5, 5, 0.4, lifted(C, f.dir, 40), 'shift', 'bolt', { stun: 0.2 }))
      } else if (t === 6) { mul(f.v, f.dir, clamp(f.power, 11, 30)); f.v.y = f.grounded ? 0 : Math.max(f.v.y, 1.5); f.flying = false; f.x.charge = Math.min(f.x.charge + 0.3, 1) } return
    case 'r': {
      if (t === 1) f.power = len(f.v); if (t < 10 || t > 42) return
      if (t === 10) { line(f.dir, f, mid(A, f)); if (f.grounded) level(f.dir, f.dir); f.power = clamp(24 + Math.max(f.power, len(f.v)) * 0.75, 27, 42); f.x.armor = 0.55; fire(m, f, A, f.dir, 3) }
      // He can lean the line, not break it.
      if (f.grounded) level(D, f.aim); else put(D, f.aim); set(f.dir, mix(f.dir.x, D.x, 0.06), mix(f.dir.y, D.y, 0.06), mix(f.dir.z, D.z, 0.06)); norm(f.dir, f.dir); mul(f.v, f.dir, f.power); f.drive = true
      if (cleave(m, f, mid(A, f), f.dir, 1.8, -0.4, { dmg: 20, base: 9, scale: (20 + 1.1 * f.power) * 0.19, dir: lifted(C, f.dir, 24), what: 'r', el: 'bolt', freeze: 3 }) > 0) f.actT = Math.max(t, 30)
      if (f.actT >= 42) mul(f.v, f.dir, f.power * 0.55)
    }
  }
}

// Bastion-09: a maul, a cable, and a wall wherever one is wanted.
import { BODY, TICK, type Pad } from '../core/types'
import { type Body, type Sim, living, midY } from './core'
import { cleave, strike, wave, type Hit } from './blows'
import { BLOW, lay, lean, toss } from './things'
import { touch } from './ground'
import { fire, hand, line, stepIn, way } from './kit'
import { clamp, dist2, level, lifted, mad, mul, set, v3 } from './vec'
const A = v3(), C = v3(), D = v3(), E = v3(), T = touch()
export function bastion(m: Sim, f: Body, p: Pad) {
  const t = f.actT
  switch (f.act) {
    case 'basic': {
      const w = f.seq === 2 ? 10 : 9; if (t < w) { stepIn(f); f.x.heavy = Math.max(f.x.heavy, 0.05) } if (t === w + 1 && f.power > 0.5) mul(f.v, f.v, 0.35); if (t !== w) return
      const s = f.seq === 0 ? 0.35 : f.seq === 1 ? -0.35 : 0; set(E, f.dir.x - f.dir.z * s, 0, f.dir.z + f.dir.x * s)
      const h: Hit = f.seq === 2 ? { dmg: 18, base: 11, scale: 9.8, dir: lifted(D, f.dir, 34), freeze: 2, what: 'basic', el: 'stone' } : { dmg: 10.5 + f.seq * 2, base: 5.5, scale: 0.85, stun: 0.24, dir: lifted(D, E, 22), what: 'basic', el: 'steel' }
      set(A, f.p.x, f.p.y + 1.15, f.p.z); fire(m, f, mad(C, A, f.dir, 1.6), f.dir, f.seq === 2 ? 2 : 1); cleave(m, f, A, f.dir, f.seq === 2 ? 3.6 : 3.2, 0.2, h); return
    }
    case 'alt': {
      if (t === 1) f.done = f.grounded ? 0 : 1
      if (f.done === 0) { if (t < 11) stepIn(f); if (t !== 11) return; set(A, f.p.x, f.p.y + 1, f.p.z); fire(m, f, mad(C, A, f.dir, 1.5), f.dir, 2); cleave(m, f, A, f.dir, 3.4, 0.1, { dmg: 13, base: 12, scale: 5, stun: 0.15, dir: lifted(D, f.dir, 68), what: 'alt', el: 'stone', freeze: 3 }); return }
      // From the air: straight down, and the ground answers.
      if (f.done === 1) { if (t < 11) { f.v.y = Math.max(f.v.y, 1); mul(f.v, f.v, 0.9); f.drive = true; return } if (f.actT > 11) f.actT = 11; set(f.v, f.dir.x * 9, -38, f.dir.z * 9); f.drive = true; f.x.heavy = 0.2
        set(A, f.p.x, f.p.y + 0.9, f.p.z); cleave(m, f, A, f.dir, 1.5, -1.1, BLOW(13, 14, 5, set(D, f.dir.x * 0.2, -1, f.dir.z * 0.2), 'alt', 'stone', { spike: true }))
        if (f.grounded || f.landT <= 1) { f.done = 2; f.actT = 12; set(f.v, 0, 0, 0); set(A, f.p.x, f.p.y + 0.3, f.p.z); fire(m, f, A, f.dir, 3); f.struck = 0; wave(m, f, f.team, A, 4.4, BLOW(11, 11.5, 3, D, 'alt', 'stone', { freeze: 1 }), null, 1.6); lay(m, f, 'shock', f.p, 4.4, f.dir, 0.35, 2) } else if (++f.power > 120) f.actT = 40 }
      return
    }
    case 'q': if (t === 10) { hand(A, f); line(D, f, A); lean(m, f, A, D, 52, 24, 0.955); toss(m, f, 'harpoon', A, mul(C, D, 52), 0.85, 22 / 52, { el: 'steel' }); fire(m, f, A, D, 2) } return
    case 'e': {
      if (t !== 14) return; mad(A, f.p, f.dir, 3.4); if (m.g.below(T, A.x, A.y, A.z, 1.6, 9)) A.y = T.p.y; else A.y -= 0.5
      fire(m, f, A, f.dir, 2); const z = lay(m, f, 'wall', A, 3.5, f.dir, 6)
      // Whoever stands where it rises is thrown off it.
      for (const o of m.f) { if (o.team === f.team || !living(o)) continue; const x = o.p.x - A.x, zz = o.p.z - A.z, r = BODY[o.kind].r + 0.7, a = x * f.dir.z - zz * f.dir.x, b = x * f.dir.x + zz * f.dir.z; if (Math.abs(a) < 3.5 + r && Math.abs(b) < 0.55 + r && Math.abs(midY(o) - A.y - 1) < 3) strike(m, f, o, BLOW(9, 11, 2, lifted(D, f.dir, 55), 'e', 'stone')) }
      z.power = 1; return
    }
    case 'shift':
      if (t === 2) { way(D, f, p); const y = clamp(f.grounded ? Math.max(D.y, 0.16) : Math.max(D.y + 0.35, -0.3), -0.3, 0.85); level(E, D); const k = Math.sqrt(1 - y * y); set(f.dir, E.x * k, y, E.z * k); f.x.heavy = 0.5; f.grounded = false; f.flying = false; set(A, f.p.x, f.p.y + 1.2, f.p.z); fire(m, f, A, f.dir, 2) }
      if (t >= 2 && t < 20) { mul(f.v, f.dir, 13 / (18 * TICK)); f.drive = true; f.grounded = false; level(E, f.dir); set(A, f.p.x + E.x * 0.7, f.p.y + 1.2, f.p.z + E.z * 0.7); cleave(m, f, A, E, 1.6, -0.1, { dmg: 11, base: 10, scale: 4.4, dir: lifted(D, E, 32), what: 'shift', el: 'steel' }) }
      else if (t === 20) { mul(f.v, f.v, 0.45); f.jumpT = 20 } return
    case 'r': {
      if (t !== 16) return; fire(m, f, f.p, f.dir, 3); set(A, f.p.x, f.p.y + 0.5, f.p.z); lay(m, f, 'dome', A, 14, f.dir, 5, 1)
      // Fliers are dashed down; walkers feel their knees give.
      for (const o of m.f) { if (o.team === f.team || !living(o) || dist2(o.p, f.p) > 196) continue; strike(m, f, o, o.grounded ? BLOW(10, 9, 0.5, set(D, 0, 1, 0), 'r', 'void', { stun: 0.35 }) : BLOW(17, 14, 6, set(D, 0, -1, 0), 'r', 'void', { spike: true })) }
    }
  }
}

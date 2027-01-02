// Nobody stays locked in the rock. Falling stone, a shelf over a hollow or a hard throw can leave a fighter in a pocket with no way out; whoever struggles in one for three seconds is set back on open ground.
import { B, BODY } from '../core/types'
import { type Body, type Sim, endAct, pose, refresh, tell } from './core'
import { touch } from './ground'
import { flen, own, put, set } from './vec'
const T = touch(), STEP = 0.5, WIDE = 9, MOST = 1500, WAIT = 180, SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
/** Whether the air about a body is shut in on every side: flooded in half-metre steps, it never gets four metres away. */
export function shutIn(m: Sim, f: Body): boolean {
  const b = BODY[f.kind], r = Math.min(b.r, 0.45) * 0.9, seen = new Set<number>(), todo: number[][] = [[0, 0, 0]]; seen.add(0)
  while (todo.length) {
    const [i, j, k] = todo.pop()!; if (Math.abs(i) > WIDE || Math.abs(j) > WIDE + 3 || Math.abs(k) > WIDE || seen.size > MOST) return false
    for (const [u, v, w] of SIDES) {
      const x = i + u, y = j + v, z = k + w, id = (x + 32) * 4096 + (y + 32) * 64 + z + 32; if (seen.has(id)) continue; seen.add(id)
      const px = f.p.x + x * STEP, py = f.p.y + y * STEP, pz = f.p.z + z * STEP; if (!m.g.feel(T, px, py + r + 0.05, pz, r) && !m.g.feel(T, px, py + b.h - r, pz, r)) todo.push([x, y, z])
    }
  }
  return true
}
export function unpin(m: Sim, f: Body) {
  const x = f.x, dx = f.p.x - x.pinX, dy = f.p.y - x.pinY, dz = f.p.z - x.pinZ, p = m.pads[f.idx]
  if (dx * dx + dz * dz > 1.5 || dy * dy > 6 || f.stance === 'held' || f.stance === 'rail') { x.pinX = f.p.x; x.pinY = f.p.y; x.pinZ = f.p.z; x.pinT = 0; return }
  if (flen(p.go) < 0.3 && !(p.held & B.JUMP) || ++x.pinT < WAIT) return
  x.pinT = 0; if (!shutIn(m, f)) return
  let best = null, top = 1e9; for (const n of m.data.nav) { const d = (n.p.x - f.p.x) ** 2 + (n.p.z - f.p.z) ** 2; if (d < top && m.g.below(T, n.p.x, n.p.y + 1, n.p.z, 0.5, 3)) { top = d; best = n.p } }
  if (!best) return
  put(f.p, best); f.p.y += 0.2; set(f.v, 0, 4, 0); put(f.home, best); endAct(f); f.stun = 0; f.flying = false; f.grounded = false; f.safe = Math.max(f.safe, 45); refresh(f); pose(f, 'air'); tell(m, { k: 'geyser', who: f.id, p: own(f.p), mag: 12, other: f.id })
}

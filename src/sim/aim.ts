// From the eye behind the shoulder to what the hand means: the crosshair's true target, and a little help for thumbs.
import { BODY, type Match, type Pad, type V3 } from '../core/types'
import { type Sim, hero, living, mid } from './core'
import { touch } from './ground'
import { len, mad, norm, sub, v3, wrap } from './vec'
const dist2 = (a: V3, b: V3) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2
const A = v3(), C = v3(), D = v3(), T = touch()
/** Fills `at` and `aim` of `pad` for fighter `who`: what lies under the crosshair of an eye at `eye` looking along `dir`. Nothing nearer than the fighter itself is hit.
 * A near miss is forgiven: with nobody dead under the crosshair, the foe it all but touches is meant (`soft` metres wide at a distance, more at arm's length, where the eye looks past the shoulder). The view itself is never turned. */
export function aimPad(match: Match, who: number, eye: V3, dir: V3, pad: Pad, far = 80, soft = 0.25) {
  const m = match as Sim, f = m.f[who]; mid(C, f); sub(D, C, eye); const near = Math.max(D.x * dir.x + D.y * dir.y + D.z * dir.z + 0.3, 0.3); mad(A, eye, dir, near)
  let t = m.g.sight(T, A, dir, far) ? T.t : far
  let sure = false, near1: typeof f | null = null, top = 1, tb = 0
  for (const o of m.f) { if (o === f || o.team === f.team || !living(o)) continue; mid(C, o); sub(D, C, A); const b = D.x * dir.x + D.y * dir.y + D.z * dir.z; if (b < 0.5 || b > t) continue; const q = (D.x - dir.x * b) ** 2 + ((D.y - dir.y * b) * BODY[o.kind].r * 2 / BODY[o.kind].h) ** 2 + (D.z - dir.z * b) ** 2, r = BODY[o.kind].r + 0.15; if (q < r * r) { t = b; sure = true } else if (soft > 0) { const w = r + soft + 0.6 * Math.min(Math.max(1 - (Math.sqrt(dist2(o.p, f.p)) - 2.5) / 6, 0), 1), k = Math.sqrt(q) / w; if (k < top) { top = k; near1 = o; tb = b } } }
  mad(pad.at, A, dir, t)
  if (!sure && near1 && (tb < t + 0.6) && m.g.open(eye, mid(C, near1))) { const o = near1 as typeof f, h = BODY[o.kind].h * 0.34, r = BODY[o.kind].r * 0.5; mad(D, A, dir, tb); const x = D.x - C.x, z = D.z - C.z, l = Math.sqrt(x * x + z * z) || 1, k = Math.min(r / l, 1); pad.at.x = C.x + x * k; pad.at.z = C.z + z * k; pad.at.y = C.y + Math.min(Math.max(D.y - C.y, -h), h) }
  mid(A, f); A.y += 0.25; sub(D, pad.at, A); if (len(D) < 2.5) { pad.aim.x = dir.x; pad.aim.y = dir.y; pad.aim.z = dir.z } else norm(pad.aim, D)
}
/** Help for sticks and thumbs. `near` (0..1) says how close the crosshair is to a foe: give it to `Input.drag`. `yaw` and `pitch` are what the foe moved by since the last call, seen from the eye: turn the view by a part of them. */
export class Steady {
  near = 0; yaw = 0; pitch = 0; private id = -1; private y = 0; private p = 0
  look(match: Match, who: number, eye: V3, dir: V3, far = 34) {
    const m = match as Sim, f = m.f[who]; let best = -1, top = 0.982; this.yaw = this.pitch = 0
    for (const o of m.f) { if (o.team === f.team || !living(o) || !hero(o)) continue; sub(D, mid(C, o), eye); const l = len(D); if (l > far || l < 1) continue; const c = (D.x * dir.x + D.y * dir.y + D.z * dir.z) / l; if (c > top && m.g.open(eye, C)) { top = c; best = o.idx } }
    this.near = best < 0 ? 0 : Math.min((top - 0.982) / 0.014, 1); if (best < 0) { this.id = -1; return }
    sub(D, mid(C, m.f[best]), eye); const y = Math.atan2(D.x, D.z), p = Math.asin(D.y / len(D)); if (best === this.id) { this.yaw = wrap(y - this.y); this.pitch = p - this.p } this.id = best; this.y = y; this.p = p
  }
}

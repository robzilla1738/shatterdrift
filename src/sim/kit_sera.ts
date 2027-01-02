// Sera: water that comes back to the crosshair, and wind that decides where everyone ends up.
import { type Pad } from '../core/types'
import { hoist, type Body, type Field, type Sim, living, mid, pose, refresh, tell } from './core'
import { blame, strike } from './blows'
import { BLOW, lay, lean, toss } from './things'
import { touch } from './ground'
import { fire, hand, line, way } from './kit'
import { dist2, dot, len, level, mad, mix, mul, norm, own, put, set, smooth, sub, v3 } from './vec'
const A = v3(), C = v3(), D = v3(), E = v3(), T = touch()
export const orbOf = (m: Sim, f: Body): Field | null => { for (const z of m.zones) if (z.kind === 'orb' && z.who === f.id) return z; return null }
/** Where the orb is: resting, in flight, or beside her. */
const at = (o: typeof A, m: Sim, f: Body) => { const z = orbOf(m, f); if (z) return put(o, z.p); for (const q of m.proj) if (q.kind === 'orb' && q.who === f.id) return put(o, q.p); return mid(o, f) }
export function sera(m: Sim, f: Body, p: Pad) {
  const t = f.actT
  switch (f.act) {
    case 'basic': {
      level(f.dir, f.aim, f.dir); if (t !== (f.seq === 2 ? 6 : 5)) return
      hand(A, f); line(D, f, A); lean(m, f, A, D, 36, 26, 0.96); const s = f.seq === 0 ? 0.16 : f.seq === 1 ? -0.16 : 0; norm(C, set(C, D.x - D.z * s, D.y, D.z + D.x * s))
      const far = Math.min(Math.sqrt(dist2(f.at, A)), 24); toss(m, f, 'blade', A, mul(C, C, 36), f.seq === 2 ? 1.05 : 0.75, 0.72, { to: mad(v3(), A, D, Math.max(far, 6)), power: f.seq, el: 'water' }); return fire(m, f, A, D, f.seq === 2 ? 2 : 1)
    }
    case 'alt': if (t === 6) deflect(m, f); return
    case 'q': {
      if (t !== 8) return; hand(A, f); put(C, A); const z = orbOf(m, f); if (z) { if (dist2(z.p, f.at) < 900) put(C, z.p); z.life = 0 } // It flies on from where it hangs if that is near enough to matter.
      put(E, f.at); sub(D, E, A); if (len(D) > 24) mad(E, A, norm(D, D), 24); if (m.g.below(T, E.x, E.y, E.z, 0.5, 1.3)) E.y = T.p.y + 1.3
      sub(D, E, C); const l = Math.max(len(D), 0.5); toss(m, f, 'orb', C, mul(D, D, 32 / l), 1.2, l / 32, { to: own(E), el: 'water' }); return fire(m, f, A, norm(D, D), 1, E)
    }
    case 'e': if (t === 5) { const z = orbOf(m, f), on = z && dot(norm(E, sub(E, z.p, f.p)), f.aim) > 0.8 && p.held & 128 ? z.p : f.p; if (m.g.below(T, on.x, on.y, on.z, 0.5, 4)) put(A, T.p); else set(A, on.x, on.y - 0.8, on.z); fire(m, f, A, set(D, 0, 1, 0), 2); lay(m, f, 'updraft', A, 2.7, D, 1.2) } return
    case 'shift':
      if (t === 1) { way(f.dir, f, p); const k = f.grounded || f.flying ? 1 : hoist(f); f.dir.y = Math.max(f.dir.y, f.grounded ? 0 : 0.12); norm(f.dir, f.dir); if (f.dir.y > 0) f.dir.y *= k; f.power = f.flying ? 12 : len(f.v); f.safe = Math.max(f.safe, 8); f.flying = false; if (k > 0.5) { f.glide = 1; f.dodges = f.mods.dodges } fire(m, f, mid(A, f), f.dir, 1) }
      if (t <= 10) { mul(f.v, f.dir, mix(Math.max(26, f.power), Math.max(13, f.power * 0.9), smooth(4, 10, t))); if (f.dir.y > 0.1) f.grounded = false; f.drive = true } else if (t === 11) { f.jumpT = 20; if (!f.grounded) f.v.y = Math.max(f.v.y, 2) } return
    case 'r': if (t === 14) { at(A, m, f); fire(m, f, A, f.aim, 3); const z = orbOf(m, f); if (z) z.life = 0; A.y += 1.2; lay(m, f, 'eye', A, 8.5, f.dir, 1.3) }
  }
}
/** Turns everything in flight about her and her orb to where she looks. */
function deflect(m: Sim, f: Body) {
  at(A, m, f); fire(m, f, A, f.aim, 2); mid(C, f)
  for (const o of m.f) {
    if (!living(o)) continue; mid(E, o); const a = dist2(E, A), c = dist2(E, C)
    if (o.team === f.team) { if (Math.min(a, c) < 100) { o.x.haste = 4; if (o !== f && o.flying && o.stun > 0) { o.stun = 0; o.flying = false; set(o.launch, 0, 0, 0); mul(o.v, o.v, 0.35); refresh(o); pose(o, 'air'); f.rescues++; tell(m, { k: 'rescue', who: f.id, p: own(E), mag: 0.6, other: o.id }) } } }
    else if (o.flying && Math.min(a, c) < 256 && o.stance !== 'held' && o.doom === 0) { // Their flight now goes where she looks.
      const s = Math.max(len(o.stop > 0 ? o.launch : o.v), 24); sub(D, f.at, E); if (len(D) < 3 || dot(norm(D, D), f.aim) < 0) put(D, f.aim); mul(o.stop > 0 ? o.launch : o.v, D, s); o.stun = Math.max(o.stun, 28); o.cling = 0; pose(o, 'tumble'); if (o.hp > 0) o.hp = Math.max(o.hp - 3, 0.5); blame(o, f.id, 'alt'); o.shatterAt = f.mods.shatterAt; o.mag = s; tell(m, { k: 'deflect', who: f.id, p: own(E), mag: s, other: o.id })
    } else if (a < 34 || c < 20) strike(m, f, o, BLOW(5, 9.5, 1, set(D, f.aim.x, 0.4, f.aim.z), 'alt', 'wind'))
  }
  for (const q of m.proj) if (q.team !== f.team && q.kind !== 'gem' && q.kind !== 'pylon' && !q.dead && (dist2(q.p, A) < 49 || dist2(q.p, C) < 49)) { q.team = f.team; q.who = f.id; q.mask = 0; q.t = 0; if (q.kind === 'boulder') q.power = Math.min(q.power + 1, 3); mul(q.v, f.aim, Math.max(len(q.v), 20)); tell(m, { k: 'deflect', who: f.id, p: own(q.p), mag: 1, other: -1 }) }
}

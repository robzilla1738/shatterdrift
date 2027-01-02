// Wren, the Titanwright. Everything she makes can be used again: a pillar is a lift, a launcher and a wall; a boulder is struck onward by anything she owns; ice carries her and holds them.
import { B, TICK, type Pad } from '../core/types'
import { type Body, type Sim, hero, living, mid, pose, hoist, refresh, tell } from './core'
import { cleave, strike, target, type Hit } from './blows'
import { boulderNear, BLOW, drive, lay, lean, toss } from './things'
import { touch } from './ground'
import { fire, hand, line, stepIn, way } from './kit'
import { clamp, dist2, dot, fdist2, flen, len, level, lifted, mad, mix, mul, norm, own, put, set, sub, v3 } from './vec'

const A = v3(), C = v3(), D = v3(), E = v3(), F = v3(), T = touch()
const ARC = 22
export function wren(m: Sim, f: Body, p: Pad) {
  const t = f.actT
  switch (f.act) {
    case 'beam': if (t === 3) arc(m, f); return
    case 'basic': return fists(m, f)
    case 'alt': if (t === 6) shards(m, f); return
    case 'q': return boulder(m, f)
    case 'e': if (t === 4) raise(m, f, p); return
    case 'shift': return slide(m, f, p)
    case 'r': if (t === 1) tellHand(m, f); if (t === 18) grip(m, f); if (!f.grounded && t < 20) f.v.y = Math.max(f.v.y, -1.5); return
  }
}
/** Green lightning: at once, forgiving of aim, and on from the first to a second. Every fourth fork bites. */
function arc(m: Sim, f: Body) {
  level(f.dir, f.aim, f.dir); hand(A, f, -0.32); line(D, f, A); const fourth = f.x.arcs % 4 === 3; f.x.arcs++
  let o = target(m, f, f.aim, ARC, f.bot ? 0.985 : 0.955), far = o ? Math.sqrt(dist2(mid(C, o), A)) : ARC
  // Her own boulder in the way takes the charge instead, and goes.
  for (const q of m.proj) { if (q.kind !== 'boulder' || q.dead || q.team !== f.team || q.power >= 2 || q.t < 0.24) continue; sub(E, q.p, A); const l = len(E); if (l < far + 2 && dot(E, D) / l > 0.93) { fire(m, f, A, D, 2, q.p); drive(m, q, f, 'aether', 2); return } }
  if (!o) { const hit = m.g.sight(T, A, D, ARC), l = hit ? T.t : ARC; fire(m, f, A, D, fourth ? 2 : 1, mad(C, A, D, l)); return }
  sub(D, mid(C, o), A); norm(D, D); fire(m, f, A, D, fourth ? 2 : 1, C)
  const h: Hit = fourth ? BLOW(1.5, 5.5, 1.1, lifted(E, D, 28), 'beam', 'aether', { stun: 0.1 }) : BLOW(0.5, 2, 0.2, level(E, D), 'beam', 'aether', { quiet: true })
  strike(m, f, o, h)
  let n: Body | null = null, best = 49; for (const q of m.f) if (q !== o && q.team !== f.team && living(q) && q.safe <= 0) { const d = dist2(mid(E, q), C); if (d < best && m.g.open(C, E)) { best = d; n = q } }
  if (n) { mid(E, n); sub(F, E, C); tell(m, { k: 'fire', who: f.id, what: 'beam', seq: 99, p: own(C), d: own(norm(F, F)), to: own(E), power: 0.6 }); strike(m, f, n, BLOW(h.dmg * 0.6, 2, 0.2, F, 'beam', 'aether', { quiet: true })) }
}
/** Ice, stone, and both: the third throws them off; in the air it hammers down. */
function fists(m: Sim, f: Body) {
  const t = f.actT, w = f.seq === 2 ? 6 : 4; if (t < w) stepIn(f); if (t === w + 1 && f.power > 0.5) mul(f.v, f.v, 0.4); if (t !== w) return
  set(A, f.p.x, f.p.y + 1.1, f.p.z); const air = !f.grounded, up = f.aim.y > 0.35
  const h: Hit = f.seq === 0 ? { dmg: 5.5, base: 4, scale: 0.6, stun: 0.12, dir: lifted(D, f.dir, 20), what: 'basic', el: 'ice', chill: 1 } : f.seq === 1 ? { dmg: 6.5, base: 4.2, scale: 0.7, stun: 0.12, dir: lifted(D, f.dir, 24), what: 'basic', el: 'stone' }
    : air && !up ? { dmg: 12, base: 12, scale: 7.4, dir: lifted(D, f.dir, -52), what: 'basic', el: 'stone', spike: true, freeze: 3 } : { dmg: 12, base: 8.5, scale: 8.6, dir: lifted(D, f.dir, up ? 74 : 36), what: 'basic', el: 'stone', freeze: 1 }
  fire(m, f, mad(C, A, f.dir, 1), f.dir, f.seq === 2 ? 2 : 1)
  const q = boulderNear(m, f, mad(E, mid(E, f), f.aim, 1.3), 2.9, 0.1); if (q) { drive(m, q, f, f.seq === 0 ? 'ice' : 'stone'); f.stop = 5; f.landed++; return }
  if (cleave(m, f, A, f.dir, 2.4, 0.15, h) > 0 && air) f.v.y = Math.max(f.v.y, f.seq === 2 && !up ? 7 : 4.5)
}
function shards(m: Sim, f: Body) {
  hand(A, f, 0.32); line(D, f, A); lean(m, f, A, D, 46, 20, 0.95); fire(m, f, A, D, 1); const x = D.z, z = -D.x, l = Math.sqrt(x * x + z * z) || 1
  for (let k = -2; k <= 2; k++) { set(E, D.x + x / l * k * 0.075, D.y + (k % 2 ? 0.02 : 0), D.z + z / l * k * 0.075); mul(E, norm(E, E), 46 - Math.abs(k) * 2); toss(m, f, 'shard', A, E, 0.42, 0.5, { el: 'ice' }) }
  if (!f.grounded) { f.v.y = Math.max(f.v.y, 3.2); f.v.x -= D.x * 3; f.v.z -= D.z * 3 }
}
function boulder(m: Sim, f: Body) {
  const t = f.actT
  if (f.seq === 1) { // The same stone again.
    if (t !== 5) return; const q = boulderNear(m, f, f.p, 32, 0.3); if (q) { fire(m, f, q.p, f.dir, q.power + 1); drive(m, q, f, 'stone') } f.actT = 9; return
  }
  if (!f.grounded && t < 9) f.v.y = Math.max(f.v.y, -2)
  if (t !== 9) return
  level(E, f.dir); set(A, f.p.x + E.x * 0.9, f.p.y + 1.7, f.p.z + E.z * 0.9); line(D, f, A); lean(m, f, A, D, 34, 30, 0.95); const far = Math.min(Math.sqrt(dist2(f.at, A)), 34); mul(C, D, 34); C.y += 7 * far / 34
  toss(m, f, 'boulder', A, C, 0.85, 3.2, { power: 1, bounce: 2, el: 'stone' }); fire(m, f, A, D, 1)
}
/** Under the foe she looks at; held jump or nobody there, under herself; crouched, a wall before her. */
function raise(m: Sim, f: Body, p: Pad) {
  const low = (p.held & B.CROUCH) !== 0, self = (p.held & B.JUMP) !== 0, o = self || low ? null : target(m, f, f.aim, 19, f.bot ? 0.9 : 0.86)
  let who = f; if (low) { set(A, f.p.x + f.dir.x * 3.2, f.p.y, f.p.z + f.dir.z * 3.2) } else if (o && m.g.below(T, o.p.x, o.p.y, o.p.z, 1, 4)) { who = o; set(A, o.p.x + clamp(o.v.x, -14, 14) * 0.1, o.p.y, o.p.z + clamp(o.v.z, -14, 14) * 0.1) } else put(A, f.p)
  if (who !== f || low || f.grounded || m.g.below(T, A.x, A.y, A.z, 1, 2.4)) { if (m.g.below(T, A.x, A.y, A.z, 1.4, 5)) { level(E, f.dir); fire(m, f, T.p, E, 2); lay(m, f, 'pillar', T.p, 0.95, E, 6, 1); return } if (low) return }
  // Nothing underfoot: a slab bursts under her boots and is gone, but it is enough.
  const k = f.flying ? 1 : hoist(f); f.v.x = f.v.x * 0.9 + p.go.x * 5; f.v.z = f.v.z * 0.9 + p.go.z * 5; f.v.y = 15.5 * k; f.flying = false; f.cut = true; f.jumpT = 0; if (k > 0.5) refresh(f); pose(f, 'air'); fire(m, f, f.p, set(E, 0, 1, 0), 1); tell(m, { k: 'geyser', who: f.id, p: own(f.p), mag: 15.5, other: f.id }); strikeBelow(m, f)
}
function strikeBelow(m: Sim, f: Body) { set(A, f.p.x, f.p.y - 0.6, f.p.z); cleave(m, f, A, f.dir, 1.8, -1.1, BLOW(7, 11, 2.5, set(D, f.dir.x * 0.2, -1, f.dir.z * 0.2), 'e', 'stone', { spike: true })) }
/** Rides ice where she looks, sweeping legs; jump flies off it with all its speed. */
function slide(m: Sim, f: Body, p: Pad) {
  const t = f.actT, most = 46
  if (t === 1) { way(f.dir, f, p); f.power = Math.max(f.flying ? 11 : flen(f.v), 12); f.safe = Math.max(f.safe, 5); f.flying = false; f.hops = 0 }
  if (t < 2) return
  if (t === 2) { fire(m, f, f.p, f.dir, 1); pose(f, f.grounded ? 'slide' : 'air') }
  const on = t < 22 || (p.held & B.SHIFT) !== 0
  if (!on || t > most) { if (f.done === 0) { f.done = 1; f.actT = 50; mul(f.v, f.v, 0.86) } return }
  level(D, f.aim); const gl = flen(p.go); if (gl > 0.3) { level(E, p.go); if (dot(E, D) > -0.3) { set(D, D.x + E.x * 1.2, 0, D.z + E.z * 1.2); level(D, D) } else put(D, E) }
  const prey = t > 3 && f.landed === 0 ? target(m, f, f.dir, 11, 0.62) : null; if (prey && hero(prey)) { set(E, prey.p.x + prey.v.x * 0.12 - f.p.x, 0, prey.p.z + prey.v.z * 0.12 - f.p.z); level(E, E); if (dot(E, D) > 0.2) { mad(D, D, E, 1.6); level(D, D) } } // The ice leans toward legs.
  level(E, f.dir); const c = prey ? 0.17 : 0.11; set(E, mix(E.x, D.x, c), 0, mix(E.z, D.z, c)); level(E, E)
  f.power = t < 12 ? mix(f.power, 21, 0.3) : Math.max(f.power - 5 * TICK, 15)
  // Whoever has hopped over it finds the ribbon rising to meet them.
  const gap = prey ? Math.sqrt(fdist2(prey.p, f.p)) : 99, climb = prey && gap < 8 && !prey.grounded && Math.abs(prey.p.y - f.p.y) < 5.5 ? clamp((prey.p.y + prey.v.y * 0.1 - f.p.y) / Math.max(gap - 1, 1.5), -0.8, 0.8) : null; if (climb !== null && climb > 0.12 && f.grounded) { f.grounded = false; f.p.y += 0.04; pose(f, 'air') }
  if (f.grounded) { const n = f.n, y = -(E.x * n.x + E.z * n.z) / Math.max(n.y, 0.3); set(f.dir, E.x, 0, E.z); set(f.v, E.x * f.power, y * f.power * 0.9, E.z * f.power); if (f.stance !== 'slide') pose(f, 'slide') }
  else { const y = climb !== null ? climb : clamp(t < 16 ? Math.max(f.aim.y * 0.9 + 0.16, 0.05) : f.aim.y * 0.6 - 0.05, -0.6, 0.55); set(f.dir, E.x, 0, E.z); set(f.v, E.x * f.power, y * f.power, E.z * f.power) } // In the air she lays the ribbon as she goes.
  f.drive = true
  if (t % 6 === 2) { const on = m.g.below(T, f.p.x, f.p.y, f.p.z, 0.6, 2); lay(m, f, 'ice', on ? T.p : f.p, 1.7, E, 2.6, on ? 1 : 0) }
  set(A, f.p.x, f.p.y + 0.8, f.p.z); const q = boulderNear(m, f, set(C, f.p.x, f.p.y + 1, f.p.z), 2.2, 0.1); if (q) { drive(m, q, f, 'ice'); f.stop = 4 }
  cleave(m, f, A, E, 2.1, -0.2, { dmg: 7, base: 9.5, scale: 1, stun: 0.25, dir: lifted(C, E, 58), what: 'shift', el: 'ice', chill: 2, far: true })
  if (f.landed > 0 && f.done === 0 && p.held & B.ATTACK && t > 8) f.actT = Math.max(t, 8)
}
const spot = (m: Sim, f: Body) => {
  const o = target(m, f, f.aim, 30, 0.9); if (o) set(A, o.p.x + o.v.x * 0.2, o.p.y, o.p.z + o.v.z * 0.2); else put(A, f.at)
  sub(D, A, f.p); const l = flen(D); if (l > 28) { A.x = f.p.x + D.x / l * 28; A.z = f.p.z + D.z / l * 28 }
  if (m.g.below(T, A.x, A.y, A.z, 2, 14)) put(A, T.p); return A
}
function tellHand(m: Sim, f: Body) { put(f.from, spot(m, f)); lay(m, f, 'tell', f.from, 3.6, f.dir, 0.3, 1) }
function grip(m: Sim, f: Body) {
  // It leans after whoever it was meant for, a little.
  const o = target(m, f, f.aim, 32, 0.8); if (o && fdist2(o.p, f.from) < 36) { f.from.x = mix(f.from.x, o.p.x, 0.7); f.from.z = mix(f.from.z, o.p.z, 0.7) }
  if (m.g.below(T, f.from.x, f.from.y, f.from.z, 2, 6)) put(f.from, T.p); fire(m, f, f.from, f.dir, 3); lay(m, f, 'hand', f.from, 3.6, f.dir, 3)
}

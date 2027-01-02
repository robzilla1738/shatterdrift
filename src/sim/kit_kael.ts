// Kael: fists and coals. Blows landed in the air feed the fire; three coals make the next art burn.
import { B, TICK, type Pad } from '../core/types'
import { type Body, type Sim, endAct, hero, mid, pose, refresh, tell } from './core'
import { cleave, target, type Hit } from './blows'
import { lay } from './things'
import { touch } from './ground'
import { fire, hand, line, stepIn, way } from './kit'
import { clamp, flen, len, level, lifted, mad, mix, mul, norm, own, put, set, smooth, sub, v3 } from './vec'
const A = v3(), C = v3(), D = v3(), E = v3(), X = v3(), Y = v3(), T = touch(), T2 = touch()
export function kael(m: Sim, f: Body, p: Pad) {
  const t = f.actT
  switch (f.act) {
    case 'basic': case 'knee': case 'riposte': return fists(m, f)
    case 'q': if (t === 8) { if (m.g.below(T, f.p.x, f.p.y, f.p.z, 1, 5)) put(A, T.p); else put(A, f.p); const o = target(m, f, f.aim, 17, 0.9); if (o) level(f.dir, sub(D, o.p, f.p), f.dir); mad(A, A, f.dir, 0.6); fire(m, f, A, f.dir, f.power > 0.5 ? 3 : 2); lay(m, f, 'fissure', A, 17, f.dir, 0.9, f.power) } return
    case 'e': return cable(m, f, p)
    case 'shift':
      if (t === 2) { way(f.dir, f, p); if (!f.grounded) f.dir.y = Math.max(f.dir.y, 0.05); f.from.x = f.flying ? 11 : len(f.v); f.safe = Math.max(f.safe, 6); f.flying = false; fire(m, f, mid(A, f), f.dir, f.power > 0.5 ? 3 : 1) }
      if (t >= 2 && t <= 9) { mul(f.v, f.dir, mix(Math.max(30, f.from.x), Math.max(13, f.from.x * 0.9), smooth(4, 9, t))); if (f.dir.y > 0.1) f.grounded = false; f.drive = true
        if (cleave(m, f, mid(A, f), f.dir, 1.4, -1.1, { dmg: 10, base: f.power > 0.5 ? 13 : 7, scale: f.power > 0.5 ? 4 : 0.8, stun: 0.25, dir: lifted(D, f.dir, 50), what: 'shift', el: 'fire', far: true }) > 0) f.x.stacks = Math.min(f.x.stacks + 1, 3) } return
    case 'r': return comet(m, f)
  }
}
function fists(m: Sim, f: Body) {
  const t = f.actT, w = f.act === 'basic' && f.seq === 2 ? 5 : 4; if (t < w) stepIn(f); if (t === w + 1 && f.power > 0.5) mul(f.v, f.v, 0.4); if (t !== w) return
  const air = !f.grounded, h: Hit = f.act === 'riposte' ? { dmg: 17, base: 13, scale: 8.6, dir: lifted(D, f.dir, 18), freeze: 5, what: 'riposte', el: 'fire' } : f.act === 'knee' ? { dmg: 13, base: 9, scale: 8.8, dir: lifted(D, f.dir, 52), freeze: 1, what: 'knee', el: 'fire' }
    : f.seq === 0 ? { dmg: 7.6, base: 4, scale: 0.6, stun: 0.12, dir: lifted(D, f.dir, 20), what: 'basic', el: 'fire' } : f.seq === 1 ? { dmg: 7.6, base: 4.2, scale: 0.7, stun: 0.12, dir: lifted(D, f.dir, 24), what: 'basic', el: 'fire' } : { dmg: 14, base: 9, scale: 9.4, dir: lifted(D, f.dir, 36), freeze: 1, what: 'basic', el: 'fire' }
  set(A, f.p.x, f.p.y + 1.1, f.p.z); fire(m, f, mad(C, A, f.dir, 1), f.dir, f.seq === 2 || f.act !== 'basic' ? 2 : 1)
  if (cleave(m, f, A, f.dir, 2.45, 0.15, h) > 0 && air) { f.x.stacks = Math.min(f.x.stacks + 1, 3); f.v.y = Math.max(f.v.y, 4.5) }
}
/** A blow met his guard: nothing of it lands, and his answer is already on its way. */
export function riposte(m: Sim, att: Body | null, f: Body, h: Hit) {
  const close = att && (!h.far || Math.hypot(att.p.x - f.p.x, att.p.z - f.p.z) < 6)
  if (att) { sub(D, att.p, f.p); if (close) { att.stop = Math.max(att.stop, 14); if (hero(att)) { endAct(att); att.stun = Math.max(att.stun, 12); set(att.v, 0, 0, 0) } } } else mul(D, h.dir, -1)
  f.act = 'riposte'; f.actT = 0; f.seq = 2; f.struck = 0; f.landed = 0; level(f.dir, D, f.aim); const l = flen(D); f.power = att && l < 6 ? clamp((l - 1.6) / (5 * TICK), 0, 40) : 0; if (att) put(f.from, att.p)
  f.stop = 8; f.safe = 24; f.x.stacks = Math.min(f.x.stacks + 1, 3); f.cd.alt *= 0.5; f.energy = Math.min(f.energy + 20, 100); tell(m, { k: 'parry', who: f.id, p: own(mid(A, f)), mag: h.dmg, other: att?.id ?? -1 })
}
function cable(m: Sim, f: Body, p: Pad) {
  const t = f.actT
  if (t === 2) {
    hand(A, f); line(D, f, A); let hit = m.g.sight(T, A, D, 28)
    if (!hit) { // Near enough counts: looks about the crosshair in widening rings.
      norm(X, set(X, -D.z, 0, D.x)); set(Y, X.y * D.z - X.z * D.y, X.z * D.x - X.x * D.z, X.x * D.y - X.y * D.x)
      for (let r = 1; r < 6 && !hit; r++) for (let q = 0; q < 8; q++) { const a = q * 0.7853982, w = r * 0.075; mad(E, D, X, Math.cos(a) * w); norm(E, mad(E, E, Y, Math.sin(a) * w)); if (m.g.sight(T2, A, E, 28) && (!hit || T2.t < T.t)) { hit = true; T.t = T2.t; put(T.p, T2.p) } }
    }
    if (!hit) { f.cd.e = 0.8; f.energy = Math.min(f.energy + 14, 100); tell(m, { k: 'hook', who: f.id, p: own(mad(E, A, D, 28)), mag: 0 }); endAct(f); return }
    mid(C, f); sub(D, T.p, C); f.hook = own(T.p); f.hookLen = Math.max(len(D) * 0.94, 2); f.hookWho = -1; f.grounded = false; f.flying = false; f.latched = false; norm(D, D); mad(f.v, f.v, D, 7); f.v.y += 2; pose(f, 'grapple'); tell(m, { k: 'hook', who: f.id, p: own(T.p), mag: 1 }); fire(m, f, A, D, 1, T.p); return
  }
  if (f.stance !== 'grapple' || !f.hook) return
  f.jumps = 1 + f.mods.extra; if (t < 14 && !(p.held & B.E)) f.latched = true // A tap leaves him hanging on; a held button lets go when it is let go.
  mid(C, f); sub(D, f.hook, C); const l = len(D); norm(D, D)
  if (f.press <= 3 || (!f.latched && t >= 14 && !(p.held & B.E)) || (f.latched && p.hit & (B.E | B.CROUCH)) || l < 2 || t > 130 || (f.grounded && t > 12) || (t > 20 && !m.g.open(C, mad(E, f.hook, D, -0.4)))) {
    const s = len(f.v); mul(f.v, f.v, clamp(1.12, 1, 36 / Math.max(s, 1))); f.v.y = Math.max(f.v.y + 3, l < 3.5 ? 9.5 : 5) // Over the lip rather than into it.
    const at = own(f.hook); f.press = 99; f.jumpT = 20; f.cut = true; pose(f, 'air'); f.latched = false; f.hook = null; endAct(f); tell(m, { k: 'hook', who: f.id, p: at, mag: 2 })
  }
}
/** Up, a breath, and down like a stone: a true spike for anyone met on the way. */
function comet(m: Sim, f: Body) {
  const t = f.actT, hot = f.power > 0.5 ? 1.15 : 1
  if (t === 1) { set(f.v, f.v.x * 0.4, 37, f.v.z * 0.4); f.grounded = false; f.flying = false; f.x.armor = 1.4; f.done = 0; tell(m, { k: 'airjump', who: f.id, p: own(f.p), mag: 1 }) }
  if (t < 18) { const go = m.pads[f.idx].go; set(f.v, f.v.x * 0.95 + go.x * 0.5, f.v.y * 0.88, f.v.z * 0.95 + go.z * 0.5); f.drive = true; return }
  if (t === 18) { const o = target(m, f, f.aim, 40, 0.85); mid(A, f); if (o) { mid(C, o); mad(C, C, o.v, 0.2) } else put(C, f.at); sub(D, C, A); norm(D, D); const y = clamp(D.y, -0.985, -0.5), k = Math.sqrt(1 - y * y); level(E, D, f.dir); set(f.dir, E.x * k, y, E.z * k); f.x.armor = 1.5; fire(m, f, A, f.dir, 2) }
  if (f.done) return
  if (f.grounded || f.landT <= 1) { // Earth.
    f.done = 1; f.actT = 128; set(f.v, 0, 0, 0); f.x.armor = 0.2; f.struck = 0; tell(m, { k: 'fire', who: f.id, what: 'r', seq: 1, p: own(f.p), d: v3(0, 1, 0), power: 3 }); set(A, f.p.x, f.p.y + 0.6, f.p.z); lay(m, f, 'shock', f.p, 5.2, f.dir, 0.4, 3)
    cleave(m, f, A, f.dir, 5.2, -1.1, { dmg: 19, base: 11, scale: 8 * hot, dir: set(D, 0, 0.8, 1), what: 'r', el: 'fire', freeze: 2 }, true); return
  }
  // The fall bends after whoever it was meant for, as far as a falling man can.
  const o = target(m, f, f.dir, 30, 0.9); if (o && t < 128) { mid(A, f); sub(D, mid(C, o), A); norm(D, D); D.y = Math.min(D.y, -0.4); norm(D, D); mad(f.dir, f.dir, D, 0.05); norm(f.dir, f.dir) }
  mul(f.v, f.dir, 44); f.drive = true
  if (cleave(m, f, mid(A, f), f.dir, 1.7, -0.5, { dmg: 26, base: 20, scale: 8.5 * hot, dir: lifted(D, f.dir, -80), what: 'r', el: 'fire', spike: true, freeze: 3 }) > 0) { // Off their back and safely up.
    level(E, f.dir); set(f.v, -E.x * 5, 17, -E.z * 5); endAct(f); f.x.armor = 0; refresh(f); f.jumpT = 20; f.cut = true; f.grounded = false; pose(f, 'air'); f.drive = true
  } else if (t > 128) endAct(f)
}

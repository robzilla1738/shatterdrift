// Choosing and timing: presses wait their turn, blows flow into one another, and the tail of anything that has done its work gives way.
import { B, BODY, TICK, type Act, type V3 } from '../core/types'
import { type Body, type Sim, able, endAct, hero, mid, pose, tell } from './core'
import { target, wave } from './blows'
import { heavy } from './body'
import { beast, beastChoose } from './beasts'
import { bastion } from './kit_bastion'
import { kael } from './kit_kael'
import { sera } from './kit_sera'
import { vane } from './kit_vane'
import { wren } from './kit_wren'
import { moveOf } from './moves'
import { boulderNear } from './things'
import { clamp, dot, flen, len, level, mad, mix, mul, norm, own, put, set, smooth, v3 } from './vec'

/** A press is remembered this long. */
export const KEEP = 11
const ACTS = { wren, vane, bastion, sera, kael } as const
const KEYS: [number, 'alt' | 'q' | 'e' | 'r' | 'shift'][] = [[B.ALT, 'alt'], [B.Q, 'q'], [B.E, 'e'], [B.R, 'r'], [B.SHIFT, 'shift']]
const A = v3(), D = v3()

export function kit(m: Sim, f: Body) {
  f.drive = false; if (!able(f) || f.act === 'mantle') return
  if (f.act !== '') f.actT++
  if (hero(f)) choose(m, f); else beastChoose(m, f)
  if ((f.act as Act) === '') return
  if (!hero(f)) beast(m, f)
  else if (f.act === 'dodge') dodging(f)
  else if (f.act !== 'tech') {
    // Arts look where the crosshair does until they go off.
    if (f.act !== 'basic' && f.act !== 'knee' && f.act !== 'riposte' && f.act !== 'shift' && f.actT < moveOf(f.kind, f.act).w) level(f.dir, f.aim, f.dir)
    ACTS[f.kind as keyof typeof ACTS](m, f, m.pads[f.idx])
  }
  if ((f.act as Act) !== '' && f.stop === 0 && f.stance !== 'grapple' && f.actT >= moveOf(f.kind, f.act, f.seq).n) endAct(f)
}
export const ready = (f: Body, k: 'alt' | 'q' | 'e' | 'r' | 'shift') => f.cd[k] <= 0 && (k === 'r' ? f.ult >= 1 : f.energy >= moveOf(f.kind, k).cost)

function choose(m: Sim, f: Body) {
  const p = m.pads[f.idx], mv = moveOf(f.kind, f.act, f.seq), t = f.actT
  const open = f.act === '' || (f.act === 'basic' && t >= mv.k) || (f.act === 'tech' && t > 4) || (f.act === 'beam' && t >= 6)
  // Once a blow has done its work its tail gives way; once it has landed, sooner.
  const past = open || t >= mv.c || (f.landed > 0 && t > mv.w + 1 && f.act !== 'r')
  if (f.wantT <= KEEP && f.want && f.want !== B.ATTACK) {
    const w = f.want
    if (w === B.RELIC) { f.wantT = 99; if (f.mods.vent && f.cd.relic <= 0) vent(m, f); return }
    if (w === B.DODGE) { if (past && canDodge(f)) dodge(m, f); return }
    if (past) for (const [bit, k] of KEYS) {
      if (w !== bit) continue
      if (ready(f, k) && f.carrying === '' && !((k === 'shift' || (k === 'e' && f.kind === 'kael')) && !f.grounded && heavy(m, f))) return begin(m, f, k, 0)
      // A second press of Q sends a boulder already in flight on its way again.
      if (k === 'q' && f.kind === 'wren' && f.energy >= 8) { const q = boulderNear(m, f, f.p, 26, 0.3); if (q && q.who === f.id && q.power < 3) { f.energy -= 8; f.wantT = 99; f.done = 1; begin(m, f, 'q', 1); return } }
      // Shift is never a dead key: with the art still cooling it is a plain dodge.
      if (k === 'shift' && canDodge(f)) return dodge(m, f)
      if (f.wantT === 0) tell(m, { k: 'dry', who: f.id, p: own(f.p), mag: k !== 'r' && f.cd[k] <= 0 ? 1 : 0, what: k })
    }
  }
  // A held strike does not take the ice from under her: it waits for a landed sweep, or a fresh press.
  const pressed = (p.held & B.ATTACK) !== 0 || (f.wantT <= KEEP && f.want === B.ATTACK)
  if (!pressed || f.carrying !== '' || !(open || (f.act === 'dodge' && t >= 9) || (f.act === 'shift' && t >= mv.c && (f.kind !== 'wren' || f.landed > 0 || (p.hit & B.ATTACK) !== 0)) || (f.act !== 'basic' && f.act !== 'beam' && (f.act !== 'shift' || f.kind !== 'wren') && past))) return
  const seq = f.act === 'basic' ? (f.seq + 1) % 3 : f.chainT < 24 && f.seq < 2 ? f.seq + 1 : 0
  if (f.kind === 'kael' && !f.grounded && (f.chainT < 32 || f.act === 'basic') && f.jumpT < 34 && f.seq < 2) return begin(m, f, 'knee', 2)
  if (f.kind === 'wren' && !target(m, f, f.aim, 3.9, 0.2) && !boulderNear(m, f, mad(A, mid(A, f), f.aim, 1.2), 2.8)) return begin(m, f, 'beam', f.act === 'beam' ? f.seq + 1 : 0)
  begin(m, f, 'basic', seq)
}
export function begin(m: Sim, f: Body, act: Act, seq: number) {
  const mv = moveOf(f.kind, act, seq)
  f.act = act; f.actT = 0; f.seq = seq; f.done = 0; f.struck = 0; f.landed = 0; f.wantT = 99; put(f.from, f.p); f.power = 0; level(f.dir, f.aim, f.dir)
  if (f.stance === 'slide' && act !== 'basic' && act !== 'beam' && act !== 'shift' && f.kind !== 'vane') pose(f, 'ground')
  if (act === 'alt' || act === 'q' || act === 'e' || act === 'shift' || act === 'r') {
    if (act === 'r') { f.ult = 0; f.cd.r = f.cdMax.r } else if (!(act === 'q' && seq === 1)) { f.cd[act] = f.cdMax[act]; f.energy -= mv.cost }
    // Three coals of ignition spend themselves on the next art that strikes.
    if (f.kind === 'kael' && f.x.stacks >= 3 && act !== 'e' && act !== 'alt') { f.power = 1; f.x.stacks = 0 }
  }
  if (act !== 'beam' || seq === 0) tell(m, { k: 'cast', who: f.id, what: act, seq, p: own(mid(A, f)), d: own(f.dir) })
  // Fists turn to, and step in on, whoever is close and roughly ahead.
  if ((act === 'basic' && (f.kind === 'bastion' || f.kind === 'kael' || f.kind === 'wren')) || act === 'knee' || (act === 'alt' && f.kind === 'bastion')) {
    const ease = f.bot ? 0 : 1, o = target(m, f, f.aim, (f.kind === 'bastion' ? 5 : 4.4) + 1.3 * ease, 0.3 - 0.4 * ease); if (!o) return
    set(D, o.p.x - f.p.x, 0, o.p.z - f.p.z); const l = flen(D); if (l > 0.1) mul(f.dir, D, 1 / l)
    // Closes the gap by the tick of the blow.
    f.power = clamp((l - BODY[o.kind].r - BODY[f.kind].r - 0.35) / ((mv.w + 1) * TICK), 0, 25); put(f.from, o.p)
  }
}
/** The step into a blow. In the air it meets the other's height as well. */
export function stepIn(f: Body) {
  if (f.power <= 0.5) return
  f.v.x = f.dir.x * f.power; f.v.z = f.dir.z * f.power; if (!f.grounded) f.v.y = mix(f.v.y, clamp((f.from.y - f.p.y) * 9, -9, 9), 0.4); f.drive = true
}
export const canDodge = (f: Body) => f.stance !== 'rail' && f.stance !== 'grapple' && (f.grounded ? f.dashCd <= 0 : f.dodges > 0)
/** Ground: a low dash. Air: a burst along the stick, up if jump is held, down if crouch is. */
function dodge(m: Sim, f: Body) {
  const p = m.pads[f.idx], gl = flen(p.go)
  if (f.grounded) { if (gl > 0.2) level(f.dir, p.go); else { level(f.dir, f.aim); mul(f.dir, f.dir, -1) } f.dashCd = 0.7 }
  else { f.dodges--; set(D, p.go.x, p.held & B.JUMP ? 0.75 : p.held & B.CROUCH ? -0.8 : gl > 0.2 ? 0.18 : 0, p.go.z); if (len(D) > 0.2) norm(f.dir, D); else norm(f.dir, f.aim) }
  // Speed along the dash is kept. Most of what a blow was still carrying is not shaken off.
  const along = dot(f.v, f.dir); if (f.flying) { mad(f.from, f.v, f.dir, -Math.max(along, 0)); mul(f.from, f.from, 0.7) } else set(f.from, 0, 0, 0)
  f.power = clamp(Math.max(along, 0), 8, 24); f.act = 'dodge'; f.actT = 0; f.done = 0; f.struck = 0; f.seq = f.grounded ? 0 : 1; f.wantT = 99; f.safe = Math.max(f.safe, 11); f.flying = false; f.landed = 0; pose(f, f.grounded ? 'ground' : 'air')
  tell(m, { k: 'dodge', who: f.id, p: own(mid(A, f)), mag: f.seq })
}
/** Quick off the mark, then handing its speed back to the legs. */
function dodging(f: Body) { const t = f.actT; if (t > 11) return; const s = mix(Math.max(f.seq ? 19 : 18, f.power), Math.max(10, f.power), smooth(5, 11, t)); set(f.v, f.dir.x * s + f.from.x, f.dir.y * s + f.from.y, f.dir.z * s + f.from.z); f.drive = true }
/** Zero-Point Discharge. */
function vent(m: Sim, f: Body) {
  f.x.over = 0; f.hp = Math.min(f.hp + f.hpMax * 0.35, f.hpMax); f.broken = false; f.cd.relic = f.cdMax.relic; mid(A, f); tell(m, { k: 'relic', who: f.id, p: own(A), mag: 35 })
  wave(m, f, f.team, own(A), 5.5, { dmg: 4, base: 17, scale: 1.5, dir: v3(), what: '', el: 'void', far: true })
}
/** Where a dash goes: the stick, tilted by the eye when pushing forward; the crosshair when the stick is still. */
export function way(o: V3, f: Body, p: { go: V3; held: number }) {
  const gl = flen(p.go); if (gl < 0.2) { put(o, f.aim); if (f.grounded) o.y = Math.max(o.y, 0); return norm(o, o) }
  level(D, f.aim); const gx = p.go.x / gl, gz = p.go.z / gl; let y = f.aim.y * Math.max(gx * D.x + gz * D.z, 0); if (f.grounded) y = Math.max(y, 0); if (p.held & B.JUMP) y = Math.max(y, 0.6); const k = Math.sqrt(Math.max(1 - y * y, 0.05)); return norm(o, set(o, gx * k, y, gz * k))
}
export const hand = (o: V3, f: Body, side = 0.28) => { level(D, f.aim); return set(o, f.p.x + D.x * 0.45 - D.z * side, f.p.y + BODY[f.kind].h * 0.72, f.p.z + D.z * 0.45 + D.x * side) }
/** From `p` to the point under the crosshair. */
export const line = (o: V3, f: Body, p: V3) => { const x = f.at.x - p.x, y = f.at.y - p.y, z = f.at.z - p.z, l = Math.sqrt(x * x + y * y + z * z); return l < 2 || (x * f.aim.x + y * f.aim.y + z * f.aim.z) / l < 0.3 ? put(o, f.aim) : set(o, x / l, y / l, z / l) }
export const fire = (m: Sim, f: Body, p: V3, d: V3, power = 1, to?: V3) => tell(m, { k: 'fire', who: f.id, what: f.act, seq: f.seq, p: own(p), d: own(d), power, ...(to ? { to: own(to) } : {}) })

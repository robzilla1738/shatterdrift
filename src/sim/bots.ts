// Minds for everyone nobody holds the controls of. They press pads like anyone else, see the others a little late, aim with a hand that shakes, turn no faster than a wrist, lose the thread now and then, and never know anything a person could not.
// Three layers: the squad shares out work twice a second (bots_squad), each settles whom, where and with what eight times a second (bots_fight), and here, every tick, feet, eyes and reflexes carry it out.
import { B, BODY, TICK, type V3 } from '../core/types'
import { type Body, type Sim, living, mid, rand } from './core'
import { ready } from './kit'
import { offstage } from './body'
import { touch } from './ground'
import { hands, tactics, tap, warned } from './bots_fight'
import { lost, nodeAt, onward } from './bots_nav'
import { type Mind, nature } from './bots_squad'
import { clamp, dist2, fdist2, flen, len, level, mad, mix, mul, norm, put, set, sub, v3, wrap } from './vec'
export { council, mind, type Mind } from './bots_squad'

/** Gentle, fair, fierce. `react`: ticks late; `shake`: how far the hand wanders; `turn`: fastest turn, radians a second; `di`: how well it steers its own flight; `lapse`: seconds between losing the thread. */
export const SKILL = [
  { react: 22, shake: 0.085, turn: 5.2, tech: 0.1, di: 0.25, combo: 0.28, pause: 62, press: 65, rest: 290, dodge: 0.08, herd: 0.25, lapse: 5, home: 14 },
  { react: 14, shake: 0.045, turn: 8.5, tech: 0.4, di: 0.65, combo: 0.62, pause: 34, press: 110, rest: 160, dodge: 0.32, herd: 0.8, lapse: 11, home: 7 },
  { react: 9, shake: 0.022, turn: 12.5, tech: 0.68, di: 0.9, combo: 0.9, pause: 17, press: 150, rest: 120, dodge: 0.55, herd: 1.15, lapse: 24, home: 3 },
]
const A = v3(), D = v3(), T = touch()
const BITS = [B.ATTACK, B.Q, B.E, B.R, B.SHIFT, B.ALT, B.JUMP, B.CROUCH, B.USE, B.RELIC, B.DODGE]

export function botMind(m: Sim, f: Body, w: Mind) {
  const p = m.pads[f.idx], s = SKILL[f.tier]; p.hit = 0
  if (!living(f) || m.phase === 'count' || m.mode === 'range') { p.held = 0; set(p.go, 0, 0, 0); w.live = false; return }
  if (!w.live) { w.live = true; if (!w.weight) { nature(m, f, w); w.weight = 1 } w.yaw = f.yaw; w.pitch = 0; w.wy = w.wp = 0; w.hold.fill(0); w.held = 0; w.cast = 0; w.rest = 20 + rand(m) * 40; w.foe = -1; w.easy = false; w.beat = s.press; w.mate = -1; put(w.was, f.p); w.stepT = 0; w.me.t = w.them.t = -99; put(w.step, f.p); put(w.spot, f.p) }
  for (let k = 0; k < 11; k++) if (w.hold[k] > 0) w.hold[k]--
  if (w.castT > 0) w.castT--; else w.cast = 0
  if (w.rest > 0) w.rest--; if (w.sideT > 0) w.sideT--; if (w.hopT > 0) w.hopT--; if (w.lowT > 0) w.lowT--; if (w.freeT > 0) w.freeT--; if (w.after > 0) w.after--
  if (w.beat > 0) w.beat--; else { w.easy = !w.easy; const n = w.easy ? s.rest * (1.5 - w.nerve) : s.press * (0.6 + 0.8 * w.nerve); w.beat = n * (0.6 + 0.8 * rand(m)) }
  // Everybody's mind wanders: for half a second nothing is pressed and nothing is noticed.
  if (--w.lapse < -25 - 14 * (2 - f.tier)) w.lapse = s.lapse * 60 * (0.5 + rand(m))
  set(p.go, 0, 0, 0)
  if ((m.tick + f.idx * 3) % 7 === 0) tactics(m, f, w)
  if (f.stop > 0 && (f.launch.x || f.launch.y || f.launch.z || f.cling > 0) || f.stun > 0) hurt(m, f, w, p)
  else { w.hurt = false; w.tech = 0
    if (f.stance === 'grapple' && f.hookWho < 0) grappled(m, f, w, p.go)
    else if (w.freeT <= 0 && f.act !== 'mantle' && falling(m, f)) home(m, f, w, p.go, s.home)
    else { w.homeT = 0; feet(m, f, w, p.go) }
    if (w.lapse > 0) hands(m, f, w) }
  eyes(m, f, w, p, s)
  let held = 0; for (let k = 0; k < 11; k++) if (w.hold[k] > 0) held |= BITS[k]
  p.held = held; p.hit = held & ~w.held; w.held = held
  const l = flen(p.go); if (l > 1) mul(p.go, p.go, 1 / l)
}
const falling = (m: Sim, f: Body) => !f.grounded && f.stance !== 'rail' && offstage(m, f, 15) && f.p.y < f.home.y + 4 && (f.v.y < 2 || f.p.y < f.home.y)

/** In flight from a blow: lean toward the middle of things, and be ready for the wall. */
function hurt(m: Sim, f: Body, w: Mind, p: Sim['pads'][0]) {
  const s = SKILL[f.tier]; w.cast = 0
  if (!w.hurt) { w.hurt = true; w.tech = rand(m) < s.tech ? 1 : 2; if (rand(m) < s.di) { sub(D, m.data.blast.c, f.p); level(D, D); w.out.x = D.x; w.out.z = D.z } else set(w.out, rand(m) - 0.5, 0, rand(m) - 0.5) }
  const v = f.stop > 0 ? f.launch : f.v; set(p.go, w.out.x, 0, w.out.z); if (v.y > 14 && Math.abs(v.y) > flen(v)) w.hold[7] = 2; else if (flen(v) > 24 && v.y < 10) w.hold[6] = 2
  if (w.tech === 1) { if (f.cling > 0 && f.cling < 6) tap(w, B.JUMP, 2); else if (!f.grounded && f.v.y < -6 && f.tech > 18 && m.g.below(T, f.p.x, f.p.y, f.p.z, 0.5, -f.v.y * TICK * 5 + 0.2)) tap(w, B.JUMP, 2) }
}

/** Running, sliding, leaping: gets to `spot` if it is set to walk, circles if it is there. */
function feet(m: Sim, f: Body, w: Mind, go: V3) {
  const o = w.foe >= 0 && living(m.f[w.foe]) ? m.f[w.foe] : null, air = !f.grounded
  if (w.sideT <= 0) { w.sideT = 35 + rand(m) * 70; w.side = rand(m) < 0.5 ? -1 : 1 }
  if (w.freeT > 0) { put(go, w.free); return }
  if (f.stance === 'rail') { if (f.stanceT > 40 && fdist2(f.p, w.spot) < 90 && rand(m) < 0.1) tap(w, B.JUMP, 3); return }
  sub(D, w.spot, f.p); const far = flen(D)
  if (!w.direct) { if (--w.stepT <= 0 || fdist2(w.step, f.p) < 3) { put(w.step, onward(m, f.p, w.spot)); w.stepT = 16 } sub(D, w.step, f.p) }
  const l = flen(D); level(D, D)
  if (l > w.slack) { const q = o && w.see && w.far < 20 && far < 9 ? w.side * 0.5 : 0; set(go, D.x - D.z * q, 0, D.z + D.x * q); mul(go, go, clamp(l / 2.5, 0.35, 1)) }
  else if (o && w.see && w.far < 24) { sub(D, o.p, f.p); level(D, D); set(go, -D.z * w.side * 0.85, 0, D.x * w.side * 0.85) } // Never quite still in front of someone.
  else { sub(D, w.spot, f.p); const k = clamp(flen(D) - 1.4, -0.6, 0.6); level(D, D); set(go, D.x * k - D.z * w.side * 0.45, 0, D.z * k + D.x * w.side * 0.45) }
  warned(m, f, w, go)
  const gl = flen(go), v = flen(f.v), run = gl > 0.3
  if (!air && run) {
    level(D, go); const sp = Math.max(v * 0.22, 1.1)
    if (!m.g.below(T, f.p.x + D.x * sp, f.p.y, f.p.z + D.z * sp, 1.2, 4)) {
      // Nothing ahead. If the way on lies beyond, leap it; otherwise stay here.
      const to = w.direct ? w.spot : w.step, gap = Math.sqrt(fdist2(to, f.p)), dy = to.y - f.p.y; if (!w.direct && gap > 2 && gap < 17 && dy < 5 && (to.x - f.p.x) * D.x + (to.z - f.p.z) * D.z > 0.8 * gap) { if (!m.g.below(T, f.p.x + D.x * 0.7, f.p.y, f.p.z + D.z * 0.7, 1, 3) || v > 6) { tap(w, B.JUMP, 22); w.free.x = D.x; w.free.z = D.z; w.freeT = 20 } }
      else if (w.direct || dy > -3 || gap > 17) { sub(A, m.data.blast.c, f.p); if (w.me.t > m.tick - 90) inland(w, A); level(A, A); const c = go.x * A.x + go.z * A.z; if (c < 0.2) { set(go, go.x * 0.25 + A.x, 0, go.z * 0.25 + A.z); w.side = -w.side; w.sideT = 30 } }
    }
    if (l > 2.5 && f.wallT < 4 && f.wall.x * D.x + f.wall.z * D.z < -0.4) tap(w, B.JUMP, 14)
    // Speed is the fun of it: slide where there is room, leap out of the slide.
    const fast = w.flair * (0.5 + 0.25 * f.tier), calm = !o || w.far > 13
    if (w.lowT > 0) { w.hold[7] = 2; if (w.lowT === 1 && rand(m) < 0.75) tap(w, B.JUMP, 12) } else if (calm && v > 7 && f.slideCd <= 0 && l > 9 && (m.tick + f.idx * 7) % 20 === 0 && rand(m) < fast) w.lowT = 24 + rand(m) * 22
    else if (!calm && w.hopT <= 0) { w.hopT = 50 + rand(m) * 130; if (rand(m) < fast) tap(w, B.JUMP, 4 + rand(m) * 14) }
    if (calm && l > 15 && w.rest <= 0 && ready(f, 'shift') && f.energy > 75 && f.kind !== 'bastion' && rand(m) < 0.02 * fast && m.g.below(T, f.p.x + D.x * 11, f.p.y, f.p.z + D.z * 11, 3, 6)) { put(w.free, D); w.freeT = 8; tap(w, B.SHIFT, f.kind === 'wren' ? 34 : 3); w.rest = 40 }
  } else if (air && run) {
    if (f.wallT < 4 && f.v.y < 2 && f.hops < 3 && (w.spot.y > f.p.y + 1 || !w.direct)) tap(w, B.JUMP, 10)
    // A long leap is stretched by the second jump, at its top or when it will fall short.
    const to = w.direct ? w.spot : w.step; if (f.v.y < -1 && f.jumps > 0 && f.airT > 14 && (to.y > f.p.y + 0.5 || !m.g.below(T, f.p.x + f.v.x * 0.35, f.p.y, f.p.z + f.v.z * 0.35, 1, 7)) && fdist2(to, f.p) > 6) tap(w, B.JUMP, 14)
  }
  if (run && fdist2(f.p, w.was) < 0.0016 * (1 + v)) { if (++w.stuck > 26) { w.stuck = 0; tap(w, B.JUMP, 14); w.side = -w.side; if (rand(m) < 0.4) { set(w.free, rand(m) - 0.5, 0, rand(m) - 0.5); level(w.free, w.free); w.freeT = 22 } w.stepT = 0 } } else if (w.stuck > 0) w.stuck--; put(w.was, f.p)
}
const inland = (w: Mind, o: V3) => { let x = 0, z = 0; for (let k = 0; k < 12; k++) { const e = Math.min(w.me.edge[k], 20); x += Math.sin(k * 0.5236) * e; z += Math.cos(k * 0.5236) * e } if (x * x + z * z > 4) set(o, x, 0, z) }

/** Everything it has, in order, to get back to where it last stood. */
function home(m: Sim, f: Body, w: Mind, go: V3, late: number) {
  w.cast = 0; if (++w.homeT < late) return
  if (w.homeT === late + 1) { const n = nodeAt(m, f.p); put(w.out, f.home); if (n >= 0 && (lost(m, f.home) || dist2(m.data.nav[n].p, f.p) < dist2(f.home, f.p) * 0.6)) put(w.out, m.data.nav[n].p) }
  const H = w.out; sub(D, H, f.p); const l = flen(D), y = H.y - f.p.y; level(D, D); put(go, D); put(w.look, H); w.look.y += Math.max(l * 0.35, 1)
  if (f.stance === 'glide' || f.kind === 'sera' && f.glide > 0 && f.v.y < 1) w.hold[6] = 2
  if (f.v.y > 1.5 || w.rest > 24) return; if (w.after > 0 && f.v.y > -7) return; w.after = 10 + (2 - f.tier) * 7
  if (f.kind === 'kael' && ready(f, 'e') && l < 24) { set(w.look, H.x, H.y - 0.7, H.z); if (aimed(f, w) < 0.2) { tap(w, B.E, 24) } else w.after = 0 }
  else if (f.jumps > 0) tap(w, B.JUMP, 12)
  else if (f.kind === 'wren' && ready(f, 'e')) { w.hold[6] = 6; w.cast = 0; tap(w, B.E, 3) } else if (f.kind === 'sera' && ready(f, 'e')) tap(w, B.E, 3)
  else if (ready(f, 'shift')) { if (y > 1) w.hold[6] = 8; tap(w, B.SHIFT, f.kind === 'wren' ? 30 : 3) } else if (f.dodges > 0) { if (y > 1) w.hold[6] = 6; tap(w, B.DODGE, 3) } else if (f.wind) { w.hold[6] = 0; tap(w, B.JUMP, 3) }
}
/** On the line: pump toward the way on and let go when it rises. */
function grappled(m: Sim, f: Body, w: Mind, go: V3) { sub(D, w.homeT > 0 ? f.home : w.spot, f.p); level(D, D); put(go, D); w.hold[2] = f.actT < 16 || (f.v.y < 4 && f.actT < 70) ? 2 : 0; void m }

/** Radians between where the eyes are and the mark. */
export const aimed = (f: Body, w: Mind) => { mid(A, f); A.y += 0.5; sub(D, w.look, A); const l = len(D) || 1, c = Math.cos(w.pitch); return Math.sqrt(Math.max(2 - 2 * (D.x / l * Math.sin(w.yaw) * c + D.y / l * Math.sin(w.pitch) + D.z / l * Math.cos(w.yaw) * c), 0)) }
/** The eyes turn to the mark: quick, smooth, a little late and never quite true. */
function eyes(m: Sim, f: Body, w: Mind, p: Sim['pads'][0], s: (typeof SKILL)[0]) {
  mid(A, f); A.y += 0.5; sub(D, w.look, A); const l = len(D); if (l < 0.3) { put(D, f.aim) } else mul(D, D, 1 / l)
  const near = l < 5 ? 1.6 : 1; w.ey = w.ey * 0.965 + (rand(m) - 0.5) * s.shake * near * 0.95; w.ep = w.ep * 0.965 + (rand(m) - 0.5) * s.shake * near * 0.55
  const ty = wrap(Math.atan2(D.x, D.z) + w.ey - w.yaw), tp = clamp(Math.asin(clamp(D.y, -1, 1)), -1.45, 1.45) + w.ep - w.pitch, k = 11 + f.tier * 3.5
  w.wy = mix(w.wy, clamp(ty * k, -s.turn, s.turn), 0.42); w.wp = mix(w.wp, clamp(tp * k, -s.turn, s.turn), 0.42); w.yaw = wrap(w.yaw + w.wy * TICK); w.pitch = clamp(w.pitch + w.wp * TICK, -1.5, 1.5)
  const c = Math.cos(w.pitch); norm(p.aim, set(p.aim, Math.sin(w.yaw) * c, Math.sin(w.pitch), Math.cos(w.yaw) * c)); mad(p.at, A, p.aim, Math.max(l, 2))
}

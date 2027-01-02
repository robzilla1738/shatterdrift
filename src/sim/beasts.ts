// The wild: golems that keep their camps, and the Titan. They press pads like anyone else; every blow is told long before it lands.
import { B, BODY, TICK, WILD, type Kind, type V3 } from '../core/types'
import { type Body, type Sim, hero, idle, living, makeBody, mid, rand, revive } from './core'
import { cleave, strike, wave } from './blows'
import { miss, BLOW, lay, toss } from './things'
import { touch } from './ground'
import { fire } from './kit'
import { moveOf } from './moves'
import { clamp, fdist2, flen, level, lifted, mad, mix, norm, own, put, set, sub, v3, near } from './vec'
const A = v3(), C = v3(), D = v3(), E = v3(), T = touch()
export type Beast = { idx: number; home: V3; yaw: number; target: number; look: number; rest: number; last: number; part: number; rain: number; roam: number; camp: number; back: number }
export const SIZE = { golem: 4.6, titan: 8.5 }

export function spawnBeast(m: Sim, kind: 'golem' | 'titan', team: number, p: V3, yaw: number, hp: number, camp = -1): Body {
  const f = makeBody(m.f.length, kind as Kind, team, kind === 'titan' ? 'The Titan' : 'Golem', false, 1, hp); m.f.push(f); m.pads.push(idle()); revive(m, f, p, yaw)
  m.minds[f.idx] = { idx: f.idx, home: own(p), yaw, target: -1, look: 0, rest: 1, last: 0, part: 1, rain: 3, roam: kind === 'titan' ? 20 : 15, camp, back: 0 } as Beast; return f
}
const press = (f: Body, b: number) => { f.want = b; f.wantT = 0 }
const prey = (m: Sim, f: Body, p: V3, r: number) => { let best = -1, top = r * r; for (const o of m.f) { if (o.team === f.team || !living(o) || o.safe > 0 || (f.team === WILD && !hero(o))) continue; const x = o.p.x - p.x, y = o.p.y - p.y, z = o.p.z - p.z, d = x * x + y * y + z * z; if (d < top && m.g.open(mid(A, f), mid(C, o))) { top = d; best = o.idx } } return best }
export function beastMind(m: Sim, f: Body, w: Beast) {
  const p = m.pads[f.idx], titan = f.kind === 'titan'; set(p.go, 0, 0, 0); p.held = p.hit = 0; if (!living(f)) return
  w.look -= TICK; w.rest = Math.max(w.rest - TICK, 0)
  if (titan) { const part = f.hp < f.hpMax * 0.34 ? 3 : f.hp < f.hpMax * 0.67 ? 2 : 1; if (part > w.part && f.act === '' && f.stun === 0) { w.part = part; press(f, B.R); w.rest = 1.8; w.last = B.R } }
  if (w.look <= 0) {
    w.look = (titan ? 1.1 : 0.4) + 0.02 * (f.idx % 8); const far = Math.sqrt(fdist2(f.p, w.home)), by = f.by >= 0 && f.byT < 4 ? m.f[f.by] : null
    w.target = far > w.roam ? -1 : !titan && by && living(by) && fdist2(by.p, f.p) < 400 ? by.idx : prey(m, f, titan ? w.home : f.p, titan ? 46 : 12)
    if (w.target < 0 && f.hurtT > 6 && f.hp < f.hpMax) f.hp = Math.min(f.hp + f.hpMax * (titan ? 0.01 : 0.05), f.hpMax)
  }
  if (titan && w.part === 3) rain(m, f, w)
  const o = w.target >= 0 ? m.f[w.target] : null
  if (o && living(o)) {
    sub(D, o.p, f.p); const d = flen(D), y = D.y; mid(C, o); norm(p.aim, set(p.aim, C.x - f.p.x, C.y - f.p.y - BODY[f.kind].h * 0.6, C.z - f.p.z)); put(p.at, titan ? C : o.p); level(D, D)
    if (d > (titan ? 6 : 2.5)) put(p.go, D)
    if (w.rest <= 0 && f.act === '' && f.stun === 0) {
      let b = 0
      if (titan) b = w.part > 1 && (d > 14 || Math.abs(y) > 6 || (w.last !== B.E && rand(m) < 0.35)) ? B.E : d < 9 && Math.abs(y) < 6 && w.last !== B.ATTACK ? B.ATTACK : d < 16 && Math.abs(y) < 6 ? B.Q : 0
      else if (Math.abs(y) < 3.2) b = d < 3.6 && w.last !== B.ATTACK ? B.ATTACK : d < 5.8 ? B.Q : 0
      if (b) { press(f, b); w.last = b; w.rest = titan ? (b === B.E ? 3.2 : 2.5) - 0.35 * w.part : 1.9 - 0.4 * m.act + rand(m) * 0.5 }
    }
  } else { w.last = 0; level(p.aim, set(D, Math.sin(f.yaw), 0, Math.cos(f.yaw))); mad(p.at, f.p, p.aim, 4); sub(D, w.home, f.p); if (flen(D) > 1.2) { level(D, D); set(p.go, D.x * 0.6, 0, D.z * 0.6) } else if (Math.abs(f.yaw - w.yaw) > 0.1 && f.grounded) f.yaw += clamp(w.yaw - f.yaw, -0.02, 0.02) }
  // Too heavy to jump, it does not walk off the edge either.
  if (flen(p.go) > 0) { level(D, p.go); const k = BODY[f.kind].r + 0.8; if (!m.g.below(T, f.p.x + D.x * k, f.p.y, f.p.z + D.z * k, 2, 3.2)) set(p.go, 0, 0, 0) }
}
/** Stones shaken loose over whoever is near, each with a ring on the floor before it lands. */
function rain(m: Sim, f: Body, w: Beast) {
  w.rain -= TICK; if (w.rain > 0) return; w.rain = 4.2; let n = 0
  for (const o of m.f) { if (!hero(o) || !living(o) || o.team === f.team || n > 3 || fdist2(o.p, f.p) > 900) continue; if (!m.g.below(T, o.p.x + o.v.x * 0.5, o.p.y, o.p.z + o.v.z * 0.5, 2, 12)) continue; n++; put(A, T.p); lay(m, f, 'tell', A, 2.8, f.dir, 1.2, 2); A.y += 24; toss(m, f, 'rock', A, set(D, 0, -6, 0), 0.8, 2.5) }
}
/** Carries out what was pressed. */
export function beastChoose(m: Sim, f: Body) {
  if (f.act !== '' || f.wantT > 8) return
  const act = f.want === B.ATTACK ? 'sweep' : f.want === B.Q ? 'slam' : f.want === B.E ? 'beam' : f.want === B.R ? 'roar' : ''; if (!act) return
  f.act = act; f.actT = 0; f.seq = 0; f.struck = 0; f.done = 0; f.wantT = 99; level(f.dir, f.aim, f.dir); m.events.push({ k: 'cast', who: f.id, what: act, seq: 0, p: own(mid(A, f)), d: own(f.dir) })
}
export function beast(m: Sim, f: Body) {
  const t = f.actT, w = moveOf(f.kind, f.act).w, titan = f.kind === 'titan', size = titan ? SIZE.titan : SIZE.golem, k = clamp(1 + (m.act - 1) * 0.12, 1, 1.3)
  if (t + 10 < w && f.act !== 'slam') { level(D, f.aim, f.dir); set(f.dir, mix(f.dir.x, D.x, 0.07), 0, mix(f.dir.z, D.z, 0.07)); level(f.dir, f.dir) }
  if (f.act === 'slam') {
    if (t === 1) { // The place is settled at once, so what is shown is what is struck.
      level(D, f.aim, f.dir); mad(A, f.p, D, titan ? 5.5 : 2.6); sub(C, f.at, f.p); const l = flen(C); if (titan && l < 16 && l > 2) set(A, f.at.x, f.at.y, f.at.z); if (m.g.below(T, A.x, A.y, A.z, 2, 6)) put(A, T.p); put(f.from, A); lay(m, f, 'tell', A, size, D, (w - 1) * TICK, titan ? 3 : 2)
    }
    if (t === w) { fire(m, f, f.from, set(D, 0, 1, 0), titan ? 3 : 2); set(A, f.from.x, f.from.y + 0.5, f.from.z); cleave(m, f, A, f.dir, size, -1.1, BLOW((titan ? 22 : 14) * k, titan ? 15 : 11, titan ? 6 : 4, set(E, 0, 0.9, 0.9), 'slam', 'stone', { freeze: 2 }), true); lay(m, f, 'shock', f.from, size, f.dir, 0.4, titan ? 3 : 2) }
  } else if (f.act === 'sweep') {
    if (t === 1) lay(m, f, 'tell', mad(A, f.p, f.dir, titan ? 4 : 1.6), titan ? 8.5 : 3.6, f.dir, (w - 1) * TICK, 1)
    if (t === w) { set(A, f.p.x, f.p.y + 1.1, f.p.z); fire(m, f, mad(C, A, f.dir, 1.5), f.dir, 2); cleave(m, f, A, f.dir, titan ? 9 : 3.7, titan ? -0.3 : 0.05, BLOW((titan ? 17 : 10) * k, 9, titan ? 5.4 : 3.4, lifted(E, f.dir, 30), 'sweep', 'stone'), titan) }
  } else if (f.act === 'roar' && t === w) { mid(A, f); fire(m, f, A, f.dir, 3); wave(m, f, f.team, A, size * 1.3, BLOW(4, 15, 1, E, 'roar', 'void')); lay(m, f, 'shock', f.p, size * 1.3, f.dir, 0.5, 3) }
  else if (f.act === 'beam') {
    // The beam swings after its aim, slower than a runner.
    set(A, f.p.x, f.p.y + BODY[f.kind].h * 0.78, f.p.z); if (t === 1) { f.hook = own(f.at) } if (!f.hook) return; if (t < w || t > w + 66) { if (t > w + 66) f.hook = null; else if (t < w - 12) near(f.hook, f.hook, f.at, 14 * TICK); return }
    near(f.hook, f.hook, f.at, 7.4 * TICK); sub(D, f.hook, A); norm(D, D); level(f.dir, D, f.dir); m.g.sight(T, A, D, 48); mad(C, A, D, T.t); f.hookLen = T.t; if ((t - w) % 6) return; fire(m, f, A, D, 2, C)
    for (const o of m.f) if (o.team !== f.team && living(o) && miss(o, A, C) < 0.9) strike(m, f, o, BLOW(4, 6, 1.2, set(E, f.dir.x, 0.5, f.dir.z), 'beam', 'void'))
  }
}

// Plain seek-and-fight minds, good enough to run whole matches with. They press pads like anyone else, so nothing here can cheat.
import { B, BODY, TICK, type V3 } from '../core/types'
import { type Body, type Sim, hero, living, mid, rand } from './core'
import { ready } from './kit'
import { offstage } from './body'
import { touch } from './ground'
import { moveOf } from './moves'
import { orbOf } from './kit_sera'
import { boulderNear } from './things'
import { clamp, dist2, fdist2, flen, len, level, mad, mix, mul, norm, put, set, sub, v3 } from './vec'
export type Mind = { to: V3; foe: number; goal: number; look: number; act: number; side: number; sideT: number; err: V3; node: number; hop: number; stuck: number; was: V3; tech: number; hold: number; holdT: number; /** Seconds left of running straight at them. */ rush: number }
export const mind = (): Mind => ({ to: v3(), foe: -1, goal: -1, look: 0, act: 0, side: 1, sideT: 0, err: v3(), node: -1, hop: 0, stuck: 0, was: v3(), tech: 0, hold: 0, holdT: 0, rush: 0 })
const A = v3(), C = v3(), D = v3(), T = touch()
/** Next step from any waypoint to any other. */
const roads = new WeakMap<object, Int16Array>()
function roadsOf(nav: Sim['data']['nav']) {
  let r = roads.get(nav); if (r) return r; const n = nav.length; r = new Int16Array(n * n).fill(-1); const dist = new Float64Array(n), done = new Uint8Array(n)
  for (let b = 0; b < n; b++) { dist.fill(1e9); done.fill(0); dist[b] = 0; r[b * n + b] = b // From the end backwards, so what is kept is the way on.
    for (let k = 0; k < n; k++) { let u = -1; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < 1e9 && (u < 0 || dist[i] < dist[u])) u = i; if (u < 0) break; done[u] = 1
      for (let i = 0; i < n; i++) if (!done[i] && nav[i].to.includes(u)) { const d = dist[u] + Math.sqrt(dist2(nav[i].p, nav[u].p)) + Math.max(nav[u].p.y - nav[i].p.y, 0) * 2; if (d < dist[i]) { dist[i] = d; r[i * n + b] = u } } } }
  roads.set(nav, r); return r
}
const nearest = (m: Sim, p: V3) => { let b = -1, top = 1e9; m.data.nav.forEach((n, i) => { const d = fdist2(n.p, p) + (n.p.y - p.y) ** 2 * 4; if (d < top) { top = d; b = i } }); return b }
const WANT = { wren: 7, vane: 13, bastion: 2.2, sera: 11, kael: 2, golem: 2, titan: 2 }
/** Seconds between decisions, aim error in metres at ten metres, chance to answer a wall in time. */
const SKILL = [{ act: 0.75, err: 1.5, tech: 0.15, turn: 0.09 }, { act: 0.42, err: 0.8, tech: 0.5, turn: 0.14 }, { act: 0.22, err: 0.35, tech: 0.85, turn: 0.22 }]

export function botMind(m: Sim, f: Body, w: Mind) {
  const p = m.pads[f.idx], s = SKILL[f.tier]; p.hit = 0; let held = 0; const press = (b: number) => { p.hit |= b; held |= b }
  if (!living(f) || m.phase === 'count') { p.held = 0; set(p.go, 0, 0, 0); return }
  if (m.mode === 'range') { p.held = 0; set(p.go, 0, 0, 0); return }
  w.look -= TICK; w.act -= TICK; w.sideT -= TICK; w.holdT -= TICK; w.rush -= TICK; if (w.holdT > 0) held |= w.hold
  if (w.look <= 0) { w.look = 0.35 + rand(m) * 0.2; decide(m, f, w); w.node = -1; set(w.err, rand(m) - 0.5, rand(m) - 0.5, rand(m) - 0.5) }
  if (w.sideT <= 0) { w.sideT = 0.6 + rand(m) * 1.3; w.side = rand(m) < 0.5 ? -1 : rand(m) < 0.85 ? 1 : 0 }
  const o = w.foe >= 0 && living(m.f[w.foe]) ? m.f[w.foe] : null
  // ── thrown, or over nothing ──
  if (f.stop > 0 || f.stun > 0) {
    sub(D, m.data.blast.c, f.p); level(D, D); put(p.go, D); if (f.cling > 0 && w.tech === 0) w.tech = rand(m) < s.tech ? 1 : 2; if (f.cling > 0 && w.tech === 1) press(B.JUMP); if (f.cling === 0) w.tech = 0
    p.held = held; return
  }
  if (offstage(m, f, 24) && f.p.y < f.home.y + 1.5) { home(m, f, p, w, press); p.held = held | p.held & (B.JUMP | B.E); return }
  // ── where to ──
  let far = 1e9; if (o) { mid(C, o); far = Math.sqrt(dist2(o.p, f.p)) }
  const see = o && far < 30 && m.g.open(mid(A, f), C)
  if (o && see && far < 22) {
    sub(D, o.p, f.p); level(D, D); const want = f.hp < 25 && f.kind !== 'kael' ? WANT[f.kind] + 5 : WANT[f.kind] + BODY[o.kind].r, k = clamp((far - want) / 3, -1, 1)
    { const q = w.side * (far > want * 1.8 + 1 ? 0.3 : 0.7); set(p.go, D.x * k - D.z * q, 0, D.z * k + D.x * q) }; if (w.rush > 0) put(p.go, D); if (!hero(o) && o.act !== '' && o.actT < 40 && far < 7) set(p.go, -D.x, 0, -D.z)
  } else { travel(m, f, w); sub(D, w.to, f.p); const l = flen(D); level(D, D); if (l > 2.6) put(p.go, D); else { const k = (l - 1.6) * 0.5, q = w.side * 0.55; set(p.go, D.x * k - D.z * q, 0, D.z * k + D.x * q) } } // Whoever holds a place paces it.
  const gl = flen(p.go); if (gl > 1) mul(p.go, p.go, 1 / gl)
  // ── aim ──
  if (o && see) { const sp = f.kind === 'vane' ? 84 : f.kind === 'sera' ? 36 : f.kind === 'wren' ? 60 : 40, t = Math.min(far / sp, 0.5); mad(C, C, o.v, t * (0.6 + 0.2 * f.tier)); mad(C, C, w.err, s.err * far * 0.1 * (o.stun > 0 ? 0.4 : 1)) } else { mad(C, mid(A, f), flen(p.go) > 0.1 ? p.go : f.aim, 20); C.y = mix(C.y, f.p.y + 1, 0.5) }
  mid(A, f); A.y += 0.5; sub(D, C, A); const l = len(D) || 1; mul(D, D, 1 / l); norm(p.aim, set(p.aim, mix(p.aim.x, D.x, s.turn), mix(p.aim.y, D.y, s.turn), mix(p.aim.z, D.z, s.turn))); mad(p.at, A, p.aim, l)
  // ── edges and obstacles ──
  if (f.grounded && flen(p.go) > 0.1) {
    level(D, p.go); const sp = Math.max(flen(f.v) * 0.3, 1.4); if (!m.g.below(T, f.p.x + D.x * sp, f.p.y, f.p.z + D.z * sp, 1.5, 7)) { sub(A, m.data.blast.c, f.p); level(A, A); set(p.go, A.x, 0, A.z); w.side = -w.side }
    if (f.wallT < 3 && rand(m) < 0.2) press(B.JUMP)
  }
  if (!f.grounded && f.wallT < 3 && f.v.y < 0 && rand(m) < 0.15) press(B.JUMP)
  if (fdist2(f.p, w.was) < 0.02 && flen(p.go) > 0.5) { if (++w.stuck > 30) { press(B.JUMP); w.stuck = 0; w.side = -w.side } } else w.stuck = 0; put(w.was, f.p)
  if (!o || !see) { if (flen(f.v) > 7 && f.grounded && m.tick % 90 < 40) held |= B.CROUCH; if (far > 30 && w.act <= 0 && f.grounded && ready(f, 'shift') && f.energy > 70) { press(B.SHIFT); w.act = 2 } p.held = held | (p.hit & B.JUMP); return }
  // ── blows ──
  const danger = o.act !== '' && o.actT < moveOf(o.kind, o.act, o.seq).w && far < 6 && o.act !== 'basic' && f.tier > 0
  if (danger && rand(m) < 0.02 * (f.tier + 1)) { if (f.kind === 'kael' && ready(f, 'alt')) press(B.ALT); else press(B.DODGE) }
  held |= fight(m, f, o, far, w, press); if (rand(m) < 0.006 || (o.p.y > f.p.y + 2 && f.grounded && far < 8 && rand(m) < 0.06) || (!f.grounded && o.p.y > f.p.y + 1.5 && f.v.y < 1 && rand(m) < 0.05)) { press(B.JUMP); w.hold = B.JUMP; w.holdT = 0.3 }
  if (f.mods.vent && f.hp < 35 && f.cd.relic <= 0) press(B.RELIC)
  p.held = held
}
/** What to do about someone: one art at a time, as fast as its skill allows. */
function fight(m: Sim, f: Body, o: Body, d: number, w: Mind, press: (b: number) => void): number {
  let hold = 0; const air = !o.grounded, aimed = (o.p.x - f.p.x) * f.aim.x + (o.p.z - f.p.z) * f.aim.z > 0.8 * d, far = f.kind === 'vane' ? 30 : f.kind === 'wren' || f.kind === 'sera' ? 23 : 4.5
  if (aimed && d < far && !(o.safe > 0)) hold |= B.ATTACK
  if (w.act > 0 || !aimed || o.safe > 20) return hold
  const go = (k: 'alt' | 'q' | 'e' | 'r' | 'shift', b: number, when: boolean, chance = 1) => { if (!when || !ready(f, k) || rand(m) > chance) return false; press(b); w.act = SKILL[f.tier].act * (0.7 + rand(m) * 0.6); if (k === 'shift' && !(f.kind === 'sera' && d < 6)) { level(D, sub(D, o.p, f.p)); set(m.pads[f.idx].go, D.x, 0, D.z); w.rush = 0.35 } return true }
  const weak = o.hp < 55, ult = weak || o.stun > 15
  switch (f.kind) {
    case 'wren': (d > 5 && d < 15 && go('shift', B.SHIFT, true, 0.35) && (w.hold = B.SHIFT, w.holdT = 0.5, true)) || go('r', B.R, d < 24 && ult && o.grounded, 0.5) || go('q', B.Q, d < 26 && (air || o.stun > 8 || rand(m) < 0.3)) || go('e', B.E, d < 16 && o.grounded, 0.7) || go('alt', B.ALT, d < 9) || (f.energy > 10 && boulderNear(m, f, f.p, 20, 0.2) && rand(m) < 0.5 && (press(B.Q), (w.act = 0.4), true)); break
    case 'vane': go('r', B.R, d < 18 && ult, 0.6) || go('alt', B.ALT, d > 8 && (f.x.charge > 0.5 || o.stun > 8)) || go('q', B.Q, d < 20) || go('shift', B.SHIFT, d < 5 || d > 18) || go('e', B.E, d < 14, 0.1); break
    case 'bastion': go('shift', B.SHIFT, d > 4 && d < 12, 0.5) || go('r', B.R, d < 12 && (air || ult), 0.5) || go('q', B.Q, d > 5 && d < 20) || go('alt', B.ALT, d < 4 || (!f.grounded && d < 8)) || go('e', B.E, d < 5 && weak, 0.5); break
    case 'sera': go('r', B.R, ult && (orbOf(m, f) ? dist2(orbOf(m, f)!.p, o.p) < 100 : d < 9), 0.7) || go('alt', B.ALT, (o.flying && d < 15) || d < 4) || go('q', B.Q, d < 22) || go('e', B.E, d < 3.4) || go('shift', B.SHIFT, d < 5, 0.5); break
    case 'kael': go('shift', B.SHIFT, d > 3.5 && d < 12, 0.6) || go('r', B.R, d < 16 && ult, 0.6) || go('q', B.Q, d < 13 && o.grounded) || go('alt', B.ALT, d < 4 && o.act === 'basic', 0.3); break
  }
  return hold
}
/** Whom to fight and what to hold. */
function decide(m: Sim, f: Body, w: Mind) {
  let best = -1, top = -1e9
  for (const o of m.f) { if (o.team === f.team || !living(o) || (!hero(o) && o.kind !== 'titan' && fdist2(o.p, f.p) > 196)) continue; const d = Math.sqrt(dist2(o.p, f.p)); let v = -d + (100 - o.hp / o.hpMax * 100) * 0.12 + (o.idx === w.foe ? 4 : 0) - (hero(o) ? 0 : 6); if (offstage(m, o, 20)) v -= 14; if (v > top) { top = v; best = o.idx } }
  w.foe = best
  // One in three guards the work; the others take whatever is nearest and not theirs.
  let g = -1, gt = -1e9; m.goals.forEach((q, i) => { if (!q.open || (q.kind !== 'well' && q.kind !== 'crown' && q.kind !== 'shrine')) return; const d = Math.sqrt(fdist2(q.p, f.p)); let v = -d * 0.6 + (q.team === f.team ? -45 : 12) + (i === w.goal ? 8 : 0) + ((i + f.id) % 3 === 0 ? 14 : 0); if (q.kind === 'crown') v += 30; for (const o of m.f) if (o !== f && o.team === f.team && living(o) && fdist2(o.p, q.p) < q.r * q.r) v -= 16; if (v > gt) { gt = v; g = i } })
  w.goal = g; if (g >= 0 && top < -16) put(w.to, m.goals[g].p); else if (best >= 0) put(w.to, m.f[best].p)
}
function travel(m: Sim, f: Body, w: Mind) {
  const nav = m.data.nav; if (!nav.length) return; const end = w.goal >= 0 && (w.foe < 0 || dist2(m.f[w.foe].p, f.p) > 256) ? m.goals[w.goal].p : w.foe >= 0 ? m.f[w.foe].p : w.to
  if (fdist2(end, f.p) < 196 && Math.abs(end.y - f.p.y) < 3 && m.g.clear(f.p.x, f.p.y + 1, f.p.z, end.x, end.y + 1, end.z)) { put(w.to, end); return }
  if (w.node < 0) { const a = nearest(m, f.p), b = nearest(m, end); if (a < 0 || b < 0) return; const r = roadsOf(nav), n = nav.length, next = r[a * n + b]; w.node = next >= 0 && (fdist2(nav[a].p, f.p) < 20 || fdist2(nav[next].p, f.p) < fdist2(nav[next].p, nav[a].p)) ? next : a }
  put(w.to, nav[w.node].p); if (fdist2(w.to, f.p) < 6) w.node = -1
}
/** Everything it has, in order, to get back to where it last stood. */
function home(m: Sim, f: Body, p: Sim['pads'][0], w: Mind, press: (b: number) => void) {
  sub(D, f.home, f.p); const l = flen(D); level(D, D); set(p.go, D.x, 0, D.z); const y = f.home.y - f.p.y; norm(p.aim, set(p.aim, D.x, clamp(y / Math.max(l, 3) + 0.5, 0.2, 1.6), D.z)); mid(A, f); mad(p.at, A, p.aim, 25)
  if (f.stance === 'grapple') { p.held = B.E; return } p.held = 0; if (f.kind === 'sera' || f.v.y > 3) p.held |= B.JUMP
  if (f.v.y > 1.5 || w.act > 0 && f.v.y > -6) return; w.act = 0.16 + (2 - f.tier) * 0.12
  if (f.kind === 'kael' && ready(f, 'e')) { set(p.at, f.home.x, f.home.y - 0.6, f.home.z); sub(p.aim, p.at, A); norm(p.aim, p.aim); press(B.E); p.held |= B.E } else if (f.jumps > 0) { press(B.JUMP); p.held |= B.JUMP } else if ((f.kind === 'wren' || f.kind === 'sera') && ready(f, 'e')) press(B.E); else if (ready(f, 'shift') || f.dodges > 0) { press(B.SHIFT); w.hold = B.SHIFT; w.holdT = 0.3 } else if (f.wind) press(B.JUMP)
}

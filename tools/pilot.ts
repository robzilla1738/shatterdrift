// A stand-in for a person at the keys, for tools/war.mjs: late eyes, a hand that wanders, and as much of a plan as its level has. It is no bot of the game: it earns none of their squad's orders and gets the help with aim that a person gets.
import { B, BODY, TICK, type V3 } from '../src/core/types'
import type { Body, Sim } from '../src/sim/core'
import { onward } from '../src/sim/bots_nav'
import { past } from '../src/sim/bots_squad'
import { touch } from '../src/sim/ground'
import { ready } from '../src/sim/kit'
/** `react`: ticks late. `shake`: radians the hand wanders. `turn`: radians a second. `press`: seconds between arts. `plan`: how often it goes where points are. `sense`: how often an art is pressed at a moment that suits it. */
export const PEOPLE = {
  novice: { react: 30, shake: 0.16, turn: 3.6, press: 3.4, plan: 0.35, sense: 0.15, dodge: 0, strafe: 0.15, home: 26 },
  middling: { react: 19, shake: 0.075, turn: 6.5, press: 2, plan: 0.75, sense: 0.55, dodge: 0.15, strafe: 0.55, home: 12 },
  skilled: { react: 12, shake: 0.035, turn: 11, press: 1.1, plan: 0.95, sense: 0.9, dodge: 0.45, strafe: 0.85, home: 5 },
} as const
export type Person = keyof typeof PEOPLE
const REACH = { wren: 20, vane: 28, bastion: 3.4, sera: 22, kael: 2.9 } as Record<string, number>, WANT = { wren: 7, vane: 11, bastion: 1.8, sera: 9, kael: 1.5 } as Record<string, number>
const T = touch(), P: V3 = { x: 0, y: 0, z: 0 }, V: V3 = { x: 0, y: 0, z: 0 }, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b)
export function pilot(level: Person, rnd: () => number) {
  const s = PEOPLE[level]; let yaw = 0, pitch = 0, ey = 0, ep = 0, goal = -1, goalT = 0, art = 1, side = 1, sideT = 0, fallT = 0, stuck = 0, x0 = 0, z0 = 0, live = false, held = 0, foe = -1, foeT = 0
  const hold = new Map<number, number>(), step: V3 = { x: 0, y: 0, z: 0 }; let stepT = 0
  return (m: Sim, f: Body) => {
    const p = m.pads[f.idx]; p.hit = 0; p.go.x = p.go.y = p.go.z = 0; if (f.stance === 'dead' || m.phase === 'count') { p.held = 0; held = 0; live = false; return }
    if (!live) { live = true; yaw = f.yaw; pitch = 0; goal = -1; goalT = 0 }
    for (const [b, n] of hold) if (n <= 0) hold.delete(b); else hold.set(b, n - 1)
    const tap = (b: number, n = 4) => { if (!(held & b) && !hold.has(b)) hold.set(b, n) }
    // Whom: the nearest it can see, and it does not change its mind quickly.
    if (--foeT <= 0 || foe < 0 || m.f[foe].stance === 'dead') { foeT = 40; let best = -1, top = 26; for (const o of m.f) { if (o.team === f.team || o.stance === 'dead') continue; const d = Math.hypot(o.p.x - f.p.x, o.p.y - f.p.y, o.p.z - f.p.z) + (o.kind === 'golem' ? 8 : 0); if (d < top && m.g.open({ x: f.p.x, y: f.p.y + 1.6, z: f.p.z }, { x: o.p.x, y: o.p.y + BODY[o.kind].h * 0.6, z: o.p.z })) { top = d; best = o.idx } } foe = best }
    // Where to, when nobody is near: a place that pays, or just somewhere.
    if (--goalT <= 0) { goalT = 60 * (8 + rnd() * 8); goal = -1; if (rnd() < s.plan) { let top = 1e9; m.goals.forEach((g, i) => { if (!g.open || g.team === f.team) return; const d = Math.hypot(g.p.x - f.p.x, g.p.z - f.p.z) * (g.kind === 'crown' ? 0.4 : g.kind === 'shrine' ? 0.6 : 1); if (d < top) { top = d; goal = i } }) } else goal = Math.floor(rnd() * m.goals.length) }
    let gx = 0, gz = 0, off = 9, d = 99
    const g = goal >= 0 ? m.goals[goal] : null, o = foe >= 0 ? m.f[foe] : null
    const head = (to: V3, near: number) => { if (--stepT <= 0) { stepT = 20; const q = onward(m, f.p, to); step.x = q.x; step.y = q.y; step.z = q.z } const x = step.x - f.p.x, z = step.z - f.p.z, l = Math.hypot(x, z) || 1; if (Math.hypot(to.x - f.p.x, to.z - f.p.z) > near) { gx = x / l; gz = z / l } return Math.atan2(x, z) }
    let ty = yaw, tp = 0
    if (o) {
      past(m, foe, s.react, P, V); const x = P.x + V.x * s.react * TICK * 0.5 - f.p.x, z = P.z + V.z * s.react * TICK * 0.5 - f.p.z; d = Math.hypot(x, z); ty = Math.atan2(x, z); tp = Math.atan2(P.y + BODY[o.kind].h * 0.5 - f.p.y - 1.4, Math.max(d, 1)); off = Math.hypot(wrap(ty - yaw), tp - pitch)
      const want = WANT[f.kind] + BODY[o.kind].r; if (d > want + 1) head(P, 0.5); else if (d < want * 0.5 && rnd() < s.sense) { gx = -x / d; gz = -z / d }
      if (--sideT <= 0) { sideT = 40 + rnd() * 80; side = rnd() < s.strafe ? (rnd() < 0.5 ? -1 : 1) : 0 } gx += z / (d || 1) * side * 0.8; gz += -x / (d || 1) * side * 0.8
      if (g && s.plan > 0.7 && Math.hypot(g.p.x - f.p.x, g.p.z - f.p.z) < g.r + 6) { const x2 = g.p.x - f.p.x, z2 = g.p.z - f.p.z, l = Math.hypot(x2, z2) || 1; if (l > g.r * 0.7) { gx += x2 / l; gz += z2 / l } }
    } else if (g) ty = head(g.p, g.r * 0.4)
    ey = ey * 0.97 + (rnd() - 0.5) * s.shake * 0.9; ep = ep * 0.97 + (rnd() - 0.5) * s.shake * 0.5
    yaw = wrap(yaw + clamp(wrap(ty + ey - yaw) * 9, -s.turn, s.turn) * TICK); pitch = clamp(pitch + clamp((tp + ep - pitch) * 9, -s.turn, s.turn) * TICK, -1.4, 1.4)
    if (o && d < REACH[f.kind] * 1.15 && off < 0.35) hold.set(B.ATTACK, 2)
    // Arts: now and then whatever comes to hand; the better ones wait for the moment.
    if (o && (art -= TICK) <= 0 && d < 24) { art = s.press * (0.5 + rnd()); const reel = o.stun > 12, can = ([['q', B.Q], ['e', B.E], ['alt', B.ALT], ['shift', B.SHIFT], ['r', B.R]] as const).filter(([k]) => ready(f, k)); if (can.length && (rnd() > s.sense || off < 0.2 && (reel || rnd() < 0.5))) { const r = can.find(([k]) => k === 'r'), c = r && (rnd() > s.sense ? rnd() < 0.5 : o.broken || o.hp < o.hpMax * 0.45) ? r : can[Math.floor(rnd() * can.length)]; if (c[0] !== 'r' || c === r) tap(c[1], c[0] === 'shift' ? 20 : 4) } }
    if (o && s.dodge && o.act !== '' && o.act !== 'beam' && o.actT === s.react && d < 6 && rnd() < s.dodge) tap(B.DODGE)
    if (rnd() < 0.006) tap(B.JUMP, 10)
    // Over nothing: the fright first, then the keys.
    if (!f.grounded && f.stance !== 'rail' && f.stun === 0 && f.v.y < 1 && !m.g.below(T, f.p.x, f.p.y, f.p.z, 1, 14)) { if (++fallT > s.home) { const x = f.home.x - f.p.x, z = f.home.z - f.p.z, l = Math.hypot(x, z) || 1; gx = x / l; gz = z / l; yaw = Math.atan2(x, z); pitch = 0.3; if (fallT % Math.round(s.home * 0.8 + 6) === 0) { if (f.jumps > 0 || rnd() < 0.5) tap(B.JUMP, 8); else if (ready(f, 'shift')) tap(B.SHIFT, 20); else if (ready(f, 'e')) tap(B.E); else tap(B.JUMP, 8) } } } else { fallT = 0
      // Nobody runs off a cliff with their eyes open, though a novice comes near it.
      const l = Math.hypot(gx, gz); if (f.grounded && l > 0.3 && !m.g.below(T, f.p.x + gx / l * 2, f.p.y, f.p.z + gz / l * 2, 1.2, 5) && o) { gx = -gx * 0.5; gz = -gz * 0.5 } }
    if (Math.hypot(gx, gz) > 0.3 && Math.hypot(f.p.x - x0, f.p.z - z0) < 0.03) { if (++stuck > 20) { tap(B.JUMP, 12); if (stuck > 60) { goalT = 0; stuck = 0 } } } else stuck = Math.max(stuck - 1, 0); x0 = f.p.x; z0 = f.p.z
    const l = Math.max(Math.hypot(gx, gz), 1); p.go.x = gx / l; p.go.z = gz / l; const c = Math.cos(pitch), far = o ? Math.max(d, 2) : 20
    p.aim.x = Math.sin(yaw) * c; p.aim.y = Math.sin(pitch); p.aim.z = Math.cos(yaw) * c; p.at.x = f.p.x + p.aim.x * far; p.at.y = f.p.y + 1.4 + p.aim.y * far; p.at.z = f.p.z + p.aim.z * far
    let bits = 0; for (const [b, n] of hold) if (n > 0) bits |= b; p.held = bits; p.hit = bits & ~held; held = bits
    if (f.offer && f.offer.t < 20) return 1
    return 0
  }
}

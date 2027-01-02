// How bodies move: running, sliding, leaping, ledges, rails and winds, flight from a blow, and what stone does to those who meet it.
import { B, BODY, TICK, type V3 } from '../core/types'
import { type Body, type Sim, able, endAct, hero, living, mid, pose, refresh, shaken, tell, weight } from './core'
import { GRAVITY, LIFT, MAG_MAX, SHATTER_V, bend, fall, strike, flightDrag, shatterSpeed, skyOver, wave } from './blows'
import { touch } from './ground'
import { lay } from './things'
import { AIR, RUN, moveOf } from './moves'
import { clamp, dot, flen, heading, len, level, mad, mix, mul, near, norm, own, put, sat, set, smooth, toward, v3, wrap, yawOf } from './vec'

export const JUMP_V = 10.6, SLIDE_TOP = 19, FLAT = 0.62
const FALL = 36, COYOTE = 8, BUFFER = 10, REBOUND_V = 22
const T = touch(), T2 = touch()
/** What a body met while moving. */
const bump = { floor: false, fn: v3(), fhard: 0, surf: 1, wall: false, n: v3(), hard: 0, raised: false }
const ONE = v3(), SAFE = v3(), H = v3(), A = v3(), C = v3(), D = v3(), BEFORE = v3(), GO = v3(), NIL = v3(), FROM = v3()

/** Moves a body in short steps, pushing it out of whatever it meets and taking away the speed that went into it. */
export function shift(m: Sim, f: Body, dx: number, dy: number, dz: number) {
  const b = bump, r = BODY[f.kind].r, h = BODY[f.kind].h, l = Math.sqrt(dx * dx + dy * dy + dz * dz), n = Math.floor(clamp(l / (r * 0.45), 0, 23)) + 1, g = m.g, p = f.p, e = r + 0.15
  b.floor = b.wall = b.raised = false; b.fhard = b.hard = 0
  g.gather(Math.min(p.x, p.x + dx) - e - l * 0.5, Math.min(p.y, p.y + dy) - 0.3 - l * 0.5, Math.min(p.z, p.z + dz) - e - l * 0.5, Math.max(p.x, p.x + dx) + e + l * 0.5, Math.max(p.y, p.y + dy) + h + 0.3 + l * 0.5, Math.max(p.z, p.z + dz) + e + l * 0.5)
  set(ONE, dx / n, dy / n, dz / n); put(FROM, p); let room = l * 2 + 0.3
  for (let i = 0; i < n; i++) {
    put(SAFE, p); p.x += ONE.x; p.y += ONE.y; p.z += ONE.z
    for (let k = 0; k < 4; k++) {
      T.t = 5e-4; let hit = false
      for (let s = 0; s < 3; s++) if (g.ball(T, p.x, p.y + (s === 0 ? r : s === 1 ? h * 0.5 : h - r), p.z, r)) hit = true
      if (!hit) break
      const N = T.n, along = dot(ONE, N)
      if (T.t > r && along > 1e-4 && N.y > 0.5 && f.v.y > 0.5) {
        // The top of something thin, met from below: back off and lose that speed rather than be pulled through.
        put(p, SAFE); const out = dot(f.v, N); if (out > 0) mad(f.v, f.v, N, -out); mad(ONE, ONE, N, -along); b.wall = true; mul(b.n, N, -1); b.hard = Math.max(b.hard, out); break
      }
      // Never out faster than it could have come in: a body caught deep inside surfaces over a few ticks.
      const push = Math.min(T.t, room); room -= push; mad(p, p, N, push)
      const into = -dot(f.v, N)
      if (N.y > FLAT) { b.floor = true; put(b.fn, N); b.fhard = Math.max(b.fhard, into); b.surf = T.surf }
      else if (into > b.hard || !b.wall) { b.wall = true; put(b.n, N); b.hard = Math.max(b.hard, into); b.raised = T.raised > 0 }
      if (into > 0) mad(f.v, f.v, N, into)
      const left = dot(ONE, N); if (left < 0) mad(ONE, ONE, N, -left)
    }
  }
  // Pushed farther than it moved (stone rose under it, or two things squeeze it): never through to the far side of something solid.
  const mx = p.x - FROM.x, my = p.y - FROM.y, mz = p.z - FROM.z, far = l + 0.12, y = h * 0.5
  if (mx * mx + my * my + mz * mz > far * far && !g.clear(FROM.x, FROM.y + y, FROM.z, p.x, p.y + y, p.z)) { put(p, FROM); b.wall = true }
  return b
}
export const pace = (f: Body) => RUN[f.kind] * f.mods.speed * (f.x.haste > 0 ? 1.3 : 1) * (f.x.slow > 0 ? 0.62 : 1)
/** No ground within reach below: over the clouds. */
export const offstage = (m: Sim, f: Body, deep = 30) => !f.grounded && !m.g.below(T2, f.p.x, f.p.y, f.p.z, 1, deep)
/** Inside an enemy's field of weight. */
export const heavy = (m: Sim, f: Body) => { for (const z of m.zones) if (z.kind === 'dome' && z.team !== f.team) { const x = f.p.x - z.p.x, y = f.p.y - z.p.y, w = f.p.z - z.p.z; if (x * x + y * y + w * w < z.r * z.r) return true } return false }
/** The same speed over the ground, laid along a slope. */
const onPlane = (o: V3, v: V3, n: V3) => set(o, v.x, n.y > 0.1 ? -(v.x * n.x + v.z * n.z) / n.y : 0, v.z)
/** Leaves the ground, whatever it was. */
export const off = (f: Body) => { f.grounded = false; f.coyote = 0; f.press = 99; f.jumpT = 0; f.cut = false; pose(f, 'air') }

// ── waiting out a blow ──
/** Held still by the force of a blow, or pressed to a wall waiting for a tech. When it ends the launch begins, bent by what the victim holds. */
export function frozen(m: Sim, f: Body) {
  f.stop--
  if (f.cling > 0) {
    f.cling--; if (f.tech <= 6) return tech(m, f)
    if (f.cling === 0) {
      f.stop = 0; const hard = -dot(f.wallV, f.wall)
      if (hard > REBOUND_V) { // Too hard to crumple: it comes back off the stone, still flying.
        mad(f.v, f.wallV, f.wall, 2 * hard); mul(f.v, f.v, 0.66); f.v.y += Math.max(hard * 0.34 - Math.max(f.v.y, 0) * 0.4, 0); f.stun = Math.max(f.stun, 30); f.flying = true; pose(f, 'tumble')
      } else { mul(f.v, f.wall, 4.5); f.v.y += 2; f.stun = Math.floor(f.stun / 3) + 26; pose(f, 'stun') }
    }
  } else if (f.stop === 0 && (f.launch.x || f.launch.y || f.launch.z)) {
    const p = m.pads[f.idx], k = f.doom > 0 ? 0 : 1
    bend(f.v, f.launch, set(A, p.go.x * k, ((p.held & B.JUMP ? 0.7 : 0) - (p.held & B.CROUCH ? 0.7 : 0)) * k, p.go.z * k)); set(f.launch, 0, 0, 0); f.grounded = false; f.coyote = 0; f.p.y += 0.03
    if (f.mag > 22) f.wind = false
  }
}
/** A hard wall met in flight, answered in time: an instant leap away with everything refreshed. */
export function tech(m: Sim, f: Body) {
  const go = m.pads[f.idx].go, n = own(f.wall); f.stop = 0; f.cling = 0; f.stun = 0; f.flying = false; f.doom = 0; set(f.launch, 0, 0, 0)
  set(f.v, n.x * 8.5 + go.x * 4, JUMP_V * 1.1, n.z * 8.5 + go.z * 4); f.safe = 14; f.tech = 99; f.press = 99; f.jumpT = 0; f.act = 'tech'; f.actT = 0; f.grounded = false; refresh(f); pose(f, 'air')
  const heal = f.mods.techHeal * f.hpMax; mend(f, heal)
  tell(m, { k: 'tech', who: f.id, p: own(mid(A, f)), d: n, mag: 1 }); if (heal > 0) tell(m, { k: 'heal', who: f.id, p: own(mid(A, f)), mag: heal })
}
export function mend(f: Body, x: number) { if (x <= 0) return; f.x.over = Math.max(f.x.over - x * 1.5, 0); if (f.x.over <= 0) { f.hp = Math.min(f.hp + x, f.hpMax); if (f.hp > 0) f.broken = false } }

// ── a tick of motion ──
export function move(m: Sim, f: Body) {
  const p = m.pads[f.idx], me = hero(f)
  if (f.act === 'mantle') return mantle(f)
  if (f.stance === 'rail') return ride(m, f)
  if (f.stance === 'held') { mid(A, f); const h = f.hook ?? A; set(f.v, (h.x - A.x) * 9, (h.y - A.y) * 9, (h.z - A.z) * 9); const l = len(f.v); if (l > 44) mul(f.v, f.v, 44 / l); shift(m, f, f.v.x * TICK, f.v.y * TICK, f.v.z * TICK); f.grounded = false; return }
  const free = able(f), low = (p.held & B.CROUCH) !== 0, up = (p.held & B.JUMP) !== 0, weighed = !f.grounded && m.zones.length > 0 && heavy(m, f)
  const mv = moveOf(f.kind, f.act, f.seq); let slow = f.act === '' ? 1 : mv.free; if (!me && f.act) slow = 0.05
  put(GO, (free && me) || !me ? p.go : NIL); const gl = flen(GO); if (gl > 1) mul(GO, GO, 1 / gl)
  if (f.coyote > 0 && !f.grounded) f.coyote--
  if (f.grounded) f.x.lifts = 0
  f.airT = f.grounded ? 0 : Math.min(f.airT + 1, 9999)
  if (free && me) {
    if (f.press <= BUFFER && canJump(f) && !weighed) leap(m, f, GO)
    if (mayClimb(f) && reach(m, f, GO)) return
  }
  mul(GO, GO, slow)
  if (f.drive) { if (f.grounded && f.v.y > 2) f.grounded = false; if (f.grounded) onPlane(f.v, f.v, f.n) }
  else if (f.grounded) walk(m, f, GO, low, free)
  else air(m, f, GO, up, low, free, weighed)
  const s = len(f.v); if (!f.grounded && s > MAG_MAX) mul(f.v, f.v, MAG_MAX / s)
  put(BEFORE, f.v); const was = f.grounded, b = shift(m, f, f.v.x * TICK, f.v.y * TICK, f.v.z * TICK)
  if (b.wall) { level(f.wall, b.n); f.wallT = 0; if (b.hard > 2 || len(f.wallV) < 0.3) put(f.wallV, BEFORE) }
  const wall = b.wall, hard = b.hard, raised = b.raised; put(C, b.n)
  if (was && f.v.y < 4.5) stick(m, f, BEFORE, free)
  else if (b.floor && BEFORE.y <= 0.6) { f.surf = b.surf; put(f.n, b.fn); land(m, f, BEFORE, free) } else f.grounded = false
  if (f.grounded) {
    f.coyote = COYOTE; if (f.stance !== 'stun') put(f.home, f.p); const v = flen(f.v)
    if (f.stance === 'ground' && v > 1.5) { f.foot += v * TICK; const stride = me ? 1.15 + v * 0.11 : BODY[f.kind].h * 0.45; if (f.foot > stride) { f.foot -= stride; tell(m, { k: 'step', who: f.id, p: own(f.p), mag: v }) } }
  }
  turn(f, p.go)
  if (f.flying && wall && hard > 9) slam(m, f, C, hard, raised)
  if (living(f)) { if (f.mods.trip && f.stance === 'slide' && f.x.trip <= 0 && len(f.v) > 9) trip(m, f); winds(m, f) }
}

/** Quicksilver: whoever a slide runs into goes up over it. */
function trip(m: Sim, f: Body) {
  for (const o of m.f) { if (o.team === f.team || !living(o) || o.safe > 0 || o.kind === 'titan' || Math.abs(o.p.y - f.p.y) > 1.6) continue; const x = o.p.x - f.p.x, z = o.p.z - f.p.z, l = Math.sqrt(x * x + z * z); if (l > 1.3 + BODY[o.kind].r || x * f.v.x + z * f.v.z < 0) continue
    f.x.trip = 1.2; level(D, f.v); strike(m, f, o, { dmg: 8, base: 11.5, scale: 1.6, stun: 0.2, dir: set(v3(), D.x * 0.45, 1, D.z * 0.45), what: '', el: 'bolt', far: true }); return }
}
function walk(m: Sim, f: Body, go: V3, low: boolean, free: boolean) {
  set(H, f.v.x, 0, f.v.z); let s = len(H); const run = pace(f), vane = f.kind === 'vane', me = hero(f)
  if (!free) { near(H, H, NIL, (f.flying ? 20 : 34) * TICK); onPlane(f.v, H, f.n); return }
  f.flying = false; f.spiked = false
  // A slope underfoot and a little way on it is enough; on the flat it takes a run.
  const start = f.n.y < 0.985 && H.x * f.n.x + H.z * f.n.z > 0.15 ? 2.5 : Math.min(7.5, RUN[f.kind] * 0.88)
  if (f.stance !== 'slide' && low && s >= start && me && f.act !== 'dodge') {
    pose(f, 'slide')
    if (f.slideCd <= 0) { const to = Math.max(s, Math.min(s + 3.8, 13 * f.mods.slide)); mul(H, H, to / s); s = to; f.slideCd = 1.3 }
    tell(m, { k: 'slide', who: f.id, p: own(f.p), mag: s })
  }
  if (f.stance === 'slide') {
    if (!low || s < 3.6) pose(f, low ? 'crouch' : 'ground')
    else {
      const k = GRAVITY * 1.25 * f.n.y, dx = f.n.x * k, dz = f.n.z * k, top = SLIDE_TOP * (vane ? 1.1 : 1) * f.mods.slide * (f.x.haste > 0 ? 1.2 : 1), down = H.x * dx + H.z * dz
      // It eases into its top speed rather than meeting it.
      const pull = (vane ? 1.35 : 1) * f.mods.slide * (down > 0 ? sat((top + 0.6 - s) / 3) : 1); H.x += dx * pull * TICK; H.z += dz * pull * TICK
      const gl = flen(go)
      if (gl > 0.2) { // Steering leans the slide without spending it.
        const l = len(H) || 1, wx = H.x / l, wz = H.z / l, c = go.x * wx + go.z * wz; H.x += (go.x - wx * c) * 16 * TICK; H.z += (go.z - wz * c) * 16 * TICK; mul(H, H, l / (len(H) || 1)); if (c < -0.5) near(H, H, NIL, 10 * TICK)
      }
      const l = len(H) || 1, rise = -(H.x * dx + H.z * dz) / l; near(H, H, NIL, (l > top ? 9 : rise < -1 ? 0.6 : vane ? 1.65 : 3.1) * TICK); s = len(H)
      if (vane) f.x.charge = Math.min(f.x.charge + s * TICK / 17, 1)
      onPlane(f.v, H, f.n); return
    }
  }
  pose(f, low && me ? 'crouch' : 'ground')
  const most = f.stance === 'crouch' ? run * 0.42 : run; mul(A, go, most); const w = len(A)
  // Crisp from a stand and through turns. Speed won by sliding or dashing bleeds off instead of vanishing.
  if (s > most + 0.3 && w > 0.1 && H.x * A.x + H.z * A.z > 0.6 * s * w) { const to = Math.max(s - 12 * TICK, most); mul(D, A, s / w); near(H, H, D, 46 * TICK); mul(H, H, to / Math.max(len(H), 0.01)) }
  else near(H, H, A, (s > most + 0.3 ? 34 : (w < 0.1 ? 54 : 80) * (me ? 1 : 0.25)) * TICK)
  onPlane(f.v, H, f.n)
}

function air(m: Sim, f: Body, go: V3, up: boolean, low: boolean, free: boolean, weighed: boolean) {
  const g = GRAVITY * f.mods.grav; let y = f.v.y
  if (!free || (f.flying && f.stun > 0)) {
    // In flight from a blow. Air bites hardest on the fast, so it leaps off and then hangs.
    const last = f.doom > 0; mul(f.v, f.v, Math.exp(-flightDrag(len(f.v), last) * TICK)); f.v.y = Math.max(f.v.y - g * (weighed ? 3 : f.spiked ? 0.9 : f.flying ? LIFT : 1) * TICK, -60); return
  }
  if (f.stance === 'grapple') return swing(f, go, m.pads[f.idx].aim)
  // Her silks open while jump is held on the way down.
  const glide = f.kind === 'sera' && up && y < 1.5 && f.jumpT > 8 && f.glide > 0 && !weighed && !low && f.act !== 'shift' && f.act !== 'dodge'
  if (glide) { if (f.stance !== 'glide') tell(m, { k: 'glide', who: f.id, p: own(f.p), mag: 1 }); pose(f, 'glide'); f.glide = Math.max(f.glide - TICK / 3.4, 0); f.flying = false } else pose(f, 'air')
  set(H, f.v.x, 0, f.v.z); const s = len(H), w = flen(go), run = pace(f), most = glide ? run * 1.25 : run
  if (w > 0.05) {
    const wx = go.x / w, wz = go.z / w, push = AIR[f.kind] * f.mods.air * (f.x.haste > 0 ? 1.3 : 1) * w * (f.jumpT < 12 && f.hops > 0 ? 0.35 : f.flying ? 0.5 : 1) * TICK, nx = H.x + wx * push, nz = H.z + wz * push, l = Math.sqrt(nx * nx + nz * nz), cap = Math.max(s, most)
    if (l > cap) { // Turning in the air keeps speed and, square to the way you fly, wins a little more.
      const c = s > 0.1 ? (wx * H.x + wz * H.z) / s : 1, k = Math.min(l, cap + 3.4 * (1 - c * c) * f.mods.air * TICK * sat((21 - s) / 8)) / l; set(H, nx * k, 0, nz * k)
    } else set(H, nx, 0, nz)
  }
  if (s > 20) mul(H, H, 1 - 0.25 * TICK)
  // Lighter at the top of a held jump; let go early and it is cut short; crouching drops faster.
  const pull = weighed ? g * 3 : up && Math.abs(y) < 2.8 && f.jumpT < 60 ? g * 0.56 : low && y < 4 ? g * 1.9 : y < 0 ? g * 1.22 : g
  if (!up && !f.cut && y > 4 && f.jumpT < 40 && f.jumpT > 2) { y *= 0.52; f.cut = true }
  y -= pull * TICK
  if (glide) { const sink = -2.3 - 3 * (1 - smooth(0, 0.25, f.glide)); if (y < sink) y = Math.min(y + 70 * TICK, sink) } else if (f.mods.drift && up && !low && y < -4.2 && f.jumpT > 8 && !weighed && f.act !== 'dodge' && f.act !== 'shift') y = Math.min(y + 70 * TICK, -4.2) // The feather: a held jump falls slowly.
  set(f.v, H.x, Math.max(y, low ? -46 : -FALL), H.z); if (f.flying && dot(f.v, f.v) < 120) f.flying = false
}

const SURE = ['', 'tech', 'beam']
const canJump = (f: Body) => SURE.includes(f.act) || (f.act === 'basic' && (f.kind === 'vane' || f.kind === 'sera')) || (f.act === 'e' && f.kind === 'kael') || (f.act === 'shift' && f.kind === 'wren' && f.actT > 4) || f.actT >= moveOf(f.kind, f.act, f.seq).c || (f.landed > 0 && f.actT > moveOf(f.kind, f.act, f.seq).w)
/** Hands busy with a light blow, or done with a dash, still take a ledge: a missed way home should never be the game's fault. */
const mayClimb = (f: Body) => f.stance !== 'grapple' && (SURE.includes(f.act) || f.act === 'basic' || f.act === 'knee' || ((f.act === 'dodge' || f.act === 'shift') && f.actT > 5))
/** Guns, lightning and blades keep going through a jump; everything else is dropped. */
const cancel = (f: Body) => { if (!((f.kind === 'vane' || f.kind === 'sera') && f.act === 'basic') && f.act !== 'beam') endAct(f) }

/** Leaves the ground, a wall, or the air itself. */
function leap(m: Sim, f: Body, go: V3) {
  set(H, f.v.x, 0, f.v.z); const s = len(H), lift = JUMP_V * (f.kind === 'bastion' ? 0.95 : 1)
  if (f.grounded || (f.coyote > 0 && f.jumpT > COYOTE)) {
    const slid = f.stance === 'slide' || f.act === 'shift', k = slid && s > 0.1 ? 1 + Math.min(1.4, Math.max(21 - s, 0)) / s : 1
    // Uphill speed helps, downhill speed is not held against you.
    set(f.v, H.x * k, lift + Math.max(f.v.y, 0) * 0.35, H.z * k); cancel(f); off(f); tell(m, { k: 'jump', who: f.id, p: own(f.p), mag: s }); return
  }
  if (f.stance === 'grapple') return
  let close = f.wallT <= 10
  if (!close && f.hops < 5) { const b = BODY[f.kind]; if (m.g.feel(T, f.p.x, f.p.y + b.h * 0.45, f.p.z, b.r + 0.42) && Math.abs(T.n.y) < 0.4) { level(f.wall, T.n); put(f.wallV, f.v); close = true } }
  if (close && f.hops < 5) {
    const n = f.wall, vx = flen(f.wallV) < s ? H.x : f.wallV.x, vz = flen(f.wallV) < s ? H.z : f.wallV.z, into = vx * n.x + vz * n.z, k = into < 0 ? -1.92 * into : 0
    let x = vx + n.x * k, z = vz + n.z * k; const away = x * n.x + z * n.z; if (away < 6.8) { x += n.x * (6.8 - away); z += n.z * (6.8 - away) }
    set(f.v, x + go.x * 1.8, lift * 1.1 * (1 - 0.13 * Math.max(f.hops - 1, 0)), z + go.z * 1.8); f.hops++; f.wallT = 99; f.flying = false; cancel(f); off(f); f.x.gust = 2; tell(m, { k: 'walljump', who: f.id, p: set(v3(), f.p.x, f.p.y + 0.6, f.p.z), mag: flen(f.v) }); return
  }
  if (f.jumps <= 0 && f.wind && f.p.y < f.home.y - 0.8 && !m.g.below(T, f.p.x, f.p.y, f.p.z, 1, 16)) return secondWind(m, f, go)
  if (f.jumps > 0) {
    f.jumps--
    // The second jump also swings your speed toward where you push.
    const gl = flen(go); if (gl > 0.2) { const to = Math.max(s, pace(f) * 0.9); set(A, go.x / gl * to, 0, go.z / gl * to); near(H, H, A, f.flying ? 7 : Math.max(s * 0.75, 7)) }
    set(f.v, H.x, lift * 1.02 * Math.sqrt(f.mods.jump), H.z); f.flying = false; cancel(f); off(f); tell(m, { k: 'airjump', who: f.id, p: own(f.p), mag: 0 })
  }
}
/** Over nothing and out of jumps: once a fall, a jump carries a body back to where its feet last stood. A misstep costs a fright, not a life; whoever was thrown out by a real blow has lost it. */
function secondWind(m: Sim, f: Body, go: V3) {
  const g = GRAVITY * f.mods.grav, y = clamp(Math.sqrt(2.1 * g * (Math.min(f.home.y - f.p.y, 11) + 2.2)), JUMP_V * 1.05, 26), x = f.home.x - f.p.x, z = f.home.z - f.p.z, l = Math.sqrt(x * x + z * z) || 1, gl = flen(go)
  let dx = x / l, dz = z / l; if (gl > 0.2) { const gx = go.x / gl, gz = go.z / gl; if (gx * dx + gz * dz < 0.2 && l > 1) { dx = gx; dz = gz } else { dx += gx; dz += gz; const k = Math.sqrt(dx * dx + dz * dz) || 1; dx /= k; dz /= k } }
  const s = clamp((l + 1.2) * g / (y * 1.5), 4, 13); set(f.v, dx * s, y, dz * s); f.wind = false; f.flying = false; cancel(f); off(f); f.cut = true; tell(m, { k: 'airjump', who: f.id, p: own(f.p), mag: 1 })
}

/** Keeps a walker on the ground over crests, steps and down slopes. */
function stick(m: Sim, f: Body, before: V3, free: boolean) {
  const r = BODY[f.kind].r, s = flen(before), b = bump, deep = before.y > 3.4 && s > 11 ? 0.02 : 0.3 + s * TICK * 1.15, wall = b.wall, floor = b.floor
  if (wall && s > 0.5) { // A low step ahead: up it goes.
    const dx = before.x / s, dz = before.z / s, k = r + 0.14, step = Math.min(0.58 * Math.max(r / 0.42, 1), 1.1)
    if (m.g.below(T, f.p.x + dx * k, f.p.y, f.p.z + dz * k, step + 0.04, 0)) { const rise = T.p.y - f.p.y, ny = T.n.y; if (ny > 0.8 && rise > 0.04 && rise < step && !m.g.feel(T2, T.p.x, T.p.y + r + 0.06, T.p.z, r * 0.9)) { f.p.x += dx * 0.14; f.p.z += dz * 0.14; f.p.y += rise + 0.01; put(f.v, before); put(f.n, T.n); return } }
  }
  if (m.g.below(T, f.p.x, f.p.y, f.p.z, 0.6, deep) && T.n.y > FLAT) { f.p.y = T.p.y + r * (1 / T.n.y - 1); put(f.n, T.n); f.surf = T.surf; onPlane(f.v, f.v, f.n) }
  else if (floor) { set(f.n, 0, 1, 0); f.v.y = 0 }
  else { f.grounded = false; if (free) pose(f, 'air'); f.v.y = Math.min(f.v.y, before.y) }
}
function land(m: Sim, f: Body, before: V3, free: boolean) {
  const hard = bump.fhard
  if (f.doom > 0 && f.doom < 138) return fall(m, f, 'broken') // The last flight ends where it comes down.
  if (!free) {
    if (f.flying && f.tech <= 7 && f.stun > 0 && f.stance !== 'stun' && f.doom === 0) { // Caught the ground well: up at once.
      const go = m.pads[f.idx].go; f.stun = 0; f.flying = false; f.safe = 12; f.act = 'tech'; f.actT = 0; f.tech = 99; set(f.v, go.x * 9, 0, go.z * 9); f.grounded = true; refresh(f); pose(f, 'ground'); mend(f, f.mods.techHeal * f.hpMax * 0.5); tell(m, { k: 'tech', who: f.id, p: own(f.p), d: own(f.n), mag: 0.5 }); return
    }
    if (hard > 13) { const by = f.spiked && f.by >= 0 && f.byT < 3 ? m.f[f.by] : null; if (by?.mods.spikeSlow) { wave(m, by, by.team, own(f.p), 5, { dmg: 6, base: 11, scale: 2.5, dir: v3(), what: '', el: 'fire', far: true }, f, 1.3); lay(m, by, 'shock', f.p, 5, f.dir, 0.35, 2) }
      mul(f.v, f.v, 0.82); mad(f.v, f.v, bump.fn, hard * 0.42); f.grounded = false; f.spiked = false; tell(m, { k: 'wall', who: f.id, p: own(f.p), d: own(f.n), mag: hard }); return }
    f.grounded = true; return
  }
  if (f.mods.quake && f.x.trip <= 0 && hard > 17 && m.pads[f.idx].held & B.CROUCH) { f.x.trip = 2.5; mad(A, f.p, f.n, 0.4); wave(m, f, f.team, own(A), 4.2, { dmg: 9, base: 13, scale: 3, dir: v3(), what: '', el: 'stone', far: true, freeze: 2 }, null, 1.1); lay(m, f, 'shock', f.p, 4.2, f.dir, 0.35, 2); tell(m, { k: 'fire', who: f.id, what: '', seq: 0, p: own(f.p), d: own(f.n), power: 3 }) }
  f.grounded = true; f.landT = 0; f.flying = false; f.spiked = false; refresh(f); if (f.stance !== 'slide') pose(f, 'ground'); tell(m, { k: 'land', who: f.id, p: own(f.p), mag: hard })
}

const AIMED = ['dodge', 'mantle', 'tech', 'shift']
/** Which way the body faces: where it runs, or where it aims while it strikes. */
function turn(f: Body, go: V3) {
  let to = f.yaw, rate = 15; const me = hero(f)
  if (f.stance !== 'grapple' && ((f.act !== '' && !AIMED.includes(f.act)) || (f.act === 'shift' && f.kind !== 'vane') || (f.act === '' && f.chainT < 24 && (f.kind === 'vane' || f.kind === 'sera' || f.kind === 'wren')))) { to = yawOf(f.dir); rate = me ? 30 : 10 }
  else if (f.stance === 'tumble' || f.stance === 'stun') return
  else if (f.stance === 'slide' && flen(f.v) > 1) to = yawOf(f.v)
  else if (flen(go) > 0.15) { to = yawOf(go); if (!me) rate = 3.2 }
  else if (f.grounded && me && flen(f.aim) > 0.1) { const a = yawOf(f.aim); if (Math.abs(wrap(a - f.yaw)) > 1) { to = a; rate = 7 } }
  f.yaw = wrap(f.yaw + wrap(to - f.yaw) * (1 - Math.exp(-rate * TICK)))
}

// ── ledges ──
/** Takes hold of a lip between knee and overhead in front of a body that pushes toward it. */
function reach(m: Sim, f: Body, go: V3): boolean {
  const gl = flen(go); if (gl < 0.3 || m.pads[f.idx].held & B.CROUCH || (f.v.y > 9 && !f.grounded) || (f.grounded && f.wallT > 1) || (!f.grounded && f.v.y > 3 && f.wallT > 3)) return false
  const r = BODY[f.kind].r, tall = BODY[f.kind].h, dx = go.x / gl, dz = go.z / gl; if (f.grounded && dx * f.wall.x + dz * f.wall.z > -0.35) return false
  const top = tall * (f.grounded ? 0.78 : 1.5), low = f.grounded ? 0.56 : tall * 0.12
  for (let s = 0; s < 4; s++) {
    const k = r + 0.16 + s * 0.28, x = f.p.x + dx * k, z = f.p.z + dz * k
    if (!m.g.ray(T, x, f.p.y + top, z, 0, -1, 0, top - low) || T.n.y < 0.72 || T.t < 0.02) continue
    const ax = x + dx * 0.12, ay = T.p.y + 0.03, az = z + dz * 0.12, ly = T.p.y
    if (m.g.feel(T2, ax, ay + r + 0.08, az, r * 0.92) || m.g.feel(T2, ax, ay + tall - r, az, r * 0.9) || !m.g.clear(f.p.x, f.p.y + tall * 0.5, f.p.z, f.p.x, ly + r + 0.1, f.p.z) || !m.g.clear(f.p.x, ly + r + 0.1, f.p.z, ax, ay + r + 0.1, az)) continue
    put(f.from, f.p); set(f.dir, ax, ay, az); f.power = clamp(flen(f.v), 5, 14); f.act = 'mantle'; f.actT = 0; set(f.v, dx * f.power, 0, dz * f.power); f.flying = false; f.grounded = false; pose(f, 'air'); f.yaw = Math.atan2(dx, dz)
    tell(m, { k: 'mantle', who: f.id, p: set(v3(), ax, ly, az), mag: ly - f.p.y }); return true
  }
  return false
}
/** Eight ticks up and over. */
function mantle(f: Body) {
  f.actT++; const t = f.actT / 8, k = smooth(0.35, 1, t); set(f.p, mix(f.from.x, f.dir.x, k), mix(f.from.y, f.dir.y, smooth(0, 0.72, t)), mix(f.from.z, f.dir.z, k))
  if (f.actT >= 8) { f.act = ''; f.actT = 0; level(A, f.v); mul(f.v, A, f.power); put(f.dir, A); f.grounded = true; set(f.n, 0, 1, 0); f.coyote = COYOTE; f.landT = 4; refresh(f); pose(f, 'ground') }
}

// ── rails and winds ──
const railLen = new WeakMap<V3[], Float64Array>()
/** Running length at each point of a rail. */
const lengths = (p: V3[]) => { let a = railLen.get(p); if (!a) { a = new Float64Array(p.length); for (let i = 1; i < p.length; i++) a[i] = a[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y, p[i].z - p[i - 1].z); railLen.set(p, a) } return a }
const loops = (p: V3[]) => p.length > 2 && Math.hypot(p[0].x - p[p.length - 1].x, p[0].y - p[p.length - 1].y, p[0].z - p[p.length - 1].z) < 1
/** Place and heading at `s` metres along a rail. */
export function railAt(p: V3[], s: number, at: V3, d: V3) { const a = lengths(p); let i = 1; while (i < p.length - 1 && a[i] < s) i++; const u = p[i - 1], w = p[i], l = a[i] - a[i - 1] || 1, t = sat((s - a[i - 1]) / l); set(at, mix(u.x, w.x, t), mix(u.y, w.y, t), mix(u.z, w.z, t)); set(d, (w.x - u.x) / l, (w.y - u.y) / l, (w.z - u.z) / l) }
function winds(m: Sim, f: Body) {
  if (!hero(f)) return
  const use = (m.pads[f.idx].hit & B.USE) !== 0
  if (f.ventCd <= 0) for (const g of m.data.geysers) {
    const x = f.p.x - g.p.x, y = f.p.y - g.p.y, z = f.p.z - g.p.z; if (y < -0.6 || y > 2.6 || x * x + z * z > g.r * g.r || f.stance === 'rail') continue
    set(f.v, f.v.x * 0.9 + g.v.x, g.v.y, f.v.z * 0.9 + g.v.z); off(f); f.cut = true; f.ventCd = 0.6; f.x.gust = 3; f.stun = 0; f.flying = false; if (f.act === 'mantle') f.act = ''; refresh(f); tell(m, { k: 'geyser', who: f.id, p: own(g.p), mag: g.v.y }); return
  }
  const R = m.data.rails; if (!R.length || f.railCd > 0 || !able(f) || f.act === 'r' || f.stance === 'grapple' || !(use || (!f.grounded && f.v.y < 1))) return
  const best = use ? 3.4 : 1.7; let k = -1, s = 0
  let near2 = best * best; const px = f.p.x, py = f.p.y + 0.4, pz = f.p.z
  for (let i = 0; i < R.length; i++) { const p = R[i].pts, a = lengths(p); for (let j = 1; j < p.length; j++) { const u = p[j - 1], w = p[j], x = w.x - u.x, y = w.y - u.y, z = w.z - u.z, l2 = x * x + y * y + z * z || 1, t = sat(((px - u.x) * x + (py - u.y) * y + (pz - u.z) * z) / l2), ex = u.x + x * t - px, ey = u.y + y * t - py, ez = u.z + z * t - pz, d = ex * ex + ey * ey + ez * ez; if (d < near2) { near2 = d; k = i; s = a[j - 1] + Math.sqrt(l2) * t } } }
  if (k < 0) return
  const p = R[k].pts, a = lengths(p), end = a[a.length - 1]; railAt(p, s, A, D); let along = dot(f.v, D); if (Math.abs(along) < 2.5) along = dot(f.aim, D)
  f.rail = k; f.railS = s; f.railDir = along < 0 ? -1 : 1; if (!loops(p)) { if (s < 2) f.railDir = 1; else if (s > end - 2) f.railDir = -1 }
  f.power = Math.max(Math.abs(along), 12); f.grounded = false; f.flying = false; f.act = ''; f.x.lifts = 0; refresh(f); pose(f, 'rail'); tell(m, { k: 'rail', who: f.id, p: own(f.p), mag: f.power })
}
function ride(m: Sim, f: Body) {
  const pad = m.pads[f.idx], p = m.data.rails[f.rail].pts, a = lengths(p), end = a[a.length - 1], hop = f.press <= BUFFER; let out = f.stun > 0
  f.power = toward(f.power, 26 * f.mods.rail, 40 * TICK); norm(D, f.v)
  if (!f.drive) {
    f.railS += f.railDir * f.power * TICK; if (loops(p)) f.railS -= end * Math.floor(f.railS / end)
    railAt(p, f.railS, A, D); mul(D, D, f.railDir); mul(f.v, D, f.power); for (const k of ['x', 'y', 'z'] as const) f.p[k] = mix(f.p[k] + f.v[k] * TICK, A[k], 0.28)
    f.yaw = wrap(f.yaw + wrap(yawOf(D) - f.yaw) * 0.3); if (!loops(p) && (f.railS <= 0 || f.railS >= end)) out = true
  }
  if (hop || out || (pad.held & B.CROUCH && f.stanceT > 10) || f.drive) {
    off(f); f.railCd = 0.45; f.x.gust = 3; refresh(f); f.cut = true; if (!f.drive && f.stun === 0) set(f.v, D.x * f.power + pad.go.x * 2.5, D.y * f.power + (hop ? 9 : out ? 4 : 0), D.z * f.power + pad.go.z * 2.5); tell(m, { k: 'railOff', who: f.id, p: own(f.p), mag: f.power })
  }
}
/** Kael on his line: a pendulum that also winds in, steered by where he pushes and looks. */
function swing(f: Body, go: V3, aim: V3) {
  if (f.hookWho >= 0 || !f.hook) return
  mid(A, f); set(D, f.hook.x - A.x, f.hook.y - A.y, f.hook.z - A.z); const l = Math.max(len(D), 0.1); mul(D, D, 1 / l)
  f.v.y -= GRAVITY * 0.85 * TICK; mad(f.v, f.v, go, 20 * TICK); mad(f.v, f.v, aim, 7 * TICK); mad(f.v, f.v, D, 24 * TICK); f.hookLen = Math.max(Math.min(f.hookLen, l) - 5 * TICK, 1.5)
  const out = -dot(f.v, D)
  if (l >= f.hookLen && out > 0) { const s = len(f.v); mad(f.v, f.v, D, out); const n = len(f.v); if (n > 1) mul(f.v, f.v, mix(n, s, 0.65) / n) } // The rope turns outward speed along the arc rather than eating it.
  const s = len(f.v); if (s > 34) mul(f.v, f.v, 34 / s)
}

// ── hitting walls, leaving the world ──
/** A launched body meets something solid hard. */
function slam(m: Sim, f: Body, n: V3, hard: number, raised: boolean) {
  const pct = shaken(f), by = f.by >= 0 && f.byT < 8 ? m.f[f.by] : null, at = own(mid(A, f)), d = own(n)
  if (hero(f) && (f.doom > 0 || (pct >= f.shatterAt && hard >= (raised ? SHATTER_V * 0.9 : shatterSpeed(pct, f.shatterAt))))) {
    tell(m, { k: 'shatter', who: f.id, p: at, d, mag: hard }); fall(m, f, 'shatter')
    if (by?.mods.wave) wave(m, by, by.team, at, 6, { dmg: 8, base: 9, scale: 3, dir: v3(), what: '', el: 'stone', far: true }, f)
    return
  }
  tell(m, { k: 'wall', who: f.id, p: at, d, mag: hard })
  if (by?.mods.wave && hard > 16) wave(m, by, by.team, at, 6, { dmg: 5, base: 7, scale: 2, dir: v3(), what: '', el: 'stone', far: true }, f)
  if (f.stun === 0) return
  // Pressed to the wall for a moment: jump now, or crumple.
  if (flen(n) > 0.22) level(f.wall, n); else put(f.wall, n)
  set(f.v, 0, 0, 0); set(f.launch, 0, 0, 0); f.cling = 7; f.stop = 8; if (f.tech <= 6) tech(m, f)
}
export function bounds(m: Sim, f: Body) {
  const b = m.data.blast, x = f.p.x - b.c.x, z = f.p.z - b.c.z; if (!f.flying) f.fromY = f.p.y
  if (f.p.y < b.lo) fall(m, f, 'abyss'); else if (x * x + z * z > b.r * b.r) fall(m, f, 'ring'); else if (f.flying && f.p.y > skyOver(m, f)) fall(m, f, 'sky')
}
/** Bodies do not stand inside one another; the lighter gives way. */
export function apart(m: Sim) {
  const F = m.f
  for (let i = 0; i < F.length; i++) { const a = F[i]; if (!living(a)) continue
    for (let j = i + 1; j < F.length; j++) {
      const b = F[j]; if (!living(b)) continue
      const r = (BODY[a.kind].r + BODY[b.kind].r) * 0.92, x = b.p.x - a.p.x, y = b.p.y - a.p.y, z = b.p.z - a.p.z, l2 = x * x + z * z
      if (l2 >= r * r || y > BODY[a.kind].h || y < -BODY[b.kind].h || a.stop > 0 || b.stop > 0 || a.act === 'dodge' || b.act === 'dodge' || a.act === 'shift' || b.act === 'shift' || a.stance === 'held' || b.stance === 'held' || a.stance === 'rail' || b.stance === 'rail' || a.act === 'mantle' || b.act === 'mantle') continue
      const l = Math.sqrt(l2); if (l > 0.01) set(D, x / l, 0, z / l); else heading(D, i * 2.4)
      const wa = weight(a), wb = weight(b), push = Math.min((r - l) * 0.5, 0.16), ka = push * wb / (wa + wb) * 2, kb = push * wa / (wa + wb) * 2
      put(SV, a.v); shift(m, a, -D.x * ka, 0, -D.z * ka); put(a.v, SV); put(SV, b.v); shift(m, b, D.x * kb, 0, D.z * kb); put(b.v, SV)
    } }
}
const SV = v3()

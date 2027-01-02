// What the camera attends to: your shoulder, the ride down a slope, the arc of a launch, the place you fell, a friend while you wait, the first and the last look.
import * as THREE from 'three/webgpu'
import { BODY, TICK, type Match, type V3 } from '../core/types'
import type { ActionCamera } from '../render/camera'
import type { Input } from '../core/input'
import { GRAVITY, flightDrag, touch, type Sim, type View } from '../sim'
import type { Feel } from './feel'
import { standingFirs } from '../world/nature/chance'
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep
const ZERO: V3 = { x: 0, y: 0, z: 0 }, V = new THREE.Vector3(), W = new THREE.Vector3(), P: V3 = { x: 0, y: 0, z: 0 }, D: V3 = { x: 0, y: 0, z: 0 }
/** Seconds the eye stays with a fall before it goes to a friend. */
export const MOURN = 1.7
/** Seconds of the opening. */
const ARRIVAL = 4.2
export class Eye {
  /** Whom it follows. */ who: number; /** Where a body in the air will come down. */ readonly spot = { on: false, p: { x: 0, y: 0, z: 0 } as V3, n: { x: 0, y: 1, z: 0 } as V3, high: 0 }
  private outT = 0; private last: V3 = { x: 0, y: 0, z: 0 }; private intro: number; private t = touch(); private course = 0; private drift = 0; private ended = 0; private thrown = false; private calm = 0; private wasY = 0; private wasP = 0; /** How far the hand-over in mid-air tipped the view, still to be given back. */ private owed = 0; private turned = 0
  constructor(private m: Sim, private arm: ActionCamera, private cam: THREE.PerspectiveCamera, private input: Input, private feel: Feel) { this.who = m.you; this.intro = m.phase === 'count' ? 0 : 9; arm.slide = arm.grand = arm.loft = arm.lean = arm.tall = 0 }
  /** Skips the opening. */ awake() { this.intro = 9 }
  fell(at: V3) { this.outT = 0; this.last = { ...at }; this.arm.watch(at, MOURN) }
  /** Back in play: always facing the fight. */
  rise() { this.owed = 0; this.who = this.m.you; this.arm.cut(); this.input.yaw = facing(this.m); this.input.pitch = -0.12 }
  /** How far a line runs. The trunks of trees do not stop the eye; they thin out before it instead. */
  ray = (o: V3, d: V3, far: number) => {
    const t = this.t, g = this.m.g; let at = 0; P.x = o.x; P.y = o.y; P.z = o.z
    for (let k = 0; k < 4; k++) { if (!g.sight(t, P, d, far - at)) return far; at += t.t; if (t.surf !== 2 || t.raised) return at; const s = 0.06; at += s; P.x = o.x + d.x * at; P.y = o.y + d.y * at; P.z = o.z + d.z * at; if (at >= far) return far } return at
  }
  /** Follows an arc to the ground, in tenths of a second. */
  private fore(f: Sim['f'][0], wild: boolean) {
    const S = this.spot, t = this.t, g = this.m.g, dt = 0.1; S.on = false; S.high = 0; if (f.grounded || f.stance === 'rail' || f.stance === 'dead') return
    P.x = f.p.x; P.y = f.p.y + 0.5; P.z = f.p.z; let x = f.v.x, y = f.v.y, z = f.v.z; const pull = GRAVITY * f.mods.grav * (wild ? 0.62 : f.stance === 'glide' ? 0.1 : 1)
    for (let k = 0; k < 40; k++) { y = Math.max(y - pull * dt, f.stance === 'glide' ? -3 : -40); if (wild) { const q = Math.exp(-flightDrag(Math.hypot(x, y, z)) * dt); x *= q; y *= q; z *= q } const l = Math.hypot(x, y, z), s = l * dt; if (s < 1e-3) continue; D.x = x / l; D.y = y / l; D.z = z / l; if (g.sight(t, P, D, s)) { if (t.n.y < 0.5) { x = z = 0; continue } S.on = true; S.p.x = t.p.x; S.p.y = t.p.y; S.p.z = t.p.z; S.n.x = t.n.x; S.n.y = t.n.y; S.n.z = t.n.z; S.high = f.p.y - t.p.y; return } P.x += x * dt; P.y += y * dt; P.z += z * dt }
    S.high = 40
  }
  /** The opening's way: where it starts round the hero (0 is before the face, half a turn is the shoulder it ends at), how far off and how high above the feet. */ private way: { turn: number; far: number; high: number } | null = null
  /** Tries every way in and takes the clearest: no stone, trunk, bough or comrade between lens and hero, nor against the lens, at any point of it. */
  private arrive(p: V3, yaw: number, h: number) {
    const t = this.t, m = this.m, firs = standingFirs.filter((f) => Math.abs(f.x - p.x) < 16 && Math.abs(f.z - p.z) < 16); let best = { turn: 0.7, far: 4.2, high: 1.6 }, low = 1e9
    const bough = (x: number, y: number, z: number, more: number) => firs.some((f) => { const u = (y - f.y) / (12 * f.s); return u > 0.03 && u < 1 && Math.hypot(x - f.x, z - f.z) < 2.9 * f.s * (1 - u) + more })
    for (const turn of [0.7, -0.7, 1.15, -1.15, 1.7, -1.7, 2.3, -2.3]) for (const far of [5, 6.5, 4.2, 3.4]) for (const high of [1.6, 2.4, 3.4]) {
      let n = Math.abs(Math.abs(turn) - 0.9) * 0.35 + Math.abs(5 - far) * 0.12 + Math.abs(high - 1.6) * 0.15 + (turn < 0 ? 0.1 : 0)
      for (const e of [1, 0.85, 0.7, 0.5, 0.3, 0.12]) {
        const q = yaw + Math.PI + (turn - Math.sign(turn) * Math.PI) * e, r = 4.2 + (far - 4.2) * e, x = p.x + Math.sin(q) * r, y = p.y + 2 + (high - 2) * e, z = p.z + Math.cos(q) * r
        for (const o of [-0.45, 0, 0.45]) { P.x = p.x + Math.cos(q) * o; P.y = p.y + h * 0.7; P.z = p.z - Math.sin(q) * o; D.x = x - p.x; D.y = y - P.y; D.z = z - p.z; const l = Math.hypot(D.x, D.y, D.z); D.x /= l; D.y /= l; D.z /= l; if (m.g.sight(t, P, D, l + 0.6)) n += 1 }
        if (bough(x, y, z, 0.9)) n += 1.5; for (const k of [0.3, 0.55, 0.8]) if (bough(p.x + (x - p.x) * k, p.y + h * 0.7 + (y - p.y - h * 0.7) * k, p.z + (z - p.z) * k, 0.2)) n += 0.4
        for (const f of m.f) if (f !== m.f[m.you] && f.stance !== 'dead') { const a = f.p.x - p.x, b = f.p.z - p.z, k = clamp((a * (x - p.x) + b * (z - p.z)) / (r * r), 0, 1); if (Math.hypot(a - (x - p.x) * k, b - (z - p.z) * k) < 0.8 + k * 0.5) n += 0.8 }
      }
      if (n < low) { low = n; best = { turn, far, high } }
    } return best
  }
  frame(dt: number, view: View, over: number) {
    const m = this.m, { arm, cam, input } = this, you = m.f[m.you]
    let f = m.f[this.who], p: V3 = view.f[this.who]?.p ?? you.p, v: V3 = f.v
    if (you.stance === 'dead' && m.phase !== 'over') {
      // First the place you fell, then a friend's shoulder until you are back.
      this.outT += dt; if (this.outT > MOURN && this.who === m.you) { const k = m.f.findIndex((o) => o !== you && o.team === you.team && o.stance !== 'dead' && o.kind !== 'golem' && o.kind !== 'titan'); if (k >= 0 && you.backT > 1) { this.who = k; arm.cut(); this.feel.blink(0.8); input.yaw = m.f[k].yaw; input.pitch = -0.16 } }
      if (this.who === m.you) { p = this.last; v = ZERO } else if (m.f[this.who].stance === 'dead') this.who = m.you
    } else if (this.who !== m.you) { this.who = m.you; arm.cut() }
    f = m.f[this.who]; const live = f.stance !== 'dead', wild = live && f.flying && f.stun > 0 && f.stop === 0, a = live && this.who === m.you ? you.act : ''
    arm.aim += ((a === 'beam' || (a === 'alt' && (you.kind === 'vane' || you.kind === 'wren')) ? 0.45 : 0) - arm.aim) * damp(7, dt)
    const big = live && this.who === m.you && (you.act === 'r' || m.zones.some((z) => z.kind === 'hand' && z.who === you.id && z.step === 0)); arm.grand += ((big ? 1 : 0) - arm.grand) * damp(big ? 5 : 2.5, dt)
    // Thrown, or high above everything with nobody steering the eye: sky-line and landing place are kept together in the picture. The first touch of the hand takes over from just there.
    this.fore(f, wild); const S = this.spot, h = BODY[f.kind].h, air = live && !f.grounded && f.stance !== 'rail', mine = this.who === m.you && !you.bot
    const moved = Math.abs(wrap(input.yaw - this.wasY)) + Math.abs(input.pitch - this.wasP) > 1e-4; if (Math.abs(this.owed) > 0) { const g = input.pitch - this.wasP; this.turned += Math.abs(g); if (this.turned > 0.12 || !live) this.owed = 0; else if (f.grounded) { const b = this.owed * damp(5, dt); input.pitch += b; this.owed -= b; if (Math.abs(this.owed) < 0.004) this.owed = 0 } } this.wasY = input.yaw; this.wasP = input.pitch; this.calm = moved || (a !== '' && a !== 'dodge') ? 0 : this.calm + dt
    const lost = air && !S.on && f.v.y < -4 && f.p.y < f.home.y - 9
    if (!air) this.thrown = false; else if ((wild && (S.high > 3.5 || Math.hypot(f.v.x, f.v.z) > 16)) || lost) this.thrown = true; else if (this.thrown && mine && this.calm < 0.1) { this.thrown = false; const to = clamp(arm.pitch, -1.2, 1.2); this.owed += input.pitch - to; this.turned = 0; input.pitch = this.wasP = to; arm.loft = 0 } else if (!this.thrown && S.high > 8 && f.v.y < 2 && this.calm > 0.5) this.thrown = true
    if (this.thrown) { const q = S.on ? Math.hypot(S.p.x - f.p.x, S.p.z - f.p.z) : 20, to = lost ? Math.atan2(f.p.y + h * 0.5 - cam.position.y, 4.5) : S.on ? -clamp(Math.atan2(S.high, q * 0.6 + 7) * 0.58, 0.14, 0.64) : -0.24; arm.loftPitch += (clamp(to, -1.25, 0) - arm.loftPitch) * (arm.loft < 0.02 ? 1 : damp(5, dt)) }
    arm.tall += ((this.thrown && S.on ? smooth(S.high, 4, 18) : 0) - arm.tall) * damp(3, dt); arm.loft += ((this.thrown ? 1 : 0) - arm.loft) * damp(this.thrown ? 4.5 : 6, dt)
    // A slide: down by the grass, wide, leaning into the turn.
    const s = Math.hypot(f.v.x, f.v.z), on = live && f.stance === 'slide' && f.grounded ? smooth(s, 5, 15) : f.stance === 'rail' ? 0.6 : 0; arm.slide += (on - arm.slide) * damp(on > arm.slide ? 6 : 3, dt); arm.rough = on * smooth(s, 8, 18); this.feel.rush = arm.slide * smooth(s, 13, 20)
    if (s > 3 && dt > 0) { const c = Math.atan2(f.v.x, f.v.z), rate = clamp(wrap(c - this.course) / Math.max(dt, TICK), -5, 5); this.course = c; arm.lean += (clamp(rate * 0.15 * arm.slide, -0.1, 0.1) - arm.lean) * damp(5, dt) } else arm.lean *= 1 - damp(6, dt)
    // Into the clouds the eye does not follow.
    V.set(p.x, lost ? Math.max(p.y, f.home.y - 9) : p.y, p.z); let yaw = input.yaw, pitch = input.pitch
    if (over >= 0) { this.ended += dt; const k = smooth(this.ended, 0, 1.2); this.drift += dt * 0.32 * k; yaw += this.drift; pitch += (-0.1 - pitch) * k; arm.loft *= 1 - k }
    arm.update(dt, { p: V, v, h }, yaw, pitch, this.ray)
    // The opening: the hero's face first, then round and up to your place behind the shoulder, the land opening as it turns, while the count runs.
    if (this.intro < ARRIVAL) {
      this.intro += dt; const e = (1 - smooth(this.intro, 0.35, ARRIVAL)) * Math.min(1, arm.motion), w = (this.way ??= this.arrive(p, input.yaw, h)), x = cam.position.x - p.x, z = cam.position.z - p.z, home = Math.atan2(x, z), r = Math.hypot(x, z), q = home + wrap(input.yaw + w.turn - home + (w.turn > 0 ? 1e-3 : -1e-3)) * e
      V.copy(cam.position); cam.position.set(p.x + Math.sin(q) * (r + (w.far - r) * e), V.y + (p.y + w.high - V.y) * e, p.z + Math.cos(q) * (r + (w.far - r) * e)); W.set(p.x - cam.position.x, p.y + h * (0.62 + 0.12 * e) - cam.position.y, p.z - cam.position.z).normalize().lerp(arm.dir, 1 - Math.min(1, e * 2.2)).normalize(); V.copy(cam.position).add(W); cam.lookAt(V); cam.updateMatrixWorld()
    }
  }
}
/** The way to look on arriving: as the map says, unless the open goals lie elsewhere. */
export function facing(m: Match) {
  const f = m.f[m.you]; let x = 0, z = 0, n = 0; for (const g of m.goals) if (g.open && g.team !== f.team) { const a = g.p.x - f.p.x, b = g.p.z - f.p.z, l = Math.hypot(a, b) || 1, w = 1 / (l + 15); x += (a / l) * w; z += (b / l) * w; n++ }
  if (!n || Math.hypot(x, z) < 1e-3) return f.yaw; const to = Math.atan2(x, z), d = wrap(to - f.yaw); return wrap(f.yaw + Math.sign(d) * Math.max(Math.abs(d) - 0.5, 0))
}

import * as THREE from 'three/webgpu'
import type { V3 } from '../core/types'
/** How far a line from `o` along unit `d` runs before it hits the world, at most `max`. */
export type Ray = (o: V3, d: V3, max: number) => number
/** What the camera watches: the soles of the feet, its speed, and its height. */
export type Subject = { p: V3; v: V3; h: number }
export type CameraStyle = { /** Metres behind. */ dist: number; /** To the right of the head. */ side: number; /** Above the soles, in body heights. */ up: number; /** Vertical degrees at rest. */ fov: number }
const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), noise = (t: number, s: number) => Math.sin(t * 1.0 + s * 7.3) * 0.5 + Math.sin(t * 2.31 + s * 3.1) * 0.3 + Math.sin(t * 4.17 + s * 11.7) * 0.2
const F = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), E = new THREE.Vector3(), D = new THREE.Vector3(), O = new THREE.Vector3(), B_ = new THREE.Vector3()
/** Over-the-shoulder action camera. The player's `yaw` and `pitch` are obeyed at once; only the body is followed with a little give. */
/** How far off a fall is watched. */
const KO_FAR = 17
/** Room kept between the lens and a wall, and the nearest the eye ever comes to the body, metres. */
const GAP = 0.28, NEAREST = 1.15, SLIM = 0.6
export class ActionCamera {
  style: CameraStyle = { dist: 4.25, side: 0.8, up: 1.03, fov: 58 }
  /** 0..1: how near the camera draws for a careful shot. */ aim = 0
  /** 0..1: riding low and wide, down a slope or along a rail. */ slide = 0; /** Radians the picture leans into a turn. */ lean = 0; /** 0..1: how the ground drums under it. */ rough = 0; /** 0..1: a great art is out, and the eye stands back to hold all of it. */ grand = 0
  /** 0..1: thrown and helpless. The eye stands back and holds `loftPitch`, whatever the hand does. */ loft = 0; loftPitch = -0.3; /** 0..1: so high that the lens widens to hold both ends of the fall. */ tall = 0; /** The pitch of the last picture. */ pitch = 0
  /** Scales shake and sway; 0 turns them off (settings). */ motion = 1
  private foot = new THREE.Vector3(); private set_ = false; private arm = 4; private side = 0.7; private fov = 58; private trauma = 0; private t = 0
  private kv = new THREE.Vector3(); private kp = new THREE.Vector3(); private roll = 0; private rv = 0; private zoom = 0; private zv = 0; private bob = 0; /** 1 over the right shoulder, -1 over the left. */ private hand = 1; private swap = 0; private held = 0
  private ko: { at: THREE.Vector3; t: number; len: number; from: THREE.Vector3; back: THREE.Vector3; set: boolean } | null = null
  /** Where the last frame looked, unit length. */ dir = new THREE.Vector3(0, 0, 1)
  constructor(public cam: THREE.PerspectiveCamera) {}
  /** Trembling, 0..1, adds up and dies away in about half a second. */ shake(a: number) { this.trauma = Math.min(1, this.trauma + a) }
  /** One shove along `d` (world), metres; springs back. Use on landing a blow, and harder when taking one. */
  kick(d: V3, power: number) { this.kv.x += d.x * power * 14; this.kv.y += d.y * power * 14; this.kv.z += d.z * power * 14; this.rv += (Math.random() < 0.5 ? -1 : 1) * power * 0.9; this.zv -= power * 26 }
  /** The view punches in (positive) or out, degrees. */ punch(deg: number) { this.zv -= deg * 12 }
  /** Turn to watch a fall for `len` seconds, then come home. */ watch(at: V3, len = 1.6) { this.ko = { at: new THREE.Vector3(at.x, at.y, at.z), t: 0, len, from: this.cam.position.clone(), back: new THREE.Vector3(), set: false } }
  get watching() { return this.ko !== null }
  /** Forget the past: after a respawn or a cut. */ cut() { this.set_ = false; this.ko = null; this.trauma = 0; this.kp.set(0, 0, 0); this.kv.set(0, 0, 0) }
  /** A post, a cable, a lone trunk: with the view free on both sides of it the eye passes by instead of jumping forward. */
  private thin(from: THREE.Vector3, far: number, ray: Ray) { const free = (v: THREE.Vector3, k: number) => ray(E.copy(from).addScaledVector(D, 0.45).addScaledVector(v, k), D, far) > far - 0.25; E.copy(from).addScaledVector(D, far); if (ray(E, B_.copy(D).negate(), 0.5) < 0.45) return false; return (free(R, SLIM) && free(R, -SLIM)) || (free(U, SLIM) && free(U, -SLIM)) }
  update(dt: number, s: Subject, yaw: number, pitch: number, ray: Ray | null) {
    dt = Math.min(dt, 0.1); this.t += dt; this.pitch = pitch += (this.loftPitch - pitch) * this.loft; const c = this.cam, k = this.style, cp = Math.cos(pitch), m = this.motion * (1 - this.grand * 0.75) // blows do not shove the eye about while a great art fills the picture
    F.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp); R.set(-Math.cos(yaw), 0, Math.sin(yaw)); U.crossVectors(R, F)
    const sp = Math.hypot(s.v.x, s.v.z), all = Math.hypot(sp, s.v.y)
    if (!this.set_) { this.foot.set(s.p.x, s.p.y, s.p.z); this.arm = k.dist; this.side = k.side; this.hand = 1; this.swap = 0; this.set_ = true }
    // sideways nearly rigid, and a little ahead of a fall, so the ground to come is seen; height softer so steps and small hops do not jolt the view; never more than a metre behind, two when a blow tears it away
    const kx = damp(26, dt), fell = s.v.y < -6, ky = damp(fell ? 30 : s.v.y > 9 ? 22 : 11, dt), lead = fell ? Math.max(s.v.y + 6, -24) * 0.05 : 0; this.foot.x += (s.p.x - this.foot.x) * kx; this.foot.z += (s.p.z - this.foot.z) * kx; this.foot.y += (s.p.y + lead - this.foot.y) * ky
    O.set(s.p.x - this.foot.x, s.p.y - this.foot.y, s.p.z - this.foot.z); const give = Math.min(1, this.arm * 0.14) - lead + this.loft; if (O.length() > give) this.foot.add(O.setLength(O.length() - give))
    const fast = THREE.MathUtils.smoothstep(all, 7, 26), want = (k.dist * (s.h / 1.8) ** 0.8 + fast * 1.0 + this.loft * 2.2 + this.slide * 0.3 + this.grand * 1.7) * (1 - this.aim * 0.42), side = k.side * Math.max(1, s.h / 1.9) ** 1.7 * (1 + this.aim * 0.15)
    // Where the eye stands `l` metres back: beside and above the head when there is room, drawing in to the heart as it comes near, so that the body never leaves the middle of the picture.
    const q = Math.tan((this.fov * Math.PI) / 360), low = s.h * 0.62, high = s.h * (k.up - this.slide * 0.3) + 0.12 * cp - low, tall = (q * 0.44) / (cp + q * 0.44 * Math.sin(pitch)), wide = q * c.aspect * 0.4
    const stand = (l: number, sd: number) => Q.copy(this.foot).addScaledVector(R, Math.sign(sd) * Math.min(Math.abs(sd), wide * l)).addScaledVector(F, -l).setY(this.foot.y + low + Math.min(high, tall * l) - F.y * l)
    // The way is felt from the body to the eye, as wide as the lens: what would hide the one brings the other forward.
    const room = (sd: number) => {
      if (!ray) return want; let l = want; P.set(s.p.x, s.p.y + s.h * 0.8, s.p.z)
      for (let n = 0; n < 4; n++) { D.subVectors(stand(l, sd), P); const g = D.length(); D.multiplyScalar(1 / g); let r = ray(P, D, g + GAP); for (const e of [0.2, -0.2]) r = Math.min(r, ray(E.copy(P).addScaledVector(R, e), D, g + GAP)); if (r >= g + GAP - 1e-3 || (n === 0 && this.thin(P, g, ray))) break; l *= Math.max(r - GAP, 0.05) / g }
      return l
    }
    let len = room(side * this.hand)
    if (len < want * 0.55 && this.swap <= 0) { const o = room(-side * this.hand); if (o > len * 1.4 + 0.3) { this.hand = -this.hand; this.swap = 0.6; len = o } } else if (this.hand < 0 && this.swap <= 0 && room(side) > want * 0.9) { this.hand = 1; this.swap = 0.6 } this.swap -= dt // over the other shoulder when this one is against a wall
    const sd = side * this.hand; this.side += (sd - this.side) * damp(9, dt); if (Math.abs(sd - this.side) > 0.05) len = Math.min(len, room(this.side))
    len = Math.max(len, NEAREST) // backed against stone, the eye rather stands in it: from within it is not seen
    this.held = len < this.arm + 0.05 ? 0.14 : this.held - dt; if (len < this.arm) { this.arm += (len - this.arm) * damp(38, dt); this.arm = Math.min(this.arm, len + 0.25) } else if (this.held <= 0) this.arm += (len - this.arm) * damp(5 - this.grand * 3, dt)
    c.position.copy(stand(this.arm, this.side)); if (ray && this.arm < 2.2) { P.copy(c.position).setY(s.p.y + s.h * 0.8); D.set(0, -1, 0); const g = P.y - c.position.y; if (g > 0) { const r = ray(P, D, g + 0.2); if (r < g + 0.2) c.position.y += g + 0.2 - r } } // never under the turf
    if (this.ko) { // a fall is watched from well outside its light: back and up within half a second, on whichever side is clear, then slowly on
      const o = this.ko, far = KO_FAR, a = 1 - Math.exp(-o.t * 7); E.copy(o.at); E.y += 1.2
      if (!o.set) { o.set = true; o.back.copy(o.from).sub(o.at).setY(0); if (o.back.length() < 0.5) o.back.copy(F).negate().setY(0); o.back.normalize(); let best = -1e9, to = 0, up = 0.36; if (ray) for (const e of [0.36, 0.05, 1.3]) for (const q of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.6]) { D.set(o.back.x * Math.cos(q) + o.back.z * Math.sin(q), e, o.back.z * Math.cos(q) - o.back.x * Math.sin(q)).normalize(); const n = Math.min(ray(E, D, far + 1), far + 1) - Math.abs(q) * 1.5 - Math.abs(e - 0.36) * 3; if (n > best) { best = n; to = q; up = e } } const x = o.back.x, z = o.back.z; o.back.set(x * Math.cos(to) + z * Math.sin(to), up, z * Math.cos(to) - x * Math.sin(to)).normalize() }
      P.copy(E).addScaledVector(o.back, far + o.t * 0.8); c.position.lerpVectors(o.from, P, a); if (ray) { D.subVectors(c.position, E); const g = D.length(); if (g > 0.01) { D.multiplyScalar(1 / g); c.position.copy(E).addScaledVector(D, Math.max(Math.min(g, ray(E, D, g + 0.3) - 0.3), 0.5)) } }
    }
    // springs: kick, roll, zoom
    this.kv.addScaledVector(this.kp, -210 * dt).multiplyScalar(Math.exp(-15 * dt)); this.kp.addScaledVector(this.kv, dt); this.rv = (this.rv - this.roll * 160 * dt) * Math.exp(-11 * dt); this.roll += this.rv * dt; this.zv = (this.zv - this.zoom * 190 * dt) * Math.exp(-14 * dt); this.zoom += this.zv * dt
    this.trauma = Math.max(0, this.trauma - dt * 1.9); const sh = Math.max(this.trauma * this.trauma, this.rough * 0.07) * m, t = this.t * 27
    c.position.addScaledVector(this.kp, m).addScaledVector(R, noise(t, 1) * sh * 0.16).addScaledVector(U, noise(t, 2) * sh * 0.16)
    this.bob += sp * dt; if (sp > 1 && Math.abs(s.v.y) < 0.5) c.position.addScaledVector(U, Math.sin(this.bob * 1.9) * 0.012 * Math.min(1, sp / 8) * m)
    this.dir.copy(F)
    if (!this.ko) { // the last word: whatever pushed the eye about, the heart of the body stays within the middle six tenths of the picture
      P.set(s.p.x, s.p.y + low, s.p.z).sub(c.position); const z = P.dot(F), t2 = Math.tan((c.fov * Math.PI) / 360) * 0.56, lx = Math.atan(t2 * c.aspect), ly = Math.atan(t2), ax = Math.atan2(P.dot(R), z), ay = Math.atan2(P.dot(U), z), dx = ax - THREE.MathUtils.clamp(ax, -lx, lx), dy = ay - THREE.MathUtils.clamp(ay, -ly, ly)
      if (Math.abs(dx) + Math.abs(dy) > 1e-4 && z > -0.5) this.dir.multiplyScalar(Math.cos(dy)).addScaledVector(U, Math.sin(dy)).applyAxisAngle(U, -dx).normalize()
    }
    if (this.ko) { const o = this.ko; o.t += dt; const a = THREE.MathUtils.smoothstep(o.t, 0, 0.3); D.subVectors(o.at, c.position).normalize(); this.dir.lerp(D, a).normalize(); this.zoom -= a * 1.6 * dt * 60 * 0.2; if (o.t >= o.len) this.ko = null }
    E.copy(c.position).add(this.dir); c.up.set(0, 1, 0); c.lookAt(E); c.rotateZ((this.roll * 0.5 + this.lean + noise(t, 3) * sh * 0.05) * m); if (sh > 0) { c.rotateX(noise(t, 4) * sh * 0.022); c.rotateY(noise(t, 5) * sh * 0.022) }
    const f = k.fov + fast * 12 + this.slide * 6 + this.tall * 13 + this.grand * 4 - this.aim * 14; this.fov += (f - this.fov) * damp(f > this.fov ? 9 : 4, dt); const fv = THREE.MathUtils.clamp(this.fov + this.zoom * (0.4 + m * 0.6), 18, 105); if (Math.abs(fv - c.fov) > 0.01) { c.fov = fv; c.updateProjectionMatrix() } c.updateMatrixWorld()
  }
}

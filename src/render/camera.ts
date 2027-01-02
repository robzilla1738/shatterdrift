import * as THREE from 'three/webgpu'
import type { V3 } from '../core/types'
/** How far a line from `o` along unit `d` runs before it hits the world, at most `max`. */
export type Ray = (o: V3, d: V3, max: number) => number
/** What the camera watches: the soles of the feet, its speed, and its height. */
export type Subject = { p: V3; v: V3; h: number }
export type CameraStyle = { /** Metres behind. */ dist: number; /** To the right of the head. */ side: number; /** Above the soles, in body heights. */ up: number; /** Vertical degrees at rest. */ fov: number }
const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), noise = (t: number, s: number) => Math.sin(t * 1.0 + s * 7.3) * 0.5 + Math.sin(t * 2.31 + s * 3.1) * 0.3 + Math.sin(t * 4.17 + s * 11.7) * 0.2
const F = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), E = new THREE.Vector3(), D = new THREE.Vector3(), O = new THREE.Vector3()
/** Over-the-shoulder action camera. The player's `yaw` and `pitch` are obeyed at once; only the body is followed with a little give. */
export class ActionCamera {
  style: CameraStyle = { dist: 4.3, side: 0.72, up: 0.93, fov: 58 }
  /** 0..1: how near the camera draws for a careful shot. */ aim = 0
  /** Scales shake and sway; 0 turns them off (settings). */ motion = 1
  private foot = new THREE.Vector3(); private set_ = false; private arm = 4; private side = 0.7; private fov = 58; private trauma = 0; private t = 0
  private kv = new THREE.Vector3(); private kp = new THREE.Vector3(); private roll = 0; private rv = 0; private zoom = 0; private zv = 0; private bob = 0
  private ko: { at: THREE.Vector3; t: number; len: number; from: THREE.Vector3 } | null = null
  /** Where the last frame looked, unit length. */ dir = new THREE.Vector3(0, 0, 1)
  constructor(public cam: THREE.PerspectiveCamera) {}
  /** Trembling, 0..1, adds up and dies away in about half a second. */ shake(a: number) { this.trauma = Math.min(1, this.trauma + a) }
  /** One shove along `d` (world), metres; springs back. Use on landing a blow, and harder when taking one. */
  kick(d: V3, power: number) { this.kv.x += d.x * power * 14; this.kv.y += d.y * power * 14; this.kv.z += d.z * power * 14; this.rv += (Math.random() < 0.5 ? -1 : 1) * power * 0.9; this.zv -= power * 26 }
  /** The view punches in (positive) or out, degrees. */ punch(deg: number) { this.zv -= deg * 12 }
  /** Turn to watch a fall for `len` seconds, then come home. */ watch(at: V3, len = 1.6) { this.ko = { at: new THREE.Vector3(at.x, at.y, at.z), t: 0, len, from: this.cam.position.clone() } }
  get watching() { return this.ko !== null }
  /** Forget the past: after a respawn or a cut. */ cut() { this.set_ = false; this.ko = null; this.trauma = 0; this.kp.set(0, 0, 0); this.kv.set(0, 0, 0) }
  update(dt: number, s: Subject, yaw: number, pitch: number, ray: Ray | null) {
    dt = Math.min(dt, 0.1); this.t += dt; const c = this.cam, k = this.style, cp = Math.cos(pitch), m = this.motion
    F.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp); R.set(-Math.cos(yaw), 0, Math.sin(yaw)); U.crossVectors(R, F)
    const sp = Math.hypot(s.v.x, s.v.z), all = Math.hypot(sp, s.v.y)
    if (!this.set_) { this.foot.set(s.p.x, s.p.y, s.p.z); this.arm = k.dist; this.side = k.side; this.set_ = true }
    // sideways nearly rigid, height softer so steps and small hops do not jolt the view; never more than a metre behind
    const kx = damp(26, dt), ky = damp(Math.abs(s.v.y) > 9 ? 22 : 11, dt); this.foot.x += (s.p.x - this.foot.x) * kx; this.foot.z += (s.p.z - this.foot.z) * kx; this.foot.y += (s.p.y - this.foot.y) * ky
    O.set(s.p.x - this.foot.x, s.p.y - this.foot.y, s.p.z - this.foot.z); if (O.length() > 1) this.foot.add(O.setLength(O.length() - 1))
    const fast = THREE.MathUtils.smoothstep(all, 7, 26), want = (k.dist * (s.h / 1.8) ** 0.8 + fast * 1.1) * (1 - this.aim * 0.42), side = k.side * (1 + this.aim * 0.15)
    P.copy(this.foot); P.y += s.h * k.up; let sd = side
    if (ray) { D.copy(R); sd = Math.max(0.05, Math.min(side, ray(P, D, side + 0.3) - 0.3)) } this.side += (sd - this.side) * damp(sd < this.side ? 40 : 7, dt)
    Q.copy(P).addScaledVector(R, this.side).addScaledVector(U, 0.12); let len = want
    if (ray) { D.copy(F).negate(); const r0 = ray(Q, D, want + 0.35) - 0.3; E.copy(Q).addScaledVector(R, 0.22); const r1 = ray(E, D, want + 0.35) - 0.25; E.copy(Q).addScaledVector(R, -0.22); const r2 = ray(E, D, want + 0.35) - 0.25; len = Math.max(0.35, Math.min(want, r0, r1, r2)) }
    this.arm += (len - this.arm) * (len < this.arm ? damp(38, dt) : damp(5, dt)); if (len < this.arm) this.arm = Math.min(this.arm, len + 0.25)
    c.position.copy(Q).addScaledVector(F, -this.arm)
    // springs: kick, roll, zoom
    this.kv.addScaledVector(this.kp, -210 * dt).multiplyScalar(Math.exp(-15 * dt)); this.kp.addScaledVector(this.kv, dt); this.rv = (this.rv - this.roll * 160 * dt) * Math.exp(-11 * dt); this.roll += this.rv * dt; this.zv = (this.zv - this.zoom * 190 * dt) * Math.exp(-14 * dt); this.zoom += this.zv * dt
    this.trauma = Math.max(0, this.trauma - dt * 1.9); const sh = this.trauma * this.trauma * m, t = this.t * 27
    c.position.addScaledVector(this.kp, m).addScaledVector(R, noise(t, 1) * sh * 0.16).addScaledVector(U, noise(t, 2) * sh * 0.16)
    this.bob += sp * dt; if (sp > 1 && Math.abs(s.v.y) < 0.5) c.position.addScaledVector(U, Math.sin(this.bob * 1.9) * 0.012 * Math.min(1, sp / 8) * m)
    this.dir.copy(F)
    if (this.ko) { const o = this.ko; o.t += dt; const a = THREE.MathUtils.smoothstep(o.t, 0, 0.35) * (1 - THREE.MathUtils.smoothstep(o.t, o.len - 0.45, o.len)); D.subVectors(o.at, c.position).normalize(); this.dir.lerp(D, a * 0.85).normalize(); this.zoom -= a * 14 * dt * 6; if (o.t >= o.len) this.ko = null }
    E.copy(c.position).add(this.dir); c.up.set(0, 1, 0); c.lookAt(E); c.rotateZ((this.roll * 0.5 + noise(t, 3) * sh * 0.05) * m); if (sh > 0) { c.rotateX(noise(t, 4) * sh * 0.022); c.rotateY(noise(t, 5) * sh * 0.022) }
    const f = k.fov + fast * 15 - this.aim * 14; this.fov += (f - this.fov) * damp(f > this.fov ? 9 : 4, dt); const fv = THREE.MathUtils.clamp(this.fov + this.zoom * (0.4 + m * 0.6), 18, 105); if (Math.abs(fv - c.fov) > 0.01) { c.fov = fv; c.updateProjectionMatrix() } c.updateMatrixWorld()
  }
}

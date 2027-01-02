// One match as it is played and seen: wishes in, ticks, then eyes, bodies, magic, sound and numbers, in that order.
import * as THREE from 'three/webgpu'
import { B, BODY, TICK, type Hero, type Match, type Pad, type V3 } from '../core/types'
import type { Input } from '../core/input'
import type { Engine } from '../render/engine'
import { ActionCamera } from '../render/camera'
import { Steady, aimPad, chooseRelic, createMatch, moveOf, surrender, tickMatch, viewOf, type Setup, type Sim, type View } from '../sim'
import type { Sound } from '../audio'
import type { UI, View as Seen } from '../ui/ui'
import type { Cast } from './cast'
import type { Fx } from './fx'
import type { Feel } from './feel'
import { Eye } from './eye'
import { Mark } from './mark'
import { air } from '../render/air'
import { Lessons } from './lessons'
import type { World } from './world'
export type Tools = { engine: Engine; cam: THREE.PerspectiveCamera; arm: ActionCamera; input: Input; cast: Cast; fx: Fx; feel: Feel; sound: Sound; ui: UI }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep
const ZERO: V3 = { x: 0, y: 0, z: 0 }, V = new THREE.Vector3(), W = new THREE.Vector3()
export class Fight {
  readonly m: Sim; readonly view: View
  /** Seconds since the end was called, or -1. */ over = -1; /** A fixed eye for pictures. */ still: number[] | null = null
  readonly eyes: Eye; private mark: Mark; private steady = new Steady(); private seen: Uint8Array = new Uint8Array(64); private turn = 0; private slide = false; private spread = 0; private fps = 60; private yaw = 0; private pitch = -0.1
  private school: Lessons | null = null; private hudV: Seen; private ear = { p: { x: 0, y: 0, z: 0 }, d: { x: 0, y: 0, z: 1 } }
  constructor(private T: Tools, private world: World, set: Omit<Setup, 'map'>) {
    const m = (this.m = createMatch({ ...set, map: world.data }) as Sim); this.view = viewOf(m); this.mark = new Mark(world.scene); this.eyes = new Eye(m, T.arm, T.cam, T.input, T.feel)
    const q = { x: 0, y: 0, front: true }, c = T.cam, you = () => m.f[m.you]
    this.hudV = { project: (p) => { V.set(p.x, p.y, p.z).applyMatrix4(c.matrixWorldInverse); q.front = V.z < -0.1; V.applyMatrix4(c.projectionMatrix); q.x = (V.x * 0.5 + 0.5) * innerWidth; q.y = (0.5 - V.y * 0.5) * innerHeight; return q }, yaw: 0, fov: 58, sees: (i) => this.seen[i] === 1, cost: (s) => moveOf(you().kind, s as 'q').cost, spread: 0, fps: 60 }
    this.eyes.rise(); this.yaw = T.input.yaw; this.pitch = T.input.pitch; T.feel.reset(); T.ui.taught = m.mode === 'range'; if (m.mode === 'range' && !set.auto) this.school = new Lessons(T.ui.field, set.hero, () => T.ui.device, (c) => T.sound.ui(c))
  }
  /** Runs on without pictures, for debugging. */
  skip(s: number) { for (let k = 0; k < s * 60; k++) { tickMatch(this.m); if (k % 7 === 0) this.T.ui.hear(this.m) } this.eyes.awake(); this.yaw = this.m.f[0].yaw }
  take(i: number) { chooseRelic(this.m, this.m.you, i) }
  yield_() { surrender(this.m) }
  private before = () => {
    const m = this.m, p = m.pads[m.you], f = m.f[m.you], I = this.T.input; if (f.bot) return; I.fill(p); this.press(p); aimPad(m, m.you, this.T.cam.position, this.T.arm.dir, p, 80, I.device === 'keys' ? 0.22 : 0.3 + 0.6 * this.help)
  }
  /** Settings: slide by one press instead of holding. */ holdSlide = true
  private press(p: Pad) { if (this.holdSlide) { this.slide = false; return } if (p.hit & B.CROUCH) this.slide = !this.slide; if (p.hit & (B.JUMP | B.DODGE)) this.slide = false; p.held = this.slide ? p.held | B.CROUCH : p.held & ~B.CROUCH }
  private after = () => {
    const m = this.m, T = this.T, you = m.you; T.ui.hear(m); T.sound.listen(m); T.fx.hear(m, T.cast.men, TICK); this.school?.hear(m)
    for (const e of m.events) {
      T.cast.hear(e); T.feel.hear(m, e)
      if (e.k === 'ko' && e.other === you) this.eyes.fell(e.p)
      else if (e.k === 'spawn' && e.who === you) { this.eyes.rise(); this.yaw = T.input.yaw; this.pitch = T.input.pitch; T.input.clear(); this.slide = false; if (m.t > 0.1) T.feel.blink(0.9) }
      else if (e.k === 'match' && e.what === 'end') { this.over = 0; T.feel.linger(0.22, 1.7); T.input.unlock() }
      else if (e.k === 'fire' && e.who === you) this.spread = Math.min(1, this.spread + 0.35)
    }
  }
  /** `dt` real seconds. */
  frame(dt: number) {
    const m = this.m, T = this.T, { input, arm, cam, feel } = T, f = m.f[m.you]; if (this.over >= 0) this.over += dt
    input.frame(dt); this.aid(dt, f.bot)
    this.view.step(dt * feel.pace, this.before, this.after); feel.frame(m, dt)
    this.look(dt); const d = dt * feel.pace, w = this.eyes.who, q = this.view.f[w]?.p; this.mark.frame(dt, this.eyes, w === m.you && f.stance !== 'dead')
    if (q && m.f[w].stance !== 'dead' && !this.still) { const b = BODY[m.f[w].kind]; air.hero.value.set(q.x, q.y + b.h * 0.55, q.z, b.h * 0.62) } else air.hero.value.w = 0
    this.rival(q && air.hero.value.w ? q : null, dt)
    T.cast.frame(m, this.view, d, cam, this.seen); this.world.view.update(m.t, d * m.pace, cam.position, m, cam); T.fx.frame(m, this.view, d, cam, T.cast.men)
    const E = this.ear; E.p.x = cam.position.x; E.p.y = cam.position.y; E.p.z = cam.position.z; E.d.x = arm.dir.x; E.d.y = arm.dir.y; E.d.z = arm.dir.z; T.sound.hear(m, E, dt); T.sound.mix.pace = m.pace * feel.pace
    // one body a frame is asked for: is it in plain sight?
    const n = m.f.length, i = (this.turn = (this.turn + 1) % n), o = m.f[i]; W.set(o.p.x, o.p.y + BODY[o.kind].h * 0.8, o.p.z); this.seen[i] = o.stance !== 'dead' && m.g.open(cam.position, W) ? 1 : 0
    this.spread = Math.max(0, this.spread - dt * 3); this.fps += (1 / Math.max(dt, 1e-3) - this.fps) * 0.05; const H = this.hudV; H.yaw = input.yaw; H.fov = cam.fov; H.fps = this.fps; H.spread = clamp(Math.hypot(f.v.x, f.v.z) / 30 + this.spread * 0.5 + (f.grounded ? 0 : 0.15), 0, 1); T.ui.hud(m, H, dt); this.school?.frame(dt, m)
  }
  private foeAt = -1
  /** Whoever you fight: the foe nearest the middle of the view. Effects thin before him as they do before you. */
  private rival(q: V3 | null, dt: number) {
    const m = this.m, d = this.T.arm.dir, c = this.T.cam.position, H = air.foe.value as THREE.Vector4, me = m.f[this.eyes.who]; let best = -1, top = 0.8
    if (q) for (let i = 0; i < m.f.length; i++) { const o = m.f[i], p = this.view.f[i]?.p; if (!p || o.team === me.team || o.stance === 'dead' || (o.team > 1 && o.act === '')) continue; const x = p.x - c.x, y = p.y + 1 - c.y, z = p.z - c.z, l = Math.hypot(x, y, z) || 1, v = (x * d.x + y * d.y + z * d.z) / l - Math.hypot(p.x - q.x, p.z - q.z) * 0.008 + (i === this.foeAt ? 0.03 : 0); if (v > top) { top = v; best = i } }
    this.foeAt = best; const p = this.view.f[best]?.p; if (!p) { H.w = Math.max(0, H.w - dt * 4); return } const b = BODY[m.f[best].kind], w = b.h * 0.62; H.set(p.x, p.y + b.h * 0.55, p.z, Math.min(w, H.w + dt * 6))
  }
  private aid(dt: number, bot: boolean) {
    const I = this.T.input, m = this.m, f = m.f[m.you]
    if (bot) { const a = f.aim; this.yaw += wrap(Math.atan2(a.x, a.z) - this.yaw) * damp(5, dt); this.pitch += (clamp(Math.asin(clamp(a.y, -1, 1)) * 0.6 - 0.1, -0.45, 0.5) - this.pitch) * damp(4, dt); I.yaw = this.yaw; I.pitch = this.pitch; I.drag = 0; return }
    if (I.device === 'keys') { I.drag = 0; return } const S = this.steady; S.look(m, m.you, this.T.cam.position, this.T.arm.dir); I.drag = S.near * this.help; I.yaw += S.yaw * this.help; I.pitch += S.pitch * this.help
  }
  /** Settings: 0..1. */ help = 0.5
  private look(dt: number) {
    const { arm, cam } = this.T; if (this.still) { const s = this.still; cam.position.set(s[0], s[1], s[2]); cam.lookAt(s[3], s[4], s[5]); cam.updateMatrixWorld(); cam.getWorldDirection(arm.dir); return } this.eyes.frame(dt, this.view, this.over)
  }
  dispose() { this.school?.dispose(); this.mark.dispose(); air.hero.value.w = air.foe.value.w = 0 }
  get hero() { return this.m.f[this.m.you].kind as Hero }
}
export type { Match }

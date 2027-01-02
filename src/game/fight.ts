// One match as it is played and seen: wishes in, ticks, then eyes, bodies, magic, sound and numbers, in that order.
import * as THREE from 'three/webgpu'
import { B, BODY, TICK, type Hero, type Match, type Pad, type V3 } from '../core/types'
import type { Input } from '../core/input'
import type { Engine } from '../render/engine'
import { ActionCamera } from '../render/camera'
import { Steady, aimPad, chooseRelic, createMatch, moveOf, surrender, tickMatch, touch, viewOf, type Setup, type Sim, type View } from '../sim'
import type { Sound } from '../audio'
import type { UI, View as Seen } from '../ui/ui'
import type { Cast } from './cast'
import type { Fx } from './fx'
import type { Feel } from './feel'
import { Lessons } from './lessons'
import type { World } from './world'
export type Tools = { engine: Engine; cam: THREE.PerspectiveCamera; arm: ActionCamera; input: Input; cast: Cast; fx: Fx; feel: Feel; sound: Sound; ui: UI }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep
const ZERO: V3 = { x: 0, y: 0, z: 0 }, V = new THREE.Vector3(), W = new THREE.Vector3()
export class Fight {
  readonly m: Sim; readonly view: View
  /** Seconds since the end was called, or -1. */ over = -1; /** A fixed eye for pictures. */ still: number[] | null = null
  private eye = touch(); private steady = new Steady(); private seen: Uint8Array = new Uint8Array(64); private turn = 0; private who: number; private outT = 0; private last: V3 = { x: 0, y: 0, z: 0 }; private intro: number; private slide = false; private spread = 0; private fps = 60; private yaw = 0; private pitch = -0.1; private ray: (o: V3, d: V3, far: number) => number
  private school: Lessons | null = null; private hudV: Seen; private ear = { p: { x: 0, y: 0, z: 0 }, d: { x: 0, y: 0, z: 1 } }
  constructor(private T: Tools, private world: World, set: Omit<Setup, 'map'>) {
    const m = (this.m = createMatch({ ...set, map: world.data }) as Sim); this.view = viewOf(m); this.who = m.you; this.intro = m.phase === 'count' ? 0 : 9; this.ray = (o, d, far) => (m.g.sight(this.eye, o, d, far) ? this.eye.t : far)
    const q = { x: 0, y: 0, front: true }, c = T.cam, you = () => m.f[m.you]
    this.hudV = { project: (p) => { V.set(p.x, p.y, p.z).applyMatrix4(c.matrixWorldInverse); q.front = V.z < -0.1; V.applyMatrix4(c.projectionMatrix); q.x = (V.x * 0.5 + 0.5) * innerWidth; q.y = (0.5 - V.y * 0.5) * innerHeight; return q }, yaw: 0, fov: 58, sees: (i) => this.seen[i] === 1, cost: (s) => moveOf(you().kind, s as 'q').cost, spread: 0, fps: 60 }
    T.input.yaw = this.yaw = you().yaw; T.input.pitch = this.pitch = -0.1; T.arm.cut(); T.feel.reset(); T.ui.taught = m.mode === 'range'; if (m.mode === 'range' && !set.auto) this.school = new Lessons(T.ui.field, set.hero, () => T.ui.device, (c) => T.sound.ui(c))
  }
  /** Runs on without pictures, for debugging. */
  skip(s: number) { for (let k = 0; k < s * 60; k++) { tickMatch(this.m); if (k % 7 === 0) this.T.ui.hear(this.m) } this.intro = 9; this.yaw = this.m.f[0].yaw }
  take(i: number) { chooseRelic(this.m, this.m.you, i) }
  yield_() { surrender(this.m) }
  private before = () => {
    const m = this.m, p = m.pads[m.you], f = m.f[m.you], I = this.T.input; if (f.bot) return; I.fill(p); this.press(p); aimPad(m, m.you, this.T.cam.position, this.T.arm.dir, p)
  }
  /** Settings: slide by one press instead of holding. */ holdSlide = true
  private press(p: Pad) { if (this.holdSlide) { this.slide = false; return } if (p.hit & B.CROUCH) this.slide = !this.slide; if (p.hit & (B.JUMP | B.DODGE)) this.slide = false; p.held = this.slide ? p.held | B.CROUCH : p.held & ~B.CROUCH }
  private after = () => {
    const m = this.m, T = this.T, you = m.you; T.ui.hear(m); T.sound.listen(m); T.fx.hear(m, T.cast.men, TICK); this.school?.hear(m)
    for (const e of m.events) {
      T.cast.hear(e); T.feel.hear(m, e)
      if (e.k === 'ko' && e.other === you) { this.outT = 0; this.last = { ...e.p }; T.arm.watch(e.p, 1.5) }
      else if (e.k === 'spawn' && e.who === you) { this.who = you; T.arm.cut(); T.input.yaw = this.yaw = m.f[you].yaw; T.input.pitch = this.pitch = -0.1; T.input.clear(); this.slide = false; if (m.t > 0.1) T.feel.blink(0.9) }
      else if (e.k === 'match' && e.what === 'end') { this.over = 0; T.feel.linger(0.22, 1.7); T.input.unlock() }
      else if (e.k === 'fire' && e.who === you) this.spread = Math.min(1, this.spread + 0.35)
    }
  }
  /** `dt` real seconds. */
  frame(dt: number) {
    const m = this.m, T = this.T, { input, arm, cam, feel } = T, f = m.f[m.you]; if (this.over >= 0) this.over += dt
    input.frame(dt); this.aid(dt, f.bot)
    this.view.step(dt * feel.pace, this.before, this.after); feel.frame(m, dt)
    this.look(dt); const d = dt * feel.pace
    T.cast.frame(m, this.view, d, cam, this.seen); this.world.view.update(m.t, d * m.pace, cam.position, m); T.fx.frame(m, this.view, d, cam, T.cast.men)
    const E = this.ear; E.p.x = cam.position.x; E.p.y = cam.position.y; E.p.z = cam.position.z; E.d.x = arm.dir.x; E.d.y = arm.dir.y; E.d.z = arm.dir.z; T.sound.hear(m, E, dt); T.sound.mix.pace = m.pace * feel.pace
    // one body a frame is asked for: is it in plain sight?
    const n = m.f.length, i = (this.turn = (this.turn + 1) % n), o = m.f[i]; W.set(o.p.x, o.p.y + BODY[o.kind].h * 0.8, o.p.z); this.seen[i] = o.stance !== 'dead' && m.g.open(cam.position, W) ? 1 : 0
    this.spread = Math.max(0, this.spread - dt * 3); this.fps += (1 / Math.max(dt, 1e-3) - this.fps) * 0.05; const H = this.hudV; H.yaw = input.yaw; H.fov = cam.fov; H.fps = this.fps; H.spread = clamp(Math.hypot(f.v.x, f.v.z) / 30 + this.spread * 0.5 + (f.grounded ? 0 : 0.15), 0, 1); T.ui.hud(m, H, dt); this.school?.frame(dt, m)
  }
  private aid(dt: number, bot: boolean) {
    const I = this.T.input, m = this.m, f = m.f[m.you]
    if (bot) { const a = f.aim; this.yaw += wrap(Math.atan2(a.x, a.z) - this.yaw) * damp(5, dt); this.pitch += (clamp(Math.asin(clamp(a.y, -1, 1)) * 0.6 - 0.1, -0.7, 0.5) - this.pitch) * damp(4, dt); I.yaw = this.yaw; I.pitch = this.pitch; I.drag = 0; return }
    if (I.device === 'keys') { I.drag = 0; return } const S = this.steady; S.look(m, m.you, this.T.cam.position, this.T.arm.dir); I.drag = S.near * this.help; I.yaw += S.yaw * this.help; I.pitch += S.pitch * this.help
  }
  /** Settings: 0..1. */ help = 0.5
  private look(dt: number) {
    const m = this.m, { arm, cam, input } = this.T, you = m.f[m.you]; if (this.still) { const s = this.still; cam.position.set(s[0], s[1], s[2]); cam.lookAt(s[3], s[4], s[5]); cam.updateMatrixWorld(); cam.getWorldDirection(arm.dir); return }
    let p: V3 = this.view.f[this.who]?.p ?? you.p, v = m.f[this.who].v, h = BODY[m.f[this.who].kind].h
    if (you.stance === 'dead' && m.phase !== 'over') {
      // First the place you fell, then a friend's shoulder until you are back.
      this.outT += dt; if (this.outT > 1.5 && this.who === m.you) { const k = m.f.findIndex((o) => o !== you && o.team === you.team && o.stance !== 'dead' && o.kind !== 'golem'); if (k >= 0 && you.backT > 1) { this.who = k; arm.cut(); this.T.feel.blink(0.8); input.yaw = m.f[k].yaw } }
      if (this.who === m.you) { p = this.last; v = ZERO } else if (m.f[this.who].stance === 'dead') this.who = m.you
    } else if (this.who !== m.you) { this.who = m.you; arm.cut() }
    V.set(p.x, p.y, p.z); const a = you.act; arm.aim += ((you.stance !== 'dead' && (a === 'beam' || (a === 'alt' && (you.kind === 'vane' || you.kind === 'wren'))) ? 0.45 : 0) - arm.aim) * damp(7, dt); arm.update(dt, { p: V, v, h }, input.yaw, input.pitch, this.ray)
    // The opening: down from above the land into place behind your shoulder while the count runs.
    if (this.intro < 4.2) { this.intro += dt; const k = 1 - smooth(this.intro, 0.3, 4.0), e = k * k * (3 - 2 * k); W.copy(arm.dir).setY(0).normalize(); cam.position.addScaledVector(W, -e * 15); cam.position.y += e * 9; cam.position.x += W.z * e * 6; cam.position.z -= W.x * e * 6; V.copy(cam.position).add(W.copy(arm.dir).setY(arm.dir.y - e * 0.42)); cam.lookAt(V); cam.updateMatrixWorld() }
  }
  dispose() { this.school?.dispose() }
  get hero() { return this.m.f[this.m.you].kind as Hero }
}
export type { Match }

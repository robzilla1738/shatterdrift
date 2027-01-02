// How a blow feels: what camera, lens, clock and hands do when something lands. Freezing of the two bodies is the sim's own work; this adds weight around it.
import * as THREE from 'three/webgpu'
import type { Ev, Match, V3 } from '../core/types'
import type { Engine } from '../render/engine'
import type { ActionCamera } from '../render/camera'
import type { Input } from '../core/input'
const clamp = THREE.MathUtils.clamp, P = new THREE.Vector3()
export class Feel {
  /** Time on screen runs this fast; the game multiplies its frame by it. */ pace = 1
  /** Settings. */ flash = true; rumble = true; /** 0..1: the wind of a fast ride, drawn as faint lines. */ rush = 0
  /** Seconds of each passing feeling. */ private hurt = 0; private slow = 0; private slowTo = 1; private low = 0; private dark = 0; private darkTo = 0
  constructor(private e: Engine, private arm: ActionCamera, private input: Input) {}
  reset() { this.pace = this.slowTo = 1; this.hurt = this.slow = this.low = this.dark = this.darkTo = 0; const l = this.e.lens; l.hurt = l.drain = l.fade = l.lines = l.impact = l.blur = 0 }
  /** Slow motion for `s` real seconds, easing back. */
  linger(pace: number, s: number) { if (pace <= this.slowTo || this.slow < 0.05) { this.slowTo = pace; this.slow = s } }
  /** The picture dips to black and comes back: for cuts. */ blink(depth = 1) { this.dark = depth; this.darkTo = 0 }
  /** Drawn lines are kept for the great blows. */
  private lens(power: number, at: V3) { const was = this.e.lens.lines; this.e.hit(this.flash ? power : power * 0.25, P.set(at.x, at.y, at.z), this.arm.cam); this.e.lens.lines = Math.max(was, clamp((power - 0.8) * 2.2, 0, 0.45) * (this.flash ? 1 : 0.35)) }
  hear(m: Match, e: Ev) {
    const you = m.you, arm = this.arm
    switch (e.k) {
      case 'hit': {
        const mine = e.who === you, me = e.other === you; if (!mine && !me) { const d = P.set(e.p.x, e.p.y, e.p.z).distanceTo(arm.cam.position); if (e.mag > 30 && d < 14) arm.shake(0.25 * (1 - d / 14)); return }
        const w = clamp(e.mag / 62, 0.04, 1)
        if (me) { arm.kick(e.d, 0.06 + w * 0.5); arm.shake(0.16 + w * 0.62); this.hurt = Math.max(this.hurt, 0.25 + w * 0.75); this.lens(w * 0.6, e.p); this.buzz(0.3 + w * 0.7, 0.1 + w * 0.22) }
        else { const far = e.what === 'beam' ? 0.3 : 1; arm.kick(e.d, (0.02 + w * 0.3) * far); if (w > 0.25) arm.shake(w * 0.42); arm.punch((0.25 + w * 2.6) * far); this.lens(far < 1 ? w * 0.4 : 0.12 + w * 0.88, e.p); this.buzz(0.12 + w * 0.6, 0.05 + w * 0.12) }
        break
      }
      case 'brink': if (e.who === you || e.other === you) { arm.punch(5); this.lens(1, e.p); this.linger(0.55, 0.3) } break
      case 'ko': if (e.who === you) { arm.punch(-2.5); arm.shake(0.35); this.buzz(0.8, 0.25) } else if (e.other === you) { arm.shake(0.8); this.buzz(1, 0.5); this.linger(0.4, 0.45) } break
      case 'parry': case 'deflect': case 'clash': if (e.who === you || e.other === you) { arm.punch(3); arm.shake(0.3); this.lens(0.55, e.p); this.linger(0.35, 0.14); this.buzz(0.7, 0.12) } break
      case 'wall': case 'shatter': if (e.who === you) { arm.kick(e.d, 0.35); arm.shake(clamp(e.mag / 50, 0.25, 0.9)); this.buzz(0.6, 0.2) } else if (P.set(e.p.x, e.p.y, e.p.z).distanceTo(arm.cam.position) < 12) arm.shake(0.22); break
      case 'land': if (e.who === you && e.mag > 9) { arm.kick(DOWN, clamp(e.mag / 60, 0.05, 0.4)); if (e.mag > 20) arm.shake(0.25) } break
      case 'tech': if (e.who === you) { arm.punch(2.4); this.buzz(0.4, 0.08) } break
      case 'catch': if (e.who === you || e.other === you) arm.shake(0.25); break
      case 'match': if (e.what === 'titanWakes') arm.shake(0.9); else if (e.what === 'titanFalls') arm.shake(1); else if (e.what === 'titanCracks') arm.shake(0.55); else if (e.what === 'cliffBreaks') { const d = e.p ? P.set(e.p.x, e.p.y, e.p.z).distanceTo(arm.cam.position) : 30; arm.shake(clamp(1.2 - d / 70, 0.15, 1)) } break
    }
  }
  private buzz(power: number, s: number) { if (this.rumble) this.input.rumble(power, s) }
  /** `dt` is real time. `down`: you are out of play. */
  frame(m: Match, dt: number) {
    const f = m.f[m.you], l = this.e.lens, down = f.stance === 'dead' && m.phase !== 'over'
    this.slow -= dt; const to = this.slow > 0 ? this.slowTo : 1; this.pace += (to - this.pace) * (1 - Math.exp(-dt * (to < this.pace ? 40 : 7))); if (this.slow <= 0 && this.pace > 0.995) { this.pace = 1; this.slowTo = 1 }
    this.hurt = Math.max(0, this.hurt - dt * 1.9); this.low += ((f.broken && !down ? 0.62 + (this.flash ? 0.16 : 0) * Math.sin(m.t * 4.2) : f.hp / f.hpMax < 0.3 && !down ? 0.4 + (this.flash ? 0.1 : 0) * Math.sin(m.t * 3) : 0) - this.low) * (1 - Math.exp(-dt * 6)); l.hurt = clamp((this.flash ? this.hurt : this.hurt * 0.4) + this.low, 0, 1)
    if (this.rush > 0.02) { l.lines = Math.max(l.lines, this.rush * (this.flash ? 0.3 : 0.12)); l.at.lerp(MID, 1 - Math.exp(-dt * 8)) }
    const dry = down ? 0.7 : clamp((1 - m.pace * this.pace) * 0.55, 0, 0.5); l.drain += (dry - l.drain) * (1 - Math.exp(-dt * 7)); this.dark += (this.darkTo - this.dark) * (1 - Math.exp(-dt * 9)); l.fade = this.dark < 0.01 ? 0 : this.dark
  }
}
const MID = new THREE.Vector2(0.5, 0.42), DOWN = { x: 0, y: -1, z: 0 }

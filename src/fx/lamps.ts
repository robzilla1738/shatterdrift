import * as THREE from 'three/webgpu'
import { HUE, LAMP, now, type Hue } from './pool'
import type { V3 } from '../core/types'
import { air } from '../render/air'
type Lamp = { l: THREE.PointLight; t0: number; life: number; power: number; rise: number; score: number }
/** A few real lights, lent to whatever shines most. They are in the scene from the start, so no shader is ever rebuilt. */
export class Lamps {
  private all: Lamp[]; private want: { p: THREE.Vector3; hue: number; power: number; r: number; on: boolean }[] = Array.from({ length: 24 }, () => ({ p: new THREE.Vector3(), hue: 0, power: 0, r: 8, on: false })); private n = 0; private flashes: { p: THREE.Vector3; hue: number; power: number; r: number; t: number; life: number }[] = Array.from({ length: 16 }, () => ({ p: new THREE.Vector3(), hue: 0, power: 0, r: 8, t: -9, life: 0.1 })); private f = 0
  constructor(scene: THREE.Object3D, count: number, private eye: THREE.Vector3) { this.all = Array.from({ length: count }, () => { const l = new THREE.PointLight(0xffffff, 0, 9, 1.05); l.castShadow = false; l.userData.spell = true; l.position.set(0, -500, 0); scene.add(l); return { l, t0: 0, life: 0, power: 0, rise: 0, score: 0 } }) }
  /** A light for this frame only. Power about 1 (a spark) to 10 (a great blow). */
  hold(p: V3, hue: Hue, power: number, r = 7) { const w = this.want[this.n]; if (!w) return; this.n++; w.p.set(p.x, p.y, p.z); w.hue = HUE[hue]; w.power = power; w.r = r }
  /** A flash that dies away by itself. */
  flash(p: V3, hue: Hue, power: number, life = 0.2, r = 8) { const q = this.flashes[this.f++ & 15]; q.p.set(p.x, p.y, p.z); q.hue = HUE[hue]; q.power = power; q.r = r; q.t = now(); q.life = life }
  tick() {
    const t = now(); for (const q of this.flashes) { const k = (t - q.t) / q.life; if (k < 1 && this.n < this.want.length) { const w = this.want[this.n++]; w.p.copy(q.p); w.hue = q.hue; w.power = q.power * (1 - k) * (1 - k * 0.5); w.r = q.r } }
    for (let i = 0; i < this.n; i++) this.want[i].on = false
    let sum = 0; for (const s of this.all) { // brightest to the eye first
      let best = -1, top = 0.02; for (let i = 0; i < this.n; i++) { const w = this.want[i]; if (w.on) continue; const v = w.power / (1 + w.p.distanceTo(this.eye) * 0.07); if (v > top) { top = v; best = i } }
      if (best < 0) { s.l.intensity = 0; continue } const w = this.want[best]; w.on = true; s.l.position.copy(w.p); s.l.color.copy(LAMP[w.hue]); s.l.intensity = w.power; s.l.distance = w.r * 1.1; sum += w.power
    }
    // A gentle slope instead of a steep one, and a ceiling for one and for all: light tells where a blow fell, it never burns away the stone it falls on.
    const all = 1 / (1 + sum * 0.045); for (const s of this.all) if (s.l.intensity) s.l.intensity = 23 * s.l.intensity / (3.4 + s.l.intensity) * all
    for (let i = 0; i < 4; i++) { const l = this.all[i]?.l, a = (air.lampAt.array as THREE.Vector4[])[i], c = (air.lampHue.array as THREE.Vector4[])[i]; if (!l || !l.intensity) { a.w = 0; continue } a.set(l.position.x, l.position.y, l.position.z, l.intensity); c.set(l.color.r, l.color.g, l.color.b, 0) } // for the water
    this.n = 0
  }
  clear() { for (const q of this.flashes) q.t = -99; for (const a of air.lampAt.array as THREE.Vector4[]) a.w = 0 }
  dispose() { this.clear(); for (const s of this.all) { s.l.removeFromParent(); s.l.dispose() } }
}

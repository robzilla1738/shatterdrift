import * as THREE from 'three/webgpu'
import { T, type N } from './tsl'
import { air, cloudLight } from './air'
import type { Quality } from '../core/types'
const { Fn, If, float, max, positionWorld, renderGroup, smoothstep, uniform, vec3, shadow } = T
// Three nested square shadow maps centred on the action, not on the view: turning the camera never makes them swim, and the wide ones may be redrawn only now and then.
type Ring = { half: number; ahead: number; every: number; snap: number; size: number; bias: number; nbias: number; soft: number }
const RINGS = (q: Quality): Ring[] => {
  const s = q === 'ultra' ? 2048 : q === 'high' ? 2048 : q === 'medium' ? 1536 : 1024
  const near = { half: 11, ahead: 6, every: 1, snap: 0, size: s, bias: -0.0001, nbias: 0.032, soft: 2.2 }, mid = { half: 42, ahead: 24, every: 2, snap: 0, size: s, bias: -0.00012, nbias: 0.05, soft: 1.6 }, wide = { half: 165, ahead: 50, every: 45, snap: 12, size: s, bias: -0.0004, nbias: 0.18, soft: 1.3 }
  return q === 'low' ? [{ ...near, half: 16, nbias: 0.06, bias: -0.00012 }, { ...wide, half: 130 }] : [near, mid, wide]
}
class Lamp extends THREE.Object3D { target = new THREE.Object3D(); castShadow = true; shadow!: THREE.DirectionalLightShadow; color = new THREE.Color() }
class SunShadowNode extends THREE.ShadowBaseNode {
  parts: { lamp: Lamp; ring: Ring; node: N; at: N; c: THREE.Vector3 }[] = []
  ax = uniform(new THREE.Vector3(1, 0, 0)).setGroup(renderGroup) as N; ay = uniform(new THREE.Vector3(0, 1, 0)).setGroup(renderGroup) as N
  constructor(light: THREE.DirectionalLight, rings: Ring[]) {
    super(light)
    for (const ring of rings) {
      const lamp = new Lamp(), sh = light.shadow.clone() as THREE.DirectionalLightShadow, c = sh.camera; c.left = c.bottom = -ring.half; c.right = c.top = ring.half; c.near = 1; c.far = 420; c.updateProjectionMatrix(); c.layers.enable(ring.half > 100 ? 6 : 5); if (ring.half < 20) c.layers.enable(7); else c.layers.enable(6) // nature's layers: 5 near shapes, 6 far shapes, 7 small things
      sh.mapSize.set(ring.size, ring.size); sh.bias = ring.bias; sh.normalBias = ring.nbias; sh.radius = ring.soft; sh.autoUpdate = false; sh.needsUpdate = true; lamp.shadow = sh; lamp.name = `sun ${ring.half}`
      this.parts.push({ lamp, ring, node: shadow(lamp, sh), at: uniform(new THREE.Vector3(1e6, 0, 0)).setGroup(renderGroup), c: new THREE.Vector3(1e6, 0, 0) })
    }
  }
  setup(_b: any) {
    return Fn((b: any) => {
      this.setupShadowPosition(b); const sum = float(0).toVar(), rest = float(1).toVar()
      for (const p of this.parts) { const d = positionWorld.sub(p.at), m = max(d.dot(this.ax).abs(), d.dot(this.ay).abs()).div(p.ring.half), w = rest.mul(smoothstep(0.97, 0.84, m)).toVar(); If(w.greaterThan(0.003), () => { sum.addAssign(w.mul(p.node)) }); rest.subAssign(w) }
      return vec3(sum.add(rest).mul(cloudLight(positionWorld)))
    })() as any
  }
}
const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3(), _c = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4()
export class Sun {
  light = new THREE.DirectionalLight(0xffffff, 1); private node: SunShadowNode; private n = 0
  /** `dir` points to the sun. */
  constructor(public dir: THREE.Vector3, q: Quality) {
    this.light.castShadow = true; this.light.position.copy(dir).multiplyScalar(100); this.light.name = 'sun'; this.node = new SunShadowNode(this.light, RINGS(q)); (this.light.shadow as any).shadowNode = this.node
  }
  set(color: THREE.ColorRepresentation, power: number) { this.light.color.set(color); this.light.intensity = power; air.sunColor.value.set(color).multiplyScalar(power); air.sunDir.value.copy(this.dir) }
  /** Every shadow map is redrawn next frame (something large moved). */
  redraw() { for (const p of this.node.parts) p.lamp.shadow.needsUpdate = true }
  follow(eye: THREE.Vector3, look: THREE.Vector3) {
    M.lookAt(this.dir, _c.set(0, 0, 0), UP); _r.setFromMatrixColumn(M, 0); _u.setFromMatrixColumn(M, 1); _f.set(look.x, look.y * 0.3, look.z).normalize(); this.node.ax.value.copy(_r); this.node.ay.value.copy(_u); this.n++
    this.node.parts.forEach((p, i) => {
      const far = p.c.x > 1e5; if (!far && p.ring.every > 1 && (this.n + i) % p.ring.every) { if (!p.ring.snap || _c.copy(eye).addScaledVector(_f, p.ring.ahead).distanceTo(p.c) < p.ring.half * 0.35) return }
      _c.copy(eye).addScaledVector(_f, p.ring.ahead); const tx = p.ring.snap || (p.ring.half * 2) / p.ring.size, x = Math.round(_c.dot(_r) / tx) * tx, y = Math.round(_c.dot(_u) / tx) * tx, z = _c.dot(this.dir)
      p.c.copy(_r).multiplyScalar(x).addScaledVector(_u, y).addScaledVector(this.dir, z); p.at.value.copy(p.c); p.lamp.position.copy(p.c).addScaledVector(this.dir, 210); p.lamp.target.position.copy(p.c); p.lamp.updateMatrixWorld(); p.lamp.target.updateMatrixWorld(); p.lamp.shadow.needsUpdate = true
    })
  }
  dispose() { for (const p of this.node.parts) { p.node.dispose(); p.lamp.shadow.dispose() } this.light.dispose() }
}

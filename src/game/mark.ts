// Where you will come down: a thin ring of light on the ground that closes as you near it.
import * as THREE from 'three/webgpu'
import { T, type N } from '../render/tsl'
import type { Eye } from './eye'
const { uniform, uv, length, smoothstep, vec4, vec3, atan, fract } = T, clamp = THREE.MathUtils.clamp, UP = new THREE.Vector3(0, 0, 1), NORMAL = new THREE.Vector3(), TURN = new THREE.Quaternion()
export class Mark {
  private show = uniform(0) as N; private m: THREE.Mesh; private on = 0
  constructor(private scene: THREE.Scene) {
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false }), q = uv().sub(0.5).mul(2) as N, r = length(q) as N, ring = smoothstep(0.86, 0.92, r).mul(smoothstep(1, 0.95, r)) as N, tick = smoothstep(0.5, 0.56, r).mul(smoothstep(0.84, 0.8, r)).mul(smoothstep(0.1, 0.07, fract(atan(q.y, q.x).div(6.2832).mul(4).add(0.5)).sub(0.5).abs())) as N, dot = smoothstep(0.14, 0.08, r) as N
    mat.colorNode = vec4(vec3(1.5, 1.75, 1.9), ring.add(tick).add(dot).clamp(0, 1).add(smoothstep(1, 0.2, r).mul(0.1)).mul(this.show)); this.m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); this.m.renderOrder = 6; this.m.visible = false; this.m.frustumCulled = false; scene.add(this.m)
  }
  frame(dt: number, eye: Eye, yours: boolean) {
    const S = eye.spot, want = yours && S.on ? THREE.MathUtils.smoothstep(S.high, 3.2, 6) : 0; this.on += (want - this.on) * (1 - Math.exp(-dt * 12)); this.show.value = this.on * 0.8; this.m.visible = this.on > 0.02; if (!this.m.visible || !S.on) return
    const k = 0.55 + clamp(S.high, 0, 24) * 0.07; this.m.scale.setScalar(k); this.m.position.set(S.p.x, S.p.y + 0.22, S.p.z); this.m.quaternion.copy(TURN.setFromUnitVectors(UP, NORMAL.set(S.n.x, S.n.y, S.n.z)))
  }
  dispose() { this.scene.remove(this.m); this.m.geometry.dispose(); (this.m.material as THREE.Material).dispose() }
}

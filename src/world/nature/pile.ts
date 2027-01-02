// Boulders, crags and outcrops of every kind in one draw: all their shapes lie in one buffer, and only the list of triangles is written anew when one of them comes near, goes far or leaves the picture.
import * as THREE from 'three/webgpu'
import { lean } from '../../render/lean'
import { CLOSE, NEAR, stones, STAND, WIDE, type Spot } from './kit'
type One = { c: THREE.Sphere; /** First vertex and the triangles of each of its three shapes. */ at: number[]; ix: ArrayLike<number>[]; lod: number }
type Sheet = { m: THREE.Mesh; ix: THREE.BufferAttribute }
const M = new THREE.Matrix4(), LEAN = new THREE.Matrix4(), N3 = new THREE.Matrix3(), V = new THREE.Vector3()
/** As `place` in kit.ts does it for copies: turned, sized, then leaning with the ground. */
const spotMatrix = (s: Spot) => { LEAN.set(1, s.nx, 0, s.x, -s.nx, 1, -s.nz, s.y, 0, s.nz, 1, s.z, 0, 0, 0, 1); return M.makeRotationY(s.yaw).scale(V.setScalar(s.s)).premultiply(LEAN) }
export class Pile {
  root = new THREE.Group(); private all: One[] = []; private eye: Sheet; private sun: Sheet | null = null; private drawn = 0; private fresh = true; private sph = new THREE.Sphere()
  /** `near`: metres within which the finest shape stands; weak machines never see that one. */
  constructor(l: { name: string; s: Spot }[], mat: THREE.Material, private near: number, private pad = 12) {
    const from = lean.join >= 4 ? 1 : 0; let nv = 0, most = 0; for (const { name } of l) { const k = stones[name]; for (let q = from; q < 3; q++) nv += k[q].geo.attributes.position.count; most += k[from].geo.index!.count }
    const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), C = new Float32Array(nv * 3); let a = 0
    for (const { name, s } of l) {
      const k = stones[name], m = spotMatrix(s), R = k[0].geo.boundingSphere!, one: One = { c: R.clone().applyMatrix4(m), at: [], ix: [], lod: -1 }; N3.getNormalMatrix(m)
      for (let q = 0; q < 3; q++) {
        if (q < from) { one.at.push(0); one.ix.push([]); continue } const g = k[q].geo, p = g.attributes.position, n = g.attributes.normal; one.at.push(a); one.ix.push(g.index!.array)
        for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, (a + i) * 3); V.fromBufferAttribute(n, i).applyMatrix3(N3).normalize().toArray(Q, (a + i) * 3) } C.set(g.attributes.color.array as Float32Array, a * 3); a += p.count
      }
      this.all.push(one)
    }
    const parts = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(Q, 3), color: new THREE.BufferAttribute(C, 3) }
    const sheet = (n: number): Sheet => { const g = new THREE.BufferGeometry(), ix = new THREE.BufferAttribute(new Uint32Array(n), 1), m = new THREE.Mesh(g, mat); for (const k in parts) g.setAttribute(k, parts[k as 'position']); g.setIndex(ix); g.setDrawRange(0, 0); m.name = 'rocks'; m.frustumCulled = m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; this.root.add(m); return { m, ix } }
    this.eye = sheet(most); if (!from) { this.eye.m.castShadow = false; this.eye.m.layers.set(NEAR); this.sun = sheet(most); this.sun.m.layers.set(STAND); this.sun.m.layers.enable(CLOSE); this.sun.m.layers.enable(WIDE); this.sun.m.userData.keep = true } // a plainer shape throws the shadow
  }
  private fill(s: Sheet, less: number) { const I = s.ix.array as Uint32Array; let n = 0; for (const o of this.all) { if (o.lod < 0) continue; const q = Math.min(2, o.lod + less), x = o.ix[q], a = o.at[q]; for (let i = 0; i < x.length; i++) I[n++] = x[i] + a } s.ix.clearUpdateRanges(); s.ix.addUpdateRange(0, n); s.ix.needsUpdate = true; s.m.geometry.setDrawRange(0, n); s.m.visible = n > 0; return n / 3 }
  update(eye: THREE.Vector3, fr: THREE.Frustum) {
    let turned = this.fresh; const from = this.sun ? 0 : 1
    for (const o of this.all) {
      this.sph.center.copy(o.c.center); this.sph.radius = o.c.radius + this.pad; let l = -1; if (fr.intersectsSphere(this.sph)) { const d = Math.max(0, o.c.center.distanceTo(eye) - o.c.radius) / lean.detail, k = (q: number) => (o.lod >= 0 && o.lod <= q ? 1.06 : 1); l = d < this.near * k(0) ? 0 : d < this.near * 1.9 * k(1) ? 1 : 2; if (l < from) l = from }
      if (l !== o.lod) { o.lod = l; turned = true }
    }
    if (!turned) return; this.fresh = false; this.drawn = this.fill(this.eye, 0); if (this.sun) this.fill(this.sun, 1)
  }
  tris() { return this.drawn }
  dispose() { this.eye.m.geometry.dispose(); this.sun?.m.geometry.dispose() }
}

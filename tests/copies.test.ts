import { expect, it } from 'vitest'
import * as THREE from 'three/webgpu'
import { Copies, Spot, stones } from '../src/world/nature/kit'
import { Pile } from '../src/world/nature/pile'
import { gather, hewn } from '../src/world/masonry'
import { lean } from '../src/render/lean'
// The card must always hold exactly the copies that are in sight, though only what changed is sent to it.
it('sends only what changed, and never less', () => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, spots = Array.from({ length: 900 }, (_, i) => new Spot(r() * 120 - 60, 0, r() * 120 - 60, 1, i, 0, 0, r(), 0)), geo = new THREE.BoxGeometry(), mat = new THREE.MeshBasicMaterial(), c = new Copies([12, 30, 70].map((to) => ({ geo, mat, to })), spots, 6, 2, 25)
  const cam = new THREE.PerspectiveCamera(60, 1.7, 0.1, 500), fr = new THREE.Frustum(), M = new THREE.Matrix4(), card = (c as any).meshes.map(() => new Float32Array(9000)); let sent = 0, all = 0
  for (let k = 0; k < 400; k++) {
    cam.position.set(Math.sin(k * 0.05) * 30, 2, Math.cos(k * 0.031) * 30); cam.rotation.y = Math.sin(k * 0.07) * 4; cam.updateMatrixWorld(); fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); c.update(cam.position, fr)
    ;(c as any).meshes.forEach((m: any, i: number) => {
      all += m.n * 10
      if (m.m.visible && k % 3) { for (const q of m.a.updateRanges) { card[i].set(m.a.array.subarray(q.start, q.start + q.count), q.start); sent += q.count } m.a.clearUpdateRanges() } else if (m.m.visible) return // now and then it is not drawn
      const want = new Map<number, number>(); for (const h of (c as any).chunks) if (h.lod === i) for (let j = h.from; j < h.from + (h.far ? h.few : h.n); j++) want.set((c as any).data[j * 10], 1)
      if (m.m.visible) { expect(m.n).toBe(want.size); for (let j = 0; j < m.n; j++) expect(want.has(card[i][j * 10])).toBe(true) }
    })
  }
  expect(sent).toBeLessThan(all); c.dispose()
})
// Stones of every kind share one list of triangles: it must hold each stone in sight once, in the shape its distance asks for, standing where the copies stood.
it('piles stones of all kinds into one draw', () => {
  const ball = (n: number) => { const g = new THREE.SphereGeometry(1, n, n); g.setAttribute('color', g.attributes.normal.clone()); g.computeBoundingSphere(); return g }, sizes = [12, 8, 4]; for (const k of ['a', 'b']) stones[k] = sizes.map((n) => { const geo = ball(n); return { geo, tris: geo.index!.count / 3 } })
  const p = new Pile([{ name: 'a', s: new Spot(0, 0, -5, 1, 1) }, { name: 'b', s: new Spot(3, 1, -18, 2, 2) }, { name: 'a', s: new Spot(0, 0, -60, 1, 3) }, { name: 'b', s: new Spot(0, 0, 60, 1, 0) }], new THREE.MeshBasicMaterial(), 10, 1), cam = new THREE.PerspectiveCamera(60, 1.7, 0.1, 500), fr = new THREE.Frustum(); cam.updateMatrixWorld(); fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); p.update(cam.position, fr)
  const [eye, sun] = p.root.children as THREE.Mesh[], t = (n: number) => stones.a[n].geo.index!.count; expect(eye.geometry.drawRange.count).toBe(t(0) + t(1) + t(2)); expect(sun.geometry.drawRange.count).toBe(t(1) + t(2) + t(2)); expect(eye.castShadow).toBe(false); expect(eye.layers.mask & sun.layers.mask).toBe(0)
  const b = new THREE.Box3(), v = new THREE.Vector3(), P = eye.geometry.attributes.position, I = eye.geometry.index!; for (let i = t(0); i < t(0) + t(1); i++) b.expandByPoint(v.fromBufferAttribute(P, I.getX(i))); b.getCenter(v); expect(v.distanceTo(new THREE.Vector3(3, 1, -18))).toBeLessThan(0.15); p.dispose(); delete stones.a; delete stones.b
})
it('gathers hewn stone for weaker machines only, and leaves what moves alone', () => {
  const make = () => { const root = new THREE.Group(), m = () => { const x = new THREE.MeshBasicMaterial(); x.userData.hewn = true; return x }, a = new THREE.Mesh(hewn({ size: [1, 1, 1] }), m()), b = new THREE.Mesh(hewn({ size: [1, 1, 1] }), m()), c = new THREE.Mesh(hewn({ size: [1, 1, 1] }), m()), g = new THREE.Group(); b.position.x = 9; g.add(c); root.add(a, b, g); return { root, g } }, was = lean.join
  try { lean.join = 1; const q = make(); gather(q.root, [q.g]); expect(q.root.children.length).toBe(3); lean.join = 4; const w = make(); gather(w.root, [w.g]); expect(w.root.children.length).toBe(2); expect(w.g.children.length).toBe(1); const one = w.root.children[1] as THREE.Mesh; one.geometry.computeBoundingBox(); expect(one.geometry.boundingBox!.max.x).toBeGreaterThan(9.3) } finally { lean.join = was }
})

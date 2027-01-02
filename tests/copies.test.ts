import { expect, it } from 'vitest'
import * as THREE from 'three/webgpu'
import { Copies, Spot } from '../src/world/nature/kit'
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

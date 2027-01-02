// The great rock the Crest stands on, as those see it who look back from outside: one broken skin under the lip, drawn in toward a ragged foot. Bodies never meet it; the blocks along the lip and the solids of crest_plan.ts are what they touch.
import * as THREE from 'three/webgpu'
import { fbm2, noise2, sstep } from './nature/chance'
import { wallSheet } from './hollow_parts'
import type { V3 } from '../core/types'
type P2 = { x: number; z: number }
/** How far down the rock reaches at a place. */
export const deep = (x: number, z: number) => 10 + 15 * sstep(0.3, 0.72, fbm2(x * 0.034 + 7, z * 0.034, 2)) + 5 * noise2(x * 0.17, z * 0.17)
/** `line`: the lip, drop on the right hand. `inland`: metres from the lip, more is further in. `hang`: gets edges where things may hang, `ledge` flats where they may stand. */
export function brink(line: readonly P2[], top: (x: number, z: number) => number, inland: (x: number, z: number) => number, o: { step?: number; seed?: number; hang?: (V3 & { yaw: number })[]; ledge?: V3[] } = {}) {
  const brows: (V3 & { yaw: number })[] = [], flats: V3[] = []
  const l = wallSheet(line, top, (x, z) => top(x, z) - deep(x, z), { step: o.step ?? 1.1, rise: 1.2, slab: 7.5, storey: 7.5, part: 84, seed: o.seed ?? 3, brows, ledges: flats })
  /** Under the lip it keeps behind the blocks, then it may bulge, and with depth the whole rock draws in to a point. */
  const shape = (p: V3) => {
    const e = 0.8, q = -inland(p.x, p.z), gx = inland(p.x - e, p.z) - inland(p.x + e, p.z), gz = inland(p.x, p.z - e) - inland(p.x, p.z + e), k = Math.hypot(gx, gz) || 1, x = p.x - (gx / k) * q, z = p.z - (gz / k) * q, y0 = top(x, z), t = y0 - p.y, D = deep(x, z)
    const most = 0.7 + 3.3 * sstep(2.5, 9, t), into = (Math.max(0, t - 3) / D) ** 1.7 * (10 + 7 * noise2(x * 0.09 + 3, z * 0.09)), w = Math.min(q, most) - into; return { x: x + (gx / k) * w, y: Math.min(p.y, y0 - (q < -0.4 ? 0.5 : 0.12)), z: z + (gz / k) * w }
  }
  if (l.length) { const P = l[0].attributes.position as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) { const p = shape({ x: P.getX(i), y: P.getY(i), z: P.getZ(i) }); P.setXYZ(i, p.x, p.y, p.z) } const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setIndex(l.flatMap((q) => Array.from(q.index!.array))); g.computeVertexNormals(); for (const q of l) { q.setAttribute('normal', g.attributes.normal); q.computeBoundingBox(); q.deleteAttribute('relief'); const b = new THREE.Box3(), v = new THREE.Vector3(); for (const k of q.index!.array) b.expandByPoint(v.fromBufferAttribute(P, k)); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()) } }
  for (const b of brows) o.hang?.push({ ...shape(b), yaw: b.yaw }); for (const f of flats) o.ledge?.push(shape(f)); return l
}

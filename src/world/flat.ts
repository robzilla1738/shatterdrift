// The test floor, drawn plainly: stands in for places that are not built yet.
import * as THREE from 'three/webgpu'
import type { MapView, Quality } from '../core/types'
import type { Engine } from '../render/engine'
import { makeSky } from '../render/sky'
import { flatMap } from '../sim/testmap'
export async function flatView(e: Engine, s: THREE.Scene, quality: Quality): Promise<MapView> {
  const sky = await makeSky('crest', e.renderer, { quality }); sky.apply(s); e.setSky(sky)
  const d = flatMap(), g = d.ground.toNonIndexed(), col = new Float32Array(g.getAttribute('position').count * 3), c = new THREE.Color(), root = new THREE.Group(); g.computeVertexNormals()
  for (let t = 0; t < d.surf.length; t++) { c.set(d.surf[t] === 0 ? ((Math.floor(t / 2) + Math.floor(t / 22)) % 2 ? 0x6f8f4c : 0x67854a) : 0x8d877c); for (let k = 0; k < 3; k++) c.toArray(col, (t * 3 + k) * 3) } g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }); m.shadowSide = THREE.DoubleSide; const floor = new THREE.Mesh(g, m); floor.castShadow = floor.receiveShadow = true; root.add(floor)
  const line = new THREE.MeshBasicNodeMaterial({ color: 0xbfffe8 }); for (const r of d.rails) root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r.pts.map((p) => new THREE.Vector3(p.x, p.y, p.z))), 90, 0.07, 6), line))
  for (const k of d.geysers) { const o = new THREE.Mesh(new THREE.RingGeometry(k.r - 0.14, k.r, 48).rotateX(-Math.PI / 2), line); o.position.set(k.p.x, k.p.y + 0.05, k.p.z); root.add(o) }
  return { root, update() {}, dispose() { root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); m.dispose(); line.dispose(); d.ground.dispose(); sky.dispose?.() } }
}

import * as THREE from 'three/webgpu'
import type { Quality } from '../../core/types'
import { stage } from './stage'
import { makeNature, Spot, fbm2, type PlantKind } from './index'
import { stones } from './kit'
/** One family at a time: ?scene=kit&show=fir|rock|flower|green|bone|cliff */
export default async function (canvas: HTMLCanvasElement) {
  const q = new URLSearchParams(location.search), show = q.get('show') ?? 'rock'
  await stage(canvas, (q.get('sky') as 'crest') ?? 'crest', async (s, c) => {
    const n = await makeNature((q.get('q') ?? 'high') as Quality); s.add(n.root); const H = (x: number, z: number) => (show === 'cliff' && Math.hypot(x, z + 16) > 14 ? -12 : (fbm2(x * 0.1, z * 0.1, 2) - 0.5) * 0.5)
    n.terrain({ area: { x: -40, z: -60, w: 80, d: 80 }, height: H, step: 0.6, hole: show === 'cliff' ? (x, z) => Math.abs(Math.hypot(x, z + 16) - 14) < 0.4 : undefined, paint: (x, z, p) => { if (show !== 'cliff' && show !== 'bone') p.grass = 0.25 } }); let look = [0, 3, 12, 0, 1.5, 0]
    if (show === 'rock') { Object.keys(stones).forEach((k, i) => n.rock(k, (i % 10) * 3.4 - 15.3, -Math.floor(i / 10) * 5, k.startsWith('col') ? 0.7 : k.startsWith('crag') || k.startsWith('outcrop') ? 0.7 : 1, 0.4, 0.05)); look = [0, 5.5, 13, 0, 0.6, -4] }
    if (show === 'fir') { n.plant('fir', [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => new Spot([-5, 0, 5][i % 3] + Math.floor(i / 3) * 2, 0, -[4, 34, 52][Math.floor(i / 3)], 1, i, 0, 0, 0.5, (i % 3) / 2))); look = [0, 3, 10, 0, 5, -4] }
    if (show === 'flower' || show === 'green') { const l: PlantKind[] = show === 'green' ? ['fern', 'shrub', 'ivy'] : ['daisy', 'buttercup', 'lupin', 'heather', 'glowflower', 'bell', 'herb', 'seed']; l.forEach((k, i) => n.plant(k, [new Spot((i - (l.length - 1) / 2) * (show === 'green' ? 2 : 0.85), k === 'ivy' ? 1.6 : 0, 0, 1, 0.3, 0, 0, 0.4, 0.5)])); look = [0, 1.25, show === 'green' ? 3.6 : 3.9, 0, 0.45, 0] }
    if (show === 'bone') { n.grass(); n.bone([[-6, -2, -4], [-8, 5, -5], [-7, 12, -6], [-2.5, 18, -7]].map((p) => new THREE.Vector3(...(p as [number, number, number]))), { r0: 3.2, r1: 1.1, block: 5, glyphs: [{ at: 7.5, len: 4, face: { x: 0.5, y: 0.2, z: 1 }, wide: 2.6 }, { at: 13, len: 3, face: { x: 0.5, y: 0.2, z: 1 }, wide: 1.9 }] }); look = [1, 4, 12, -5, 7.5, -4] }
    if (show === 'cliff') { n.grass(); const ring = Array.from({ length: 24 }, (_, i) => ({ x: Math.cos((i / 24) * 6.283) * 13.4, z: -16 + Math.sin((i / -24) * 6.283) * 13.4 })); n.cliff(ring, { loop: true, depth: 12, top: () => 0.05 }); look = [5, 1, 14, 0, -3.5, -8] }
    c.position.set(look[0], look[1], look[2]); c.lookAt(look[3], look[4], look[5]); let t = 0; return (dt: number) => { t += dt; n.update(c, t, dt) }
  })
}

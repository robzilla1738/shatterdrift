import * as THREE from 'three/webgpu'
import type { Quality } from '../../core/types'
import { stage } from './stage'
import { makeNature, brook, fbm2, noise2, pal, sstep, Spot } from './index'
import { air } from '../../render/air'
/** The night picture's stream bank, without people. */
export default async function (canvas: HTMLCanvasElement) {
  const q = new URLSearchParams(location.search)
  await stage(canvas, 'hollow', async (s, c) => {
    const n = await makeNature((q.get('q') ?? 'high') as Quality); s.add(n.root); (window as any).nature = n; pal.glow.value = 1
    const b = brook([{ x: 24, z: 2 }, { x: 12, z: -1 }, { x: 5, z: -3.6 }, { x: -1, z: -6.5 }, { x: -6, z: -10.5 }, { x: -10.5, z: -13 }], { width: 7.5, depth: 0.4, level: (t) => 0.2 - t * 0.35 })
    const H0 = (x: number, z: number) => (fbm2(x * 0.05 + 3, z * 0.05, 3) - 0.5) * 2.4 + (fbm2(x * 0.2, z * 0.2 + 9, 2) - 0.5) * 0.45 + 0.75, gorge = (x: number, z: number) => Math.hypot((x + 15) * 0.75, (z + 26) * 0.62) - 12 - noise2(x * 0.2, z * 0.2) * 3
    const H = (x: number, z: number) => b.carve(x, z, H0(x, z)) - sstep(-0.5, -3, gorge(x, z)) * 14
    n.terrain({ area: { x: -60, z: -80, w: 120, d: 100 }, height: H, step: 0.4, paint: (x, z, p) => { b.paint(x, z, p); p.moss = Math.max(p.moss, sstep(0.5, 0.75, fbm2(x * 0.2 + 40, z * 0.2, 2))); p.grass *= sstep(0.3, 1.6, gorge(x, z)) } })
    n.grass({ height: 0.66 }); n.water({ area: { x: -14, z: -18, w: 42, d: 26 }, level: b.level, where: (x, z) => b.where(x, z) * (gorge(x, z) > 0.2 ? 1 : 0), step: 0.35, flow: (x, z, o) => { const e = b.edge(x, z); o.x = -0.5 * sstep(0.4, -1.5, e.d); o.z = -0.16 * sstep(0.4, -1.5, e.d) }, mirrorY: 0.03 })
    const A = { x: -28, z: -40, w: 62, d: 52 }, patch = (f: number, o: number, a: number, k: number) => (x: number, z: number) => sstep(a, k, fbm2(x * f + o, z * f - o, 2)), dry = (m: (x: number, z: number) => number) => (x: number, z: number) => m(x, z) * sstep(0.6, 1.2, b.edge(x, z).d)
    n.scatter('glowflower', dry(patch(0.25, 3, 0.5, 0.62)), 1.1, A); n.scatter('bell', dry(patch(0.22, 13, 0.52, 0.66)), 1.1, A); n.scatter('daisy', dry(patch(0.22, 23, 0.58, 0.68)), 0.8, A); n.scatter('herb', dry(patch(0.3, 41, 0.45, 0.7)), 1.6, A); n.scatter('seed', dry(patch(0.2, 51, 0.5, 0.7)), 0.7, A)
    n.scatter('fern', dry(patch(0.17, 71, 0.5, 0.62)), 0.3, A, { size: [0.9, 1.5], gap: 0.8 }); n.plant('fern', [[-3.5, 2.6, 1.1], [-3.0, 0.7, 1.0], [-2.3, -1.2, 0.9]].map(([x, z, k], i) => new Spot(x, H(x, z), z, k, i * 2)))
    n.scatter('fir', (x, z) => sstep(4, 9, gorge(x, z)) * sstep(9, 17, Math.abs(x - 2)) * sstep(-7, -14, z), 0.035, { x: -55, z: -75, w: 110, d: 75 }, { size: [0.8, 1.7], gap: 2.8 })
    const near: Spot[][] = [[], [], []]; for (let i = 0; i < 20; i++) { const t = i / 20, x = 20 - t * 30, z0 = 0.5 - t * 11, side = i % 2 ? 1 : -1; for (let k = 0; k < 14; k++) { const z = z0 + side * k * 0.35; if (b.edge(x, z).d > 0.1 - noise2(i, 3) * 0.9) { near[i % 3].push(new Spot(x, H(x, z) - 0.14, z, 0.3 + noise2(i * 3, 1) * 0.6, i * 2.4, 0, 0, noise2(i, 9), 0)); break } } }
    near.forEach((l, i) => { n.rocks(`slab${i}`, l, { wet: 0.95, moss: 0.35 }); n.rocks(`stone${i}`, l.map((p, k) => new Spot(p.x + 0.9 - k * 0.02, H(p.x + 0.9, p.z + 0.5) - 0.06, p.z + 0.5, 0.1 + p.r * 0.22, k)), { wet: 0.9, moss: 0.3 }) })
    n.rock('outcrop1', -5.3, 0.9, 0.95, 0.4, 0.62, { wet: 0.75, moss: 0.66 }); n.rock('boulder2', 4.4, 0.6, 0.62, 2, 0.35, { wet: 0.7 }); n.rock('boulder0', 9, -22, 1.5, 1, 0.3); n.rock('scan1', -14, -7, 1.3, 1)
    const ring = Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * 6.283, x = -15 + Math.cos(a) * 17.6, z = -26 + Math.sin(a) * 21; return { x, z } }); n.cliff(ring, { depth: 9, size: 1.1, wet: 0.7, loop: true, top: (x, z) => H0(x, z) + 0.05, shelves: 0.7 })
    n.crystal(14, -13, 9, 0.4); n.mist((x, z) => sstep(3, -5, gorge(x, z)) + 0.12, 0.03, { x: -45, z: -60, w: 90, d: 55 }, { size: [8, 16], strength: 0.5 }); n.motes('firefly', 90); n.motes('pollen', 120)
    air.starPos.value.set(-1, 9, -44); air.starColor.value.setRGB(3.2, 2.3, 1.2); const star = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(40, 29, 15) })); star.position.copy(air.starPos.value); s.add(star); const pl = new THREE.PointLight(0xffc680, 420, 60, 1.7); pl.position.copy(star.position); s.add(pl)
    c.position.set(0, 2.7, 4.6); c.lookAt(0.3, 0.9, -9); let t = 0; return (dt: number) => { t += dt; n.update(c, t, dt) }
  })
}

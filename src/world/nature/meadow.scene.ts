import * as THREE from 'three/webgpu'
import type { Quality } from '../../core/types'
import { stage, DAY } from './stage'
import { makeNature, fbm2, noise2, sstep, Spot } from './index'
import { air } from '../../render/air'
/** The foreground and middle of the day picture, without people. */
export default async function (canvas: HTMLCanvasElement) {
  const q = new URLSearchParams(location.search)
  await stage(canvas, DAY, async (s, c) => {
    const n = await makeNature((q.get('q') ?? 'high') as Quality); s.add(n.root); air.wind.value = 0.9
    const H = (x: number, z: number) => (fbm2(x * 0.03 + 5, z * 0.03, 4) - 0.5) * 4.2 + (fbm2(x * 0.16, z * 0.16 + 9, 2) - 0.5) * 0.5 - sstep(6, -60, z) * 1.5 + sstep(-20, -90, z) * 6
    n.terrain({ area: { x: -80, z: -130, w: 160, d: 160 }, height: H, paint: (x, z, p) => { const path = Math.abs(x - 1.5 - Math.sin(z * 0.12) * 2.4 - noise2(x * 0.5, z * 0.5)) ; p.dirt = sstep(1.3, 0.1, path) * sstep(0.35, 0.62, fbm2(x * 0.35, z * 0.35, 3)) * 0.9; p.moss = sstep(0.55, 0.8, fbm2(x * 0.2 + 40, z * 0.2, 2)); p.grass = 1 - p.dirt * 0.7 } })
    n.grass()
    n.rock('outcrop0', -7.6, -1.5, 1.5, 0.6); n.rock('outcrop1', 8.2, -2.4, 1.5, 2.2); n.rock('scan0', -4.6, 0.2, 0.9, 1)
    const A = { x: -30, z: -45, w: 60, d: 56 }, patch = (f: number, o: number, a: number, b: number) => (x: number, z: number) => sstep(a, b, fbm2(x * f + o, z * f - o, 2))
    n.scatter('daisy', patch(0.22, 3, 0.52, 0.66), 2.2, A); n.scatter('buttercup', patch(0.2, 11, 0.55, 0.68), 1.6, A); n.scatter('lupin', patch(0.16, 21, 0.6, 0.66), 0.9, A, { size: [0.85, 1.25] }); n.scatter('heather', patch(0.15, 33, 0.6, 0.7), 0.5, A, { size: [0.9, 1.5] }); n.scatter('herb', patch(0.3, 41, 0.45, 0.7), 1.6, A); n.scatter('seed', patch(0.2, 51, 0.5, 0.7), 0.9, A)
    n.scatter('shrub', patch(0.12, 61, 0.56, 0.66), 0.06, A, { size: [0.9, 1.9], gap: 1.6 }); n.scatter('fern', patch(0.2, 71, 0.6, 0.7), 0.25, A)
    n.scatter('fir', (x, z) => sstep(9, 16, Math.abs(x + z * 0.05)) * sstep(-8, -16, z) * sstep(0.35, 0.6, fbm2(x * 0.06, z * 0.06 + 3, 2)), 0.05, { x: -75, z: -125, w: 150, d: 120 }, { size: [0.7, 1.45], gap: 2.6 })
    c.position.set(0, H(0, 7) + 2.3, 7); c.lookAt(0, H(0, -8) + 1.3, -10)
    let t = 0; return (dt: number) => { t += dt; n.update(c, t, dt) }
  })
}

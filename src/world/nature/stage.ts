import * as THREE from 'three/webgpu'
import { Engine } from '../../render/engine'
import { makeSky, type SkyName } from '../../render/sky'
import { air } from '../../render/air'
import type { Quality } from '../../core/types'
/** A stage for looking at nature alone, lit by the game's own engine and sky. `?q=` quality, `?live` runs by itself. */
export async function stage(canvas: HTMLCanvasElement, sky: SkyName, build: (s: THREE.Scene, c: THREE.PerspectiveCamera, e: Engine) => Promise<(dt: number) => void>, az?: number) {
  const a = new URLSearchParams(location.search), e = await Engine.create(canvas, (a.get('q') ?? 'high') as Quality), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 2500); e.auto = false; e.resize(innerWidth, innerHeight)
  const k = await makeSky(sky, e.renderer, { quality: e.quality, az: a.has('az') ? +a.get('az')! : az }); k.apply(s); e.setSky(k)
  const tick = await build(s, c, e), step = (dt: number) => { tick(dt); e.render(s, c, dt) }, w = window as any; Object.assign(w, { scene: s, camera: c, engine: e, air })
  const v = a.get('cam')?.split(',').map(Number); if (v) { c.position.set(v[0], v[1], v[2]); c.lookAt(v[3], v[4], v[5]) }
  addEventListener('resize', () => { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); e.resize(innerWidth, innerHeight) })
  w.step = async (dt: number) => step(dt); if (a.has('live')) { let l = performance.now(); const f = (n: number) => { step(Math.min(0.1, (n - l) / 1000)); l = n; requestAnimationFrame(f) }; requestAnimationFrame(f) }
  w.grab = (W: number, H: number) => e.grab(s, c, W, H); w.backend = e.backend; w.ready = true
}

import * as THREE from 'three/webgpu'
import { Engine } from '../render/engine'
import type { Quality } from '../core/types'
import { hollowView } from './hollow'
import { turfY } from './hollow_land'
import { pal } from './nature/kit'
/** Moonhollow without people. `?cam=x,y,z,tx,ty,tz&q=high&fov=58`, `?live` circles; `?fall` shows the loose cliffs going. */
export default async function (canvas: HTMLCanvasElement) {
  const a = new URLSearchParams(location.search), e = await Engine.create(canvas, (a.get('q') ?? 'high') as Quality), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(+(a.get('fov') ?? 58), innerWidth / innerHeight, 0.1, 2500); e.auto = false; e.resize(innerWidth, innerHeight)
  const v = (a.get('cam') ?? '-11,2.6,15,2,4.6,-38').split(',').map(Number); c.position.set(v[0], v[1], v[2]); c.lookAt(v[3], v[4], v[5]); c.updateMatrixWorld(); e.camera = c; const view = await hollowView(e, s, e.quality); s.add(view.root)
  const w = window as any, m = a.has('fall') ? ({ goals: [], f: [], rules: { acts: { gone: [2, 2, 1, 1, 0, 0] } } } as any) : null; let t = 0; const step = (dt: number) => { t += dt; if (a.has('live')) { c.position.set(Math.sin(t * 0.08) * 20, 3, Math.cos(t * 0.08) * 20); c.lookAt(0, 4, -38) } view.update(t, dt, c.position, m); e.render(s, c, dt) }
  Object.assign(w, { scene: s, /** The eye of someone playing who stands at x, z and looks along yaw (0 = south, +Z). */ stand: (x: number, z: number, yaw: number, pitch = -0.06) => { const k = Math.sin(yaw), q = Math.cos(yaw), y = turfY(x, z); c.position.set(x - k * 4.4 - q * 0.6, y + 2.3, z - q * 4.4 + k * 0.6); c.lookAt(c.position.x + k * 10, c.position.y + pitch * 10, c.position.z + q * 10); c.updateMatrixWorld() }, camera: c, engine: e, /** The land's colours, to be tried out from the console. */ pal, step: async (dt: number) => step(dt), /** Moves the world without drawing it. */ tick: (dt: number) => { t += dt; view.update(t, dt, c.position, m) }, grab: (W: number, H: number) => e.grab(s, c, W, H), backend: e.backend }); if (a.has('live')) { let l = performance.now(); const f = (n: number) => { step(Math.min(0.1, (n - l) / 1000)); l = n; requestAnimationFrame(f) }; requestAnimationFrame(f) } w.ready = true
}

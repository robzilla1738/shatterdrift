import * as THREE from 'three/webgpu'
import { Engine, loadGLB } from './engine'
import { makeSky, type SkyName } from './sky'
import { addInk, celMaterial, makeLook, setLook, type CelKind } from './cel'
import { T } from './tsl'
import { ActionCamera } from './camera'
import { air } from './air'
import type { Quality } from '../core/types'
// ?scene=engine&sky=crest|hollow&view=hero|sky|balls|chase&q=high — the engine, its skies and the drawn look, without the rest of the game.
export default async function (canvas: HTMLCanvasElement) {
  const a = new URLSearchParams(location.search), g = (k: string, d: string) => a.get(k) ?? d, view = g('view', 'hero'), sky = g('sky', 'crest') as SkyName
  const e = await Engine.create(canvas, g('q', 'high') as Quality), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(+g('fov', '45'), innerWidth / innerHeight, 0.1, 2500); e.auto = false; e.resize(innerWidth, innerHeight)
  const k = await makeSky(sky, e.renderer, { quality: e.quality, az: a.has('az') ? +g('az', '0') : undefined }); k.apply(s); e.setSky(k)
  const gm = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), n = T.texture(air.noise, T.positionWorld.xz.mul(0.07)); gm.colorNode = T.mix(T.vec3(0.07, 0.13, 0.025), T.vec3(0.17, 0.21, 0.06), n.b)
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(34, 26, 60, 48), gm); ground.position.y = -30; ground.receiveShadow = ground.castShadow = true; s.add(ground)
  const rock = new THREE.MeshStandardNodeMaterial({ color: 0x8b8578, roughness: 0.9, shadowSide: THREE.DoubleSide }); for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + (i % 5) * 0.5, 0), rock), t = i * 2.4; m.position.set(Math.sin(t) * (7 + i * 0.9), 0.1, Math.cos(t) * (7 + i * 0.9)); m.rotation.set(i, i * 2, 0); m.castShadow = m.receiveShadow = true; s.add(m) }
  const fir = new THREE.MeshStandardNodeMaterial({ color: 0x23401f, roughness: 1 }); for (let i = 0; i < 40; i++) { const t = i * 2.1, r = 18 + (i % 7) * 2.1, h = 5 + (i % 4) * 2; for (let j = 0; j < 4; j++) { const m = new THREE.Mesh(new THREE.ConeGeometry((1.7 - j * 0.35) * h * 0.13, h * 0.4, 9), fir); m.position.set(Math.sin(t) * r, h * (0.25 + j * 0.2), Math.cos(t) * r); m.castShadow = m.receiveShadow = true; s.add(m) } }
  const heroes: THREE.Object3D[] = [], mixers: THREE.AnimationMixer[] = [], { clone } = await import('three/addons/utils/SkeletonUtils.js'), glb = await loadGLB('dev/mannequin.glb')
  const suits: [number, number, number, number][] = [[0x3a4150, 0x8a5a34, 0, 0.78], [0x1f7a58, 0xc89a3c, 1.7, 2.4], [0x2c6f78, 0xb07030, -1.7, 1.5]]
  for (const [main, trim, x, t] of suits) {
    const h = clone(glb.scene) as THREE.Object3D; h.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const j = /joint/i.test((m.material as THREE.Material).name); m.material = celMaterial({ color: j ? trim : main, kind: j ? 'metal' : 'cloth', roughness: 0.35 }) })
    const head = h.getObjectByName('Head'); if (head) { const u = new THREE.Group(); head.add(u); const add = (ge: THREE.BufferGeometry, kind: CelKind, col: number, y: number, z: number, o = {}) => { const m = new THREE.Mesh(ge, celMaterial({ kind, color: col, ...o })); m.position.set(0, y, z); m.castShadow = m.receiveShadow = true; u.add(m); return m }; const hair = add(new THREE.SphereGeometry(0.135, 32, 20, 0, 7, 0, 1.75), 'hair', x ? 0x3b2018 : 0x20222c, 0.14, -0.015); hair.rotation.x = -0.35 }
    addInk(h); h.position.x = x; h.rotation.y = x * -0.15; s.add(h); heroes.push(h); const mx = new THREE.AnimationMixer(h); mx.clipAction(glb.animations.find((q) => q.name === (x ? 'Idle_FoldArms_Loop' : 'Sword_Regular_A'))!).play(); mx.setTime(t); mixers.push(mx)
    setLook(h, makeLook({ team: new THREE.Color(x > 0 ? 0xff5a4a : 0x4aa8ff), teamAmt: +g('team', '0.4'), flash: +g('flash', '0'), dissolve: +g('dissolve', '0') }))
  }
  const balls = new THREE.Group(), kinds: CelKind[] = ['skin', 'cloth', 'leather', 'metal', 'hair', 'crystal', 'stone']; kinds.forEach((kind, i) => { const col = [0xd9946a, 0x2f5f4a, 0x6b4126, i, 0x3a2016, 0x6fd8f0, 0x8d8a80][i], q = new THREE.Mesh(new THREE.SphereGeometry(0.42, 48, 32), celMaterial({ kind, color: kind === 'metal' ? 0xb9c0c8 : col, roughness: 0.35 })), b = new THREE.Mesh(new THREE.TorusKnotGeometry(0.24, 0.09, 160, 20), celMaterial({ kind, color: kind === 'metal' ? 0xc98f3c : col, roughness: 0.3 })); q.position.set((i - 3) * 1.05, 1.7, 0); b.position.set((i - 3) * 1.05, 0.65, 0); q.castShadow = b.castShadow = q.receiveShadow = b.receiveShadow = true; balls.add(q, b) }); addInk(balls); balls.position.set(0, 0, 3.2)
  if (view === 'balls') { s.add(balls); heroes.forEach((h) => (h.visible = false)) }
  const magic = new THREE.PointLight(0x58ff9a, +g('magic', '0'), 9, 1.6); magic.position.set(0.9, 1.3, 0.8); s.add(magic); if (magic.intensity) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicNodeMaterial()); (o.material as any).colorNode = T.vec3(1.2, 8, 3); o.position.copy(magic.position); s.add(o) }
  if (g('star', '')) { air.starPos.value.set(-6, 9, -24); air.starColor.value.setRGB(3, 2.2, 1.2); const o = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), new THREE.MeshBasicNodeMaterial()); (o.material as any).colorNode = T.vec3(40, 30, 16); o.position.copy(air.starPos.value); s.add(o) }
  const chase = view === 'chase' ? new ActionCamera(c) : null, sub = { p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, h: 1.8 }, yaw = +g('yaw', '0'), pitch = +g('pitch', '-0.08')
  const V = { hero: [0.6, 1.5, 4.4, 0, 1.05, 0], balls: [0, 1.5, 8.2, 0, 1.15, 3], sky: [0, 2.2, 0, Math.sin(yaw) * 5, 2.2 + Math.tan(pitch) * 5, Math.cos(yaw) * 5], wide: [6, 5, 17, 0, 1.5, 0], back: [-0.9, 1.9, -3.4, -0.6, 1.25, 3], edge: [0, 7, 27, -14, -3, 60], close: [0.9, 1.5, 2.3, 0, 1.15, 0], moon: [0, 1.6, 6, -6, 7, -14] } as Record<string, number[]>, p = V[view] ?? V.hero; c.position.set(p[0], p[1], p[2]); c.lookAt(p[3], p[4], p[5])
  e.lens.blur = +g('blur', '0'); e.lens.focus = +g('focus', '4.5'); const w = window as any; w.engine = e; w.air = air; w.sky = k
  let tt = 0; const step = (dt: number) => { tt += dt; for (const m of mixers) m.update(dt * 0.25); if (chase) chase.update(dt, sub, yaw, pitch, (o, d, m) => (d.y < 0 ? Math.min(m, Math.max(0, (0.05 - o.y) / d.y)) : m)); e.render(s, c, dt) }
  addEventListener('resize', () => { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); e.resize(innerWidth, innerHeight) })
  w.step = async (dt: number) => step(dt); w.impact = (x: number) => { e.hit(x) }; w.lens = e.lens; w.warm = () => e.warm(s, c); w.quality = (q: Quality) => e.setQuality(q); if (!navigator.webdriver) { let l = performance.now(); const f = (n: number) => { step(Math.min(0.1, (n - l) / 1000)); l = n; requestAnimationFrame(f) }; requestAnimationFrame(f) }
  w.grab = (W: number, H: number) => e.grab(s, c, W, H); w.backend = e.backend; w.ready = true
}

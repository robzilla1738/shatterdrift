import * as THREE from 'three/webgpu'
import type { Quality } from '../core/types'
import { Engine, loadGLB } from './engine'
import { makeSky, type SkyName } from './sky'
import { addInk, celMaterial, makeLook, setLook } from './cel'
import { air } from './air'
import { T } from './tsl'
import { makeNature, fbm2, noise2, sstep } from '../world/nature/index'
// ?scene=vista&sky=crest|hollow — the nature kit under the engine's sky, light and lens, with drawn stand-ins: where the two halves of the look are judged together.
export default async function (canvas: HTMLCanvasElement) {
  const q = new URLSearchParams(location.search), e = await Engine.create(canvas, (q.get('q') ?? 'high') as Quality), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 3000); e.auto = false; e.resize(innerWidth, innerHeight)
  const name = (q.get('sky') ?? 'crest') as SkyName, k = await makeSky(name, e.renderer, { quality: e.quality, az: q.has('az') ? +q.get('az')! : undefined }); k.apply(s); e.setSky(k)
  const n = await makeNature((q.get('q') ?? 'high') as Quality); s.add(n.root); 
  const H = (x: number, z: number) => (fbm2(x * 0.03 + 5, z * 0.03, 4) - 0.5) * 4.2 + (fbm2(x * 0.16, z * 0.16 + 9, 2) - 0.5) * 0.5 - sstep(6, -60, z) * 1.5 + sstep(-20, -90, z) * 6
  n.terrain({ area: { x: -80, z: -130, w: 160, d: 160 }, height: H, paint: (x, z, p) => { const path = Math.abs(x - 1.5 - Math.sin(z * 0.12) * 2.4 - noise2(x * 0.5, z * 0.5)) ; p.dirt = sstep(1.3, 0.1, path) * sstep(0.35, 0.62, fbm2(x * 0.35, z * 0.35, 3)) * 0.9; p.moss = sstep(0.55, 0.8, fbm2(x * 0.2 + 40, z * 0.2, 2)); p.grass = 1 - p.dirt * 0.7 } })
  n.grass()
  n.rock('outcrop0', -7.6, -1.5, 1.5, 0.6); n.rock('outcrop1', 8.2, -2.4, 1.5, 2.2); n.rock('scan0', -4.6, 0.2, 0.9, 1)
  const A = { x: -30, z: -45, w: 60, d: 56 }, patch = (f: number, o: number, a: number, b: number) => (x: number, z: number) => sstep(a, b, fbm2(x * f + o, z * f - o, 2))
  n.scatter('daisy', patch(0.22, 3, 0.52, 0.66), 2.2, A); n.scatter('buttercup', patch(0.2, 11, 0.55, 0.68), 1.6, A); n.scatter('lupin', patch(0.16, 21, 0.6, 0.66), 0.9, A, { size: [0.85, 1.25] }); n.scatter('heather', patch(0.15, 33, 0.6, 0.7), 0.5, A, { size: [0.9, 1.5] }); n.scatter('herb', patch(0.3, 41, 0.45, 0.7), 1.6, A); n.scatter('seed', patch(0.2, 51, 0.5, 0.7), 0.9, A)
  n.scatter('shrub', patch(0.12, 61, 0.56, 0.66), 0.06, A, { size: [0.9, 1.9], gap: 1.6 }); n.scatter('fern', patch(0.2, 71, 0.6, 0.7), 0.25, A)
  n.scatter('fir', (x, z) => sstep(9, 16, Math.abs(x + z * 0.05)) * sstep(-8, -16, z) * sstep(0.35, 0.6, fbm2(x * 0.06, z * 0.06 + 3, 2)), 0.05, { x: -75, z: -125, w: 150, d: 120 }, { size: [0.7, 1.45], gap: 2.6 })
  const { clone } = await import('three/addons/utils/SkeletonUtils.js'), glb = await loadGLB('dev/mannequin.glb'), ms: THREE.AnimationMixer[] = []
  for (const [x, z, ry, col, trim, clip, t] of [[-0.75, 3.1, Math.PI * 0.94, 0x3a4150, 0x8a5a34, 'Idle_Shield_Loop', 0.5], [-1.9, -6, 1.5, 0x2c6f9a, 0xa8b4c0, 'Sword_Regular_A', 0.7], [1.3, -6.4, -1.5, 0x9a3a22, 0xc89a3c, 'NinjaJump_Idle_Loop', 0.4]] as [number, number, number, number, number, string, number][]) {
    const h = clone(glb.scene) as THREE.Object3D; h.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const j = /joint/i.test((m.material as THREE.Material).name); m.material = celMaterial({ color: j ? trim : col, kind: j ? 'metal' : 'cloth', roughness: 0.35 }) })
    addInk(h); setLook(h, makeLook()); h.position.set(x, H(x, z), z); h.rotation.y = ry; s.add(h); const m = new THREE.AnimationMixer(h); m.clipAction(glb.animations.find((a) => a.name === clip)!).play(); m.setTime(t); ms.push(m)
  }
  if (name === 'hollow' || q.get('star')) { air.starPos.value.set(0, 9, -42); air.starColor.value.setRGB(2.6, 1.9, 1.0); const o = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), new THREE.MeshBasicNodeMaterial()); (o.material as any).colorNode = T.vec3(40, 30, 16); o.position.copy(air.starPos.value); s.add(o); const l = new THREE.PointLight(0xffd59a, 260, 60, 1.7); l.position.copy(air.starPos.value); s.add(l) }
  c.position.set(0, H(0, 7) + 2.3, 7); c.lookAt(0, H(0, -8) + 1.5, -10); c.updateMatrixWorld()
  const w = window as any; let t = 0; w.engine = e; w.air = air; w.cam = c; w.step = async (dt: number) => { t += dt; for (const m of ms) m.update(dt * 0.3); n.update(c, t, dt); e.render(s, c, dt) }
  if (!navigator.webdriver) { let l = performance.now(); const f = (x: number) => { w.step(Math.min(0.1, (x - l) / 1000)); l = x; requestAnimationFrame(f) }; requestAnimationFrame(f) }
  addEventListener('resize', () => { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); e.resize(innerWidth, innerHeight) }); w.grab = (W: number, Hh: number) => e.grab(s, c, W, Hh); w.backend = e.backend; w.ready = true
}

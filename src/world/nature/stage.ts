import * as THREE from 'three/webgpu'
import { grab } from '../../render/grab'
import { air, fogNode, tickAir } from '../../render/air'
import { T, type N } from '../../render/tsl'
const { Fn, mix, normalize, positionWorld, cameraPosition, smoothstep, texture, vec3, vec2, float } = T
export type Mood = { sun: [number, number, number]; sunColor: number; sunPower: number; sky: number; skyPower: number; ground: number; fog: number; fogSun: number; haze: number; top: number; low: number; cloud: number; exposure: number; clouds: number }
export const DAY: Mood = { sun: [-0.62, 0.55, -0.42], sunColor: 0xffe2b0, sunPower: 5.2, sky: 0xa9c8ff, skyPower: 2.3, ground: 0x6b6a48, fog: 0x9fb9d2, fogSun: 0xffe3b8, haze: 0.0042, top: 0x3f78bd, low: 0xb7cfe2, cloud: 0xfff1de, exposure: 0.82, clouds: 1 }
export const NIGHT: Mood = { sun: [-0.38, 0.62, -0.68], sunColor: 0x9dbcff, sunPower: 2.3, sky: 0x5f86c8, skyPower: 0.75, ground: 0x1c2a2a, fog: 0x22324a, fogSun: 0x4a6690, haze: 0.007, top: 0x0c1830, low: 0x33496a, cloud: 0x5b6f90, exposure: 1.0, clouds: 0.8 }
/** A plain stage for looking at nature alone: one light, a painted sky, the shared air. The game uses src/render instead. */
export async function stage(canvas: HTMLCanvasElement, mood: Mood, build: (s: THREE.Scene, c: THREE.PerspectiveCamera, r: THREE.WebGPURenderer) => Promise<(dt: number) => void>) {
  const r = new THREE.WebGPURenderer({ canvas, antialias: true }); await r.init(); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = mood.exposure
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 2500), d = new THREE.Vector3(...mood.sun).normalize(), sun = new THREE.DirectionalLight(mood.sunColor, mood.sunPower), hemi = new THREE.HemisphereLight(mood.sky, mood.ground, mood.skyPower)
  air.sunDir.value.copy(d); air.sunColor.value.set(mood.sunColor).multiplyScalar(mood.sunPower); air.skyColor.value.set(mood.sky); air.groundColor.value.set(mood.ground); air.fogColor.value.set(mood.fog); air.fogSun.value.set(mood.fogSun); air.haze.value = mood.haze
  sun.castShadow = true; const sh = sun.shadow; sh.mapSize.set(2048, 2048); sh.camera.left = sh.camera.bottom = -34; sh.camera.right = sh.camera.top = 34; sh.camera.near = 1; sh.camera.far = 200; sh.bias = -0.0006; sh.normalBias = 0.04; sh.radius = 2; s.add(sun, sun.target, hemi); s.fogNode = fogNode
  const col = (h: number) => { const k = new THREE.Color(h); return vec3(k.r, k.g, k.b) as N }
  s.backgroundNode = Fn(() => {
    const v = normalize(T.positionWorldDirection ?? positionWorld.sub(cameraPosition)).toVar(), sd = vec3(d.x, d.y, d.z), y = v.y.max(0), k = v.dot(sd).max(0)
    let sky = mix(col(mood.low), col(mood.top), smoothstep(0, 0.55, y)).add(col(mood.sunColor).mul(k.pow(6).mul(0.22).add(k.pow(220).mul(3)))) as N
    const uv = v.xz.div(y.add(0.16)).mul(0.11), a = texture(air.noise, uv.add(0.1)).level(0) as N, b = texture(air.noise, uv.mul(2.7)).level(0) as N, n = a.r.mul(0.62).add(b.g.mul(0.26)).add(b.a.mul(0.12)), m = smoothstep(0.40, 0.6, n).mul(smoothstep(0.0, 0.12, y)).mul(mood.clouds), a2 = texture(air.noise, uv.add(0.1).add(vec2(d.x, d.z).mul(0.018))).level(0) as N, lit = smoothstep(-0.12, 0.16, n.sub(a2.r.mul(0.62).add(b.g.mul(0.26)).add(b.a.mul(0.12))))
    sky = mix(sky, mix(col(mood.fog).mul(0.72), col(mood.cloud), lit.mul(0.8).add(0.2)), m.mul(0.92)); return mix(col(mood.fog), sky, smoothstep(-0.02, 0.09, v.y))
  })() as N
  const tick = await build(s, c, r); let on = false
  const aim = () => { sun.target.position.set(c.position.x, 0, c.position.z).addScaledVector(c.getWorldDirection(new THREE.Vector3()).setY(0).normalize(), 22); sun.position.copy(sun.target.position).addScaledVector(d, 90) }
  const w = window as any, draw = () => r.render(s, c); w.scene = s; w.camera = c; w.renderer = r
  w.step = async (dt: number) => { tickAir(dt); c.updateMatrixWorld(); aim(); tick(dt); if (!on) { on = true; await r.compileAsync(s, c) } }
  w.grab = (W: number, H: number) => { const t = performance.now(), p = grab(r, draw, W, H); void p.then(() => console.warn(`grab ${Math.round(performance.now() - t)} ms, ${r.info.render.drawCalls} draws, ${r.info.render.triangles} tris`)); return p }; w.backend = (r.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2'
  if (new URLSearchParams(location.search).has('live')) { let t = performance.now(); const go = (n: number) => { void w.step(Math.min(0.05, (n - t) / 1000)).then(draw); t = n; requestAnimationFrame(go) }; requestAnimationFrame(go) }
  w.ready = true
}

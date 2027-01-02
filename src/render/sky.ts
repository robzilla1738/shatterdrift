import * as THREE from 'three/webgpu'
import { T, type N } from './tsl'
import { air, fogNode } from './air'
import { Sun } from './sun'
import { loadTex } from './load'
import type { Quality } from '../core/types'
const { Fn, abs, atan, cameraPosition, dFdx, dFdy, exp, float, floor, fract, hash, length, max, mix, normalize, normalWorld, positionLocal, positionWorld, sin, smoothstep, texture, uniform, vec2, vec3, vec4 } = T

/** How a place is developed, in the engine's last pass. */
export type Grade = { exposure: number; contrast: number; saturation: number; shadows: [number, number, number]; lights: [number, number, number]; vignette: number; bloom: number; bloomAt: number; shafts: number; ao: number }
export type SkyName = 'crest' | 'hollow'
type Preset = { el: number; sun: number; power: number; sky: number; ground: number; shade: number; fog: number; fogSun: number; haze: number; hazeY: number; hazeH: number; hazeMax: number; mistC: number; mist: number; mistY: number; mistH: number; cloudShade: number; env: number; wind: number; grade: Grade }
export const PRESETS: Record<SkyName, Preset> = {
  crest: { el: 38.3, sun: 0xffe7bd, power: 4.3, sky: 0x93b4e6, ground: 0x66703f, shade: 0x8f9bd0, fog: 0x9dbbd6, fogSun: 0xffe3b4, haze: 0.0016, hazeY: 0, hazeH: 60, hazeMax: 0.9, mistC: 0xe4e8ee, mist: 0.03, mistY: -16, mistH: 7, cloudShade: 0.32, env: 0.62, wind: 1.1,
    grade: { exposure: 1.0, contrast: 1.12, saturation: 1.12, shadows: [0.94, 1.0, 1.08], lights: [1.045, 1.005, 0.94], vignette: 0.26, bloom: 0.5, bloomAt: 1.05, shafts: 0.5, ao: 1 } },
  hollow: { el: 30.2, sun: 0xa8c6ff, power: 1.5, sky: 0x24406e, ground: 0x14261f, shade: 0x7088d8, fog: 0x1b3050, fogSun: 0x5878a8, haze: 0.0075, hazeY: -2, hazeH: 26, hazeMax: 0.93, mistC: 0x3c5a86, mist: 0.03, mistY: -3, mistH: 2.6, cloudShade: 0.25, env: 1.0, wind: 0.6,
    grade: { exposure: 1.25, contrast: 1.1, saturation: 1.1, shadows: [0.9, 1.0, 1.14], lights: [1.03, 1.0, 0.97], vignette: 0.36, bloom: 0.75, bloomAt: 0.9, shafts: 0.55, ao: 1 } },
}
const decode = (v: N) => { const q = v.mul(v).min(0.985); return q.div(float(1).sub(q)) }

/** The moon's face at (x, y) in moon radii: rgb light, a cover. A crescent whose dark side has been bitten away. */
const moonFace = Fn(([q]: N) => {
  const r = length(q).toVar(), px = length(vec2(dFdx(q.x), dFdy(q.y))).max(0.002).toVar(), z = float(1).sub(r.mul(r)).max(0).sqrt(), n = vec3(q, z)
  const a = (texture(air.noise, q.mul(0.23).add(0.31)).level(0) as N).toVar(), b = (texture(air.noise, q.mul(0.61).add(0.7)).level(0) as N).toVar()
  const lit = n.dot(vec3(-0.86, -0.22, -0.18).normalize()).add(a.b.sub(0.5).mul(0.3)).toVar()
  const jag = a.g.sub(0.5).mul(0.5).add(a.a.sub(0.5).mul(0.42)).add(b.a.sub(0.5).mul(0.2)), bite = smoothstep(px.mul(-1), px, q.x.mul(0.92).add(q.y.mul(0.2)).add(jag).sub(0.13)).oneMinus()
  const maria = smoothstep(0.42, 0.68, a.r.mul(0.6).add(a.g.mul(0.4))).mul(0.35), pit = smoothstep(0.5, 0.8, b.b).mul(0.25), day = smoothstep(-0.02, 0.5, lit).pow(0.6)
  const rim = smoothstep(0.22, 0.0, q.x.mul(0.92).add(q.y.mul(0.2)).add(jag).sub(0.13).negate()).mul(0.5)
  const c = vec3(0.86, 0.93, 1).mul(day.mul(maria.add(pit).oneMinus()).mul(2.3).add(0.035).add(rim.mul(day.add(0.12))))
  return vec4(c, smoothstep(float(1).add(px), float(1).sub(px), r).mul(bite))
})
const stars = Fn(([d, scale, keep]: N) => {
  const q = d.mul(scale).toVar(), c = floor(q).toVar(), s = c.x.mul(127.1).add(c.y.mul(311.7)).add(c.z.mul(74.7)).toVar(), h = vec3(hash(s), hash(s.add(17.3)), hash(s.add(31.7))).toVar(), o = h.mul(0.5).add(0.25).sub(fract(q))
  const pr = length(o.sub(d.mul(o.dot(d)))).toVar(), px = length(dFdx(d)).add(length(dFdy(d))).mul(scale).mul(0.5), k = hash(s.add(5.1)).toVar(), size = max(px.mul(0.8), 0.016)
  const tw = sin(air.time.mul(k.mul(3).add(1)).add(k.mul(90))).mul(0.25).add(0.75)
  return mix(vec3(0.65, 0.8, 1), vec3(1, 0.86, 0.7), h.x).mul(smoothstep(size, 0, pr)).mul(smoothstep(keep, 1, k).pow(2).mul(2.6).add(0.12)).mul(k.greaterThan(keep)).mul(tw).mul(min1(float(0.02).div(px)))
})
const min1 = (x: N) => x.min(1)

export type Sky = {
  name: SkyName; root: THREE.Group; sun: Sun; grade: Grade; /** Unit vector to the sun or moon. */ dir: THREE.Vector3
  /** Puts sky, fog, sun and the light of the sky itself into a scene. */ apply(scene: THREE.Scene): void
  /** Each frame, after the camera has moved. */ update(camera: THREE.Camera, dt: number): void
  dispose(): void
}
/** `az`: compass direction of the sun in radians (0 = +Z, toward +X). The pictures turn with it. */
export async function makeSky(name: SkyName, renderer: THREE.WebGPURenderer, o: { quality?: Quality; az?: number; env?: boolean } = {}): Promise<Sky> {
  const p = PRESETS[name], az = o.az ?? (name === 'crest' ? 2.2 : -2.75), el = (p.el * Math.PI) / 180, dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), root = new THREE.Group(); root.name = 'sky'
  const A = air; A.fogColor.value.set(p.fog); A.fogSun.value.set(p.fogSun); A.skyColor.value.set(p.sky); A.groundColor.value.set(p.ground); A.shade.value.set(p.shade); A.haze.value = p.haze; A.hazeY.value = p.hazeY; A.hazeH.value = p.hazeH; A.hazeMax.value = p.hazeMax
  A.mistColor.value.set(p.mistC); A.mist.value = p.mist; A.mistY.value = p.mistY; A.mistH.value = p.mistH; A.cloudShade.value = p.cloudShade; A.wind.value = p.wind
  const sun = new Sun(dir, o.quality ?? 'high'); sun.set(p.sun, p.power); root.add(sun.light, sun.light.target)
  const pic = await loadTex(`sky/${name}.webp`, { aniso: 1 }); pic.wrapS = THREE.RepeatWrapping; pic.generateMipmaps = false; pic.minFilter = THREE.LinearFilter; pic.needsUpdate = true
  const turn = uniform(az / (Math.PI * 2)), forEnv = uniform(0), night = name === 'hollow'
  // two copies of the clouds slide and fade into each other, so they drift for ever without leaving their place under the sun
  const clouds = (d: N) => {
    const u = atan(d.x, d.z).div(Math.PI * 2).add(0.5).sub(turn), v = d.y.clamp(-1, 1).asin().div(Math.PI), uv0 = vec2(u, night ? v.mul(2).max(0.002) : v.add(0.5)).toVar(), m = night ? float(1) : (texture(pic, uv0).level(0) as N).a
    const t = air.time.div(70), a = fract(t), b = fract(t.add(0.5)), k = abs(a.mul(2).sub(1)), amp = float(night ? 0.016 : 0.006).mul(m).mul(smoothstep(1, 0.6, d.y.abs()))
    return mix(texture(pic, uv0.add(vec2(a.sub(0.5).mul(amp), 0))).level(0), texture(pic, uv0.add(vec2(b.sub(0.5).mul(amp), 0))).level(0), k) as N
  }
  const mx = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(), my = new THREE.Vector3().crossVectors(dir, mx), MR = 0.062
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false }); mat.name = 'sky'
  mat.colorNode = Fn(() => {
    const d = normalize(positionLocal).toVar(), c = vec3(0).toVar(), L = uniform(dir), sd = d.dot(L).toVar()
    if (!night) {
      const s = clouds(d).toVar(); c.assign(decode(s.rgb))
      c.addAssign(vec3(1, 0.86, 0.62).mul(smoothstep(0.99988, 0.99993, sd).mul(26).add(smoothstep(0.985, 1, sd).pow(4).mul(1.6))).mul(smoothstep(0.1, 0.95, s.a).mul(0.9).oneMinus()).mul(forEnv.oneMinus()))
    } else {
      const h = d.y.max(0), g = exp(h.mul(-5)), s = clouds(d).toVar(), q = vec2(d.dot(uniform(mx)), d.dot(uniform(my))).div(MR).negate().mul(vec2(-1, -1)).toVar()
      c.assign(mix(mix(vec3(0.0055, 0.0125, 0.034), vec3(0.018, 0.042, 0.092), exp(h.mul(-2))), vec3(0.05, 0.095, 0.165), g.mul(0.9)))
      c.addAssign(vec3(0.16, 0.24, 0.4).mul(sd.max(0).pow(10).mul(0.18).add(sd.max(0).pow(90).mul(0.5)))) // its halo
      const st = stars(d, float(46), float(0.72)).add(stars(d, float(95), float(0.8)).mul(0.55)), m = moonFace(q.clamp(-2, 2)).mul(smoothstep(0, 0.1, sd)).toVar(), disc = smoothstep(1.04, 1, length(q)).mul(smoothstep(0, 0.1, sd))
      c.addAssign(st.mul(smoothstep(0.02, 0.3, d.y)).mul(disc.oneMinus()).mul(forEnv.oneMinus())); c.assign(mix(c, m.rgb.add(c.mul(0.5)), m.a))
      c.assign(c.mul(s.a.oneMinus()).add(decode(s.rgb).mul(0.9)))
    }
    const low = smoothstep(0.02, -0.25, d.y).mul(forEnv); return vec4(mix(c, vec3(air.groundColor).mul(night ? 0.5 : 0.55), low), 1)
  })()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); dome.scale.setScalar(1800); dome.frustumCulled = false; dome.renderOrder = -1000; root.add(dome)
  const bits = night ? moonBits(dir, mx, my, MR) : null; if (bits) root.add(bits.mesh)
  const sea = night ? null : cloudSea(); if (sea) root.add(sea)
  let env: THREE.Texture | null = null, pm: THREE.PMREMGenerator | null = null
  if (o.env !== false) { const s = new THREE.Scene(), e = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mat); e.scale.setScalar(10); s.add(e); forEnv.value = 1; pm = new THREE.PMREMGenerator(renderer as any); env = (pm as any).fromScene(s, 0.01, 0.1, 50).texture; forEnv.value = 0; e.geometry.dispose() }
  const look = new THREE.Vector3(), eye = new THREE.Vector3()
  return {
    name, root, sun, grade: { ...p.grade }, dir,
    apply(scene) { scene.add(root); (scene as any).fogNode = fogNode; scene.background = null; if (env) { scene.environment = env; scene.environmentIntensity = p.env } },
    update(cam) { eye.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(look); dome.position.copy(eye); dome.updateMatrixWorld(); if (bits) { bits.mesh.position.copy(eye); bits.mesh.updateMatrixWorld() } sun.follow(eye, look) },
    dispose() { root.removeFromParent(); mat.dispose(); dome.geometry.dispose(); pm?.dispose(); sun.dispose() },
  }
}

/** Pieces of the moon, drifting off its broken side; real stones, turning. */
function moonBits(dir: THREE.Vector3, mx: THREE.Vector3, my: THREE.Vector3, R: number) {
  const g = new THREE.IcosahedronGeometry(1, 1), pos = g.getAttribute('position') as THREE.BufferAttribute; let s = 77; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const push = new Map<string, number>(); for (let i = 0; i < pos.count; i++) { const k = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((x) => x.toFixed(2)).join(); if (!push.has(k)) push.set(k, 0.62 + rnd() * 0.6); const f = push.get(k)!; pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * f * 1.25, pos.getZ(i) * f * 0.8) } g.computeVertexNormals()
  const n = 46, D = 1700, m = new THREE.MeshBasicNodeMaterial({ fog: false, depthWrite: false }), mesh = new THREE.InstancedMesh(g, m, n), at = new Float32Array(n * 4), M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3()
  for (let i = 0; i < n; i++) { const t = Math.pow(rnd(), 1.5), x = 0.02 + t * 1.75 + rnd() * 0.1, y = 0.72 - rnd() * 1.1 + t * 0.35 + (rnd() - 0.5) * 0.5, big = (i < 7 ? 0.085 + rnd() * 0.06 : 0.012 + rnd() * 0.03) * (1 - t * 0.35); v.copy(dir).addScaledVector(mx, x * R).addScaledVector(my, y * R).normalize().multiplyScalar(D); M.compose(v, q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), sc.setScalar(big * R * D)); mesh.setMatrixAt(i, M); at.set([rnd() * 6.28, 0.05 + rnd() * 0.12, rnd(), 0], i * 4) }
  g.setAttribute('spin', new THREE.InstancedBufferAttribute(at, 4)); const sp = T.attribute('spin', 'vec4')
  const a = sp.x.add(air.time.mul(sp.y)), rot = (p: N) => vec3(p.x.mul(a.cos()).add(p.z.mul(a.sin())), p.y, p.z.mul(a.cos()).sub(p.x.mul(a.sin())))
  // instancing has already placed the vertex: turn it about its own centre by adding the difference
  m.positionNode = positionLocal; const nn = rot(T.normalLocal), lit = nn.dot(uniform(new THREE.Vector3().addScaledVector(mx, -0.8).addScaledVector(my, -0.2).addScaledVector(dir, -0.45).normalize())); m.colorNode = vec3(0.86, 0.93, 1).mul(smoothstep(-0.15, 0.75, lit.toVarying()).mul(1.5).add(0.05))
  mesh.frustumCulled = false; mesh.renderOrder = -999; return { mesh }
}

/** The top of the cloud just below the cliffs: real billows that roll, melting into the painted sea further out. */
function cloudSea() {
  const g = new THREE.BufferGeometry(), R = 64, A = 128, p: number[] = [], ix: number[] = []
  for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) { const r = 30 + 1100 * Math.pow(i / R, 1.9), a = (j / A) * Math.PI * 2; p.push(Math.sin(a) * r, 0, Math.cos(a) * r) }
  for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; ix.push(a, b, a + 1, a + 1, b, b + 1) }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix)
  const w = air.windDir.mul(air.time), hAt = Fn(([q]: N) => { const a = texture(air.noise, q.mul(0.0021).sub(w.mul(0.0006))).level(1) as N, b = texture(air.noise, q.mul(0.0078).sub(w.mul(0.0019))).level(1) as N; return a.r.mul(20).add(b.r.mul(8)).add(b.g.mul(4.5)).add(b.b.mul(1.6)) })
  const m = new THREE.MeshBasicNodeMaterial({ fog: false, transparent: true, depthWrite: false }), y = -58; m.name = 'cloud sea'
  m.positionNode = positionLocal.add(vec3(0, hAt(positionLocal.xz), 0))
  m.colorNode = Fn(() => {
    const q = positionWorld.xz.toVar(), e = 5, h = hAt(q).toVar(), n = vec3(h.sub(hAt(q.add(vec2(e, 0)))), e, h.sub(hAt(q.add(vec2(0, e))))).normalize().toVar(), to = positionWorld.sub(cameraPosition).toVar(), d = to.length(), v = to.div(d)
    const l = n.dot(air.sunDir).mul(0.5).add(0.5), back = v.dot(air.sunDir).max(0).pow(4).mul(0.3), c = mix(vec3(0.5, 0.56, 0.68), vec3(1.12, 1.06, 0.97), smoothstep(0.5, 1, l).add(back).min(1)).mul(mix(0.84, 1.04, smoothstep(12, 30, h)))
    const r = length(q), a = smoothstep(1050, 330, r).mul(smoothstep(0.0, 0.16, v.y.negate())); return vec4(mix(c, vec3(0.86, 0.87, 0.89), smoothstep(200, 900, d).mul(0.5)), a)
  })()
  const s = new THREE.Mesh(g, m); s.position.y = y; s.frustumCulled = false; s.renderOrder = -500; return s
}
void normalWorld

import * as THREE from 'three/webgpu'
import { T, type N } from './tsl'
import { air, fogNode } from './air'
import { Sun } from './sun'
import { loadTex } from './load'
import { AT, Mood, type Feel } from './mood'
import type { Match, Quality } from '../core/types'
const { Fn, abs, atan, dFdx, dFdy, exp, float, floor, fract, hash, length, max, mix, normalize, positionLocal, sin, smoothstep, texture, uniform, vec2, vec3, vec4 } = T

/** How a place is developed, in the engine's last pass. */
export type Grade = { exposure: number; contrast: number; saturation: number; shadows: [number, number, number]; lights: [number, number, number]; vignette: number; bloom: number; bloomAt: number; shafts: number; ao: number }
export type SkyName = 'crest' | 'hollow'
type Preset = { el: number; /** Where the moon is seen, when that is lower than where its light comes from. */ disc?: number; sun: number; power: number; sky: number; ground: number; shade: number; /** More light on figures than on the ground, so they read. */ lift: number; fog: number; fogSun: number; haze: number; hazeY: number; hazeH: number; hazeMax: number; mistC: number; mist: number; mistY: number; mistH: number; cloudShade: number; env: number; wind: number; grade: Grade }
export const PRESETS: Record<SkyName, Preset> = {
  crest: { el: 38.3, sun: 0xffe2b0, power: 4.7, sky: 0xbfc9dc, ground: 0x8a8450, shade: 0xa9abc6, lift: 1.06, fog: 0xa3bcd6, fogSun: 0xffe6bc, haze: 0.0013, hazeY: 0, hazeH: 60, hazeMax: 0.9, mistC: 0xdcdcda, mist: 0.022, mistY: -27, mistH: 6, cloudShade: 0.32, env: 0.72, wind: 1.1,
    grade: { exposure: 1.42, contrast: 1.09, saturation: 1.17, shadows: [0.99, 1.0, 1.03], lights: [1.06, 1.03, 0.965], vignette: 0.17, bloom: 0.5, bloomAt: 1.05, shafts: 0.5, ao: 1 } },
  hollow: { el: 47, disc: 20.5, sun: 0xcfdcf2, power: 6.6, sky: 0x94a3b6, ground: 0x4a5547, shade: 0xb2bac8, lift: 1.75, fog: 0x2f4150, fogSun: 0x6f8598, haze: 0.0078, hazeY: -2, hazeH: 26, hazeMax: 0.93, mistC: 0x4a5f6e, mist: 0.03, mistY: -3, mistH: 2.6, cloudShade: 0.5, env: 3.5, wind: 0.6,
    grade: { exposure: 1.42, contrast: 1.14, saturation: 1.06, shadows: [0.95, 1.0, 1.05], lights: [1.03, 1.0, 0.97], vignette: 0.24, bloom: 0.75, bloomAt: 0.9, shafts: 0.55, ao: 1 } },
}
const decode = (v: N) => { const q = v.mul(v).min(0.985); return q.div(float(1).sub(q)) }

/** The moon's face at (x, y) in moon radii: rgb light, a cover. A crescent whose dark side has been bitten away. */
const moonFace = Fn(([q]: N) => {
  const r = length(q).toVar(), px = length(vec2(dFdx(q.x), dFdy(q.y))).max(0.002).toVar(), z = float(1).sub(r.mul(r)).max(0).sqrt(), n = vec3(q, z)
  const a = (texture(air.noise, q.mul(0.23).add(0.31)).level(0) as N).toVar(), b = (texture(air.noise, q.mul(0.61).add(0.7)).level(0) as N).toVar()
  const lit = n.dot(vec3(-0.9, -0.26, -0.40).normalize()).add(a.b.sub(0.5).mul(0.3)).toVar()
  const jag = a.g.sub(0.5).mul(0.5).add(a.a.sub(0.5).mul(0.42)).add(b.a.sub(0.5).mul(0.2)), bite = smoothstep(px.mul(-1), px, q.x.mul(0.92).add(q.y.mul(0.2)).add(jag).add(0.16)).oneMinus()
  const maria = smoothstep(0.42, 0.68, a.r.mul(0.6).add(a.g.mul(0.4))).mul(0.35), pit = smoothstep(0.5, 0.8, b.b).mul(0.25), day = smoothstep(-0.02, 0.5, lit).pow(0.6)
  const rim = smoothstep(0.22, 0.0, q.x.mul(0.92).add(q.y.mul(0.2)).add(jag).add(0.16).negate()).mul(0.5)
  const c = vec3(0.86, 0.93, 1).mul(day.mul(maria.add(pit).oneMinus()).mul(1.55).add(0.03).add(rim.mul(day.add(0.12))))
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
  /** The hour and the weather of a match, laid over light, air, wind and colour. Call it each frame; without a match the plain hour stays. */ follow(m: Match | null, dt: number): void
  /** `mood.hold = { storm: 1 }` keeps a weather for pictures. */ mood: Mood
  /** Each frame, after the camera has moved. */ update(camera: THREE.Camera, dt: number): void
  dispose(): void
}
/** `az`: compass direction of the sun in radians (0 = +Z, toward +X). The pictures turn with it. */
export async function makeSky(name: SkyName, renderer: THREE.WebGPURenderer, o: { quality?: Quality; az?: number; env?: boolean } = {}): Promise<Sky> {
  const p = PRESETS[name], az = o.az ?? (name === 'crest' ? 2.2 : -2.75), el = (p.el * Math.PI) / 180, dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), root = new THREE.Group(); root.name = 'sky'
  const A = air; A.fogColor.value.set(p.fog); A.fogSun.value.set(p.fogSun); A.skyColor.value.set(p.sky); A.groundColor.value.set(p.ground); A.shade.value.set(p.shade); A.lift.value = p.lift; A.haze.value = p.haze; A.hazeY.value = p.hazeY; A.hazeH.value = p.hazeH; A.hazeMax.value = p.hazeMax
  A.mistColor.value.set(p.mistC); A.mist.value = p.mist; A.mistY.value = p.mistY; A.mistH.value = p.mistH; A.cloudShade.value = p.cloudShade; A.wind.value = p.wind
  const sun = new Sun(dir, o.quality ?? 'high'); sun.set(p.sun, p.power); root.add(sun.light, sun.light.target)
  const [pic, mask] = await Promise.all([loadTex(`sky/${name}.webp`, { aniso: 1 }), loadTex(`sky/${name}_mask.webp`, { aniso: 1 })]); for (const t of [pic, mask]) { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true }
  const turn = uniform(az / (Math.PI * 2)), forEnv = uniform(0), night = name === 'hollow', uOver = uniform(0), uLate = uniform(0), uVeil = uniform(0), uFlash = uniform(0)
  // two copies of the clouds slide and fade into each other, so they drift for ever without leaving their place under the sun
  const clouds = (d: N) => {
    const u = atan(d.x, d.z).div(Math.PI * 2).add(0.5).sub(turn), v = d.y.clamp(-1, 1).asin().div(Math.PI), uv0 = vec2(u, night ? v.mul(2).max(0.002) : v.add(0.5)).toVar(), m = night ? float(1) : (texture(mask, uv0).level(0) as N).r
    const t = air.time.div(70), a = fract(t), b = fract(t.add(0.5)), k = abs(a.mul(2).sub(1)), amp = float(night ? 0.016 : 0.006).mul(m).mul(smoothstep(1, 0.6, d.y.abs()))
    const ua = uv0.add(vec2(a.sub(0.5).mul(amp), 0)), ub = uv0.add(vec2(b.sub(0.5).mul(amp), 0)), cover = night ? mix(texture(mask, ua).level(0).r, texture(mask, ub).level(0).r, k).mul(smoothstep(0.0, 0.07, d.y)) : m
    const e = vec2(0.55 / 4096, night ? 0.55 / 1024 : 0.55 / 2048), soft = (q: N) => { let c: N = vec3(0); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c = c.add(texture(pic, q.add(e.mul(vec2(x, y)))).level(0).rgb); return decode(c.mul(0.25)) } // four looks, so a long lens finds no stairs
    return vec4(mix(soft(ua), soft(ub), k), cover) as N
  }
  const de = ((p.disc ?? p.el) * Math.PI) / 180, face = new THREE.Vector3(Math.sin(az) * Math.cos(de), Math.sin(de), Math.cos(az) * Math.cos(de)), mx = new THREE.Vector3().crossVectors(face, new THREE.Vector3(0, 1, 0)).normalize(), my = new THREE.Vector3().crossVectors(mx, face), MR = 0.064
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false }); mat.name = 'sky'
  mat.colorNode = Fn(() => {
    const d = normalize(positionLocal).toVar(), c = vec3(0).toVar(), /** The softer painting the evening is laid over. */ dusk = vec3(0).toVar(), L = uniform(face), sd = d.dot(L).toVar()
    if (!night) {
      const s = clouds(d).toVar(), deep = mix(0.66, 1, smoothstep(-0.14, 0.015, d.y)), up = smoothstep(-0.02, 0.05, d.y); dusk.assign(mix(s.rgb, s.rgb.max(0).pow(0.74), smoothstep(0.1, 0.9, s.a).mul(up)).mul(deep))
      c.assign(s.rgb.mul(mix(vec3(1), vec3(0.95, 0.97, 1.02), s.a.mul(up.oneMinus()))).mul(deep)) // white tops over blue-grey undersides, as painted; the sea of cloud a little cooler than its sun
      const glow = vec3(1, 0.86, 0.62).mul(smoothstep(0.99988, 0.99993, sd).mul(26).add(smoothstep(0.985, 1, sd).pow(4).mul(1.6))).mul(smoothstep(0.1, 0.95, s.a).mul(0.9).oneMinus()).mul(forEnv.oneMinus()).toVar(); c.mulAssign(mix(vec3(1), vec3(0.78, 0.92, 1.02), smoothstep(0.5, 0.05, s.a).mul(smoothstep(0.03, 0.22, d.y)))); c.addAssign(glow); dusk.addAssign(glow)
    } else {
      const h = d.y.max(0), g = exp(h.mul(-5)), s = clouds(d).toVar(), q = vec2(d.dot(uniform(mx)), d.dot(uniform(my))).div(MR).toVar()
      c.assign(mix(mix(vec3(0.0085, 0.0145, 0.029), vec3(0.026, 0.045, 0.078), exp(h.mul(-2))), vec3(0.062, 0.098, 0.140), g.mul(0.9)))
      c.addAssign(vec3(0.16, 0.24, 0.4).mul(sd.max(0).pow(10).mul(0.18).add(sd.max(0).pow(90).mul(0.5)))) // its halo
      const st = stars(d, float(46), float(0.72)).add(stars(d, float(95), float(0.8)).mul(0.55)), m = moonFace(q.clamp(-2, 2)).mul(smoothstep(0, 0.1, sd)).toVar(), disc = smoothstep(1.04, 1, length(q)).mul(smoothstep(0, 0.1, sd))
      c.addAssign(st.mul(smoothstep(0.02, 0.3, d.y)).mul(disc.oneMinus()).mul(forEnv.oneMinus())); c.assign(mix(c, m.rgb.add(c.mul(0.5)), m.a))
      const clear = smoothstep(0.7, 2.4, length(q)).mul(0.9).add(0.1).oneMinus().mul(smoothstep(0, 0.1, sd)).oneMinus().toVar() // no bank lies across the moon
      c.assign(c.mul(s.a.mul(clear).oneMinus()).add(s.rgb.mul(clear).mul(smoothstep(0.0, 0.07, d.y))))
    }
    if (!night) { const Y0 = c.dot(vec3(0.25, 0.6, 0.15)), far = smoothstep(0.5, 0, d.y.abs()); c.assign(mix(c, vec3(Y0).mul(vec3(0.97, 1, 1.04)), far.mul(0.08).add(0.1))); const Y1 = dusk.dot(vec3(0.25, 0.6, 0.15)); dusk.assign(mix(dusk, vec3(Y1).mul(vec3(0.97, 1, 1.04)), far.mul(0.22).add(0.2))) } // high air is pale, not ink
    const H = d.y.max(0).toVar(), Y = c.dot(vec3(0.25, 0.6, 0.15)).toVar(), warmth = sd.mul(0.5).add(0.5).toVar()
    T.If(uLate.greaterThan(0.003), () => { // the same painting under another lamp: fire along the horizon and toward the sun, violet overhead
      if (!night) { const g = mix(mix(vec3(1.75, 0.78, 0.36), vec3(1.15, 0.72, 0.66), smoothstep(0.02, 0.3, H)), vec3(0.50, 0.50, 0.95), smoothstep(0.18, 0.75, H)), lit = mix(vec3(0.72, 0.66, 0.98), vec3(1.35, 0.98, 0.68), warmth.pow(1.6)); const Yd = dusk.dot(vec3(0.25, 0.6, 0.15)); c.assign(mix(c, mix(dusk, vec3(Yd), 0.8).mul(g).mul(lit).mul(1.05).add(vec3(1.5, 0.42, 0.1).mul(smoothstep(0.55, 1, warmth)).mul(exp(H.mul(-7))).mul(0.22)), uLate.mul(0.92))) }
      else c.assign(mix(c, mix(c, vec3(Y), 0.7).mul(mix(vec3(1.90, 0.84, 0.50), vec3(0.92, 0.86, 1.04), smoothstep(0.06, 0.42, H))).mul(1.15).add(vec3(0.16, 0.03, 0.06).mul(exp(H.mul(-5)))), uLate.mul(0.85)))
    })
    T.If(uVeil.greaterThan(0.003), () => { // curtains of light hang in folds and run along themselves
      const az2 = atan(d.x, d.z), t = air.time, sum = vec3(0).toVar()
      for (let i = 0; i < 2; i++) { const n = texture(air.noise, vec2(az2.mul(0.16).add(i * 0.37).add(t.mul(0.0016)), H.mul(0.1).add(i * 0.5).sub(t.mul(0.0011)))).level(0) as N, foot = n.r.mul(0.34).add(0.1 + i * 0.1), up = H.sub(foot).toVar(), rays = (texture(air.noise, vec2(az2.mul(1.9).add(n.g.mul(0.7)).add(t.mul(0.006)), H.mul(0.05).add(i * 0.31))).level(0) as N).a, fold = smoothstep(0.35, 0.75, n.b); sum.addAssign(mix(vec3(0.1, 1.0, 0.62), vec3(0.62, 0.3, 1.25), smoothstep(0.02, 0.32, up)).mul(smoothstep(0, 0.035, up)).mul(exp(up.max(0).mul(-6.5))).mul(rays.mul(0.95).add(0.12)).mul(fold)) }
      c.addAssign(sum.mul(uVeil).mul(night ? 0.55 : 0.75).mul(smoothstep(0.03, 0.14, H)))
    })
    T.If(uOver.greaterThan(0.003), () => { // a low roof of cloud rolling with the wind, lit by lightning from inside
      const q = d.xz.div(H.add(0.13)).mul(0.055).toVar(), a = texture(air.noise, q.sub(air.blown.mul(0.0024))).level(0) as N, b = texture(air.noise, q.mul(2.7).add(0.4).sub(air.blown.mul(0.0052))).level(0) as N, n = a.r.mul(0.5).add(a.b.mul(0.28)).add(b.b.mul(0.22)).toVar()
      const cover = smoothstep(mix(float(0.74), float(0.12), uOver), mix(float(0.95), float(0.5), uOver), n).mul(smoothstep(-0.03, 0.10, d.y)).toVar(), thick = smoothstep(0.38, 0.62, n), e = b.a.sub(0.5).mul(0.3).add(thick), base = night ? vec3(0.016, 0.026, 0.045) : vec3(0.075, 0.095, 0.135), edge = night ? vec3(0.075, 0.11, 0.16) : vec3(0.50, 0.57, 0.66)
      const roof = mix(edge, base, e.clamp(0, 1)).add(vec3(0.75, 0.88, 1.25).mul(uFlash).mul(smoothstep(0.55, 0.3, n.add(a.g.mul(0.35)).sub(0.15))).mul(night ? 0.8 : 1.1)).add(vec3(0.16, 0.2, 0.28).mul(exp(H.mul(-9))).mul(night ? 0.18 : 1)); c.assign(mix(c, roof, cover)); c.assign(mix(c, vec3(air.fogColor), smoothstep(0.16, -0.06, d.y).mul(uOver).mul(0.8)))
    })
    if (night) c.assign(mix(c, vec3(c.dot(vec3(0.25, 0.6, 0.15))).mul(vec3(0.94, 1, 1.1)), forEnv.mul(0.62))) // the sky is blue, what it lights need not be
    const low = smoothstep(0.02, -0.25, d.y).mul(forEnv); return vec4(mix(c, vec3(air.groundColor).mul(night ? 0.5 : 0.55), low), 1)
  })()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); dome.scale.setScalar(1800); dome.frustumCulled = false; dome.renderOrder = -1000; root.add(dome)
  const bits = night ? moonBits(face, mx, my, MR, uOver) : null; if (bits) root.add(bits.mesh)
  const sea = night ? null : wisps(); if (sea) root.add(sea)
  let env: THREE.Texture | null = null, pm: THREE.PMREMGenerator | null = null
  let envT: THREE.RenderTarget | null = null // the generator does not count this one as its own
  if (o.env !== false) { const s = new THREE.Scene(), e = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mat); e.scale.setScalar(10); s.add(e); forEnv.value = 1; pm = new THREE.PMREMGenerator(renderer as any); envT = (pm as any).fromScene(s, 0.01, 0.1, 50) as THREE.RenderTarget; env = envT.texture; forEnv.value = 0; e.geometry.dispose() }
  const look = new THREE.Vector3(), eye = new THREE.Vector3(), G = { ...p.grade }, mood = new Mood(name, { ...p, ...p.grade, over: 0, late: 0, veil: 0, wet: 0 } as Feel), way = new THREE.Vector2(0.86, 0.5); let home: THREE.Scene | null = null; A.wet.value = 0; A.windDir.value.copy(way)
  const lay = () => {
    const v = mood.now, c = (u: N, k: keyof Feel) => u.value.fromArray(v, AT[k]); c(A.skyColor, 'sky'); c(A.groundColor, 'ground'); c(A.shade, 'shade'); c(A.fogColor, 'fog'); c(A.fogSun, 'fogSun'); c(A.mistColor, 'mistC'); A.haze.value = v[AT.haze]; A.hazeMax.value = v[AT.hazeMax]; A.mist.value = v[AT.mist]; A.cloudShade.value = v[AT.cloudShade]; A.wind.value = v[AT.wind]; A.wet.value = v[AT.wet]
    const f = mood.flash; if (f > 0) { A.skyColor.value.r += f * 0.5; A.skyColor.value.g += f * 0.6; A.skyColor.value.b += f * 0.8 } C.fromArray(v, AT.sun); sun.set(C, v[AT.power]); uOver.value = v[AT.over]; if (bits) bits.mesh.visible = v[AT.over] < 0.95; uLate.value = v[AT.late]; uVeil.value = v[AT.veil]; uFlash.value = f; if (home) home.environmentIntensity = v[AT.env] * (1 + f * 0.7)
    G.exposure = v[AT.exposure] * (1 + f * 0.12); G.contrast = v[AT.contrast]; G.saturation = v[AT.saturation]; G.vignette = v[AT.vignette]; G.shafts = v[AT.shafts]; for (let i = 0; i < 3; i++) { G.shadows[i] = v[AT.shadows + i]; G.lights[i] = v[AT.lights + i] }
  }
  return {
    name, root, sun, grade: G, dir, mood,
    follow(m, dt) { const w = m?.weather; if (w) { way.set(w.dir.x, w.dir.z).normalize(); A.windDir.value.lerp(way, 1 - Math.exp(-dt * 0.6)); if (A.windDir.value.lengthSq() > 1e-4) A.windDir.value.normalize() } if (mood.step(m, dt)) lay() },
    apply(scene) { home = scene; scene.add(root); (scene as any).fogNode = fogNode; scene.background = null; if (env) { scene.environment = env; scene.environmentIntensity = p.env } },
    update(cam) { eye.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(look); dome.position.copy(eye); dome.updateMatrixWorld(); if (bits) { bits.mesh.position.copy(eye); bits.mesh.updateMatrixWorld() } sun.follow(eye, look) },
    dispose() { root.removeFromParent(); mat.dispose(); dome.geometry.dispose(); pm?.dispose(); envT?.dispose(); sun.dispose() },
  }
}

const C = new THREE.Color()
/** Pieces of the moon, drifting off its broken side; real stones, turning. */
function moonBits(dir: THREE.Vector3, mx: THREE.Vector3, my: THREE.Vector3, R: number, over: N) {
  const g = new THREE.IcosahedronGeometry(1, 1), pos = g.getAttribute('position') as THREE.BufferAttribute; let s = 77; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const push = new Map<string, number>(); for (let i = 0; i < pos.count; i++) { const k = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((x) => x.toFixed(2)).join(); if (!push.has(k)) push.set(k, 0.62 + rnd() * 0.6); const f = push.get(k)!; pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * f * 1.25, pos.getZ(i) * f * 0.8) } g.computeVertexNormals()
  const n = 46, D = 1700, m = new THREE.MeshBasicNodeMaterial({ fog: false, depthWrite: false }), mesh = new THREE.InstancedMesh(g, m, n), at = new Float32Array(n * 4), M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3()
  for (let i = 0; i < n; i++) { const t = Math.pow(rnd(), 1.5), x = -0.22 + t * 1.75 + rnd() * 0.1, y = 0.72 - rnd() * 1.1 + t * 0.35 + (rnd() - 0.5) * 0.5, big = (i < 8 ? 0.075 + rnd() * 0.085 : 0.012 + rnd() * 0.032) * (1 - t * 0.35); v.copy(dir).addScaledVector(mx, x * R).addScaledVector(my, y * R).normalize().multiplyScalar(D); M.compose(v, q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), sc.setScalar(big * R * D)); mesh.setMatrixAt(i, M); at.set([rnd() * 6.28, 0.05 + rnd() * 0.12, rnd(), 0], i * 4) }
  g.setAttribute('spin', new THREE.InstancedBufferAttribute(at, 4)); const sp = T.attribute('spin', 'vec4')
  const a = sp.x.add(air.time.mul(sp.y)), rot = (p: N) => vec3(p.x.mul(a.cos()).add(p.z.mul(a.sin())), p.y, p.z.mul(a.cos()).sub(p.x.mul(a.sin())))
  // instancing has already placed the vertex: turn it about its own centre by adding the difference
  m.positionNode = positionLocal; const nn = rot(T.normalLocal), lit = nn.dot(uniform(new THREE.Vector3().addScaledVector(mx, -0.8).addScaledVector(my, -0.2).addScaledVector(dir, -0.45).normalize())); m.colorNode = mix(vec3(0.86, 0.93, 1).mul(smoothstep(-0.15, 0.75, lit.toVarying()).mul(1.5).add(0.05)), vec3(0.05, 0.075, 0.115), smoothstep(0.2, 0.9, over)) // lost behind storm cloud
  mesh.frustumCulled = false; mesh.renderOrder = -999; return { mesh }
}

/** Loose banks of cloud drifting past the cliffs, in front of the painted sea. */
function wisps() {
  const n = 28, g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1), at = new Float32Array(n * 4); g.setAttribute('position', pl.getAttribute('position')); g.setAttribute('uv', pl.getAttribute('uv')); g.setIndex(pl.index); g.instanceCount = n
  let s = 4242; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), put: number[][] = []
  for (let i = 0; i < n; i++) { const r = 95 + Math.pow(rnd(), 1.4) * 620, a = rnd() * 6.283; put.push([Math.sin(a) * r, -24 - r * 0.1 - rnd() * 16, Math.cos(a) * r, rnd()]) }
  put.sort((a, b) => Math.hypot(b[0], b[2]) - Math.hypot(a[0], a[2])); put.forEach((v, i) => at.set(v, i * 4)); g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4))
  const A = T.attribute('at', 'vec4'), m = new THREE.NodeMaterial(); m.name = 'wisps'; m.transparent = true; m.depthWrite = false; m.fog = false; m.lights = false
  const r0 = length(A.xz), turn = air.time.mul(0.0011).mul(A.w.mul(0.5).add(0.7)).mul(float(220).div(r0.add(60))), cs = turn.cos(), sn = turn.sin(), mid = vec3(A.x.mul(cs).sub(A.z.mul(sn)), A.y.add(sin(air.time.mul(0.05).add(A.w.mul(30))).mul(2)), A.x.mul(sn).add(A.z.mul(cs)))
  const big = r0.mul(0.36).add(30).mul(A.w.mul(0.6).add(0.7)), c = T.cameraViewMatrix.mul(vec4(mid, 1)).toVar(); m.vertexNode = T.cameraProjectionMatrix.mul(vec4(c.xy.add(T.positionGeometry.xy.mul(vec2(big.mul(2.3), big.mul(0.72)))), c.z, 1))
  m.fragmentNode = Fn(() => {
    const q = T.uv().sub(0.5).mul(2).toVar(), w = A.w.toVarying(), mv = air.time.mul(0.004), a = texture(air.noise, q.mul(vec2(0.19, 0.075)).add(vec2(w.mul(7.3).add(mv), w.mul(3.1)))) as N, b = texture(air.noise, q.mul(vec2(0.37, 0.15)).add(vec2(w.mul(2.9).sub(mv.mul(0.7)), w.mul(5.7)))) as N, n1 = a.r.mul(0.55).add(a.b.mul(0.2)).add(b.b.mul(0.25)).toVar()
    const e = length(vec2(q.x, q.y.greaterThan(0).select(q.y, q.y.mul(1.15)))), al = smoothstep(0.12, 0.75, n1.mul(1.25).add(float(0.42)).sub(e.mul(1.12))).mul(0.5), lit = smoothstep(-0.45, 0.7, q.y.add(n1.sub(0.5).mul(1.9)))
    return vec4(mix(vec3(0.55, 0.62, 0.74), vec3(0.97, 0.965, 0.94), lit).mul(air.mistColor.div(vec3(uniform(new THREE.Color(PRESETS.crest.mistC))))), al)
  })()
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; return mesh
}

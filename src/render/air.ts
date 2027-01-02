import * as THREE from 'three/webgpu'
import { T, type N } from './tsl'
const { Fn, cameraPosition, exp, float, mix, normalize, positionWorld, output, renderGroup, sin, smoothstep, texture, uniform, uniformArray, vec2, vec3, vec4 } = T
// The air every material shares: time, wind, sun, fog. Write values here (makeSky does); any shader may read the nodes. One set of uniforms, uploaded once a frame.
const f = (v: number) => uniform(v).setGroup(renderGroup) as N, c = (h: number) => uniform(new THREE.Color(h)).setGroup(renderGroup) as N, v3 = (x: number, y: number, z: number) => uniform(new THREE.Vector3(x, y, z)).setGroup(renderGroup) as N

/** Soft tiling noise, 256 square, smooth at four scales: r 4 cells, g 8, b 16, a 32, each a small fractal in 0..1 around 0.5. */
function makeNoise() {
  const S = 256, d = new Uint8Array(S * S * 4); let s = 1234567; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32)
  const grid = (n: number) => { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd(); return g }
  for (let k = 0; k < 4; k++) {
    const out = new Float32Array(S * S); let amp = 1
    for (let o = 0; o < 4; o++, amp *= 0.5) {
      const n = Math.min(128, 4 << (k + o)), g = grid(n)
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = (x / S) * n, v = (y / S) * n, i = u | 0, j = v | 0, a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), i1 = (i + 1) % n, j1 = (j + 1) % n
        out[y * S + x] += amp * ((g[j * n + i] * (1 - p) + g[j * n + i1] * p) * (1 - q) + (g[j1 * n + i] * (1 - p) + g[j1 * n + i1] * p) * q)
      }
    }
    let lo = 9, hi = -9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v) }
    for (let i = 0; i < out.length; i++) d[i * 4 + k] = Math.round(((out[i] - lo) / (hi - lo)) * 255)
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t
}

export const air = {
  /** Seconds; stops when the world stops. */
  time: f(0),
  /** 0 and 1 by turns, every picture. */ beat: f(0),
  /** Where the wind goes, over the ground, unit length, and how hard (0 still, 1 breeze, 2.5 gale). */
  windDir: uniform(new THREE.Vector2(0.86, 0.5)).setGroup(renderGroup) as N, wind: f(1),
  /** How far the wind has carried things so far, over the ground. Whatever drifts reads this, never `time * wind`, so a rising gale speeds it up without a leap. */
  blown: uniform(new THREE.Vector2()).setGroup(renderGroup) as N,
  /** Rain on everything, 0..1. */ wet: f(0),
  /** Unit vector toward the sun or moon; its light (already times intensity); the blue light from above and the bounce from below. */
  sunDir: v3(0.4, 0.7, 0.3), sunColor: c(0xfff0d0), skyColor: c(0x9cc4ee), groundColor: c(0x5c6b3c),
  /** Extra light on drawn figures. */ lift: f(1),
  /** The tint cel shadows lean to. */ shade: c(0x7f8fc8),
  /** Haze over distance: `haze` per metre, thinning with height over `hazeH` metres above `hazeY`, at most `hazeMax`. */
  fogColor: c(0xa9c4dc), fogSun: c(0xffe6bd), haze: f(0.004), hazeY: f(0), hazeH: f(60), hazeMax: f(0.94),
  /** Low mist lying under `mistY`, moving with the wind. */
  mistColor: c(0xdfe9f2), mist: f(0), mistY: f(-4), mistH: f(3),
  /** Slow cloud shadows on the ground, 0..1. */ cloudShade: f(0.35),
  /** A second bright thing in the world (the star in the hands): place, and colour times power. */
  starPos: v3(0, 1e5, 0), starColor: c(0x000000),
  /** The four brightest lights of magic just now, so water can throw them back: place and power, then colour. */
  lampAt: uniformArray(Array.from({ length: 4 }, () => new THREE.Vector4(0, -1e4, 0, 0))).setGroup(renderGroup) as N, lampHue: uniformArray(Array.from({ length: 4 }, () => new THREE.Vector4())).setGroup(renderGroup) as N,
  noise: makeNoise(),
  /** The body the eye follows: the heart of it, and how wide a way is kept clear to it (0 = none). */ hero: uniform(new THREE.Vector4(0, -1e4, 0, 0)).setGroup(renderGroup) as N,
  /** The same for the one it fights; effects alone mind it. */ foe: uniform(new THREE.Vector4(0, -1e4, 0, 0)).setGroup(renderGroup) as N,
  /** Bodies that press the grass down: xyz, radius (0 = none). Use setActor. */
  actors: uniformArray(Array.from({ length: 12 }, () => new THREE.Vector4(0, -1e4, 0, 0))).setGroup(renderGroup) as N,
}
export const setActor = (i: number, x: number, y: number, z: number, r: number) => { (air.actors.array as THREE.Vector4[])[i].set(x, y, z, r) }

/** Gust strength 0..1 at a world place: long waves running with the wind. */
export const gust = Fn(([p]: N) => {
  const u = p.xz.mul(0.011).sub(air.blown.mul(0.07)).toVar()
  const n = texture(air.noise, u).level(0) as N
  return smoothstep(0.3, 0.75, n.r.mul(0.7).add(n.g.mul(0.3)))
}) as N
/** World-space push for a flexible point: `bend` is 0 at the root, 1 at the tip of something a metre tall. Add to the world position. */
export const sway = Fn(([p, bend]: N) => {
  const g = gust(p).toVar(), t = air.time, w = air.wind
  const flut = sin(t.mul(5.1).add(p.x.mul(1.7)).add(p.z.mul(2.3))).mul(0.06).add(sin(t.mul(2.3).add(p.x.mul(0.6)).sub(p.z.mul(0.8))).mul(0.08)).mul(g.add(0.35))
  const a = g.mul(0.42).add(flut).add(0.05).mul(w).mul(bend).toVar()
  return vec3(air.windDir.x.mul(a), a.mul(a).mul(-0.5), air.windDir.y.mul(a))
}) as N
/** How bright the sun is under the drifting clouds, 1 = open sky. */
export const cloudLight = Fn(([p]: N) => {
  const u = p.xz.mul(0.0032).sub(air.blown.mul(0.0033))
  return smoothstep(0.34, 0.62, (texture(air.noise, u).level(1) as N).r).oneMinus().mul(air.cloudShade).oneMinus()
}) as N

const layer = (dens: N, y0: N, h: N, eyeY: N, dy: N, d: N) => { // light lost along a ray through air that thins with height
  // both ends apart, each held in range, so that a high eye does not drown in far low mist
  const k = dy.div(h), a = exp(y0.sub(eyeY).div(h).clamp(-40, 6)), b = exp(y0.sub(eyeY).sub(dy).div(h).clamp(-40, 6)), flat = k.abs().lessThan(0.01)
  return dens.mul(flat.select(a, a.sub(b).div(flat.select(float(1), k)))).mul(d)
}
/** rgb = colour of the air between the eye and a world place, a = how much it covers (0..1). */
export const fogAt = Fn(([p]: N) => {
  const to = p.sub(cameraPosition).toVar(), d = to.length().max(0.01).toVar(), dir = to.div(d)
  const hz = float(1).sub(exp(layer(air.haze, air.hazeY, air.hazeH, cameraPosition.y, to.y, d).negate())).mul(air.hazeMax).toVar()
  const n = (texture(air.noise, p.xz.mul(0.016).add(vec2(p.y.mul(0.03))).sub(air.blown.mul(0.0087))).level(0) as N).toVar()
  const puff = n.r.mul(0.65).add(n.g.mul(0.35)).sub(0.22).mul(2.1).clamp(0.12, 1.5)
  const ms = float(1).sub(exp(layer(air.mist, air.mistY, air.mistH, cameraPosition.y, to.y, d).mul(puff).negate())).mul(0.96).toVar()
  const s = dir.dot(air.sunDir).max(0).toVar(), warm = mix(air.fogColor, air.fogSun, s.pow(5).mul(0.55).add(s.pow(40).mul(0.35))).add(air.starColor.mul(dir.dot(normalize(air.starPos.sub(cameraPosition))).max(0).pow(14).mul(0.028)))
  const a = float(1).sub(float(1).sub(hz).mul(float(1).sub(ms))).toVar()
  return vec4(mix(warm, air.mistColor, ms.div(hz.add(ms).max(1e-4)).mul(0.85)), a)
}) as N
/** Lay the air over a colour. Every node material with `fog` on gets this by itself once the scene has `scene.fogNode = fogNode` (makeSky sets it). */
export const applyFog = (col: N, p: N = positionWorld) => { const g = fogAt(p).toVar(); return mix(col, g.rgb, g.a) }
export const fogNode = Fn(() => { const g = fogAt(positionWorld).toVar(); return vec4(mix(output.rgb, g.rgb, g.a), output.a) })() as N
export const sunFacing = (n: N) => normalize(n).dot(air.sunDir) as N
/** Once a frame. */
export const tickAir = (dt: number) => { air.time.value += dt; air.beat.value = 1 - air.beat.value; (air.blown.value as THREE.Vector2).addScaledVector(air.windDir.value, (air.wind.value + 0.29) * dt) }

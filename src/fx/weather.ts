import * as THREE from 'three/webgpu'
import { T, type N } from '../render/tsl'
import { air } from '../render/air'
import type { Match } from '../core/types'
import { clock, glass, lay, sheet } from './pool'
import type { Kit } from './kit'
const { Fn, attribute, cameraPosition, cross, float, fract, hash, instanceIndex, length, mix, normalize, select, sin, smoothstep, uniform, varying, vec2, vec3, vec4, abs, max, exp } = T
export type Sky = '' | 'gust' | 'rain' | 'ash' | 'moon'
/** Rain, driven ash, moonlit motes or streaks of wind about the eye, for ever wrapping. One draw; nothing when the air is clear. */
export class Weather {
  mesh: THREE.Mesh; /** Strength of each, easing by itself. All four at nought: a bare Vector4 has w = 1, which let moondust snow over the start of every match. */ private k = uniform(new THREE.Vector4(0, 0, 0, 0)) as N; private way = uniform(new THREE.Vector2(1, 0)) as N; private geo: THREE.InstancedBufferGeometry; private flashT = 9
  constructor(private count: number) {
    const s = sheet(1, 1), g = (this.geo = new THREE.InstancedBufferGeometry()); g.setAttribute('position', s.attributes.position); g.setAttribute('uv', s.attributes.uv); g.setIndex(s.index); g.instanceCount = 0; const vq = varying(vec3(0)) as N, vk = varying(vec4(0)) as N, k = this.k
    const pos = Fn(() => {
      const i = float(instanceIndex), h = vec3(hash(i), hash(i.add(7777)), hash(i.add(15551))).toVar(), r = hash(i.add(991)).toVar(), q = attribute('uv', 'vec2'), rain = k.y, ash = max(k.z, k.w), wd = vec3(this.way.x, 0, this.way.y)
      const box = vec3(16, 10, 16), fall = mix(mix(vec3(0, -0.3, 0).add(wd.mul(19)), vec3(0, -21, 0).add(wd.mul(6)), rain.greaterThan(0.01).select(1, 0)), vec3(0, 0.9, 0).add(wd.mul(2.6)), ash.greaterThan(rain).select(1, 0)).mul(r.mul(0.3).add(0.85)).toVar()
      const p0 = fract(h.add(fall.mul(clock).div(box)).sub(cameraPosition.div(box))).sub(0.5).mul(box), sway = vec3(sin(clock.mul(1.7).add(h.x.mul(40))), sin(clock.mul(1.1).add(h.y.mul(40))), sin(clock.mul(1.4).add(h.z.mul(40)))).mul(ash.mul(0.5).add(k.x.mul(0.4))), p = p0.add(cameraPosition).add(sway).toVar(), d = length(p0)
      const v = normalize(fall), to = normalize(cameraPosition.sub(p)), side = normalize(cross(v, to)), len = select(rain.greaterThan(0.01), float(0.95), select(ash.greaterThan(0.01), float(0.05), float(3))), wide = select(rain.greaterThan(0.01), d.mul(0.0016).max(0.016), select(ash.greaterThan(0.01), float(0.05), d.mul(0.002).max(0.03)))
      const much = max(k.x.mul(0.16), max(rain, max(k.z, k.w.mul(0.4)))), on = r.lessThan(much).select(1, 0).mul(smoothstep(1, 2.4, d)).mul(smoothstep(8, 6, d)); vq.assign(vec3(q, r)); vk.assign(k); return p.add(v.mul(q.x.sub(0.5).mul(len).mul(on))).add(side.mul(q.y.sub(0.5).mul(wide).mul(on)))
    })() as N
    const frag = Fn(() => { const y = float(1).sub(abs(vq.y.sub(0.5)).mul(2)), x = smoothstep(0, 0.4, vq.x).mul(smoothstep(1, 0.6, vq.x)), rain = vk.y.greaterThan(0.01), ash = max(vk.z, vk.w).greaterThan(0.01), c = select(rain, air.skyColor.mul(0.8).add(0.12), select(ash, mix(vec3(1.7, 0.4, 0.1), mix(vec3(0.05, 0.045, 0.05), vec3(0.35, 0.95, 1.05), vk.w.greaterThan(0.01).select(1, 0)), max(vq.z.greaterThan(0.25).select(1, 0), vk.w.greaterThan(0.01).select(1, 0))), air.skyColor.mul(0.5).add(0.45))), dot = length(vec2(vq.x, vq.y).sub(0.5)).mul(2).toVar(),
      // Moondust is a soft glimmer that comes and goes, never a white disc: that would be snow.
      dust = exp(dot.mul(dot).mul(-5)).sub(0.01).max(0).mul(smoothstep(0.1, 1, sin(clock.mul(vq.z.mul(1.3).add(0.6)).add(vq.z.mul(900))))).mul(0.55), a = select(rain, y.mul(x).mul(0.55), select(ash, mix(smoothstep(0.5, 0.3, dot.mul(0.5)), dust, vk.w.greaterThan(0.01).select(1, 0)), y.mul(x).mul(0.42).mul(vk.x))); return lay(c, a, select(ash, mix(float(0.9), float(0.15), vk.w.greaterThan(0.01).select(1, 0)), float(0.4))) })() as N
    this.mesh = new THREE.Mesh(g, glass('weather', pos, frag)); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 15
  }
  tick(m: Match, sky: Sky | null, dt: number, kit: Kit) {
    const w = m.weather, s: Sky = sky ?? (w ? (w.kind === 'gale' ? 'gust' : w.kind === 'storm' ? 'rain' : 'moon') : m.mode === 'war' && m.map !== 'hollow' && m.clock < 185 ? 'ash' : ''), k = this.k.value as THREE.Vector4, go = (x: number, on: boolean) => { const y = x + ((on ? 1 : 0) - x) * (1 - Math.exp(-dt * 0.9)); return y < 0.004 && !on ? 0 : y }
    // One at a time: what is going must be gone before the next comes.
    if (w) this.way.value.set(w.dir.x, w.dir.z).normalize(); else this.way.value.copy(air.windDir.value)
    const g = go(k.x, s === 'gust' && !k.y && !k.z && !k.w), r = go(k.y, s === 'rain' && !k.x && !k.z && !k.w), a = go(k.z, s === 'ash' && !k.x && !k.y && !k.w), o = go(k.w, s === 'moon' && !k.x && !k.y && !k.z); k.set(g, r, a, o); const on = g + r + a + o > 0; this.mesh.visible = on; this.geo.instanceCount = on ? this.count : 0
    if (r > 0.3 && m.tick % 4 === 0) { const q = m.tick * 1.7, e = kit.eye, R = 3 + (m.tick * 0.731 % 1) * 9, p = { x: e.x + Math.cos(q) * R, y: e.y, z: e.z + Math.sin(q) * R }, f = kit.under(p, 9); if (f.hit) kit.bits.spray({ x: p.x, y: f.y + 0.05, z: p.z }, { x: 0, y: 1, z: 0 }, { n: 2, mark: 'splash', hue: 'foam', size: [0.06, 0.13], speed: [0.5, 1.6], cone: 1, gravity: 8, life: [0.12, 0.22], solid: 0.5 }) } void this.flashT
  }
  /** Full strength at once. */
  now(s: Sky) { (this.k.value as THREE.Vector4).set(+(s === 'gust'), +(s === 'rain'), +(s === 'ash'), +(s === 'moon')) }
  dispose() { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

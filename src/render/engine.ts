import * as THREE from 'three/webgpu'
import { T, type N } from './tsl'
import { air, tickAir } from './air'
import { grab as grabFrom } from './grab'
import { PRESETS, type Grade, type Sky } from './sky'
import { Pace } from './pace'
import { quicken } from './quick'
import type { Quality } from '../core/types'
const { Fn, If, Loop, abs, atan, cos, dot, exp, float, floor, fract, getNormalFromDepth, hash, int, interleavedGradientNoise, length, max, min, mix, pow, screenCoordinate, sin, smoothstep, sqrt, step, texture, uniform, uv, vec2, vec3, vec4 } = T
export { loadGLB, loadTex } from './load'
// How the pieces go together:
//   const e = await Engine.create(canvas, 'high'); const sky = await makeSky('crest', e.renderer, { quality: e.quality, az }); sky.apply(scene); e.setSky(sky)
//   await e.warm(scene, camera); each frame: cam.update(dt, body, yaw, pitch, ray); e.render(scene, camera, dt); on a blow: e.hit(power, place, camera); cam.kick(d, power); cam.shake(power)
// Light above 1.05 glows. Solid world materials should set shadowSide = THREE.DoubleSide, or thin light shows where they meet the ground.
type Level = { /** Most device pixels per CSS pixel. */ dpr: number; scale: number; floor: number; samples: number; ao: boolean; shafts: boolean; mips: number }
export const LEVELS: Record<Quality, Level> = {
  low: { dpr: 1, scale: 0.8, floor: 0.45, samples: 4, ao: false, shafts: false, mips: 4 }, medium: { dpr: 1, scale: 0.9, floor: 0.5, samples: 4, ao: true, shafts: true, mips: 5 },
  high: { dpr: 1.25, scale: 1, floor: 0.65, samples: 4, ao: true, shafts: true, mips: 6 }, ultra: { dpr: 2, scale: 1, floor: 0.75, samples: 4, ao: true, shafts: true, mips: 6 },
}
/** What the last pass adds for the moment; write freely, `hit` and `render` let them die away. */
export type Lens = { /** Split colours and a bright pop, 0..1. */ impact: number; /** Drawn lines rushing in, 0..1. */ lines: number; /** Red at the very edges, 0..1. */ hurt: number; /** Colour drained, 0..1 (broken, slow motion). */ drain: number; /** Lens blur, 0..1, sharp at `focus` metres. */ blur: number; focus: number; /** Darkness over all, 0..1. */ fade: number; /** Middle of hit lines on the picture, 0..1. */ at: THREE.Vector2 }

const quad = new THREE.QuadMesh(new THREE.NodeMaterial()), BLACK = new THREE.Color(0)
const rt = (name: string, o: THREE.RenderTargetOptions = {}) => { const t = new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...o }); t.texture.name = name; t.texture.generateMipmaps = false; t.texture.minFilter = t.texture.magFilter = THREE.LinearFilter; return t }
const pass = (name: string, node: N) => { const m = new THREE.NodeMaterial(); m.name = name; m.fragmentNode = node; m.depthTest = m.depthWrite = false; m.fog = false; m.lights = false; return m }

export class Engine {
  /** The camera of the last frame. */ camera: THREE.Camera | null = null
  readonly backend: 'webgpu' | 'webgl2'; quality: Quality; level: Level
  /** Real size of the 3D picture against the canvas; moves by itself while `auto`. */ scale = 1; auto = true; /** The player's own wish for more or fewer pixels; call `resize` after changing it. */ sharp = 1
  readonly lens: Lens = { impact: 0, lines: 0, hurt: 0, drain: 0, blur: 0, focus: 5, fade: 0, at: new THREE.Vector2(0.5, 0.5) }
  grade: Grade = { ...PRESETS.crest.grade }; sky: Sky | null = null
  /** Triangles and draws of the last frame. */ stats = { tris: 0, draws: 0, ms: 16 }
  private w = 1; private h = 1; private scene3 = rt('scene', { depthBuffer: true }); private aoT = rt('ao', { type: THREE.UnsignedByteType }); private aoB = rt('ao blur', { type: THREE.UnsignedByteType }); private shT = rt('shafts'); private dofT = rt('blur'); private down: THREE.RenderTarget[] = []; private up: THREE.RenderTarget[] = []
  private m: Record<string, THREE.NodeMaterial> = {}; private downM: THREE.NodeMaterial[] = []; private upM: THREE.NodeMaterial[] = []; private turnM: THREE.NodeMaterial[] = []
  private u = { near: uniform(0.1), far: uniform(1000), pi: uniform(new THREE.Matrix4()), p: uniform(new THREE.Matrix4()), tanH: uniform(1), aspect: uniform(1), exposure: uniform(1), contrast: uniform(1), sat: uniform(1), sh: uniform(new THREE.Vector3(1, 1, 1)), li: uniform(new THREE.Vector3(1, 1, 1)), vig: uniform(0.3), bloom: uniform(0.5), bloomAt: uniform(1), shafts: uniform(0), ao: uniform(1), hasAo: uniform(1), sun: uniform(new THREE.Vector3(0.5, 0.5, 0)), shC: uniform(new THREE.Color(1, 1, 1)), impact: uniform(0), lines: uniform(0), hurt: uniform(0), drain: uniform(0), blur: uniform(0), focus: uniform(5), fade: uniform(0), at: uniform(new THREE.Vector2(0.5, 0.5)), t: uniform(0), texel: uniform(new THREE.Vector2(1, 1)), sharp: uniform(0.25) } as Record<string, N>
  /** Things asked after in full and passed over, all told. */ readonly passed: ReturnType<typeof quicken>
  /** Finds the size of picture this machine can carry. */ readonly pace = new Pace(); private out: THREE.RenderTarget | null = null

  /** WebGPU when the browser has it, else WebGL2; the same picture either way. */
  static async create(canvas: HTMLCanvasElement, quality: Quality = 'high', o: { forceWebGL?: boolean } = {}) {
    const make = (gl: boolean) => new THREE.WebGPURenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', forceWebGL: gl })
    let r = make(!!o.forceWebGL); try { await r.init() } catch (e) { if (o.forceWebGL) throw e; r = make(true); await r.init() }
    return new Engine(r, quality)
  }
  constructor(readonly renderer: THREE.WebGPURenderer, quality: Quality) {
    this.backend = (renderer.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2'; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false; this.passed = quicken(renderer)
    const d = new THREE.DepthTexture(1, 1); d.type = THREE.UnsignedIntType; d.name = 'scene depth'; this.scene3.depthTexture = d; this.quality = quality; this.level = LEVELS[quality]; this.scene3.samples = this.level.samples; this.build(); this.setQuality(quality)
  }
  /** Another level in the middle of a fight. Nothing is built for it: the passes are the same for all levels, some are left out (a shader made then would stop the picture for seconds on a slow machine). */
  setQuality(q: Quality) { this.quality = q; const L = (this.level = LEVELS[q]); this.pace.limits(L.scale, L.floor); this.scale = L.scale; this.ends(); if (this.scene3.samples !== L.samples) { this.scene3.dispose(); this.scene3.samples = L.samples } this.resize(this.w, this.h) }
  /** Call with the canvas's size in CSS pixels; picks the real pixel count itself. */
  resize(w: number, h: number, dpr = globalThis.devicePixelRatio ?? 1) { this.w = Math.max(1, w); this.h = Math.max(1, h); this.renderer.setPixelRatio(Math.min(dpr, this.level.dpr) * this.sharp); this.renderer.setSize(this.w, this.h, false); this.fit() }
  private fit() {
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(8, Math.round(s.x * this.scale)), h = Math.max(8, Math.round(s.y * this.scale)); this.scene3.setSize(w, h); this.u.texel.value.set(1 / w, 1 / h); this.u.sharp.value = this.scale < 0.95 ? 0.45 : 0.22
    const H = (n: number, x: number) => Math.max(1, Math.round(x / n)); this.aoT.setSize(H(2, w), H(2, h)); this.aoB.setSize(H(2, w), H(2, h)); this.shT.setSize(H(4, w), H(4, h)); this.dofT.setSize(H(2, w), H(2, h)); this.down.forEach((t, i) => t.setSize(H(2 << i, w), H(2 << i, h))); this.up.forEach((t, i) => t.setSize(H(2 << i, w), H(2 << i, h)))
  }
  /** Which passes this level takes part in. */
  private ends() { const L = this.level; this.u.hasAo.value = L.ao ? 1 : 0; if (!L.shafts) this.u.shafts.value = 0 }
  /** All passes of all levels, once. */
  private build() {
    const u = this.u, mips = Math.max(...Object.values(LEVELS).map((l) => l.mips)), ends = new Set(Object.values(LEVELS).map((l) => l.mips)), col = this.scene3.texture, dep = this.scene3.depthTexture!, at = (t: THREE.Texture, q: N) => texture(t, q).level(0) as N
    const zOf = (q: N) => { const d = (texture(dep, q) as N).r, n = u.near, f = u.far; return (n.mul(f)).div(f.sub(d.mul(f.sub(n)))) } // metres in front of the lens
    const posOf = (q: N, z: N) => vec3(q.x.mul(2).sub(1).mul(u.tanH).mul(u.aspect), q.y.mul(-2).add(1).mul(u.tanH), -1).mul(z)
    const spot = (q: N) => { const g = q.div(u.texel).floor().add(0.5).mul(u.texel).toVar(); return posOf(g, zOf(g)) } // the exact place a stored depth belongs to
    // --- shade in the corners: depth alone, twelve looks, half size
    this.m.ao = pass('ao', Fn(() => {
      const q = uv().div(u.texel).floor().add(0.5).mul(u.texel).toVar(), z = zOf(q).toVar(), t = u.texel, p = posOf(q, z).toVar()
      const l = spot(q.sub(vec2(t.x, 0))), r = spot(q.add(vec2(t.x, 0))), d = spot(q.sub(vec2(0, t.y))), e = spot(q.add(vec2(0, t.y)))
      const dx = abs(l.z.sub(p.z)).lessThan(abs(r.z.sub(p.z))).select(p.sub(l), r.sub(p)), dy = abs(d.z.sub(p.z)).lessThan(abs(e.z.sub(p.z))).select(p.sub(d), e.sub(p)), n = dy.cross(dx).normalize().toVar()
      const R = mix(0.26, 0.55, smoothstep(1.2, 5, z)).add(smoothstep(4, 30, z).mul(1.05)).toVar(), sr = R.div(z.mul(u.tanH)).mul(0.5).min(0.16).toVar(), ph = interleavedGradientNoise(screenCoordinate.xy).mul(6.2832).toVar(), occ = float(0).toVar()
      Loop({ start: int(0), end: int(12), type: 'int', condition: '<' }, ({ i }: N) => {
        const f = float(i).add(0.6).div(12), a = ph.add(float(i).mul(2.39996)), o = vec2(cos(a).div(u.aspect), sin(a)).mul(sr).mul(f.sqrt().mul(f.add(0.35).min(1))), v = spot(q.add(o)).sub(p).toVar(), dd = dot(v, v)
        occ.addAssign(max(dot(n, v).sub(z.mul(0.003).add(0.012)).sub(sqrt(dd).mul(0.09)), 0).div(dd.add(0.012)).mul(max(float(1).sub(dd.div(R.mul(R))), 0)))
      })
      const ao = exp(occ.mul(R).mul(-0.4)).mul(0.62).add(0.38), k = smoothstep(95, 35, z); return vec4(mix(1, ao, k), z.div(100).min(1), 0, 1)
    })())
    this.m.aoB = pass('ao blur', Fn(() => {
      const q = uv(), t = u.texel.mul(2), z = at(this.aoT.texture, q).g.toVar(), s = float(0.03).toVar(), w = float(0.03).toVar() // a speck that matches none of its neighbours stays lit, not black
      for (let y = -2; y < 2; y++) for (let x = -2; x < 2; x++) { const a = at(this.aoT.texture, q.add(t.mul(vec2(x + 0.5, y + 0.5)))).toVar(), k = exp(abs(a.g.sub(z)).mul(-260).div(z.mul(8).add(0.4))); s.addAssign(a.r.mul(k)); w.addAssign(k) }
      return vec4(s.div(w), 0, 0, 1)
    })())
    // --- bloom: shrink, then spread back up
    for (let i = 0; i < mips; i++) {
      const src = i ? this.down[i - 1].texture : col, t = this.down[i] = rt(`bloom ${i}`), px = u.texel.mul(1 << i), q = uv()
      this.downM.push(pass('bloom down', Fn(() => {
        const g = (x: number, y: number) => { const c = at(src, q.add(px.mul(vec2(x, y)))).rgb.min(60); if (i) return c; const b = max(c.r, max(c.g, c.b)), k = max(b.sub(u.bloomAt), 0); return c.mul(k.div(max(b, 1e-4))).div(k.mul(0.12).add(1)) }
        const c = g(0, 0).mul(0.125).add(g(-1, -1).add(g(1, -1)).add(g(-1, 1)).add(g(1, 1)).mul(0.125)).add(g(-2, 0).add(g(2, 0)).add(g(0, -2)).add(g(0, 2)).mul(0.0625)).add(g(-2, -2).add(g(2, -2)).add(g(-2, 2)).add(g(2, 2)).mul(0.03125)); return vec4(c, 1)
      })())); void t
    }
    for (let i = 0; i < mips - 1; i++) this.up[i] = rt(`bloom up ${i}`)
    for (let i = 0; i < mips - 1; i++) {
      const from = (lo: THREE.Texture) => { const px = u.texel.mul(2 << (i + 1)).mul(0.75), q = uv(), g = (x: number, y: number) => at(lo, q.add(px.mul(vec2(x, y)))).rgb
        return pass('bloom up', Fn(() => vec4(at(this.down[i].texture, q).rgb.mul(i === 0 ? 0.9 : 1).add(g(0, 0).mul(4).add(g(-1, 0).add(g(1, 0)).add(g(0, -1)).add(g(0, 1)).mul(2)).add(g(-1, -1).add(g(1, -1)).add(g(-1, 1)).add(g(1, 1))).div(16).mul(1.05)), 1))()) }
      if (i < mips - 2) this.upM[i] = from(this.up[i + 1].texture); if (ends.has(i + 2)) this.turnM[i] = from(this.down[i + 1].texture) // where a level turns back up
    }
    // --- light falling through gaps: bright sky smeared away from its source
    this.m.shafts = pass('shafts', Fn(() => {
      const q = uv().toVar(), to = u.sun.xy.sub(q).toVar(), j = interleavedGradientNoise(screenCoordinate.xy), s = vec3(0).toVar(), n = 20
      Loop({ start: int(0), end: int(n), type: 'int', condition: '<' }, ({ i }: N) => { const f = float(i).add(j).div(n), p = q.add(to.mul(f.mul(0.92))), d = (texture(dep, p) as N).r, open = step(0.99999, d), c = at(col, p).rgb.min(4), g = p.sub(u.sun.xy).mul(vec2(u.aspect, 1)), near = exp(dot(g, g).mul(-5)); s.addAssign(c.mul(open.mul(0.35).add(smoothstep(1.2, 3, c.g).mul(1.2))).mul(near).mul(float(1).sub(f.mul(0.6)))) })
      return vec4(s.div(n).mul(u.sun.z), 1)
    })())
    // --- lens blur for menus
    const coc = (z: N) => abs(float(1).sub(u.focus.div(max(z, 0.05)))).mul(1.6).sub(0.14).clamp(0, 1)
    this.m.dof = pass('blur', Fn(() => {
      const q = uv().toVar(), j = interleavedGradientNoise(screenCoordinate.xy).mul(6.2832), c0 = coc(zOf(q)).toVar(), s = vec4(at(col, q).rgb.min(8), 1).toVar()
      Loop({ start: int(0), end: int(28), type: 'int', condition: '<' }, ({ i }: N) => { const f = float(i).add(0.5).div(28).sqrt(), a = j.add(float(i).mul(2.39996)), o = vec2(cos(a).div(u.aspect), sin(a)).mul(f.mul(0.022)), p = q.add(o), k = coc(zOf(p)).toVar(), w = smoothstep(f.sub(0.12), f.add(0.05), k).mul(0.98).add(0.02), c = at(col, p).rgb.min(8).toVar(); s.addAssign(vec4(c, 1).mul(w.mul(dot(c, vec3(0.333)).mul(0.6).add(0.6)))) })
      return vec4(s.rgb.div(s.a), c0)
    })())
    // --- develop
    this.m.final = pass('develop', Fn(() => {
      const q = uv().toVar(), t = u.texel, mid = q.sub(u.at).mul(vec2(u.aspect, 1)).toVar(), rad = length(mid).toVar(), edge = smoothstep(0.12, 0.75, rad)
      const c = at(col, q).rgb.toVar()
      { const a = at(col, q.add(vec2(t.x, 0))).rgb, b = at(col, q.sub(vec2(t.x, 0))).rgb, d = at(col, q.add(vec2(0, t.y))).rgb, e = at(col, q.sub(vec2(0, t.y))).rgb, lo = min(c, min(min(a, b), min(d, e))), hi = max(c, max(max(a, b), max(d, e))); c.assign(c.add(c.mul(4).sub(a).sub(b).sub(d).sub(e).mul(u.sharp)).clamp(lo.mul(0.94), hi.mul(1.06))) // crisp, without bright edges
        // Steps along a bright trim are laid smooth: samples are averaged before the film curve, so a gilt edge against ink comes out as stairs. Find which way the edge runs and blend along it, weighing by how bright each place will look.
        const dim = (x: N) => { const m = dot(x, vec3(0.3, 0.59, 0.11)); return m.div(m.add(0.55)) }, near = (x: number, y: number) => at(col, q.add(t.mul(vec2(x, y)))).rgb, nw = dim(near(-0.5, -0.5)).toVar(), ne = dim(near(0.5, -0.5)).toVar(), sw = dim(near(-0.5, 0.5)).toVar(), se = dim(near(0.5, 0.5)).toVar(), lc = dim(at(col, q).rgb)
        const top = max(lc, max(max(nw, ne), max(sw, se))).toVar(), low = min(lc, min(min(nw, ne), min(sw, se))).toVar()
        If(top.sub(low).greaterThan(max(0.06, top.mul(0.16))), () => {
          const g = vec2(sw.add(se).sub(nw).sub(ne), nw.add(sw).sub(ne).sub(se)).toVar(), w = g.normalize().toVar(), far = w.div(min(abs(w.x), abs(w.y)).mul(8).max(1e-3)).clamp(-2, 2), soft = (o: N) => { const x = at(col, q.add(o.mul(t))).rgb.toVar(), y = at(col, q.sub(o.mul(t))).rgb.toVar(), kx = float(1).div(max(x.r, max(x.g, x.b)).add(0.6)), ky = float(1).div(max(y.r, max(y.g, y.b)).add(0.6)); return x.mul(kx).add(y.mul(ky)).div(kx.add(ky)) }
          If(dot(g, g).greaterThan(1e-5), () => { const one = soft(w.mul(0.6)).toVar(), two = one.add(soft(far)).mul(0.5).toVar(), l = dim(two); c.assign(l.lessThan(low).or(l.greaterThan(top)).select(one, two)) })
        })
      }
      If(u.impact.greaterThan(0.01), () => { const o = q.sub(u.at).mul(u.impact).mul(0.0055).mul(edge.add(0.1)); c.r.assign(mix(c.r, at(col, q.sub(o)).r, 0.6)); c.b.assign(mix(c.b, at(col, q.add(o)).b, 0.6)) })
      If(u.hasAo.greaterThan(0.5), () => { const a = at(this.aoB.texture, q).r.toVar(), l = dot(c, vec3(0.3, 0.6, 0.1)), k = mix(1, a, u.ao.mul(smoothstep(1.3, 0.35, l))); c.mulAssign(mix(vec3(k), pow(vec3(k), vec3(0.95, 1.02, 0.86)), 0.7)) })
      If(u.blur.greaterThan(0.01), () => { const b = at(this.dofT.texture, q).toVar(); c.assign(mix(c, b.rgb, smoothstep(0.02, 0.3, max(b.a, coc(zOf(q)))).mul(u.blur))) })
      { // Glow bends as it adds up, and where the light is broad the bright parts step back to their own colour: a small heart burns white, a wall of light never does.
        const b = at(this.up[0].texture, q).rgb.mul(u.bloom).mul(0.32).toVar(), m = max(b.r, max(b.g, b.b)).toVar(), top = max(c.r, max(c.g, c.b)).toVar(), wide = smoothstep(0.12, 0.8, m).mul(step((texture(dep, q) as N).r, 0.99999)), lim = mix(float(6), float(0.6), wide); If(m.greaterThan(0.1), () => { const low = min(c.r, min(c.g, c.b)), k = lim.add(top.sub(lim).div(top.sub(lim).max(0).mul(0.9).add(1))).div(top.max(1e-4)).min(1), e = c.mul(k); c.assign(mix(e, max(e.sub(low.mul(k).mul(0.6)), 0).mul(top.div(top.sub(low.mul(0.6)).max(1e-3)).min(1.5)), smoothstep(0.7, 1.6, top).mul(wide))) })
        c.addAssign(b.div(m.mul(1.5).add(1)))
      } If(u.shafts.greaterThan(0), () => { const o = t.mul(4), g = (x: number, y: number) => at(this.shT.texture, q.add(o.mul(vec2(x, y)))).rgb; c.addAssign(g(-1, -0.5).add(g(0.5, -1)).add(g(1, 0.5)).add(g(-0.5, 1)).mul(0.25).mul(u.shC).mul(u.shafts)) })
      c.mulAssign(u.exposure.mul(u.impact.mul(0.16).add(1)))
      // film: shoulder and toe, half by channel (soft, real highlights), half by brightness (keeps the drawn colours pure)
      const film = (x: N) => x.mul(x.mul(2.51).add(0.03)).div(x.mul(x.mul(2.43).add(0.59)).add(0.14)), y = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-5).toVar(), c2 = mix(film(c.mul(0.72)), c.mul(film(y.mul(0.72)).div(y)).min(1.2), 0.4).clamp(0, 1).toVar()
      const g = pow(c2, vec3(1 / 2.2)).toVar(), y2 = dot(g, vec3(0.3, 0.59, 0.11)).toVar() // from here in display values
      g.assign(mix(vec3(0.42), g, u.contrast)); g.mulAssign(mix(u.sh, u.li, smoothstep(0.1, 0.8, y2))); g.assign(mix(vec3(dot(g, vec3(0.3, 0.59, 0.11))), g, u.sat.mul(u.drain.mul(0.75).oneMinus())))
      const v = q.sub(0.5).mul(vec2(u.aspect.mul(0.62).add(0.38), 1.08)), vg = dot(v, v); g.mulAssign(smoothstep(0.12, 0.95, vg).mul(u.vig).mul(1.7).oneMinus()); { const b = q.sub(0.5).abs().mul(2).toVar(), b4 = b.mul(b).mul(b).mul(b).toVar(), rim = b4.x.mul(b4.x).add(b4.y.mul(b4.y)).sqrt().sqrt().sqrt(); const k = smoothstep(0.84, 1.07, rim).mul(u.hurt); g.mulAssign(mix(vec3(1), vec3(0.95, 0.3, 0.26), k)); g.addAssign(vec3(0.3, 0.01, 0.0).mul(k).mul(g.r.oneMinus())) } // pain keeps to the very edge: the fight stays readable; and it takes green and blue away, for red laid over blue turns violet
      If(u.lines.greaterThan(0.01), () => {
        const a = atan(mid.y, mid.x).div(6.28318).add(0.5), draw = (n: number, s: number) => { const k = a.mul(n), i = floor(k), r = hash(i.add(floor(u.t.mul(18)).mul(37)).add(s)), w = abs(fract(k).sub(0.5)), from = mix(0.95, 0.36, r.mul(u.lines)); return smoothstep(from, from.add(0.28), rad).mul(smoothstep(mix(0.05, 0.36, smoothstep(from, 1.1, rad)), 0.0, w)).mul(step(0.55, r)) }
        g.assign(mix(g, vec3(1, 1, 1), draw(90, 3).mul(0.6).add(draw(170, 11).mul(0.35)).min(0.55).mul(u.lines)))
      })
      g.mulAssign(u.fade.oneMinus()); const n = fract(sin(dot(screenCoordinate.xy.add(fract(u.t).mul(61)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5); g.addAssign(n.mul(float(1.6 / 255).add(smoothstep(0.6, 0.1, y2).mul(0.006))))
      return vec4(g.clamp(0, 1), 1)
    })())
  }
  /** A blow lands: split colour, bright pop and lines from a world place (or the middle), 0..1. */
  hit(power: number, where?: THREE.Vector3, camera?: THREE.Camera) { this.lens.impact = Math.max(this.lens.impact, power); if (power > 0.8) this.lens.lines = Math.max(this.lens.lines, (power - 0.8) * 2.5); if (where && camera) { const v = where.clone().project(camera); this.lens.at.set(THREE.MathUtils.clamp(v.x * 0.5 + 0.5, 0.1, 0.9), THREE.MathUtils.clamp(0.5 - v.y * 0.5, 0.1, 0.9)) } }
  setSky(s: Sky | null) { this.sky = s; if (s) this.grade = s.grade }
  private q(m: THREE.NodeMaterial, t: THREE.RenderTarget | null) { quad.material = m; this.renderer.setRenderTarget(t); quad.render(this.renderer) }
  /** A blow's marks on the lens die away. `render` does this; call it only for moments that go undrawn. */
  calm(dt: number) { const l = this.lens; l.impact = l.impact < 0.01 ? 0 : l.impact * Math.exp(-dt * 11); l.lines = l.lines < 0.01 ? 0 : l.lines * Math.exp(-dt * 7) }
  /** One finished picture. `dt` drives wind, lens and the automatic resolution; pass 0 to redraw the same moment. */
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dt: number) { this.camera = camera; camera.layers.enable(7)
    const r = this.renderer, u = this.u, g = this.grade, L = this.level, l = this.lens; r.info.reset(); tickAir(dt); if (dt > 0) this.adapt(dt)
    this.calm(dt)
    camera.updateMatrixWorld(); this.sky?.update(camera, dt)
    u.near.value = camera.near; u.far.value = camera.far; u.tanH.value = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom; u.aspect.value = camera.aspect; u.exposure.value = g.exposure; u.contrast.value = g.contrast; u.sat.value = g.saturation; u.sh.value.fromArray(g.shadows); u.li.value.fromArray(g.lights); u.vig.value = g.vignette; u.bloom.value = g.bloom; u.bloomAt.value = g.bloomAt; u.ao.value = g.ao
    u.impact.value = l.impact; u.lines.value = l.lines; u.hurt.value = l.hurt; u.drain.value = l.drain; u.blur.value = l.blur; u.focus.value = l.focus; u.fade.value = l.fade; u.at.value.copy(l.at); u.t.value = (u.t.value + dt) % 100
    const cs = r.outputColorSpace, tm = r.toneMapping; r.outputColorSpace = THREE.ColorManagement.workingColorSpace; r.toneMapping = THREE.NoToneMapping
    r.setRenderTarget(this.scene3); r.setClearColor(BLACK, 1); scene.updateMatrixWorld(); const own = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false /* once is enough: three would place everything anew for each shadow map and the mirror */; r.render(scene, camera); scene.matrixWorldAutoUpdate = own; this.stats.tris = r.info.render.triangles; this.stats.draws = r.info.render.drawCalls
    this.passed.parcel(true); try {
    if (L.ao && g.ao > 0) { this.q(this.m.ao, this.aoT); this.q(this.m.aoB, this.aoB) }
    for (let i = 0; i < L.mips; i++) this.q(this.downM[i], this.down[i]); for (let i = L.mips - 2; i >= 0; i--) this.q(i === L.mips - 2 ? this.turnM[i] : this.upM[i], this.up[i])
    if (L.shafts) { const star = air.starColor.value.r > 0.01, s = S.copy(star ? air.starPos.value : air.sunDir.value); if (!star) s.multiplyScalar(500).add(camera.position); const f = camera.getWorldDirection(D).dot(E.copy(s).sub(camera.position).normalize()); s.project(camera); const on = THREE.MathUtils.smoothstep(f, 0.15, 0.6) * (1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(s.x), Math.abs(s.y)), 1.1, 2.2)); u.sun.value.set(s.x * 0.5 + 0.5, 0.5 - s.y * 0.5, on); u.shC.value.copy(air.fogSun.value).lerp(WHITE, 0.3); u.shafts.value = on > 0.001 ? g.shafts : 0; if (on > 0.001) this.q(this.m.shafts, this.shT) }
    if (l.blur > 0.01) this.q(this.m.dof, this.dofT)
    this.q(this.m.final, this.out) } finally { this.passed.parcel(false) } r.outputColorSpace = cs; r.toneMapping = tm
  }
  private adapt(dt: number) { this.stats.ms = this.pace.ms; if (!this.auto) { this.pace.ms += (dt * 1000 - this.pace.ms) * 0.06; return } if (this.pace.frame(dt)) { this.scale = this.pace.scale; this.fit() } }
  /** Builds every shader a scene needs before it is shown; `off`: things not on stage yet that will come. */
  async warm(scene: THREE.Scene, camera: THREE.PerspectiveCamera, off: THREE.Object3D[] = []) {
    for (const o of off) scene.add(o)
    camera.updateMatrixWorld(); this.sky?.update(camera, 0); const r = this.renderer, back: (() => void)[] = [], seen = new Set<THREE.BufferGeometry>(), dark = new Set<THREE.Object3D>(), mask = camera.layers.mask
    // everything that may ever be drawn counts, hidden or far away or not yet lit, but only one triangle of each
    scene.traverse((o) => {
      const m = o as THREE.Mesh, v = o.visible, f = o.frustumCulled, no = !v || dark.has(o.parent!); if (no) dark.add(o); if ((o as any).isLight) { if (no) { o.visible = false; back.push(() => (o.visible = v)) } return } // another number of lights would be other shaders
      if (m.castShadow && o.layers.mask & (1 << 9)) { const k = o.layers.mask; o.layers.enable(8); back.push(() => (o.layers.mask = k)) } // far bodies show in the middle map only, which weak machines lack
      if (!v || f) { o.visible = true; o.frustumCulled = false; back.push(() => { o.visible = v; o.frustumCulled = f }) } const g = m.geometry as THREE.InstancedBufferGeometry | undefined; if (!g?.attributes || seen.has(g)) return; seen.add(g)
      const { start, count } = g.drawRange, n = g.instanceCount; g.setDrawRange(0, 3); if (g.isInstancedBufferGeometry) { let room = 1; for (const k in g.attributes) room = Math.min(room, g.attributes[k].count); g.instanceCount = room } back.push(() => { g.setDrawRange(start, count); if (g.isInstancedBufferGeometry) g.instanceCount = n })
    })
    try {
      camera.layers.enableAll(); camera.layers.disable(8); camera.layers.disable(9); r.setRenderTarget(this.scene3); await r.compileAsync(scene, camera)
      const b = this.lens.blur, cs = r.outputColorSpace; this.sky?.sun.every(); this.lens.blur = 1; r.outputColorSpace = THREE.ColorManagement.workingColorSpace; r.setRenderTarget(this.scene3); r.render(scene, camera); r.outputColorSpace = cs; this.q(this.m.dof, this.dofT); if (this.level.shafts) this.q(this.m.shafts, this.shT); this.turnM.forEach((m, i) => { if (i + 2 <= this.level.mips) this.q(m, this.up[i]) }) /* lower levels may be stepped down to */; this.lens.blur = b // the shadow maps' own shaders, and the lens's
    } finally { for (const f of back) f(); for (const o of off) o.removeFromParent(); camera.layers.mask = mask; this.sky?.sun.redraw(); r.setRenderTarget(null) }
  }
  /** The finished picture as RGBA bytes, top row first. */
  grab(scene: THREE.Scene, camera: THREE.PerspectiveCamera, w: number, h: number) { return grabFrom(this.renderer, () => { this.out = null; this.render(scene, camera, 0) }, w, h) }
  dispose() { for (const t of [this.scene3, this.aoT, this.aoB, this.shT, this.dofT, ...this.down, ...this.up]) t.dispose(); for (const m of [...Object.values(this.m), ...this.downM, ...this.upM, ...this.turnM]) m?.dispose(); this.renderer.dispose() }
}
const S = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), WHITE = new THREE.Color(1, 1, 1)
void getNormalFromDepth
